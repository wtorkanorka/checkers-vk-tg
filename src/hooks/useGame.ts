import { useState, useCallback, useRef, useEffect } from 'react';
import {
  createGameState,
  applyMove,
  getBoard,
  getCurrentSide,
  getHistory,
  type GameState,
} from '../game/gameState';
import type { Move } from '../game/rules';
import { getLegalMoves } from '../game/rules';
import { createGame, finishGame as finishGameApi, type GameLevel, type MoveRecord } from '../api/games';
import { enqueue, setupOfflineQueue, type QueuedGame } from '../storage/offlineQueue';

type AiWorker = Worker & {
  postMessage: (msg: { board: any[]; side: string; depth: number }) => void;
};

export type UseGameResult = {
  state: GameState;
  board: ReturnType<typeof getBoard>;
  legalMoves: Move[];
  selectedField: number | null;
  highlightMoves: Move[];
  isAiThinking: boolean;
  level: GameLevel;
  startGame: (level: GameLevel) => Promise<void>;
  selectField: (field: number) => void;
  makeAIMove: () => Promise<void>;
  getHint: () => Move | null;
  surrender: () => Promise<void>;
  finishGame: (result: 'win' | 'loss' | 'draw') => Promise<void>;
};

export function useGame(): UseGameResult {
  const [state, setState] = useState<GameState>(createGameState());
  const [level, setLevel] = useState<GameLevel>(2);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [selectedField, setSelectedField] = useState<number | null>(null);
  const [highlightMoves, setHighlightMoves] = useState<Move[]>([]);

  const aiWorkerRef = useRef<AiWorker | null>(null);
  const gameIdRef = useRef<string | null>(null);
  const startTimeRef = useRef<number>(0);
  const offlineCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('../game/ai.worker.ts', import.meta.url));
    aiWorkerRef.current = worker;

    worker.onmessage = (event: MessageEvent<{ move: Move | null; error?: string }>) => {
      setIsAiThinking(false);
      const { move, error } = event.data;
      if (error) {
        console.error('[AI worker]', error);
        return;
      }
      if (move) applyAiMove(move);
    };

    return () => {
      worker.terminate();
      aiWorkerRef.current = null;
    };
  }, []);

  // Офлайн-очередь: flush при старте и при восстановлении сети
  useEffect(() => {
    offlineCleanupRef.current = setupOfflineQueue(async (game: QueuedGame) => {
      const data = await createGame(game.level);
      await finishGameApi(
        data.id,
        game.result,
        game.movesCount,
        game.durationSec,
        game.moves,
      );
    });

    return () => {
      offlineCleanupRef.current?.();
    };
  }, []);

  const legalMoves = getLegalMoves(getBoard(state), getCurrentSide(state));

  useEffect(() => {
    if (selectedField === null) {
      setHighlightMoves([]);
      return;
    }
    setHighlightMoves(legalMoves.filter((m) => m.from === selectedField));
  }, [selectedField, legalMoves]);

  function applyAiMove(move: Move) {
    setState((prev) => applyMove(prev, move));
    setSelectedField(null);
  }

  const startGame = useCallback(async (newLevel: GameLevel) => {
    setLevel(newLevel);
    setState(createGameState());
    setSelectedField(null);
    setHighlightMoves([]);
    startTimeRef.current = performance.now();
    gameIdRef.current = null;

    try {
      const data = await createGame(newLevel);
      gameIdRef.current = data.id;
    } catch (err) {
      gameIdRef.current = `offline-${crypto.randomUUID()}`;
      console.warn('[useGame] Игра офлайн:', err);
    }
  }, []);

  const selectField = useCallback((field: number) => {
    const currentSide = getCurrentSide(state);
    const board = getBoard(state);

    if (selectedField !== null) {
      const move = legalMoves.find((m) => m.from === selectedField && m.to === field);
      if (move) {
        setState((prev) => applyMove(prev, move));
        setSelectedField(null);
        setHighlightMoves([]);

        const next = applyMove(state, move);
        if (next.status === 'in_progress' && getCurrentSide(next) === 'black') {
          void makeAIMove();
        }
      } else {
        const cell = board[field - 1];
        if (cell && cell.color === currentSide) {
          setSelectedField(field);
        } else {
          setSelectedField(null);
        }
      }
      return;
    }

    const cell = board[field - 1];
    if (cell && cell.color === currentSide) {
      setSelectedField(field);
    }
  }, [state, selectedField, legalMoves]);

  const makeAIMove = useCallback(async () => {
    const side = getCurrentSide(state);
    if (side !== 'black') return;

    const board = getBoard(state);
    const moves = getLegalMoves(board, side);
    if (moves.length === 0) return;

    setIsAiThinking(true);

    const worker = aiWorkerRef.current;
    if (!worker) {
      import('../game/ai').then(({ chooseMove }) => {
        chooseMove(board, 'black', level).then((move) => {
          setIsAiThinking(false);
          applyAiMove(move);
        });
      });
      return;
    }

    worker.postMessage({ board, side: 'black', depth: level });
  }, [state, level]);

  const getHint = useCallback((): Move | null => {
    const board = getBoard(state);
    const side = getCurrentSide(state);
    const moves = getLegalMoves(board, side);
    return moves.length > 0 ? moves[0] : null;
  }, [state]);

  const surrender = useCallback(async () => {
    await finishGameResult('loss');
  }, []);

  async function finishGameResult(result: 'win' | 'loss' | 'draw') {
    const durationSec = Math.floor((performance.now() - startTimeRef.current) / 1000);
    const moves = getHistory(state);
    const movesCount = moves.length;

    const moveRecords: MoveRecord[] = moves.map((m) => ({
      ply: m.path.length,
      from: m.from,
      to: m.to,
      piece: 'man',
      captured: m.captures,
    }));

    const gameData = {
      level,
      result,
      movesCount,
      durationSec,
      moves: moveRecords,
    };

    try {
      if (gameIdRef.current && !String(gameIdRef.current).startsWith('offline-')) {
        await finishGameApi(
          gameIdRef.current,
          result,
          movesCount,
          durationSec,
          moveRecords,
        );
      } else {
        // Игра была создана офлайн — сразу кладём в очередь, не зная API
        enqueue(gameData);
        console.warn('[useGame] Игра офлайн, результат в очереди');
      }
    } catch (err) {
      enqueue(gameData);
      console.warn('[useGame] Результат в офлайн-очередь:', err);
    }
  }

  const finishGame = useCallback(async (result: 'win' | 'loss' | 'draw') => {
    await finishGameResult(result);
  }, [state, level]);

  return {
    state,
    board: getBoard(state),
    legalMoves,
    selectedField,
    highlightMoves,
    isAiThinking,
    level,
    startGame,
    selectField,
    makeAIMove,
    getHint,
    surrender,
    finishGame,
  };
}
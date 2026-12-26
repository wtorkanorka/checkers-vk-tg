import { create } from 'zustand';
import {
  createGameState,
  applyMove,
  getBoard,
  getCurrentSide,
  getHistory,
  type GameState,
} from '../game/gameState';
import { getLegalMoves, type Move } from '../game/rules';
import {
  createGame,
  finishGame as finishGameApi,
  type GameLevel,
  type MoveRecord,
} from '../api/games';
import { enqueue, setupOfflineQueue, type QueuedGame } from '../storage/offlineQueue';

export type GameResultValue = 'win' | 'loss' | 'draw';
export type GameMode = 'ai' | 'hotseat';

type AiWorker = Worker & {
  postMessage: (msg: { board: ReturnType<typeof getBoard>; side: string; depth: number }) => void;
};

type GameStore = {
  state: GameState;
  level: GameLevel;
  mode: GameMode;
  selectedField: number | null;
  isAiThinking: boolean;
  durationSec: number;
  isGameStarted: boolean;
  startGame: (level: GameLevel) => Promise<void>;
  startLocalGame: () => Promise<void>;
  selectField: (field: number) => void;
  makeAIMove: () => Promise<void>;
  getHint: () => Move | null;
  surrender: () => Promise<void>;
  finishGame: (result: GameResultValue) => Promise<void>;
  applyAiMove: (move: Move) => void;
};

// Не-реактивные данные сессии: воркер ИИ, id партии, время старта.
let aiWorker: AiWorker | null = null;
let gameId: string | null = null;
let startTime = typeof performance !== 'undefined' ? performance.now() : 0;
let offlineQueueInitialized = false;
// Ключ последнего сохранённого результата — защита от дублирующего сохранения
// (например, из GameScreen и ResultScreen одновременно).
let lastSavedResultKey: string | null = null;
let sessionId = 0;

/** Однократно инициализирует офлайн-очередь: flush при старте и при восстановлении сети. */
export function initOfflineQueue() {
  if (offlineQueueInitialized) return;
  offlineQueueInitialized = true;

  setupOfflineQueue(async (game: QueuedGame) => {
    const data = await createGame(game.level);
    await finishGameApi(
      data.id,
      game.result,
      game.movesCount,
      game.durationSec,
      game.moves,
    );
  });
}

/** Лениво создаёт единственный воркер ИИ на всё приложение. */
function ensureAiWorker(): AiWorker | null {
  if (typeof Worker === 'undefined') return null;
  if (aiWorker) return aiWorker;

  const worker = new Worker(new URL('../game/ai.worker.ts', import.meta.url)) as AiWorker;
  worker.onmessage = (event: MessageEvent<{ move: Move | null; error?: string }>) => {
    useGameStore.setState({ isAiThinking: false });
    const { move, error } = event.data;
    if (error) {
      console.error('[AI worker]', error);
      return;
    }
    if (move) useGameStore.getState().applyAiMove(move);
  };
  aiWorker = worker;
  return worker;
}

async function persistResult(result: GameResultValue) {
  const { state, level, durationSec: storedDurationSec } = useGameStore.getState();
  const resultKey = `${sessionId}:${result}`;
  if (lastSavedResultKey === resultKey) return;
  lastSavedResultKey = resultKey;

  const durationSec =
    storedDurationSec > 0
      ? storedDurationSec
      : Math.floor((performance.now() - startTime) / 1000);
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
    if (gameId && !String(gameId).startsWith('offline-')) {
      await finishGameApi(gameId, result, movesCount, durationSec, moveRecords);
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

export const useGameStore = create<GameStore>((set, get) => ({
  state: createGameState(),
  level: 2,
  mode: 'ai',
  selectedField: null,
  isAiThinking: false,
  durationSec: 0,
  isGameStarted: false,

  applyAiMove: (move) => {
    const prev = get();
    // Устаревший ответ воркера (например, уже начата новая партия) — игнорируем.
    if (prev.mode !== 'ai' || getCurrentSide(prev.state) !== 'black') {
      console.warn('[gameStore] Ignoring stale AI move', { move });
      return;
    }

    const legalMoves = getLegalMoves(getBoard(prev.state), 'black');
    const isLegal = legalMoves.some(
      (m) =>
        m.from === move.from &&
        m.to === move.to &&
        m.captures.length === move.captures.length,
    );

    let appliedMove = move;
    if (!isLegal) {
      console.error('[gameStore] AI returned illegal move, using fallback', { move });
      if (legalMoves.length === 0) {
        set({ isAiThinking: false });
        return;
      }
      appliedMove = legalMoves[0];
    }

    const next = applyMove(prev.state, appliedMove);
    set({
      state: next,
      selectedField: null,
      durationSec:
        next.status !== 'in_progress'
          ? Math.floor((performance.now() - startTime) / 1000)
          : 0,
    });
  },

  startGame: async (newLevel) => {
    initOfflineQueue();
    sessionId += 1;
    lastSavedResultKey = null;
    startTime = performance.now();
    gameId = null;

    set({
      mode: 'ai',
      level: newLevel,
      state: createGameState(),
      selectedField: null,
      isAiThinking: false,
      durationSec: 0,
      isGameStarted: true,
    });

    try {
      const data = await createGame(newLevel);
      gameId = data.id;
    } catch (err) {
      gameId = `offline-${crypto.randomUUID()}`;
      console.warn('[useGame] Игра офлайн:', err);
    }
  },

  startLocalGame: async () => {
    initOfflineQueue();
    sessionId += 1;
    lastSavedResultKey = null;
    startTime = performance.now();
    gameId = null;

    // Для локальной игры 1 на 1 уровень не используется; в БД пишем 2 (валидное значение)
    const localLevel: GameLevel = 2;

    set({
      mode: 'hotseat',
      level: localLevel,
      state: createGameState(),
      selectedField: null,
      isAiThinking: false,
      durationSec: 0,
      isGameStarted: true,
    });

    try {
      const data = await createGame(localLevel);
      gameId = data.id;
    } catch (err) {
      gameId = `offline-${crypto.randomUUID()}`;
      console.warn('[useGame] Игра офлайн:', err);
    }
  },

  selectField: (field) => {
    const { state, selectedField } = get();
    const currentSide = getCurrentSide(state);
    const board = getBoard(state);

    if (selectedField !== null) {
      const legalMoves = getLegalMoves(board, currentSide);
      const move = legalMoves.find((m) => m.from === selectedField && m.to === field);
      if (move) {
        const next = applyMove(state, move);
        set({
          state: next,
          selectedField: null,
          durationSec:
            next.status !== 'in_progress'
              ? Math.floor((performance.now() - startTime) / 1000)
              : 0,
        });
        if (
          get().mode === 'ai' &&
          next.status === 'in_progress' &&
          getCurrentSide(next) === 'black'
        ) {
          void get().makeAIMove();
        }
        return;
      }

      const cell = board[field - 1];
      set({ selectedField: cell && cell.color === currentSide ? field : null });
      return;
    }

    const cell = board[field - 1];
    if (cell && cell.color === currentSide) {
      set({ selectedField: field });
    }
  },

  makeAIMove: async () => {
    const { state, level, mode } = get();
    if (mode !== 'ai') return;
    const side = getCurrentSide(state);
    if (side !== 'black') return;

    const board = getBoard(state);
    const moves = getLegalMoves(board, side);
    if (moves.length === 0) return;

    set({ isAiThinking: true });

    const worker = ensureAiWorker();
    if (!worker) {
      const { chooseMove } = await import('../game/ai');
      const move = await chooseMove(board, 'black', level);
      useGameStore.setState({ isAiThinking: false });
      if (move) useGameStore.getState().applyAiMove(move);
      return;
    }

    worker.postMessage({ board, side: 'black', depth: level });
  },

  getHint: () => {
    const { state } = get();
    const moves = getLegalMoves(getBoard(state), getCurrentSide(state));
    return moves.length > 0 ? moves[0] : null;
  },

  surrender: async () => {
    await persistResult('loss');
  },

  finishGame: async (result) => {
    await persistResult(result);
  },
}));

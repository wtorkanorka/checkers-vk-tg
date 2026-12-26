import { useMemo } from 'react';
import {
  useGameStore,
  type GameMode,
  type GameResultValue,
} from '../store/gameStore';
import { getBoard, type GameState } from '../game/gameState';
import { getLegalMoves, type Move } from '../game/rules';
import type { GameLevel } from '../api/games';

export type UseGameResult = {
  state: GameState;
  board: ReturnType<typeof getBoard>;
  legalMoves: Move[];
  selectedField: number | null;
  highlightMoves: Move[];
  isAiThinking: boolean;
  durationSec: number;
  level: GameLevel;
  mode: GameMode;
  startGame: (level: GameLevel) => Promise<void>;
  startLocalGame: () => Promise<void>;
  selectField: (field: number) => void;
  makeAIMove: () => Promise<void>;
  getHint: () => Move | null;
  surrender: () => Promise<void>;
  finishGame: (result: GameResultValue) => Promise<void>;
};

const EMPTY_MOVES: Move[] = [];

export function useGame(): UseGameResult {
  const state = useGameStore((s) => s.state);
  const level = useGameStore((s) => s.level);
  const mode = useGameStore((s) => s.mode);
  const selectedField = useGameStore((s) => s.selectedField);
  const isAiThinking = useGameStore((s) => s.isAiThinking);
  const durationSec = useGameStore((s) => s.durationSec);
  const startGame = useGameStore((s) => s.startGame);
  const startLocalGame = useGameStore((s) => s.startLocalGame);
  const selectField = useGameStore((s) => s.selectField);
  const makeAIMove = useGameStore((s) => s.makeAIMove);
  const getHint = useGameStore((s) => s.getHint);
  const surrender = useGameStore((s) => s.surrender);
  const finishGame = useGameStore((s) => s.finishGame);

  const board = useMemo(() => getBoard(state), [state]);
  const legalMoves = useMemo(
    () => getLegalMoves(board, state.sideToMove),
    [board, state.sideToMove],
  );
  const highlightMoves = useMemo(
    () =>
      selectedField === null
        ? EMPTY_MOVES
        : legalMoves.filter((m) => m.from === selectedField),
    [selectedField, legalMoves],
  );

  return useMemo(
    () => ({
      state,
      board,
      legalMoves,
      selectedField,
      highlightMoves,
      isAiThinking,
      durationSec,
      level,
      mode,
      startGame,
      startLocalGame,
      selectField,
      makeAIMove,
      getHint,
      surrender,
      finishGame,
    }),
    [
      state,
      board,
      legalMoves,
      selectedField,
      highlightMoves,
      isAiThinking,
      durationSec,
      level,
      mode,
      startGame,
      startLocalGame,
      selectField,
      makeAIMove,
      getHint,
      surrender,
      finishGame,
    ],
  );
}

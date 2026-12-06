import type { Board, Cell, Color } from './board';
import type { Move } from './rules';
import { initialBoard, toCoords } from './board';
import { isGameOver } from './rules';
import { logger } from '../utils/logger';

export type GameStatus = 'in_progress' | 'white_wins' | 'black_wins' | 'draw';

export interface GameState {
  board: Board;
  sideToMove: Color;
  status: GameStatus;
  history: Move[];
  moveNumber: number;
  // Счётчики для правила ничьи (15 ходов дамками без взятий и без продвижения).
  kingMovesWithoutCaptureOrPromotion: number;
}

export function createGameState(): GameState {
  logger.log('GameState: new game created');
  return {
    board: initialBoard(),
    sideToMove: 'white',
    status: 'in_progress',
    history: [],
    moveNumber: 0,
    kingMovesWithoutCaptureOrPromotion: 0,
  };
}

/** Превращение в дамку: достижение последнего ряда при окончании хода. */
function maybePromote(to: number, cell: NonNullable<Cell>): NonNullable<Cell> {
  const { row } = toCoords(to);
  const lastRow = cell.color === 'white' ? 7 : 0;
  if (!cell.king && row === lastRow) {
    return { color: cell.color, king: true };
  }
  return cell;
}

export function applyMove(state: GameState, move: Move): GameState {
  const { board, sideToMove } = state;
  const movingCell = board[move.from - 1];
  if (!movingCell || movingCell.color !== sideToMove) {
    const err = new Error('Invalid move: no piece at source or wrong side');
    logger.warn('GameState: invalid move', { from: move.from, to: move.to, sideToMove });
    throw err;
  }

  const targetCell = board[move.to - 1];
  if (targetCell) {
    const err = new Error('Invalid move: target field is not empty');
    logger.warn('GameState: invalid move', { from: move.from, to: move.to, reason: 'target not empty' });
    throw err;
  }

  const nextBoard: Board = [...board];
  nextBoard[move.from - 1] = null;

  // Снимаем битые шашки (в конце хода, по правилам русских шашек).
  for (const captured of move.captures) {
    nextBoard[captured - 1] = null;
  }

  // Превращение в дамку только если ход заканчивается на последнем ряду.
  const promoted = maybePromote(move.to, movingCell!);
  nextBoard[move.to - 1] = promoted;

  const nextSide = sideToMove === 'white' ? 'black' : 'white';
  const nextHistory = [...state.history, move];
  const nextMoveNumber = state.moveNumber + 1;

  // Счётчик для ничьи: сбрасываем при взятии или продвижении (превращении).
  const wasCapture = move.captures.length > 0;
  const wasPromotion = !movingCell.king && promoted.king;
  const nextKingCounter = wasCapture || wasPromotion ? 0 : state.kingMovesWithoutCaptureOrPromotion + 1;

  const over = isGameOver(nextBoard, nextSide);
  let status: GameStatus = 'in_progress';
  if (over.over) {
    if (over.winner === 'draw') status = 'draw';
    else if (over.winner === 'white') status = 'white_wins';
    else if (over.winner === 'black') status = 'black_wins';
  }

  // Упрощённое правило ничьи: 15 ходов дамками без взятий и без продвижения.
  if (status === 'in_progress' && nextKingCounter >= 15) {
    status = 'draw';
  }

  return {
    board: nextBoard,
    sideToMove: nextSide,
    status,
    history: nextHistory,
    moveNumber: nextMoveNumber,
    kingMovesWithoutCaptureOrPromotion: nextKingCounter,
  };
}

export function getCurrentSide(state: GameState): Color {
  return state.sideToMove;
}

export function getStatus(state: GameState): GameStatus {
  return state.status;
}

export function getHistory(state: GameState): Move[] {
  return state.history;
}

export function getBoard(state: GameState): Board {
  return state.board;
}

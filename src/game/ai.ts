import type { Board, Color } from './board';
import type { Move } from './rules';
import { getLegalMoves, isGameOver } from './rules';

/** Поля в центре доски — метрика центрального контроля (фиксировано). */
const CENTRAL_FIELDS = [12, 13, 19, 20];

const INF = 1e9;

/** Класс для прерывания минимакса по таймауту. */
class TimeoutError extends Error {}

type ScoreMove = { score: number; move: Move | null };

function countPieces(board: Board, color: Color, king: boolean): number {
  let c = 0;
  for (const cell of board) {
    if (cell && cell.color === color && cell.king === king) c++;
  }
  return c;
}

function centralControl(board: Board, color: Color): number {
  let c = 0;
  for (const field of CENTRAL_FIELDS) {
    const cell = board[field - 1];
    if (cell && cell.color === color) c++;
  }
  return c;
}

/**
 * Оценка позиции со стороны `side` (для которого считаем).
 * E = (n_p_AI − n_p_H) + 3*(n_k_AI − n_k_H) + 0.1*(c_AI − c_H)
 */
function evaluate(board: Board, side: Color): number {
  const opponent = side === 'white' ? 'black' : 'white';

  const aiPawns = countPieces(board, side, false);
  const aiKings = countPieces(board, side, true);
  const oppPawns = countPieces(board, opponent, false);
  const oppKings = countPieces(board, opponent, true);

  const aiCenter = centralControl(board, side);
  const oppCenter = centralControl(board, opponent);

  return (
    (aiPawns - oppPawns) +
    3 * (aiKings - oppKings) +
    0.1 * (aiCenter - oppCenter)
  );
}

/** Упорядочивание ходов: сначала взятия, потом по направлению к центру. */
function orderMoves(moves: Move[]): Move[] {
  const center = new Set(CENTRAL_FIELDS);
  return [...moves].sort((a, b) => {
    const aCap = a.captures.length;
    const bCap = b.captures.length;
    if (bCap !== aCap) return bCap - aCap;
    // Ходы к центру приоритетнее.
    const aToCenter = center.has(a.to) ? 1 : 0;
    const bToCenter = center.has(b.to) ? 1 : 0;
    return bToCenter - aToCenter;
  });
}

function minimax(
  board: Board,
  depth: number,
  alpha: number,
  beta: number,
  maximizingSide: Color,
  aiSide: Color,
  startTime: number,
  timeLimitMs: number,
): ScoreMove {
  if (performance.now() - startTime > timeLimitMs) {
    throw new TimeoutError();
  }

  const over = isGameOver(board, maximizingSide);
  if (depth === 0 || over.over) {
    if (over.over) {
      if (over.winner === aiSide) return { score: INF, move: null };
      if (over.winner === 'draw') return { score: 0, move: null };
      return { score: -INF, move: null };
    }
    return { score: evaluate(board, aiSide), move: null };
  }

  const moves = orderMoves(getLegalMoves(board, maximizingSide));
  if (moves.length === 0) {
    return { score: evaluate(board, aiSide), move: null };
  }

  const isMax = maximizingSide === aiSide;
  let bestMove: Move | null = null;
  let bestScore = isMax ? -INF : INF;

  for (const move of moves) {
    const nextBoard = applyMoveBoard(board, move);
    const nextSide = maximizingSide === 'white' ? 'black' : 'white';
    const result = minimax(
      nextBoard,
      depth - 1,
      alpha,
      beta,
      nextSide,
      aiSide,
      startTime,
      timeLimitMs,
    );

    if (isMax) {
      if (result.score > bestScore) {
        bestScore = result.score;
        bestMove = move;
      }
      alpha = Math.max(alpha, bestScore);
    } else {
      if (result.score < bestScore) {
        bestScore = result.score;
        bestMove = move;
      }
      beta = Math.min(beta, bestScore);
    }

    if (beta <= alpha) break;
  }

  return { score: bestScore, move: bestMove };
}

/** Применяет ход к доске (вспомогательная для поиска, без состояния игры). */
function applyMoveBoard(board: Board, move: Move): Board {
  const next = [...board];
  const cell = next[move.from - 1]!;
  next[move.from - 1] = null;
  for (const captured of move.captures) {
    next[captured - 1] = null;
  }
  // Превращение в дамку на последнем ряду.
  // Важно: создаём новый объект, а не мутируем cell — иначе шашка «превращается»
  // в исходной доске и в других ветках поиска (и ИИ начинает ходить ею как дамкой).
  const { row } = toCoordsOf(move.to);
  const lastRow = cell.color === 'white' ? 7 : 0;
  next[move.to - 1] =
    !cell.king && row === lastRow ? { color: cell.color, king: true } : cell;
  return next;
}

function toCoordsOf(n: number): { row: number; col: number } {
  const row = Math.floor((n - 1) / 4);
  const rem = (n - 1) % 4;
  const col = row % 2 === 0 ? rem * 2 : rem * 2 + 1;
  return { row, col };
}

/**
 * Минимакс с альфа-бета отсечением и таймаутом.
 * Возвращает лучший найденный ход; если время истекло — последний найденный.
 */
export async function chooseMove(
  board: Board,
  side: Color,
  depth: number,
  timeLimitMs = 2000,
): Promise<Move> {
  const startTime = performance.now();
  let bestMove: Move | null = null;

  try {
    // Итеративное углубление: начинаем с глубины 1, чтобы при таймауте был хоть какой-то ход.
    for (let d = 1; d <= depth; d++) {
      const result = minimax(
        board,
        d,
        -INF,
        INF,
        side,
        side,
        startTime,
        timeLimitMs,
      );
      if (result.move) {
        bestMove = result.move;
      }
    }
  } catch (e) {
    if (!(e instanceof TimeoutError)) throw e;
    // Таймаут — возвращаем лучший найденный на предыдущей глубине.
  }

  if (!bestMove) {
    // Фолбэк: любой легальный ход.
    const moves = getLegalMoves(board, side);
    if (moves.length === 0) throw new Error('No legal moves available');
    bestMove = moves[0];
  }

  return bestMove;
}

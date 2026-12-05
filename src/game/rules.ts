import type { Board, Color } from './board';
import { forwardDir, fromCoords, initialBoard, toCoords } from './board';

export type Move = {
  from: number;
  to: number;
  captures: number[];
  path: number[];
};

/** Все простые ходы (без взятия) для стороны side. */
function getSimpleMoves(board: Board, side: Color): Move[] {
  const moves: Move[] = [];
  const dir = forwardDir(side);

  for (let n = 1; n <= 32; n++) {
    const cell = board[n - 1];
    if (!cell || cell.color !== side) continue;

    if (cell.king) {
      for (const target of getKingSimpleTargets(board, n)) {
        moves.push({ from: n, to: target, captures: [], path: [n, target] });
      }
    } else {
      const { row, col } = toCoords(n);
      for (const dc of [-1, 1]) {
        const r = row + dir;
        const c = col + dc;
        if (r >= 0 && r < 8 && c >= 0 && c < 8) {
          try {
            const target = fromCoords(r, c);
            if (!board[target - 1]) {
              moves.push({ from: n, to: target, captures: [], path: [n, target] });
            }
          } catch {
            /* not a dark field */
          }
        }
      }
    }
  }
  return moves;
}

/** Для дамки: все пустые поля по диагоналям до первой встречной фигуры. */
function getKingSimpleTargets(board: Board, from: number): number[] {
  const targets: number[] = [];
  const { row, col } = toCoords(from);
  const dirs = [
    { dr: -1, dc: -1 },
    { dr: -1, dc: 1 },
    { dr: 1, dc: -1 },
    { dr: 1, dc: 1 },
  ];
  for (const { dr, dc } of dirs) {
    let r = row + dr;
    let c = col + dc;
    while (r >= 0 && r < 8 && c >= 0 && c < 8) {
      try {
        const t = fromCoords(r, c);
        const cell = board[t - 1];
        if (!cell) {
          targets.push(t);
        } else {
          break;
        }
      } catch {
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return targets;
}

function rowOf(n: number): number {
  return toCoords(n).row;
}

function colOf(n: number): number {
  return toCoords(n).col;
}

/** Доска после взятия: фигура с from перемещена на land, поле mid очищено. */
function applyCaptureBoard(board: Board, from: number, land: number, removed: number): Board {
  const next = [...board];
  const cell = board[from - 1]!;
  next[from - 1] = null;
  next[removed - 1] = null;
  next[land - 1] = cell;
  return next;
}

/**
 * Рекурсивный поиск всех вариантов взятий с поля `from`.
 * captured — поля уже снятых шашек в этом комбинированном ходе.
 * path — пройденные поля (включая from).
 * Возвращает все возможные завершения цепочки взятий (каждый — полный Move).
 */
function findCaptureContinuations(
  board: Board,
  from: number,
  side: Color,
  captured: number[],
  path: number[],
): Move[] {
  const cell = board[from - 1];
  if (!cell) return [];
  const isKing = cell.king;
  const results: Move[] = [];
  const capturedSet = new Set(captured);

  const dirs = [
    { dr: -1, dc: -1 },
    { dr: -1, dc: 1 },
    { dr: 1, dc: -1 },
    { dr: 1, dc: 1 },
  ];

  for (const { dr, dc } of dirs) {
    if (isKing) {
      // Дамка: сканируем по диагонали.
      let r = rowOf(from) + dr;
      let c = colOf(from) + dc;
      let foundEnemy = false;
      let enemyField = 0;

      while (r >= 0 && r < 8 && c >= 0 && c < 8) {
        let t: number;
        try {
          t = fromCoords(r, c);
        } catch {
          break;
        }
        const targetCell = board[t - 1];

        if (!foundEnemy) {
          if (targetCell && targetCell.color !== side && !capturedSet.has(t)) {
            foundEnemy = true;
            enemyField = t;
          } else if (targetCell) {
            // Своя или уже битая шашка — стоп этого направления.
            break;
          }
          // Пусто — продолжаем сканировать.
        } else {
          // После найденного врага: ищем пустые поля для остановки.
          if (!targetCell) {
            // Вариант остановки на поле t.
            const newCaptured = [...captured, enemyField];
            const newPath = [...path, t];

            // Создаём промежуточную доску: враг убран, шашка перемещена на t.
            const midBoard = applyCaptureBoard(board, from, t, enemyField);

            const continuations = findCaptureContinuations(midBoard, t, side, newCaptured, newPath);

            if (continuations.length === 0) {
              results.push({ from, to: t, captures: newCaptured, path: newPath });
            } else {
              for (const cont of continuations) {
                results.push({
                  from,
                  to: cont.to,
                  captures: [
                    ...newCaptured,
                    ...cont.captures.filter((x) => !newCaptured.includes(x)),
                  ],
                  path: [...newPath, ...cont.path.slice(1)],
                });
              }
            }
          } else {
            // Встретили другую фигуру — стоп сканирования по этой диагонали.
            break;
          }
        }
        r += dr;
        c += dc;
      }
    } else {
      // Простая шашка: соседние 4 диагонали, взятие вперёд и назад.
      const r = rowOf(from);
      const c = colOf(from);
      const r1 = r + dr;
      const c1 = c + dc;
      const r2 = r + 2 * dr;
      const c2 = c + 2 * dc;

      if (r1 >= 0 && r1 < 8 && c1 >= 0 && c1 < 8 && r2 >= 0 && r2 < 8 && c2 >= 0 && c2 < 8) {
        let mid: number;
        let land: number;
        try {
          mid = fromCoords(r1, c1);
          land = fromCoords(r2, c2);
        } catch {
          continue;
        }
        const midCell = board[mid - 1];
        const landCell = board[land - 1];

        if (
          midCell &&
          midCell.color !== side &&
          !capturedSet.has(mid) &&
          !landCell
        ) {
          const newCaptured = [...captured, mid];
          const newPath = [...path, land];

          const midBoard = applyCaptureBoard(board, from, land, mid);

          const continuations = findCaptureContinuations(midBoard, land, side, newCaptured, newPath);

          if (continuations.length === 0) {
            results.push({ from, to: land, captures: newCaptured, path: newPath });
          } else {
            for (const cont of continuations) {
              results.push({
                from,
                to: cont.to,
                captures: [
                  ...newCaptured,
                  ...cont.captures.filter((x) => !newCaptured.includes(x)),
                ],
                path: [...newPath, ...cont.path.slice(1)],
              });
            }
          }
        }
      }
    }
  }

  return results;
}

/** Все варианты взятий для стороны side. */
function getAllCaptureMoves(board: Board, side: Color): Move[] {
  const all: Move[] = [];
  for (let n = 1; n <= 32; n++) {
    const cell = board[n - 1];
    if (!cell || cell.color !== side) continue;
    const continuations = findCaptureContinuations(board, n, side, [], [n]);
    all.push(...continuations);
  }
  return all;
}

/**
 * Генерация всех допустимых ходов для стороны side.
 * Взятие обязательно: если есть хоть одно взятие — обычные ходы запрещены.
 */
export function getLegalMoves(board: Board, side: Color): Move[] {
  const captures = getAllCaptureMoves(board, side);
  if (captures.length > 0) {
    return captures;
  }
  return getSimpleMoves(board, side);
}

/** Является ли игра оконченной для стороны side. */
export function isGameOver(board: Board, side: Color): { over: boolean; winner?: Color | 'draw' } {
  const moves = getLegalMoves(board, side);
  if (moves.length === 0) {
    const sideCount = countPieces(board, side);
    const other = side === 'white' ? 'black' : 'white';
    const otherCount = countPieces(board, other);
    if (sideCount === 0 && otherCount === 0) {
      return { over: true, winner: 'draw' };
    }
    if (sideCount === 0) {
      return { over: true, winner: other };
    }
    return { over: true, winner: other };
  }
  return { over: false };
}

function countPieces(board: Board, color: Color): number {
  let c = 0;
  for (const cell of board) {
    if (cell && cell.color === color) c++;
  }
  return c;
}

export { initialBoard };

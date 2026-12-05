export type Color = 'white' | 'black';
export type Cell = null | { color: Color; king: boolean };
export type Board = Cell[];

export const BOARD_SIZE = 8;
export const FIELD_COUNT = 32;

/** Поле 1 — нижний левый тёмный угол со стороны белых. Белые ходят вверх (по возрастанию номеров). */
export function toCoords(n: number): { row: number; col: number } {
  if (n < 1 || n > FIELD_COUNT) throw new Error(`Invalid field number: ${n}`);
  const row = Math.floor((n - 1) / 4);
  const rem = (n - 1) % 4;
  const col = row % 2 === 0 ? rem * 2 : rem * 2 + 1;
  return { row, col };
}

/** row — 0 (нижняя, со стороны белых) .. 7 (верхняя). col — 0 .. 7. Только тёмные поля. */
export function fromCoords(row: number, col: number): number {
  if (row < 0 || row >= BOARD_SIZE || col < 0 || col >= BOARD_SIZE) {
    throw new Error(`Invalid coords: ${row}, ${col}`);
  }
  const base = row * 4;
  if (row % 2 === 0) {
    if (col % 2 !== 0) throw new Error(`Not a dark field: ${row}, ${col}`);
    return base + col / 2 + 1;
  }
  if (col % 2 === 0) throw new Error(`Not a dark field: ${row}, ${col}`);
  return base + (col - 1) / 2 + 1;
}

/** Все 4 диагональных соседа поля n (тёмные поля). */
export function diagonals(n: number): number[] {
  const { row, col } = toCoords(n);
  const result: number[] = [];
  const dirs = [
    { dr: -1, dc: -1 },
    { dr: -1, dc: 1 },
    { dr: 1, dc: -1 },
    { dr: 1, dc: 1 },
  ];
  for (const { dr, dc } of dirs) {
    const r = row + dr;
    const c = col + dc;
    if (r >= 0 && r < BOARD_SIZE && c >= 0 && c < BOARD_SIZE) {
      try {
        result.push(fromCoords(r, c));
      } catch {
        /* not a dark field */
      }
    }
  }
  return result;
}

/** Направление "вперёд" для цвета: белые — к строке 7, чёрные — к строке 0. */
export function forwardDir(color: Color): 1 | -1 {
  return color === 'white' ? 1 : -1;
}

/** Начальная расстановка: белые 1–12, чёрные 21–32, ходят белые. */
export function initialBoard(): Board {
  const board: Board = new Array(FIELD_COUNT).fill(null);
  for (let n = 1; n <= FIELD_COUNT; n++) {
    if (n <= 12) {
      board[n - 1] = { color: 'white', king: false };
    } else if (n >= 21) {
      board[n - 1] = { color: 'black', king: false };
    }
  }
  return board;
}

export function isDarkField(n: number): boolean {
  return n >= 1 && n <= FIELD_COUNT;
}

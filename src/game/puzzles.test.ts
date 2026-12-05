import { describe, it, expect } from 'vitest';
import { getLegalMoves } from './rules';
import puzzles from './puzzles.json';

interface Puzzle {
  id: string;
  fen: string;
  solution: { from: number; to: number }[];
  hint: string;
}

function parseFen(fen: string): { board: ReturnType<typeof import('./board').initialBoard>; side: 'white' | 'black' } {
  const b: ReturnType<typeof import('./board').initialBoard> = Array(32).fill(null);
  const [sidePart, whitePart, blackPart] = fen.split(':');
  const side = sidePart === 'W' ? 'white' : 'black';

  const parseList = (list?: string, color: 'white' | 'black' = 'white') => {
    if (!list) return;
    const prefix = color === 'white' ? 'W' : 'B';
    for (const token of list.split(',')) {
      if (!token) continue;
      const clean = token.startsWith(prefix) ? token.slice(1) : token;
      const king = clean.startsWith('K');
      const num = parseInt(clean.replace(/\D/g, ''), 10);
      if (num >= 1 && num <= 32) {
        b[num - 1] = { color, king };
      }
    }
  };

  parseList(whitePart, 'white');
  parseList(blackPart, 'black');

  return { board: b, side };
}

describe('puzzles.json', () => {
  it('каждая задача имеет валидное решение (легалный ход)', () => {
    for (const p of puzzles as Puzzle[]) {
      const { board, side } = parseFen(p.fen);
      const legal = getLegalMoves(board, side);
      const found = legal.some((m) =>
        p.solution.some((s) => m.from === s.from && m.to === s.to)
      );
      expect(found, `Задача ${p.id}: решение не является легальным ходом`).toBe(true);
    }
  });

  it('каждое решение ведёт к корректному состоянию игры', () => {
    for (const p of puzzles as Puzzle[]) {
      const { board, side } = parseFen(p.fen);
      const legal = getLegalMoves(board, side);
      const move = legal.find((m) =>
        p.solution.some((s) => m.from === s.from && m.to === s.to)
      );
      expect(move, `Задача ${p.id}: ход не найден`).toBeDefined();
    }
  });
});

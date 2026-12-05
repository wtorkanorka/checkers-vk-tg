import { describe, it, expect } from 'vitest';
import { createGameState, applyMove, getStatus, type GameState } from './gameState';
import { initialBoard, getLegalMoves, isGameOver, type Move } from './rules';

function stateWith(board: ReturnType<typeof initialBoard>, sideToMove: 'white' | 'black' = 'white'): GameState {
  return {
    board,
    sideToMove,
    status: 'in_progress',
    history: [],
    moveNumber: 0,
    kingMovesWithoutCaptureOrPromotion: 0,
  };
}

describe('applyMove', () => {
  it('перемещает шашку и меняет сторону', () => {
    const st = stateWith(initialBoard(), 'white');
    const moves = getLegalMoves(st.board, 'white');
    const m = moves[0];
    const next = applyMove(st, m);
    expect(next.board[m.from - 1]).toBeNull();
    expect(next.board[m.to - 1]).not.toBeNull();
    expect(next.sideToMove).toBe('black');
    expect(next.history).toHaveLength(1);
  });

  it('снимает битые шашки', () => {
    // Белая на 9, чёрная на 13, пусто на 18 — белая бьёт 9→18, забирает 13
    const b = initialBoard();
    for (let i = 0; i < 32; i++) b[i] = null;
    b[8] = { color: 'white', king: false };   // поле 9
    b[12] = { color: 'black', king: false };  // поле 13
    b[17] = null;                             // поле 18

    const st = stateWith(b, 'white');
    const moves = getLegalMoves(st.board, 'white');
    const capture = moves.find((mv) => mv.from === 9 && mv.to === 18);
    expect(capture).toBeDefined();

    const next = applyMove(st, capture!);
    expect(next.board[12]).toBeNull(); // поле 13 очищено
    expect(next.board[8]).toBeNull();  // поле 9 очищено
    expect(next.board[17]).not.toBeNull(); // поле 18 — белая шашка
  });

  it('превращает шашку в дамку на последнем ряду', () => {
    // Белая шашка на 25 (row6,col0), ход на 29 (row7,col1) — последний ряд для белых
    const b = initialBoard();
    for (let i = 0; i < 32; i++) b[i] = null;
    b[24] = { color: 'white', king: false }; // поле 25
    b[28] = null;                            // поле 29

    const st = stateWith(b, 'white');
    const moves = getLegalMoves(st.board, 'white');
    const promo = moves.find((mv) => mv.from === 25 && mv.to === 29);
    expect(promo).toBeDefined();

    const next = applyMove(st, promo!);
    const piece = next.board[28];
    expect(piece?.king).toBe(true);
    expect(piece?.color).toBe('white');
  });

  it('бросает ошибку при некорректном ходе', () => {
    const st = stateWith(initialBoard(), 'white');
    const badMove: Move = { from: 1, to: 5, captures: [], path: [1, 5] };
    expect(() => applyMove(st, badMove)).toThrow();
  });
});

describe('getStatus / isGameOver', () => {
  it('начальная позиция — in_progress', () => {
    const st = createGameState();
    expect(getStatus(st)).toBe('in_progress');
  });

  it('сторона без шашек проигрывает', () => {
    const b = initialBoard();
    for (let i = 0; i < 32; i++) b[i] = null;
    b[0] = { color: 'black', king: false }; // только одна чёрная шашка

    const st = stateWith(b, 'white');
    expect(getStatus(st)).toBe('in_progress'); // 아직 ходы есть

    const moves = getLegalMoves(st.board, 'white');
    expect(moves.length).toBe(0);
    // applyMove не применим, но isGameOver скажет проигрыш белых
    const over = isGameOver(st.board, 'white');
    expect(over.over).toBe(true);
    expect(over.winner).toBe('black');
  });
});

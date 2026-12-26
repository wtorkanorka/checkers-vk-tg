import { describe, it, expect, vi } from 'vitest';

vi.mock('../api/games', () => ({
  createGame: vi.fn().mockResolvedValue({ id: 'test-game-id' }),
  finishGame: vi.fn().mockResolvedValue({ ok: true }),
}));

import { useGameStore } from './gameStore';
import { getBoard, getCurrentSide } from '../game/gameState';

describe('локальная игра 1 на 1 (hotseat)', () => {
  it('ходит белыми, затем чёрными, без запуска ИИ', async () => {
    await useGameStore.getState().startLocalGame();

    const start = useGameStore.getState();
    expect(start.mode).toBe('hotseat');
    expect(getCurrentSide(start.state)).toBe('white');
    expect(start.isAiThinking).toBe(false);

    // Ход белых: 9 -> 13
    start.selectField(9);
    useGameStore.getState().selectField(13);

    const afterWhite = useGameStore.getState();
    expect(getCurrentSide(afterWhite.state)).toBe('black');
    expect(afterWhite.isAiThinking).toBe(false);
    expect(getBoard(afterWhite.state)[12]).toEqual({ color: 'white', king: false });
    expect(getBoard(afterWhite.state)[8]).toBeNull();

    // Ход чёрных: 21 -> 17
    afterWhite.selectField(21);
    useGameStore.getState().selectField(17);

    const afterBlack = useGameStore.getState();
    expect(getCurrentSide(afterBlack.state)).toBe('white');
    expect(afterBlack.isAiThinking).toBe(false);
    expect(getBoard(afterBlack.state)[16]).toEqual({ color: 'black', king: false });
  });

  it('startGame возвращает режим игры с компьютером', async () => {
    await useGameStore.getState().startLocalGame();
    await useGameStore.getState().startGame(4);

    const store = useGameStore.getState();
    expect(store.mode).toBe('ai');
    expect(store.level).toBe(4);
  });
});

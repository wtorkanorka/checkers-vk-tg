import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { enqueue, flush, getQueue, clearQueue, type QueuedGame } from './offlineQueue';

const TEST_GAME: Omit<QueuedGame, 'tempId' | 'createdAt'> = {
  level: 2,
  result: 'win',
  movesCount: 10,
  durationSec: 120,
  moves: [
    { ply: 1, from: 9, to: 18, piece: 'man', captured: [13] },
  ],
};

beforeEach(() => {
  clearQueue();
});

afterEach(() => {
  clearQueue();
});

describe('offlineQueue', () => {
  it('enqueue adds to localStorage', () => {
    enqueue(TEST_GAME);
    const queue = getQueue();
    expect(queue.length).toBe(1);
    expect(queue[0].level).toBe(2);
    expect(queue[0].result).toBe('win');
    expect(queue[0].tempId).toBeDefined();
    expect(queue[0].createdAt).toBeDefined();
  });

  it('clearQueue empties localStorage', () => {
    enqueue(TEST_GAME);
    expect(getQueue().length).toBe(1);
    clearQueue();
    expect(getQueue().length).toBe(0);
  });

  it('flush sends all queued games and removes successful ones', async () => {
    enqueue(TEST_GAME);
    enqueue({ ...TEST_GAME, result: 'loss' });

    let sendCalls = 0;
    const sendGame = async (game: QueuedGame) => {
      sendCalls++;
      if (sendCalls === 2) throw new Error('Network error');
    };

    const sent = await flush(sendGame);
    expect(sent).toBe(1);
    expect(sendCalls).toBe(2);

    // One remaining (the one that failed)
    const remaining = getQueue();
    expect(remaining.length).toBe(1);
    expect(remaining[0].result).toBe('loss');
  });

  it('flush with empty queue returns 0', async () => {
    const sent = await flush(async () => {});
    expect(sent).toBe(0);
  });
});

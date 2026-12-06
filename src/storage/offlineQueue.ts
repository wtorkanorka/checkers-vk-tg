export type QueuedGame = {
  tempId: string;
  level: 2 | 4 | 6;
  result: 'win' | 'loss' | 'draw';
  movesCount: number;
  durationSec: number;
  moves: Array<{
    ply: number;
    from: number;
    to: number;
    piece: 'man' | 'king';
    captured: number[];
  }>;
  createdAt: number; // timestamp ms
};

const STORAGE_KEY = 'offline_queue';

/** Загрузить очередь из localStorage. */
function loadQueue(): QueuedGame[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

/** Сохранить очередь в localStorage. */
function saveQueue(queue: QueuedGame[]) {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch {
    /* ignore quota errors */
  }
}

/** Добавить запись в очередь неотправленных партий. */
export function enqueue(gameResult: Omit<QueuedGame, 'tempId' | 'createdAt'>) {
  const queue = loadQueue();
  const entry: QueuedGame = {
    ...gameResult,
    tempId: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  queue.push(entry);
  saveQueue(queue);
}

/** Получить текущую очередь (для отладки/проверки). */
export function getQueue(): QueuedGame[] {
  return loadQueue();
}

/** Очистить очередь (используется после успешной отправки). */
export function clearQueue() {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

/**
 * Попробовать отправить все накопленные партии.
 * Возвращает количество успешно отправленных.
 */
export async function flush(
  sendGame: (game: QueuedGame) => Promise<void>,
): Promise<number> {
  const queue = loadQueue();
  if (queue.length === 0) return 0;

  const remaining: QueuedGame[] = [];
  let sent = 0;

  for (const entry of queue) {
    try {
      await sendGame(entry);
      sent++;
    } catch {
      // Оставляем неотправленные записи в очереди
      remaining.push(entry);
    }
  }

  saveQueue(remaining);
  return sent;
}

/** Инициализировать обработчики flush при старте и при восстановлении сети. */
export function setupOfflineQueue(
  sendGame: (game: QueuedGame) => Promise<void>,
): () => void {
  // Flush при старте
  void flush(sendGame);

  // Flush при восстановлении сети
  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('online', () => void flush(sendGame));
  }

  return () => {
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('online', () => void flush(sendGame));
    }
  };
}

import type { Board, Color } from './board';
import type { Move } from './rules';
import { chooseMove } from './ai';

type WorkerRequest = {
  board: Board;
  side: Color;
  depth: number;
};

type WorkerResponse = {
  move: Move | null;
  error?: string;
};

self.addEventListener('message', (event: MessageEvent<WorkerRequest>) => {
  const { board, side, depth } = event.data;

  chooseMove(board, side, depth)
    .then((move) => {
      self.postMessage({ move } as WorkerResponse);
    })
    .catch((err: unknown) => {
      self.postMessage({
        move: null,
        error: err instanceof Error ? err.message : String(err),
      } as WorkerResponse);
    });
});

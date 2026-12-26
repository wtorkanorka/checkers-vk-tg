import { memo } from 'react';
import type { Cell } from '../game/board';
import Piece from './Piece';

type SquareProps = {
  field: number;
  cell: Cell;
  selected: boolean;
  highlighted: boolean;
  onClick: (field: number) => void;
};

// Board рендерит только тёмные (игровые) поля, поэтому фон всегда один из трёх состояний.
function Square({ field, cell, selected, highlighted, onClick }: SquareProps) {
  return (
    <button
      onClick={() => onClick(field)}
      className="w-full h-full aspect-square flex items-center justify-center p-0 outline-none transition-colors"
      style={{
        backgroundColor: highlighted
          ? '#4ade80'
          : selected
            ? '#fbbf24'
            : '#7695a3',
      }}
    >
      {cell && <Piece cell={cell} selected={selected} />}
    </button>
  );
}

export default memo(Square);

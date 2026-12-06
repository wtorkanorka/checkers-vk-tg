import type { Board, Cell } from "../game/board";
import type { Move } from "../game/rules";
import Square from "./Square";
import { useLogger } from "../hooks/useLogger";

type BoardProps = {
  board: Board;
  selectedField: number | null;
  highlightMoves: Move[];
  onSquareClick: (field: number) => void;
  size?: number;
  showNumbers?: boolean;
};

export default function Board({
  board,
  selectedField,
  highlightMoves,
  onSquareClick,
  size = 400,
  // showNumbers = false,
}: BoardProps) {
  const { log } = useLogger();
  const cellSize = size / 8;

  // Построить сетку 8x8: только тёмные поля имеют шашки
  const grid: { field: number; cell: Cell | null }[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const isDark =
        (row % 2 === 0 && col % 2 === 0) || (row % 2 === 1 && col % 2 === 1);
      if (isDark) {
        const field = row * 4 + Math.floor(col / 2) + 1;
        grid.push({ field, cell: board[field - 1] });
      } else {
        grid.push({ field: 0, cell: null });
      }
    }
  }

  log('Board: rendered', { boardSize: board.length, gridSize: grid.length });

  return (
    <div
      className="grid grid-cols-8 gap-0"
      style={{
        width: size,
        height: size,
        border: "2px solid #333",
        borderRadius: "4px",
      }}
    >
      {grid.map(({ field, cell }) => {
        if (!field) {
          return (
            <div
              key={`empty-${field}`}
              style={{ width: cellSize, height: cellSize }}
            />
          );
        }

        const selected = selectedField === field;
        const highlighted = highlightMoves.some(
          (m) => m.from === field || m.to === field,
        );

        return (
          <Square
            key={field}
            field={field}
            cell={cell}
            selected={selected}
            highlighted={highlighted}
            onClick={() => {
              log('Board: cell clicked', { field });
              onSquareClick(field);
            }}
            size={cellSize}
          />
        );
      })}
    </div>
  );
}

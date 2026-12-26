import { memo, useCallback, useMemo } from "react";
import type { Board as BoardState, Cell } from "../game/board";
import type { Move } from "../game/rules";
import Square from "./Square";

type BoardProps = {
  board: BoardState;
  selectedField: number | null;
  highlightMoves: Move[];
  onSquareClick: (field: number) => void;
};

type GridEntry = {
  key: string;
  field: number;
};

// Раскладка 8x8 неизменна — строим один раз на уровне модуля.
const GRID: GridEntry[] = (() => {
  const entries: GridEntry[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const isDark =
        (row % 2 === 0 && col % 2 === 0) || (row % 2 === 1 && col % 2 === 1);
      if (isDark) {
        const field = row * 4 + Math.floor(col / 2) + 1;
        entries.push({ key: `field-${field}`, field });
      } else {
        entries.push({ key: `light-${row}-${col}`, field: 0 });
      }
    }
  }
  return entries;
})();

function Board({
  board,
  selectedField,
  highlightMoves,
  onSquareClick,
}: BoardProps) {
  const highlightedFields = useMemo(() => {
    const fields = new Set<number>();
    for (const move of highlightMoves) {
      fields.add(move.from);
      fields.add(move.to);
    }
    return fields;
  }, [highlightMoves]);

  const handleSquareClick = useCallback(
    (field: number) => {
      onSquareClick(field);
    },
    [onSquareClick],
  );

  return (
    <div
      className="grid grid-cols-8 gap-0 w-full max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg aspect-square mx-auto"
      style={{
        border: "2px solid #333",
        borderRadius: "4px",
      }}
    >
      {GRID.map(({ key, field }) => {
        if (!field) {
          return <div key={key} className="w-full h-full aspect-square" />;
        }

        const cell: Cell = board[field - 1];

        return (
          <Square
            key={key}
            field={field}
            cell={cell}
            selected={selectedField === field}
            highlighted={highlightedFields.has(field)}
            onClick={handleSquareClick}
          />
        );
      })}
    </div>
  );
}

export default memo(Board);

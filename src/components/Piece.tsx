import type { Cell } from "../game/board";

type PieceProps = {
  cell: Cell;
  selected?: boolean;
  size?: number;
};

export default function Piece({
  cell,
  selected = false,
  size = 40,
}: PieceProps) {
  const isKing = cell?.king;
  const color = cell?.color;

  return (
    <div
      className="relative flex items-center justify-center"
      style={{
        width: size,
        height: size,
        backgroundColor: color === "white" ? "#ffffff" : "#1a1a1a",
        border: `2px solid ${color === "white" ? "#cccccc" : "#000000"}`,
        borderRadius: "50%",
        boxShadow: selected ? "0 0 0 3px #3390ec" : "0 2px 4px rgba(0,0,0,0.3)",
      }}
    >
      {isKing && (
        <div className="absolute inset-0 flex items-center justify-center text-[16px]">
          ♛
        </div>
      )}
    </div>
  );
}

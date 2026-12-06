import Piece from './Piece';

type SquareProps = {
  field: number;
  cell: any; // Cell | null
  selected: boolean;
  highlighted: boolean;
  onClick: (field: number) => void;
  size?: number;
};

export default function Square({
  field,
  cell,
  selected,
  highlighted,
  onClick,
  size = 60,
}: SquareProps) {
  const isDark =
    Math.floor((field - 1) / 4) % 2 === 0
      ? ((field - 1) % 4) % 2 === 0
      : ((field - 1) % 4) % 2 === 1;

  return (
    <button
      onClick={() => onClick(field)}
      className="flex items-center justify-center p-0 outline-none transition-colors"
      style={{
        width: size,
        height: size,
        backgroundColor: highlighted
          ? '#4ade80'
          : selected
            ? '#fbbf24'
            : isDark
              ? '#7695a3'
              : '#e8f0fe',
      }}
    >
      {cell && <Piece cell={cell} selected={selected} size={size * 0.7} />}
    </button>
  );
}

import { memo } from 'react';

type GameResultProps = {
  result: 'win' | 'loss' | 'draw';
  movesCount: number;
  durationSec: number;
  onPlayAgain: () => void;
  onMenu: () => void;
  mode?: 'ai' | 'hotseat';
};

const TITLES: Record<'win' | 'loss' | 'draw', string> = {
  win: 'Победа!',
  loss: 'Поражение',
  draw: 'Ничья',
};

const TITLES_HOTSEAT: Record<'win' | 'loss' | 'draw', string> = {
  win: 'Победа белых!',
  loss: 'Победа чёрных!',
  draw: 'Ничья',
};

const COLORS: Record<'win' | 'loss' | 'draw', string> = {
  win: 'text-green-700 bg-green-50',
  loss: 'text-red-700 bg-red-50',
  draw: 'text-amber-700 bg-amber-50',
};

function GameResult({ result, movesCount, durationSec, onPlayAgain, onMenu, mode = 'ai' }: GameResultProps) {
  const titles = mode === 'hotseat' ? TITLES_HOTSEAT : TITLES;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-xl p-6 max-w-sm w-full shadow-xl text-center border border-gray-200">
        <h2 className={`text-2xl font-bold mb-2 ${COLORS[result]}`}>{titles[result]}</h2>
        <p className="text-gray-600 mb-6">
          Ходов: {movesCount} &nbsp;|&nbsp; Время: {durationSec} сек
        </p>
        <button onClick={onPlayAgain} className="w-full py-2.5 mb-2 bg-blue-600 text-white rounded font-medium">
          Играть снова
        </button>
        <button onClick={onMenu} className="w-full py-2.5 border border-gray-300 rounded font-medium">
          В меню
        </button>
      </div>
    </div>
  );
}

export default memo(GameResult);

import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { webApp } from '../telegram/webApp';

const resultLabels: Record<'win' | 'loss' | 'draw', string> = {
  win: 'Победа!',
  loss: 'Поражение',
  draw: 'Ничья',
};

const resultColors: Record<'win' | 'loss' | 'draw', string> = {
  win: 'text-green-700 bg-green-50 border-green-200',
  loss: 'text-red-700 bg-red-50 border-red-200',
  draw: 'text-amber-700 bg-amber-50 border-amber-200',
};

export default function ResultScreen() {
  const status = useGameStore((s) => s.state.status);
  const moveNumber = useGameStore((s) => s.state.moveNumber);
  const level = useGameStore((s) => s.level);
  const startGame = useGameStore((s) => s.startGame);
  const finishGame = useGameStore((s) => s.finishGame);
  const navigate = useNavigate();

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  // Записать результат при первом отображении (повторное сохранение отсекается в сторе)
  useEffect(() => {
    if (status !== 'in_progress') {
      const result =
        status === 'white_wins' ? 'win'
        : status === 'black_wins' ? 'loss'
        : 'draw';
      void finishGame(result);
    }
  }, [status, finishGame]);

  const handlePlayAgain = useCallback(async () => {
    await startGame(level);
    navigate('/game');
  }, [startGame, level, navigate]);

  const handleMenu = useCallback(() => {
    navigate('/');
  }, [navigate]);

  const resultType =
    status === 'white_wins' ? 'win'
    : status === 'black_wins' ? 'loss'
    : 'draw';

  return (
    <div
      className="min-h-screen p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
        color: 'var(--tg-theme-text-color, #000000)',
      }}
    >
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Игра окончена</h1>

        <div
          className={`p-6 rounded-xl text-center mb-6 border ${resultColors[resultType]}`}
        >
          <h2 className="text-2xl font-bold mb-2">{resultLabels[resultType]}</h2>
          <p className="text-sm mb-4">
            Ходов: {moveNumber}
          </p>
        </div>

        <button
          onClick={handlePlayAgain}
          className="w-full py-3 mb-3 bg-blue-600 text-white rounded font-medium"
        >
          Играть снова
        </button>

        <button
          onClick={handleMenu}
          className="w-full py-3 border border-gray-300 rounded font-medium"
        >
          В меню
        </button>
      </div>
    </div>
  );
}
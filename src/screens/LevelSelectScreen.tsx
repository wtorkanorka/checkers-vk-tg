import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGameStore } from '../store/gameStore';
import { webApp, getSafeAreaCss } from '../telegram/webApp';

type LevelOption = {
  value: 2 | 4 | 6;
  label: string;
};

const LEVELS: LevelOption[] = [
  { value: 2, label: 'Лёгкий (глубина 2)' },
  { value: 4, label: 'Средний (глубина 4)' },
  { value: 6, label: 'Сложный (глубина 6)' },
];

export default function LevelSelectScreen() {
  const startGame = useGameStore((s) => s.startGame);
  const navigate = useNavigate();

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  const handleSelect = useCallback(
    (level: 2 | 4 | 6) => {
      startGame(level).then(() => {
        navigate('/game');
      });
    },
    [startGame, navigate],
  );

  const handleBack = useCallback(() => navigate('/'), [navigate]);

  return (
    <div
      className="min-h-screen p-4 sm:p-6"
      style={{
        backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
        color: 'var(--tg-theme-text-color, #000000)',
        padding: getSafeAreaCss(),
      }}
    >
      <div className="w-full max-w-md sm:max-w-lg lg:max-w-xl mx-auto">
        <h1 className="text-xl font-bold mb-6">Выбор сложности</h1>

        {LEVELS.map((l) => (
          <button
            key={l.value}
            onClick={() => handleSelect(l.value)}
            className="w-full py-3 mb-3 border border-blue-600 bg-blue-50 text-blue-800 rounded font-medium"
          >
            {l.label}
          </button>
        ))}

        <button onClick={handleBack} className="w-full py-3 border border-gray-300 rounded font-medium">
          Назад
        </button>
      </div>
    </div>
  );
}

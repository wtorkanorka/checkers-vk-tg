import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { webApp, getSafeAreaCss } from '../telegram/webApp';

const RULES_TEXT = `
Русские шашки — игра для двух игроков на доске 8×8 с 32 тёмными полями (нумеруются 1–32).

1. Простая шашка ходит вперёд на 1 клетку по диагонали.
2. Простая шашка бьёт вперёд и назад, прыгая через соседнюю шашку на свободное поле за ней.
3. Дамка ходит и бьёт на любое расстояние по диагонали.
4. Взятие обязательно. Если есть хотя бы одно взятие — ходы без взятия запрещены.
5. При цепочке взятий игрок обязан продолжить бить в том же ходу.
6. Превращение в дамку происходит сразу при достижении последнего ряда.
7. Не требуется бить максимальное количество шашек — любой вариант взятия допустим.
8. При цепочке взятий нельзя бить одну и ту же шашку дважды (турецкий удар).
`;

export default function RulesScreen() {
  const navigate = useNavigate();

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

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
        <h1 className="text-xl font-bold mb-6">Правила русских шашек</h1>

        <div className="bg-white rounded-xl p-6 border border-gray-200 mb-6">
          <p className="text-sm leading-relaxed text-gray-700">
            {RULES_TEXT.trim()}
          </p>
        </div>

        <button
          onClick={handleBack}
          className="w-full py-3 border border-gray-300 rounded font-medium"
        >
          Назад
        </button>
      </div>
    </div>
  );
}
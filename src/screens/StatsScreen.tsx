import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStats } from '../hooks/useStats';
import { useToast } from '../hooks/useToast';
import { webApp, getSafeAreaCss } from '../telegram/webApp';
import Card from '../components/Card';

export default function StatsScreen() {
  const { stats, loading, error } = useStats();
  const { show } = useToast();
  const navigate = useNavigate();

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  const handleBack = useCallback(() => navigate('/'), [navigate]);

  useEffect(() => {
    if (error) show(error, 'error');
  }, [error, show]);

  if (loading) {
    return (
      <div className="min-h-screen p-4 flex items-center justify-center" style={{ padding: getSafeAreaCss() }}>
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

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
        <h1 className="text-xl font-bold mb-6">Моя статистика</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded mb-6">
            {error}
          </div>
        )}

        {!stats ? null : (
          <>
            <Card title="Общее">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold">{stats.totalGames}</div>
                  <div className="text-sm text-gray-600">Партий</div>
                </div>
                <div>
                  <div className="text-2xl font-bold">{stats.wins}</div>
                  <div className="text-sm text-gray-600">Побед</div>
                </div>
              </div>
            </Card>

            <Card title="Показатели">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold">{stats.winRate}%</div>
                  <div className="text-sm text-gray-600">Доля побед</div>
                </div>
                <div>
                  <div className="text-2xl font-bold">{stats.avgDuration}</div>
                  <div className="text-sm text-gray-600">Средняя длина (ходов)</div>
                </div>
              </div>
            </Card>

            <Card title="Активность по неделям">
              <div className="space-y-2">
                {stats.weeklyActivity.map((w) => (
                  <div key={w.date} className="flex justify-between text-sm">
                    <span>{w.date}</span>
                    <span className="font-medium">{w.count}</span>
                  </div>
                ))}
              </div>
            </Card>
          </>
        )}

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
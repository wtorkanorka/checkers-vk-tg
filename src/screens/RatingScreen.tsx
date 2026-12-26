import { useEffect, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getGroupRating, type RatingRow } from '../api/reports';
import { getErrorMessage } from '../utils/errorMessage';
import { webApp, getSafeAreaCss } from '../telegram/webApp';
import Card from '../components/Card';
import Table from '../components/Table';

const RATING_COLUMNS = [
  { key: 'display_name', label: 'Имя', className: 'text-left' },
  { key: 'wins', label: 'Побед' },
];

export default function RatingScreen() {
  const { user } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [rating, setRating] = useState<RatingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  useEffect(() => {
    async function loadRating() {
      try {
        const data = await getGroupRating();
        setRating(data);
      } catch (err) {
        const msg = getErrorMessage(err);
        setError(msg);
        show('Не удалось загрузить рейтинг', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadRating();
  }, [show]);

  const handleBack = useCallback(() => navigate('/'), [navigate]);

  const displayName = user?.display_name;
  const highlightRow = useCallback(
    (row: RatingRow) => Boolean(displayName && row.display_name === displayName),
    [displayName],
  );
  const rowClassName = useCallback(
    (row: RatingRow) =>
      displayName && row.display_name === displayName
        ? 'bg-blue-50 font-medium'
        : '',
    [displayName],
  );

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
        <h1 className="text-xl font-bold mb-6">Рейтинг группы</h1>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded mb-6">
            {error}
          </div>
        )}

        <Card>
          <Table
            columns={RATING_COLUMNS}
            data={rating}
            highlightRow={highlightRow}
            rowClassName={rowClassName}
          />
        </Card>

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
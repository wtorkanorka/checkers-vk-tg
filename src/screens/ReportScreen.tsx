import { useEffect, useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { getGroupReport, downloadCsv } from '../api/reports';
import { webApp, getSafeAreaCss } from '../telegram/webApp';
import Card from '../components/Card';
import Table from '../components/Table';

export default function ReportScreen() {
  const { isTeacher } = useAuth();
  const { show } = useToast();
  const navigate = useNavigate();
  const [report, setReport] = useState<Array<{
    display_name: string;
    games_count: number;
    wins: number;
    win_rate: number;
    last_activity?: string | null;
  }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [period, setPeriod] = useState({ from: '', to: '' });

  useEffect(() => {
    webApp.init();
    webApp.showBackButton(true, () => navigate('/'));
  }, [navigate]);

  // Устанавливаем период по умолчанию: последний месяц
  useEffect(() => {
    const now = new Date();
    const from = new Date(now);
    from.setMonth(now.getMonth() - 1);
    setPeriod({
      from: from.toISOString().split('T')[0],
      to: now.toISOString().split('T')[0],
    });
  }, []);

  useEffect(() => {
    if (!period.from || !period.to) return;

    async function loadReport() {
      try {
        setLoading(true);
        const data = await getGroupReport({ from: period.from, to: period.to });
        setReport(data);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setError(msg);
        show('Не удалось загрузить отчёт', 'error');
      } finally {
        setLoading(false);
      }
    }
    loadReport();
  }, [period, show]);

  const handleBack = useCallback(() => navigate('/'), [navigate]);

  const handleDownloadCsv = useCallback(async () => {
    if (!period.from || !period.to) return;
    try {
      setLoading(true);
      const csv = await downloadCsv({ from: period.from, to: period.to });
      const url = URL.createObjectURL(
        new Blob([csv], { type: 'text/csv;charset=utf-8' }),
      );
      webApp.downloadFile(url, 'group_report.csv');
      URL.revokeObjectURL(url);
      show('CSV файл скачан', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setError(msg);
      show('Не удалось скачать CSV', 'error');
    } finally {
      setLoading(false);
    }
  }, [period, show]);

  if (!isTeacher) {
    return (
      <div className="min-h-screen p-4 flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl font-bold mb-2">Доступ ограничен</h2>
          <p className="text-sm text-gray-600">
            Отчёт по группе доступен только преподавателям.
          </p>
          <button
            onClick={handleBack}
            className="mt-4 py-3 border border-gray-300 rounded font-medium"
          >
            Назад
          </button>
        </div>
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
        <h1 className="text-xl font-bold mb-6">Отчёт по группе</h1>

        <div className="space-y-3 mb-6">
          <div>
            <label className="block text-sm font-medium mb-1">Пеiod:</label>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="date"
                value={period.from}
                onChange={(e) =>
                  setPeriod({ ...period, from: e.target.value })
                }
                className="px-2 py-2 border border-gray-300 rounded text-sm"
              />
              <input
                type="date"
                value={period.to}
                onChange={(e) => setPeriod({ ...period, to: e.target.value })}
                className="px-2 py-2 border border-gray-300 rounded text-sm"
              />
            </div>
          </div>
          <button
            onClick={handleDownloadCsv}
            disabled={loading}
            className="w-full py-3 bg-blue-600 text-white rounded font-medium disabled:opacity-50"
          >
            {loading ? 'Выгружаем…' : 'Выгрузить CSV'}
          </button>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-700 p-4 rounded mb-6">
            {error}
          </div>
        )}

        <Card>
          <Table
            columns={[
              { key: 'display_name', label: 'Имя', className: 'text-left' },
              { key: 'games_count', label: 'Партий' },
              { key: 'wins', label: 'Побед' },
              { key: 'win_rate', label: 'Доля,%' },
              { key: 'last_activity', label: 'Активность' },
            ]}
            data={report}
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
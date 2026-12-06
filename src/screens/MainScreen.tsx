import { useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useLogger } from '../hooks/useLogger';
import { webApp, getSafeAreaCss } from '../telegram/webApp';

export default function MainScreen() {
  const { user, isLoading, isTeacher, signIn } = useAuth();
  const { show } = useToast();
  const { log, error } = useLogger();
  const navigate = useNavigate();

  log('MainScreen: mounted');

  useEffect(() => {
    log('MainScreen: initializing Telegram WebApp');
    webApp.init();
    webApp.showBackButton(false);

    // Авторизация через Telegram initData
    const initData = webApp.getInitData();
    if (initData && !user) {
      log('MainScreen: Telegram initData found, attempting signIn');
      signIn(initData).catch((err) => {
        error('MainScreen: Auth error', err instanceof Error ? err.stack : String(err));
        show('Ошибка авторизации. Попробуйте ещё раз.', 'error');
      });
    }
  }, [user, signIn, show, log, error]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" style={{ padding: getSafeAreaCss() }}>
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  const handlePlay = useCallback(() => {
    log('MainScreen: navigate to /levels');
    navigate('/levels');
  }, [navigate, log]);
  const handleRules = useCallback(() => {
    log('MainScreen: navigate to /rules');
    navigate('/rules');
  }, [navigate, log]);
  const handlePuzzles = useCallback(() => {
    log('MainScreen: navigate to /puzzles');
    navigate('/puzzles');
  }, [navigate, log]);
  const handleStats = useCallback(() => {
    log('MainScreen: navigate to /stats');
    navigate('/stats');
  }, [navigate, log]);
  const handleRating = useCallback(() => {
    log('MainScreen: navigate to /rating');
    navigate('/rating');
  }, [navigate, log]);
  const handleReport = useCallback(() => {
    log('MainScreen: navigate to /report');
    navigate('/report');
  }, [navigate, log]);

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
        <h1 className="text-2xl font-bold mb-6 text-center">Русские шашки</h1>

        {user && (
          <div className="mb-6 text-center text-sm">
            {user.display_name} ({user.role === 'teacher' ? 'преподаватель' : 'учащийся'})
          </div>
        )}

        <button onClick={handlePlay} className="w-full py-3 mb-3 bg-blue-600 text-white rounded font-medium">
          Играть с компьютером
        </button>

        <button onClick={handlePuzzles} className="w-full py-3 mb-3 border border-gray-300 rounded font-medium">
          Задачи
        </button>

        <button onClick={handleRules} className="w-full py-3 mb-3 border border-gray-300 rounded font-medium">
          Правила
        </button>

        <button onClick={handleStats} className="w-full py-3 mb-3 border border-gray-300 rounded font-medium">
          Моя статистика
        </button>

        <button onClick={handleRating} className="w-full py-3 mb-3 border border-gray-300 rounded font-medium">
          Рейтинг группы
        </button>

        {isTeacher && (
          <button onClick={handleReport} className="w-full py-3 border border-gray-300 rounded font-medium">
            Отчёт по группе
          </button>
        )}
      </div>
    </div>
  );
}

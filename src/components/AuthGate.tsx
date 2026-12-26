import type { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../hooks/useToast';
import { useLogger } from '../hooks/useLogger';
import { webApp, getSafeAreaCss } from '../telegram/webApp';

/**
 * Блокирует весь интерфейс, пока идёт проверка сессии/вход.
 * При ошибке входа показывает экран с кнопкой повторной попытки.
 */
export default function AuthGate({ children }: { children: ReactNode }) {
  const { isLoading, isLoggingIn, authError, signIn } = useAuth();
  const { show } = useToast();
  const { log } = useLogger();

  const handleRetry = () => {
    const initData = webApp.getInitData();
    if (!initData) {
      log('AuthGate: no initData for retry');
      show(
        'Нет данных инициализации Telegram. Откройте приложение через бота.',
        'error',
      );
      return;
    }
    log('AuthGate: retrying signIn');
    void signIn(initData);
  };

  if (isLoading || isLoggingIn) {
    return (
      <div
        className="fixed inset-0 z-[150000] flex items-center justify-center p-4"
        style={{
          backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
          color: 'var(--tg-theme-text-color, #000000)',
          padding: getSafeAreaCss(),
        }}
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-sm">
            {isLoading ? 'Проверка сессии…' : 'Выполняется вход…'}
          </p>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div
        className="fixed inset-0 z-[150000] flex items-center justify-center p-4"
        style={{
          backgroundColor: 'var(--tg-theme-bg-color, #ffffff)',
          color: 'var(--tg-theme-text-color, #000000)',
          padding: getSafeAreaCss(),
        }}
      >
        <div className="w-full max-w-md">
          <div className="bg-red-50 border border-red-200 text-red-700 p-6 rounded-xl text-center shadow-sm">
            <h2 className="text-xl font-bold mb-2">Не удалось войти</h2>
            <p className="text-sm mb-4 break-words">{authError}</p>
            <button
              onClick={handleRetry}
              className="w-full py-3 bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition"
            >
              Повторить вход
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

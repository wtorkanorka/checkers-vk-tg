import { createRoot } from 'react-dom/client';
import './global.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogPanel } from './components/LogPanel';
import { logger } from './utils/logger';

logger.log('=== Application starting ===');

// Перехватываем неотловленные ошибки и rejecting промисы, чтобы они попадали в панель логов на экране
logger.captureGlobalErrors();

const container = document.getElementById('root');
if (!container) {
  logger.error('DOM element #root not found');
  throw new Error('DOM element #root not found');
}

const root = createRoot(container);

try {
  root.render(
    <>
      <ErrorBoundary fallback={<div id="error-root" />}>
        <App />
      </ErrorBoundary>
      <LogPanel />
    </>,
  );
  logger.log('Application mounted successfully');
} catch (err) {
  logger.error('Failed to mount application', err instanceof Error ? err.stack : undefined);
  // Рендерим только панель логов, чтобы пользователь увидел ошибку
  root.render(<LogPanel />);
}

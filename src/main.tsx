import { createRoot } from 'react-dom/client';
import './global.css';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LogPanel } from './components/LogPanel';
import { logger } from './utils/logger';

// Перехватываем неотловленные ошибки и rejecting промисы, чтобы они попадали в панель логов на экране
logger.captureGlobalErrors();

const root = createRoot(document.getElementById('root')!);
root.render(
  <ErrorBoundary>
    <App />
    <LogPanel />
  </ErrorBoundary>
);

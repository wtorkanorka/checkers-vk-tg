// import { createRoot } from "react-dom/client";
// import "./global.css";
// import App from "./App.tsx";
// import { ErrorBoundary } from "./components/ErrorBoundary";
// import { LogPanel } from "./components/LogPanel";
// import { logger } from "./utils/logger";

// logger.log("=== Application starting ===");

// logger.captureGlobalErrors();

// const originalConsoleError = console.error.bind(console);
// const originalConsoleWarn = console.warn.bind(console);
// console.error = (...args: unknown[]) => {
//   logger.error("Console error", args.map((a) => String(a)).join(" "));
//   originalConsoleError(...args);
// };
// console.warn = (...args: unknown[]) => {
//   logger.warn("Console warn", args.map((a) => String(a)).join(" "));
//   originalConsoleWarn(...args);
// };

// const container = document.getElementById("root");
// if (!container) {
//   logger.error("DOM element #root not found");
//   throw new Error("DOM element #root not found");
// }

// const root = createRoot(container);

// try {
//   root.render(
//     <>
//       <ErrorBoundary>
//         <App />
//       </ErrorBoundary>
//       <LogPanel />
//     </>,
//   );
//   logger.log("Application mounted successfully");
// } catch (err) {
//   logger.error(
//     "Failed to mount application",
//     err instanceof Error ? err.stack : undefined,
//   );
//   root.render(<LogPanel />);
// }
import { createRoot } from "react-dom/client";
import "./global.css";
import App from "./App.tsx";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { LogPanel } from "./components/LogPanel";
import { logger } from "./utils/logger";

logger.log("=== Application starting ===");

// Перехватываем неотловленные ошибки и rejecting промисы
logger.captureGlobalErrors();

// ВАЖНО: Мы удалили отсюда переопределение console.error и console.warn.
// Теперь они безопасно переопределены внутри самого файла utils/logger.ts,
// что защищает приложение от бесконечной рекурсии (Maximum call stack size exceeded).

const container = document.getElementById("root");
if (!container) {
  logger.error("DOM element #root not found");
  throw new Error("DOM element #root not found");
}

const root = createRoot(container);

try {
  root.render(
    <>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
      <LogPanel />
    </>,
  );
  logger.log("Application mounted successfully");
} catch (err) {
  logger.error(
    "Failed to mount application",
    err instanceof Error ? err.stack : undefined,
  );
  root.render(<LogPanel />);
}

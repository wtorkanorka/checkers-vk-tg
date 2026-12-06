export type LogLevel = 'log' | 'info' | 'warn' | 'error';

export interface LogSource {
  file: string;
  line: number;
  column?: number;
}

export interface LogEntry {
  id: string;
  level: LogLevel;
  message: string;
  stack?: string;
  source?: LogSource;
  timestamp: number;
}

type LogListener = (entry: LogEntry) => void;

const LOG_FILES = ['logger.ts', 'useLogger.ts', 'ErrorBoundary.tsx'];

/** Пытается извлечь файл:строку из первого фрейма стека, который не принадлежит самому логгеру. */
function extractSource(stack: string): LogSource | undefined {
  const lines = stack.split('\n');
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    // Примеры форматов:
    //   at Logger.log (http://localhost:5173/src/utils/logger.ts:25:11)
    //   at http://localhost:5173/src/screens/GameScreen.tsx:25:15
    //   at useLogger.log (webpack-internal:///./src/hooks/useLogger.ts:12:20)
    const match = line.match(/\(?([^\s)]+):(\d+):(\d+)\)?\s*$/);
    if (!match) continue;
    const file = match[1];
    const lineNum = parseInt(match[2], 10);
    const column = parseInt(match[3], 10);
    const fileName = file.split('/').pop()?.split('\\').pop() || file;
    if (LOG_FILES.some((f) => fileName.includes(f))) continue;
    if (fileName.includes('node_modules')) continue;
    return { file, line: lineNum, column: Number.isNaN(column) ? undefined : column };
  }
  return undefined;
}

class Logger {
  private entries: LogEntry[] = [];
  private listeners: Set<LogListener> = new Set();
  private readonly maxEntries = 500;

  subscribe(listener: LogListener) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getEntries() {
    return [...this.entries];
  }

  private add(level: LogLevel, message: string, stack?: string) {
    const source = stack ? extractSource(stack) : undefined;
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      level,
      message: String(message),
      stack,
      source,
      timestamp: Date.now(),
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
    this.listeners.forEach((listener) => listener(entry));
  }

  log(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add('log', String(message), stack);
    console.log(message, ...optionalParams);
  }

  info(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add('info', String(message), stack);
    console.info(message, ...optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add('warn', String(message), stack);
    console.warn(message, ...optionalParams);
  }

  error(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add('error', String(message), stack);
    console.error(message, ...optionalParams);
  }

  /** Перехватывает неотловленные ошибки и rejecting промисы, чтобы они popsали в панель логов. */
  captureGlobalErrors() {
    const originalOnError = window.onerror;
    window.onerror = (message, source, lineno, colno, error) => {
      const errStack = error?.stack;
      this.error(
        `Uncaught error: ${message}\n${source}:${lineno}:${colno}`,
        errStack
      );
      originalOnError?.call(window, message, source, lineno, colno, error);
      return false;
    };

    const originalUnhandledRejection = window.onunhandledrejection;
    window.onunhandledrejection = (event) => {
      const errStack = event.reason?.stack;
      this.error(`Unhandled promise rejection: ${event.reason}`, errStack);
      originalUnhandledRejection?.call(window, event);
    };
  }
}

export const logger = new Logger();


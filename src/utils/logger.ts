export type LogLevel = 'log' | 'info' | 'warn' | 'error';

export interface LogEntry {
  id: string;
  level: LogLevel;
  message: string;
  stack?: string;
  timestamp: number;
}

type LogListener = (entry: LogEntry) => void;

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
    const entry: LogEntry = {
      id: crypto.randomUUID(),
      level,
      message: String(message),
      stack,
      timestamp: Date.now(),
    };
    this.entries.push(entry);
    if (this.entries.length > this.maxEntries) {
      this.entries.shift();
    }
    this.listeners.forEach((listener) => listener(entry));
  }

  log(message: unknown, ...optionalParams: unknown[]) {
    this.add('log', String(message));
    console.log(message, ...optionalParams);
  }

  info(message: unknown, ...optionalParams: unknown[]) {
    this.add('info', String(message));
    console.info(message, ...optionalParams);
  }

  warn(message: unknown, ...optionalParams: unknown[]) {
    this.add('warn', String(message));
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
      this.error(
        `Uncaught error: ${message}\n${source}:${lineno}:${colno}`,
        error?.stack
      );
      originalOnError?.call(window, message, source, lineno, colno, error);
      return false;
    };

    const originalUnhandledRejection = window.onunhandledrejection;
    window.onunhandledrejection = (event) => {
      this.error(`Unhandled promise rejection: ${event.reason}`, event.reason?.stack);
      originalUnhandledRejection?.call(window, event);
    };
  }
}

export const logger = new Logger();

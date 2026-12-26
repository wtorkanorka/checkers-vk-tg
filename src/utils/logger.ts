export type LogLevel = "log" | "info" | "warn" | "error";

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

const LOG_FILES = ["logger.ts", "useLogger.ts", "ErrorBoundary.tsx"];

// Сохраняем оригинальные методы консоли, чтобы не вызывать бесконечную рекурсию
const originalConsole = {
  log: console.log.bind(console),
  info: console.info.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
};

/** Пытается извлечь файл:строку из первого фрейма стека, который не принадлежит самому логгеру. */
function extractSource(stack: string): LogSource | undefined {
  const lines = stack.split("\n");
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    const match = line.match(/\(?([^\s)]+):(\d+):(\d+)\)?\s*$/);
    if (!match) continue;
    const file = match[1];
    const lineNum = parseInt(match[2], 10);
    const column = parseInt(match[3], 10);
    const fileName = file.split("/").pop()?.split("\\").pop() || file;
    if (LOG_FILES.some((f) => fileName.includes(f))) continue;
    if (fileName.includes("node_modules")) continue;
    return {
      file,
      line: lineNum,
      column: Number.isNaN(column) ? undefined : column,
    };
  }
  return undefined;
}

function formatDetail(value: unknown): string {
  if (value instanceof Error) return `${value.name}: ${value.message}`;
  if (typeof value === "string") return value;
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    value === null ||
    value === undefined
  ) {
    return String(value);
  }
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Собирает сообщение с деталями (optionalParams), чтобы они попадали в панель логов. */
function formatMessage(message: unknown, optionalParams: unknown[]): string {
  const base = String(message);
  if (optionalParams.length === 0) return base;
  return `${base} ${optionalParams.map(formatDetail).join(" ")}`;
}

class Logger {
  private entries: LogEntry[] = [];
  private listeners: Set<LogListener> = new Set();
  private readonly maxEntries = 500;
  private nextId = 0;

  // Флаг защиты от рекурсии
  private isLogging = false;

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
    if (this.isLogging) return;
    this.isLogging = true;

    try {
      const source = stack ? extractSource(stack) : undefined;
      const entry: LogEntry = {
        id: String(++this.nextId),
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
    } finally {
      this.isLogging = false;
    }
  }

  log(message: unknown, ...optionalParams: unknown[]) {
    this.add("log", formatMessage(message, optionalParams));
    originalConsole.log(message, ...optionalParams); // Используем оригинал
  }

  info(message: unknown, ...optionalParams: unknown[]) {
    this.add("info", formatMessage(message, optionalParams));
    originalConsole.info(message, ...optionalParams); // Используем оригинал
  }

  warn(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add("warn", formatMessage(message, optionalParams), stack);
    originalConsole.warn(message, ...optionalParams); // Используем оригинал
  }

  error(message: unknown, ...optionalParams: unknown[]) {
    const stack = new Error().stack;
    this.add("error", formatMessage(message, optionalParams), stack);
    originalConsole.error(message, ...optionalParams); // Используем оригинал
  }

  /** Перехватывает неотловленные ошибки и rejecting промисы, чтобы они попадали в панель логов. */
  captureGlobalErrors() {
    const originalOnError = window.onerror;
    window.onerror = (message, source, lineno, colno, error) => {
      const errStack = error?.stack;
      this.error(
        `Uncaught error: ${message}\n${source}:${lineno}:${colno}`,
        errStack,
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

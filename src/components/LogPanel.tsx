import { memo, useCallback, useEffect, useMemo, useState } from "react";
import { logger, type LogEntry, type LogLevel } from "../utils/logger";

const LEVEL_COLORS: Record<LogLevel, string> = {
  log: "text-gray-300 border-transparent",
  info: "text-blue-300 border-blue-500/30",
  warn: "text-yellow-300 border-yellow-500/30",
  error: "text-red-300 border-red-500/30",
};

const LEVEL_LABELS: Record<LogLevel, string> = {
  log: "LOG",
  info: "INFO",
  warn: "WARN",
  error: "ERROR",
};

const MAX_STORED_ENTRIES = 500;

function formatTime(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString("ru-RU", { hour12: false });
}

const LogRow = memo(function LogRow({ entry }: { entry: LogEntry }) {
  return (
    <div className="flex gap-2 p-1.5 rounded bg-black/30 border border-transparent hover:border-blue-500/40 transition">
      <span
        className={`w-16 shrink-0 inline-block px-1.5 py-0.5 rounded text-[10px] font-bold tracking-wider uppercase ${LEVEL_COLORS[entry.level]}`}
      >
        {LEVEL_LABELS[entry.level]}
      </span>
      <span className="text-[10px] text-gray-500 shrink-0 w-20 truncate">
        {formatTime(entry.timestamp)}
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] leading-tight break-words truncate text-gray-200">
          {entry.message}
        </p>
        {entry.source && (
          <p className="text-[9px] leading-tight break-words truncate text-gray-500 mt-0.5">
            {entry.source.file.split("/").pop()}:{entry.source.line}
            {entry.source.column != null ? `:${entry.source.column}` : ""}
          </p>
        )}
      </div>
    </div>
  );
});

interface LogPanelProps {
  maxVisible?: number;
}

export function LogPanel({ maxVisible = 200 }: LogPanelProps) {
  const [entries, setEntries] = useState<LogEntry[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<"all" | "errors">("all");
  const [filter, setFilter] = useState("");

  // Подписка на логгер только пока панель развёрнута:
  // в свёрнутом виде новые логи не вызывают ререндеров.
  useEffect(() => {
    if (!expanded) return;
    const unsubscribe = logger.subscribe((entry) => {
      setEntries((prev) => [entry, ...prev].slice(0, MAX_STORED_ENTRIES));
    });
    return unsubscribe;
  }, [expanded]);

  const { filtered, allCount, errorCount } = useMemo(() => {
    const needle = filter.toLowerCase();
    const errors = entries.filter((e) => e.level === "error");
    const source = tab === "errors" ? errors : entries;
    const visible = source
      .filter((e) => !needle || e.message.toLowerCase().includes(needle))
      .slice(0, maxVisible);
    return {
      filtered: visible,
      allCount: entries.length - errors.length,
      errorCount: errors.length,
    };
  }, [entries, tab, filter, maxVisible]);

  const clear = useCallback(() => setEntries([]), []);
  const toggle = useCallback(() => {
    if (!expanded) setEntries(logger.getEntries());
    setExpanded((prev) => !prev);
  }, [expanded]);

  return (
    <>
      {!expanded && (
        <button
          onClick={toggle}
          aria-label="Развернуть панель логов"
          className="fixed right-4 bottom-4 z-[100000] flex items-center gap-2 px-3 py-2 rounded-lg bg-blue-900/90 border border-blue-500 text-blue-100 text-xs shadow-xl hover:bg-blue-800 transition"
        >
          <span>🪵</span>
          <span>Логи</span>
        </button>
      )}

      {expanded && (
        <div className="fixed right-4 top-4 z-[100000] w-[420px] max-h-[80vh] flex flex-col rounded-lg border border-blue-500/30 bg-blue-950/95 backdrop-blur text-sm shadow-2xl text-gray-200">
          <div className="flex items-center justify-between px-4 py-3 border-b border-blue-500/20 bg-blue-900/50 rounded-t-lg">
            <h2 className="flex items-center gap-2 font-semibold text-blue-100">
              <span>🪵</span> Логи приложения
            </h2>
            <div className="flex gap-1">
              <button
                onClick={clear}
                className="px-2 py-1 rounded text-xs text-red-300 hover:bg-red-500/20 transition"
                title="Очистить"
              >
                Очистить
              </button>
              <button
                onClick={toggle}
                className="px-2 py-1 rounded text-xs text-gray-300 hover:bg-white/10 transition"
                title="Свернуть"
              >
                ×
              </button>
            </div>
          </div>

          <div className="px-4 py-2 flex gap-2 border-b border-blue-500/10">
            <button
              onClick={() => setTab("all")}
              className={`px-3 py-1 rounded text-xs font-medium transition ${
                tab === "all"
                  ? "bg-blue-600 text-white"
                  : "text-gray-400 hover:text-white hover:bg-white/10"
              }`}
            >
              Все ({allCount})
            </button>
            <button
              onClick={() => setTab("errors")}
              className={`px-3 py-1 rounded text-xs font-medium transition ${
                tab === "errors"
                  ? "bg-red-600/60 text-red-100"
                  : "text-gray-400 hover:text-white hover:bg-white/10"
              }`}
            >
              Ошибки ({errorCount})
            </button>
          </div>

          <div className="px-4 py-2">
            <input
              type="text"
              placeholder="Фильтр по тексту…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="w-full px-2 py-1 rounded bg-black/40 border border-blue-500/20 text-gray-200 placeholder-gray-500 text-xs focus:outline-none focus:border-blue-400"
            />
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filtered.length === 0 ? (
              <div className="text-center py-4 text-gray-500 text-xs italic">
                Записей нет
              </div>
            ) : (
              filtered.map((entry) => <LogRow key={entry.id} entry={entry} />)
            )}
          </div>
        </div>
      )}
    </>
  );
}

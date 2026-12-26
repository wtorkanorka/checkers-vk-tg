import * as React from 'react';
import type { ReactNode } from 'react';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

export type ToastType = 'success' | 'error' | 'info';

export type ToastItem = {
  id: string;
  type: ToastType;
  message: string;
  duration?: number;
};

type ToastActionsType = {
  show: (message: string, type?: ToastType, duration?: number) => string;
  hide: (id: string) => void;
};

type ToastStateType = {
  toasts: ToastItem[];
};

// Действия и состояние разделены: показ тоста не должен ререндерить все экраны,
// которым нужен только show().
const ToastActionsContext = createContext<ToastActionsType | undefined>(undefined);
const ToastStateContext = createContext<ToastStateType | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const hide = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message: string, type: ToastType = 'info', duration = 4000) => {
      const id = crypto.randomUUID();
      setToasts((prev) => [...prev, { id, type, message, duration }]);
      if (duration > 0) {
        setTimeout(() => hide(id), duration);
      }
      return id;
    },
    [hide],
  );

  const actions = useMemo<ToastActionsType>(() => ({ show, hide }), [show, hide]);
  const state = useMemo<ToastStateType>(() => ({ toasts }), [toasts]);

  return React.createElement(
    ToastActionsContext.Provider,
    { value: actions },
    React.createElement(ToastStateContext.Provider, { value: state }, children),
  );
}

export function useToast() {
  const ctx = useContext(ToastActionsContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}

export function useToastState() {
  const ctx = useContext(ToastStateContext);
  if (!ctx) throw new Error('useToastState must be used within ToastProvider');
  return ctx;
}
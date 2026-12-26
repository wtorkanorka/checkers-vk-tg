import { memo, useCallback } from "react";
import type { ReactNode } from "react";
import { ToastProvider, useToast, useToastState, type ToastItem } from "./hooks/useToast";
import Toast from "./components/Toast";

const ToastRow = memo(function ToastRow({
  toast,
  hide,
}: {
  toast: ToastItem;
  hide: (id: string) => void;
}) {
  const onClose = useCallback(() => hide(toast.id), [hide, toast.id]);
  return <Toast message={toast.message} visible type={toast.type} onClose={onClose} />;
});

function ToastList() {
  const { toasts } = useToastState();
  const { hide } = useToast();
  return (
    <>
      {toasts.map((t) => (
        <ToastRow key={t.id} toast={t} hide={hide} />
      ))}
    </>
  );
}

export const Layout = ({ children }: { children: ReactNode }) => {
  return (
    <ToastProvider>
      <div>{children}</div>
      <ToastList />
    </ToastProvider>
  );
};

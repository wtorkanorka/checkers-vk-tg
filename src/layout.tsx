import type { ReactNode } from "react";
import { ToastProvider, useToast } from "./hooks/useToast";
import Toast from "./components/Toast";

function ToastList() {
  const { toasts, hide } = useToast();
  return (
    <>
      {toasts.map((t) => (
        <Toast
          key={t.id}
          message={t.message}
          visible
          type={t.type}
          onClose={() => hide(t.id)}
        />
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

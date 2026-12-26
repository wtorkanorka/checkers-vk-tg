import { memo } from 'react';

type ToastProps = {
  message: string;
  visible: boolean;
  type?: 'success' | 'error' | 'info';
  onClose?: () => void;
};

const TYPE_STYLES: Record<'success' | 'error' | 'info', string> = {
  success: 'bg-green-900 text-green-100 border-green-700',
  error: 'bg-red-900 text-red-100 border-red-700',
  info: 'bg-blue-900 text-blue-100 border-blue-700',
};

function Toast({ message, visible, type = 'info', onClose }: ToastProps) {
  if (!visible) return null;

  return (
    <div
      className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50"
      role="alert"
    >
      <div
        className={`px-4 py-3 rounded-lg shadow-xl text-sm border ${TYPE_STYLES[type]}`}
        onClick={onClose}
      >
        {message}
      </div>
    </div>
  );
}

export default memo(Toast);

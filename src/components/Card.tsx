import { memo } from 'react';
import type { ReactNode } from 'react';

type CardProps = {
  children: ReactNode;
  title?: string;
  className?: string;
};

function Card({ children, title, className = '' }: CardProps) {
  return (
    <div className={`bg-white rounded-xl p-4 shadow-sm border border-gray-200 ${className}`}>
      {title && <h3 className="text-lg font-bold mb-3">{title}</h3>}
      {children}
    </div>
  );
}

export default memo(Card);

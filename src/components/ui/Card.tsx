import { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  accentTop?: string;
}

const PAD_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-5 sm:p-6',
};

export function Card({
  children,
  padding = 'md',
  accentTop,
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-[0_1px_2px_rgba(23,35,28,0.04)] ${PAD_CLASSES[padding]} ${className}`}
      {...rest}
    >
      {accentTop && (
        <div
          className="absolute inset-x-0 top-0 h-1"
          style={{ backgroundColor: accentTop }}
          aria-hidden="true"
        />
      )}
      {children}
    </div>
  );
}

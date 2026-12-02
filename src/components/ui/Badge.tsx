import type { ReactNode } from 'react';

export type BadgeVariant = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

export interface BadgeProps {
  variant?: BadgeVariant;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-surface text-ink border-ink/20',
  accent: 'bg-accent text-ink border-ink',
  success: 'bg-success-bg text-success border-success-border',
  warning: 'bg-warning-bg text-warning border-warning-border',
  danger: 'bg-danger-bg text-danger border-danger-border',
};

export function Badge({ variant = 'neutral', icon, children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium leading-tight whitespace-nowrap shrink-0 ${VARIANT_CLASSES[variant]} ${className}`}
    >
      {icon ? <span className="shrink-0 flex items-center">{icon}</span> : null}
      <span>{children}</span>
    </span>
  );
}

import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';
import { ru } from '@/i18n/ru';

export interface ErrorStateProps {
  title: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title,
  message,
  onRetry,
  retryLabel = ru.app.common.retry,
  className = '',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-md border border-danger-border bg-danger-bg px-4 py-3.5 text-ink ${className}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="h-5 w-5 text-danger shrink-0 mt-0.5" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-danger">{title}</p>
          <p className="mt-0.5 text-xs text-ink leading-relaxed">{message}</p>
        </div>
      </div>
      {onRetry ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          icon={<RefreshCw className="h-3.5 w-3.5" />}
        >
          {retryLabel}
        </Button>
      ) : null}
    </div>
  );
}

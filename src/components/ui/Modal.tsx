import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { ru } from '@/i18n/ru';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Modal({ open, onClose, title, children, footer }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-md rounded-md border border-ink bg-bg shadow-lg overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-ink/15 px-5 py-3.5">
          <h2 id="modal-title" className="text-base font-semibold text-ink">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={ru.app.common.close}
            className="rounded p-1 text-muted hover:bg-surface hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="px-5 py-4 text-sm text-ink">{children}</div>
        {footer ? (
          <div className="flex items-center justify-end gap-2.5 border-t border-ink/15 bg-surface px-5 py-3">
            {footer}
          </div>
        ) : null}
      </div>
    </div>
  );
}

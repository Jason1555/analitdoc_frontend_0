import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
  flagged?: boolean;
  rightSlot?: ReactNode;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, flagged = false, rightSlot, className = '', id, ...rest },
  ref,
) {
  const inputId = id ?? rest.name;

  return (
    <div className="flex flex-col gap-1">
      {label ? (
        <label htmlFor={inputId} className="text-xs font-medium text-ink leading-snug">
          {label}
        </label>
      ) : null}
      <div className="relative flex items-center">
        <input
          ref={ref}
          id={inputId}
          className={`w-full min-h-[38px] rounded-md border bg-bg px-3 py-1.5 text-sm text-ink placeholder:text-muted/60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ink disabled:bg-surface disabled:text-muted ${
            error
              ? 'border-danger bg-danger-bg/40'
              : flagged
                ? 'border-warning bg-warning-bg/50'
                : 'border-ink/25 hover:border-ink/50 focus:border-ink'
          } ${rightSlot ? 'pr-9' : ''} ${className}`}
          {...rest}
        />
        {rightSlot ? <div className="absolute right-2.5 flex items-center">{rightSlot}</div> : null}
      </div>
      {error ? (
        <p className="text-xs text-danger">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
});

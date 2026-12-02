import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ImageUp, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { formatBytesMb } from './fileValidation';

export interface ScanDropzoneProps {
  title: string;
  requirementLabel: string;
  file: File | null;
  error?: string | null;
  disabled?: boolean;
  onSelect: (file: File) => void;
  onRemove: () => void;
}

export function ScanDropzone({
  title,
  requirementLabel,
  file,
  error,
  disabled = false,
  onSelect,
  onRemove,
}: ScanDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  const previewUrl = useMemo(() => {
    if (!file) return null;
    return URL.createObjectURL(file);
  }, [file]);

  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  const handleFileInput = (files: FileList | null) => {
    const picked = files?.[0];
    if (picked) {
      onSelect(picked);
    }
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-xs text-muted">{requirementLabel}</span>
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,.jpg,.jpeg,.png"
        disabled={disabled}
        className="sr-only"
        onChange={(e) => handleFileInput(e.target.files)}
      />

      {file && previewUrl ? (
        <div
          className={`rounded-md border p-3 bg-bg flex flex-col gap-3 ${
            error ? 'border-danger' : 'border-ink/25'
          }`}
        >
          <div className="relative h-48 w-full overflow-hidden rounded border border-ink/15 bg-surface flex items-center justify-center">
            <img
              src={previewUrl}
              alt={file.name}
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-ink" title={file.name}>
                {file.name}
              </p>
              <p className="text-[11px] text-muted tabular-nums">{formatBytesMb(file.size)}</p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                variant="secondary"
                size="sm"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                {ru.documents.upload.replace}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={onRemove}
                aria-label={ru.documents.upload.remove}
                icon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
              />
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={disabled ? undefined : inputId}
          onDragOver={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            if (disabled) return;
            e.preventDefault();
            setDragActive(false);
            handleFileInput(e.dataTransfer.files);
          }}
          className={`flex h-56 flex-col items-center justify-center gap-2 rounded-md border border-dashed px-4 text-center transition-colors ${
            disabled
              ? 'cursor-not-allowed border-ink/15 bg-surface/60 text-muted opacity-60'
              : dragActive
                ? 'cursor-pointer border-ink bg-accent/20 text-ink'
                : error
                  ? 'cursor-pointer border-danger bg-danger-bg/30 text-ink'
                  : 'cursor-pointer border-ink/30 bg-surface/50 text-ink hover:border-ink hover:bg-surface'
          }`}
        >
          <ImageUp className="h-7 w-7 text-muted" />
          <p className="text-sm font-medium">{ru.documents.upload.dropzonePrompt}</p>
          <p className="text-xs text-muted">{ru.documents.upload.dropzoneFormats}</p>
        </label>
      )}

      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

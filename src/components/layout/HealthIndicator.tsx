import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { fetchHealth } from '@/api/health';
import type { HealthResponse } from '@/api/types';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { Button } from '@/components/ui';

interface ComponentRow {
  key: keyof HealthResponse['components'];
  label: string;
  ok: boolean;
  detail?: string;
  hint?: string | null;
  note?: string;
}

function extractComponentRows(data: HealthResponse): ComponentRow[] {
  const { database, ocr, llm, external_system } = data.components;

  const ocrNote =
    ocr.status === 'ok' && ocr.state === 'not_loaded'
      ? ru.app.health.ocrNotLoadedNote
      : ocr.engine
        ? `${ru.app.health.labels.engine}: ${ocr.engine}`
        : undefined;

  const ocrHint = ocr.model && !ocr.model.available ? ocr.model.hint : null;

  let llmDetail = llm.detail;
  let llmHint: string | null = null;
  if (llm.status === 'error' && llm.reachable) {
    const missing: string[] = [];
    if (llm.chat_model && !llm.chat_model.available) {
      missing.push(llm.chat_model.name);
    }
    if (llm.embedding_model && !llm.embedding_model.available) {
      missing.push(llm.embedding_model.name);
      llmHint = llm.embedding_model.hint;
    }
    if (missing.length > 0 && !llmDetail) {
      llmDetail = missing.join(', ');
    }
  }

  return [
    {
      key: 'database',
      label: ru.app.health.components.database,
      ok: database.status === 'ok',
      detail: database.detail,
    },
    {
      key: 'ocr',
      label: ru.app.health.components.ocr,
      ok: ocr.status === 'ok',
      detail: ocr.detail,
      hint: ocrHint,
      note: ocrNote,
    },
    {
      key: 'llm',
      label: ru.app.health.components.llm,
      ok: llm.status === 'ok',
      detail: llmDetail,
      hint: llmHint,
    },
    {
      key: 'external_system',
      label: ru.app.health.components.external_system,
      ok: external_system.status === 'ok',
      detail: external_system.detail,
    },
  ];
}

export function HealthIndicator() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => fetchHealth(signal),
    refetchInterval: 30_000,
    retry: false,
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const rows = data ? extractComponentRows(data) : [];
  const failingRows = rows.filter((r) => !r.ok);

  let dotClass = 'bg-muted';
  let statusText: string = ru.app.health.checking;

  if (isError) {
    dotClass = 'bg-danger';
    statusText = ru.app.health.unavailable;
  } else if (data?.status === 'ok') {
    dotClass = 'bg-success';
    statusText = ru.app.health.ok;
  } else if (data?.status === 'degraded') {
    dotClass = 'bg-warning';
    statusText = ru.app.health.degraded;
  }

  const mappedError = isError ? mapApiError(error) : null;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={statusText}
        title={statusText}
        className="inline-flex items-center justify-center rounded-md border border-ink/20 bg-bg px-3 py-1.5 text-xs font-medium text-ink hover:border-ink transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
      >
        <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${dotClass}`} aria-hidden="true" />
      </button>

      {open ? (
        <div
          role="dialog"
          aria-label={ru.app.health.title}
          className="absolute right-0 mt-2 w-80 rounded-md border border-ink bg-bg p-4 shadow-md z-40"
        >
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-ink/15">
            <span className="text-xs font-semibold text-ink">{ru.app.health.title}</span>
            <Button
              variant="ghost"
              size="sm"
              loading={isFetching}
              onClick={() => void refetch()}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              {ru.app.health.refresh}
            </Button>
          </div>

          {isLoading ? (
            <p className="py-3 text-xs text-muted">{ru.app.common.loading}</p>
          ) : mappedError ? (
            <div className="mt-3 flex items-start gap-2 rounded border border-danger-border bg-danger-bg p-2.5 text-xs">
              <XCircle className="h-4 w-4 text-danger shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-danger">{mappedError.title}</p>
                <p className="mt-0.5 text-ink">{mappedError.message}</p>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-col gap-2.5">
              {failingRows.length > 0 ? (
                <div className="flex flex-col gap-2">
                  {failingRows.map((row) => (
                    <div
                      key={row.key}
                      className="rounded border border-warning-border bg-warning-bg px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center gap-1.5 font-semibold text-warning">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        <span>{row.label}</span>
                      </div>
                      {row.detail ? (
                        <p className="mt-1 text-ink break-words">{row.detail}</p>
                      ) : null}
                      {row.hint ? (
                        <p className="mt-1 font-mono text-[11px] text-ink bg-bg/80 rounded px-1.5 py-0.5 border border-warning-border">
                          {row.hint}
                        </p>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : null}

              <ul className="divide-y divide-ink/10 text-xs">
                {rows.map((row) => (
                  <li key={row.key} className="py-1.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{row.label}</span>
                      {row.note ? <p className="text-[11px] text-muted">{row.note}</p> : null}
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 font-medium whitespace-nowrap shrink-0 ${
                        row.ok ? 'text-success' : 'text-warning'
                      }`}
                    >
                      {row.ok ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5" />
                      )}
                      {row.ok ? ru.app.health.states.ok : ru.app.health.states.error}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

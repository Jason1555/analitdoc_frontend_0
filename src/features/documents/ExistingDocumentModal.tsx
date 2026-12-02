import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { getDocumentById } from '@/api/documents';
import { Button, ErrorState, Modal, Spinner } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { buildSchemaFromFields, groupSchemaFields } from '@/lib/schema';

export interface ExistingDocumentModalProps {
  documentId: string | null;
  onClose: () => void;
}

export function ExistingDocumentModal({ documentId, onClose }: ExistingDocumentModalProps) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['document', documentId],
    queryFn: ({ signal }) => getDocumentById(documentId as string, signal),
    enabled: Boolean(documentId),
    retry: false,
  });

  const grouped = data ? groupSchemaFields(buildSchemaFromFields(data.fields)) : null;
  const mappedError = isError ? mapApiError(error) : null;

  return (
    <Modal
      open={Boolean(documentId)}
      onClose={onClose}
      title={ru.documents.review.conflictTitle}
      footer={
        <>
          {data?.vin ? (
            <Link
              to={`/vehicles?vin=${encodeURIComponent(data.vin)}`}
              onClick={onClose}
              className="inline-flex items-center justify-center rounded-md bg-accent border border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-accent/85"
            >
              {ru.documents.saved.openVehicle}
            </Link>
          ) : null}
          <Button variant="secondary" onClick={onClose}>
            {ru.app.common.close}
          </Button>
        </>
      }
    >
      {isLoading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-muted">
          <Spinner size="md" />
          <span className="text-xs">{ru.app.common.loading}</span>
        </div>
      ) : mappedError ? (
        <ErrorState
          title={mappedError.title}
          message={mappedError.message}
          onRetry={mappedError.canRetry ? () => void refetch() : undefined}
        />
      ) : data && grouped ? (
        <div className="flex flex-col gap-3 max-h-[60vh] overflow-y-auto pr-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-muted border-b border-ink/15 pb-2">
            <span className="font-mono text-ink font-medium">{data.id}</span>
            <span aria-hidden="true">·</span>
            <span>{data.document_type}</span>
            {data.vin ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-ink">{data.vin}</span>
              </>
            ) : null}
          </div>

          <dl className="divide-y divide-ink/10 text-xs">
            {[...grouped.common, ...grouped.specific, ...grouped.other].map((field) => {
              const raw = data.fields[field.key];
              const display = Array.isArray(raw)
                ? raw.length > 0
                  ? raw.join('; ')
                  : ru.app.common.notAvailable
                : raw === null || raw === undefined || raw === ''
                  ? ru.app.common.notAvailable
                  : String(raw);
              return (
                <div key={field.key} className="py-1.5 flex justify-between gap-4">
                  <dt className="text-muted">{field.label}</dt>
                  <dd className="text-right font-medium text-ink break-words">{display}</dd>
                </div>
              );
            })}
          </dl>
        </div>
      ) : null}
    </Modal>
  );
}

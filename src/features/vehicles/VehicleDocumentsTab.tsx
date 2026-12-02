import { useQuery } from '@tanstack/react-query';
import { FileText } from 'lucide-react';
import { ApiError } from '@/api/client';
import type { DocumentType, StoredDocumentRecord } from '@/api/types';
import { getVehicleDocuments } from '@/api/vehicles';
import { Badge, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { formatDateTimeRu } from '@/lib/format';
import { buildSchemaFromFields, groupSchemaFields, type SchemaFieldDef } from '@/lib/schema';

const DOC_ORDER: Record<DocumentType, number> = {
  СТС: 0,
  ПТС: 1,
  ЭПТС: 2,
};

function formatFieldValue(doc: StoredDocumentRecord, key: string): string {
  const value = doc.fields[key];
  if (value === null || value === undefined) return ru.app.common.notAvailable;
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join('; ') : ru.app.common.notAvailable;
  }
  const str = String(value).trim();
  return str.length > 0 ? str : ru.app.common.notAvailable;
}

function ReadonlyFieldGroup({
  title,
  fields,
  doc,
}: {
  title: string;
  fields: SchemaFieldDef[];
  doc: StoredDocumentRecord;
}) {
  if (fields.length === 0) return null;

  return (
    <div className="flex flex-col gap-2">
      <h4 className="text-xs font-semibold text-muted border-b border-ink/10 pb-1">{title}</h4>
      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 text-xs">
        {fields.map((field) => {
          const formatted = formatFieldValue(doc, field.key);
          const isEmpty = formatted === ru.app.common.notAvailable;
          const isMono =
            field.key === 'vin' ||
            field.key === 'plate_number' ||
            field.kind === 'integer' ||
            field.kind === 'number';
          return (
            <div key={field.key} className="flex flex-col gap-0.5">
              <dt className="text-[11px] text-muted">{field.label}</dt>
              <dd
                className={`font-medium break-words ${
                  isEmpty ? 'text-muted' : 'text-ink'
                } ${isMono ? 'font-mono tabular-nums' : ''}`}
              >
                {formatted}
              </dd>
            </div>
          );
        })}
      </dl>
    </div>
  );
}

export function VehicleDocumentsTab({ vin }: { vin: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['vehicle-documents', vin],
    queryFn: ({ signal }) => getVehicleDocuments(vin, signal),
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted">
        <Spinner size="md" />
        <span className="text-xs">{ru.app.common.loading}</span>
      </div>
    );
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <EmptyState
          icon={<FileText className="h-8 w-8" />}
          title={ru.vehicles.documentsTab.emptyTitle}
          description={ru.vehicles.documentsTab.emptyHint}
        />
      );
    }

    const mapped = mapApiError(error);
    return (
      <ErrorState
        title={mapped.title}
        message={mapped.message}
        onRetry={mapped.canRetry ? () => void refetch() : undefined}
      />
    );
  }

  const orderedDocs = [...(data ?? [])].sort(
    (a, b) => (DOC_ORDER[a.document_type] ?? 9) - (DOC_ORDER[b.document_type] ?? 9),
  );

  if (orderedDocs.length === 0) {
    return (
      <EmptyState
        icon={<FileText className="h-8 w-8" />}
        title={ru.vehicles.documentsTab.emptyTitle}
        description={ru.vehicles.documentsTab.emptyHint}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5">
      {orderedDocs.map((doc) => {
        const grouped = groupSchemaFields(buildSchemaFromFields(doc.fields));
        return (
          <article key={doc.id} className="rounded-md border border-ink/20 bg-bg overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink/15 bg-surface px-4 py-3">
              <div className="flex items-center gap-2.5">
                <Badge variant="accent">{doc.document_type}</Badge>
                <span className="font-mono text-xs font-medium text-ink">{doc.id}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted tabular-nums">
                <span>
                  {ru.vehicles.documentsTab.createdAt}: {formatDateTimeRu(doc.created_at)}
                </span>
                {doc.confidence_score !== null ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {ru.vehicles.documentsTab.confidence}:{' '}
                      {Math.round(doc.confidence_score * 100)}%
                    </span>
                  </>
                ) : null}
                <span aria-hidden="true">·</span>
                <span>
                  {ru.vehicles.documentsTab.semanticIndexed}:{' '}
                  {doc.semantic_indexed
                    ? ru.vehicles.documentsTab.yes
                    : ru.vehicles.documentsTab.no}
                </span>
              </div>
            </div>

            <div className="p-4 flex flex-col gap-5">
              <ReadonlyFieldGroup
                title={ru.documents.review.groups.common}
                fields={grouped.common}
                doc={doc}
              />
              <ReadonlyFieldGroup
                title={ru.documents.review.groups.specific}
                fields={grouped.specific}
                doc={doc}
              />
              <ReadonlyFieldGroup
                title={ru.documents.review.groups.other}
                fields={grouped.other}
                doc={doc}
              />
            </div>
          </article>
        );
      })}
    </div>
  );
}

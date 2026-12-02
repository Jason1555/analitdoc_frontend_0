import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { AlertCircle, Check, Eye, EyeOff, Plus, Trash2 } from 'lucide-react';
import type { DocumentFields, FieldSchemaMap } from '@/api/types';
import { Badge, Button, Input } from '@/components/ui';
import { ru } from '@/i18n/ru';
import {
  buildConfirmFields,
  groupSchemaFields,
  isFieldEmptyValue,
  normalizeVinInput,
  toFormDefaultValues,
  type FormFieldInputMap,
  type SchemaFieldDef,
} from '@/lib/schema';

export interface RecognizedFieldsFormProps {
  fieldSchema: FieldSchemaMap;
  initialFields: DocumentFields;
  serverFieldErrors?: string[];
  serverErrorMessage?: string | null;
  isSubmitting: boolean;
  onSubmit: (fields: DocumentFields) => void;
  onDirtyChange: (dirty: boolean) => void;
}

interface StringArrayFieldProps {
  field: SchemaFieldDef;
  values: string[];
  error?: string;
  flagged: boolean;
  onChange: (next: string[]) => void;
}

function StringArrayField({ field, values, error, flagged, onChange }: StringArrayFieldProps) {
  return (
    <div
      id={`field-row-${field.key}`}
      className={`rounded-md border p-3 flex flex-col gap-2 ${
        error
          ? 'border-danger bg-danger-bg/30'
          : flagged
            ? 'border-warning bg-warning-bg/40'
            : 'border-ink/20 bg-bg'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-ink">{field.label}</span>
        {flagged ? (
          <Badge variant="warning" icon={<AlertCircle className="h-3 w-3" />}>
            {ru.documents.review.notFoundBadge}
          </Badge>
        ) : null}
      </div>

      {values.length === 0 ? (
        <p className="text-xs text-muted">{ru.documents.review.arrayEmpty}</p>
      ) : (
        <div className="flex flex-col gap-2">
          {values.map((item, idx) => (
            <div key={`${field.key}-${idx}`} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => {
                  const next = [...values];
                  next[idx] = e.target.value;
                  onChange(next);
                }}
                className="flex-1 min-h-[36px] rounded-md border border-ink/25 bg-bg px-3 py-1 text-sm text-ink focus:border-ink focus-visible:outline-2 focus-visible:outline-ink"
              />
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onChange(values.filter((_, i) => i !== idx))}
                aria-label={ru.documents.review.arrayRemove}
                icon={<Trash2 className="h-3.5 w-3.5 text-danger" />}
              />
            </div>
          ))}
        </div>
      )}

      <div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => onChange([...values, ''])}
          icon={<Plus className="h-3.5 w-3.5" />}
        >
          {ru.documents.review.arrayAdd}
        </Button>
      </div>

      {error ? <p className="text-xs text-danger">{error}</p> : null}
    </div>
  );
}

export function RecognizedFieldsForm({
  fieldSchema,
  initialFields,
  serverFieldErrors,
  serverErrorMessage,
  isSubmitting,
  onSubmit,
  onDirtyChange,
}: RecognizedFieldsFormProps) {
  const [showOnlyEmpty, setShowOnlyEmpty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  const defaultValues = useMemo(
    () => toFormDefaultValues(initialFields, fieldSchema),
    [initialFields, fieldSchema],
  );

  const grouped = useMemo(() => groupSchemaFields(fieldSchema), [fieldSchema]);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isDirty },
  } = useForm<FormFieldInputMap>({
    defaultValues,
  });

  useEffect(() => {
    reset(defaultValues);
  }, [defaultValues, reset]);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const scrollToField = (key: string) => {
    const row = document.getElementById(`field-row-${key}`);
    if (row) {
      row.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const input = row.querySelector('input');
      if (input instanceof HTMLInputElement) {
        input.focus({ preventScroll: true });
      }
    }
  };

  useEffect(() => {
    if (!serverFieldErrors || serverFieldErrors.length === 0) return;
    for (const fieldKey of serverFieldErrors) {
      if (fieldKey in fieldSchema) {
        setError(fieldKey, {
          type: 'server',
          message: serverErrorMessage ?? ru.errors.messages.validation_failed,
        });
      }
    }
    const firstValid = serverFieldErrors.find((k) => k in fieldSchema);
    if (firstValid) {
      scrollToField(firstValid);
    }
  }, [serverFieldErrors, serverErrorMessage, fieldSchema, setError]);

  const watched = useWatch({ control });

  const allFields = useMemo(
    () => [...grouped.common, ...grouped.specific, ...grouped.other],
    [grouped],
  );

  const emptyCount = allFields.filter((f) => isFieldEmptyValue(watched[f.key])).length;

  const handleFormSubmit = handleSubmit((values) => {
    clearErrors();
    const { fields, clientErrors } = buildConfirmFields(values, fieldSchema);
    const errorKeys = Object.keys(clientErrors);

    if (errorKeys.length > 0) {
      for (const key of errorKeys) {
        const reason = clientErrors[key];
        const msg =
          reason === 'vin_required'
            ? ru.documents.review.vinRequired
            : reason === 'vin_invalid'
              ? ru.documents.review.vinInvalid
              : reason === 'integer_invalid'
                ? ru.documents.review.integerInvalid
                : ru.documents.review.numberInvalid;
        setError(key, { type: 'manual', message: msg });
      }
      scrollToField(errorKeys[0]);
      return;
    }

    onSubmit(fields);
  });

  const renderField = (field: SchemaFieldDef) => {
    const val = watched[field.key];
    const isEmpty = isFieldEmptyValue(val);
    const fieldError = errors[field.key]?.message;

    if (showOnlyEmpty && !isEmpty && !fieldError) {
      return null;
    }

    if (field.kind === 'string_array') {
      const arrayVal = Array.isArray(val) ? val : [];
      return (
        <StringArrayField
          key={field.key}
          field={field}
          values={arrayVal}
          error={typeof fieldError === 'string' ? fieldError : undefined}
          flagged={isEmpty}
          onChange={(next) => {
            setValue(field.key, next, { shouldDirty: true });
            clearErrors(field.key);
          }}
        />
      );
    }

    const reg = register(field.key);
    const isVin = field.key === 'vin';
    const isNumeric = field.kind === 'integer' || field.kind === 'number';

    return (
      <div key={field.key} id={`field-row-${field.key}`} className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor={`input-${field.key}`} className="text-xs font-medium text-ink">
            {field.label}
            {isVin ? <span className="text-danger ml-0.5">*</span> : null}
          </label>
          {isEmpty ? (
            <Badge variant="warning" icon={<AlertCircle className="h-3 w-3" />}>
              {ru.documents.review.notFoundBadge}
            </Badge>
          ) : null}
        </div>
        <Input
          id={`input-${field.key}`}
          type="text"
          inputMode={
            field.kind === 'integer' ? 'numeric' : field.kind === 'number' ? 'decimal' : 'text'
          }
          flagged={isEmpty}
          error={typeof fieldError === 'string' ? fieldError : undefined}
          hint={isVin ? ru.documents.review.vinHint : undefined}
          className={isVin || isNumeric ? 'font-mono tabular-nums' : ''}
          {...reg}
          onBlur={(e) => {
            void reg.onBlur(e);
            if (isVin) {
              const normalized = normalizeVinInput(e.target.value);
              if (normalized !== e.target.value) {
                setValue(field.key, normalized, { shouldDirty: true });
              }
            }
          }}
        />
      </div>
    );
  };

  const renderGroup = (title: string, fields: SchemaFieldDef[]) => {
    const rendered = fields.map(renderField).filter((node) => node !== null);
    if (rendered.length === 0) return null;

    return (
      <section className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-ink border-b border-ink/15 pb-1.5">{title}</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">{rendered}</div>
      </section>
    );
  };

  return (
    <form ref={formRef} onSubmit={handleFormSubmit} noValidate className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink/20 bg-surface px-4 py-2.5">
        <span className="text-sm font-semibold text-ink">{ru.documents.review.formTitle}</span>
        <div className="flex items-center gap-3">
          <Button
            variant={showOnlyEmpty ? 'accent' : 'secondary'}
            size="sm"
            onClick={() => setShowOnlyEmpty((prev) => !prev)}
            icon={
              showOnlyEmpty ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />
            }
          >
            {ru.documents.review.showOnlyEmpty} ({emptyCount})
          </Button>
        </div>
      </div>

      {renderGroup(ru.documents.review.groups.common, grouped.common)}
      {renderGroup(ru.documents.review.groups.specific, grouped.specific)}
      {renderGroup(ru.documents.review.groups.other, grouped.other)}

      <div className="sticky bottom-0 z-10 flex items-center justify-end gap-3 border-t border-ink/20 bg-bg/95 py-3 backdrop-blur-xs">
        <Button
          type="submit"
          variant="accent"
          size="lg"
          loading={isSubmitting}
          icon={<Check className="h-4 w-4" />}
        >
          {isSubmitting ? ru.documents.review.savingButton : ru.documents.review.saveButton}
        </Button>
      </div>
    </form>
  );
}

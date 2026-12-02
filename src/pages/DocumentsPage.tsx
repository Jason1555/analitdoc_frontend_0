import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useBlocker } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileScan,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { confirmDocument, recognizeDocument } from '@/api/documents';
import type {
  ConfirmDocumentResponse,
  DocumentFields,
  DocumentType,
  RecognizeResponse,
} from '@/api/types';
import { Badge, Button, ErrorState, Modal, Spinner, useToast } from '@/components/ui';
import { ru } from '@/i18n/ru';
import { mapApiError, type MappedError } from '@/lib/errors';
import { ExistingDocumentModal } from '@/features/documents/ExistingDocumentModal';
import { validateScanFile } from '@/features/documents/fileValidation';
import { RecognizedFieldsForm } from '@/features/documents/RecognizedFieldsForm';
import { ScanDropzone } from '@/features/documents/ScanDropzone';
import { ScanPreviewViewer } from '@/features/documents/ScanPreviewViewer';

const DOCUMENT_TYPES: ReadonlyArray<DocumentType> = ['ПТС', 'СТС', 'ЭПТС'];

type PagePhase = 'upload' | 'recognizing' | 'review' | 'saved';

function ConfidenceBadge({ score }: { score: number | null }) {
  if (score === null || !Number.isFinite(score)) {
    return (
      <Badge variant="neutral">
        {ru.documents.review.confidenceLabel}: {ru.documents.review.confidenceMissing}
      </Badge>
    );
  }
  const pct = Math.round(score * 100);
  const variant = pct >= 80 ? 'success' : pct >= 55 ? 'warning' : 'danger';
  const Icon = pct >= 80 ? CheckCircle2 : AlertTriangle;
  return (
    <Badge variant={variant} icon={<Icon className="h-3.5 w-3.5" />}>
      <span className="tabular-nums">
        {ru.documents.review.confidenceLabel}: {pct}%
      </span>
    </Badge>
  );
}

export function DocumentsPage() {
  const { pushToast } = useToast();

  const [documentType, setDocumentType] = useState<DocumentType>('СТС');
  const [frontFile, setFrontFile] = useState<File | null>(null);
  const [backFile, setBackFile] = useState<File | null>(null);
  const [frontError, setFrontError] = useState<string | null>(null);
  const [backError, setBackError] = useState<string | null>(null);

  const [phase, setPhase] = useState<PagePhase>('upload');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [recognizeError, setRecognizeError] = useState<MappedError | null>(null);
  const [recognitionResult, setRecognitionResult] = useState<RecognizeResponse | null>(null);
  const [activeFiles, setActiveFiles] = useState<File[]>([]);

  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<MappedError | null>(null);
  const [savedResult, setSavedResult] = useState<ConfirmDocumentResponse | null>(null);
  const [conflictDocId, setConflictDocId] = useState<string | null>(null);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const shouldBlockLeave = phase === 'review' && hasUnsavedEdits;

  useEffect(() => {
    if (!shouldBlockLeave) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [shouldBlockLeave]);

  const blocker = useBlocker(shouldBlockLeave);

  useEffect(() => {
    if (phase !== 'recognizing') return;
    const startedAt = Date.now();
    const id = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
    }, 500);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleDocumentTypeChange = (nextType: DocumentType) => {
    setDocumentType(nextType);
    if (nextType !== 'СТС') {
      setBackFile(null);
      setBackError(null);
    }
  };

  const handleFrontSelect = (file: File) => {
    const err = validateScanFile(file, documentType === 'СТС' ? backFile : null);
    if (err) {
      setFrontError(err);
      return;
    }
    setFrontError(null);
    setFrontFile(file);
    setRecognizeError(null);
  };

  const handleBackSelect = (file: File) => {
    const err = validateScanFile(file, frontFile);
    if (err) {
      setBackError(err);
      return;
    }
    setBackError(null);
    setBackFile(file);
    setRecognizeError(null);
  };

  const runRecognition = useCallback(
    async (targetType: DocumentType, filesToSend: File[]) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      setRecognizeError(null);
      setSaveError(null);
      setElapsedSec(0);
      setPhase('recognizing');

      try {
        const result = await recognizeDocument(
          { documentType: targetType, files: filesToSend },
          controller.signal,
        );
        setDocumentType(targetType);
        setActiveFiles(filesToSend);
        setRecognitionResult(result);
        setHasUnsavedEdits(false);
        setPhase('review');
      } catch (err: unknown) {
        const mapped = mapApiError(err);
        if (mapped.code === 'aborted') {
          setPhase(recognitionResult ? 'review' : 'upload');
          return;
        }
        setRecognizeError(mapped);
        setPhase('upload');
      }
    },
    [recognitionResult],
  );

  const handleStartRecognize = () => {
    if (!frontFile) return;
    const filesToSend = documentType === 'СТС' && backFile ? [frontFile, backFile] : [frontFile];
    void runRecognition(documentType, filesToSend);
  };

  const handleCancelRecognition = () => {
    abortControllerRef.current?.abort();
  };

  const handleSwitchTypeAndReRecognize = () => {
    if (!recognitionResult) return;
    const detected = recognitionResult.detected_document_type;
    if (detected === 'Неизвестно' || detected === documentType) return;
    const filesForDetected = detected === 'СТС' ? activeFiles : activeFiles.slice(0, 1);
    if (detected !== 'СТС') {
      setBackFile(null);
      setBackError(null);
    }
    void runRecognition(detected, filesForDetected);
  };

  const handleConfirm = async (fields: DocumentFields) => {
    if (!recognitionResult) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const response = await confirmDocument({
        document_type: recognitionResult.document_type,
        fields,
        scan_sha256: recognitionResult.scan_sha256,
        confidence_score: recognitionResult.confidence_score,
      });
      setSavedResult(response);
      setHasUnsavedEdits(false);
      setPhase('saved');
    } catch (err: unknown) {
      const mapped = mapApiError(err);
      setSaveError(mapped);
      if (mapped.presentation === 'toast') {
        pushToast({ tone: 'danger', title: mapped.title, message: mapped.message });
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetAll = () => {
    abortControllerRef.current?.abort();
    setFrontFile(null);
    setBackFile(null);
    setFrontError(null);
    setBackError(null);
    setActiveFiles([]);
    setRecognitionResult(null);
    setRecognizeError(null);
    setSaveError(null);
    setSavedResult(null);
    setHasUnsavedEdits(false);
    setPhase('upload');
  };

  const detectedDiffers =
    recognitionResult &&
    recognitionResult.detected_document_type !== 'Неизвестно' &&
    recognitionResult.detected_document_type !== recognitionResult.document_type;

  const semanticState = savedResult?.indexing.semantic ?? '';
  const semanticIsSkipped = semanticState.startsWith('skipped:');

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/15 pb-4">
        <div>
          <h1 className="text-xl font-bold text-ink">{ru.documents.pageTitle}</h1>
          <p className="mt-1 text-sm text-muted">{ru.documents.pageSubtitle}</p>
        </div>

        {phase === 'review' ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={handleResetAll}
            icon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            {ru.documents.review.resetToUpload}
          </Button>
        ) : null}
      </div>

      {phase === 'upload' ? (
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-semibold text-ink">{ru.documents.typeLabel}</span>
            <div className="inline-flex w-fit items-center gap-1 rounded-md border border-ink/25 bg-surface p-1">
              {DOCUMENT_TYPES.map((type) => {
                const active = documentType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleDocumentTypeChange(type)}
                    className={`px-4 py-1.5 rounded text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-accent text-ink border border-ink font-semibold'
                        : 'text-muted hover:text-ink border border-transparent'
                    }`}
                  >
                    {ru.documents.types[type]}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-muted">
              {documentType === 'СТС'
                ? ru.documents.upload.stsTwoSidesHint
                : ru.documents.upload.singleSlotHint}
            </p>
          </div>

          {recognizeError ? (
            <ErrorState
              title={recognizeError.title}
              message={recognizeError.message}
              onRetry={recognizeError.canRetry && frontFile ? handleStartRecognize : undefined}
              retryLabel={ru.errors.actions.retry}
            />
          ) : null}

          <div
            className={`grid gap-6 ${
              documentType === 'СТС' ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 max-w-xl'
            }`}
          >
            <ScanDropzone
              title={ru.documents.upload.frontTitle}
              requirementLabel={ru.documents.upload.frontRequired}
              file={frontFile}
              error={frontError}
              onSelect={handleFrontSelect}
              onRemove={() => {
                setFrontFile(null);
                setFrontError(null);
              }}
            />

            {documentType === 'СТС' ? (
              <ScanDropzone
                title={ru.documents.upload.backTitle}
                requirementLabel={ru.documents.upload.backOptional}
                file={backFile}
                error={backError}
                onSelect={handleBackSelect}
                onRemove={() => {
                  setBackFile(null);
                  setBackError(null);
                }}
              />
            ) : null}
          </div>

          <div>
            <Button
              variant="accent"
              size="lg"
              disabled={!frontFile}
              onClick={handleStartRecognize}
              icon={<FileScan className="h-4 w-4" />}
            >
              {ru.documents.upload.submit}
            </Button>
          </div>
        </div>
      ) : null}

      {phase === 'recognizing' ? (
        <div className="mx-auto my-8 w-full max-w-xl rounded-md border border-ink bg-bg p-8 flex flex-col items-center text-center gap-4">
          <Spinner size="lg" className="text-ink" />
          <div>
            <h2 className="text-base font-semibold text-ink">{ru.documents.recognizing.title}</h2>
            <p className="mt-1 font-mono text-sm text-ink tabular-nums">
              {ru.documents.recognizing.elapsed}: {elapsedSec}{' '}
              {ru.documents.recognizing.secondsSuffix}
            </p>
          </div>
          <div className="w-full h-1.5 overflow-hidden rounded-full bg-surface border border-ink/15">
            <div className="h-full w-1/3 bg-accent animate-pulse rounded-full" />
          </div>
          <p className="text-xs text-muted leading-relaxed">
            {ru.documents.recognizing.firstScanNote}
          </p>
          <div className="pt-2 flex flex-col items-center gap-2">
            <Button
              variant="secondary"
              size="md"
              onClick={handleCancelRecognition}
              icon={<XCircle className="h-4 w-4" />}
            >
              {ru.documents.recognizing.cancelButton}
            </Button>
            <p className="text-[11px] text-muted max-w-md">{ru.documents.recognizing.cancelNote}</p>
          </div>
        </div>
      ) : null}

      {phase === 'review' && recognitionResult ? (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-ink/20 bg-surface px-4 py-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <Badge variant="accent">{recognitionResult.document_type}</Badge>
              <ConfidenceBadge score={recognitionResult.confidence_score} />
              <span className="text-xs text-muted">
                {ru.documents.review.detectedTypeLabel}:{' '}
                <strong className="text-ink">{recognitionResult.detected_document_type}</strong>
              </span>
            </div>

            {detectedDiffers ? (
              <Button
                variant="secondary"
                size="sm"
                onClick={handleSwitchTypeAndReRecognize}
                icon={<RefreshCw className="h-3.5 w-3.5" />}
              >
                {ru.documents.review.switchTypeAndReRecognize} (
                {recognitionResult.detected_document_type})
              </Button>
            ) : null}
          </div>

          {recognitionResult.warnings.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-md border border-warning-border bg-warning-bg px-4 py-3">
              {recognitionResult.warnings.map((warn, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-ink">
                  <AlertTriangle className="h-4 w-4 text-warning shrink-0 mt-0.5" />
                  <span>{warn}</span>
                </div>
              ))}
            </div>
          ) : null}

          {saveError ? (
            saveError.code === 'conflict' && saveError.details?.existing_document_id ? (
              <div
                role="alert"
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-danger-border bg-danger-bg px-4 py-3"
              >
                <div className="flex items-start gap-2.5 text-xs">
                  <ShieldAlert className="h-4 w-4 text-danger shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-danger">{saveError.title}</p>
                    <p className="mt-0.5 text-ink">{saveError.message}</p>
                  </div>
                </div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setConflictDocId(saveError.details?.existing_document_id ?? null)}
                >
                  {ru.documents.review.existingDocLink}
                </Button>
              </div>
            ) : (
              <ErrorState title={saveError.title} message={saveError.message} />
            )
          ) : null}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-20">
              <ScanPreviewViewer files={activeFiles} recognizedFiles={recognitionResult.files} />
            </div>
            <div className="lg:col-span-7">
              <RecognizedFieldsForm
                fieldSchema={recognitionResult.field_schema}
                initialFields={recognitionResult.fields}
                serverFieldErrors={
                  saveError?.code === 'validation_failed' ? saveError.details?.fields : undefined
                }
                serverErrorMessage={saveError?.message}
                isSubmitting={isSaving}
                onSubmit={(fields) => void handleConfirm(fields)}
                onDirtyChange={setHasUnsavedEdits}
              />
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'saved' && savedResult ? (
        <div className="mx-auto my-6 w-full max-w-2xl rounded-md border border-ink bg-bg p-6 flex flex-col gap-5">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-6 w-6 text-success shrink-0 mt-0.5" />
            <div>
              <h2 className="text-lg font-bold text-ink">{ru.documents.saved.title}</h2>
              <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                <span>
                  {ru.documents.saved.docIdLabel}:{' '}
                  <span className="font-mono font-semibold text-ink">
                    {savedResult.document.id}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{savedResult.document.document_type}</span>
                {savedResult.document.vin ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {ru.documents.saved.vinLabel}:{' '}
                      <span className="font-mono font-semibold text-ink">
                        {savedResult.document.vin}
                      </span>
                    </span>
                  </>
                ) : null}
              </div>
            </div>
          </div>

          <div
            className={`rounded-md border px-4 py-3 text-xs ${
              semanticIsSkipped
                ? 'border-warning-border bg-warning-bg text-ink'
                : semanticState === 'ok'
                  ? 'border-success-border bg-success-bg text-ink'
                  : 'border-ink/20 bg-surface text-ink'
            }`}
          >
            <span className="font-semibold">{ru.documents.saved.semanticLabel}: </span>
            {semanticState === 'ok'
              ? ru.documents.saved.semanticOk
              : semanticState === 'disabled'
                ? ru.documents.saved.semanticDisabled
                : semanticIsSkipped
                  ? `${ru.documents.saved.semanticSkippedPrefix} ${semanticState.slice('skipped:'.length).trim()}`
                  : semanticState}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {savedResult.document.vin ? (
              <Link
                to={`/vehicles?vin=${encodeURIComponent(savedResult.document.vin)}`}
                className="inline-flex items-center gap-2 rounded-md bg-accent border border-ink px-4 py-2 text-sm font-semibold text-ink hover:bg-accent/85"
              >
                <span>{ru.documents.saved.openVehicle}</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : null}
            <Button variant="secondary" onClick={handleResetAll}>
              {ru.documents.saved.scanNext}
            </Button>
          </div>
        </div>
      ) : null}

      <ExistingDocumentModal documentId={conflictDocId} onClose={() => setConflictDocId(null)} />

      <Modal
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        title={ru.app.common.confirm}
        footer={
          <>
            <Button variant="secondary" onClick={() => blocker.reset?.()}>
              {ru.app.common.cancel}
            </Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              {ru.app.common.confirm}
            </Button>
          </>
        }
      >
        <p className="text-sm text-ink">{ru.documents.review.unsavedLeavePrompt}</p>
      </Modal>
    </div>
  );
}

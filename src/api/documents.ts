import { apiRequest, RECOGNITION_TIMEOUT_MS } from './client';
import type {
  ConfirmDocumentRequest,
  ConfirmDocumentResponse,
  DocumentType,
  RecognizeResponse,
  StoredDocumentRecord,
} from './types';

export interface RecognizeDocumentParams {
  documentType: DocumentType;
  files: File[];
}

export function recognizeDocument(
  { documentType, files }: RecognizeDocumentParams,
  signal?: AbortSignal,
): Promise<RecognizeResponse> {
  const formData = new FormData();
  formData.append('document_type', documentType);

  // ASSUMPTION: The prompt mentions a legacy single `scan` field, whereas SPEC.md on branch `cdxfx`
  // and `app/api/routes/documents.py` (`scans: List[UploadFile] = File(...)`) explicitly require
  // repeated `scans` multipart parts in upload order. Isolated here as the sole wire-format owner.
  for (const file of files) {
    formData.append('scans', file);
  }

  return apiRequest<RecognizeResponse>('/api/documents/recognize', {
    method: 'POST',
    formData,
    signal,
    timeoutMs: RECOGNITION_TIMEOUT_MS,
  });
}

export function confirmDocument(
  payload: ConfirmDocumentRequest,
  signal?: AbortSignal,
): Promise<ConfirmDocumentResponse> {
  return apiRequest<ConfirmDocumentResponse>('/api/documents/confirm', {
    method: 'POST',
    body: payload,
    signal,
  });
}

export function getDocumentById(
  docId: string,
  signal?: AbortSignal,
): Promise<StoredDocumentRecord> {
  return apiRequest<StoredDocumentRecord>(`/api/documents/${encodeURIComponent(docId)}`, {
    signal,
  });
}

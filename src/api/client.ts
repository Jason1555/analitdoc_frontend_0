import type { ApiErrorCode, ApiErrorDetails } from './types';
import { ru } from '@/i18n/ru';

const DEFAULT_TIMEOUT_MS = 30_000;
export const RECOGNITION_TIMEOUT_MS = 310_000;

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details?: ApiErrorDetails;

  constructor(status: number, code: ApiErrorCode, message: string, details?: ApiErrorDetails) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface RawAppErrorPayload {
  error?: {
    code?: string;
    message?: string;
    details?: ApiErrorDetails;
  };
}

interface FastApiValidationItem {
  loc?: Array<string | number>;
  msg?: string;
  type?: string;
}

interface RawFastApiErrorPayload {
  detail?: FastApiValidationItem[] | string;
}

const KNOWN_ERROR_CODES = new Set<ApiErrorCode>([
  'not_found',
  'conflict',
  'payload_too_large',
  'unsupported_format',
  'validation_failed',
  'unreadable_scan',
  'not_eligible',
  'bad_gateway',
  'dependency_unavailable',
  'busy',
  'timeout',
  'network_error',
  'aborted',
  'unknown_error',
]);

function toKnownCode(rawCode: string | undefined, status: number): ApiErrorCode {
  if (rawCode && KNOWN_ERROR_CODES.has(rawCode as ApiErrorCode)) {
    return rawCode as ApiErrorCode;
  }
  switch (status) {
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 413:
      return 'payload_too_large';
    case 415:
      return 'unsupported_format';
    case 422:
      return 'validation_failed';
    case 502:
      return 'bad_gateway';
    case 503:
      return 'dependency_unavailable';
    case 504:
      return 'timeout';
    default:
      return 'unknown_error';
  }
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function normalizeErrorPayload(status: number, payload: unknown): ApiError {
  if (isObjectRecord(payload)) {
    const appErr = payload as RawAppErrorPayload;
    if (appErr.error && typeof appErr.error === 'object') {
      const code = toKnownCode(appErr.error.code, status);
      const message =
        typeof appErr.error.message === 'string' && appErr.error.message.trim()
          ? appErr.error.message
          : ru.errors.messages[code];
      return new ApiError(status, code, message, appErr.error.details);
    }

    const fastApiErr = payload as RawFastApiErrorPayload;
    if (Array.isArray(fastApiErr.detail)) {
      const fields = fastApiErr.detail
        .map((item) => {
          const loc = item.loc;
          if (!Array.isArray(loc) || loc.length === 0) return null;
          return String(loc[loc.length - 1]);
        })
        .filter((f): f is string => f !== null);

      const firstMsg = fastApiErr.detail
        .map((item) => item.msg)
        .find((m): m is string => typeof m === 'string' && m.trim().length > 0);

      return new ApiError(
        status,
        status === 422 ? 'validation_failed' : toKnownCode(undefined, status),
        firstMsg ?? ru.errors.messages.validation_failed,
        {
          fields: fields.length > 0 ? fields : undefined,
          validation: fastApiErr.detail.map((item) => ({
            loc: Array.isArray(item.loc) ? item.loc : [],
            msg: typeof item.msg === 'string' ? item.msg : '',
            type: typeof item.type === 'string' ? item.type : '',
          })),
        },
      );
    }

    if (typeof fastApiErr.detail === 'string' && fastApiErr.detail.trim()) {
      const code = toKnownCode(undefined, status);
      return new ApiError(status, code, fastApiErr.detail);
    }
  }

  const fallbackCode = toKnownCode(undefined, status);
  return new ApiError(status, fallbackCode, ru.errors.messages[fallbackCode]);
}

export function getApiBaseUrl(): string {
  const envBase = import.meta.env.VITE_API_BASE;
  if (typeof envBase === 'string' && envBase.trim()) {
    return envBase.trim().replace(/\/+$/, '');
  }
  return '';
}

export interface ApiRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  formData?: FormData;
  signal?: AbortSignal;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  const {
    method = 'GET',
    body,
    formData,
    signal,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    headers = {},
  } = options;

  const base = getApiBaseUrl();
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const url = `${base}${normalizedPath}`;

  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    controller.abort();
  };

  if (signal) {
    if (signal.aborted) {
      throw new ApiError(0, 'aborted', ru.errors.messages.aborted);
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  const timer = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const requestHeaders: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  let requestBody: BodyInit | undefined;
  if (formData) {
    requestBody = formData;
  } else if (body !== undefined) {
    requestHeaders['Content-Type'] = 'application/json';
    requestBody = JSON.stringify(body);
  }

  try {
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: requestBody,
      signal: controller.signal,
    });

    const contentType = response.headers.get('content-type') ?? '';
    let parsedPayload: unknown = null;
    if (contentType.includes('application/json')) {
      try {
        parsedPayload = await response.json();
      } catch {
        parsedPayload = null;
      }
    } else {
      const text = await response.text().catch(() => '');
      parsedPayload = text ? { detail: text } : null;
    }

    if (!response.ok) {
      throw normalizeErrorPayload(response.status, parsedPayload);
    }

    return parsedPayload as T;
  } catch (err: unknown) {
    if (err instanceof ApiError) {
      throw err;
    }

    if (timedOut) {
      throw new ApiError(504, 'timeout', ru.errors.messages.timeout);
    }

    if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
      throw new ApiError(0, 'aborted', ru.errors.messages.aborted);
    }

    throw new ApiError(0, 'network_error', ru.errors.messages.network_error);
  } finally {
    window.clearTimeout(timer);
    if (signal) {
      signal.removeEventListener('abort', onExternalAbort);
    }
  }
}

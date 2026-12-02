import { ApiError } from '@/api/client';
import type { ApiErrorCode } from '@/api/types';
import { ru } from '@/i18n/ru';

export type ErrorPresentation = 'inline' | 'toast' | 'banner' | 'retry';

export interface MappedError {
  code: ApiErrorCode;
  status: number;
  title: string;
  message: string;
  presentation: ErrorPresentation;
  canRetry: boolean;
  details?: ApiError['details'];
}

interface ErrorPolicy {
  presentation: ErrorPresentation;
  canRetry: boolean;
}

const ERROR_POLICY_MAP: Record<ApiErrorCode, ErrorPolicy> = {
  not_found: { presentation: 'inline', canRetry: false },
  conflict: { presentation: 'banner', canRetry: false },
  payload_too_large: { presentation: 'inline', canRetry: false },
  unsupported_format: { presentation: 'inline', canRetry: false },
  validation_failed: { presentation: 'inline', canRetry: false },
  unreadable_scan: { presentation: 'banner', canRetry: false },
  not_eligible: { presentation: 'banner', canRetry: false },
  bad_gateway: { presentation: 'toast', canRetry: true },
  dependency_unavailable: { presentation: 'banner', canRetry: true },
  busy: { presentation: 'retry', canRetry: true },
  timeout: { presentation: 'retry', canRetry: true },
  network_error: { presentation: 'retry', canRetry: true },
  aborted: { presentation: 'inline', canRetry: true },
  unknown_error: { presentation: 'toast', canRetry: true },
};

export function mapApiError(error: unknown): MappedError {
  if (error instanceof ApiError) {
    const policy = ERROR_POLICY_MAP[error.code] ?? ERROR_POLICY_MAP.unknown_error;
    const defaultMsg = ru.errors.messages[error.code] ?? ru.errors.messages.unknown_error;
    const message = error.message?.trim() ? error.message : defaultMsg;
    return {
      code: error.code,
      status: error.status,
      title: ru.errors.titles[error.code] ?? ru.errors.titles.unknown_error,
      message,
      presentation: policy.presentation,
      canRetry: policy.canRetry,
      details: error.details,
    };
  }

  return {
    code: 'unknown_error',
    status: 0,
    title: ru.errors.titles.unknown_error,
    message:
      error instanceof Error && error.message ? error.message : ru.errors.messages.unknown_error,
    presentation: 'toast',
    canRetry: true,
  };
}

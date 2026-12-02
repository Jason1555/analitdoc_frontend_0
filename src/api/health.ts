import { apiRequest } from './client';
import type { HealthResponse } from './types';

export function fetchHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return apiRequest<HealthResponse>('/api/health', { signal });
}

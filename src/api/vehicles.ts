import { apiRequest } from './client';
import type {
  DispatchLogEntry,
  DispatchRequest,
  DispatchResponse,
  StoredDocumentRecord,
  VehicleRoutesResponse,
  VehicleSearchParams,
  VehicleSearchResponse,
  VehicleStatusResponse,
  VehicleSummary,
} from './types';

export function searchVehicles(
  params: VehicleSearchParams,
  signal?: AbortSignal,
): Promise<VehicleSearchResponse> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.vin?.trim()) qs.set('vin', params.vin.trim());
  if (params.plate_number?.trim()) qs.set('plate_number', params.plate_number.trim());
  if (params.owner_name?.trim()) qs.set('owner_name', params.owner_name.trim());
  if (params.document_type) qs.set('document_type', params.document_type);
  if (params.limit !== undefined) qs.set('limit', String(params.limit));

  return apiRequest<VehicleSearchResponse>(`/api/vehicles/search?${qs.toString()}`, {
    signal,
  });
}

export function getVehicleSummary(vin: string, signal?: AbortSignal): Promise<VehicleSummary> {
  return apiRequest<VehicleSummary>(`/api/vehicles/${encodeURIComponent(vin)}`, { signal });
}

export function getVehicleDocuments(
  vin: string,
  signal?: AbortSignal,
): Promise<StoredDocumentRecord[]> {
  return apiRequest<StoredDocumentRecord[]>(`/api/vehicles/${encodeURIComponent(vin)}/documents`, {
    signal,
  });
}

export function getVehicleStatus(
  vin: string,
  signal?: AbortSignal,
): Promise<VehicleStatusResponse> {
  return apiRequest<VehicleStatusResponse>(`/api/vehicles/${encodeURIComponent(vin)}/status`, {
    signal,
  });
}

export function getVehicleRoutes(
  vin: string,
  signal?: AbortSignal,
): Promise<VehicleRoutesResponse> {
  return apiRequest<VehicleRoutesResponse>(`/api/vehicles/${encodeURIComponent(vin)}/routes`, {
    signal,
  });
}

export function dispatchVehicle(
  vin: string,
  body: DispatchRequest,
  signal?: AbortSignal,
): Promise<DispatchResponse> {
  return apiRequest<DispatchResponse>(`/api/vehicles/${encodeURIComponent(vin)}/dispatches`, {
    method: 'POST',
    body,
    signal,
  });
}

export function getVehicleDispatches(
  vin: string,
  signal?: AbortSignal,
): Promise<DispatchLogEntry[]> {
  return apiRequest<DispatchLogEntry[]>(`/api/vehicles/${encodeURIComponent(vin)}/dispatches`, {
    signal,
  });
}

export function getVehiclesOnRoute(signal?: AbortSignal): Promise<VehicleStatusResponse[]> {
  return apiRequest<VehicleStatusResponse[]>('/api/vehicles/on-route', { signal });
}

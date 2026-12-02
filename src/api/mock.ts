import { apiRequest } from './client';
import type { GeoPoint, RoutePlace, RouteWaypoint } from './types';

export interface MockRouteDto {
  id: string;
  name: string;
  start: RoutePlace;
  destination: RoutePlace;
  planned_minutes: number;
  points: RouteWaypoint[];
}

export interface MockVehicleDto {
  name?: string | null;
  vehicle_type?: string | null;
  pretrip_check?: {
    passed: boolean;
    checked_at?: string;
    reason?: string | null;
  };
  maintenance?: {
    status: string;
    last_service_date?: string | null;
    next_due_date?: string | null;
  };
  delay_minutes?: number;
}

export interface MockDispatchDto {
  external_id: string;
  vin: string;
  route_id: string;
  dispatched_at: string;
  delay_minutes?: number;
}

export interface MockStateResponse {
  vehicles: Record<string, MockVehicleDto>;
  routes: MockRouteDto[];
  dispatches: MockDispatchDto[];
}

export function getMockRoutes(signal?: AbortSignal): Promise<MockRouteDto[]> {
  return apiRequest<MockRouteDto[]>('/api/mock/routes', { signal });
}

export function getMockState(signal?: AbortSignal): Promise<MockStateResponse> {
  return apiRequest<MockStateResponse>('/api/mock/state', { signal });
}

export type MockLocationPoint = GeoPoint;

import type { TrackingStatus } from '@/api/types';

export interface LatLng {
  lat: number;
  lng: number;
}

export interface FleetRoutePlace {
  name: string;
  position: LatLng;
}

export interface FleetRoute {
  id: string;
  name: string;
  plannedMinutes: number;
  start: FleetRoutePlace;
  destination: FleetRoutePlace;
  path: LatLng[];
}

export interface FleetVehicleOnRoute {
  vin: string;
  name: string | null;
  vehicleType: string | null;
  routeId: string;
  status: Extract<TrackingStatus, 'on_time' | 'delayed'>;
  statusLabel: string;
  position: LatLng;
  elapsedMinutes: number | null;
}

export interface FleetSource {
  listRoutes(signal?: AbortSignal): Promise<FleetRoute[]>;
  listVehiclesOnRoutes(signal?: AbortSignal): Promise<FleetVehicleOnRoute[]>;
}

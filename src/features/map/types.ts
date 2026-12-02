import type { TrackingStatus } from '@/api/types';
import type { LatLng } from './data/fleetSource';

export type { LatLng };

export interface RouteMapPlace {
  name: string;
  position: LatLng;
}

export interface RouteMapRoute {
  id: string;
  name?: string;
  color: string;
  path: LatLng[];
  start: RouteMapPlace;
  destination: RouteMapPlace;
  splitPoint?: LatLng;
}

export interface RouteMapMarker {
  id: string;
  position: LatLng;
  status: TrackingStatus;
  label: string;
  vin?: string;
  vehicleName?: string | null;
  vehicleType?: string | null;
  elapsedMinutes?: number | null;
  statusLabel?: string;
}

export interface RouteMapProps {
  routes: RouteMapRoute[];
  markers: RouteMapMarker[];
  selectedRouteIds: string[];
  onMarkerClick?: (markerId: string) => void;
  fitBounds?: boolean;
  fitBoundsKey?: string | number;
  heightClassName?: string;
}

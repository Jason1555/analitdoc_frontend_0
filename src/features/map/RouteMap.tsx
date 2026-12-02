import type { RouteMapProps } from './types';
import { LeafletRouteMap } from './providers/leaflet/LeafletRouteMap';

export type { LatLng, RouteMapMarker, RouteMapPlace, RouteMapProps, RouteMapRoute } from './types';

export function RouteMap(props: RouteMapProps) {
  return <LeafletRouteMap {...props} />;
}

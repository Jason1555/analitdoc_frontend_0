import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import type { TrackingStatus } from '@/api/types';
import { getMapConfig } from '@/config/map';
import { ru } from '@/i18n/ru';
import type { LatLng, RouteMapMarker, RouteMapProps, RouteMapRoute } from '../../types';

const DEFAULT_CENTER: [number, number] = [55.7558, 37.6176];
const DEFAULT_ZOOM = 7;
const MARKER_ANIMATION_MS = 2200;

function buildVehicleDivIcon(status: TrackingStatus): L.DivIcon {
  if (status === 'delayed') {
    return L.divIcon({
      className: 'analitdoc-vehicle-marker',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:16px;height:16px;margin:2px;background:#b91c1c;border:2px solid #ffffff;transform:rotate(45deg);box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div>`,
    });
  }

  if (status === 'on_time') {
    return L.divIcon({
      className: 'analitdoc-vehicle-marker',
      iconSize: [20, 20],
      iconAnchor: [10, 10],
      html: `<div style="width:16px;height:16px;margin:2px;border-radius:9999px;background:#15803d;border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.45);"></div>`,
    });
  }

  return L.divIcon({
    className: 'analitdoc-vehicle-marker',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    html: `<div style="width:14px;height:14px;margin:2px;border-radius:3px;background:#5c5a57;border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.4);"></div>`,
  });
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function AnimatedVehicleMarker({
  marker,
  onClick,
}: {
  marker: RouteMapMarker;
  onClick?: (id: string) => void;
}) {
  const markerRef = useRef<L.Marker | null>(null);
  const currentPosRef = useRef<LatLng>(marker.position);
  const rafRef = useRef<number | null>(null);

  const icon = useMemo(() => buildVehicleDivIcon(marker.status), [marker.status]);

  useEffect(() => {
    const leafletMarker = markerRef.current;
    const target = marker.position;
    const prev = currentPosRef.current;

    if (!leafletMarker) {
      currentPosRef.current = target;
      return;
    }

    if (prev.lat === target.lat && prev.lng === target.lng) {
      return;
    }

    if (prefersReducedMotion()) {
      leafletMarker.setLatLng([target.lat, target.lng]);
      currentPosRef.current = target;
      return;
    }

    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
    }

    const startLat = prev.lat;
    const startLng = prev.lng;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / MARKER_ANIMATION_MS);
      const lat = startLat + (target.lat - startLat) * progress;
      const lng = startLng + (target.lng - startLng) * progress;

      leafletMarker.setLatLng([lat, lng]);
      currentPosRef.current = { lat, lng };

      if (progress < 1) {
        rafRef.current = window.requestAnimationFrame(step);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = window.requestAnimationFrame(step);

    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [marker.position]);

  const [initialPos] = useState<[number, number]>(() => [marker.position.lat, marker.position.lng]);

  return (
    <Marker
      ref={markerRef}
      position={initialPos}
      icon={icon}
      eventHandlers={{
        click: () => onClick?.(marker.id),
      }}
    >
      <Tooltip direction="top" offset={[0, -10]}>
        <div className="text-xs leading-snug">
          <div className="font-mono font-semibold text-ink">{marker.vin ?? marker.label}</div>
          {marker.vehicleName ? <div className="text-ink">{marker.vehicleName}</div> : null}
          {marker.statusLabel ? <div className="font-medium">{marker.statusLabel}</div> : null}
          {marker.elapsedMinutes !== null && marker.elapsedMinutes !== undefined ? (
            <div className="tabular-nums text-muted">
              {ru.routesMap.tooltipElapsed}: {marker.elapsedMinutes} {ru.routesMap.minutesShort}
            </div>
          ) : null}
        </div>
      </Tooltip>
    </Marker>
  );
}

function FitBoundsController({
  enabled,
  fitBoundsKey,
  visibleRoutes,
  markers,
}: {
  enabled: boolean;
  fitBoundsKey: string | number | undefined;
  visibleRoutes: RouteMapRoute[];
  markers: RouteMapMarker[];
}) {
  const map = useMap();
  const latestDataRef = useRef({ visibleRoutes, markers });

  useEffect(() => {
    latestDataRef.current = { visibleRoutes, markers };
  });

  useEffect(() => {
    if (!enabled) return;

    const { visibleRoutes: currentRoutes, markers: currentMarkers } = latestDataRef.current;
    const coords: Array<[number, number]> = [];

    for (const route of currentRoutes) {
      for (const pt of route.path) {
        coords.push([pt.lat, pt.lng]);
      }
      coords.push([route.start.position.lat, route.start.position.lng]);
      coords.push([route.destination.position.lat, route.destination.position.lng]);
    }

    if (coords.length === 0) {
      for (const m of currentMarkers) {
        coords.push([m.position.lat, m.position.lng]);
      }
    }

    if (coords.length === 0) return;

    if (coords.length === 1) {
      map.setView(coords[0], 12);
      return;
    }

    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, { padding: [36, 36], maxZoom: 13 });
  }, [enabled, fitBoundsKey, map]);

  return null;
}

export function LeafletRouteMap({
  routes,
  markers,
  selectedRouteIds,
  onMarkerClick,
  fitBounds = true,
  fitBoundsKey,
  heightClassName = 'h-[520px]',
}: RouteMapProps) {
  const mapConfig = useMemo(() => getMapConfig(), []);

  const visibleRoutes = useMemo(() => {
    const selected = new Set(selectedRouteIds);
    return routes.filter((r) => selected.has(r.id));
  }, [routes, selectedRouteIds]);

  const effectiveKey = fitBoundsKey !== undefined ? fitBoundsKey : selectedRouteIds.join(',');

  return (
    <div className={`w-full overflow-hidden rounded-md border border-ink/20 ${heightClassName}`}>
      <MapContainer
        center={DEFAULT_CENTER}
        zoom={DEFAULT_ZOOM}
        className="h-full w-full z-0"
        scrollWheelZoom
      >
        <TileLayer
          url={mapConfig.tileUrl}
          attribution={mapConfig.attribution}
          maxZoom={mapConfig.maxZoom}
        />

        <FitBoundsController
          enabled={fitBounds}
          fitBoundsKey={effectiveKey}
          visibleRoutes={visibleRoutes}
          markers={markers}
        />

        {visibleRoutes.map((route) => {
          const positions: Array<[number, number]> = route.path.map((pt) => [pt.lat, pt.lng]);
          return (
            <div key={route.id}>
              <Polyline
                positions={positions}
                pathOptions={{ color: route.color, weight: 4, opacity: 0.85 }}
              />
              <CircleMarker
                center={[route.start.position.lat, route.start.position.lng]}
                radius={5}
                pathOptions={{
                  color: '#181717',
                  weight: 2,
                  fillColor: '#ffffff',
                  fillOpacity: 1,
                }}
              >
                <Tooltip direction="top">
                  {ru.routesMap.startPoint}: {route.start.name}
                </Tooltip>
              </CircleMarker>
              <CircleMarker
                center={[route.destination.position.lat, route.destination.position.lng]}
                radius={6}
                pathOptions={{
                  color: '#181717',
                  weight: 2,
                  fillColor: route.color,
                  fillOpacity: 1,
                }}
              >
                <Tooltip direction="top">
                  {ru.routesMap.endPoint}: {route.destination.name}
                </Tooltip>
              </CircleMarker>
            </div>
          );
        })}

        {markers.map((marker) => (
          <AnimatedVehicleMarker key={marker.id} marker={marker} onClick={onMarkerClick} />
        ))}
      </MapContainer>
    </div>
  );
}

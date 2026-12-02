import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  AttributionControl,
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
import { splitRoutePathAtPoint } from '../../routeGeometry';
import { classifyVehicleKind, getVehicleSvgMarkup } from '../../vehicleIcon';
import type { LatLng, RouteMapMarker, RouteMapProps, RouteMapRoute } from '../../types';

const DEFAULT_CENTER: [number, number] = [55.7558, 37.6176];
const DEFAULT_ZOOM = 7;
const MARKER_ANIMATION_MS = 2200;

function statusFillColor(status: TrackingStatus): string {
  switch (status) {
    case 'on_time':
      return '#16a34a';
    case 'delayed':
      return '#ea580c';
    default:
      return '#5c5a57';
  }
}

function desaturateHex(hex: string, ratio = 0.68): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#9ca3af';
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((v) => Number.isNaN(v))) return '#9ca3af';
  const gray = Math.round(r * 0.299 + g * 0.587 + b * 0.114);
  const mix = (channel: number) =>
    Math.round(channel * (1 - ratio) + gray * ratio)
      .toString(16)
      .padStart(2, '0');
  return `#${mix(r)}${mix(g)}${mix(b)}`;
}

function buildVehicleDivIcon(
  status: TrackingStatus,
  vehicleType?: string | null,
  vehicleName?: string | null,
): L.DivIcon {
  const color = statusFillColor(status);
  const kind = classifyVehicleKind(vehicleType, vehicleName);
  const svg = getVehicleSvgMarkup(kind, '#ffffff');

  // Anchor is centered on the 10x10 pinpoint dot at the bottom-left (x=6, y=34),
  // with the vehicle icon chip rendered right beside it on the map.
  return L.divIcon({
    className: 'analitdoc-vehicle-marker',
    iconSize: [44, 40],
    iconAnchor: [6, 34],
    html: `<div style="position:relative;width:44px;height:40px;pointer-events:auto;">
      <div style="position:absolute;left:1px;top:29px;width:10px;height:10px;border-radius:9999px;background:${color};border:2px solid #181717;box-shadow:0 1px 3px rgba(0,0,0,0.4);"></div>
      <div style="position:absolute;left:12px;top:2px;width:28px;height:28px;border-radius:6px;background:${color};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">${svg}</div>
    </div>`,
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

  const icon = useMemo(
    () => buildVehicleDivIcon(marker.status, marker.vehicleType, marker.vehicleName),
    [marker.status, marker.vehicleType, marker.vehicleName],
  );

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

  const vehicleKind = classifyVehicleKind(marker.vehicleType, marker.vehicleName);
  const kindLabel = ru.routesMap.vehicleKinds[vehicleKind];

  return (
    <Marker
      ref={markerRef}
      position={initialPos}
      icon={icon}
      eventHandlers={{
        click: () => onClick?.(marker.id),
      }}
    >
      <Tooltip direction="top" offset={[14, -30]}>
        <div className="text-xs leading-snug">
          <div className="font-mono font-semibold text-ink">{marker.vin ?? marker.label}</div>
          {marker.vehicleName ? <div className="text-ink">{marker.vehicleName}</div> : null}
          <div className="text-muted">{marker.vehicleType ?? kindLabel}</div>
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

    for (const m of currentMarkers) {
      coords.push([m.position.lat, m.position.lng]);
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
        attributionControl={false}
      >
        <AttributionControl position="bottomright" prefix={false} />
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
          const split =
            route.splitPoint && route.path.length >= 2
              ? splitRoutePathAtPoint(route.path, route.splitPoint)
              : null;

          const traveledPositions: Array<[number, number]> = split
            ? split.traveled.map((pt) => [pt.lat, pt.lng])
            : [];
          const remainingPositions: Array<[number, number]> = split
            ? split.remaining.map((pt) => [pt.lat, pt.lng])
            : route.path.map((pt) => [pt.lat, pt.lng]);

          return (
            <Fragment key={route.id}>
              {traveledPositions.length >= 2 ? (
                <Polyline
                  positions={traveledPositions}
                  pathOptions={{
                    color: desaturateHex(route.color),
                    weight: 4,
                    opacity: 0.48,
                  }}
                />
              ) : null}

              {remainingPositions.length >= 2 ? (
                <Polyline
                  positions={remainingPositions}
                  pathOptions={{
                    color: route.color,
                    weight: 5,
                    opacity: 0.95,
                  }}
                />
              ) : null}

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
            </Fragment>
          );
        })}

        {markers.map((marker) => (
          <AnimatedVehicleMarker key={marker.id} marker={marker} onClick={onMarkerClick} />
        ))}
      </MapContainer>
    </div>
  );
}

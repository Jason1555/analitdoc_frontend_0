import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { MapPin, RefreshCw, Unplug } from 'lucide-react';
import { ApiError } from '@/api/client';
import { getVehicleRoutes, getVehicleStatus } from '@/api/vehicles';
import { Button, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { RouteMap, type RouteMapMarker, type RouteMapRoute } from '@/features/map/RouteMap';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { formatDateTimeRu } from '@/lib/format';
import { usePageVisibility } from '@/lib/usePageVisibility';
import { StatusBadge } from './StatusBadge';

export function VehicleStatusTab({ vin }: { vin: string }) {
  const isVisible = usePageVisibility();

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: ['vehicle-status', vin],
    queryFn: ({ signal }) => getVehicleStatus(vin, signal),
    refetchInterval: isVisible ? 5_000 : false,
    refetchIntervalInBackground: false,
    retry: false,
  });

  const activeRouteId = data?.route_id ?? null;

  const routesQuery = useQuery({
    queryKey: ['vehicle-routes', vin],
    queryFn: ({ signal }) => getVehicleRoutes(vin, signal),
    enabled: Boolean(activeRouteId),
    retry: false,
  });

  const currentLocation = data?.location ?? null;

  const mapRoutes = useMemo<RouteMapRoute[]>(() => {
    if (!activeRouteId || !routesQuery.data) return [];
    const matched = routesQuery.data.routes.find((r) => r.id === activeRouteId);
    if (!matched) return [];
    return [
      {
        id: matched.id,
        name: matched.name,
        color: '#1d4ed8',
        path: matched.points.map((p) => ({ lat: p.latitude, lng: p.longitude })),
        start: {
          name: matched.start.name,
          position: { lat: matched.start.latitude, lng: matched.start.longitude },
        },
        destination: {
          name: matched.destination.name,
          position: { lat: matched.destination.latitude, lng: matched.destination.longitude },
        },
        splitPoint: currentLocation
          ? { lat: currentLocation.latitude, lng: currentLocation.longitude }
          : undefined,
      },
    ];
  }, [activeRouteId, routesQuery.data, currentLocation]);

  const mapMarkers = useMemo<RouteMapMarker[]>(() => {
    if (!data?.location) return [];
    return [
      {
        id: data.vin,
        vin: data.vin,
        vehicleName: data.vehicle?.name ?? null,
        vehicleType: data.vehicle?.vehicle_type ?? null,
        position: { lat: data.location.latitude, lng: data.location.longitude },
        status: data.status,
        label: data.vehicle?.name ?? data.vin,
        elapsedMinutes: data.elapsed_minutes,
        statusLabel: data.status_label,
      },
    ];
  }, [data]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-12 text-muted">
        <Spinner size="md" />
        <span className="text-xs">{ru.app.common.loading}</span>
      </div>
    );
  }

  if (isError) {
    if (error instanceof ApiError && error.status === 404) {
      return (
        <EmptyState
          icon={<Unplug className="h-8 w-8" />}
          title={ru.vehicles.statusTab.unknownTitle}
          description={ru.vehicles.statusTab.unknownHint}
        />
      );
    }

    const mapped = mapApiError(error);
    return (
      <ErrorState
        title={mapped.title}
        message={mapped.message}
        onRetry={mapped.canRetry ? () => void refetch() : undefined}
      />
    );
  }

  if (!data) return null;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusBadge status={data.status} label={data.status_label} />

          <div className="flex items-center gap-3 text-xs text-muted">
            <span>{ru.vehicles.statusTab.pollingNote}</span>
            <Button
              variant="ghost"
              size="sm"
              loading={isFetching}
              onClick={() => void refetch()}
              icon={<RefreshCw className="h-3.5 w-3.5" />}
            />
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t border-ink/15 pt-4 text-xs">
          <div>
            <dt className="text-muted">{ru.vehicles.statusTab.routeLabel}</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-ink">
              {data.route_id ?? ru.app.common.notAvailable}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{ru.vehicles.statusTab.elapsedLabel}</dt>
            <dd className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
              {data.elapsed_minutes !== null ? data.elapsed_minutes : ru.app.common.notAvailable}
            </dd>
          </div>
          <div>
            <dt className="text-muted">{ru.vehicles.statusTab.checkedAtLabel}</dt>
            <dd className="mt-1 text-sm font-medium text-ink tabular-nums">
              {formatDateTimeRu(data.checked_at)}
            </dd>
          </div>
        </dl>
      </div>

      {data.location ? (
        <div className="flex flex-col gap-2">
          <RouteMap
            routes={mapRoutes}
            markers={mapMarkers}
            selectedRouteIds={activeRouteId ? [activeRouteId] : []}
            fitBounds
            fitBoundsKey={`${vin}-${activeRouteId ?? 'idle'}`}
            heightClassName="h-[320px]"
          />
          <div className="flex items-center gap-2 text-xs text-muted">
            <MapPin className="h-3.5 w-3.5 text-ink shrink-0" />
            <span>{ru.vehicles.statusTab.locationLabel}:</span>
            <span className="font-mono text-ink tabular-nums">
              {data.location.latitude.toFixed(5)}, {data.location.longitude.toFixed(5)}
            </span>
          </div>
        </div>
      ) : (
        <div className="rounded-md border border-ink/20 bg-surface p-4 flex items-center gap-2.5 text-xs text-muted">
          <MapPin className="h-4 w-4 text-ink shrink-0" />
          <span>{ru.vehicles.statusTab.locationUnknown}</span>
        </div>
      )}
    </div>
  );
}

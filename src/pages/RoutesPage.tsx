import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Map as MapIcon, Route as RouteIcon } from 'lucide-react';
import { ApiError } from '@/api/client';
import { Badge, Button, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { RouteMap, type RouteMapMarker, type RouteMapRoute } from '@/features/map/RouteMap';
import type { FleetRoute, FleetSource, FleetVehicleOnRoute } from '@/features/map/data/fleetSource';
import { defaultFleetSource } from '@/features/map/data/mockFleetSource';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { usePageVisibility } from '@/lib/usePageVisibility';

const ROUTE_COLORS = ['#1d4ed8', '#7c3aed', '#0f766e', '#c2410c', '#be185d', '#0369a1'] as const;

function colorForIndex(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}

export interface RoutesPageProps {
  fleetSource?: FleetSource;
}

export function RoutesPage({ fleetSource = defaultFleetSource }: RoutesPageProps) {
  const navigate = useNavigate();
  const isVisible = usePageVisibility();

  const [manualSelection, setManualSelection] = useState<string[] | null>(null);

  const routesQuery = useQuery({
    queryKey: ['fleet-routes'],
    queryFn: ({ signal }) => fleetSource.listRoutes(signal),
    retry: false,
  });

  const vehiclesQuery = useQuery({
    queryKey: ['fleet-vehicles-on-routes'],
    queryFn: ({ signal }) => fleetSource.listVehiclesOnRoutes(signal),
    enabled: Boolean(routesQuery.data),
    refetchInterval: isVisible ? 2_500 : false,
    refetchIntervalInBackground: false,
    retry: false,
  });

  const routes: FleetRoute[] = useMemo(() => routesQuery.data ?? [], [routesQuery.data]);

  const selectedRouteIds = useMemo(() => {
    if (manualSelection !== null) {
      const validIds = new Set(routes.map((r) => r.id));
      return manualSelection.filter((id) => validIds.has(id));
    }
    return routes.map((r) => r.id);
  }, [manualSelection, routes]);

  const selectedSet = useMemo(() => new Set(selectedRouteIds), [selectedRouteIds]);

  const routeColorMap = useMemo(() => {
    const map = new Map<string, string>();
    routes.forEach((route, idx) => {
      map.set(route.id, colorForIndex(idx));
    });
    return map;
  }, [routes]);

  const mapRoutes: RouteMapRoute[] = useMemo(
    () =>
      routes.map((route, idx) => ({
        id: route.id,
        name: route.name,
        color: colorForIndex(idx),
        path: route.path,
        start: route.start,
        destination: route.destination,
      })),
    [routes],
  );

  const activeVehicles: FleetVehicleOnRoute[] = useMemo(
    () => (vehiclesQuery.data ?? []).filter((v) => selectedSet.has(v.routeId)),
    [vehiclesQuery.data, selectedSet],
  );

  const mapMarkers: RouteMapMarker[] = useMemo(
    () =>
      activeVehicles.map((v) => ({
        id: v.vin,
        vin: v.vin,
        vehicleName: v.name,
        position: v.position,
        status: v.status,
        label: v.name ?? v.vin,
        elapsedMinutes: v.elapsedMinutes,
        statusLabel: v.statusLabel,
      })),
    [activeVehicles],
  );

  const statusCounts = useMemo(() => {
    let onTime = 0;
    let delayed = 0;
    for (const v of activeVehicles) {
      if (v.status === 'on_time') onTime += 1;
      else if (v.status === 'delayed') delayed += 1;
    }
    return { onTime, delayed };
  }, [activeVehicles]);

  const vehiclesByRoute = useMemo(() => {
    const grouped = new Map<string, FleetVehicleOnRoute[]>();
    for (const v of activeVehicles) {
      const list = grouped.get(v.routeId) ?? [];
      list.push(v);
      grouped.set(v.routeId, list);
    }
    return grouped;
  }, [activeVehicles]);

  const toggleRoute = (routeId: string) => {
    const next = new Set(selectedRouteIds);
    if (next.has(routeId)) {
      next.delete(routeId);
    } else {
      next.add(routeId);
    }
    setManualSelection(Array.from(next));
  };

  const isMockDisabled =
    (routesQuery.isError &&
      routesQuery.error instanceof ApiError &&
      routesQuery.error.status === 404) ||
    (vehiclesQuery.isError &&
      vehiclesQuery.error instanceof ApiError &&
      vehiclesQuery.error.status === 404);

  if (routesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted">
        <Spinner size="md" />
        <span className="text-xs">{ru.app.common.loading}</span>
      </div>
    );
  }

  if (isMockDisabled) {
    return (
      <div className="flex flex-col gap-6">
        <div className="border-b border-ink/15 pb-4">
          <h1 className="text-xl font-bold text-ink">{ru.routesMap.pageTitle}</h1>
        </div>
        <EmptyState
          icon={<MapIcon className="h-9 w-9" />}
          title={ru.routesMap.mockUnavailableTitle}
          description={ru.routesMap.mockUnavailableHint}
        />
      </div>
    );
  }

  if (routesQuery.isError) {
    const mapped = mapApiError(routesQuery.error);
    return (
      <div className="flex flex-col gap-6">
        <div className="border-b border-ink/15 pb-4">
          <h1 className="text-xl font-bold text-ink">{ru.routesMap.pageTitle}</h1>
        </div>
        <ErrorState
          title={mapped.title}
          message={mapped.message}
          onRetry={mapped.canRetry ? () => void routesQuery.refetch() : undefined}
        />
      </div>
    );
  }

  const vehiclesError = vehiclesQuery.isError ? mapApiError(vehiclesQuery.error) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/15 pb-4">
        <div>
          <h1 className="text-xl font-bold text-ink">{ru.routesMap.pageTitle}</h1>
          <p className="mt-1 text-xs text-muted">{ru.routesMap.pollingLabel}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
            <span className="tabular-nums">
              {ru.routesMap.onTimeCount}: {statusCounts.onTime}
            </span>
          </Badge>
          <Badge variant="danger" icon={<AlertTriangle className="h-3.5 w-3.5" />}>
            <span className="tabular-nums">
              {ru.routesMap.delayedCount}: {statusCounts.delayed}
            </span>
          </Badge>
        </div>
      </div>

      {vehiclesError ? (
        <ErrorState
          title={vehiclesError.title}
          message={vehiclesError.message}
          onRetry={vehiclesError.canRetry ? () => void vehiclesQuery.refetch() : undefined}
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="lg:col-span-4 flex flex-col gap-4">
          <div className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 border-b border-ink/15 pb-2.5">
              <div className="flex items-center gap-2">
                <RouteIcon className="h-4 w-4 text-ink" />
                <h2 className="text-sm font-semibold text-ink">{ru.routesMap.routesPanelTitle}</h2>
              </div>
              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setManualSelection(routes.map((r) => r.id))}
                >
                  {ru.app.common.selectAll}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setManualSelection([])}>
                  {ru.app.common.clear}
                </Button>
              </div>
            </div>

            <ul className="flex flex-col gap-2">
              {routes.map((route) => {
                const checked = selectedSet.has(route.id);
                const color = routeColorMap.get(route.id) ?? ROUTE_COLORS[0];
                const routeVehicles = vehiclesByRoute.get(route.id) ?? [];

                return (
                  <li key={route.id}>
                    <label
                      className={`flex items-start gap-2.5 rounded-md border p-2.5 cursor-pointer transition-colors ${
                        checked
                          ? 'border-ink bg-surface'
                          : 'border-ink/15 bg-bg hover:border-ink/40'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleRoute(route.id)}
                        className="mt-0.5 h-4 w-4 accent-ink cursor-pointer"
                      />
                      <span
                        className="mt-1.5 h-3 w-3 rounded-xs shrink-0 border border-ink/30"
                        style={{ backgroundColor: color }}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-ink truncate">
                            {route.name}
                          </span>
                          <span className="font-mono text-[11px] text-muted shrink-0">
                            {route.id}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted tabular-nums">
                          <span>
                            {ru.routesMap.plannedMinutes}: {route.plannedMinutes}{' '}
                            {ru.routesMap.minutesShort}
                          </span>
                          {checked ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>
                                {ru.routesMap.activeVehiclesLabel}: {routeVehicles.length}
                              </span>
                            </>
                          ) : null}
                        </div>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-3">
            <h2 className="text-sm font-semibold text-ink border-b border-ink/15 pb-2">
              {ru.routesMap.vehiclesPanelTitle}
            </h2>

            {selectedRouteIds.length === 0 ? (
              <p className="text-xs text-muted">{ru.routesMap.noRoutesSelected}</p>
            ) : activeVehicles.length === 0 ? (
              <p className="text-xs text-muted">{ru.routesMap.allVehiclesEmpty}</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {activeVehicles.map((v) => {
                  const color = routeColorMap.get(v.routeId) ?? ROUTE_COLORS[0];
                  return (
                    <li
                      key={v.vin}
                      className="rounded-md border border-ink/15 bg-surface/60 p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink truncate">
                            {v.name ?? v.vin}
                          </p>
                          <p className="font-mono text-[11px] text-muted">{v.vin}</p>
                        </div>
                        <Badge
                          variant={v.status === 'delayed' ? 'danger' : 'success'}
                          icon={
                            v.status === 'delayed' ? (
                              <AlertTriangle className="h-3 w-3" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )
                          }
                        >
                          {v.statusLabel}
                        </Badge>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-xs inline-block"
                            style={{ backgroundColor: color }}
                            aria-hidden="true"
                          />
                          <span className="font-mono text-ink">{v.routeId}</span>
                          {v.elapsedMinutes !== null ? (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">
                                {v.elapsedMinutes} {ru.routesMap.minutesShort}
                              </span>
                            </>
                          ) : null}
                        </span>

                        <Link
                          to={`/vehicles?vin=${encodeURIComponent(v.vin)}`}
                          className="font-semibold text-ink underline underline-offset-2 hover:text-muted"
                        >
                          {ru.routesMap.openVehicleCard}
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>

        <section className="lg:col-span-8 flex flex-col gap-3">
          <RouteMap
            routes={mapRoutes}
            markers={mapMarkers}
            selectedRouteIds={selectedRouteIds}
            fitBounds
            fitBoundsKey={selectedRouteIds.join(',')}
            heightClassName="h-[560px] lg:h-[680px]"
            onMarkerClick={(vin) => navigate(`/vehicles?vin=${encodeURIComponent(vin)}`)}
          />
        </section>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bus,
  Car,
  CheckCircle2,
  CircleDot,
  Info,
  Map as MapIcon,
  Truck,
} from 'lucide-react';
import { ApiError } from '@/api/client';
import { Badge, Button, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { RouteMap, type RouteMapMarker, type RouteMapRoute } from '@/features/map/RouteMap';
import type { FleetRoute, FleetSource, FleetVehicleOnRoute } from '@/features/map/data/fleetSource';
import { defaultFleetSource } from '@/features/map/data/mockFleetSource';
import { classifyVehicleKind, type VehicleIconKind } from '@/features/map/vehicleIcon';
import { ru } from '@/i18n/ru';
import { mapApiError } from '@/lib/errors';
import { usePageVisibility } from '@/lib/usePageVisibility';

const ROUTE_COLORS = ['#1d4ed8', '#7c3aed', '#0f766e', '#c2410c', '#be185d', '#0369a1'] as const;

function colorForIndex(index: number): string {
  return ROUTE_COLORS[index % ROUTE_COLORS.length];
}

function VehicleTypeGlyph({ kind }: { kind: VehicleIconKind }) {
  switch (kind) {
    case 'car':
      return <Car className="h-4 w-4 text-ink shrink-0" />;
    case 'truck':
    case 'van':
      return <Truck className="h-4 w-4 text-ink shrink-0" />;
    case 'bus':
      return <Bus className="h-4 w-4 text-ink shrink-0" />;
    default:
      return <CircleDot className="h-4 w-4 text-ink shrink-0" />;
  }
}

export interface RoutesPageProps {
  fleetSource?: FleetSource;
}

export function RoutesPage({ fleetSource = defaultFleetSource }: RoutesPageProps) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isVisible = usePageVisibility();

  const urlSelectedVins = useMemo(() => {
    const raw = searchParams.get('vins');
    if (!raw) return null;
    const list = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    return list.length > 0 ? list : null;
  }, [searchParams]);

  const [manualSelection, setManualSelection] = useState<string[] | null>(() => urlSelectedVins);
  const [prevUrlKey, setPrevUrlKey] = useState<string | null>(() => searchParams.get('vins'));

  const currentUrlKey = searchParams.get('vins');
  if (currentUrlKey !== prevUrlKey) {
    setPrevUrlKey(currentUrlKey);
    setManualSelection(urlSelectedVins);
  }

  const vehiclesQuery = useQuery({
    queryKey: ['fleet-vehicles-on-routes'],
    queryFn: ({ signal }) => fleetSource.listVehiclesOnRoutes(signal),
    refetchInterval: isVisible ? 2_500 : false,
    refetchIntervalInBackground: false,
    retry: false,
  });

  const routesQuery = useQuery({
    queryKey: ['fleet-routes'],
    queryFn: ({ signal }) => fleetSource.listRoutes(signal),
    retry: false,
  });

  const allOnRoute: FleetVehicleOnRoute[] = useMemo(
    () => vehiclesQuery.data ?? [],
    [vehiclesQuery.data],
  );
  const routes: FleetRoute[] = useMemo(() => routesQuery.data ?? [], [routesQuery.data]);

  const routeById = useMemo(() => {
    const map = new Map<string, { route: FleetRoute; color: string }>();
    routes.forEach((route, idx) => {
      map.set(route.id, { route, color: colorForIndex(idx) });
    });
    return map;
  }, [routes]);

  const selectedVins = useMemo(() => {
    const availableVins = new Set(allOnRoute.map((v) => v.vin));
    if (manualSelection !== null) {
      return manualSelection.filter((vin) => availableVins.has(vin));
    }
    return allOnRoute.map((v) => v.vin);
  }, [manualSelection, allOnRoute]);

  const selectedSet = useMemo(() => new Set(selectedVins), [selectedVins]);

  const missingRequestedVins = useMemo(() => {
    if (!urlSelectedVins || vehiclesQuery.isLoading) return [];
    const available = new Set(allOnRoute.map((v) => v.vin));
    return urlSelectedVins.filter((vin) => !available.has(vin));
  }, [urlSelectedVins, allOnRoute, vehiclesQuery.isLoading]);

  const visibleVehicles = useMemo(
    () => allOnRoute.filter((v) => selectedSet.has(v.vin)),
    [allOnRoute, selectedSet],
  );

  const mapRoutes: RouteMapRoute[] = useMemo(() => {
    const items: RouteMapRoute[] = [];
    for (const v of visibleVehicles) {
      const entry = routeById.get(v.routeId);
      if (!entry) continue;
      items.push({
        id: `${entry.route.id}:${v.vin}`,
        name: entry.route.name,
        color: entry.color,
        path: entry.route.path,
        start: entry.route.start,
        destination: entry.route.destination,
        splitPoint: v.position,
      });
    }
    return items;
  }, [visibleVehicles, routeById]);

  const selectedMapRouteIds = useMemo(() => mapRoutes.map((r) => r.id), [mapRoutes]);

  const mapMarkers: RouteMapMarker[] = useMemo(
    () =>
      visibleVehicles.map((v) => ({
        id: v.vin,
        vin: v.vin,
        vehicleName: v.name,
        vehicleType: v.vehicleType,
        position: v.position,
        status: v.status,
        label: v.name ?? v.vin,
        elapsedMinutes: v.elapsedMinutes,
        statusLabel: v.statusLabel,
      })),
    [visibleVehicles],
  );

  const statusCounts = useMemo(() => {
    let onTime = 0;
    let delayed = 0;
    for (const v of allOnRoute) {
      if (v.status === 'on_time') onTime += 1;
      else if (v.status === 'delayed') delayed += 1;
    }
    return { onTime, delayed };
  }, [allOnRoute]);

  const toggleVehicle = (vin: string) => {
    const next = new Set(selectedVins);
    if (next.has(vin)) {
      next.delete(vin);
    } else {
      next.add(vin);
    }
    setManualSelection(Array.from(next));
  };

  const isUnavailable =
    vehiclesQuery.isError &&
    vehiclesQuery.error instanceof ApiError &&
    vehiclesQuery.error.status === 404;

  if (vehiclesQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted">
        <Spinner size="md" />
        <span className="text-xs">{ru.app.common.loading}</span>
      </div>
    );
  }

  if (isUnavailable) {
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

  if (vehiclesQuery.isError) {
    const mapped = mapApiError(vehiclesQuery.error);
    return (
      <div className="flex flex-col gap-6">
        <div className="border-b border-ink/15 pb-4">
          <h1 className="text-xl font-bold text-ink">{ru.routesMap.pageTitle}</h1>
        </div>
        <ErrorState
          title={mapped.title}
          message={mapped.message}
          onRetry={mapped.canRetry ? () => void vehiclesQuery.refetch() : undefined}
        />
      </div>
    );
  }

  const routesError = routesQuery.isError ? mapApiError(routesQuery.error) : null;

  return (
    <div className="flex flex-col gap-6 lg:h-[calc(100dvh-6.75rem)] lg:min-h-[30rem]">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-ink/15 pb-4 shrink-0">
        <h1 className="text-xl font-bold text-ink">{ru.routesMap.pageTitle}</h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge variant="success" icon={<CheckCircle2 className="h-3.5 w-3.5" />}>
            <span className="tabular-nums">
              {ru.routesMap.onTimeCount}: {statusCounts.onTime}
            </span>
          </Badge>
          <Badge
            variant="warning"
            className="border-[#fdba74] bg-[#fff7ed] text-[#c2410c]"
            icon={<AlertTriangle className="h-3.5 w-3.5" />}
          >
            <span className="tabular-nums">
              {ru.routesMap.delayedCount}: {statusCounts.delayed}
            </span>
          </Badge>
        </div>
      </div>

      {routesError ? (
        <ErrorState
          title={routesError.title}
          message={routesError.message}
          onRetry={routesError.canRetry ? () => void routesQuery.refetch() : undefined}
        />
      ) : null}

      {missingRequestedVins.length > 0 ? (
        <div className="flex items-start gap-2.5 rounded-md border border-warning-border bg-warning-bg px-4 py-3 text-xs text-ink">
          <Info className="h-4 w-4 text-warning shrink-0 mt-0.5" />
          <div>
            <span>{ru.routesMap.notOnRouteNotice} </span>
            <span className="font-mono font-semibold">{missingRequestedVins.join(', ')}</span>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-12 lg:grid-rows-[minmax(0,1fr)] gap-6 items-start lg:items-stretch lg:flex-1 lg:min-h-0">
        <aside className="lg:col-span-4 flex flex-col gap-4 lg:min-h-0">
          <div className="rounded-md border border-ink/20 bg-bg p-4 flex flex-col gap-3 lg:min-h-0">
            <div className="flex items-center justify-between gap-2 border-b border-ink/15 pb-2.5 shrink-0">
              <h2 className="text-sm font-semibold text-ink">
                {ru.routesMap.vehiclesPanelTitle} ({allOnRoute.length})
              </h2>
              {allOnRoute.length > 0 ? (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setManualSelection(allOnRoute.map((v) => v.vin))}
                  >
                    {ru.app.common.selectAll}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setManualSelection([])}>
                    {ru.app.common.clear}
                  </Button>
                </div>
              ) : null}
            </div>

            {allOnRoute.length === 0 ? (
              <p className="text-xs text-muted">{ru.routesMap.allVehiclesEmpty}</p>
            ) : (
              <ul className="flex flex-col gap-2 lg:min-h-0 lg:overflow-y-auto lg:-mr-2 lg:pr-2">
                {allOnRoute.map((v) => {
                  const checked = selectedSet.has(v.vin);
                  const routeInfo = routeById.get(v.routeId);
                  const routeColor = routeInfo?.color ?? ROUTE_COLORS[0];
                  const kind = classifyVehicleKind(v.vehicleType, v.name);

                  return (
                    <li key={v.vin}>
                      <div
                        className={`rounded-md border p-3 transition-colors flex flex-col gap-2 ${
                          checked
                            ? 'border-ink bg-surface'
                            : 'border-ink/15 bg-bg hover:border-ink/40'
                        }`}
                      >
                        <label className="flex items-start gap-2.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleVehicle(v.vin)}
                            className="mt-0.5 h-4 w-4 accent-ink shrink-0 cursor-pointer"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <VehicleTypeGlyph kind={kind} />
                                <span className="text-xs font-semibold text-ink truncate">
                                  {v.name ?? v.vin}
                                </span>
                              </div>
                              <Badge
                                variant={v.status === 'delayed' ? 'warning' : 'success'}
                                className={
                                  v.status === 'delayed'
                                    ? 'border-[#fdba74] bg-[#fff7ed] text-[#c2410c]'
                                    : undefined
                                }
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

                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                              <span className="font-mono text-ink">{v.vin}</span>
                              <span aria-hidden="true">·</span>
                              <span>{v.vehicleType ?? ru.routesMap.vehicleKinds[kind]}</span>
                            </div>

                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-muted">
                              <span className="inline-flex items-center gap-1.5 min-w-0">
                                <span
                                  className="h-2.5 w-2.5 rounded-xs shrink-0 border border-ink/30"
                                  style={{ backgroundColor: routeColor }}
                                  aria-hidden="true"
                                />
                                <span className="font-mono text-ink shrink-0">{v.routeId}</span>
                                {routeInfo ? (
                                  <span className="truncate">{routeInfo.route.name}</span>
                                ) : null}
                                {v.elapsedMinutes !== null ? (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="tabular-nums shrink-0">
                                      {v.elapsedMinutes} {ru.routesMap.minutesShort}
                                    </span>
                                  </>
                                ) : null}
                              </span>
                            </div>
                          </div>
                        </label>

                        <div className="pl-6 flex justify-end">
                          <Link
                            to={`/vehicles?vin=${encodeURIComponent(v.vin)}`}
                            className="text-[11px] font-semibold text-ink underline underline-offset-2 hover:text-muted"
                          >
                            {ru.routesMap.openVehicleCard}
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            {allOnRoute.length > 0 && selectedVins.length === 0 ? (
              <p className="text-xs text-muted shrink-0">{ru.routesMap.noVehiclesSelected}</p>
            ) : null}
          </div>
        </aside>

        <section className="lg:col-span-8 flex flex-col gap-3 lg:min-h-0">
          <RouteMap
            routes={mapRoutes}
            markers={mapMarkers}
            selectedRouteIds={selectedMapRouteIds}
            fitBounds
            fitBoundsKey={selectedVins.join(',')}
            heightClassName="h-[560px] lg:h-auto lg:flex-1 lg:min-h-[20rem]"
            onMarkerClick={(vin) => navigate(`/vehicles?vin=${encodeURIComponent(vin)}`)}
          />
          <div className="rounded-md border border-ink/20 bg-surface px-4 py-3 shrink-0 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1 w-5 rounded bg-ink/30 inline-block" aria-hidden="true" />
              <span>{ru.routesMap.traveledLegend}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-1.5 w-5 rounded bg-[#1d4ed8] inline-block" aria-hidden="true" />
              <span>{ru.routesMap.remainingLegend}</span>
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

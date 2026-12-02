import { ApiError } from '@/api/client';
import { getMockRoutes } from '@/api/mock';
import { getVehicleRoutes, getVehiclesOnRoute } from '@/api/vehicles';
import type { FleetRoute, FleetSource, FleetVehicleOnRoute } from './fleetSource';

// ASSUMPTION: Active vehicles on routes are fetched from `GET /api/vehicles/on-route` (which returns
// an array of `/status` payloads). Route geometries are fetched from `/api/mock/routes`, with a
// graceful fallback to `/api/vehicles/{vin}/routes` if `/api/mock/*` is disabled (`404`).
export class MockFleetSource implements FleetSource {
  async listRoutes(signal?: AbortSignal): Promise<FleetRoute[]> {
    try {
      const rawRoutes = await getMockRoutes(signal);
      return rawRoutes.map((route) => ({
        id: route.id,
        name: route.name,
        plannedMinutes: route.planned_minutes,
        start: {
          name: route.start.name,
          position: { lat: route.start.latitude, lng: route.start.longitude },
        },
        destination: {
          name: route.destination.name,
          position: { lat: route.destination.latitude, lng: route.destination.longitude },
        },
        path: route.points.map((pt) => ({ lat: pt.latitude, lng: pt.longitude })),
      }));
    } catch (err: unknown) {
      if (!(err instanceof ApiError && err.status === 404)) {
        throw err;
      }

      const onRoute = await getVehiclesOnRoute(signal);
      if (onRoute.length === 0) {
        return [];
      }

      const byId = new Map<string, FleetRoute>();
      const firstVin = onRoute[0].vin;
      const resp = await getVehicleRoutes(firstVin, signal);
      for (const route of resp.routes) {
        if (!byId.has(route.id)) {
          byId.set(route.id, {
            id: route.id,
            name: route.name,
            plannedMinutes: route.planned_minutes,
            start: {
              name: route.start.name,
              position: { lat: route.start.latitude, lng: route.start.longitude },
            },
            destination: {
              name: route.destination.name,
              position: { lat: route.destination.latitude, lng: route.destination.longitude },
            },
            path: route.points.map((pt) => ({ lat: pt.latitude, lng: pt.longitude })),
          });
        }
      }
      return Array.from(byId.values());
    }
  }

  async listVehiclesOnRoutes(signal?: AbortSignal): Promise<FleetVehicleOnRoute[]> {
    const items = await getVehiclesOnRoute(signal);
    const active: FleetVehicleOnRoute[] = [];

    for (const item of items) {
      if (!item.route_id || !item.location) {
        continue;
      }
      const status = item.status === 'delayed' ? 'delayed' : 'on_time';
      active.push({
        vin: item.vin,
        name: item.vehicle?.name ?? null,
        vehicleType: item.vehicle?.vehicle_type ?? null,
        routeId: item.route_id,
        status,
        statusLabel: item.status_label,
        position: {
          lat: item.location.latitude,
          lng: item.location.longitude,
        },
        elapsedMinutes: item.elapsed_minutes,
      });
    }

    return active;
  }
}

export const defaultFleetSource: FleetSource = new MockFleetSource();

import { getMockRoutes, getMockState } from '@/api/mock';
import { getVehicleStatus } from '@/api/vehicles';
import type { FleetRoute, FleetSource, FleetVehicleOnRoute } from './fleetSource';

// ASSUMPTION: MockFleetSource reads `/api/mock/routes` and `/api/mock/state` for the route
// catalog and active dispatches, then queries `/api/vehicles/{vin}/status` for live server-computed
// coordinates, elapsed_minutes, and delay status. When ANALITDOC_MOCK_VIEWS=0, `/api/mock/*`
// returns 404 which the UI handles as "data source unavailable".
export class MockFleetSource implements FleetSource {
  async listRoutes(signal?: AbortSignal): Promise<FleetRoute[]> {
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
  }

  async listVehiclesOnRoutes(signal?: AbortSignal): Promise<FleetVehicleOnRoute[]> {
    const state = await getMockState(signal);

    const candidateVins = new Set<string>();
    for (const dispatch of state.dispatches) {
      if (dispatch.vin) {
        candidateVins.add(dispatch.vin);
      }
    }

    if (candidateVins.size === 0) {
      return [];
    }

    const statuses = await Promise.all(
      Array.from(candidateVins).map(async (vin) => {
        try {
          return await getVehicleStatus(vin, signal);
        } catch {
          return null;
        }
      }),
    );

    const active: FleetVehicleOnRoute[] = [];
    for (const item of statuses) {
      if (
        !item ||
        !item.route_id ||
        !item.location ||
        (item.status !== 'on_time' && item.status !== 'delayed')
      ) {
        continue;
      }

      const mockVehicle = state.vehicles[item.vin];
      active.push({
        vin: item.vin,
        name: mockVehicle?.name ?? item.vehicle?.name ?? null,
        routeId: item.route_id,
        status: item.status,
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

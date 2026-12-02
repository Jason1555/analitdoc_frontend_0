# Map Architecture (`src/features/map`)

This module separates domain map data and rendering contracts from the concrete mapping library so that tile sources or the entire map engine can be swapped without touching feature pages.

## 1. Swapping the Tile Source (Zero Code Changes)

Tile URL, attribution, and zoom limits are read in `src/config/map.ts` from Vite environment variables:

- `VITE_MAP_TILE_URL` — tile template URL (defaults to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`)
- `VITE_MAP_ATTRIBUTION` — attribution string/HTML (defaults to OpenStreetMap contributors)

To switch tiles (e.g., a self-hosted tile proxy or MapTiler/Carto raster endpoint), set those variables in `.env` or your runtime environment and rebuild/restart Vite.

## 2. Swapping the Map Provider (e.g., Leaflet → MapLibre)

Only `src/features/map/providers/leaflet/` imports `leaflet` or `react-leaflet`.

All pages and components depend strictly on:

- `src/features/map/types.ts` (`RouteMapProps`, `RouteMapRoute`, `RouteMapMarker`, `LatLng`)
- `src/features/map/RouteMap.tsx` (the public component wrapper)
- `src/features/map/data/fleetSource.ts` (`FleetSource` interface)

To replace Leaflet with MapLibre GL JS (or another engine):

1. Create `src/features/map/providers/maplibre/MapLibreRouteMap.tsx` implementing `RouteMapProps` from `../../types`.
2. Render routes (`routes` filtered by `selectedRouteIds`), start/destination markers, animated vehicle markers (`markers`), tooltips, and selection-scoped `fitBounds` (triggered only when `fitBoundsKey` changes).
3. Update the single import inside `src/features/map/RouteMap.tsx` from `./providers/leaflet/LeafletRouteMap` to `./providers/maplibre/MapLibreRouteMap`.
4. Uninstall `leaflet`, `@types/leaflet`, and `react-leaflet`.

## 3. Swapping the Fleet Data Source

`src/features/map/data/fleetSource.ts` defines the `FleetSource` interface (`listRoutes`, `listVehiclesOnRoutes`). Currently `src/features/map/data/mockFleetSource.ts` reads `/api/mock/*` and `/api/vehicles/{vin}/status`. Replace `defaultFleetSource` with an implementation backed by the production telemetry/fleet API when ready.

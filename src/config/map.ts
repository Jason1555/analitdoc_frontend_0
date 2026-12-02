export interface MapTileConfig {
  tileUrl: string;
  attribution: string;
  maxZoom: number;
}

const DEFAULT_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

export function getMapConfig(): MapTileConfig {
  const tileUrl =
    typeof import.meta.env.VITE_MAP_TILE_URL === 'string' &&
    import.meta.env.VITE_MAP_TILE_URL.trim().length > 0
      ? import.meta.env.VITE_MAP_TILE_URL.trim()
      : DEFAULT_TILE_URL;

  const attribution =
    typeof import.meta.env.VITE_MAP_ATTRIBUTION === 'string' &&
    import.meta.env.VITE_MAP_ATTRIBUTION.trim().length > 0
      ? import.meta.env.VITE_MAP_ATTRIBUTION.trim()
      : DEFAULT_ATTRIBUTION;

  return {
    tileUrl,
    attribution,
    maxZoom: 19,
  };
}

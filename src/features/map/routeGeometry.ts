import type { LatLng } from './data/fleetSource';

export interface SplitRoutePathResult {
  traveled: LatLng[];
  remaining: LatLng[];
  projected: LatLng;
}

function samePoint(a: LatLng, b: LatLng): boolean {
  return Math.abs(a.lat - b.lat) < 1e-7 && Math.abs(a.lng - b.lng) < 1e-7;
}

export function splitRoutePathAtPoint(path: LatLng[], point: LatLng): SplitRoutePathResult {
  if (path.length === 0) {
    return { traveled: [], remaining: [], projected: point };
  }
  if (path.length === 1) {
    return { traveled: [path[0]], remaining: [path[0]], projected: path[0] };
  }

  let bestSegIdx = 0;
  let bestT = 0;
  let bestDistSq = Number.POSITIVE_INFINITY;
  let bestProj: LatLng = path[0];

  const cosLat = Math.cos((point.lat * Math.PI) / 180) || 1;

  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i];
    const b = path[i + 1];

    const dx = (b.lng - a.lng) * cosLat;
    const dy = b.lat - a.lat;
    const lenSq = dx * dx + dy * dy;

    let t = 0;
    if (lenSq > 0) {
      const px = (point.lng - a.lng) * cosLat;
      const py = point.lat - a.lat;
      t = Math.max(0, Math.min(1, (px * dx + py * dy) / lenSq));
    }

    const proj: LatLng = {
      lat: a.lat + (b.lat - a.lat) * t,
      lng: a.lng + (b.lng - a.lng) * t,
    };

    const errX = (point.lng - proj.lng) * cosLat;
    const errY = point.lat - proj.lat;
    const distSq = errX * errX + errY * errY;

    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      bestSegIdx = i;
      bestT = t;
      bestProj = proj;
    }
  }

  const traveled = path.slice(0, bestSegIdx + 1);
  if (!samePoint(traveled[traveled.length - 1], bestProj) && bestT > 0) {
    traveled.push(bestProj);
  }

  const remaining = [bestProj];
  for (let i = bestSegIdx + 1; i < path.length; i++) {
    if (!samePoint(remaining[remaining.length - 1], path[i])) {
      remaining.push(path[i]);
    }
  }

  return {
    traveled,
    remaining,
    projected: bestProj,
  };
}

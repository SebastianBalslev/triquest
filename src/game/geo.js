// Geografi: gitterceller til Udforskeren og privatzone. Ren JS.
import { GRID } from '../config/streams.js';

const M_PER_DEG_LAT = 111320;

export function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** Cellehøjde i grader breddegrad. */
export const cellLat = (meters = GRID.cellMeters) => meters / M_PER_DEG_LAT;

/** Cellebredde i grader længdegrad for en given række (smallere mod polerne). */
function cellLon(row, meters = GRID.cellMeters) {
  const midLat = (row + 0.5) * cellLat(meters);
  return cellLat(meters) / Math.max(0.01, Math.cos((midLat * Math.PI) / 180));
}

/** Celle-id ("række:kolonne") for et punkt. */
export function cellId(lat, lon, meters = GRID.cellMeters) {
  const row = Math.floor(lat / cellLat(meters));
  const col = Math.floor(lon / cellLon(row, meters));
  return `${row}:${col}`;
}

/** Cellens hjørner { south, west, north, east } i grader. */
export function cellBounds(id, meters = GRID.cellMeters) {
  const [row, col] = id.split(':').map(Number);
  const dLat = cellLat(meters);
  const dLon = cellLon(row, meters);
  return { south: row * dLat, north: (row + 1) * dLat, west: col * dLon, east: (col + 1) * dLon };
}

export function cellCenter(id, meters = GRID.cellMeters) {
  const b = cellBounds(id, meters);
  return { lat: (b.south + b.north) / 2, lon: (b.west + b.east) / 2 };
}

/** Område-id (ca. 10 × 10 km) for en celle – bruges til badget "Ny by". */
export function regionOf(id) {
  const [row, col] = id.split(':').map(Number);
  return `${Math.floor(row / GRID.regionCells)}:${Math.floor(col / GRID.regionCells)}`;
}

/** Alle celler, en GPS-rute har været i. Indskyder punkter, så hurtige ture ikke springer celler over. */
export function cellsFromTrack(lats, lons, meters = GRID.cellMeters) {
  const cells = new Set();
  let prev = null;
  for (let i = 0; i < lats.length; i++) {
    const lat = lats[i];
    const lon = lons[i];
    if (lat == null || lon == null || Number.isNaN(lat) || Number.isNaN(lon)) { prev = null; continue; }
    if (prev) {
      const d = haversine(prev.lat, prev.lon, lat, lon);
      if (d > 2000) { prev = null; } // GPS-spring: forbind ikke
      else {
        const steps = Math.floor(d / (meters / 2));
        for (let k = 1; k < steps; k++) {
          const f = k / steps;
          cells.add(cellId(prev.lat + (lat - prev.lat) * f, prev.lon + (lon - prev.lon) * f, meters));
        }
      }
    }
    cells.add(cellId(lat, lon, meters));
    prev = { lat, lon };
  }
  return [...cells];
}

/** Ligger cellen (dens midtpunkt) i privatzonen? zone = { lat, lon, radius (m) } */
export function inPrivacyZone(id, zone, meters = GRID.cellMeters) {
  if (!zone || zone.lat == null || zone.lon == null || !zone.radius) return false;
  const c = cellCenter(id, meters);
  // Medregn halv celle-diagonal, så ingen del af en celle i zonen vises.
  return haversine(c.lat, c.lon, zone.lat, zone.lon) <= zone.radius + meters * 0.71;
}

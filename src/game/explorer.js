// Udforskeren: hvilke felter er besøgt, hvornår, og hvor mange nye pr. tur. Ren JS.
import { EXPLORER } from '../config/explorer.js';
import { regionOf, inPrivacyZone } from './geo.js';

/**
 * Gennemgå aktiviteterne kronologisk.
 * Returnerer { cells: Map id → { at, activityId }, newByActivity: Map id → antal nye felter,
 *   regions: Map regionId → { at, activityId }, newRegionActivities: [{ activityId, at, region }], order: [tidspunkter for hvert nyt felt] }
 */
export function exploreCells(activities) {
  const cells = new Map();
  const regions = new Map();
  const newByActivity = new Map();
  const newRegionActivities = [];
  const order = [];
  for (const a of [...activities].sort((x, y) => x.start - y.start)) {
    const list = a.summary?.cells;
    if (!list?.length) continue;
    let n = 0;
    for (const id of list) {
      if (cells.has(id)) continue;
      cells.set(id, { at: a.start, activityId: a.id });
      order.push(a.start);
      n++;
      const r = regionOf(id);
      if (!regions.has(r)) {
        regions.set(r, { at: a.start, activityId: a.id });
        if (regions.size > 1) newRegionActivities.push({ activityId: a.id, at: a.start, region: r });
      }
    }
    if (n) newByActivity.set(a.id, n);
  }
  return { cells, regions, newByActivity, newRegionActivities, order };
}

/** XP for nye felter på én tur (med loft). */
export const explorePoints = (newCells) => Math.min(EXPLORER.maxPointsPerActivity, newCells * EXPLORER.pointsPerCell);

/** Felter, der må vises på kortet (privatzonen skjules). */
export function visibleCells(cellIds, privacyZone) {
  return cellIds.filter((id) => !inPrivacyZone(id, privacyZone));
}

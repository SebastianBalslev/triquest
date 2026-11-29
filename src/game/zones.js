import { ZONES, DEFAULT_MAX_HR } from '../config/game.js';

/** Maks-puls: indtastet værdi, ellers højeste puls i data, ellers 190. */
export function effectiveMaxHr(settings = {}, activities = []) {
  if (settings.maxHr && settings.maxHr > 100) return settings.maxHr;
  const fromData = activities.reduce((m, a) => Math.max(m, a.maxHr ?? 0), 0);
  return fromData > 120 ? fromData : DEFAULT_MAX_HR;
}

/** Pulszone 1–5 for en gennemsnitspuls, eller null uden puls. */
export function zoneOf(avgHr, maxHr) {
  if (!avgHr || !maxHr) return null;
  const pct = avgHr / maxHr;
  let z = 1;
  for (const def of ZONES) if (pct >= def.min) z = def.zone;
  return z;
}

export function zoneFactor(zone) {
  return ZONES.find((z) => z.zone === zone)?.factor ?? 1;
}

/** Pulsgrænser (slag/min) for hver zone. */
export function zoneBounds(maxHr) {
  return ZONES.map((z, i) => ({
    ...z,
    from: Math.round(z.min * maxHr),
    to: i < ZONES.length - 1 ? Math.round(ZONES[i + 1].min * maxHr) - 1 : maxHr,
  }));
}

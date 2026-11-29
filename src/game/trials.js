// Prøvelser: testuger, forslag, resultater (CSS, FTP, tærskelpuls), fremgang og zoner. Ren JS.
import { TRIALS, TESTS, LTHR_ZONES, POWER_ZONES, SWIM_ZONES } from '../config/trials.js';
import { ZONES } from '../config/game.js';
import { startOfWeek, WEEK, DAY } from '../util/date.js';
import { seasonFor } from './seasons.js';

export const testById = (id) => TESTS.find((t) => t.id === id);

/** CSS (m/s) ud fra 400 m- og 200 m-tid: (400 − 200) / (T400 − T200). */
export function criticalSwimSpeed(t400, t200) {
  if (!t400 || !t200 || t400 <= t200) return null;
  return 200 / (t400 - t200);
}

/** FTP = 95 % af gennemsnitswatt på 20 min. */
export const ftpFrom20 = (watt) => (watt ? Math.round(watt * 0.95) : null);

/** Første uge i spillet (journey-start): oprettelsesdato eller første aktivitet. */
export function trialAnchor(settings, firstActivityStart) {
  const c = [settings.createdAt, firstActivityStart].filter(Boolean);
  return c.length ? startOfWeek(Math.min(...c)) : null;
}

/** Er ugen (mandag ws) en prøvelsesuge? Hver N. uge fra start – men ikke i Nedtrapning eller løbsugen. */
export function isTrialWeek(ws, anchor, raceDate, interval = TRIALS.intervalWeeks) {
  if (anchor == null || ws < anchor) return false;
  const idx = Math.round((startOfWeek(ws) - anchor) / WEEK);
  if ((idx + 1) % interval !== 0) return false;
  if (raceDate) {
    if (startOfWeek(raceDate) === startOfWeek(ws)) return false;
    if (seasonFor(ws + 3 * DAY, raceDate).id === 'taper') return false;
  }
  return true;
}

/** Næste prøvelsesuge fra og med ugen med `now`. */
export function nextTrialWeek(anchor, raceDate, now, interval = TRIALS.intervalWeeks) {
  if (anchor == null) return null;
  for (let ws = startOfWeek(now), i = 0; i < 60; i++, ws = startOfWeek(ws + WEEK + 3 * DAY)) {
    if (isTrialWeek(ws, anchor, raceDate, interval)) return ws;
  }
  return null;
}

/**
 * Resultatet af en test på en aktivitet – eller null, hvis aktiviteten ikke kan bruges til testen.
 * { value, label, derived: { lthr?, css?, cssPace?, ftp?, speed? }, metric }
 */
export function testResult(test, a) {
  if (a.sport !== test.sport) return null;
  const best = a.summary?.best;
  if (!best) return null;
  if (test.id === 'run5k') {
    const t = best.dist?.[5000];
    if (!t) return null;
    const lthr = best.win?.[1200]?.hr ?? null;
    return { value: t, metric: 'time', derived: { lthr: lthr ? Math.round(lthr) : null } };
  }
  if (test.id === 'run30') {
    const w = best.win?.[1800];
    if (!w?.spd) return null;
    return { value: Math.round(w.spd * 1800), metric: 'meters', derived: { lthr: best.win?.[1200]?.hr ? Math.round(best.win[1200].hr) : null } };
  }
  if (test.id === 'css') {
    const css = criticalSwimSpeed(best.dist?.[400], best.dist?.[200]);
    if (!css) return null;
    return { value: Math.round(css * 1000) / 1000, metric: 'css', derived: { css, cssPace: Math.round(100 / css), t400: best.dist[400], t200: best.dist[200] } };
  }
  if (test.id === 'ftp') {
    const w = best.win?.[1200];
    if (!w) return null;
    const lthr = w.hr ? Math.round(w.hr * 0.95) : null;
    if (w.pwr) return { value: ftpFrom20(w.pwr), metric: 'ftp', derived: { ftp: ftpFrom20(w.pwr), lthr, watt20: w.pwr } };
    return { value: Math.round(w.spd * 3.6 * 10) / 10, metric: 'kmh', derived: { speed: w.spd, lthr } };
  }
  return null;
}

/** Ligner aktiviteten en test? (Bruges til forslag i prøvelsesugen.) */
export function looksLikeTest(test, a, maxHr) {
  const r = testResult(test, a);
  if (!r) return false;
  const best = a.summary.best;
  if (test.id === 'run5k') return (best.win?.[1200]?.hr ?? 0) >= 0.86 * maxHr;
  if (test.id === 'run30') return (best.win?.[1800]?.hr ?? 0) >= 0.85 * maxHr && !best.dist?.[5000];
  if (test.id === 'css') return best.dist[200] / 200 < best.dist[400] / 400; // 200 m hurtigere pr. meter end 400 m
  if (test.id === 'ftp') return (best.win?.[1200]?.hr ?? 0) >= 0.82 * maxHr;
  return false;
}

/** Forslag: aktiviteter i prøvelsesugen, der ligner en test og ikke allerede er markeret. */
export function trialSuggestions(activities, { weekStart, marks, maxHr }) {
  if (weekStart == null) return [];
  const marked = new Set(marks.map((m) => m.activityId));
  const out = [];
  for (const a of activities) {
    if (a.start < weekStart || a.start >= weekStart + WEEK || marked.has(a.id)) continue;
    for (const t of TESTS) if (looksLikeTest(t, a, maxHr)) out.push({ activityId: a.id, testId: t.id, start: a.start, result: testResult(t, a) });
  }
  return out;
}

/** Fremgang i procent mellem to resultater (positiv = bedre). */
export function improvement(test, value, prev) {
  if (prev == null || !value) return null;
  return test.better === 'lower' ? (prev - value) / prev : (value - prev) / prev;
}

/**
 * Alle markerede prøvelser som resultater (kronologisk) med fremgang i forhold til forrige af samme test.
 * marks = [{ activityId, testId, at }]
 */
export function trialResults(activities, marks, { anchor = null, raceDate = null } = {}) {
  const byId = new Map(activities.map((a) => [a.id, a]));
  const last = {};
  const out = [];
  for (const m of [...marks].sort((x, y) => (byId.get(x.activityId)?.start ?? 0) - (byId.get(y.activityId)?.start ?? 0))) {
    const a = byId.get(m.activityId);
    const test = testById(m.testId);
    if (!a || !test) continue;
    const r = testResult(test, a);
    if (!r) continue;
    const prev = last[test.id] ?? null;
    const gain = improvement(test, r.value, prev?.value);
    const lv = TRIALS.attributeLevels;
    const levels = Math.min(lv.maxPerTrial, lv.base + Math.max(0, Math.round((gain ?? 0) * 100 * lv.perPctGain)));
    const res = {
      ...r, test, testId: test.id, activityId: a.id, start: a.start, name: test.name,
      previous: prev, gain, levels, inTrialWeek: isTrialWeek(startOfWeek(a.start), anchor, raceDate),
    };
    out.push(res);
    last[test.id] = res;
  }
  return out;
}

/** Ekstra niveauer i egenskaberne fra prøvelser: attrId → niveauer. */
export function trialAttributeBonus(results) {
  const b = {};
  for (const r of results) b[r.test.attribute] = (b[r.test.attribute] ?? 0) + r.levels;
  return b;
}

/** Tærskelpuls pr. sportsgren gældende på tidspunktet t (kun prøvelser før t). */
export function lthrAt(results, sport, t) {
  let v = null;
  for (const r of results) {
    if (r.start >= t) break;
    if (r.test.sport === sport && r.derived.lthr) v = r.derived.lthr;
  }
  return v;
}

/** Pulszone (1–5) ud fra tærskelpuls. */
export function zoneOfLthr(avgHr, lthr) {
  if (!avgHr || !lthr) return null;
  const pct = avgHr / lthr;
  let z = 1;
  LTHR_ZONES.forEach((min, i) => { if (pct >= min) z = i + 1; });
  return z;
}

/** Pulszoner i slag/min før/efter: ud fra maks-puls eller tærskelpuls. */
export function hrZoneTable({ maxHr, lthr }) {
  if (lthr) return LTHR_ZONES.map((min, i) => ({ zone: i + 1, name: ZONES[i].name, from: Math.round(min * lthr), to: i < 4 ? Math.round(LTHR_ZONES[i + 1] * lthr) - 1 : null }));
  return ZONES.map((z, i) => ({ zone: z.zone, name: z.name, from: Math.round(z.min * maxHr), to: i < 4 ? Math.round(ZONES[i + 1].min * maxHr) - 1 : maxHr }));
}

export const powerZoneTable = (ftp) => POWER_ZONES.map((z) => ({ ...z, fromW: Math.round(z.from * ftp), toW: z.zone === 5 ? null : Math.round(z.to * ftp) }));
export const swimZoneTable = (cssPace) => SWIM_ZONES.map((z) => ({ ...z, fromPace: cssPace + z.to, toPace: cssPace + z.from }));

// Kalender-heatmap, udeblevne ugedage og træningsstriber. Ren JS.
import { CALENDAR } from '../config/calendar.js';
import { dayKey, startOfWeek, addDays, startOfDay, DAY } from '../util/date.js';

export const WEEKDAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

/** Værdi pr. dag: belastning (TRIMP) eller timer. */
export function dayValues(activities, metric = 'trimp') {
  const m = new Map();
  for (const a of activities) {
    const k = dayKey(a.start);
    const d = m.get(k) ?? { value: 0, count: 0, ids: [] };
    d.value += metric === 'hours' ? (a.duration || 0) / 3600 : a.trimp ?? 0;
    d.count++;
    d.ids.push(a.id);
    m.set(k, d);
  }
  return m;
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.round(p * (sorted.length - 1))));
  return sorted[i];
}

/** Farvetrin 0–4 for en værdi. */
export function levelFor(value, thresholds) {
  if (!value) return 0;
  let lvl = 1;
  for (const t of thresholds) if (value > t) lvl++;
  return Math.min(CALENDAR.levels, lvl);
}

/** Gitteret: én kolonne pr. uge (mandag–søndag), de sidste `weeks` uger frem til i dag. */
export function calendarGrid(activities, now, { metric = 'trimp', weeks = CALENDAR.weeks } = {}) {
  const values = dayValues(activities, metric);
  const first = startOfWeek(now) - (weeks - 1) * 7 * DAY;
  const today = startOfDay(now);
  const inRange = [...values.entries()].filter(([k]) => k >= dayKey(first) && k <= dayKey(today)).map(([, v]) => v.value).filter((v) => v > 0).sort((a, b) => a - b);
  const thresholds = CALENDAR.percentiles.map((p) => percentile(inRange, p));
  const cols = [];
  for (let w = 0; w < weeks; w++) {
    const ws = startOfWeek(first + w * 7 * DAY + 3 * DAY);
    const days = [];
    for (let d = 0; d < 7; d++) {
      const t = addDays(ws, d);
      const k = dayKey(t);
      const v = values.get(k);
      days.push({ key: k, t, value: v?.value ?? 0, count: v?.count ?? 0, ids: v?.ids ?? [], level: levelFor(v?.value ?? 0, thresholds), future: t > today });
    }
    cols.push({ weekStart: ws, days });
  }
  return { weeks: cols, thresholds, metric, max: inRange.at(-1) ?? 0 };
}

/**
 * Hvilke ugedage falder oftest ud? Tæller dage uden træning pr. ugedag fra første aktivitet
 * (højst de sidste `weeks` uger) til og med i går.
 */
export function missedWeekdays(activities, now, weeks = CALENDAR.weeks) {
  if (!activities.length) return [];
  const trained = new Set(activities.map((a) => dayKey(a.start)));
  const from = Math.max(startOfDay(Math.min(...activities.map((a) => a.start))), startOfDay(now) - weeks * 7 * DAY);
  const to = addDays(startOfDay(now), -1);
  const stats = WEEKDAYS.map((name, i) => ({ weekday: i, name, missed: 0, total: 0 }));
  for (let t = from; t <= to; t = addDays(t, 1)) {
    const wd = (new Date(t).getDay() + 6) % 7;
    stats[wd].total++;
    if (!trained.has(dayKey(t))) stats[wd].missed++;
  }
  return stats.map((s) => ({ ...s, pct: s.total ? s.missed / s.total : 0 }));
}

/** Længste stribe af dage i træk med træning, og den nuværende stribe. */
export function trainingStreaks(activities, now) {
  const days = [...new Set(activities.map((a) => dayKey(a.start)))].sort();
  let longest = { length: 0, from: null, to: null };
  let run = 0;
  let runStart = null;
  let prev = null;
  for (const k of days) {
    const t = startOfDay(new Date(`${k}T12:00:00`).getTime());
    run = prev != null && Math.round((t - prev) / DAY) === 1 ? run + 1 : 1;
    if (run === 1) runStart = t;
    if (run > longest.length) longest = { length: run, from: runStart, to: t };
    prev = t;
  }
  // Nuværende stribe: tæller i dag eller i går som seneste dag (i dag er ikke slut endnu).
  let current = 0;
  const set = new Set(days);
  let t = startOfDay(now);
  if (!set.has(dayKey(t))) t = addDays(t, -1);
  while (set.has(dayKey(t))) { current++; t = addDays(t, -1); }
  return { longest, current };
}

// Energi og overtræning. Hviledage fylder baren, mange hårde dage i træk tømmer den.
// Energien ved dagens start bestemmer, hvor mange point dagens aktiviteter giver.
import { ENERGY } from '../config/game.js';
import { dayKey, addDays, startOfDay } from '../util/date.js';
import { seasonFor } from './seasons.js';

/** Klassificér én dag ud fra dens (berigede) aktiviteter. */
export function classifyDay(dayActivities) {
  if (!dayActivities.length) return 'rest';
  const raw = dayActivities.reduce((s, a) => s + (a.raw || 0), 0);
  const hardZone = dayActivities.some((a) => (a.zone ?? 0) >= ENERGY.hardZone && a.duration >= 20 * 60);
  if (hardZone || raw >= ENERGY.hardDayRaw) return 'hard';
  if (raw < ENERGY.easyDayRaw) return 'easy';
  return 'moderate';
}

export function energyLevel(e) {
  return ENERGY.levels.find((l) => e >= l.min);
}

/**
 * Simulér energien dag for dag fra første aktivitet til `until`.
 * Returnerer liste af { key, t, type, start, end, hardStreak, factor }.
 */
export function energyTimeline(activities, { until = Date.now(), raceDate = null, boosts = null, restBonus = null } = {}) {
  if (!activities.length) return [];
  const byDay = new Map();
  for (const a of activities) {
    const k = dayKey(a.start);
    if (!byDay.has(k)) byDay.set(k, []);
    byDay.get(k).push(a);
  }
  const first = startOfDay(Math.min(...activities.map((a) => a.start)));
  const last = startOfDay(Math.max(until, ...activities.map((a) => a.start)));
  const days = [];
  let e = ENERGY.start;
  let hardStreak = 0;
  for (let t = first; t <= last; t = addDays(t, 1)) {
    const key = dayKey(t);
    const type = classifyDay(byDay.get(key) ?? []);
    const start = e;
    hardStreak = type === 'hard' ? hardStreak + 1 : 0;
    let delta;
    if (type === 'rest') delta = (seasonFor(t, raceDate).id === 'taper' ? ENERGY.restTaper : ENERGY.rest) + (restBonus?.(t) ?? 0);
    else if (type === 'easy') delta = ENERGY.easy;
    else if (type === 'moderate') delta = ENERGY.moderate;
    else delta = hardStreak >= ENERGY.hardStreakLength ? ENERGY.hardStreak : ENERGY.hard;
    e = Math.max(0, Math.min(ENERGY.max, e + delta + (boosts?.get(key) ?? 0)));
    const lvl = energyLevel(start);
    days.push({ key, t, type, start, end: e, delta, hardStreak, factor: lvl.factor, label: lvl.label });
  }
  return days;
}

// Energi og overtræning. Hviledage fylder baren, mange hårde dage i træk tømmer den.
// Energien ved dagens start bestemmer, hvor mange point dagens aktiviteter giver.
import { ENERGY } from '../config/game.js';
import { dayKey, addDays, startOfDay } from '../util/date.js';
import { seasonFor } from './seasons.js';

/**
 * Grænsen for en hård dag ud fra spillerens eget gennemsnit: hardDayFactor × gennemsnitlige råpoint pr. træningsdag,
 * men aldrig under gulvet ENERGY.hardDayRaw. Så straffes atleter med stor volumen ikke for deres normale træning.
 */
export function hardDayThreshold(avgDayRaw) {
  return Math.max(ENERGY.hardDayRaw, (avgDayRaw ?? 0) * ENERGY.hardDayFactor);
}

/** Grænsen for en let dag: easyDayFactor × eget gennemsnit, men mindst gulvet ENERGY.easyDayRaw. */
export function easyDayThreshold(avgDayRaw) {
  return Math.max(ENERGY.easyDayRaw, (avgDayRaw ?? 0) * ENERGY.easyDayFactor);
}

/** Klassificér én dag ud fra dens (berigede) aktiviteter. hardRaw/easyRaw = grænserne (personlige). */
export function classifyDay(dayActivities, hardRaw = ENERGY.hardDayRaw, easyRaw = ENERGY.easyDayRaw) {
  if (!dayActivities.length) return 'rest';
  const raw = dayActivities.reduce((s, a) => s + (a.raw || 0), 0);
  const hardZone = dayActivities.some((a) => (a.zone ?? 0) >= ENERGY.hardZone && a.duration >= 20 * 60);
  if (hardZone || raw >= hardRaw) return 'hard';
  if (raw < easyRaw) return 'easy';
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
  // Glidende gennemsnit af råpoint pr. træningsdag i de foregående hardDayWindow dage.
  const window = [];
  let winSum = 0;
  for (let t = first; t <= last; t = addDays(t, 1)) {
    const key = dayKey(t);
    while (window.length && window[0].t < t - ENERGY.hardDayWindow * 86400000 + 1) winSum -= window.shift().raw;
    const avg = window.length ? winSum / window.length : null;
    const hardRaw = hardDayThreshold(avg);
    const dayActs = byDay.get(key) ?? [];
    const type = classifyDay(dayActs, hardRaw, easyDayThreshold(avg));
    const dayRaw = dayActs.reduce((s, a) => s + (a.raw || 0), 0);
    if (dayRaw > 0) { window.push({ t, raw: dayRaw }); winSum += dayRaw; }
    const start = e;
    hardStreak = type === 'hard' ? hardStreak + 1 : 0;
    let delta;
    if (type === 'rest') delta = (seasonFor(t, raceDate).id === 'taper' ? ENERGY.restTaper : ENERGY.rest) + (restBonus?.(t) ?? 0);
    else if (type === 'easy') delta = ENERGY.easy;
    else if (type === 'moderate') delta = ENERGY.moderate;
    else delta = hardStreak >= ENERGY.hardStreakLength ? ENERGY.hardStreak : ENERGY.hard;
    e = Math.max(0, Math.min(ENERGY.max, e + delta + (boosts?.get(key) ?? 0)));
    const lvl = energyLevel(start);
    days.push({ key, t, type, start, end: e, delta, hardStreak, factor: lvl.factor, label: lvl.label, hardRaw: Math.round(hardRaw) });
  }
  return days;
}

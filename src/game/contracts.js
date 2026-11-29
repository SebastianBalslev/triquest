// Ugens kontrakter: deterministisk trækning, tilpasning, fremgang og belønning. Ren JS.
import { CONTRACTS, CONTRACT_WEIGHTS, CONTRACT_TIERS } from '../config/contracts.js';
import { WEEK, dayKey, addDays, startOfDay } from '../util/date.js';

function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

export function contractWeight(c, ctx) {
  const w = CONTRACT_WEIGHTS;
  let weight = w.base;
  if (c.seasons?.includes(ctx.season)) weight += w.season;
  if (c.weakest && c.weakest === ctx.weakest) weight += w.weakest;
  if (c.classes?.includes(ctx.classId)) weight += w.classMatch;
  return weight;
}

/**
 * Træk ugens 3 kontrakter (samme resultat for samme uge og samme forudsætninger).
 * ctx = { weekKey, season, classId, weakest, acwrStatus }
 * Ved rød skaderisiko tilbydes kun hvilekontrakter. Ellers én af hver sværhedsgrad, hvis muligt.
 */
export function drawContracts(ctx, list = CONTRACTS, n = 3) {
  const rest = ctx.acwrStatus === 'red';
  const pool = list.filter((c) => (rest ? c.load === false : c.load !== false)
    && (!c.strictSeason || c.seasons?.includes(ctx.season))
    && !c.notSeasons?.includes(ctx.season));
  // Vægtet, deterministisk rækkefølge: nøgle = u^(1/vægt), hvor u er en hash af uge + kontrakt.
  const ranked = pool
    .map((c) => ({ c, key: hash(`${ctx.weekKey}|${c.id}`) ** (1 / contractWeight(c, ctx)) }))
    .sort((a, b) => b.key - a.key)
    .map((x) => x.c);
  if (rest) return ranked.slice(0, n);
  const picked = [];
  for (const tier of CONTRACT_TIERS) {
    const c = ranked.find((x) => x.tier === tier && !picked.includes(x));
    if (c) picked.push(c);
  }
  for (const c of ranked) if (picked.length < n && !picked.includes(c)) picked.push(c);
  return picked.slice(0, n).sort((a, b) => CONTRACT_TIERS.indexOf(a.tier) - CONTRACT_TIERS.indexOf(b.tier));
}

function matches(a, f = {}) {
  if (f.sports && !f.sports.includes(a.sport)) return false;
  if (f.subSports && !f.subSports.includes(a.subSport)) return false;
  if (f.zones && !f.zones.includes(a.zone)) return false;
  if (f.minMinutes && a.duration < f.minMinutes * 60) return false;
  if (f.maxMinutes && a.duration > f.maxMinutes * 60) return false;
  if (f.before != null && new Date(a.start).getHours() >= f.before) return false;
  return true;
}

/**
 * Fremgang for en kontrakt fra valget (`from`) til ugens slutning. Ture før valget tæller ikke,
 * så man ikke kan vente til søndag og vælge en kontrakt, der allerede er klaret.
 * Returnerer { value, target, pct, completed, completedAt, unit }.
 */
export function contractProgress(c, { activities, bricks = [], weekStart, now, from = weekStart }) {
  const weekEnd = weekStart + WEEK;
  const start = Math.max(weekStart, from);
  const allWeek = activities.filter((a) => a.start >= weekStart && a.start < weekEnd);
  const acts = allWeek.filter((a) => a.start >= start).sort((a, b) => a.start - b.start);
  const g = c.goal;
  let value = 0; let completedAt = null;
  if (g.metric === 'count' || g.metric === 'minutes' || g.metric === 'longest') {
    for (const a of acts) {
      if (!matches(a, g.filter)) continue;
      const min = a.duration / 60;
      value = g.metric === 'count' ? value + 1 : g.metric === 'minutes' ? value + min : Math.max(value, min);
      if (value >= g.n && !completedAt) completedAt = a.start + a.duration * 1000;
    }
    return { value: Math.round(value), target: g.n, pct: Math.min(1, value / g.n), completed: value >= g.n, completedAt, unit: g.metric === 'count' ? 'ture' : 'min' };
  }
  if (g.metric === 'brickMinutes') {
    for (const b of bricks) {
      if (b.bike.start < start || b.run.start >= weekEnd) continue;
      const min = (b.bike.duration + b.run.duration) / 60;
      value = Math.max(value, min);
      if (value >= g.n && !completedAt) completedAt = b.run.start + b.run.duration * 1000;
    }
    return { value: Math.round(value), target: g.n, pct: Math.min(1, value / g.n), completed: value >= g.n, completedAt, unit: 'min' };
  }
  if (g.metric === 'rest') {
    // Hviledage tælles fra valgdagen; valgdagen er kun en hviledag, hvis der slet ikke er trænet den dag.
    const trained = new Set(allWeek.map((a) => dayKey(a.start)));
    const lastDay = Math.min(weekEnd - 1, now);
    let restDays = 0;
    for (let t = startOfDay(start); t <= lastDay; t = addDays(t, 1)) if (!trained.has(dayKey(t))) restDays++;
    const hours = acts.reduce((s, a) => s + a.duration, 0) / 3600;
    const hard = acts.some((a) => (a.zone ?? 0) >= 4);
    const broken = hours > g.maxHours || (g.noHard && hard);
    const weekOver = now >= weekEnd;
    const completed = weekOver && !broken && restDays >= g.restDays;
    return {
      value: restDays, target: g.restDays, pct: broken ? 0 : Math.min(1, restDays / g.restDays), completed, broken,
      completedAt: completed ? weekEnd - 1 : null, unit: 'hviledage', hours: Math.round(hours * 10) / 10,
    };
  }
  return { value: 0, target: 1, pct: 0, completed: false, completedAt: null };
}

export const contractById = (id) => CONTRACTS.find((c) => c.id === id);

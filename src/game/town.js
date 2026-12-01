// Træningsbyen over flere sæsoner: byens tal lægges sammen på tværs af sæsoner. Ren JS.
// Kernebygninger har trin 0–10 med valg af retning ved trin 5 og uendelig pynt efter trin 10.
// Præstationsbygninger låses op af præstationer og ligger i kvarterer, der låses op af niveauet.
import { TOWN } from '../config/town.js';
import { dayKey, startOfWeek } from '../util/date.js';

const DAY = 86400000;
const WEEK = 7 * DAY;
/** Tal, der allerede er samlet for hele spillet (lægges ikke oven i de overførte). */
const ABSOLUTE = new Set(['badges', 'upgrades']);

/** Lette restitutionsdage: dage, hvor alle ture er i zone 1 og tilsammen under maxMin minutter. */
export function lightRestDays(activities, cfg = TOWN.lightRest) {
  const byDay = new Map();
  for (const a of activities) { const k = dayKey(a.start); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(a); }
  let n = 0;
  for (const list of byDay.values()) {
    const min = list.reduce((s, a) => s + (a.duration ?? 0), 0) / 60;
    if (min < cfg.maxMin && list.every((a) => a.zone === cfg.zone)) n++;
  }
  return n;
}

/** Uger med stabil træning: mindst minActivities ture eller minHours timer. */
export function stableWeeks(activities, cfg = TOWN.residents) {
  const weeks = new Map();
  for (const a of activities) {
    const ws = startOfWeek(a.start);
    const w = weeks.get(ws) ?? { n: 0, sec: 0 };
    w.n++; w.sec += a.duration ?? 0;
    weeks.set(ws, w);
  }
  return [...weeks.entries()].filter(([, w]) => w.n >= cfg.minActivities || w.sec / 3600 >= cfg.minHours).map(([ws]) => ws).sort((a, b) => a - b);
}

/** Uger i december–februar med mindst minActivities aktiviteter (aktiviteter efter startdatoen). */
export function winterWeeks(activities, cfg = TOWN.winterDecor) {
  const weeks = new Map();
  for (const a of activities) {
    const ws = startOfWeek(a.start);
    weeks.set(ws, (weeks.get(ws) ?? 0) + 1);
  }
  return [...weeks.entries()].filter(([ws, n]) => n >= cfg.minActivities && cfg.months.includes(new Date(ws + 3 * 86400000).getMonth())).map(([ws]) => ws).sort((a, b) => a - b);
}

/** Vinterpynten: overførte vinteruger + denne sæsons. Vises kun om vinteren. */
export function winterDecor(activities, carriedWeeks = 0, season = 'winter', cfg = TOWN.winterDecor) {
  const seasonWeeks = winterWeeks(activities, cfg).length;
  const weeks = carriedWeeks + seasonWeeks;
  const count = Math.min(cfg.pieces.length, weeks);
  return { weeks, seasonWeeks, count, pieces: cfg.pieces.slice(0, count), next: cfg.pieces[count] ?? null, visible: season === 'winter' };
}

/** Byens tal for denne sæson (træning efter startdatoen). */
export function townStats(activities, { restDays = [], bricks = 0, cells = 0, badges = 0, upgrades = 0 } = {}, cfg = TOWN) {
  const km = (sport) => activities.filter((a) => a.sport === sport).reduce((s, a) => s + (a.distance ?? 0), 0) / 1000;
  return {
    swimKm: km('swim'), bikeKm: km('bike'), runKm: km('run'),
    restDays: restDays.length + lightRestDays(activities, cfg.lightRest) * cfg.lightRest.weight,
    openSwims: activities.filter((a) => a.sport === 'swim' && a.subSport === 'openwater').length,
    ascentKm: activities.filter((a) => a.sport !== 'swim').reduce((s, a) => s + (a.ascent ?? 0), 0) / 1000,
    bricks, cells, badges, upgrades,
  };
}

/** Læg denne sæsons tal oven i de overførte (undtagen tal, der allerede gælder hele spillet). */
export function addStats(carried = {}, season = {}) {
  const out = { ...season };
  for (const [k, v] of Object.entries(carried)) if (!ABSOLUTE.has(k)) out[k] = (out[k] ?? 0) + v;
  return out;
}

/** Kravene for en bygning ved en måldistance. */
export function requirements(building, raceDistance, cfg = TOWN) {
  const k = building.scaled === false ? 1 : cfg.scale[raceDistance] ?? 1;
  return building.req.map((r) => Math.max(1, Math.round(r * k)));
}

/** Pynt efter højeste trin: antal detaljer og fremgang mod næste. extra = værdi over kravet til højeste trin. */
export function ornaments(extra, base, growth = TOWN.ornamentGrowth) {
  let count = 0; let need = base; let used = 0;
  while (extra >= used + need) { used += need; count++; need = base * growth ** count; }
  return { count, next: Math.round(used + need), progress: Math.min(1, (extra - used) / need), need: Math.round(need) };
}

/**
 * Bygningens niveau. choice = valgt retning (kernebygninger, fra trin 5). Uden valg står bygningen på trin 5.
 * Returnerer { id, building, level, max, name, branch, needsChoice, next, progress, value, req, ornaments }.
 */
export function buildingLevel(building, value, raceDistance, choice = null, cfg = TOWN) {
  const req = requirements(building, raceDistance, cfg);
  const branch = building.branches?.find((b) => b.id === choice) ?? null;
  let level = 0;
  while (level < req.length && value >= req[level]) level++;
  const blocked = Boolean(building.branches && !branch && level > 5);
  if (blocked) level = 5;
  const tierName = (l) => (l <= 5 || !building.branches ? building.tiers[l] : (branch ?? building.branches[0]).tiers[l - 6]);
  const name = level > 5 && branch ? `${branch.name}: ${tierName(level)}` : tierName(level);
  const max = req.length;
  const prev = level ? req[level - 1] : 0;
  const nextLevel = level < max && !(building.branches && level === 5 && !branch) ? level + 1 : null;
  const next = nextLevel ? { level: nextLevel, name: nextLevel > 5 && branch ? `${branch.name}: ${tierName(nextLevel)}` : tierName(nextLevel), req: req[nextLevel - 1] } : null;
  const orn = level === max && building.ornament
    ? ornaments(value - req[max - 1], building.ornament.base * (building.scaled === false ? 1 : cfg.scale[raceDistance] ?? 1), cfg.ornamentGrowth) : null;
  return {
    id: building.id, building, level, max, name, branch, value, req,
    needsChoice: Boolean(building.branches && level >= 5 && !branch),
    construction: Boolean(next && value - prev >= (next.req - prev) * cfg.constructionAt), // byggeplads halvvejs
    next, progress: next ? Math.min(1, Math.max(0, (value - prev) / (next.req - prev))) : orn ? orn.progress : 1,
    ornaments: orn,
  };
}

/** Statuer på torvet: én pr. besejret bosstype og én pr. bestået prøvelse (testtype). */
export function monuments(bossHistory = [], trials = [], carried = []) {
  const out = new Map(carried.map((m) => [m.id, m]));
  for (const b of [...bossHistory].filter((x) => x.defeated && x.counts !== false).sort((x, y) => x.defeatedAt - y.defeatedAt)) {
    const id = `boss-${b.boss.id}`;
    if (!out.has(id)) out.set(id, { id, kind: 'boss', name: b.boss.name, color: b.boss.color, at: b.defeatedAt });
  }
  for (const t of [...trials].sort((x, y) => x.start - y.start)) {
    const id = `trial-${t.test?.id}`;
    if (t.test && !out.has(id)) out.set(id, { id, kind: 'trial', name: t.test.name, color: '#e5e7eb', at: t.start });
  }
  return [...out.values()];
}

/** Indbyggere ud fra uger med stabil træning; milepæle med tidspunkt (den uge, de blev nået). */
export function residents(weeks, carriedWeeks = 0, cfg = TOWN.residents) {
  const total = carriedWeeks + weeks.length;
  const count = cfg.start + cfg.perStableWeek * total;
  const milestones = cfg.milestones.map((n) => {
    const need = Math.ceil((n - cfg.start) / cfg.perStableWeek); // antal stabile uger
    const reached = total >= need;
    const idx = need - carriedWeeks - 1; // ugen i denne sæson (eller en tidligere sæson)
    return { n, reached, at: reached ? (idx >= 0 ? weeks[idx] + WEEK - 1 : 0) : null, carried: reached && idx < 0 };
  });
  return { count, stableWeeks: total, milestones, next: milestones.find((m) => !m.reached) ?? null };
}

export function townFigures(activities, now, cfg = TOWN) {
  const recent = activities.filter((a) => a.start > now - cfg.figures.days * DAY && a.start <= now);
  const n = (sport) => Math.min(cfg.figures.max, recent.filter((a) => a.sport === sport).length);
  return { swim: n('swim'), bike: n('bike'), run: n('run') };
}

export function townTime(now, cfg = TOWN) {
  const d = new Date(now);
  const m = d.getMonth(), h = d.getHours();
  const season = Object.entries(cfg.seasons).find(([, months]) => months.includes(m))[0];
  const time = h >= cfg.evening[0] && h < cfg.evening[1] ? 'evening' : h >= cfg.evening[1] || h < cfg.dawn ? 'night' : 'day';
  return { season, time };
}

/** Gammelt format (liste af kvarterer pr. sæson) → overførte tal: kravet til hver bygnings højeste trin. */
export function migrateCarried(carried, cfg = TOWN) {
  if (!Array.isArray(carried)) return carried ?? {};
  const stats = {};
  for (const d of carried) for (const b of d.buildings ?? []) {
    const def = cfg.buildings.find((x) => x.id === b.id);
    if (def && b.level > 0) stats[def.metric] = Math.max(stats[def.metric] ?? 0, def.req[b.level - 1]);
  }
  return { stats, stableWeeks: 0, monuments: carried.flatMap((d) => d.monuments ?? []) };
}

/**
 * Hele byen. ctx = { activities (efter start), restDays, raceDistance, bossHistory, trials, now, level,
 * bricks, cells, badges, upgrades, choices: { [bygning]: { branch } }, carried: { stats, stableWeeks, monuments } }.
 */
export function buildTown(ctx, cfg = TOWN) {
  const carried = migrateCarried(ctx.carried, cfg);
  const season = townStats(ctx.activities, ctx, cfg);
  const stats = addStats(carried.stats, season);
  const choice = (id) => ctx.choices?.[id]?.branch ?? null;
  const buildings = cfg.buildings.map((b) => buildingLevel(b, stats[b.metric] ?? 0, ctx.raceDistance, choice(b.id), cfg));
  const quarters = cfg.quarters.map((q) => ({ ...q, unlocked: (ctx.level ?? 1) >= q.level }));
  const open = new Set(quarters.filter((q) => q.unlocked).map((q) => q.id));
  const extras = cfg.extra.map((b) => {
    const lv = buildingLevel(b, stats[b.metric] ?? 0, ctx.raceDistance, null, cfg);
    return { ...lv, quarter: b.quarter, quarterOpen: open.has(b.quarter), unlocked: open.has(b.quarter) && lv.level >= 1 };
  });
  const weeks = stableWeeks(ctx.activities, cfg.residents);
  const time = townTime(ctx.now, cfg);
  return {
    stats, season, buildings, extras, quarters,
    monuments: monuments(ctx.bossHistory, ctx.trials, carried.monuments ?? []),
    residents: residents(weeks, carried.stableWeeks ?? 0, cfg.residents),
    figures: townFigures(ctx.activities, ctx.now, cfg),
    badgeList: ctx.badgeList ?? [],
    winter: winterDecor(ctx.activities, carried.winterWeeks ?? 0, time.season, cfg.winterDecor),
    ...time,
  };
}

/** Det, der overføres ved Ny sæson+: alle byens tal, uger med stabil træning og monumenterne. */
export function carryTown(town) {
  return {
    stats: Object.fromEntries(Object.entries(town.stats).filter(([k]) => !ABSOLUTE.has(k))),
    stableWeeks: town.residents.stableWeeks,
    winterWeeks: town.winter?.weeks ?? 0,
    monuments: town.monuments.map(({ id, kind, name, color }) => ({ id, kind, name, color })),
  };
}

/** Vælg retning for en bygning på trin 5. Første valg er gratis; at skifte koster TOWN.rechoosePrice guld. */
export function chooseTownBranch(player, buildingId, branchId, now, { gold, level }, cfg = TOWN) {
  const b = cfg.buildings.find((x) => x.id === buildingId);
  if (!b?.branches) throw new Error('Bygningen har ingen retninger');
  if (!b.branches.some((x) => x.id === branchId)) throw new Error('Ukendt retning');
  if ((level ?? 0) < 5) throw new Error('Retningen vælges, når bygningen når trin 5');
  const choices = { ...(player.townChoices ?? {}) };
  const old = choices[buildingId];
  if (old?.branch === branchId) throw new Error('Den retning er allerede valgt');
  const rechoices = [...(player.townRechoices ?? [])];
  if (old) {
    if (gold < cfg.rechoosePrice) throw new Error(`At skifte retning koster ${cfg.rechoosePrice} guld`);
    rechoices.push({ at: now, building: buildingId, from: old.branch, to: branchId, price: cfg.rechoosePrice });
  }
  choices[buildingId] = { branch: branchId, at: now };
  return { ...player, townChoices: choices, townRechoices: rechoices };
}

export const townGoldSpent = (player) => (player?.townRechoices ?? []).reduce((s, r) => s + (r.price ?? 0), 0);

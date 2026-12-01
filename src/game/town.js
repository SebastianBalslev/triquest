// Træningsbyen: byggetrin, monumenter, figurer, årstid og kvarterer pr. sæson. Ren JS.
import { TOWN } from '../config/town.js';

const DAY = 86400000;

/** Byens tal ud fra træning efter startdatoen: km pr. sportsgren og hele hviledage. */
export function townStats(activities, restDays = []) {
  const km = (sport) => activities.filter((a) => a.sport === sport).reduce((s, a) => s + (a.distance ?? 0), 0) / 1000;
  return { swimKm: km('swim'), bikeKm: km('bike'), runKm: km('run'), restDays: restDays.length };
}

/** Kravene for en bygning ved en måldistance. */
export function requirements(building, raceDistance, cfg = TOWN) {
  const k = building.scaled === false ? 1 : cfg.scale[raceDistance] ?? 1;
  return building.req.map((r) => Math.max(1, Math.round(r * k)));
}

/** Bygningens niveau og fremgang: { level, name, next: { level, name, req } | null, progress, value }. */
export function buildingLevel(building, value, raceDistance, cfg = TOWN) {
  const req = requirements(building, raceDistance, cfg);
  let level = 0;
  while (level < req.length && value >= req[level]) level++;
  const prev = level ? req[level - 1] : 0;
  const next = level < req.length ? { level: level + 1, name: building.tiers[level + 1], req: req[level] } : null;
  return {
    id: building.id, building, level, name: building.tiers[level], value, req,
    next, progress: next ? Math.min(1, (value - prev) / (next.req - prev)) : 1,
  };
}

/** Statuer på torvet: én pr. besejret bosstype og én pr. bestået prøvelse (testtype). */
export function monuments(bossHistory = [], trials = []) {
  const out = new Map();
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

/** Figurer i byen: antal ture pr. sportsgren den sidste uge (højst `max`). */
export function townFigures(activities, now, cfg = TOWN) {
  const recent = activities.filter((a) => a.start > now - cfg.figures.days * DAY && a.start <= now);
  const n = (sport) => Math.min(cfg.figures.max, recent.filter((a) => a.sport === sport).length);
  return { swim: n('swim'), bike: n('bike'), run: n('run') };
}

/** Årstid og tid på dagen ud fra tidspunktet. */
export function townTime(now, cfg = TOWN) {
  const d = new Date(now);
  const m = d.getMonth(), h = d.getHours();
  const season = Object.entries(cfg.seasons).find(([, months]) => months.includes(m))[0];
  const time = h >= cfg.evening[0] && h < cfg.evening[1] ? 'evening' : h >= cfg.evening[1] || h < cfg.dawn ? 'night' : 'day';
  return { season, time };
}

/**
 * Hele byen. Det nuværende kvarter bygges af denne sæsons træning; tidligere sæsoners kvarterer (fra Ny sæson+)
 * er gemt i `carried`. Returnerer { districts: [{ season, buildings, monuments }], current, figures, ...townTime }.
 */
export function buildTown({ activities, restDays, raceDistance, bossHistory, trials, now, carried = [] }, cfg = TOWN) {
  const stats = townStats(activities, restDays);
  const buildings = cfg.buildings.map((b) => buildingLevel(b, stats[b.metric], raceDistance, cfg));
  const current = { season: carried.length + 1, buildings, monuments: monuments(bossHistory, trials), stats };
  return { districts: [...carried, current], current, figures: townFigures(activities, now, cfg), ...townTime(now, cfg) };
}

/** Det, der gemmes ved Ny sæson+: kvarterets niveauer og monumenter (uden fremgangstal). */
export function freezeDistrict(district) {
  return {
    season: district.season,
    buildings: district.buildings.map((b) => ({ id: b.id, level: b.level, name: b.name })),
    monuments: district.monuments.map(({ id, kind, name, color }) => ({ id, kind, name, color })),
  };
}

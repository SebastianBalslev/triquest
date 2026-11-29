// Evaluering af datadrevne bosser (se src/config/bosses.js).
import { BOSSES, BOSSES_PER_WEEK } from '../config/bosses.js';
import { startOfWeek, weekKey, WEEK } from '../util/date.js';

export function matchesFilter(a, filter = {}) {
  if (filter.sports && !filter.sports.includes(a.sport)) return false;
  if (filter.subSports && !filter.subSports.includes(a.subSport)) return false;
  if (filter.waterTempBelow != null && !(a.waterTemp != null && a.waterTemp < filter.waterTempBelow)) return false;
  if (filter.startHourBefore != null && new Date(a.start).getHours() >= filter.startHourBefore) return false;
  if (filter.zoneMin != null && !((a.zone ?? 0) >= filter.zoneMin)) return false;
  if (filter.zoneMax != null && !(a.zone != null && a.zone <= filter.zoneMax)) return false;
  if (filter.nameMatches && !new RegExp(filter.nameMatches, 'i').test(a.name ?? '')) return false;
  return true;
}

function metricValue(boss, a) {
  switch (boss.metric) {
    case 'duration':
    case 'zoneMinutes': return (a.duration || 0) / 60;
    case 'distance': return a.distance || 0;
    case 'ascent': return a.ascent || 0;
    case 'count': return 1;
    default: return 0;
  }
}

export function bossHp(boss, raceScale = 1) {
  return Math.max(1, Math.round(boss.hp * (boss.scale === false ? 1 : raceScale)));
}

/** Simpel deterministisk hash af en tekst (ens bosser for samme uge). */
function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Vælg ugens bosser deterministisk ud fra ugenummeret og måneden. */
export function bossesForWeek(weekStart, list = BOSSES, perWeek = BOSSES_PER_WEEK) {
  const month = new Date(weekStart + 3 * 86400000).getMonth() + 1;
  const eligible = list.filter((b) => !b.months || b.months.includes(month));
  const key = weekKey(weekStart);
  return [...eligible].sort((a, b) => hash(key + a.id) - hash(key + b.id)).slice(0, perWeek);
}

/** Beregn bossens skade for én uge. */
export function evaluateBoss(boss, weekActivities, weekBricks, raceScale = 1) {
  const hp = bossHp(boss, raceScale);
  let damage = 0;
  let defeatedAt = null;
  if (boss.metric === 'bricks') {
    weekBricks.forEach((b, i) => { damage = i + 1; if (damage >= hp && !defeatedAt) defeatedAt = b.run.start; });
  } else {
    const list = weekActivities.filter((a) => matchesFilter(a, boss.filter)).sort((a, b) => a.start - b.start);
    for (const a of list) {
      const v = metricValue(boss, a);
      damage = boss.aggregate === 'max' ? Math.max(damage, v) : damage + v;
      if (damage >= hp && !defeatedAt) defeatedAt = a.start + (a.duration || 0) * 1000;
    }
  }
  return { boss, hp, damage: Math.round(damage), remaining: Math.max(0, Math.round(hp - damage)), defeated: damage >= hp, defeatedAt, pct: Math.min(1, damage / hp) };
}

/** Alle uger fra første aktivitet til nu: hver uges bosser og resultater. */
export function bossWeeks(activities, bricks, { now = Date.now(), raceScale = 1, list = BOSSES } = {}) {
  const weeks = [];
  const firstT = activities.length ? Math.min(...activities.map((a) => a.start)) : now;
  for (let w = startOfWeek(firstT); w <= startOfWeek(now); w += WEEK) {
    // Brug ugens start (lokal) – håndtér sommertid ved at normalisere til mandag igen.
    const ws = startOfWeek(w + 3 * 86400000);
    const we = ws + WEEK;
    const acts = activities.filter((a) => a.start >= ws && a.start < we);
    const brs = bricks.filter((b) => b.run.start >= ws && b.run.start < we);
    weeks.push({
      weekStart: ws,
      key: weekKey(ws),
      current: ws === startOfWeek(now),
      results: bossesForWeek(ws, list).map((b) => evaluateBoss(b, acts, brs, raceScale)),
    });
    w = ws;
  }
  return weeks;
}

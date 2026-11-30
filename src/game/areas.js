// Områder: oplåsning ud fra krav, fremgang mod kravene og bossernes pulje pr. uge. Ren JS.
import { AREAS } from '../config/areas.js';
import { BOSSES } from '../config/bosses.js';
import { SPORTS } from '../config/distances.js';

const SPORT_WORD = { swim: 'svøm', bike: 'cykel', run: 'løb' };

/**
 * Krav og fremgang for et område. stats = { km: { swim, bike, run }, trials, level, mastery: { [sport]: { level } } }
 * Returnerer [{ label, have, need, done }].
 */
export function areaRequirements(area, stats) {
  const r = area.req;
  if (!r) return [];
  const out = [];
  for (const [sp, km] of Object.entries(r.km ?? {})) out.push({ label: `${SPORTS[sp].icon} ${km.toLocaleString('da-DK')} km ${SPORT_WORD[sp]}`, have: Math.floor(stats.km?.[sp] ?? 0), need: km });
  if (r.trials) out.push({ label: `⚔️ ${r.trials} ${r.trials === 1 ? 'bestået prøvelse' : 'beståede prøvelser'}`, have: stats.trials ?? 0, need: r.trials });
  if (r.level) out.push({ label: `⭐ Niveau ${r.level}`, have: stats.level ?? 1, need: r.level });
  for (const [sp, lvl] of Object.entries(r.mastery ?? {})) out.push({ label: `🏅 ${SPORTS[sp].short}-mesterskab ${lvl}`, have: stats.mastery?.[sp]?.level ?? 1, need: lvl });
  return out.map((x) => ({ ...x, done: x.have >= x.need }));
}

export const areaUnlocked = (area, stats) => areaRequirements(area, stats).every((x) => x.done);

/** Bosserne i de områder, der er låst op. */
export function bossPool(unlockedIds, bosses = BOSSES) {
  const ids = new Set(AREAS.filter((a) => unlockedIds.has(a.id)).flatMap((a) => a.bosses));
  return bosses.filter((b) => ids.has(b.id));
}

/** Km pr. sportsgren for aktiviteter før t. */
export function kmBefore(activities, t) {
  const km = { swim: 0, bike: 0, run: 0 };
  for (const a of activities) if (a.start < t && km[a.sport] != null) km[a.sport] += (a.distance ?? 0) / 1000;
  return km;
}

/** Hvilket område er man i (det senest låste op)? */
export const currentArea = (list) => [...list].reverse().find((a) => a.unlocked) ?? list[0];

export { AREAS };

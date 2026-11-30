// Færdighedstræ og mesterskab pr. sportsgren. Ren JS.
// player.skillLog = [{ at, skills: [id, …] }] – hvilke færdigheder der var lært fra tidspunktet `at`.
// player.respecs  = [{ at, price }]          – omfordelinger (koster guld, stigende).
import { SKILLS, SKILL_BRANCHES, RESPEC, skillById } from '../config/skills.js';
import { SPORT_MASTERY } from '../config/mastery.js';
import { normalizePlayer, gearApplies } from './gear.js';
import { masteryLevel } from './workshop.js';

/** Lærte færdigheder til tidspunktet t. */
export function skillsAt(player, t) {
  const log = normalizePlayer(player).skillLog;
  let cur = [];
  for (const e of [...log].sort((a, b) => a.at - b.at)) { if (e.at > t) break; cur = e.skills; }
  return new Set(cur);
}

const applies = (when, a) => !when || gearApplies({ bonus: { when } }, a);

/** Effekter af færdighederne for én aktivitet: { points: [{label,pct}], goldPct, mats: {}, energy }. */
export function skillEffects(a, skills) {
  const out = { points: [], goldPct: 0, mats: {}, energy: 0 };
  for (const id of skills) {
    const s = skillById(id);
    if (!s) continue;
    const e = s.effect;
    if (e.kind === 'points' && applies(e.when, a)) out.points.push({ label: `Færdighed: ${s.name}`, pct: e.pct, skill: s.id });
    else if (e.kind === 'gold' && applies(e.when, a)) out.goldPct += e.pct;
    else if (e.kind === 'material' && e.material !== 'kildevand') out.mats[e.material] = (out.mats[e.material] ?? 0) + e.pct;
    else if (e.kind === 'energyAfter' && applies(e.when, a)) out.energy += e.amount;
  }
  return out;
}

/** Ekstra energi på en hviledag og ekstra kildevand ud fra færdighederne. */
export function restEffects(skills) {
  let energy = 0;
  let water = 0;
  for (const id of skills) {
    const e = skillById(id)?.effect;
    if (e?.kind === 'energyRest') energy += e.amount;
    if (e?.kind === 'material' && e.material === 'kildevand') water += e.pct;
  }
  return { energy, water };
}

/** Mesterskab pr. sportsgren ud fra kortenes point (kun kort efter startdatoen giver point). */
export function sportMastery(cards, carried = null) {
  const out = {};
  for (const sp of SPORT_MASTERY.sports) {
    const xp = cards.filter((c) => c.sport === sp).reduce((s, c) => s + (c.points ?? 0), 0) + (carried?.[sp] ?? 0);
    out[sp] = masteryLevel(Math.round(xp), SPORT_MASTERY.levels);
  }
  return out;
}

/** Hvorfor kan færdigheden (ikke) læres? ctx = { level, mastery, skills: Set (nu) } */
export function skillLockReason(skill, { level, mastery, skills }) {
  if (skills.has(skill.id)) return 'Allerede lært';
  if (skills.size >= level) return 'Ingen ledige færdighedspoint';
  if (skill.tier > 1) {
    const prev = SKILLS.some((s) => s.branch === skill.branch && s.tier === skill.tier - 1 && skills.has(s.id));
    if (!prev) return `Kræver en færdighed fra trin ${skill.tier - 1}`;
  }
  for (const [sp, lvl] of Object.entries(skill.unlock?.mastery ?? {})) {
    if ((mastery?.[sp]?.level ?? 1) < lvl) return `Kræver ${SKILL_BRANCHES.find((b) => b.id === sp)?.name.toLowerCase() ?? sp}-mesterskab ${lvl}`;
  }
  return null;
}

/** Lær en færdighed (virker fra nu af). */
export function learnSkill(player, skillId, now, ctx) {
  const p = normalizePlayer(player);
  const skill = skillById(skillId);
  if (!skill) throw new Error('Ukendt færdighed');
  const skills = skillsAt(p, now);
  const lock = skillLockReason(skill, { ...ctx, skills });
  if (lock) throw new Error(lock);
  return { ...p, skillLog: [...p.skillLog, { at: now, skills: [...skills, skillId] }] };
}

/** Pris for næste omfordeling. */
export const respecPrice = (player) => Math.round(RESPEC.base * RESPEC.mult ** normalizePlayer(player).respecs.length);

/** Omfordel: alle færdighedspoint gives tilbage (fra nu af) mod guld. */
export function respecSkills(player, now, { gold }) {
  const p = normalizePlayer(player);
  if (!skillsAt(p, now).size) throw new Error('Du har ingen færdigheder at omfordele');
  const price = respecPrice(p);
  if (gold < price) throw new Error(`Mangler ${price - gold} guld`);
  return { ...p, skillLog: [...p.skillLog, { at: now, skills: [] }], respecs: [...p.respecs, { at: now, price }] };
}

export const respecGoldSpent = (player) => normalizePlayer(player).respecs.reduce((s, r) => s + (r.price ?? 0), 0);

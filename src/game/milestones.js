// Delbelønninger på niveau-baren (25 %, 50 % og 75 % af hvert niveau). Ren JS.
import { LEVEL_MILESTONES } from '../config/economy.js';
import { xpForLevel, levelFor } from '../config/game.js';

/** Belønningen for en delmilepæl på et niveau. */
export function milestoneReward(def, level) {
  if (def.kind === 'gold') return { kind: 'gold', amount: Math.round(def.base + def.perLevel * level) };
  if (def.kind === 'materials') {
    const id = def.cycle[(level - 1) % def.cycle.length];
    return { kind: 'materials', mats: { [id]: Math.round(def.base + def.perLevel * level) } };
  }
  return { kind: 'chest', tier: def.rareEvery && level % def.rareEvery === 0 ? 'rare' : def.tier };
}

/** XP-grænsen for en delmilepæl på et niveau. */
export const milestoneXp = (level, at) => xpForLevel(level) + at * (xpForLevel(level + 1) - xpForLevel(level));

/**
 * Find de delmilepæle, spillerens XP er nået forbi. events = [{ at, xp }] (XP-indtægter over tid),
 * startXp = XP ved start (startpakke eller overført) – milepæle under den giver ingen belønning.
 * Returnerer [{ id, level, frac, at, reward, label }] i rækkefølge.
 */
export function levelMilestones(events, startXp = 0, defs = LEVEL_MILESTONES) {
  const out = [];
  let xp = startXp;
  for (const e of [...events].filter((x) => x.xp > 0).sort((a, b) => a.at - b.at)) {
    const before = xp;
    xp += e.xp;
    const from = levelFor(before).level, to = levelFor(xp).level;
    for (let L = from; L <= to; L++) {
      for (const d of defs) {
        const t = milestoneXp(L, d.at);
        if (t > before && t <= xp) out.push({ id: `niveau-${L}-${Math.round(d.at * 100)}`, level: L, frac: d.at, at: e.at, reward: milestoneReward(d, L), label: d.label });
      }
    }
  }
  return out;
}

/** Delmilepælene på det niveau, spilleren er på nu (til markeringerne på XP-baren). */
export function currentMilestones(totalXp, defs = LEVEL_MILESTONES) {
  const L = levelFor(totalXp).level;
  return defs.map((d) => ({ frac: d.at, reached: totalXp >= milestoneXp(L, d.at), reward: milestoneReward(d, L), label: d.label, level: L }));
}

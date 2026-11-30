// Udhvilet XP: efter en pause på mindst RESTED.minDays dage giver de næste ture ekstra XP (kun XP, ikke guld)
// op til et loft ud fra spillerens egen gennemsnitlige XP pr. uge før pausen. Ren JS.
import { RESTED } from '../config/game.js';

const DAY = 86400000;

/** Loftet for udhvilet XP efter en pause, der startede efter turen `lastStart`. */
export function restedCap(cards, lastStart, cfg = RESTED) {
  const from = lastStart - cfg.weeks * 7 * DAY;
  const xp = cards.filter((c) => c.start > from && c.start <= lastStart).reduce((s, c) => s + (c.points ?? 0), 0);
  return Math.round((xp / cfg.weeks) * cfg.capShare);
}

/**
 * Fordel udhvilet XP på kortene (kronologisk). activities = alle ture (pausen regnes ud fra al aktivitet),
 * cards = aktivitetskortene (arkivkort får intet). Sætter card.restedXp og returnerer
 * { total, byCard: Map, status: { state: 'ready' | 'active' | null, pool, since, days } } for `now`.
 */
export function applyRested(activities, cards, now, cfg = RESTED) {
  const byId = new Map(cards.map((c) => [c.id, c]));
  const byCard = new Map();
  let last = null; let pool = 0; let since = null; let total = 0;
  for (const a of [...activities].sort((x, y) => x.start - y.start)) {
    if (last != null && a.start - last >= cfg.minDays * DAY) { pool = restedCap(cards, last, cfg); since = a.start; }
    const c = byId.get(a.id);
    if (c && pool > 0 && !c.archived && c.points > 0) {
      const bonus = Math.min(Math.round(c.points * (cfg.mult - 1)), pool);
      pool -= bonus;
      total += bonus;
      byCard.set(c.id, bonus);
      c.restedXp = bonus;
    }
    last = a.start;
  }
  let status = { state: null, pool: 0, since: null, days: last != null ? Math.floor((now - last) / DAY) : null };
  if (last != null && now - last >= cfg.minDays * DAY) {
    const cap = restedCap(cards, last, cfg);
    if (cap > 0) status = { state: 'ready', pool: cap, since: null, days: Math.floor((now - last) / DAY) };
  } else if (pool > 0) status = { state: 'active', pool, since, days: Math.floor((now - last) / DAY) };
  return { total, byCard, status };
}

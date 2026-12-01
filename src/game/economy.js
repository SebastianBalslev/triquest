// Guld: optjent ud fra spillet minus brugt i butikken. Ren JS.
import { ECONOMY } from '../config/economy.js';
import { normalizePlayer } from './gear.js';
import { gearById } from '../config/gear.js';
import { workshopGoldSpent } from './workshop.js';
import { respecGoldSpent } from './skills.js';
import { merchantGoldSpent } from './unlocks.js';
import { townGoldSpent } from './town.js';

/**
 * parts = { cards, bossHistory, badges, records, trials, contracts, newCells }
 * Returnerer { earned, spent, balance, ledger } – ledger er de enkelte indtægter (nyeste først).
 */
export function computeGold(parts, player, rates = ECONOMY) {
  const ledger = [];
  for (const c of parts.cards ?? []) {
    const g = Math.floor((c.points ?? 0) * rates.goldPerPoint * (1 + (c.goldPct ?? 0)));
    if (g > 0) ledger.push({ at: c.start, amount: g, kind: 'card', label: c.label ?? 'Træning' });
  }
  for (const b of (parts.bossHistory ?? []).filter((x) => x.defeated)) ledger.push({ at: b.defeatedAt, amount: rates.boss, kind: 'boss', label: `Boss: ${b.boss.name}` });
  for (const b of (parts.badges ?? []).filter((x) => x.earned)) ledger.push({ at: b.at, amount: rates.badge, kind: 'badge', label: `Badge: ${b.name}` });
  for (const r of parts.records ?? []) ledger.push({ at: r.start, amount: rates.record, kind: 'record', label: `Rekord: ${r.def.label}` });
  for (const c of parts.contracts ?? []) ledger.push({ at: c.completedAt, amount: c.contract.reward.gold, kind: 'contract', label: `Kontrakt: ${c.contract.name}` });
  for (const t of parts.trials ?? []) ledger.push({ at: t.start, amount: rates.trial, kind: 'trial', label: `Prøvelse: ${t.name}` });
  if (parts.newCells) ledger.push({ at: parts.newCellsAt ?? 0, amount: Math.floor(parts.newCells * rates.newCell), kind: 'explore', label: `Udforskning: ${parts.newCells.toLocaleString('da-DK')} felter` });
  for (const m of parts.milestones ?? []) if (m.reward.kind === 'gold') ledger.push({ at: m.at, amount: m.reward.amount, kind: 'milestone', label: `Delbelønning: ${Math.round(m.frac * 100)} % mod niveau ${m.level + 1}` });
  if (parts.carriedGold) ledger.push({ at: parts.carriedAt ?? 0, amount: parts.carriedGold, kind: 'carry', label: 'Tidligere sæsoner' });
  const pl = normalizePlayer(player);
  for (const c of parts.chestGold ?? []) ledger.push({ at: c.at, amount: c.amount, kind: 'chest', label: 'Kiste' });
  const earnedNow = ledger.reduce((s, x) => s + x.amount, 0);
  // Udstyr, der ikke længere findes (fx de gamle cykeldele, der er flyttet til værkstedet), refunderes.
  const spent = pl.purchases.filter((p) => gearById(p.gearId)).reduce((s, p) => s + (p.price ?? 0), 0)
    + pl.cosmetics.reduce((s, c) => s + (c.price ?? 0), 0) + workshopGoldSpent(pl) + respecGoldSpent(pl) + merchantGoldSpent(pl) + townGoldSpent(pl);
  return { earned: earnedNow, spent, balance: earnedNow - spent, ledger: ledger.sort((a, b) => b.at - a.at) };
}

// Guld: optjent ud fra spillet minus brugt i butikken. Ren JS.
import { ECONOMY } from '../config/economy.js';
import { normalizePlayer } from './gear.js';

/**
 * parts = { cards, bossHistory, badges, records, trials, contracts, newCells }
 * Returnerer { earned, spent, balance, ledger } – ledger er de enkelte indtægter (nyeste først).
 */
export function computeGold(parts, player, rates = ECONOMY) {
  const ledger = [];
  for (const c of parts.cards ?? []) {
    const g = Math.floor((c.points ?? 0) * rates.goldPerPoint);
    if (g > 0) ledger.push({ at: c.start, amount: g, kind: 'card', label: c.label ?? 'Træning' });
  }
  for (const b of (parts.bossHistory ?? []).filter((x) => x.defeated)) ledger.push({ at: b.defeatedAt, amount: rates.boss, kind: 'boss', label: `Boss: ${b.boss.name}` });
  for (const b of (parts.badges ?? []).filter((x) => x.earned)) ledger.push({ at: b.at, amount: rates.badge, kind: 'badge', label: `Badge: ${b.name}` });
  for (const r of parts.records ?? []) ledger.push({ at: r.start, amount: rates.record, kind: 'record', label: `Rekord: ${r.def.label}` });
  for (const c of parts.contracts ?? []) ledger.push({ at: c.completedAt, amount: c.contract.reward.gold, kind: 'contract', label: `Kontrakt: ${c.contract.name}` });
  for (const t of parts.trials ?? []) ledger.push({ at: t.start, amount: rates.trial, kind: 'trial', label: `Prøvelse: ${t.name}` });
  if (parts.newCells) ledger.push({ at: parts.newCellsAt ?? 0, amount: Math.floor(parts.newCells * rates.newCell), kind: 'explore', label: `Udforskning: ${parts.newCells.toLocaleString('da-DK')} felter` });
  const earned = ledger.reduce((s, x) => s + x.amount, 0);
  const spent = normalizePlayer(player).purchases.reduce((s, p) => s + (p.price ?? 0), 0);
  return { earned, spent, balance: earned - spent, ledger: ledger.sort((a, b) => b.at - a.at) };
}

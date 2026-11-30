// Kister og kosmetik. Ren JS – spillerens tilstand returneres som en ny kopi.
import { CHESTS, DUPLICATE_GOLD, CHEST_SOURCES } from '../config/chests.js';
import { COSMETICS, cosmeticById, cosmeticPrice } from '../config/cosmetics.js';
import { GEAR, gearById } from '../config/gear.js';
import { normalizePlayer } from './gear.js';
import { START_PACK } from '../config/economy.js';

function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Sandsynlighederne for en kiste (procent), som de vises i appen. */
export function chestOdds(tier) {
  return CHESTS[tier].table.map((row) => ({ ...row }));
}

/** Kister, spilleren har optjent, ud fra spillets resultater (deterministiske id'er). */
export function earnedChests({ trials = [], contracts = [], bosses = [] }) {
  const out = [];
  for (const b of bosses) out.push({ id: `boss-${b.key}-${b.boss.id}`, tier: CHEST_SOURCES.boss, source: 'boss', label: `Besejrede ${b.boss.name}`, at: b.defeatedAt });
  for (const t of trials) out.push({ id: `trial-${t.activityId}`, tier: CHEST_SOURCES.trial, source: 'trial', label: `Prøvelse: ${t.test.name}`, at: t.start });
  for (const c of contracts) if (c.contract.reward.chest) out.push({ id: `contract-${c.weekKey}`, tier: c.contract.reward.chest, source: 'contract', label: `Kontrakt: ${c.contract.name}`, at: c.completedAt });
  return out.sort((a, b) => a.at - b.at);
}

/** Kosmetik og udstyr, spilleren ejer. */
export function ownedCosmetics(player) {
  const p = normalizePlayer(player);
  const set = new Set(p.cosmetics.map((c) => c.id));
  if (p.startPack?.veteran) set.add(START_PACK.veteranTitle);
  return set;
}

/**
 * Træk kistens indhold. u ∈ [0,1) vælger rækken efter sandsynlighederne; valget af genstand er deterministisk ud fra kistens id.
 * Ejer man allerede alt i puljen, bliver det til guld.
 */
export function rollChest(chest, player, { u = (hash(chest.id) % 10000) / 10000, badges = new Set() } = {}) {
  const table = CHESTS[chest.tier].table;
  let acc = 0;
  let row = table.at(-1);
  for (const r of table) { acc += r.chance / 100; if (u < acc) { row = r; break; } }
  const h2 = hash(`${chest.id}#item`);
  if (row.kind === 'gold') return { kind: 'gold', amount: row.min + (h2 % (row.max - row.min + 1)) };
  if (row.kind === 'cosmetic') {
    const owned = ownedCosmetics(player);
    const pool = COSMETICS.filter((c) => c.rarity === row.rarity && !c.starter && !c.merchant && !owned.has(c.id) && (!c.unlock?.badge || badges.has(c.unlock.badge)));
    if (!pool.length) return { kind: 'gold', amount: DUPLICATE_GOLD[row.rarity], duplicate: true };
    return { kind: 'cosmetic', id: pool[h2 % pool.length].id };
  }
  const ownedGear = new Set(normalizePlayer(player).purchases.map((x) => x.gearId));
  const pool = GEAR.filter((g) => g.rarity === row.rarity && !g.consumable && !g.unlock && !g.merchant && !ownedGear.has(g.id));
  if (!pool.length) return { kind: 'gold', amount: DUPLICATE_GOLD[row.rarity], duplicate: true };
  return { kind: 'gear', id: pool[h2 % pool.length].id };
}

/** Åbn en kiste: gem resultatet (så det ikke kan trækkes om) og læg genstanden i lageret. */
export function openChest(player, chest, now, ctx = {}) {
  const p = normalizePlayer(player);
  if (p.chests[chest.id]) throw new Error('Kisten er allerede åbnet');
  const result = rollChest(chest, p, ctx);
  const next = { ...p, chests: { ...p.chests, [chest.id]: { at: now, tier: chest.tier, result } } };
  if (result.kind === 'cosmetic') next.cosmetics = [...p.cosmetics, { id: result.id, at: now, price: 0, via: 'chest' }];
  if (result.kind === 'gear') next.purchases = [...p.purchases, { uid: `${result.id}-${now}`, gearId: result.id, at: now, price: 0, via: 'chest' }];
  return { player: next, result };
}

/** Guld fra åbnede kister (til guldregnskabet). */
export function chestGold(player) {
  return Object.entries(normalizePlayer(player).chests)
    .filter(([, c]) => c.result?.kind === 'gold')
    .map(([id, c]) => ({ id, at: c.at, amount: c.result.amount }));
}

export function cosmeticLock(c, badges) {
  if (c.unlock?.badge && !badges.has(c.unlock.badge)) return 'Kræver et badge';
  return null;
}

/** Køb kosmetik for guld. */
export function buyCosmetic(player, id, now, { gold, badges = new Set() }) {
  const p = normalizePlayer(player);
  const c = cosmeticById(id);
  if (!c) throw new Error('Ukendt kosmetik');
  if (c.starter || c.merchant) throw new Error('Kan ikke købes');
  if (ownedCosmetics(p).has(id)) throw new Error('Du har den allerede');
  const lock = cosmeticLock(c, badges);
  if (lock) throw new Error(lock);
  const price = cosmeticPrice(c);
  if (gold < price) throw new Error(`Mangler ${price - gold} guld`);
  return { ...p, cosmetics: [...p.cosmetics, { id, at: now, price, via: 'shop' }] };
}

/** Tag kosmetik på (eller af med id = null). */
export function setStyle(player, kind, id) {
  const p = normalizePlayer(player);
  if (id && !ownedCosmetics(p).has(id)) throw new Error('Du ejer den ikke');
  if (id && cosmeticById(id)?.kind !== kind) throw new Error('Forkert type');
  return { ...p, style: { ...p.style, [kind]: id } };
}

/** Spillerens aktive udseende: værdierne fra den kosmetik, der er taget på. */
export function resolveStyle(player) {
  const s = normalizePlayer(player).style;
  const val = (kind) => (s[kind] ? cosmeticById(s[kind])?.value ?? null : null);
  return { color: val('color'), hat: val('hat'), frame: val('frame'), title: val('title'), theme: val('theme'), ids: { ...s } };
}

export { gearById };

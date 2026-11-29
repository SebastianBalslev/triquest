// Udstyr, butik og smedje. Ren JS – spillerens tilstand ændres aldrig direkte; funktionerne returnerer en ny tilstand.
//
// player = {
//   purchases: [{ uid, gearId, at, price, via: 'shop'|'smithy', couponId? }],
//   equipLog:  [{ at, slot, uid|null }],      // hvornår noget blev taget på/af – udstyr virker kun på ture efter
//   used:      [{ uid, at }],                 // brugt engangsudstyr
//   smithy:    [{ at, cardIds, result }],
//   coupons:   [{ id, pct, at, usedAt }],
//   trials:    [{ activityId, testId, at }],  // aktiviteter markeret som prøvelse
// }
import { GEAR, GEAR_CAP, gearById, gearPrice } from '../config/gear.js';
import { SMITHY } from '../config/economy.js';
import { dayKey } from '../util/date.js';

export const EMPTY_PLAYER = { purchases: [], equipLog: [], used: [], smithy: [], coupons: [], trials: [] };
export const normalizePlayer = (p) => ({ ...EMPTY_PLAYER, ...(p ?? {}) });

/** Hvad har spilleren på til tidspunktet t? slot → { uid, gear } */
export function equippedAt(player, t) {
  const p = normalizePlayer(player);
  const byUid = new Map(p.purchases.map((x) => [x.uid, x]));
  const slots = {};
  for (const e of [...p.equipLog].sort((a, b) => a.at - b.at)) {
    if (e.at > t) break;
    if (e.uid == null) delete slots[e.slot];
    else if (byUid.has(e.uid)) slots[e.slot] = { uid: e.uid, gear: gearById(byUid.get(e.uid).gearId) };
  }
  return slots;
}

/** Spillerens lager: købt/smedet udstyr minus brugt engangsudstyr. */
export function inventory(player, now = Date.now()) {
  const p = normalizePlayer(player);
  const used = new Set(p.used.map((u) => u.uid));
  const eq = equippedAt(p, now);
  const equippedUids = new Set(Object.values(eq).map((x) => x.uid));
  return p.purchases.filter((x) => !used.has(x.uid)).map((x) => ({ ...x, gear: gearById(x.gearId), equipped: equippedUids.has(x.uid) })).filter((x) => x.gear);
}

/** Er det koldt? Vand under 10 °C, eller en vintermåned (nov.–feb.). */
export function isCold(a) {
  if (a.sport === 'swim' && a.waterTemp != null) return a.waterTemp < 10;
  return [10, 11, 0, 1].includes(new Date(a.start).getMonth());
}

/** Opfylder aktiviteten udstyrets betingelser? a skal have zone og isBrick fra motoren. */
export function gearApplies(gear, a) {
  const w = gear.bonus?.when;
  if (!w) return false;
  if (w.sports && !w.sports.includes(a.sport)) return false;
  if (w.subSports && !w.subSports.includes(a.subSport)) return false;
  if (w.zones && !w.zones.includes(a.zone)) return false;
  if (w.cold && !isCold(a)) return false;
  if (w.minMinutes && (a.duration ?? 0) < w.minMinutes * 60) return false;
  if (w.hasHr && !a.avgHr) return false;
  if (w.brick && !a.isBrick) return false;
  if (w.early || w.late) {
    const h = new Date(a.start).getHours();
    if (!((w.early && h < 7) || (w.late && h >= 20))) return false;
  }
  return true;
}

/**
 * Udstyrsbonusser for en aktivitet ud fra det udstyr, spilleren havde på, da turen startede.
 * Den samlede bonus holdes under GEAR_CAP (fx +30 %), så balancen holder.
 */
export function gearBonuses(a, player, cap = GEAR_CAP) {
  const eq = equippedAt(player, a.start);
  const out = [];
  let total = 0;
  for (const { gear } of Object.values(eq).sort((x, y) => (y.gear.bonus?.pct ?? 0) - (x.gear.bonus?.pct ?? 0))) {
    if (!gear?.bonus || !gearApplies(gear, a)) continue;
    const pct = Math.min(gear.bonus.pct, Math.max(0, cap - total));
    if (pct <= 0) { out.push({ label: `Udstyr: ${gear.name}`, pct: 0, gear: gear.id, capped: true }); continue; }
    total += pct;
    out.push({ label: `Udstyr: ${gear.name}`, pct: Math.round(pct * 1000) / 1000, gear: gear.id, capped: pct < gear.bonus.pct });
  }
  return out.filter((b) => b.pct > 0 || b.capped);
}

/** Energi fra brugt engangsudstyr: dayKey → ekstra energi (lægges til ved dagens slutning). */
export function energyBoosts(player) {
  const p = normalizePlayer(player);
  const byUid = new Map(p.purchases.map((x) => [x.uid, x]));
  const m = new Map();
  for (const u of p.used) {
    const g = gearById(byUid.get(u.uid)?.gearId);
    if (g?.consumable?.energy) m.set(dayKey(u.at), (m.get(dayKey(u.at)) ?? 0) + g.consumable.energy);
  }
  return m;
}

/** Hvorfor kan udstyret (ikke) købes? ctx = { level, classId, badges: Set, gold, player } */
export function lockReason(gear, { level, classId, badges, badgeNames }) {
  const u = gear.unlock;
  if (!u) return null;
  if (u.level && level < u.level) return `Kræver niveau ${u.level}`;
  if (u.classId && classId !== u.classId) return `Kræver klassen ${{ shark: 'Hajen', rider: 'Rytteren', gazelle: 'Gazellen', allrounder: 'Allrounderen' }[u.classId]}`;
  if (u.badge && !badges.has(u.badge)) return `Kræver badget ${badgeNames?.[u.badge] ?? u.badge}`;
  return null;
}

export function activeCoupon(player) {
  return normalizePlayer(player).coupons.find((c) => !c.usedAt) ?? null;
}

/** Pris efter evt. rabatkupon. */
export function priceFor(gear, player) {
  const c = activeCoupon(player);
  const base = gearPrice(gear);
  return c ? Math.round(base * (1 - c.pct)) : base;
}

export function canBuy(gear, ctx) {
  if (!gear) return { ok: false, reason: 'Ukendt udstyr' };
  const owned = inventory(ctx.player).some((x) => x.gearId === gear.id);
  if (owned && !gear.consumable) return { ok: false, reason: 'Du har den allerede' };
  const lock = lockReason(gear, ctx);
  if (lock) return { ok: false, reason: lock, locked: true };
  const price = gear.consumable ? gearPrice(gear) : priceFor(gear, ctx.player);
  if (ctx.gold < price) return { ok: false, reason: `Mangler ${price - ctx.gold} guld`, price };
  return { ok: true, price };
}

/** Køb udstyr. Returnerer ny spillertilstand eller kaster en fejl med en dansk besked. */
export function buy(player, gearId, now, ctx) {
  const p = normalizePlayer(player);
  const gear = gearById(gearId);
  const check = canBuy(gear, { ...ctx, player: p });
  if (!check.ok) throw new Error(check.reason);
  const coupon = !gear.consumable ? activeCoupon(p) : null;
  const uid = `${gearId}-${now}`;
  return {
    ...p,
    purchases: [...p.purchases, { uid, gearId, at: now, price: check.price, via: 'shop', couponId: coupon?.id }],
    coupons: coupon ? p.coupons.map((c) => (c.id === coupon.id ? { ...c, usedAt: now } : c)) : p.coupons,
  };
}

export function equip(player, uid, now) {
  const p = normalizePlayer(player);
  const item = inventory(p, now).find((x) => x.uid === uid);
  if (!item) throw new Error('Udstyret findes ikke i dit lager');
  if (item.gear.consumable) throw new Error('Engangsudstyr bruges i stedet for at tages på');
  return { ...p, equipLog: [...p.equipLog, { at: now, slot: item.gear.slot, uid }] };
}

export function unequip(player, slot, now) {
  const p = normalizePlayer(player);
  return { ...p, equipLog: [...p.equipLog, { at: now, slot, uid: null }] };
}

export function useConsumable(player, uid, now) {
  const p = normalizePlayer(player);
  const item = inventory(p, now).find((x) => x.uid === uid);
  if (!item?.gear.consumable) throw new Error('Kan ikke bruges');
  return { ...p, used: [...p.used, { uid, at: now }] };
}

/** Kort, der allerede er brugt i smedjen. */
export const smeltedCards = (player) => new Set(normalizePlayer(player).smithy.flatMap((s) => s.cardIds));

function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/**
 * Smedjen: byt et antal almindelige aktivitetskort til et stykke udstyr eller en rabatkupon.
 * cards = spillets kort (til validering). Udstyret vælges deterministisk ud fra kortene.
 */
export function smith(player, cardIds, choice, now, { cards }) {
  const p = normalizePlayer(player);
  const ids = [...new Set(cardIds)];
  if (ids.length !== SMITHY.cardsNeeded) throw new Error(`Vælg præcis ${SMITHY.cardsNeeded} kort`);
  const smelted = smeltedCards(p);
  for (const id of ids) {
    const c = cards.find((x) => x.id === id);
    if (!c || c.type !== 'activity') throw new Error('Kun aktivitetskort kan smedes');
    if (c.rarity !== SMITHY.cardRarity) throw new Error('Kun almindelige kort kan smedes');
    if (smelted.has(id)) throw new Error('Et af kortene er allerede smedet');
  }
  const h = hash(ids.sort().join('|'));
  let result;
  if (choice === 'gear') {
    const owned = new Set(p.purchases.map((x) => x.gearId));
    const rarity = SMITHY.gearRarities[h % SMITHY.gearRarities.length];
    const pool = GEAR.filter((g) => !g.consumable && !g.unlock && !owned.has(g.id) && g.rarity === rarity);
    const fallback = GEAR.filter((g) => !g.consumable && !g.unlock && !owned.has(g.id) && ['common', 'rare'].includes(g.rarity));
    const list = pool.length ? pool : fallback;
    if (list.length) {
      const g = list[(h >>> 4) % list.length];
      result = { type: 'gear', gearId: g.id, uid: `${g.id}-${now}` };
    }
  }
  if (!result) result = { type: 'coupon', couponId: `kupon-${now}`, pct: SMITHY.couponPct };
  return {
    ...p,
    smithy: [...p.smithy, { at: now, cardIds: ids, result }],
    purchases: result.type === 'gear' ? [...p.purchases, { uid: result.uid, gearId: result.gearId, at: now, price: 0, via: 'smithy' }] : p.purchases,
    coupons: result.type === 'coupon' ? [...p.coupons, { id: result.couponId, pct: result.pct, at: now, usedAt: null }] : p.coupons,
  };
}

/** Markér en aktivitet som prøvelse (eller skift test). */
export function markTrial(player, activityId, testId, now) {
  const p = normalizePlayer(player);
  return { ...p, trials: [...p.trials.filter((t) => t.activityId !== activityId), { activityId, testId, at: now }] };
}

export function unmarkTrial(player, activityId) {
  const p = normalizePlayer(player);
  return { ...p, trials: p.trials.filter((t) => t.activityId !== activityId) };
}

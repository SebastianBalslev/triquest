// Udstyr og butik. Ren JS – spillerens tilstand ændres aldrig direkte; funktionerne returnerer en ny tilstand.
//
// player = {
//   purchases: [{ uid, gearId, at, price, via: 'shop'|'smithy', couponId? }],
//   equipLog:  [{ at, slot, uid|null }],      // hvornår noget blev taget på/af – udstyr virker kun på ture efter
//   used:      [{ uid, at }],                 // brugt engangsudstyr
//   smithy:    [...]                          // fra den tidligere smedje (bevares i gamle gemte spil)
//   coupons:   [{ id, pct, at, usedAt }],    // rabatkuponer fra den tidligere smedje bruges stadig ved næste køb
//   trials:    [{ activityId, testId, at }],  // aktiviteter markeret som prøvelse
//   contracts: { [ugenøgle]: { id, weekStart, at } }  // valgt kontrakt pr. uge
//   chests:    { [kiste-id]: { at, tier, result } }  // åbnede kister
//   cosmetics: [{ id, at, price, via }]           // ejet kosmetik
//   style:     { color, hat, frame, title, theme } // kosmetik, der er taget på
//   bossChoice: { [ugenøgle]: { id, at } }        // valgt boss pr. uge
//   bossRulesFrom: tidspunkt                      // uger før dette følger de gamle bosregler (alle 3 tæller)
//   prestige:  antal Ny sæson+-stjerner
//   races:     [{ raceDate, distance, finish, splits, prognosis, grade, prepGrade, ... }]  // Hall of Fame
//   startPack: { xp, veteran, months, chest, at }  // startpakke ved første import (gemt én gang)
//   carry:     { xp, goldEarned, badges, chests, materials, at } // overført fra tidligere sæsoner (Ny sæson+)
//   skillLog:  [{ at, skills: [id] }]   // lærte færdigheder fra tidspunktet (kun fremover)
//   respecs:   [{ at, price }]          // omfordelinger af færdighedspoint
//   subclassLog: [{ at, classId, id }]  // valgt underklasse (kun fremover)
//   merchant:  [{ weekKey, offerId, at, price }] // køb hos den rejsende købmand
//   townChoices: { [bygning]: { branch, at } }  // valgt retning i træningsbyen (trin 5)
//   townRechoices: [{ at, building, from, to, price }] // skift af retning (koster guld)
//   workshop:  { bikes: [{ id, at, price }], active: [{ at, bike }], upgrades: [{ at, bike, comp, level, cost }],
//                services: [{ at, bike, comp } | { at, uid }], links: { [stravaGearId]: cykel }, paint: { [cykel]: lak },
//                exchanges: [{ at, bolte, gold }] } // veksling af guld til bolte
// }
import { GEAR, GEAR_CAP, gearById, gearPrice } from '../config/gear.js';
import { dayKey } from '../util/date.js';

export const EMPTY_PLAYER = { purchases: [], equipLog: [], used: [], smithy: [], coupons: [], trials: [], contracts: {}, chests: {}, cosmetics: [], style: {}, bossChoice: {}, bossRulesFrom: null, prestige: 0, races: [], startPack: null, carry: null, workshop: null, skillLog: [], respecs: [], subclassLog: [], merchant: [], townChoices: {}, townRechoices: [] };
export const EMPTY_WORKSHOP = { bikes: [], active: [], upgrades: [], services: [], links: {}, paint: {}, exchanges: [] };
export const normalizePlayer = (p) => ({ ...EMPTY_PLAYER, ...(p ?? {}), style: { ...(p?.style ?? {}) }, workshop: { ...EMPTY_WORKSHOP, ...(p?.workshop ?? {}) } });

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

/** Vintermåned (nov.–feb.)? Kun kalenderen tæller – vandtemperatur har ingen betydning i spillet. */
export const isWinter = (a) => [10, 11, 0, 1].includes(new Date(a.start).getMonth());

/** Anden halvdel hurtigere end første (fra dataseriens halvdele). */
export const isNegativeSplit = (a) => Boolean(a.summary?.halves && a.summary.halves.second < a.summary.halves.first);

/** Gns. kadence (løb: skridt pr. min – ure, der måler ét ben, ganges med 2). */
export function cadenceOf(a) {
  const c = a.summary?.avgCad ?? a.avgCad ?? null;
  if (!c) return null;
  return a.sport === 'run' && c < 120 ? c * 2 : c;
}

/** Opfylder aktiviteten udstyrets betingelser? a skal have zone og isBrick fra motoren. */
export function gearApplies(gear, a) {
  const w = gear.bonus?.when;
  if (!w) return false;
  if (w.sports && !w.sports.includes(a.sport)) return false;
  if (w.subSports && !w.subSports.includes(a.subSport)) return false;
  if (w.zones && !w.zones.includes(a.zone)) return false;
  if (w.winter && !isWinter(a)) return false;
  if (w.minMinutes && (a.duration ?? 0) < w.minMinutes * 60) return false;
  if (w.minMeters && (a.distance ?? 0) < w.minMeters) return false;
  if (w.hasHr && !a.avgHr) return false;
  if (w.minAscentPerKm != null && (!(a.distance > 0) || ((a.ascent ?? 0) / (a.distance / 1000)) < w.minAscentPerKm)) return false;
  if (w.negativeSplit && !isNegativeSplit(a)) return false;
  if (w.minCadence) {
    const min = w.minCadence[a.sport];
    if (min == null || !(cadenceOf(a) >= min)) return false;
  }
  if (w.maxAscentPerKm != null && (!(a.distance > 0) || ((a.ascent ?? 0) / (a.distance / 1000)) >= w.maxAscentPerKm)) return false;
  if (w.brick && !a.isBrick) return false;
  if (w.early || w.late) {
    const h = new Date(a.start).getHours();
    if (!((w.early && h < 7) || (w.late && h >= 20))) return false;
  }
  return true;
}

/**
 * Udstyrsbonusser for en aktivitet ud fra det udstyr, spilleren havde på, da turen startede.
 * `extra` er andre rene pointbonusser (cykel, cykeldele, færdigheder, underklasse, sæt) – de deler loftet.
 * `worn` er uid'er på slidt udstyr (halv bonus). Den samlede bonus holdes under GEAR_CAP (fx +30 %).
 */
export function gearBonuses(a, player, cap = GEAR_CAP, { extra = [], worn = null } = {}) {
  const eq = equippedAt(player, a.start);
  const list = [];
  for (const { uid, gear } of Object.values(eq)) {
    if (!gear?.bonus || !gearApplies(gear, a)) continue;
    const isWorn = worn?.has(uid);
    list.push({ label: `Udstyr: ${gear.name}${isWorn ? ' (slidt)' : ''}`, pct: isWorn ? gear.bonus.pct / 2 : gear.bonus.pct, gear: gear.id, worn: isWorn || undefined });
  }
  list.push(...extra.filter((b) => b.pct > 0));
  return capBonuses(list, cap);
}

/** Læg bonusser sammen (største først) under et fælles loft. Beskårne bonusser markeres. */
export function capBonuses(list, cap = GEAR_CAP) {
  const out = [];
  let total = 0;
  for (const b of [...list].sort((x, y) => y.pct - x.pct)) {
    const pct = Math.min(b.pct, Math.max(0, cap - total));
    if (pct <= 0) { out.push({ ...b, pct: 0, capped: true }); continue; }
    total += pct;
    out.push({ ...b, pct: Math.round(pct * 1000) / 1000, capped: pct < b.pct - 1e-9 });
  }
  return out;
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
export function lockReason(gear, { level, classId, badges, badgeNames, mastery, areas, areaNames }) {
  const u = gear.unlock;
  if (!u) return null;
  if (u.level && level < u.level) return `Kræver niveau ${u.level}`;
  if (u.classId && classId !== u.classId) return `Kræver klassen ${{ shark: 'Hajen', rider: 'Rytteren', gazelle: 'Gazellen', allrounder: 'Allrounderen' }[u.classId]}`;
  if (u.badge && !badges.has(u.badge)) return `Kræver badget ${badgeNames?.[u.badge] ?? u.badge}`;
  for (const [sp, lvl] of Object.entries(u.mastery ?? {})) {
    if ((mastery?.[sp]?.level ?? 1) < lvl) return `Kræver ${{ swim: 'svøm', bike: 'cykel', run: 'løb' }[sp]}-mesterskab ${lvl}`;
  }
  if (u.area && !areas?.has(u.area)) return `Kræver området ${areaNames?.[u.area] ?? u.area}`;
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
  if (gear.merchant) return { ok: false, reason: 'Kun hos den rejsende købmand', locked: true };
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

/** Markér en aktivitet som prøvelse (eller skift test). */
export function markTrial(player, activityId, testId, now) {
  const p = normalizePlayer(player);
  return { ...p, trials: [...p.trials.filter((t) => t.activityId !== activityId), { activityId, testId, at: now }] };
}

export function unmarkTrial(player, activityId) {
  const p = normalizePlayer(player);
  return { ...p, trials: p.trials.filter((t) => t.activityId !== activityId) };
}

/** Vælg ugens kontrakt (kun blandt de tilbudte, og kun én gang pr. uge). */
export function chooseContract(player, { weekKey, weekStart, offeredIds }, contractId, now) {
  const p = normalizePlayer(player);
  if (p.contracts[weekKey]) throw new Error('Du har allerede valgt ugens kontrakt');
  if (!offeredIds.includes(contractId)) throw new Error('Kontrakten tilbydes ikke i denne uge');
  return { ...p, contracts: { ...p.contracts, [weekKey]: { id: contractId, weekStart, at: now } } };
}

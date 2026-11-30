// Mere at låse op: underklasser, udstyrssæt og den rejsende købmand. Ren JS.
// player.subclassLog = [{ at, classId, id }]   – valgt underklasse pr. klasse (kun fremover)
// player.merchant    = [{ weekKey, offerId, at, price }] – køb hos købmanden (én pr. uge)
import { SUBCLASSES, SUBCLASS_LEVEL, subclassById } from '../config/subclasses.js';
import { SETS, gearById } from '../config/gear.js';
import { MERCHANT_POOL } from '../config/merchant.js';
import { cosmeticById } from '../config/cosmetics.js';
import { normalizePlayer, equippedAt, gearApplies, inventory } from './gear.js';
import { ownedCosmetics } from './chests.js';

const applies = (when, a) => !when || gearApplies({ bonus: { when } }, a);

/** Effekter (points/gold/material) for en aktivitet. label bruges på pointbonussen. */
export function effectsFor(effects, a, label, tag = {}) {
  const out = { points: [], goldPct: 0, mats: {} };
  for (const e of effects) {
    if (e.kind === 'points' && applies(e.when, a)) out.points.push({ label, pct: e.pct, ...tag });
    else if (e.kind === 'gold' && applies(e.when, a)) out.goldPct += e.pct;
    else if (e.kind === 'material') out.mats[e.material] = (out.mats[e.material] ?? 0) + e.pct;
  }
  return out;
}

// ---- Underklasser ----
/** Valgt underklasse for en klasse til tidspunktet t (eller null). */
export function subclassAt(player, classId, t) {
  let id = null;
  for (const e of [...normalizePlayer(player).subclassLog].sort((a, b) => a.at - b.at)) {
    if (e.at > t) break;
    if (e.classId === classId) id = e.id;
  }
  return id ? subclassById(id) : null;
}

/** Vælg (eller skift) underklasse for en klasse. Kræver niveau 15. Gælder fra nu af. */
export function chooseSubclass(player, classId, id, now, { level }) {
  const p = normalizePlayer(player);
  if (level < SUBCLASS_LEVEL) throw new Error(`Underklasser låses op på niveau ${SUBCLASS_LEVEL}`);
  if (!(SUBCLASSES[classId] ?? []).some((s) => s.id === id)) throw new Error('Den retning findes ikke for klassen');
  if (subclassAt(p, classId, now)?.id === id) throw new Error('Du har allerede valgt den');
  return { ...p, subclassLog: [...p.subclassLog, { at: now, classId, id }] };
}

/** Underklassens effekt på en tur (klassen er den, spilleren havde før turen). */
export function subclassEffects(a, classId, player) {
  const sc = subclassAt(player, classId, a.start);
  if (!sc) return null;
  return { ...effectsFor([sc.effect], a, `Underklasse: ${sc.name}`, { subclass: sc.id }), subclass: sc };
}

// ---- Udstyrssæt ----
/** Antal dele pr. sæt, der sidder på til tidspunktet t. */
export function setCounts(player, t) {
  const counts = {};
  for (const { gear } of Object.values(equippedAt(player, t))) if (gear?.set) counts[gear.set] = (counts[gear.set] ?? 0) + 1;
  return counts;
}

/** Fuldførte sæt til tidspunktet t. */
export const activeSets = (player, t) => SETS.filter((s) => (setCounts(player, t)[s.id] ?? 0) >= s.pieces);

/** Sætbonusser for en tur. */
export function setEffects(a, player) {
  const out = { points: [], goldPct: 0, mats: {} };
  for (const s of activeSets(player, a.start)) {
    const fx = effectsFor(s.effects, a, `Sæt: ${s.name}`, { set: s.id });
    out.points.push(...fx.points);
    out.goldPct += fx.goldPct;
    for (const [k, v] of Object.entries(fx.mats)) out.mats[k] = (out.mats[k] ?? 0) + v;
  }
  return out;
}

// ---- Den rejsende købmand ----
function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Ejer spilleren allerede varen (udstyr/kosmetik)? Kasser med materialer kan altid købes. */
function ownsOffer(o, player) {
  if (o.kind === 'gear') { const g = gearById(o.gearId); return !g?.consumable && inventory(player).some((x) => x.gearId === o.gearId); }
  if (o.kind === 'cosmetic') return ownedCosmetics(player).has(o.cosmeticId);
  return false;
}

/** Ugens vare – deterministisk ud fra ugenøglen; varer, spilleren ejer, springes over. */
export function merchantOffer(weekKey, player, pool = MERCHANT_POOL) {
  const start = hash(`købmand:${weekKey}`) % pool.length;
  for (let i = 0; i < pool.length; i++) {
    const o = pool[(start + i) % pool.length];
    if (!ownsOffer(o, normalizePlayer(player))) return o;
  }
  return pool[start];
}

/** Navn og ikon for en vare. */
export function offerInfo(o) {
  if (o.kind === 'gear') { const g = gearById(o.gearId); return { name: g.name, icon: g.icon, text: g.text, rarity: g.rarity }; }
  if (o.kind === 'cosmetic') { const c = cosmeticById(o.cosmeticId); return { name: c.name, icon: c.kind === 'title' ? '🏷️' : '🖼️', text: c.kind === 'title' ? 'Titel under dit navn' : 'Kortramme', rarity: c.rarity }; }
  return { name: o.name, icon: o.icon, text: 'Materialer', rarity: 'rare' };
}

/** Køb ugens vare (én gang pr. uge). */
export function buyFromMerchant(player, weekKey, now, { gold }) {
  const p = normalizePlayer(player);
  if (p.merchant.some((m) => m.weekKey === weekKey)) throw new Error('Købmanden er udsolgt – kom igen næste uge');
  const o = merchantOffer(weekKey, p);
  if (ownsOffer(o, p)) throw new Error('Du har den allerede');
  if (gold < o.price) throw new Error(`Mangler ${o.price - gold} guld`);
  const next = { ...p, merchant: [...p.merchant, { weekKey, offerId: o.id, at: now, price: o.price }] };
  if (o.kind === 'gear') next.purchases = [...p.purchases, { uid: `${o.gearId}-${now}`, gearId: o.gearId, at: now, price: 0, via: 'merchant' }];
  if (o.kind === 'cosmetic') next.cosmetics = [...p.cosmetics, { id: o.cosmeticId, at: now, price: 0, via: 'merchant' }];
  return next;
}

/** Guld brugt hos købmanden og materialer købt der (til regnskaberne). */
export const merchantGoldSpent = (player) => normalizePlayer(player).merchant.reduce((s, m) => s + (m.price ?? 0), 0);
export function merchantMaterials(player) {
  return normalizePlayer(player).merchant.map((m) => ({ m, o: MERCHANT_POOL.find((x) => x.id === m.offerId) }))
    .filter(({ o }) => o?.kind === 'materials').map(({ m, o }) => ({ at: m.at, mats: o.mats, label: `Købmanden: ${o.name}` }));
}

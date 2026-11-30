// Cykelværkstedet: cykler, komponenter, slid, service og cykel-mesterskab. Ren JS.
// Spilmotoren kalder simulateWorkshop() med aktiviteterne efter startdatoen; handlingerne nederst returnerer
// en ny spillertilstand (eller kaster en fejl med en dansk besked).
import { BOLT_EXCHANGE, BIKES, BIKE_COMPONENTS, UPGRADE_COST, SERVICE_COST, SHOE_SERVICE_COST, INDOOR_KMH, BIKE_MASTERY, BIKE_PAINTS, MAX_COMPONENT_LEVEL, bikeById, componentById } from '../config/bikes.js';
import { normalizePlayer, gearApplies, equippedAt } from './gear.js';
import { canAfford } from './materials.js';

const START_BIKE = BIKES.find((b) => b.start).id;

/** Km for en cykeltur (indendørs uden distance regnes om fra tiden). */
export function rideKm(a) {
  if (a.distance > 0) return a.distance / 1000;
  return a.subSport === 'indoor' ? ((a.duration ?? 0) / 3600) * INDOOR_KMH : 0;
}

/** Hvornår blev cyklen ejet? Startcyklen ejes altid. */
export function ownedAt(ws, bikeId) {
  if (bikeId === START_BIKE) return -Infinity;
  return ws.bikes.find((b) => b.id === bikeId)?.at ?? null;
}
const owns = (ws, bikeId, t) => { const at = ownedAt(ws, bikeId); return at != null && at <= t; };

/** Den aktive cykel til tidspunktet t. */
export function activeBikeAt(ws, t) {
  let bike = START_BIKE;
  for (const e of [...ws.active].sort((a, b) => a.at - b.at)) {
    if (e.at > t) break;
    if (owns(ws, e.bike, e.at)) bike = e.bike;
  }
  return bike;
}

/** Hvilken cykel kørte turen på? Strava-kobling → hometrainer (indendørs) → den aktive cykel. */
export function bikeFor(a, ws) {
  const linked = a.gearId != null ? ws.links?.[a.gearId] : null;
  if (linked && owns(ws, linked, a.start)) return linked;
  const trainer = BIKES.find((b) => b.indoor);
  if (a.subSport === 'indoor' && trainer && owns(ws, trainer.id, a.start)) return trainer.id;
  return activeBikeAt(ws, a.start);
}

/** Mesterskabsniveau ud fra XP. */
export function masteryLevel(xp, levels = BIKE_MASTERY.levels) {
  let level = 1;
  while (level < levels.length && xp >= levels[level]) level++;
  const next = levels[level] ?? null;
  return { level, xp, current: xp - levels[level - 1], needed: next == null ? null : next - levels[level - 1], max: next == null };
}

/** Effekten af en komponent på et niveau (halv, hvis slidt). */
export function componentValue(comp, level, worn = false) {
  const v = comp.effect.values[Math.min(MAX_COMPONENT_LEVEL, Math.max(1, level)) - 1] ?? 0;
  return worn ? v / 2 : v;
}

const key = (bike, comp) => `${bike}:${comp}`;

/**
 * Kør værkstedet igennem turene (kronologisk). Kun cykel- og løbeture efter startdatoen tæller.
 * Returnerer { byActivity: Map(id → effekter), bikes: [...], shoes: [...], strava: [...] }.
 * Effekter pr. tur: { bike, km, points: [{label,pct}], goldPct, mats: {}, energy, wornShoes: Set }
 */
export function simulateWorkshop(activities, player, now = Date.now()) {
  const p = normalizePlayer(player);
  const ws = p.workshop;
  const events = [
    ...ws.upgrades.map((u) => ({ ...u, kind: 'upgrade' })),
    ...ws.services.filter((s) => s.bike).map((s) => ({ ...s, kind: 'service' })),
  ].sort((a, b) => a.at - b.at);
  const level = new Map(); // bike:comp → niveau
  const since = new Map(); // bike:comp → km siden ny/service
  const bikeKm = new Map();
  const bikeXp = new Map();
  let ei = 0;
  const applyUntil = (t) => {
    while (ei < events.length && events[ei].at <= t) {
      const e = events[ei++];
      if (e.kind === 'upgrade') level.set(key(e.bike, e.comp), e.level);
      since.set(key(e.bike, e.comp), 0);
    }
  };
  // Løbesko: km siden køb eller service pr. uid.
  const purchases = new Map(p.purchases.map((x) => [x.uid, x]));
  const shoeServices = ws.services.filter((s) => s.uid);
  const shoeKm = new Map();
  const shoeReset = new Map();
  const byActivity = new Map();
  const stravaKm = new Map();

  for (const a of [...activities].sort((x, y) => x.start - y.start)) {
    if (a.sport === 'run') {
      const worn = new Set();
      for (const { uid, gear } of Object.values(equippedAt(p, a.start))) {
        if (!gear?.wearKm) continue;
        const lastService = shoeServices.filter((s) => s.uid === uid && s.at <= a.start).reduce((m, s) => Math.max(m, s.at), -Infinity);
        if (shoeReset.get(uid) !== lastService) { shoeReset.set(uid, lastService); if (lastService > -Infinity) shoeKm.set(uid, 0); }
        if ((shoeKm.get(uid) ?? 0) >= gear.wearKm) worn.add(uid);
        shoeKm.set(uid, (shoeKm.get(uid) ?? 0) + (a.distance ?? 0) / 1000);
      }
      if (worn.size) byActivity.set(a.id, { wornShoes: worn, points: [], goldPct: 0, mats: {}, energy: 0 });
      continue;
    }
    if (a.sport !== 'bike') continue;
    applyUntil(a.start);
    const bikeId = bikeFor(a, ws);
    const bike = bikeById(bikeId);
    const km = rideKm(a);
    if (a.gearId != null) stravaKm.set(a.gearId, (stravaKm.get(a.gearId) ?? 0) + km);
    const fx = { bike: bikeId, km, points: [], goldPct: 0, mats: {}, energy: 0, worn: [] };
    if (bike?.bonus && gearApplies(bike, a)) fx.points.push({ label: `Cykel: ${bike.name}`, pct: bike.bonus.pct, bikeBonus: true });
    let masteryPct = 0;
    for (const comp of BIKE_COMPONENTS) {
      const k = key(bikeId, comp.id);
      const lvl = level.get(k) ?? 1;
      const worn = comp.wearKm != null && (since.get(k) ?? 0) >= comp.wearKm;
      if (worn) fx.worn.push(comp.id);
      const v = componentValue(comp, lvl, worn);
      if (!v) continue;
      const e = comp.effect;
      if (e.when && !gearApplies({ bonus: { when: e.when } }, a)) continue;
      if (e.kind === 'points') fx.points.push({ label: `${comp.name} niv. ${lvl}${worn ? ' (slidt)' : ''}`, pct: v, component: comp.id });
      else if (e.kind === 'gold') fx.goldPct += v;
      else if (e.kind === 'material') fx.mats[e.material] = (fx.mats[e.material] ?? 0) + v;
      else if (e.kind === 'energy') fx.energy += v;
      else if (e.kind === 'mastery') masteryPct += v;
    }
    for (const comp of BIKE_COMPONENTS) since.set(key(bikeId, comp.id), (since.get(key(bikeId, comp.id)) ?? 0) + km);
    bikeKm.set(bikeId, (bikeKm.get(bikeId) ?? 0) + km);
    fx.xp = km * (1 + masteryPct);
    bikeXp.set(bikeId, (bikeXp.get(bikeId) ?? 0) + fx.xp);
    byActivity.set(a.id, fx);
  }
  applyUntil(now);

  const active = activeBikeAt(ws, now);
  const bikes = BIKES.map((b) => {
    const at = ownedAt(ws, b.id);
    const mastery = masteryLevel(Math.floor(bikeXp.get(b.id) ?? 0));
    return {
      bike: b, owned: at != null && at <= now, ownedAt: at, active: b.id === active, km: bikeKm.get(b.id) ?? 0, mastery,
      paint: ws.paint?.[b.id] ?? 'standard',
      components: BIKE_COMPONENTS.map((c) => {
        const k = key(b.id, c.id);
        const lvl = level.get(k) ?? 1;
        const km = since.get(k) ?? 0;
        const wear = c.wearKm ? Math.min(1, km / c.wearKm) : 0;
        return { comp: c, level: lvl, km, wear, worn: c.wearKm != null && km >= c.wearKm, value: componentValue(c, lvl, c.wearKm != null && km >= c.wearKm) };
      }),
    };
  });
  const shoes = p.purchases.filter((x) => x.gearId && purchases.get(x.uid)).map((x) => ({ uid: x.uid, km: shoeKm.get(x.uid) ?? 0, purchase: x }));
  const strava = [...stravaKm.entries()].map(([gearId, km]) => ({ gearId, km, bike: ws.links?.[gearId] ?? null })).sort((a, b) => b.km - a.km);
  return { byActivity, bikes, active, shoes, strava };
}

/** Slid på løbesko lige nu: [{ uid, gear, km, wear, worn }] for udstyr med wearKm i lageret. */
export function shoeWear(sim, inventory) {
  const km = new Map(sim.shoes.map((s) => [s.uid, s.km]));
  return inventory.filter((x) => x.gear?.wearKm).map((x) => {
    const k = km.get(x.uid) ?? 0;
    return { uid: x.uid, gear: x.gear, equipped: x.equipped, km: k, wear: Math.min(1, k / x.gear.wearKm), worn: k >= x.gear.wearKm };
  });
}

// ---- Priser og krav ----

/** Pris for at opgradere en komponent til næste niveau. */
export function upgradeCost(comp, toLevel) {
  if (toLevel < 2 || toLevel > MAX_COMPONENT_LEVEL) return null;
  const n = UPGRADE_COST.mats[toLevel];
  const mats = {};
  comp.mats.forEach((m, i) => { mats[m] = (mats[m] ?? 0) + (i === 0 ? n : Math.ceil(n / 2)); });
  return { gold: UPGRADE_COST.gold[toLevel], mats };
}

/** Pris for service (stiger med niveauet). */
export function serviceCost(level) {
  const mats = Object.fromEntries(Object.entries(SERVICE_COST.mats).map(([k, v]) => [k, SERVICE_COST.matsPerLevel ? v * level : v]));
  return { gold: SERVICE_COST.goldBase + SERVICE_COST.goldPerLevel * level, mats };
}

/** Hvorfor kan cyklen (ikke) låses op? ctx = { level, bikes (fra simulateWorkshop), areas: Set } */
export function bikeLockReason(bike, ctx) {
  const u = bike.unlock;
  if (!u) return null;
  if (u.level && (ctx.level ?? 0) < u.level) return `Kræver niveau ${u.level}`;
  for (const [id, lvl] of Object.entries(u.mastery ?? {})) {
    const m = ctx.bikes?.find((b) => b.bike.id === id)?.mastery.level ?? 1;
    if (m < lvl) return `Kræver ${bikeById(id).name}-mesterskab ${lvl}`;
  }
  if (u.area && !ctx.areas?.has(u.area)) return `Kræver området ${ctx.areaNames?.[u.area] ?? u.area}`;
  return null;
}

// ---- Handlinger ----
const ws = (p) => p.workshop;
const withWs = (p, patch) => ({ ...p, workshop: { ...p.workshop, ...patch } });

/** Køb (lås op) en cykel for guld. ctx = { gold, level, bikes, areas } */
export function buyBike(player, bikeId, now, ctx) {
  const p = normalizePlayer(player);
  const bike = bikeById(bikeId);
  if (!bike) throw new Error('Ukendt cykel');
  if (ownedAt(ws(p), bikeId) != null) throw new Error('Du har den allerede');
  const lock = bikeLockReason(bike, ctx);
  if (lock) throw new Error(lock);
  if (ctx.gold < bike.price) throw new Error(`Mangler ${bike.price - ctx.gold} guld`);
  return withWs(p, { bikes: [...ws(p).bikes, { id: bikeId, at: now, price: bike.price }] });
}

export function setActiveBike(player, bikeId, now) {
  const p = normalizePlayer(player);
  if (ownedAt(ws(p), bikeId) == null) throw new Error('Du ejer ikke den cykel');
  return withWs(p, { active: [...ws(p).active, { at: now, bike: bikeId }] });
}

/** Opgradér en komponent ét niveau. ctx = { gold, materials, bikes } */
export function upgradeComponent(player, bikeId, compId, now, ctx) {
  const p = normalizePlayer(player);
  if (ownedAt(ws(p), bikeId) == null) throw new Error('Du ejer ikke den cykel');
  const comp = componentById(compId);
  if (!comp) throw new Error('Ukendt komponent');
  const cur = ctx.bikes?.find((b) => b.bike.id === bikeId)?.components.find((c) => c.comp.id === compId)?.level ?? 1;
  if (cur >= MAX_COMPONENT_LEVEL) throw new Error('Komponenten er på maks-niveau');
  const cost = upgradeCost(comp, cur + 1);
  const ok = canAfford(cost, ctx);
  if (!ok.ok) throw new Error(ok.reason);
  return withWs(p, { upgrades: [...ws(p).upgrades, { at: now, bike: bikeId, comp: compId, level: cur + 1, cost }] });
}

/** Servicér en slidt cykelkomponent (nulstiller slid). */
export function serviceComponent(player, bikeId, compId, now, ctx) {
  const p = normalizePlayer(player);
  const c = ctx.bikes?.find((b) => b.bike.id === bikeId)?.components.find((x) => x.comp.id === compId);
  if (!c || !c.comp.wearKm) throw new Error('Komponenten slides ikke');
  if (c.km <= 0) throw new Error('Komponenten er som ny');
  const cost = serviceCost(c.level);
  const ok = canAfford(cost, ctx);
  if (!ok.ok) throw new Error(ok.reason);
  return withWs(p, { services: [...ws(p).services, { at: now, bike: bikeId, comp: compId, cost }] });
}

/** Servicér løbesko (nye såler). ctx = { gold, materials, shoes: shoeWear(...) } */
export function serviceShoes(player, uid, now, ctx) {
  const p = normalizePlayer(player);
  const s = ctx.shoes?.find((x) => x.uid === uid);
  if (!s) throw new Error('Skoene findes ikke i dit lager');
  if (s.km <= 0) throw new Error('Skoene er som nye');
  const cost = SHOE_SERVICE_COST;
  const ok = canAfford(cost, ctx);
  if (!ok.ok) throw new Error(ok.reason);
  return withWs(p, { services: [...ws(p).services, { at: now, uid, cost: { gold: cost.gold, mats: { ...cost.mats } } }] });
}

/** Kobl en Strava-cykel (gear_id) til en cykel i værkstedet (null fjerner koblingen). Gælder alle ture med det gear. */
export function linkStravaGear(player, gearId, bikeId) {
  const p = normalizePlayer(player);
  if (bikeId && ownedAt(ws(p), bikeId) == null) throw new Error('Du ejer ikke den cykel');
  const links = { ...ws(p).links };
  if (bikeId) links[gearId] = bikeId; else delete links[gearId];
  return withWs(p, { links });
}

/** Vælg lak (kræver cyklens mesterskabsniveau). */
export function setPaint(player, bikeId, paintId, ctx) {
  const p = normalizePlayer(player);
  const paint = BIKE_PAINTS.find((x) => x.id === paintId);
  if (!paint) throw new Error('Ukendt lak');
  const lvl = ctx.bikes?.find((b) => b.bike.id === bikeId)?.mastery.level ?? 1;
  if (lvl < paint.level) throw new Error(`Kræver mesterskab ${paint.level}`);
  return withWs(p, { paint: { ...ws(p).paint, [bikeId]: paintId } });
}

/** Pris i guld for at veksle et antal bolte. */
export const exchangeCost = (bolte) => Math.max(0, Math.round(bolte)) * BOLT_EXCHANGE.goldPerBolt;

/** Veksl guld til bolte (dårlig kurs fra config). */
export function exchangeBolts(player, bolte, now, { gold }) {
  const p = normalizePlayer(player);
  const n = Math.round(bolte);
  if (!(n > 0)) throw new Error('Vælg et antal bolte');
  const price = exchangeCost(n);
  if (gold < price) throw new Error(`Mangler ${price - gold} guld`);
  return withWs(p, { exchanges: [...(ws(p).exchanges ?? []), { at: now, bolte: n, gold: price }] });
}

/** Bolte købt ved veksling (til materialeregnskabet). */
export const exchangedBolts = (player) => (normalizePlayer(player).workshop.exchanges ?? []).map((x) => ({ at: x.at, mats: { bolte: x.bolte }, label: `Veksling: ${x.bolte} bolte` }));

/** Guld brugt i værkstedet (cykler, opgraderinger, service og veksling). */
export function workshopGoldSpent(player) {
  const w = normalizePlayer(player).workshop;
  return w.bikes.reduce((s, b) => s + (b.price ?? 0), 0) + [...w.upgrades, ...w.services].reduce((s, x) => s + (x.cost?.gold ?? 0), 0)
    + (w.exchanges ?? []).reduce((s, x) => s + (x.gold ?? 0), 0);
}

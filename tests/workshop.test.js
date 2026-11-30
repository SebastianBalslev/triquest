import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { simulateWorkshop, upgradeCost, serviceCost, buyBike, setActiveBike, upgradeComponent, serviceComponent, serviceShoes, linkStravaGear, setPaint, bikeFor, masteryLevel, rideKm, bikeLockReason, shoeWear } from '../src/game/workshop.js';
import { BIKES, BIKE_COMPONENTS, componentById, bikeById } from '../src/config/bikes.js';
import { GEAR_CAP } from '../src/config/gear.js';
import { EMPTY_PLAYER, normalizePlayer, buy, equip, inventory } from '../src/game/gear.js';
import { computeGame } from '../src/game/engine.js';

const ride = (o = {}) => ({ ...act({ sport: 'bike', subSport: 'road', distance: 50000, duration: 6000, ...o }), ...(o.gearId ? { gearId: o.gearId } : {}) });
const bikeOf = (sim, id) => sim.bikes.find((b) => b.bike.id === id);
const compOf = (sim, bike, comp) => bikeOf(sim, bike).components.find((c) => c.comp.id === comp);
const ALL = new Set(['vadehavet', 'skovene', 'alperne', 'vulkanoeen', 'kona']);
const rich = (sim, extra = {}) => ({ gold: 100000, materials: { bolte: 9999, kulfiber: 9999, aero: 9999, gummi: 9999, neopren: 9999, kildevand: 9999 }, level: 30, bikes: sim.bikes, ...extra });

test('slid: drivlinjen slides efter 3.000 km og giver halv effekt, indtil den serviceres', () => {
  let p = normalizePlayer(null);
  // Drivlinje niveau 3 (+30 % bolte)
  const sim0 = simulateWorkshop([], p, T0);
  p = upgradeComponent(p, 'landevej', 'drivlinje', T0 - 2, rich(sim0));
  p = upgradeComponent(p, 'landevej', 'drivlinje', T0 - 1, rich(simulateWorkshop([], p, T0)));
  const rides = Array.from({ length: 31 }, (_, i) => ride({ id: `r${i}`, start: T0 + i * DAYMS, distance: 100000 }));
  const sim = simulateWorkshop(rides, p, T0 + 40 * DAYMS);
  assert.equal(sim.byActivity.get('r0').mats.bolte, 0.3);
  assert.equal(sim.byActivity.get('r29').mats.bolte, 0.3); // 2.900 km før turen
  assert.equal(sim.byActivity.get('r30').mats.bolte, 0.15, 'slidt efter 3.000 km → halv effekt');
  assert.deepEqual(sim.byActivity.get('r30').worn, ['drivlinje']);
  const c = compOf(sim, 'landevej', 'drivlinje');
  assert.equal(c.worn, true);
  assert.equal(c.wear, 1);
  // Service nulstiller slid fra det tidspunkt (kun fremover)
  const p2 = serviceComponent(p, 'landevej', 'drivlinje', T0 + 35 * DAYMS, rich(sim));
  const later = [...rides, ride({ id: 'efter', start: T0 + 36 * DAYMS })];
  const sim2 = simulateWorkshop(later, p2, T0 + 40 * DAYMS);
  assert.equal(sim2.byActivity.get('r30').mats.bolte, 0.15, 'tidligere ture ændres ikke');
  assert.equal(sim2.byActivity.get('efter').mats.bolte, 0.3);
  assert.equal(compOf(sim2, 'landevej', 'drivlinje').km, 50);
  assert.deepEqual(p2.workshop.services.at(-1).cost, serviceCost(3));
});

test('opgraderingspriser stiger og kræver guld + materialer', () => {
  const drive = componentById('drivlinje');
  const costs = [2, 3, 4, 5].map((l) => upgradeCost(drive, l));
  assert.deepEqual(costs.map((c) => c.mats.bolte), [40, 90, 180, 320]);
  assert.deepEqual(costs[0], { gold: 150, mats: { bolte: 40 } });
  assert.ok(costs.every((c, i) => i === 0 || (c.gold > costs[i - 1].gold && c.mats.bolte > costs[i - 1].mats.bolte)));
  assert.deepEqual(upgradeCost(componentById('stel'), 2), { gold: 150, mats: { kulfiber: 40, bolte: 20 } });
  assert.equal(upgradeCost(drive, 6), null);
  const sim = simulateWorkshop([], null, T0);
  assert.throws(() => upgradeComponent(null, 'landevej', 'drivlinje', T0, rich(sim, { gold: 100 })), /Mangler 50 guld/);
  assert.throws(() => upgradeComponent(null, 'landevej', 'drivlinje', T0, rich(sim, { materials: { bolte: 5 } })), /Mangler 35 bolte/);
  assert.throws(() => upgradeComponent(null, 'gravel', 'drivlinje', T0, rich(sim)), /ejer ikke/);
  assert.ok(serviceCost(4).gold > serviceCost(1).gold);
});

test('cykler låses op efter krav i config, og kun én er aktiv ad gangen', () => {
  const sim = simulateWorkshop([], null, T0);
  const gravel = bikeById('gravel');
  assert.match(bikeLockReason(gravel, { level: 3, bikes: sim.bikes }), /niveau 6/);
  assert.match(bikeLockReason(gravel, { level: 9, bikes: sim.bikes }), /mesterskab 3/);
  assert.match(bikeLockReason(gravel, { level: 9, bikes: simulateWorkshop([ride({ distance: 9e6 })], null, T0 + 1).bikes, areas: new Set(['vadehavet']), areaNames: { skovene: 'Skovene' } }), /området Skovene/);
  assert.throws(() => buyBike(null, 'gravel', T0, { gold: 5000, level: 9, areas: ALL, bikes: sim.bikes }), /mesterskab/);
  // Mesterskab: 260 km på landevejscyklen → niveau 3
  const rides = [ride({ id: 'a', start: T0, distance: 130000 }), ride({ id: 'b', start: T0 + DAYMS, distance: 130000 })];
  const sim2 = simulateWorkshop(rides, null, T0 + 2 * DAYMS);
  assert.equal(bikeOf(sim2, 'landevej').mastery.level, 3);
  let p = buyBike(null, 'gravel', T0 + 2 * DAYMS, { gold: 900, level: 6, areas: ALL, bikes: sim2.bikes });
  assert.throws(() => buyBike(p, 'gravel', T0 + 3 * DAYMS, { gold: 900, level: 6, areas: ALL, bikes: sim2.bikes }), /allerede/);
  p = setActiveBike(p, 'gravel', T0 + 3 * DAYMS);
  const w = normalizePlayer(p).workshop;
  assert.equal(bikeFor({ sport: 'bike', start: T0 + 2.5 * DAYMS }, w), 'landevej', 'før skiftet');
  assert.equal(bikeFor({ sport: 'bike', start: T0 + 4 * DAYMS }, w), 'gravel');
  // Gravelcyklens bonus gælder kun på grus
  const s3 = simulateWorkshop([ride({ id: 'g', start: T0 + 4 * DAYMS, subSport: 'gravel' }), ride({ id: 'v', start: T0 + 5 * DAYMS })], p, T0 + 6 * DAYMS);
  assert.deepEqual(s3.byActivity.get('g').points.filter((x) => x.bikeBonus).map((x) => x.pct), [0.1]);
  assert.equal(s3.byActivity.get('v').points.filter((x) => x.bikeBonus).length, 0);
});

test('indendørs ture går automatisk til hometraineren; Strava-kobling går forrest', () => {
  let p = buyBike(null, 'smart', T0, { gold: 2000, level: 5, areas: ALL, bikes: simulateWorkshop([], null, T0).bikes });
  p = buyBike(p, 'tt', T0, { gold: 2000, level: 10, areas: ALL, bikes: simulateWorkshop([ride({ distance: 1000000 })], null, T0 + 1).bikes });
  p = linkStravaGear(p, 'b42', 'tt');
  const w = normalizePlayer(p).workshop;
  assert.equal(bikeFor({ sport: 'bike', subSport: 'indoor', start: T0 + 1 }, w), 'smart');
  assert.equal(bikeFor({ sport: 'bike', subSport: 'road', start: T0 + 1 }, w), 'landevej');
  assert.equal(bikeFor({ sport: 'bike', subSport: 'road', gearId: 'b42', start: T0 + 1 }, w), 'tt');
  assert.equal(bikeFor({ sport: 'bike', subSport: 'indoor', start: T0 - 1 }, w), 'landevej', 'ikke ejet endnu');
  // Indendørs uden distance regnes om fra tiden
  assert.equal(rideKm({ distance: 0, duration: 3600, subSport: 'indoor' }), 28);
  const sim = simulateWorkshop([ride({ id: 's1', start: T0 + DAYMS, gearId: 'b42', distance: 40000 })], p, T0 + 2 * DAYMS);
  assert.deepEqual(sim.strava, [{ gearId: 'b42', km: 40, bike: 'tt' }]);
  assert.equal(bikeOf(sim, 'tt').km, 40);
  assert.equal(normalizePlayer(linkStravaGear(p, 'b42', null)).workshop.links.b42, undefined);
});

test('lak kræver cyklens mesterskab; mesterskabsniveauer', () => {
  assert.equal(masteryLevel(0).level, 1);
  assert.equal(masteryLevel(100).level, 2);
  assert.equal(masteryLevel(99999).max, true);
  const sim = simulateWorkshop([], null, T0);
  assert.throws(() => setPaint(null, 'landevej', 'guld', { bikes: sim.bikes }), /mesterskab 7/);
  assert.equal(setPaint(null, 'landevej', 'standard', { bikes: sim.bikes }).workshop.paint.landevej, 'standard');
});

test('løbesko slides efter ca. 700 km (halv bonus) og kan få nye såler', () => {
  let p = buy(EMPTY_PLAYER, 'loebesko', T0 - 10, { gold: 1000, level: 1, badges: new Set(), player: EMPTY_PLAYER });
  const uid = p.purchases[0].uid;
  p = equip(p, uid, T0 - 5);
  const runs = Array.from({ length: 36 }, (_, i) => act({ id: `l${i}`, sport: 'run', distance: 20000, start: T0 + i * DAYMS }));
  const sim = simulateWorkshop(runs, p, T0 + 40 * DAYMS);
  assert.equal(sim.byActivity.get('l34')?.wornShoes, undefined); // 680 km før turen
  assert.ok(sim.byActivity.get('l35').wornShoes.has(uid));
  const wear = shoeWear(sim, inventory(p, T0 + 40 * DAYMS));
  assert.equal(wear[0].worn, true);
  const g = computeGame(runs, { raceDate: T0 + 200 * DAYMS, createdAt: T0 - DAYMS }, T0 + 40 * DAYMS, { player: p });
  const shoe = (id) => g.activityCards.find((c) => c.id === id).bonuses.find((b) => b.gear === 'loebesko');
  assert.equal(shoe('l0').pct, 0.03);
  assert.equal(shoe('l35').pct, 0.015);
  assert.match(shoe('l35').label, /slidt/);
  const p2 = serviceShoes(p, uid, T0 + 35 * DAYMS - 1, { gold: 100, materials: { gummi: 40 }, shoes: wear });
  const sim2 = simulateWorkshop(runs, p2, T0 + 40 * DAYMS);
  assert.equal(sim2.byActivity.get('l35')?.wornShoes, undefined, 'nye såler før turen');
  assert.throws(() => serviceShoes(p, uid, T0, { gold: 10, materials: {}, shoes: wear }), /Mangler/);
});

test('motoren: cykel og dele deler GEAR_CAP med udstyr; kun ture efter startdatoen; guld fra stellet', () => {
  let p = EMPTY_PLAYER;
  for (const id of ['aerohjelm', 'trisuit', 'cykelsko', 'gps-ur']) {
    p = buy(p, id, T0 - 100, { gold: 99999, level: 30, badges: new Set(), player: p });
    p = equip(p, p.purchases.at(-1).uid, T0 - 90);
  }
  const sim0 = simulateWorkshop([], p, T0);
  p = buyBike(p, 'tt', T0 - 80, { gold: 99999, level: 30, areas: ALL, bikes: simulateWorkshop([ride({ distance: 9e6 })], p, T0).bikes });
  p = setActiveBike(p, 'tt', T0 - 70);
  for (let l = 2; l <= 5; l++) p = upgradeComponent(p, 'tt', 'stel', T0 - 60 + l, rich(simulateWorkshop([], p, T0)));
  const flat = (o) => ride({ distance: 60000, duration: 6000, ascent: 100, ...o });
  const acts = [flat({ id: 'old', start: T0 - 10 * DAYMS }), flat({ id: 'new', start: T0 + DAYMS })];
  const g = computeGame(acts, { raceDate: T0 + 200 * DAYMS, createdAt: T0 }, T0 + 2 * DAYMS, { player: p });
  const card = g.activityCards.find((c) => c.id === 'new');
  const gearLike = card.bonuses.filter((b) => b.gear || b.bikeBonus || b.component);
  const sum = gearLike.reduce((s, b) => s + b.pct, 0);
  assert.ok(Math.abs(sum - GEAR_CAP) < 1e-9, `samlet ${sum}`); // 6+6+6+7+10 = 35 % → 30 %
  assert.equal(card.bike, 'tt');
  assert.equal(card.goldPct, 0.2);
  const goldLine = g.gold.ledger.find((l) => l.kind === 'card' && l.at === card.start);
  assert.equal(goldLine.amount, Math.floor(card.points * 0.1 * 1.2));
  // Forhistorien tæller ikke på cyklen
  assert.equal(g.workshop.bikes.find((b) => b.bike.id === 'tt').km, 60);
  assert.equal(g.activityCards.find((c) => c.id === 'old').bike, null);
  // Værkstedet koster guld og materialer
  assert.ok(g.gold.spent >= 1500 + 150 + 350 + 700 + 1400);
  assert.ok(g.materials.spent.kulfiber > 0);
});

test('sadlen giver energi efter lange ture; gamle gemte spil uden værksted og med fjernet cykeludstyr virker', () => {
  let p = normalizePlayer(null);
  for (let l = 2; l <= 3; l++) p = upgradeComponent(p, 'landevej', 'sadel', T0 - 10 + l, rich(simulateWorkshop([], p, T0)));
  const sim = simulateWorkshop([ride({ id: 'lang', start: T0, duration: 7200 }), ride({ id: 'kort', start: T0 + DAYMS, duration: 3000 })], p, T0 + 2 * DAYMS);
  assert.equal(sim.byActivity.get('lang').energy, componentById('sadel').effect.values[2]); // niveau 3
  assert.equal(sim.byActivity.get('kort').energy, 0);
  // Gammelt gemt spil: købt "Kulfiberhjul" (fjernet fra butikken) refunderes, og intet værksted gemt
  const old = { purchases: [{ uid: 'kulfiberhjul-1', gearId: 'kulfiberhjul', at: T0 - DAYMS, price: 900, via: 'shop' }], equipLog: [{ at: T0 - DAYMS, slot: 'bike', uid: 'kulfiberhjul-1' }] };
  const g = computeGame([ride({ start: T0 })], { raceDate: T0 + 100 * DAYMS, createdAt: T0 - 2 * DAYMS }, T0 + DAYMS, { player: old });
  assert.equal(g.gold.spent, 0, 'refunderet');
  assert.equal(g.gear.inventory.length, 0);
  assert.equal(g.workshop.active, 'landevej');
  assert.equal(g.workshop.bikes.filter((b) => b.owned).length, 1);
  assert.equal(BIKES.filter((b) => b.start).length, 1);
  assert.equal(BIKE_COMPONENTS.length, 7);
});

test('veksling af guld til bolte med en dårlig kurs fra config', async () => {
  const { exchangeBolts, exchangeCost } = await import('../src/game/workshop.js');
  const { BOLT_EXCHANGE } = await import('../src/config/bikes.js');
  assert.equal(BOLT_EXCHANGE.goldPerBolt, 10);
  assert.equal(exchangeCost(25), 250);
  assert.throws(() => exchangeBolts(null, 50, T0, { gold: 100 }), /Mangler 400 guld/);
  assert.throws(() => exchangeBolts(null, 0, T0, { gold: 100 }), /antal/);
  const p = exchangeBolts(null, 30, T0, { gold: 1000 });
  const g = computeGame([], { raceDate: T0 + 100 * DAYMS, createdAt: T0 - DAYMS }, T0 + 1, { player: p });
  assert.equal(g.materials.balance.bolte, 30);
  assert.equal(g.gold.spent, 300);
  // Det 2. materiale beholder sin pris
  assert.deepEqual(upgradeCost(componentById('stel'), 2).mats, { kulfiber: 40, bolte: 20 });
});

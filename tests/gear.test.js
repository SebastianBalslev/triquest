import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buy, canBuy, equip, unequip, useConsumable, smith, gearBonuses, equippedAt, inventory, priceFor, EMPTY_PLAYER, energyBoosts, gearApplies } from '../src/game/gear.js';
import { computeGold } from '../src/game/economy.js';
import { gearById, GEAR_CAP, gearPrice } from '../src/config/gear.js';
import { ECONOMY } from '../src/config/economy.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

const T = new Date(2026, 10, 10, 8).getTime();
const ctx = (gold, extra = {}) => ({ gold, level: 10, classId: 'rider', badges: new Set(['frostrune']), ...extra });

test('guld: andel af point plus bosser, badges og rekorder', () => {
  const g = computeGold({
    cards: [{ start: 1, points: 120 }, { start: 2, points: 85 }],
    bossHistory: [{ defeated: true, defeatedAt: 3, boss: { name: 'Isdragen' } }, { defeated: false, boss: { name: 'X' } }],
    badges: [{ earned: true, at: 4, name: 'Frostrune' }, { earned: false }],
    records: [{ start: 5, def: { label: '5 km' } }],
  }, EMPTY_PLAYER);
  assert.equal(g.earned, 12 + 8 + ECONOMY.boss + ECONOMY.badge + ECONOMY.record);
  assert.equal(g.spent, 0);
  assert.equal(g.balance, g.earned);
  assert.equal(g.ledger[0].kind, 'record', 'nyeste først');
});

test('guld: køb trækkes fra saldoen', () => {
  const player = buy(EMPTY_PLAYER, 'aerohjelm', T, ctx(1000));
  const g = computeGold({ cards: [{ start: 1, points: 10000 }] }, player);
  assert.equal(g.spent, gearPrice(gearById('aerohjelm')));
  assert.equal(g.balance, 1000 - 400);
});

test('køb: kræver nok guld, opfyldt krav og at man ikke har den i forvejen', () => {
  assert.equal(canBuy(gearById('aerohjelm'), { ...ctx(399), player: EMPTY_PLAYER }).ok, false);
  assert.match(canBuy(gearById('aerohjelm'), { ...ctx(399), player: EMPTY_PLAYER }).reason, /Mangler 1 guld/);
  assert.equal(canBuy(gearById('karbonsko'), { ...ctx(5000, { level: 3 }), player: EMPTY_PLAYER }).reason, 'Kræver niveau 8');
  assert.match(canBuy(gearById('svoemmefoedder'), { ...ctx(5000), player: EMPTY_PLAYER }).reason, /Hajen/);
  assert.match(canBuy(gearById('laurbaer'), { ...ctx(5000), player: EMPTY_PLAYER }).reason, /badget/);
  const p = buy(EMPTY_PLAYER, 'aerohjelm', T, ctx(1000));
  assert.equal(canBuy(gearById('aerohjelm'), { ...ctx(1000), player: p }).reason, 'Du har den allerede');
  assert.throws(() => buy(p, 'aerohjelm', T + 1, ctx(1000)), /allerede/);
  assert.equal(inventory(p).length, 1);
});

test('engangsudstyr kan købes flere gange og giver energi den dag, det bruges', () => {
  let p = buy(EMPTY_PLAYER, 'energigel', T, ctx(500));
  p = buy(p, 'energigel', T + 1, ctx(500));
  assert.equal(inventory(p).length, 2);
  p = useConsumable(p, p.purchases[0].uid, T + 2);
  assert.equal(inventory(p).length, 1);
  const boosts = energyBoosts(p);
  assert.equal([...boosts.values()][0], 15);
  assert.throws(() => equip(p, p.purchases[1].uid, T + 3), /Engangsudstyr/);
});

test('udstyr virker kun på ture efter, det blev taget på', () => {
  let p = buy(EMPTY_PLAYER, 'aerohjelm', T, ctx(1000));
  p = equip(p, p.purchases[0].uid, T + 1000);
  const before = { sport: 'bike', start: T, duration: 3600 };
  const after = { sport: 'bike', start: T + 2000, duration: 3600 };
  assert.equal(gearBonuses(before, p).length, 0);
  assert.deepEqual(gearBonuses(after, p).map((b) => b.pct), [0.06]);
  p = unequip(p, 'head', T + 5000);
  assert.equal(gearBonuses({ ...after, start: T + 6000 }, p).length, 0, 'taget af igen');
  assert.equal(Object.keys(equippedAt(p, T + 3000)).length, 1);
});

test('udstyrsbetingelser: sportsgren, åbent vand, zone, kulde og tid på dagen', () => {
  assert.ok(gearApplies(gearById('vaaddragt'), { sport: 'swim', subSport: 'openwater', start: T }));
  assert.ok(!gearApplies(gearById('vaaddragt'), { sport: 'swim', subSport: 'pool', start: T }));
  assert.ok(gearApplies(gearById('pulsur'), { sport: 'run', zone: 2, start: T }));
  assert.ok(!gearApplies(gearById('pulsur'), { sport: 'run', zone: 4, start: T }));
  assert.ok(gearApplies(gearById('vinterhue'), { sport: 'run', start: new Date(2026, 0, 5).getTime() }));
  assert.ok(!gearApplies(gearById('vinterhue'), { sport: 'swim', waterTemp: 16, start: new Date(2026, 0, 5).getTime() }), 'varmt vand er ikke koldt');
  assert.ok(gearApplies(gearById('pandelampe'), { sport: 'run', start: new Date(2026, 5, 5, 5, 30).getTime() }));
  assert.ok(!gearApplies(gearById('pandelampe'), { sport: 'run', start: new Date(2026, 5, 5, 12).getTime() }));
});

test('loft over den samlede udstyrsbonus', () => {
  // Cykel: Aerohjelm 6 + Trisuit 6 + Klikpedalsko 6 + Tidskørselscykel 15 + Multisport-ur 7 = 40 % → loft 30 %
  let p = EMPTY_PLAYER;
  for (const id of ['aerohjelm', 'trisuit', 'cykelsko', 'tt-cykel', 'gps-ur']) {
    p = buy(p, id, T, ctx(10000, { level: 20 }));
    p = equip(p, p.purchases.at(-1).uid, T + 1);
  }
  const b = gearBonuses({ sport: 'bike', start: T + 10, duration: 3600 }, p);
  const total = b.reduce((s, x) => s + x.pct, 0);
  assert.ok(Math.abs(total - GEAR_CAP) < 1e-9, `samlet ${total}`);
  assert.ok(b.some((x) => x.capped), 'mindst én bonus er beskåret');
});

test('smedjen: 3 almindelige kort → udstyr eller rabat, og kortene kan kun bruges én gang', () => {
  const cards = ['a', 'b', 'c', 'd'].map((id) => ({ id, type: 'activity', rarity: 'common' }));
  cards.push({ id: 'r', type: 'activity', rarity: 'rare' });
  const p = smith(EMPTY_PLAYER, ['a', 'b', 'c'], 'gear', T, { cards });
  assert.equal(p.purchases.length, 1);
  assert.equal(p.purchases[0].price, 0);
  assert.equal(p.purchases[0].via, 'smithy');
  assert.ok(['common', 'rare'].includes(gearById(p.purchases[0].gearId).rarity));
  assert.throws(() => smith(p, ['a', 'b', 'd'], 'gear', T + 1, { cards }), /allerede smedet/);
  assert.throws(() => smith(EMPTY_PLAYER, ['a', 'b', 'r'], 'gear', T, { cards }), /almindelige/);
  assert.throws(() => smith(EMPTY_PLAYER, ['a', 'b'], 'gear', T, { cards }), /præcis 3/);
  const c = smith(EMPTY_PLAYER, ['a', 'b', 'c'], 'coupon', T, { cards });
  assert.equal(c.coupons.length, 1);
  assert.equal(priceFor(gearById('aerohjelm'), c), 300, '25 % rabat');
  const bought = buy(c, 'aerohjelm', T + 1, ctx(300));
  assert.equal(bought.purchases[0].price, 300);
  assert.ok(bought.coupons[0].usedAt, 'kuponen er brugt');
  assert.equal(priceFor(gearById('aerohjelm'), bought), 400);
});

test('motoren: udstyr giver bonus på nye kort, men ændrer ikke gamle kort', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const settings = sampleSettings(now);
  const base = computeGame(acts, settings, now);
  const equipAt = now - 7 * 86400000;
  let p = buy(EMPTY_PLAYER, 'aerohjelm', equipAt, { ...ctx(base.gold.balance), level: base.points.level });
  p = equip(p, p.purchases[0].uid, equipAt);
  const withGear = computeGame(acts, settings, now, { player: p });
  const rides = (g, after) => g.activityCards.filter((c) => c.sport === 'bike' && (after ? c.start > equipAt : c.start < equipAt));
  assert.deepEqual(rides(withGear, false).map((c) => c.points), rides(base, false).map((c) => c.points), 'gamle kort uændrede');
  const newer = rides(withGear, true);
  assert.ok(newer.length > 0);
  assert.ok(newer.every((c) => c.bonuses.some((b) => b.label === 'Udstyr: Aerohjelm')));
  assert.equal(withGear.gold.spent, 400);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { chooseSubclass, subclassAt, subclassEffects, setCounts, activeSets, setEffects, merchantOffer, buyFromMerchant, offerInfo } from '../src/game/unlocks.js';
import { SUBCLASSES, SUBCLASS_LEVEL } from '../src/config/subclasses.js';
import { SETS, GEAR, GEAR_CAP, gearById } from '../src/config/gear.js';
import { MERCHANT_POOL } from '../src/config/merchant.js';
import { BADGES } from '../src/config/badges.js';
import { EMPTY_PLAYER, buy, equip, canBuy, lockReason, normalizePlayer } from '../src/game/gear.js';
import { rollChest } from '../src/game/chests.js';
import { computeGame } from '../src/game/engine.js';
import { evaluateBadges } from '../src/game/badges.js';

const settings = { raceDate: T0 + 200 * DAYMS, createdAt: T0 - DAYMS };
const shopCtx = (p, extra = {}) => ({ gold: 99999, level: 30, badges: new Set(), mastery: { swim: { level: 9 }, bike: { level: 9 }, run: { level: 9 } }, player: p, ...extra });

test('underklasser: to retninger pr. klasse, kræver niveau 15, kun fremover', () => {
  for (const list of Object.values(SUBCLASSES)) assert.equal(list.length, 2);
  assert.throws(() => chooseSubclass(null, 'shark', 'havhajen', T0, { level: SUBCLASS_LEVEL - 1 }), /niveau 15/);
  assert.throws(() => chooseSubclass(null, 'shark', 'klatreren', T0, { level: 20 }), /findes ikke/);
  let p = chooseSubclass(null, 'shark', 'havhajen', T0, { level: 20 });
  assert.throws(() => chooseSubclass(p, 'shark', 'havhajen', T0 + 1, { level: 20 }), /allerede/);
  p = chooseSubclass(p, 'shark', 'poolsprinteren', T0 + 10, { level: 20 });
  assert.equal(subclassAt(p, 'shark', T0 + 5).id, 'havhajen');
  assert.equal(subclassAt(p, 'shark', T0 + 11).id, 'poolsprinteren');
  assert.equal(subclassAt(p, 'shark', T0 - 1), null);
  const ow = { ...act({ sport: 'swim', subSport: 'openwater', start: T0 + 5 }) };
  assert.deepEqual(subclassEffects(ow, 'shark', p).points.map((x) => x.pct), [0.06]);
  assert.equal(subclassEffects(ow, 'rider', p), null, 'kun når man er klassen');
});

test('motoren: underklassens effekt gælder, når klassen før turen passer', () => {
  // 4 uger med mest svøm → Hajen
  const swims = Array.from({ length: 8 }, (_, i) => act({ id: `s${i}`, sport: 'swim', subSport: 'openwater', distance: 2000, duration: 3000, start: T0 + i * 2 * DAYMS }));
  const p = { subclassLog: [{ at: T0 - DAYMS, classId: 'shark', id: 'havhajen' }] };
  const g = computeGame(swims, settings, T0 + 20 * DAYMS, { player: p });
  const last = g.activityCards.at(-1);
  assert.equal(last.classId, 'shark');
  assert.ok(last.bonuses.some((b) => b.subclass === 'havhajen'));
});

test('udstyrssæt: 3 dele giver ekstra effekt og aura; færre giver intet', () => {
  for (const s of SETS) assert.ok(GEAR.filter((g) => g.set === s.id).length >= s.pieces, s.id);
  let p = EMPTY_PLAYER;
  for (const id of ['havhaette', 'havdragt']) { p = buy(p, id, T0, shopCtx(p)); p = equip(p, p.purchases.at(-1).uid, T0 + 1); }
  assert.equal(setCounts(p, T0 + 2).havet, 2);
  assert.equal(activeSets(p, T0 + 2).length, 0);
  p = buy(p, 'vaaddragt', T0, shopCtx(p));
  p = equip(p, p.purchases.at(-1).uid, T0 + 3);
  assert.deepEqual(activeSets(p, T0 + 4).map((s) => s.id), ['havet']);
  assert.equal(activeSets(p, T0 + 2.5).length, 0, 'kun fremover');
  const ow = act({ sport: 'swim', subSport: 'openwater', distance: 2000, start: T0 + 5 });
  const fx = setEffects(ow, p);
  assert.deepEqual(fx.points.map((x) => x.pct), [0.06]);
  assert.equal(fx.mats.neopren, 0.3);
  const g = computeGame([ow], settings, T0 + DAYMS, { player: p });
  assert.equal(g.sets.active[0].aura, '#38bdf8');
  const card = g.activityCards[0];
  assert.ok(card.bonuses.some((b) => b.set === 'havet'));
  const sum = card.bonuses.filter((b) => b.gear || b.set).reduce((s, b) => s + b.pct, 0);
  assert.ok(sum <= GEAR_CAP + 1e-9);
  assert.equal(g.materials.earned.neopren, Math.floor(2 * 5 * 1.3));
});

test('mesterskab låser udstyr op', () => {
  const g = gearById('aerodragt');
  assert.match(lockReason(g, { level: 30, badges: new Set(), mastery: { bike: { level: 2 } } }), /cykel-mesterskab 3/);
  assert.match(lockReason(g, { level: 30, badges: new Set(), mastery: { bike: { level: 3 } } }), /området/);
  assert.equal(lockReason(g, { level: 30, badges: new Set(), mastery: { bike: { level: 3 } }, areas: new Set(['vulkanoeen']) }), null);
});

test('hemmelige badges: juleaften, præcis 42,2 km, start kl. 00:00 og nytårsdag', () => {
  const secret = BADGES.filter((b) => b.secret).map((b) => b.id);
  assert.deepEqual(secret, ['juleaften', 'praecis-maraton', 'midnatsstart', 'nytaarsforsaet']);
  const acts = [
    act({ id: 'jul', start: new Date(2026, 11, 24, 10).getTime() }),
    act({ id: 'mar', distance: 42195, start: T0 }),
    act({ id: 'mid', start: new Date(2026, 9, 10, 0, 0, 30).getTime() }),
  ];
  const res = Object.fromEntries(evaluateBadges({ activities: acts, bricks: [], energyDays: [], cards: [], bossHistory: [], explorer: {} }).map((b) => [b.id, b]));
  assert.equal(res.juleaften.earned, true);
  assert.equal(res['praecis-maraton'].earned, true);
  assert.equal(res.midnatsstart.earned, true);
  assert.equal(res.nytaarsforsaet.earned, false);
  assert.equal(res.nytaarsforsaet.secret, true);
  const none = evaluateBadges({ activities: [act({ distance: 42300 })], bricks: [], energyDays: [], cards: [], bossHistory: [], explorer: {} });
  assert.equal(none.find((b) => b.id === 'praecis-maraton').earned, false);
});

test('den rejsende købmand: én vare pr. uge (deterministisk), kun én gang, ejede varer springes over', () => {
  const a = merchantOffer('2026-W45', null);
  assert.equal(merchantOffer('2026-W45', null).id, a.id, 'samme uge = samme vare');
  const weeks = Array.from({ length: 20 }, (_, i) => merchantOffer(`2026-W${10 + i}`, null).id);
  assert.ok(new Set(weeks).size >= 4, 'varen skifter mellem ugerne');
  // Find en uge med de gyldne sko
  const wk = Array.from({ length: 200 }, (_, i) => `2027-W${i}`).find((k) => merchantOffer(k, null).id === 'm-guldsko');
  let p = buyFromMerchant(null, wk, T0, { gold: 2000 });
  assert.equal(p.purchases[0].gearId, 'guldsko');
  assert.throws(() => buyFromMerchant(p, wk, T0 + 1, { gold: 9999 }), /udsolgt/);
  assert.notEqual(merchantOffer(wk, p).id, 'm-guldsko', 'ejet udstyr springes over');
  assert.throws(() => buyFromMerchant(null, wk, T0, { gold: 10 }), /Mangler/);
  // Købmandens varer findes ikke i butikken eller kister
  assert.equal(canBuy(gearById('guldsko'), shopCtx(EMPTY_PLAYER)).ok, false);
  for (let i = 0; i < 50; i++) {
    const r = rollChest({ id: `k${i}`, tier: 'epic' }, null, { u: 0.9 });
    if (r.kind === 'gear') assert.ok(!gearById(r.id).merchant);
  }
  assert.ok(MERCHANT_POOL.every((o) => offerInfo(o).name));
  // Guld trækkes fra, og en kasse materialer lægges til
  const wm = Array.from({ length: 200 }, (_, i) => `2027-W${i}`).find((k) => merchantOffer(k, null).id === 'm-kulfiber');
  const pm = buyFromMerchant(null, wm, T0, { gold: 1000 });
  const g = computeGame([], settings, T0 + 1, { player: pm });
  assert.equal(g.gold.spent, 500);
  assert.equal(g.materials.balance.kulfiber, 40);
});

test('gamle gemte spil uden de nye felter normaliseres uden tab', () => {
  const old = { purchases: [{ uid: 'kasket-1', gearId: 'kasket', at: T0 - 5, price: 150 }], equipLog: [], cosmetics: [], style: { color: null } };
  const p = normalizePlayer(old);
  assert.deepEqual(p.skillLog, []);
  assert.deepEqual(p.subclassLog, []);
  assert.deepEqual(p.merchant, []);
  assert.deepEqual(p.workshop.bikes, []);
  assert.equal(p.purchases.length, 1);
  const g = computeGame([act({ start: T0 })], settings, T0 + DAYMS, { player: old });
  assert.equal(g.gold.spent, 150);
  assert.equal(g.gear.inventory.length, 1);
});

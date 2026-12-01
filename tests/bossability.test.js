import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluateBoss, bossWeeks, chooseBoss, bossHp } from '../src/game/bosses.js';
import { BOSSES } from '../src/config/bosses.js';
import { startOfWeek, weekKey } from '../src/util/date.js';

const boss = (id) => BOSSES.find((b) => b.id === id);
const WS = new Date(2026, 10, 23).getTime(); // mandag
const at = (day, h = 8) => WS + day * 86400000 + h * 3600000;
const END = WS + 8 * 86400000;

test('Dybets Kraken heler 15 %, hvis du ikke svømmer i 3 dage', () => {
  const swim = (day, min, subSport = 'pool') => ({ id: `s${day}`, sport: 'swim', subSport, start: at(day), duration: min * 60 });
  // 40 min mandag, ingen svøm tir–tor (3 dage) → heler 15 % af 100 = 15 min; 30 min fredag
  const r = evaluateBoss(boss('kraken'), [swim(0, 40), swim(4, 30, 'openwater')], [], 1, { weekStart: WS, now: END });
  assert.equal(r.healed, 15);
  assert.equal(r.damage, 55);
  const noGap = evaluateBoss(boss('kraken'), [swim(0, 40), swim(2, 30), swim(4, 30, 'openwater')], [], 1, { weekStart: WS, now: END });
  assert.equal(noGap.healed, 0);
  assert.equal(noGap.damage, 100);
  assert.ok(noGap.defeated);
  assert.equal(boss('kraken').months, undefined, 'ingen månedsbegrænsning');
});

test('Odderen: svømmeture over 2 km gør dobbelt skade', () => {
  const o = boss('odderen');
  const r = evaluateBoss(o, [{ id: 'a', sport: 'swim', start: at(0), distance: 1500, duration: 1800 }, { id: 'b', sport: 'swim', start: at(2), distance: 2500, duration: 3000 }], [], 1, { weekStart: WS, now: END });
  assert.equal(r.damage, 1500 + 5000);
});

test('Dybets Kraken heler ikke for dagen i dag (den er ikke slut endnu)', () => {
  const r = evaluateBoss(boss('kraken'), [{ sport: 'swim', start: at(0), duration: 600 }], [], 1, { weekStart: WS, now: at(3, 7) });
  assert.equal(r.healed, 0, 'tir og ons er kun 2 afsluttede dage');
});

test('Pulsfyrsten tager kun skade af zone 4–5, og zone 5 tæller dobbelt', () => {
  const acts = [
    { sport: 'run', start: at(0), duration: 1200, zone: 4 },
    { sport: 'run', start: at(1), duration: 1200, zone: 5 },
    { sport: 'run', start: at(2), duration: 3600, zone: 2 },
  ];
  const r = evaluateBoss(boss('pulsfyrsten'), acts, [], 1, { weekStart: WS, now: END });
  assert.equal(r.damage, 20 + 40);
  assert.ok(r.defeated, '60 HP med skala 1');
});

test('Bakkekongens skjold absorberer de første 200 højdemeter', () => {
  const r = evaluateBoss(boss('bakkekongen'), [{ sport: 'bike', start: at(0), duration: 3600, ascent: 700 }], [], 1, { weekStart: WS, now: END });
  assert.equal(r.damage, 500);
});

test('Vadehavets Spøgelse: kun svøm på mindst 20 min tæller', () => {
  const acts = [{ sport: 'swim', subSport: 'openwater', start: at(0), duration: 600, distance: 500 }, { sport: 'swim', subSport: 'openwater', start: at(1), duration: 1500, distance: 1200 }];
  assert.equal(evaluateBoss(boss('vadehavet'), acts, [], 1, { weekStart: WS, now: END }).damage, 1200);
});

test('Zonemunken heler, når du træner hårdt', () => {
  const acts = [{ sport: 'run', start: at(0), duration: 3600, zone: 2 }, { sport: 'run', start: at(1), duration: 1800, zone: 4 }];
  const r = evaluateBoss(boss('zonemunken'), acts, [], 1, { weekStart: WS, now: END });
  assert.equal(r.damage, 45);
});

test('Morgentrolden: ture før kl. 6 tæller dobbelt', () => {
  const acts = [{ sport: 'run', start: at(0, 5), duration: 1800 }, { sport: 'run', start: at(1, 6), duration: 1800 }];
  assert.equal(evaluateBoss(boss('morgentrolden'), acts, [], 1, { weekStart: WS, now: END }).damage, 3);
});

test('Brickbjørnen: kun bricks på mindst 60 min tæller', () => {
  const b = (min, day) => ({ bike: { duration: (min - 20) * 60 }, run: { start: at(day), duration: 1200 } });
  assert.equal(evaluateBoss(boss('brickbjornen'), [], [b(45, 0), b(90, 2)], 1, { weekStart: WS, now: END }).damage, 1);
});

test('prestige giver +10 % HP pr. stjerne', () => {
  assert.equal(bossHp(boss('bakkekongen'), 1, 0), 1500);
  assert.equal(bossHp(boss('bakkekongen'), 1, 2), 1800);
});

test('ugeregler: gamle uger tæller alle 3, nye kun den valgte – ellers automatisk den med mest fremgang', () => {
  const acts = [
    { id: 'a', sport: 'run', start: at(-7), duration: 3600, zone: 2, ascent: 100 },
    { id: 'b', sport: 'run', start: at(0), duration: 3600, zone: 2, ascent: 100 },
    { id: 'c', sport: 'run', start: at(7), duration: 3600, zone: 2, ascent: 100 },
  ];
  const now = at(9);
  const weeks = bossWeeks(acts, [], { now, rulesFrom: WS, choices: {} });
  const [old, last, cur] = weeks;
  assert.equal(old.newRules, false);
  assert.ok(old.results.every((r) => r.counts), 'gammel uge: alle 3 tæller');
  assert.equal(last.newRules, true);
  assert.equal(last.auto, true);
  assert.equal(last.results.filter((r) => r.counts).length, 1, 'kun én tæller');
  const best = [...last.results].sort((a, b) => b.pct - a.pct)[0];
  assert.equal(last.chosenId, best.boss.id, 'automatisk: mest fremgang');
  assert.ok(cur.results.every((r) => !r.counts), 'denne uge uden valg: ingen tæller endnu');
  const pick = cur.results[2].boss.id;
  const chosen = bossWeeks(acts, [], { now, rulesFrom: WS, choices: { [cur.key]: { id: pick, at: now } } }).at(-1);
  assert.deepEqual(chosen.results.filter((r) => r.counts).map((r) => r.boss.id), [pick]);
});

test('vælg boss: kun ugens bosser og kun én gang', () => {
  const key = weekKey(WS);
  const c = chooseBoss({}, { key, offeredIds: ['kraken', 'bakkekongen'] }, 'kraken', 1);
  assert.deepEqual(c[key], { id: 'kraken', at: 1 });
  assert.throws(() => chooseBoss(c, { key, offeredIds: ['kraken'] }, 'kraken', 2), /allerede/);
  assert.throws(() => chooseBoss({}, { key, offeredIds: ['kraken'] }, 'odderen', 2), /ikke med/);
  assert.equal(startOfWeek(WS), WS);
});

test('alle bosser har replikker og en særevne med tekst', () => {
  for (const b of BOSSES) {
    assert.ok(b.quote?.start && b.quote?.half && b.quote?.defeat, b.id);
    assert.ok(b.ability?.type && b.ability?.text, b.id);
  }
});

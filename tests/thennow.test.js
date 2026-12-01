import { test } from 'node:test';
import assert from 'node:assert/strict';
import { efforts, pickThenNow, raceResult, windowSpeed, thenNowAll } from '../src/game/thennow.js';
import { THEN_NOW } from '../src/config/thennow.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { computeGame } from '../src/game/engine.js';
import { act, T0, DAYMS } from './helpers.js';

const WEEK = 7 * DAYMS;
const run5k = THEN_NOW.races.find((r) => r.id === 'run5k');
const bike20 = THEN_NOW.races.find((r) => r.id === 'bike20');
const run = (id, start, sec5k) => ({ ...act({ id, sport: 'run', start, distance: 8000 }), summary: { best: { dist: { 5000: sec5k } } } });

test('valg af "dengang" og "nu": bedste i de første 4 uger mod bedste senere', () => {
  const list = [
    { at: T0 + 2 * DAYMS, value: 1600 }, { at: T0 + 10 * DAYMS, value: 1550 }, // første 4 uger → bedste 1550
    { at: T0 + 6 * WEEK, value: 1500 }, { at: T0 + 9 * WEEK, value: 1480 }, { at: T0 + 10 * WEEK, value: 1490 },
  ];
  const tn = pickThenNow(list, run5k, T0);
  assert.deepEqual([tn.then.value, tn.then.week, tn.now.value, tn.now.week], [1550, 2, 1480, 10]);
  // Ingen tidlig præstation: den første bruges som dengang
  const late = pickThenNow([{ at: T0 + 6 * WEEK, value: 1500 }, { at: T0 + 8 * WEEK, value: 1450 }], run5k, T0);
  assert.deepEqual([late.then.value, late.now.value], [1500, 1450]);
  // Kun præstationer i de første uger: ikke nok data
  assert.equal(pickThenNow([{ at: T0 + DAYMS, value: 1600 }, { at: T0 + 2 * DAYMS, value: 1500 }], run5k, T0), null);
  assert.equal(pickThenNow([], run5k, T0), null);
  // Cykel: højere er bedre
  const b = pickThenNow([{ at: T0, value: 9 }, { at: T0 + 5 * WEEK, value: 10 }, { at: T0 + 6 * WEEK, value: 9.5 }], bike20, T0);
  assert.equal(b.now.value, 10);
});

test('præstationer kun efter spilstartdatoen og kun fra dataserier', () => {
  const acts = [run('gl', T0 - WEEK, 1400), run('a', T0 + DAYMS, 1600), { ...act({ id: 'u', sport: 'run', start: T0 + 2 * DAYMS, distance: 8000 }) }];
  assert.deepEqual(efforts(acts, run5k, T0).map((e) => e.activityId), ['a']);
  assert.equal(windowSpeed({ pwr: 250 }), THEN_NOW.powerToSpeed.refSpeed);
  assert.ok(windowSpeed({ pwr: 300, spd: 3 }) > 10, 'watt går forud for fart');
  assert.equal(windowSpeed({ spd: 9.2 }), 9.2);
});

test('forskel i meter og sekunder i kapløbet', () => {
  // 5 km: 25:00 mod 23:20 → nu vinder; dengang er nået 5000 × 1400/1500 = 4667 m
  const r = raceResult(run5k, { value: 1500 }, { value: 1400 });
  assert.deepEqual([r.winner, r.meters, r.seconds], ['now', 333, 100]);
  assert.ok(Math.abs(r.frac.then - 1400 / 1500) < 1e-9 && r.frac.now === 1);
  // Dengang var hurtigere
  assert.equal(raceResult(run5k, { value: 1400 }, { value: 1500 }).winner, 'then');
  assert.equal(raceResult(run5k, { value: 1400 }, { value: 1400 }).winner, 'tie');
  // 20 min: 9 m/s mod 10 m/s → 1200 m forskel; dengang skal bruge 133 sek. ekstra for at nå samme distance
  const b = raceResult(bike20, { value: 9 }, { value: 10 });
  assert.deepEqual([b.winner, b.meters, b.seconds], ['now', 1200, 133]);
  assert.equal(b.frac.then, 0.9);
});

test('motoren og "Siden sidst": kapløbet vises efter en ny rekord', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, createdAt: T0 - DAYMS };
  const acts = [run('a', T0 + DAYMS, 1600), run('b', T0 + 3 * WEEK, 1580), run('c', T0 + 7 * WEEK, 1540)];
  const g1 = computeGame(acts.slice(0, 2), settings, T0 + 4 * WEEK);
  assert.equal(g1.thenNow.find((t) => t.race.id === 'run5k').ready, false, 'kom tilbage om et par uger');
  const g2 = computeGame(acts, settings, T0 + 7 * WEEK + DAYMS);
  const t = g2.thenNow.find((x) => x.race.id === 'run5k');
  assert.deepEqual([t.ready, t.then.value, t.now.value, t.result.winner], [true, 1580, 1540, 'now']);
  const ev = diffEvents(makeSnapshot(g1), g2).find((e) => e.type === 'thenNow');
  assert.equal(ev.item.race.id, 'run5k');
  assert.equal(thenNowAll([], -Infinity).every((x) => !x.ready), true);
});

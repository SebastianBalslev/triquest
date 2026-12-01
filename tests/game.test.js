import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seasonFor } from '../src/game/seasons.js';
import { findBricks } from '../src/game/combos.js';
import { classifyDay, energyTimeline } from '../src/game/energy.js';
import { evaluateBoss, bossesForWeek, matchesFilter } from '../src/game/bosses.js';
import { BOSSES } from '../src/config/bosses.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities } from '../src/data/sample.js';
import { act, T0, DAYMS } from './helpers.js';

test('sæsoner ud fra uger til løbet', () => {
  const race = T0 + 200 * DAYMS;
  assert.equal(seasonFor(T0, race).id, 'base');
  assert.equal(seasonFor(race - 10 * 7 * DAYMS, race).id, 'build');
  assert.equal(seasonFor(race - 5 * 7 * DAYMS, race).id, 'peak');
  assert.equal(seasonFor(race - 10 * DAYMS, race).id, 'taper');
  assert.equal(seasonFor(race + 3 * DAYMS, race).id, 'base');
  assert.equal(seasonFor(T0, null).id, 'base');
});

test('brick: løb inden for 30 min efter cykelturen', () => {
  const bike = act({ id: 'b', sport: 'bike', start: T0, duration: 3600 });
  const run = act({ id: 'r', sport: 'run', start: T0 + 3600e3 + 10 * 60e3, duration: 1200 });
  const late = act({ id: 'r2', sport: 'run', start: T0 + 3600e3 + 45 * 60e3 });
  assert.equal(findBricks([bike, run]).length, 1);
  assert.equal(findBricks([bike, run])[0].gapMin, 10);
  assert.equal(findBricks([bike, late]).length, 0);
  assert.equal(findBricks([run, bike]).length, 1); // rækkefølgen i listen er ligegyldig
});

test('dagstyper til energi', () => {
  assert.equal(classifyDay([]), 'rest');
  assert.equal(classifyDay([{ raw: 40, zone: 1, duration: 1800 }]), 'easy');
  assert.equal(classifyDay([{ raw: 120, zone: 2, duration: 4800 }]), 'moderate');
  assert.equal(classifyDay([{ raw: 75, zone: 4, duration: 1800 }]), 'hard');
  assert.equal(classifyDay([{ raw: 250, zone: 2, duration: 10000 }]), 'hard');
});

test('3+ hårde dage i træk tømmer energien, hvile fylder den op', () => {
  const hard = (d) => ({ start: T0 + d * DAYMS, raw: 120, zone: 5, duration: 3600 });
  const days = energyTimeline([0, 1, 2, 3].map(hard), { until: T0 + 6 * DAYMS });
  assert.deepEqual(days.map((d) => d.type), ['hard', 'hard', 'hard', 'hard', 'rest', 'rest', 'rest']);
  assert.equal(days[2].hardStreak, 3);
  assert.ok(days[3].end <= 10, `energi efter 4 hårde dage: ${days[3].end}`);
  assert.ok(days[3].factor < 1, 'aktiviteter giver færre point, når man er træt');
  assert.ok(days[6].end > days[3].end + 50);
  assert.equal(days[0].factor, 1);
});

test('bossfilter og skade', () => {
  const kraken = BOSSES.find((b) => b.id === 'kraken');
  const open = act({ sport: 'swim', subSport: 'openwater', duration: 1800, waterTemp: 4 });
  const pool = act({ sport: 'swim', subSport: 'pool', duration: 1800, waterTemp: 27 });
  assert.ok(matchesFilter(open, kraken.filter) && matchesFilter(pool, kraken.filter), 'bassin og åbent vand tæller ens');
  assert.ok(!matchesFilter(act({ sport: 'run', duration: 1800 }), kraken.filter));
  const r = evaluateBoss(kraken, [open, pool, { ...open, id: 'x', start: open.start + 1 }, { ...pool, id: 'y', start: pool.start + 2 }], []);
  assert.equal(r.damage, 120);
  assert.ok(r.defeated);
  const lang = BOSSES.find((b) => b.id === 'langevej');
  const r2 = evaluateBoss(lang, [act({ duration: 3600 }), act({ duration: 7200 })], [], 1);
  assert.equal(r2.damage, 120); // kun den længste tæller
  assert.ok(!r2.defeated);
});

test('ugens bosser er deterministiske og respekterer måneder', () => {
  const july = new Date(2026, 6, 6).getTime();
  const a = bossesForWeek(july).map((b) => b.id);
  assert.deepEqual(a, bossesForWeek(july).map((b) => b.id));
  assert.equal(a.length, 3);
  assert.ok(BOSSES.every((b) => !b.months || b.months.every((m) => m >= 1 && m <= 12)));
});

test('motoren kører på eksempeldata og giver kort, klasse, sæson og badges', () => {
  const now = new Date(2026, 10, 29, 20, 0).getTime();
  const acts = generateSampleActivities(now);
  const g = computeGame(acts, { raceDistance: 'half', raceDate: new Date(2027, 5, 13).getTime(), maxHr: 188 }, now);
  assert.ok(g.activityCards.length > 50);
  assert.ok(g.comboCards.length >= 3, 'eksempeldata indeholder bricks');
  assert.ok(['shark', 'rider', 'gazelle', 'allrounder'].includes(g.class.id));
  assert.equal(g.season.id, 'base');
  const earned = g.badges.filter((b) => b.earned).map((b) => b.id);
  for (const id of ['boelgebryder', 'morgenfugl', 'bjerggeden']) assert.ok(earned.includes(id), `badge ${id}`);
  assert.ok(g.cards.some((c) => c.rarity === 'legendary'));
  assert.ok(g.cards.some((c) => c.rarity === 'common'));
  assert.ok(g.journey.stages.length > 10);
  assert.ok(g.points.total > 0);
  assert.equal(g.bosses.current.length, 3);
});

test('kortene har sæson, klasse og brick-markering', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const g = computeGame(generateSampleActivities(now), { raceDistance: 'half', raceDate: new Date(2027, 5, 13).getTime(), maxHr: 188 }, now);
  assert.ok(g.activityCards.every((c) => c.season && c.classId));
  assert.ok(g.activityCards.some((c) => c.isBrick));
});

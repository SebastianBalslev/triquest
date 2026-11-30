import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { weeklyHoursBefore, personalScale, scaleContract } from '../src/game/scaling.js';
import { PERSONAL_SCALE } from '../src/config/scaling.js';
import { CONTRACTS } from '../src/config/contracts.js';
import { contractById, contractProgress } from '../src/game/contracts.js';
import { computeGame } from '../src/game/engine.js';

const WEEK = 7 * DAYMS;
const settings = { raceDate: T0 + 200 * DAYMS, raceDistance: 'half', createdAt: T0 - 60 * DAYMS };

test('ugentlige timer de sidste 4 uger (kortere historik deles med færre uger)', () => {
  const acts = [act({ start: T0 - 3 * WEEK - 2 * DAYMS, duration: 3600 * 4 }), act({ start: T0 - WEEK, duration: 3600 * 4 }), act({ start: T0 + DAYMS, duration: 3600 * 9 })];
  assert.equal(weeklyHoursBefore(acts, T0), 2); // 8 t over 4 uger; turen efter T0 tæller ikke
  assert.equal(weeklyHoursBefore([act({ start: T0 - 3 * DAYMS, duration: 3600 * 5 })], T0), 5, 'kun 1 uges historik');
  assert.equal(weeklyHoursBefore([], T0), null);
});

test('skalaen holdes mellem gulv og loft', () => {
  const cfg = { floor: 0.35, ceiling: 1.5 };
  assert.equal(personalScale(7, cfg, 7), 1);
  assert.equal(personalScale(1, cfg, 7), 0.35);
  assert.equal(personalScale(30, cfg, 7), 1.5);
  assert.equal(personalScale(null, cfg), null);
  assert.equal(personalScale(7.5, { floor: 0.1, ceiling: 2, refHours: 7.5 }), 1, 'egen referencemængde pr. del');
});

test('kontraktkrav skaleres, og teksten følger med; hvilekontrakter skaleres ikke', () => {
  const swim = contractById('swim3');
  assert.deepEqual([scaleContract(swim, 0.5).goal.n, scaleContract(swim, 0.5).text], [2, 'Svøm 2 gange']);
  assert.deepEqual([scaleContract(swim, 1).goal.n, scaleContract(swim, 1).text], [3, 'Svøm 3 gange']);
  assert.equal(scaleContract(swim, 0.2).text, 'Svøm 1 gang');
  const ride = contractById('long-ride');
  assert.equal(scaleContract(ride, 1).text, 'Én cykeltur over 2,5 timer');
  assert.equal(scaleContract(ride, 0.6).goal.n, 90);
  assert.equal(scaleContract(ride, 0.6).text, 'Én cykeltur over 1,5 timer');
  assert.equal(scaleContract(contractById('hours6'), 1.2).text, '7 timer træning i ugen'); // 432 min → 7 timer
  assert.equal(scaleContract(contractById('hours6'), 1.2).goal.n, 420);
  assert.equal(scaleContract(contractById('rest2'), 0.5).goal.restDays, 2);
  for (const c of CONTRACTS) assert.ok(!/\{/.test(scaleContract(c, 0.8).text), `${c.id}: ${scaleContract(c, 0.8).text}`);
});

test('nye lette kontrakter kan klares med 3 pas om ugen', () => {
  const week = [0, 2, 5].map((d, i) => act({ id: `p${i}`, start: T0 + d * DAYMS, duration: 3000, zone: 2 }));
  for (const id of ['any3', 'mins150', 'long45']) {
    const c = contractById(id);
    assert.equal(c.tier, 'easy', id);
    assert.ok(contractProgress(scaleContract(c, 1), { activities: week.map((a) => ({ ...a, zone: 2 })), weekStart: T0, now: T0 + WEEK }).completed, id);
  }
});

test('motoren: mere træning før ugen giver bosser med mere liv og større kontraktkrav', () => {
  const block = (hoursPerWeek) => Array.from({ length: 4 }, (_, w) => [0, 2, 4].map((d) => act({ id: `h${hoursPerWeek}-${w}-${d}`, start: T0 - (4 - w) * WEEK + d * DAYMS, duration: (hoursPerWeek / 3) * 3600, distance: 10000 * hoursPerWeek / 3 }))).flat();
  const now = T0 + DAYMS;
  const low = computeGame(block(3), settings, now, { player: { bossRulesFrom: T0 - 100 * DAYMS } });
  const high = computeGame(block(12), settings, now, { player: { bossRulesFrom: T0 - 100 * DAYMS } });
  const lw = low.bosses.currentWeek, hw = high.bosses.currentWeek;
  assert.ok(Math.abs(lw.scale - 3 / PERSONAL_SCALE.boss.refHours) < 1e-9);
  assert.equal(hw.scale, Math.min(PERSONAL_SCALE.boss.ceiling, 12 / PERSONAL_SCALE.boss.refHours));
  const hp = (w, id) => w.results.find((r) => r.boss.id === id)?.hp;
  const scaled = lw.results.find((r) => r.boss.scale !== false);
  if (scaled) assert.ok(hp(hw, scaled.boss.id) > hp(lw, scaled.boss.id));
  assert.ok(low.contracts.scale < high.contracts.scale);
  assert.ok(low.contracts.offered.every((o) => !/\{/.test(o.contract.text)));
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeAttributes } from '../src/game/character.js';

const entry = (id, value, metric = 'time') => ({ def: { id }, entry: { value, metric } });

test('egenskaber bygges af data og holdes mellem 1 og 99', () => {
  const attrs = computeAttributes({
    load: { current: { chronicWeekly: 400 } },
    records: [entry('run-5k', 1500), entry('bike-20min', 220, 'pwr'), entry('swim-400', 400)],
    aerobic: { drift: { latest: { drift: 4 } }, run: { ef: [{ value: 1.2 }, { value: 1.32 }] } },
    activities: [{ duration: 7200 }, { sport: 'swim', waterTemp: 6, duration: 600 }],
  });
  const v = Object.fromEntries(attrs.map((a) => [a.id, a.value]));
  assert.equal(v.speed, 35); // (1800-1500)/8,5
  assert.equal(v.power, 49); // (220-100)/2,45
  assert.equal(v.water, 36); // (480-400)/2,2
  assert.equal(v.heart, 64); // 30 + 6×4 + 10 % × 100
  assert.ok(attrs.every((a) => a.value >= 1 && a.value <= 99));
});

test('uden data er egenskaberne 1, og prøvelser lægger niveauer oveni', () => {
  const attrs = computeAttributes({ load: { current: { chronicWeekly: 0 } }, records: [], aerobic: null, activities: [], trialBonus: { speed: 5 } });
  const speed = attrs.find((a) => a.id === 'speed');
  assert.equal(speed.base, 1);
  assert.equal(speed.bonus, 5);
  assert.equal(speed.value, 6);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { energyTimeline, hardDayThreshold, easyDayThreshold, classifyDay } from '../src/game/energy.js';
import { ENERGY } from '../src/config/game.js';

const DAY = 86400000;
const T0 = new Date(2026, 2, 2, 8).getTime();
const day = (i, raw, zone = 2) => ({ id: `d${i}`, start: T0 + i * DAY, duration: 3600, raw, zone });

test('grænsen for en hård dag følger spillerens eget gennemsnit, men aldrig under gulvet', () => {
  assert.equal(hardDayThreshold(null), ENERGY.hardDayRaw);
  assert.equal(hardDayThreshold(100), ENERGY.hardDayRaw, 'lav volumen: gulvet gælder (ingen ekstra straf)');
  assert.equal(hardDayThreshold(300), 300 * ENERGY.hardDayFactor);
  assert.equal(classifyDay([day(0, 300)], 480), 'moderate');
  assert.equal(classifyDay([day(0, 300)]), 'hard', 'med det faste gulv ville dagen være hård');
  assert.equal(classifyDay([day(0, 100, 4)], 999), 'hard', 'hårde intervaller (zone 4 i 20 min) er stadig hårde');
});

test('en atlet med stor volumen straffes ikke for normal træning – en ekstra stor dag er stadig hård', () => {
  // 4 uger med stor volumen hver dag (skiftevis 400 og 150 råpoint, alt i zone 2 – gennemsnit 275)
  const acts = Array.from({ length: 28 }, (_, i) => day(i, i % 2 ? 150 : 400));
  const days = energyTimeline(acts, { until: T0 + 27 * DAY });
  const late = days.slice(14);
  assert.ok(late.every((d) => d.type !== 'hard'), 'normal træning er ikke hård, når den er spillerens gennemsnit');
  assert.ok(late.every((d) => d.label === 'Frisk'));
  // En dag langt over gennemsnittet er hård
  const big = energyTimeline([...acts, day(28, 700)], { until: T0 + 28 * DAY });
  assert.equal(big.at(-1).type, 'hard');
  const window = acts.filter((a) => a.start > T0 + 28 * DAY - ENERGY.hardDayWindow * DAY);
  assert.equal(big.at(-1).hardRaw, Math.round((window.reduce((s, a) => s + a.raw, 0) / window.length) * ENERGY.hardDayFactor));
  // Med de gamle faste grænser ville hver anden dag være hård
  assert.ok(acts.filter((a) => classifyDay([a]) === 'hard').length >= 14);
  // En atlet med lav volumen har det faste gulv
  const low = energyTimeline(Array.from({ length: 10 }, (_, i) => day(i, 80)), { until: T0 + 9 * DAY });
  assert.ok(low.every((d) => d.hardRaw === ENERGY.hardDayRaw));
  assert.equal(easyDayThreshold(50), ENERGY.easyDayRaw);
  assert.equal(easyDayThreshold(300), 300 * ENERGY.easyDayFactor);
});

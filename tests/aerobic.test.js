import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zone2Bounds, speedAtHeartRate, efficiency, driftStatus, weeklySeries, aerobicStats } from '../src/game/aerobic.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

test('zone 2-grænser ud fra maks-puls', () => {
  assert.deepEqual(zone2Bounds(200), { lo: 120, hi: 140 });
});

test('fart ved samme puls fra dataseriens puls→fart-fordeling', () => {
  // 10 min ved 124–126 bpm med 3 m/s og 10 min ved 150 med 4 m/s (uden for zone 2)
  const a = { summary: { hrSpeed: { bucket: 2, bins: { 124: [300, 900], 126: [300, 900], 150: [600, 2400] } } } };
  const r = speedAtHeartRate(a, { lo: 120, hi: 140 });
  assert.equal(r.speed, 3);
  assert.equal(r.sec, 600);
  assert.equal(r.precise, true);
  assert.equal(speedAtHeartRate({ summary: { hrSpeed: { bins: { 124: [100, 300] } } } }, { lo: 120, hi: 140 }), null, 'for lidt tid i zonen');
});

test('fart ved samme puls uden serie: hele turen, hvis gennemsnitspulsen er i zonen', () => {
  const r = speedAtHeartRate({ avgHr: 130, distance: 9000, duration: 3000 }, { lo: 120, hi: 140 });
  assert.equal(r.speed, 3);
  assert.equal(r.precise, false);
  assert.equal(speedAtHeartRate({ avgHr: 150, distance: 9000, duration: 3000 }, { lo: 120, hi: 140 }), null);
});

test('aerob effektivitet: fart eller watt pr. pulsslag', () => {
  assert.equal(efficiency({ summary: { avgHr: 150, avgSpeed: 2.5 } }), 1);
  assert.equal(efficiency({ summary: { avgHr: 150, avgPower: 225 } }, { usePower: true }), 1.5);
  assert.equal(efficiency({ avgHr: 120, distance: 7200, duration: 3600 }), 1);
  assert.equal(efficiency({ distance: 7200, duration: 3600 }), null, 'kræver puls');
});

test('pulsdrift-status: under 5 % er god grundform', () => {
  assert.equal(driftStatus(3.2), 'good');
  assert.equal(driftStatus(6), 'ok');
  assert.equal(driftStatus(9.5), 'high');
  assert.equal(driftStatus(null), null);
});

test('ugeserie vægter værdierne og giver null for uger uden data', () => {
  const now = new Date(2026, 10, 29, 12).getTime(); // søndag
  const mon = new Date(2026, 10, 23, 8).getTime();
  const s = weeklySeries([{ start: mon, v: 2, w: 1 }, { start: mon + 3600e3, v: 4, w: 3 }], now, (a) => ({ value: a.v, weight: a.w }), 3);
  assert.equal(s.length, 3);
  assert.equal(s[2].value, 3.5);
  assert.equal(s[0].value, null);
});

test('eksempeldata: tempo i zone 2 og pulsdrift forbedres over tid', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const g = computeGame(attachSummaries(generateSampleActivities(now)), sampleSettings(now), now);
  const pace = g.aerobic.run.zone2Pace.filter((w) => w.pace);
  assert.ok(pace.length >= 8);
  assert.ok(pace.at(-1).pace < pace[0].pace, `tempo ${pace[0].pace} → ${pace.at(-1).pace}`);
  const drifts = g.aerobic.drift.list;
  assert.ok(drifts.length >= 8);
  const avg = (l) => l.reduce((s, x) => s + x.drift, 0) / l.length;
  assert.ok(avg(drifts.slice(-4)) < avg(drifts.slice(0, 4)), 'mindre drift sidst');
  assert.equal(g.aerobic.bike.usesPower, true);
  assert.ok(g.aerobic.swim.pace100.some((w) => w.value));
});

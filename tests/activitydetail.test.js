import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splits, zoneTime, normalizedPower, chartSeries, routePath } from '../src/game/activityDetail.js';

/** 5 sek. pr. punkt, konstant fart. */
function stream(sec, speed, extra = {}) {
  const n = Math.floor(sec / 5) + 1;
  const t = Array.from({ length: n }, (_, i) => i * 5);
  return { t, dist: t.map((s) => s * speed), hr: t.map(() => 150), ...extra };
}

test('mellemtider pr. km: hele kilometer + et sidste stykke', () => {
  const s = stream(1500, 4); // 6 km på 25 min
  const sp = splits(s, 1000);
  assert.equal(sp.length, 6);
  assert.equal(sp[0].sec, 250);
  assert.equal(Math.round(sp[0].pace), 250);
  assert.equal(sp[0].hr, 150);
  assert.ok(!sp[0].partial);
  const s2 = stream(1600, 4); // 6,4 km
  const sp2 = splits(s2, 1000);
  assert.equal(sp2.length, 7);
  assert.equal(sp2.at(-1).partial, true);
  assert.equal(sp2.at(-1).dist, 400);
});

test('mellemtider uden distance giver ingen', () => {
  assert.deepEqual(splits({ t: [0, 5], hr: [1, 2] }, 1000), []);
});

test('tid i pulszoner fra histogrammet', () => {
  const bounds = [{ zone: 1, from: 0, to: 119 }, { zone: 2, from: 120, to: 139 }, { zone: 3, from: 140, to: 200 }];
  const z = zoneTime({ min: 118, sec: [10, 0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 60] }, bounds);
  assert.deepEqual(z.map((x) => x.sec), [10, 30, 60]);
  assert.deepEqual(zoneTime(null, bounds).map((x) => x.sec), [0, 0, 0]);
});

test('normaliseret watt: konstant watt = gennemsnittet, svingende watt er højere', () => {
  const t = Array.from({ length: 240 }, (_, i) => i * 5);
  assert.equal(normalizedPower({ t, pwr: t.map(() => 200) }), 200);
  const vary = normalizedPower({ t, pwr: t.map((_, i) => (Math.floor(i / 12) % 2 ? 300 : 100)) });
  assert.ok(vary > 200, `NP ${vary}`);
  assert.equal(normalizedPower({ t: [0], pwr: null }), null);
});

test('grafserie: højst maxPoints punkter og tid i minutter', () => {
  const s = stream(3600, 3);
  const series = chartSeries(s, 'hr', { maxPoints: 30 });
  assert.ok(series.length <= 30);
  assert.equal(series[0].min, 0);
  assert.ok(series.every((p) => p.value === 150));
  assert.equal(chartSeries(s, 'pwr').length, 0, 'kanal uden data');
  const pace = chartSeries(s, 'dist', { maxPoints: 10, map: (v) => v / 1000 });
  assert.ok(pace.at(-1).value > pace[0].value);
});

test('rute som SVG-sti, og privatzonen bryder stien', () => {
  const n = 50;
  const s = { t: Array.from({ length: n }, (_, i) => i * 5), lat: Array.from({ length: n }, (_, i) => 56.15 + i * 0.0005), lon: Array.from({ length: n }, () => 10.2) };
  const r = routePath(s, { w: 300, h: 200 });
  assert.ok(r.d.startsWith('M'));
  assert.equal((r.d.match(/M/g) ?? []).length, 1, 'én sammenhængende sti');
  const hidden = routePath(s, { w: 300, h: 200, privacyZone: { lat: 56.15, lon: 10.2, radius: 300 } });
  assert.ok(hidden.d.split(' ').length < r.d.split(' ').length, 'punkter nær start er skjult');
  assert.equal(routePath({ t: [0], lat: null }), null);
});

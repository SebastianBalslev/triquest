import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rawPoints, normalizedPoints, baselineFrom, progressBonus, stabilityBonus, finalPoints } from '../src/game/points.js';
import { zoneOf, effectiveMaxHr } from '../src/game/zones.js';
import { DEFAULT_BASELINE } from '../src/config/game.js';
import { act, T0, DAYMS } from './helpers.js';

test('pulszoner ud fra maks-puls', () => {
  assert.equal(zoneOf(100, 200), 1);
  assert.equal(zoneOf(120, 200), 2);
  assert.equal(zoneOf(139, 200), 2);
  assert.equal(zoneOf(140, 200), 3);
  assert.equal(zoneOf(165, 200), 4);
  assert.equal(zoneOf(185, 200), 5);
  assert.equal(zoneOf(null, 200), null);
});

test('maks-puls: indtastet > højeste i data > 190', () => {
  assert.equal(effectiveMaxHr({ maxHr: 185 }, [act({ maxHr: 199 })]), 185);
  assert.equal(effectiveMaxHr({}, [act({ maxHr: 178 }), act({ maxHr: 192 })]), 192);
  assert.equal(effectiveMaxHr({}, []), 190);
});

test('råpoint = minutter × zonefaktor', () => {
  const r = rawPoints(act({ duration: 3600, avgHr: 130 }), 200); // zone 2 → 1,5
  assert.equal(r.zone, 2);
  assert.equal(r.method, 'puls');
  assert.equal(r.raw, 90);
  assert.equal(rawPoints(act({ duration: 1800, avgHr: 185 }), 200).raw, 90); // 30 min × 3
});

test('uden puls: minutter × sportsgrensfaktor', () => {
  const r = rawPoints(act({ sport: 'bike', duration: 3600 }), 200);
  assert.equal(r.zone, null);
  assert.equal(r.method, 'sport');
  assert.equal(Math.round(r.raw), 84); // 60 × 1,4
});

test('normalisering: eget gennemsnit = 100, over gennemsnittet aftager udbyttet', () => {
  assert.equal(normalizedPoints(100, 100), 100);
  assert.equal(normalizedPoints(50, 100), 50);
  const double = normalizedPoints(200, 100);
  assert.ok(double > 100 && double < 200, `dobbelt mængde giver ${double}`);
  assert.equal(Math.round(double), Math.round(100 * (1 + Math.log(2))));
  assert.equal(normalizedPoints(100000, 100), 300); // loft
});

test('samme træning giver flere point for en spiller med mindre træningsgennemsnit', () => {
  assert.ok(normalizedPoints(90, 60) > normalizedPoints(90, 150));
});

test('baseline bruger standard, når der er for lidt historik', () => {
  assert.equal(baselineFrom([{ raw: 10 }]), DEFAULT_BASELINE);
  assert.equal(baselineFrom([{ raw: 60 }, { raw: 80 }, { raw: 100 }, { raw: 120 }]), 90);
});

test('stabilitetsbonus kræver 2 træninger i hver af de 4 foregående uger', () => {
  const now = T0 + 28 * DAYMS;
  const history = [];
  for (let w = 0; w < 4; w++) for (let k = 0; k < 2; k++) history.push({ start: T0 + w * 7 * DAYMS + k * DAYMS + 3600e3, raw: 90 });
  assert.ok(stabilityBonus({ start: now }, history));
  assert.ok(!stabilityBonus({ start: now }, history.slice(1)));
});

test('fremgangsbonus ved 100–120 % af gennemsnitsugen', () => {
  const now = T0 + 28 * DAYMS;
  const history = [];
  for (let d = 0; d < 28; d += 2) history.push({ start: T0 + d * DAYMS, raw: 100 }); // 14 × 100 → 350/uge
  // sidste 7 dage før now: dag 22, 24, 26 = 300 + aktivitet 60 = 360 → 103 %
  assert.ok(progressBonus({ start: now, raw: 60 }, history));
  assert.ok(!progressBonus({ start: now, raw: 300 }, history)); // 600 → 171 %
});

test('endelige point: bonusser lægges sammen og energi ganges på', () => {
  assert.equal(finalPoints(100, [{ pct: 0.25 }, { pct: 0.1 }], 1), 135);
  assert.equal(finalPoints(100, [{ pct: 0.25 }], 0.6), 75);
});

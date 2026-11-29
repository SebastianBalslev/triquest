import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criticalSwimSpeed, ftpFrom20, testResult, testById, isTrialWeek, nextTrialWeek, trialResults, trialSuggestions, lthrAt, zoneOfLthr, hrZoneTable, powerZoneTable, trialAttributeBonus } from '../src/game/trials.js';
import { markTrial, unmarkTrial, EMPTY_PLAYER } from '../src/game/gear.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings, sampleTrialMarks } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';
import { startOfWeek } from '../src/util/date.js';

const WEEK = 7 * 86400000;
const MON = new Date(2026, 8, 7, 8).getTime(); // mandag 7. sep. 2026

test('CSS = (400 − 200) / (T400 − T200)', () => {
  // 400 m på 6:00 og 200 m på 2:50 → 200 / 190 = 1,0526 m/s ≈ 1:35 pr. 100 m
  const css = criticalSwimSpeed(360, 170);
  assert.ok(Math.abs(css - 200 / 190) < 1e-9);
  assert.equal(Math.round(100 / css), 95);
  assert.equal(criticalSwimSpeed(170, 360), null, 'ugyldig, hvis 400 m er hurtigere end 200 m');
  assert.equal(criticalSwimSpeed(null, 170), null);
});

test('FTP = 95 % af 20 min-watt', () => {
  assert.equal(ftpFrom20(250), 238);
  assert.equal(ftpFrom20(null), null);
});

test('testresultater ud fra resuméet', () => {
  const run = { sport: 'run', summary: { best: { dist: { 5000: 1250 }, win: { 1200: { spd: 4, hr: 172.4 } } } } };
  assert.deepEqual(testResult(testById('run5k'), run), { value: 1250, metric: 'time', derived: { lthr: 172 } });
  const swim = { sport: 'swim', summary: { best: { dist: { 400: 360, 200: 170 } } } };
  const r = testResult(testById('css'), swim);
  assert.equal(r.derived.cssPace, 95);
  const bike = { sport: 'bike', summary: { best: { win: { 1200: { pwr: 250, spd: 10, hr: 170 } } } } };
  assert.equal(testResult(testById('ftp'), bike).derived.ftp, 238);
  assert.equal(testResult(testById('ftp'), bike).derived.lthr, 162);
  const noPower = { sport: 'bike', summary: { best: { win: { 1200: { spd: 10, hr: 160 } } } } };
  assert.equal(testResult(testById('ftp'), noPower).metric, 'kmh');
  assert.equal(testResult(testById('ftp'), noPower).value, 36);
  assert.equal(testResult(testById('css'), run), null, 'forkert sportsgren');
});

test('hver 6. uge er en prøvelsesuge – men ikke i nedtrapning eller løbsugen', () => {
  const anchor = MON;
  assert.equal(isTrialWeek(MON + 4 * WEEK, anchor, null), false);
  assert.equal(isTrialWeek(MON + 5 * WEEK, anchor, null), true, '6. uge');
  assert.equal(isTrialWeek(MON + 11 * WEEK, anchor, null), true, '12. uge');
  // Løb i uge 13 (indeks 12): uge 12 (indeks 11) er nedtrapning → springes over
  const race = MON + 12 * WEEK + 6 * 86400000;
  assert.equal(isTrialWeek(MON + 11 * WEEK, anchor, race), false, 'nedtrapning');
  assert.equal(isTrialWeek(MON + 5 * WEEK, anchor, race), true);
  assert.equal(isTrialWeek(MON + 5 * WEEK, anchor, null, 3), true, 'intervallet kan ændres');
  assert.equal(nextTrialWeek(anchor, null, MON + 2 * WEEK + 86400000), startOfWeek(MON + 5 * WEEK + 86400000));
});

test('fremgang i procent og niveauer i egenskaben', () => {
  const acts = [
    { id: 'a', sport: 'run', start: MON, summary: { best: { dist: { 5000: 1300 }, win: { 1200: { hr: 170 } } } } },
    { id: 'b', sport: 'run', start: MON + 5 * WEEK, summary: { best: { dist: { 5000: 1235 }, win: { 1200: { hr: 174 } } } } },
  ];
  const res = trialResults(acts, [{ activityId: 'b', testId: 'run5k' }, { activityId: 'a', testId: 'run5k' }], { anchor: MON });
  assert.equal(res.length, 2);
  assert.equal(res[0].gain, null);
  assert.ok(Math.abs(res[1].gain - 0.05) < 1e-9, '5 % hurtigere');
  assert.equal(res[1].levels, 7, '2 + 5 for 5 % fremgang');
  assert.equal(res[1].inTrialWeek, true);
  assert.deepEqual(trialAttributeBonus(res), { speed: 9 });
});

test('tærskelpuls gælder kun for ture efter testen', () => {
  const res = [{ test: testById('run5k'), start: MON, derived: { lthr: 170 } }];
  assert.equal(lthrAt(res, 'run', MON - 1), null);
  assert.equal(lthrAt(res, 'run', MON + 1), 170);
  assert.equal(lthrAt(res, 'bike', MON + 1), null, 'løbetest ændrer ikke cykelzoner');
  assert.equal(zoneOfLthr(120, 170), 1);
  assert.equal(zoneOfLthr(135, 170), 2);
  assert.equal(zoneOfLthr(165, 170), 4);
  assert.equal(zoneOfLthr(172, 170), 5);
});

test('zonetabeller før/efter', () => {
  const before = hrZoneTable({ maxHr: 190 });
  const after = hrZoneTable({ maxHr: 190, lthr: 170 });
  assert.equal(before[1].from, 114);
  assert.equal(after[1].from, 128);
  assert.equal(powerZoneTable(250)[3].fromW, 228);
});

test('forslag i prøvelsesugen: hårde ture, der ligner en test', () => {
  const ws = MON;
  const acts = [
    { id: 'hard', sport: 'run', start: ws + 86400000, summary: { best: { dist: { 5000: 1250 }, win: { 1200: { hr: 175 } } } } },
    { id: 'easy', sport: 'run', start: ws + 2 * 86400000, summary: { best: { dist: { 5000: 1700 }, win: { 1200: { hr: 130 } } } } },
    { id: 'last', sport: 'run', start: ws - 86400000, summary: { best: { dist: { 5000: 1200 }, win: { 1200: { hr: 180 } } } } },
  ];
  const s = trialSuggestions(acts, { weekStart: ws, marks: [], maxHr: 190 });
  assert.deepEqual(s.map((x) => [x.activityId, x.testId]), [['hard', 'run5k']]);
  assert.equal(trialSuggestions(acts, { weekStart: ws, marks: [{ activityId: 'hard' }], maxHr: 190 }).length, 0, 'markerede foreslås ikke igen');
});

test('markér og fjern prøvelse på spilleren', () => {
  let p = markTrial(EMPTY_PLAYER, 'x', 'run5k', 1);
  p = markTrial(p, 'x', 'run30', 2);
  assert.deepEqual(p.trials.map((t) => t.testId), ['run30'], 'skift test erstatter');
  assert.equal(unmarkTrial(p, 'x').trials.length, 0);
});

test('motoren: prøvelser giver XP, guld, egenskaber og nye zoner fremover', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const settings = { ...sampleSettings(now), createdAt: acts[0].start };
  const base = computeGame(acts, settings, now);
  const g = computeGame(acts, settings, now, { player: { trials: sampleTrialMarks(acts) } });
  assert.equal(g.trials.results.length, 6);
  const run = g.trials.results.filter((r) => r.testId === 'run5k');
  assert.ok(run[1].gain > 0.02, `fremgang ${run[1].gain}`);
  assert.equal(run[1].inTrialWeek, true);
  assert.equal(g.points.trials, 6 * 300);
  assert.ok(g.gold.ledger.some((l) => l.kind === 'trial'));
  assert.ok(g.attributes.find((a) => a.id === 'speed').bonus > 0);
  const firstTest = run[0].start;
  const before = (x) => x.activityCards.filter((c) => c.sport === 'run' && c.start <= firstTest).map((c) => c.points);
  assert.deepEqual(before(g), before(base), 'kort før første test er uændrede');
});

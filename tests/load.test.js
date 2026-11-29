import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trimpPerMinute, activityTrimp, dailyLoad, acwr, acwrStatus, acwrText } from '../src/game/load.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

const DAY = 86400000;
const T0 = new Date(2026, 9, 1, 8).getTime();

test('TRIMP pr. minut følger Banisters formel', () => {
  // HRr = (150-50)/(190-50) = 0,714 → 0,714 × 0,64 × e^(1,92 × 0,714)
  const hrr = 100 / 140;
  assert.ok(Math.abs(trimpPerMinute(150, 190, 50) - hrr * 0.64 * Math.exp(1.92 * hrr)) < 1e-9);
  assert.equal(trimpPerMinute(40, 190, 50), 0, 'under hvilepuls giver 0');
  assert.ok(Math.abs(trimpPerMinute(250, 190, 50) - 0.64 * Math.exp(1.92)) < 1e-9, 'over maks begrænses til 1');
  assert.ok(trimpPerMinute(170, 190, 50) > trimpPerMinute(150, 190, 50) * 1.3, 'høj puls vægtes eksponentielt');
});

test('TRIMP for en aktivitet: dataserie → gennemsnitspuls → sportsgren', () => {
  const opts = { maxHr: 190, restHr: 50 };
  // 60 min ved 150 i histogrammet = 60 × trimpPerMinute(150)
  const fromStream = activityTrimp({ duration: 3600, avgHr: 999, summary: { hrHist: { min: 150, sec: [3600] } } }, opts);
  assert.equal(fromStream.method, 'serie');
  assert.ok(Math.abs(fromStream.trimp - 60 * trimpPerMinute(150, 190, 50)) < 0.1);
  const fromAvg = activityTrimp({ duration: 3600, avgHr: 150 }, opts);
  assert.equal(fromAvg.method, 'gennemsnit');
  assert.equal(fromAvg.trimp, fromStream.trimp);
  const fromSport = activityTrimp({ duration: 3600, sport: 'run' }, opts);
  assert.equal(fromSport.method, 'sport');
  assert.equal(fromSport.trimp, 72); // 60 min × 1,2
});

test('interval i serien giver mere belastning end samme gennemsnitspuls', () => {
  const opts = { maxHr: 190, restHr: 50 };
  const intervals = activityTrimp({ duration: 3600, summary: { hrHist: { min: 130, sec: [1800, ...new Array(39).fill(0), 1800] } } }, opts);
  const steady = activityTrimp({ duration: 3600, avgHr: 150 }, opts);
  assert.ok(intervals.trimp > steady.trimp);
});

function days(perDay) {
  return perDay.map((trimp, i) => ({ start: T0 + i * DAY, trimp }));
}

test('ACWR: stabil træning giver ratio 1 og grøn', () => {
  const list = days(new Array(28).fill(50));
  const r = acwr(dailyLoad(list), T0 + 27 * DAY, T0);
  assert.equal(r.acute, 350);
  assert.equal(r.chronicWeekly, 350);
  assert.equal(r.ratio, 1);
  assert.equal(r.status, 'green');
  assert.equal(r.text, 'Belastningen er stabil.');
});

test('ACWR: stor stigning den sidste uge giver rød og tekst med procent', () => {
  const list = days([...new Array(21).fill(40), ...new Array(7).fill(120)]);
  const r = acwr(dailyLoad(list), T0 + 27 * DAY, T0);
  // akut 840, kronisk (21×40 + 7×120)/4 = 420 → 2,0
  assert.equal(r.ratio, 2);
  assert.equal(r.status, 'red');
  assert.equal(r.text, 'Du har øget belastningen 100 % på en uge.');
});

test('ACWR-grænser: grøn 0,8–1,3, gul 1,3–1,5 eller under 0,8, rød over 1,5', () => {
  assert.equal(acwrStatus(0.8), 'green');
  assert.equal(acwrStatus(1.3), 'green');
  assert.equal(acwrStatus(1.31), 'yellowHigh');
  assert.equal(acwrStatus(1.5), 'yellowHigh');
  assert.equal(acwrStatus(1.51), 'red');
  assert.equal(acwrStatus(0.79), 'yellowLow');
  assert.equal(acwrStatus(null), 'unknown');
  assert.equal(acwrText(1.4), 'Du har øget belastningen 40 % på en uge.');
  assert.equal(acwrText(0.7), 'Du har sænket belastningen 30 % på en uge.');
});

test('ACWR: for kort historik giver "for lidt data"', () => {
  const list = days(new Array(10).fill(80));
  const r = acwr(dailyLoad(list), T0 + 9 * DAY, T0);
  assert.equal(r.ratio, null);
  assert.equal(r.status, 'unknown');
});

test('motoren beregner belastning og ratio på eksempeldata', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const g = computeGame(acts, sampleSettings(now), now);
  assert.ok(g.activities.every((a) => a.trimp > 0 || a.duration === 0));
  assert.ok(g.activities.filter((a) => a.trimpMethod === 'serie').length > 80);
  assert.ok(g.load.current.ratio > 0.5 && g.load.current.ratio < 2, `ratio ${g.load.current.ratio}`);
  assert.equal(g.load.series.length, 84);
});

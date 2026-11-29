import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordValue, computeRecords, recordBoard } from '../src/game/records.js';
import { RECORDS } from '../src/config/records.js';
import { fmtClock, fmtRecord, recordGain } from '../src/util/format.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

const def = (id) => RECORDS.find((r) => r.id === id);
const run = (id, start, best5k, extra = {}) => ({ id, sport: 'run', start, distance: 8000, duration: 2400, summary: { best: { dist: { 5000: best5k, 1000: best5k / 5.2 }, win: {} } }, ...extra });

test('præcis rekord fra dataseriens glidende vindue', () => {
  const r = recordValue(run('a', 1, 1300), def('run-5k'));
  assert.deepEqual(r, { key: 'run-5k', value: 1300, metric: 'time', better: 'lower', precise: true });
  assert.equal(recordValue(run('a', 1, 1300), def('swim-100')), null, 'forkert sportsgren');
});

test('grov rekord uden dataserie: hele turens tempo, markeret som skøn', () => {
  const r = recordValue({ sport: 'run', distance: 10000, duration: 3000 }, def('run-5k'));
  assert.equal(r.value, 1500);
  assert.equal(r.precise, false);
  assert.equal(recordValue({ sport: 'run', distance: 4000, duration: 1200 }, def('run-5k')), null, 'for kort tur');
  assert.equal(recordValue({ sport: 'run', distance: 10000, duration: 3000, summary: { best: { dist: {} } } }, def('run-5k')), null, 'serie uden 5 km giver ikke groft skøn');
});

test('cykel: watt, hvis der er wattmåler, ellers fart – som separate rekorder', () => {
  const withPower = recordValue({ sport: 'bike', summary: { best: { win: { 1200: { pwr: 245, spd: 10 } } } } }, def('bike-20min'));
  assert.equal(withPower.key, 'bike-20min:pwr');
  assert.equal(withPower.better, 'higher');
  const noPower = recordValue({ sport: 'bike', summary: { best: { win: { 1200: { pwr: null, spd: 9.5 } } } } }, def('bike-20min'));
  assert.equal(noPower.key, 'bike-20min:spd');
});

test('kronologisk: første værdi er udgangspunkt, kun forbedringer giver "ny rekord"', () => {
  const acts = [run('a', 1, 1400), run('b', 2, 1350), run('c', 3, 1380), run('d', 4, 1300)];
  const { board, byActivity } = computeRecords(acts);
  assert.equal(board.get('run-5k').value, 1300);
  assert.equal(board.get('run-5k').activityId, 'd');
  assert.equal(board.get('run-5k').previous.value, 1350);
  assert.equal(byActivity.has('a'), false, 'første tur sætter udgangspunktet');
  assert.ok(byActivity.get('b').some((r) => r.key === 'run-5k'));
  assert.equal(byActivity.has('c'), false, 'langsommere tur er ingen rekord');
  assert.ok(byActivity.get('d').some((r) => r.key === 'run-5k'));
});

test('rekordtavlen viser watt frem for fart for tidsvinduer', () => {
  const acts = [
    { id: 'x', sport: 'bike', start: 1, summary: { best: { win: { 300: { spd: 11 } }, dist: {} } } },
    { id: 'y', sport: 'bike', start: 2, summary: { best: { win: { 300: { pwr: 300, spd: 10 } }, dist: {} } } },
  ];
  const board = recordBoard(computeRecords(acts).board);
  const five = board.find((r) => r.def.id === 'bike-5min');
  assert.equal(five.entry.metric, 'pwr');
  assert.equal(five.entry.value, 300);
});

test('formatering af rekorder', () => {
  assert.equal(fmtClock(1254), '20:54');
  assert.equal(fmtClock(5530), '1:32:10');
  assert.equal(fmtRecord({ metric: 'pwr', value: 245 }), '245 W');
  assert.equal(fmtRecord({ metric: 'spd', value: 10 }), '36,0 km/t');
  assert.ok(Math.abs(recordGain({ value: 1300, better: 'lower', previous: { value: 1400 } }) - 0.0714) < 0.001);
});

test('motoren: nye rekorder giver bonus og markeres på kortet', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const g = computeGame(attachSummaries(generateSampleActivities(now)), sampleSettings(now), now);
  const trial = g.activityCards.find((c) => c.activity.name === 'Prøvelse: 5 km på tid');
  assert.ok(trial.newRecords.some((r) => r.key === 'run-5k'), '5 km-prøvelsen slår basistesten');
  assert.ok(trial.bonuses.some((b) => b.record));
  const board = g.records.board.find((r) => r.def.id === 'run-5k');
  assert.ok(board.entry.value < 1300);
  assert.ok(g.records.board.find((r) => r.def.id === 'bike-20min').entry.metric === 'pwr');
});

test('meget små forbedringer (under 0,5 %) tæller ikke som ny rekord', () => {
  const { byActivity, board } = computeRecords([run('a', 1, 1400), run('b', 2, 1396), run('c', 3, 1390)]);
  assert.equal(byActivity.has('b'), false);
  assert.ok(byActivity.has('c'));
  assert.equal(board.get('run-5k').value, 1390);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FitEncoder, FitBaseType } from '../vendor/fit-file-parser.js';
import { parseFitFile, activitiesFromFitData } from '../src/data/importers/fit.js';

const FIT_EPOCH = 631065600;
const fitTime = (ms) => Math.round(ms / 1000) - FIT_EPOCH;

function encodeSwim(startMs) {
  const enc = new FitEncoder();
  // file_id (0): type=activity(4)
  enc.writeMessage(0, [{ number: 0, size: 1, baseType: FitBaseType.Enum, value: 4 }], 0);
  // record (20): temperature (13) sint8
  enc.writeMessage(20, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: fitTime(startMs + 60000) },
    { number: 13, size: 1, baseType: FitBaseType.Sint8, value: 4 },
  ], 1);
  enc.writeMessage(20, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: fitTime(startMs + 120000) },
    { number: 13, size: 1, baseType: FitBaseType.Sint8, value: 5 },
  ], 1);
  // session (18)
  enc.writeMessage(18, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: fitTime(startMs + 1800000) },
    { number: 2, size: 4, baseType: FitBaseType.Uint32, value: fitTime(startMs) },
    { number: 5, size: 1, baseType: FitBaseType.Enum, value: 5 }, // swimming
    { number: 6, size: 1, baseType: FitBaseType.Enum, value: 18 }, // open_water
    { number: 7, size: 4, baseType: FitBaseType.Uint32, value: 1800 * 1000 },
    { number: 8, size: 4, baseType: FitBaseType.Uint32, value: 1750 * 1000 },
    { number: 9, size: 4, baseType: FitBaseType.Uint32, value: 1200 * 100 },
    { number: 16, size: 1, baseType: FitBaseType.Uint8, value: 128 },
    { number: 17, size: 1, baseType: FitBaseType.Uint8, value: 150 },
  ], 2);
  return enc.close();
}

test('FIT-fil med åbent vand-svømning giver sport, tid, distance, puls og vandtemperatur', async () => {
  const start = new Date(2026, 10, 2, 7, 0, 0).getTime();
  const bytes = encodeSwim(start);
  const [a] = await parseFitFile(bytes, 'havsvøm.fit');
  assert.equal(a.source, 'fit');
  assert.equal(a.sport, 'swim');
  assert.equal(a.subSport, 'openwater');
  assert.equal(a.start, start);
  assert.equal(a.duration, 1750);
  assert.equal(a.distance, 1200);
  assert.equal(a.avgHr, 128);
  assert.equal(a.maxHr, 150);
  assert.equal(a.waterTemp, 4.5);
});

test('multisport-data giver én aktivitet pr. session', () => {
  const t = new Date(2026, 5, 1, 8, 0).getTime();
  const data = {
    sessions: [
      { sport: 'swimming', sub_sport: 'open_water', start_time: new Date(t), total_timer_time: 1600, total_distance: 1500, avg_temperature: 17 },
      { sport: 'cycling', sub_sport: 'road', start_time: new Date(t + 1700e3), total_timer_time: 4000, total_distance: 40000, total_ascent: 300, avg_heart_rate: 140 },
      { sport: 'running', start_time: new Date(t + 5800e3), total_timer_time: 2700, total_distance: 10000, avg_heart_rate: 160, max_heart_rate: 182 },
    ],
  };
  const list = activitiesFromFitData(data, 'tri.fit');
  assert.deepEqual(list.map((a) => a.sport), ['swim', 'bike', 'run']);
  assert.equal(list[0].waterTemp, 17);
  assert.equal(list[1].ascent, 300);
  assert.equal(list[2].waterTemp, null);
});

test('FIT-import gemmer en nedsamplet dataserie', async () => {
  const start = new Date(2026, 10, 2, 7, 0, 0).getTime();
  const [a] = await parseFitFile(encodeSwim(start), 'havsvøm.fit');
  assert.ok(a.stream, 'aktiviteten har en dataserie');
  assert.deepEqual(a.stream.temp, [4, 5]);
  assert.deepEqual(a.stream.t, [60, 120]);
});

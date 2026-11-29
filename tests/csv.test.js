import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseGarminCsv, parseNumber, parseDuration, parseDate, mapColumns, parseCsvText } from '../src/data/importers/csv.js';

const fixture = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');

test('parseNumber håndterer danske og engelske talformater', () => {
  assert.equal(parseNumber('10,02', 'da'), 10.02);
  assert.equal(parseNumber('1.250', 'da'), 1250);
  assert.equal(parseNumber('1.234,5', 'da'), 1234.5);
  assert.equal(parseNumber('1,234.5', 'en'), 1234.5);
  assert.equal(parseNumber('2,000', 'en'), 2000);
  assert.equal(parseNumber('10.02', 'en'), 10.02);
  assert.equal(parseNumber('--', 'en'), null);
  assert.equal(parseNumber('', 'da'), null);
});

test('parseDuration læser tt:mm:ss, mm:ss og decimaler', () => {
  assert.equal(parseDuration('00:52:13'), 3133);
  assert.equal(parseDuration('1:20:00'), 4800);
  assert.equal(parseDuration('45:12'), 2712);
  assert.equal(parseDuration('00:45:12.5'), 2713);
  assert.equal(parseDuration('--'), null);
});

test('parseDate læser Garmins datoformater som lokal tid', () => {
  const t = parseDate('2026-11-01 05:42:00');
  const d = new Date(t);
  assert.deepEqual([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()], [2026, 10, 1, 5, 42]);
  const t2 = new Date(parseDate('01.11.2026 05:42'));
  assert.equal(t2.getHours(), 5);
  assert.equal(t2.getDate(), 1);
});

test('mapColumns finder danske og engelske kolonner', () => {
  const da = mapColumns(['Aktivitetstype', 'Dato', 'Distance', 'Tid', 'Gns. puls', 'Maks. puls', 'Samlet stigning']);
  assert.equal(da.locale, 'da');
  assert.deepEqual(da.map, { type: 0, date: 1, distance: 2, time: 3, avgHr: 4, maxHr: 5, ascent: 6 });
  const en = mapColumns(['Activity Type', 'Date', 'Distance', 'Time', 'Avg HR', 'Max HR', 'Total Ascent']);
  assert.equal(en.locale, 'en');
  assert.equal(en.map.ascent, 6);
});

test('parseCsvText håndterer citationstegn, semikolon og BOM', () => {
  const rows = parseCsvText('﻿"a";"b ""c"""\n1;"2;3"\n');
  assert.deepEqual(rows, [['a', 'b "c"'], ['1', '2;3']]);
});

test('dansk Garmin-CSV giver korrekte aktiviteter', () => {
  const { activities, errors } = parseGarminCsv(fixture('garmin-da.csv'));
  assert.deepEqual(errors, []);
  assert.equal(activities.length, 4);
  const [ow, run, bike, pool] = activities;
  assert.equal(ow.sport, 'swim');
  assert.equal(ow.subSport, 'openwater');
  assert.equal(ow.distance, 1250);
  assert.equal(ow.name, 'Isbad i havnen');
  assert.equal(run.sport, 'run');
  assert.equal(run.distance, 10020);
  assert.equal(run.duration, 3133);
  assert.equal(run.avgHr, 148);
  assert.equal(run.maxHr, 171);
  assert.equal(bike.sport, 'bike');
  assert.equal(bike.distance, 92400);
  assert.equal(bike.ascent, 1120);
  assert.equal(pool.sport, 'swim');
  assert.equal(pool.subSport, 'pool');
  assert.equal(pool.distance, 2000);
  assert.equal(pool.avgHr, null);
});

test('engelsk Garmin-CSV giver de samme tal', () => {
  const { activities } = parseGarminCsv(fixture('garmin-en.csv'));
  assert.equal(activities.length, 5);
  assert.equal(activities[0].distance, 10020);
  assert.equal(activities[1].ascent, 1120);
  assert.equal(activities[2].distance, 2000);
  assert.equal(activities[3].sport, 'run');
  assert.equal(activities[3].subSport, 'trail');
  assert.equal(activities[4].sport, 'other');
});

test('CSV uden de nødvendige kolonner giver en fejl', () => {
  const { activities, errors } = parseGarminCsv('Foo,Bar\n1,2\n');
  assert.equal(activities.length, 0);
  assert.equal(errors.length, 1);
});

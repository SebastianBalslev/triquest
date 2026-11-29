import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dedupe, isDuplicate } from '../src/data/importers/dedupe.js';
import { makeActivity } from '../src/data/importers/normalize.js';

const T = new Date(2026, 10, 1, 7, 0, 0).getTime();
const act = (o) => makeActivity({ sport: 'run', start: T, duration: 3000, distance: 10000, source: 'csv', ...o });

test('samme sport, start inden for 60 sek. og næsten samme distance er en dublet', () => {
  assert.ok(isDuplicate(act({}), act({ start: T + 45000, distance: 10080 })));
});

test('forskellig sport er ikke en dublet', () => {
  assert.ok(!isDuplicate(act({}), act({ sport: 'bike' })));
});

test('start mere end 60 sek. fra hinanden er ikke en dublet', () => {
  assert.ok(!isDuplicate(act({}), act({ start: T + 61000 })));
});

test('meget forskellig distance er ikke en dublet', () => {
  assert.ok(!isDuplicate(act({}), act({ distance: 12000 })));
});

test('dedupe fletter og beholder den rigeste version', () => {
  const csv = act({ source: 'csv', name: 'Morgenløb' });
  const fit = act({ source: 'fit', id: 'run-fit', start: T + 20000, avgHr: 150, maxHr: 175, ascent: 40 });
  const { activities, duplicates } = dedupe([csv, fit]);
  assert.equal(duplicates, 1);
  assert.equal(activities.length, 1);
  assert.equal(activities[0].avgHr, 150);
  assert.equal(activities[0].name, 'Morgenløb'); // udfyldt fra CSV
});

test('dedupe mod eksisterende aktiviteter bevarer det gemte id', () => {
  const old = act({ id: 'gemt-1' });
  const dup = act({ id: 'ny', start: T + 5000, avgHr: 140 });
  const other = act({ id: 'anden', start: T + 3600 * 1000 });
  const { activities, duplicates } = dedupe([dup, other], [old]);
  assert.equal(duplicates, 1);
  assert.equal(activities.length, 2);
  assert.equal(activities[0].id, 'gemt-1');
  assert.equal(activities[0].avgHr, 140);
});

test('to aktiviteter uden distance (fx styrke) samme tid er dubletter', () => {
  const a = act({ sport: 'other', distance: 0 });
  const b = act({ sport: 'other', distance: 0, start: T + 10000 });
  assert.equal(dedupe([a, b]).activities.length, 1);
});

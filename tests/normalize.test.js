import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSport } from '../src/data/importers/normalize.js';

const cases = [
  ['Svømning i åbent vand', 'swim', 'openwater'],
  ['Open Water Swimming', 'swim', 'openwater'],
  ['Bassinsvømning', 'swim', 'pool'],
  ['Pool Swim', 'swim', 'pool'],
  ['swimming', 'swim', 'pool'],
  ['Landevejscykling', 'bike', 'road'],
  ['Indendørs cykling', 'bike', 'indoor'],
  ['Virtual Ride', 'bike', 'indoor'],
  ['Mountainbike', 'bike', 'mtb'],
  ['Gravel Cycling', 'bike', 'gravel'],
  ['Løb', 'run', 'road'],
  ['Trailløb', 'run', 'trail'],
  ['Løbebånd', 'run', 'treadmill'],
  ['Treadmill Running', 'run', 'treadmill'],
  ['Styrketræning', 'other', null],
  ['Triatlon', 'other', null],
  ['Yoga', 'other', null],
];

for (const [type, sport, sub] of cases) {
  test(`normalizeSport("${type}") → ${sport}`, () => {
    assert.deepEqual(normalizeSport(type), { sport, subSport: sub });
  });
}

test('FIT sport + sub_sport', () => {
  assert.deepEqual(normalizeSport('swimming', 'open_water'), { sport: 'swim', subSport: 'openwater' });
  assert.deepEqual(normalizeSport('cycling', 'indoor_cycling'), { sport: 'bike', subSport: 'indoor' });
  assert.deepEqual(normalizeSport('running', 'trail'), { sport: 'run', subSport: 'trail' });
});

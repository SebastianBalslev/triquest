import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classFor, timeShares } from '../src/game/classes.js';
import { act } from './helpers.js';

const mix = (swim, bike, run) => [
  act({ sport: 'swim', duration: swim * 60 }),
  act({ sport: 'bike', duration: bike * 60 }),
  act({ sport: 'run', duration: run * 60 }),
];

test('mest cykel → Rytteren, svagest svøm', () => {
  const c = classFor(mix(60, 300, 120));
  assert.equal(c.id, 'rider');
  assert.equal(c.weakest, 'swim');
});

test('mest svøm → Hajen', () => {
  assert.equal(classFor(mix(300, 100, 80)).id, 'shark');
});

test('mest løb → Gazellen, svagest cykel', () => {
  const c = classFor(mix(100, 60, 300));
  assert.equal(c.id, 'gazelle');
  assert.equal(c.weakest, 'bike');
});

test('jævnt fordelt → Allrounderen', () => {
  const c = classFor(mix(100, 140, 120));
  assert.equal(c.id, 'allrounder');
  assert.equal(c.weakest, 'swim');
});

test('"andet" tæller ikke med i fordelingen', () => {
  const list = [...mix(100, 140, 120), act({ sport: 'other', duration: 10000 })];
  assert.equal(timeShares(list).total, 360 * 60);
});

test('ingen træning → Allrounderen uden svaghed', () => {
  const c = classFor([]);
  assert.equal(c.id, 'allrounder');
  assert.equal(c.weakest, null);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { swipeTarget, MAIN_TABS } from '../src/ui/swipe.js';

test('swipe mod venstre går til næste hovedfane, mod højre til forrige', () => {
  assert.deepEqual(swipeTarget('home', -120, 10, 200), { hash: '#kort', dir: 'left' });
  assert.deepEqual(swipeTarget('hero', 120, 10, 200), { hash: '#kort', dir: 'right' });
  assert.deepEqual(swipeTarget('adventure', -100, 0, 300), { hash: '#statistik', dir: 'left' });
  assert.equal(MAIN_TABS.length, 5);
});

test('ingen fanebyt ved kanten, korte, lodrette eller langsomme bevægelser', () => {
  assert.equal(swipeTarget('home', 150, 0, 200), null, 'ingen fane før Rejsen');
  assert.equal(swipeTarget('stats', -150, 0, 200), null, 'ingen fane efter Statistik');
  assert.equal(swipeTarget('home', -40, 0, 200), null, 'for kort');
  assert.equal(swipeTarget('home', -100, 90, 200), null, 'for lodret (rul)');
  assert.equal(swipeTarget('home', -150, 0, 1200), null, 'for langsomt');
  assert.equal(swipeTarget(undefined, -150, 0, 200), null, 'ikke på en hovedfane (fx Indstillinger)');
});

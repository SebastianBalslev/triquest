import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeSnapshot, diffEvents, summary } from '../src/game/events.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

/** Minimal spiltilstand til diff-test. */
function game(over = {}) {
  return {
    now: 1000,
    cards: [], points: { level: 3, total: 1000 }, gold: { balance: 100 },
    bosses: { history: [] }, badges: [], records: { all: new Map() }, trials: { results: [] }, explorer: { total: 50 },
    ...over,
  };
}
const card = (id, start, rarity = 'common', points = 80) => ({ id, start, rarity, points });

test('ingen ændringer giver ingen hændelser, og uden snapshot heller ingen', () => {
  const g = game({ cards: [card('a', 1)] });
  assert.deepEqual(diffEvents(makeSnapshot(g), g), []);
  assert.deepEqual(diffEvents(null, g), []);
});

test('hændelser kommer i fast rækkefølge: kort, rekorder, prøvelser, bosser, badges, XP, niveau, guld, felter', () => {
  const before = game({ cards: [card('a', 1)] });
  const snap = makeSnapshot(before);
  const boss = { key: '2026-U48', boss: { id: 'kraken', name: 'Dybets Kraken' }, damage: 30, defeated: true, current: true };
  const after = game({
    cards: [card('a', 1), card('b', 2, 'epic'), card('c', 3)],
    points: { level: 4, total: 1600 },
    gold: { balance: 180 },
    bosses: { history: [boss] },
    badges: [{ id: 'boelgebryder', earned: true }, { id: 'x', earned: false }],
    records: { all: new Map([['run-5k', { value: 1250, previous: { value: 1300 } }]]) },
    trials: { results: [{ activityId: 'b' }] },
    explorer: { total: 80 },
  });
  const ev = diffEvents(snap, after);
  assert.deepEqual(ev.map((e) => e.type), ['card', 'card', 'record', 'trial', 'bossDefeated', 'badge', 'xp', 'levelUp', 'gold', 'cells']);
  assert.deepEqual(ev.filter((e) => e.type === 'card').map((e) => e.card.id), ['b', 'c'], 'kort i kronologisk orden');
  assert.equal(ev.find((e) => e.type === 'record').before, 1300);
  assert.deepEqual(ev.find((e) => e.type === 'levelUp'), { type: 'levelUp', from: 3, to: 4 });
  assert.deepEqual(ev.find((e) => e.type === 'gold'), { type: 'gold', from: 100, to: 180 });
});

test('boss-slag: kun ugens boss, når skaden er steget', () => {
  const b0 = { key: 'U1', boss: { id: 'x' }, damage: 10, defeated: false, current: true };
  const snap = makeSnapshot(game({ bosses: { history: [b0] } }));
  const ev = diffEvents(snap, game({ bosses: { history: [{ ...b0, damage: 40 }] } }));
  assert.deepEqual(ev.map((e) => [e.type, e.fromDamage]), [['bossHit', 10]]);
  assert.deepEqual(diffEvents(snap, game({ bosses: { history: [{ ...b0, current: false, damage: 40 }] } })), [], 'gamle uger giver ingen slag');
});

test('mange nye kort: de sjældneste vendes, resten samles', () => {
  const cards = Array.from({ length: 12 }, (_, i) => card(`k${i}`, i, i === 3 ? 'legendary' : 'common', 50));
  const ev = diffEvents(makeSnapshot(game()), game({ cards }), { maxCardFlips: 4 });
  const flips = ev.filter((e) => e.type === 'card');
  assert.equal(flips.length, 4);
  assert.ok(flips.some((e) => e.card.rarity === 'legendary'));
  assert.deepEqual(ev.find((e) => e.type === 'moreCards'), { type: 'moreCards', count: 8, points: 400 });
});

test('en rekords første værdi er ikke en hændelse', () => {
  const ev = diffEvents(makeSnapshot(game()), game({ records: { all: new Map([['run-5k', { value: 1400, previous: null }]]) } }));
  assert.equal(ev.length, 0);
});

test('på rigtige data: snapshot før en uge → hændelser for ugens nye kort', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const settings = sampleSettings(now);
  const weekAgo = now - 7 * 86400000;
  const before = computeGame(acts.filter((a) => a.start < weekAgo), settings, weekAgo);
  const after = computeGame(acts, settings, now);
  const ev = diffEvents(makeSnapshot(before), after);
  assert.ok(ev.filter((e) => e.type === 'card' || e.type === 'moreCards').length > 0);
  assert.ok(ev.some((e) => e.type === 'gold'));
  assert.ok(ev.some((e) => e.type === 'xp'));
  const s = summary(after);
  assert.equal(s.cards, after.cards.length);
});

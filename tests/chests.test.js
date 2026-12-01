import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHESTS, DUPLICATE_GOLD } from '../src/config/chests.js';
import { COSMETICS, cosmeticById } from '../src/config/cosmetics.js';
import { rollChest, openChest, chestGold, buyCosmetic, setStyle, resolveStyle, earnedChests, chestOdds } from '../src/game/chests.js';
import { EMPTY_PLAYER } from '../src/game/gear.js';
import { computeGold } from '../src/game/economy.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings, sampleTrialMarks } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

test('kisternes sandsynligheder summer til 100 %', () => {
  for (const [tier, chest] of Object.entries(CHESTS)) {
    const sum = chest.table.reduce((s, r) => s + r.chance, 0);
    assert.equal(sum, 100, `${tier}: ${sum} %`);
    assert.ok(chest.table.every((r) => r.chance > 0));
  }
  assert.deepEqual(chestOdds('rare').map((r) => r.chance), CHESTS.rare.table.map((r) => r.chance));
});

test('trækningen følger tabellen (u vælger rækken)', () => {
  const chest = { id: 'k1', tier: 'common' };
  assert.equal(rollChest(chest, EMPTY_PLAYER, { u: 0.1 }).kind, 'gold'); // 0–60 %
  assert.equal(rollChest(chest, EMPTY_PLAYER, { u: 0.7 }).kind, 'cosmetic'); // 60–90 %
  assert.equal(rollChest(chest, EMPTY_PLAYER, { u: 0.95 }).kind, 'gear'); // 90–100 %
  const g = rollChest(chest, EMPTY_PLAYER, { u: 0.1 });
  assert.ok(g.amount >= 60 && g.amount <= 120);
});

test('fordelingen over mange kister passer med sandsynlighederne', () => {
  const counts = { gold: 0, cosmetic: 0, gear: 0 };
  for (let i = 0; i < 4000; i++) counts[rollChest({ id: `kiste-${i}`, tier: 'common' }, EMPTY_PLAYER).kind]++;
  assert.ok(Math.abs(counts.gold / 4000 - 0.6) < 0.04, JSON.stringify(counts));
  assert.ok(Math.abs(counts.cosmetic / 4000 - 0.3) < 0.04, JSON.stringify(counts));
});

test('samme kiste giver samme indhold (kan ikke trækkes om)', () => {
  const chest = { id: 'trial-abc', tier: 'rare' };
  assert.deepEqual(rollChest(chest, EMPTY_PLAYER), rollChest(chest, EMPTY_PLAYER));
});

test('ejer man alt i puljen, bliver det til guld', () => {
  const allCommon = COSMETICS.filter((c) => c.rarity === 'common').map((c) => ({ id: c.id, at: 1, price: 0 }));
  const r = rollChest({ id: 'x', tier: 'common' }, { ...EMPTY_PLAYER, cosmetics: allCommon }, { u: 0.7 });
  assert.deepEqual(r, { kind: 'gold', amount: DUPLICATE_GOLD.common, duplicate: true });
});

test('åbning gemmer resultatet, lægger genstanden i lageret og kan kun ske én gang', () => {
  const chest = { id: 'c1', tier: 'common' };
  const { player, result } = openChest(EMPTY_PLAYER, chest, 100, { u: 0.7 });
  assert.equal(result.kind, 'cosmetic');
  assert.equal(player.cosmetics[0].id, result.id);
  assert.equal(player.chests.c1.result.id, result.id);
  assert.throws(() => openChest(player, chest, 200), /allerede åbnet/);
  const gold = openChest(EMPTY_PLAYER, { id: 'c2', tier: 'common' }, 100, { u: 0.1 });
  assert.equal(chestGold(gold.player)[0].amount, gold.result.amount);
  const gear = openChest(EMPTY_PLAYER, { id: 'c3', tier: 'common' }, 100, { u: 0.95 });
  assert.equal(gear.player.purchases[0].price, 0);
  assert.equal(gear.player.purchases[0].via, 'chest');
});

test('guld: kister giver guld, kosmetik koster guld', () => {
  let p = openChest(EMPTY_PLAYER, { id: 'g', tier: 'common' }, 1, { u: 0.1 }).player;
  const amount = p.chests.g.result.amount;
  p = buyCosmetic(p, 'farve-havblaa', 2, { gold: 1000 });
  const g = computeGold({ cards: [{ start: 1, points: 10000 }], chestGold: chestGold(p) }, p);
  assert.equal(g.earned, 1000 + amount);
  assert.equal(g.spent, 120);
});

test('kosmetik: køb, krav om badge, tag på og af', () => {
  assert.throws(() => buyCosmetic(EMPTY_PLAYER, 'titel-boelgebryderen', 1, { gold: 5000 }), /badge/);
  assert.throws(() => buyCosmetic(EMPTY_PLAYER, 'hat-krone', 1, { gold: 100 }), /Mangler/);
  let p = buyCosmetic(EMPTY_PLAYER, 'titel-boelgebryderen', 1, { gold: 5000, badges: new Set(['boelgebryder']) });
  assert.throws(() => buyCosmetic(p, 'titel-boelgebryderen', 2, { gold: 5000, badges: new Set(['boelgebryder']) }), /allerede/);
  p = setStyle(p, 'title', 'titel-boelgebryderen');
  assert.equal(resolveStyle(p).title, 'Bølgebryderen');
  assert.throws(() => setStyle(p, 'hat', 'hat-krone'), /ejer den ikke/);
  assert.throws(() => setStyle(p, 'hat', 'titel-boelgebryderen'), /Forkert type/);
  p = setStyle(p, 'title', null);
  assert.equal(resolveStyle(p).title, null);
});

test('kosmetik påvirker ikke point', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const settings = sampleSettings(now);
  let p = buyCosmetic(EMPTY_PLAYER, 'farve-lava', 1, { gold: 9999 });
  p = setStyle(p, 'color', 'farve-lava');
  const a = computeGame(acts, settings, now);
  const b = computeGame(acts, settings, now, { player: p });
  assert.equal(a.points.total, b.points.total);
  assert.equal(b.style.color, cosmeticById('farve-lava').value);
});

test('kister optjenes fra prøvelser og kontrakter med kiste', () => {
  const list = earnedChests({
    trials: [{ activityId: 'a', start: 2, test: { name: '5 km på tid' } }],
    contracts: [{ weekKey: 'U1', completedAt: 1, contract: { name: 'X', reward: { gold: 1, chest: 'epic' } } }, { weekKey: 'U2', completedAt: 3, contract: { name: 'Y', reward: { gold: 1 } } }],
  });
  assert.deepEqual(list.map((c) => [c.id, c.tier]), [['contract-U1', 'epic'], ['trial-a', 'rare']]);
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const g = computeGame(acts, { ...sampleSettings(now), createdAt: acts[0].start }, now, { player: { trials: sampleTrialMarks(acts) } });
  const other = g.chests.list.filter((c) => c.source !== 'level' && c.source !== 'town');
  assert.equal(other.length, 6);
  assert.ok(g.chests.list.some((c) => c.source === 'level'), 'små kister fra delbelønninger på niveau-baren');
  assert.equal(g.chests.unopened.length, g.chests.list.length);
});

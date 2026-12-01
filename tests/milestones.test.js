import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { levelMilestones, milestoneReward, milestoneXp, currentMilestones } from '../src/game/milestones.js';
import { LEVEL_MILESTONES } from '../src/config/economy.js';
import { xpForLevel } from '../src/config/game.js';
import { computeGame } from '../src/game/engine.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';

test('delbelønninger ved 25, 50 og 75 % af et niveau – skaleret efter niveau', () => {
  assert.deepEqual(LEVEL_MILESTONES.map((d) => d.at), [0.25, 0.5, 0.75]);
  const g = LEVEL_MILESTONES[0];
  assert.deepEqual(milestoneReward(g, 3), { kind: 'gold', amount: Math.round(g.base + g.perLevel * 3) });
  assert.ok(milestoneReward(LEVEL_MILESTONES[0], 20).amount > milestoneReward(LEVEL_MILESTONES[0], 3).amount);
  assert.deepEqual(milestoneReward(LEVEL_MILESTONES[1], 1), { kind: 'materials', mats: { bolte: 5 } });
  assert.deepEqual(milestoneReward(LEVEL_MILESTONES[1], 2), { kind: 'materials', mats: { gummi: 6 } });
  assert.deepEqual(milestoneReward(LEVEL_MILESTONES[2], 4), { kind: 'chest', tier: 'common' });
  assert.deepEqual(milestoneReward(LEVEL_MILESTONES[2], 5), { kind: 'chest', tier: 'common' }, 'kun små kister');
  assert.deepEqual(milestoneReward({ ...LEVEL_MILESTONES[2], rareEvery: 5 }, 5), { kind: 'chest', tier: 'rare' });
  assert.equal(milestoneXp(1, 0.5), xpForLevel(2) / 2);
});

test('milepæle findes ud fra XP over tid; start-XP giver ingen', () => {
  const step = xpForLevel(2);
  // Én stor indtægt hen over hele niveau 1 → 3 milepæle (ikke selve niveauet)
  const one = levelMilestones([{ at: 10, xp: step - 1 }]);
  assert.deepEqual(one.map((m) => [m.level, m.frac, m.at]), [[1, 0.25, 10], [1, 0.5, 10], [1, 0.75, 10]]);
  // Små skridt: hver milepæl får sit eget tidspunkt
  const small = levelMilestones(Array.from({ length: 10 }, (_, i) => ({ at: i + 1, xp: step / 10 })));
  assert.deepEqual(small.map((m) => m.at), [3, 5, 8]);
  // Startpakke på niveau 5 → ingen milepæle under start-XP
  const start = xpForLevel(5) + 1;
  const after = levelMilestones([{ at: 1, xp: (xpForLevel(6) - xpForLevel(5)) * 0.6 }], start);
  assert.deepEqual(after.map((m) => [m.level, m.frac]), [[5, 0.25], [5, 0.5]]);
  assert.equal(new Set(small.map((m) => m.id)).size, 3);
  // Markeringer på baren for det nuværende niveau
  const cur = currentMilestones(xpForLevel(4) + (xpForLevel(5) - xpForLevel(4)) * 0.6);
  assert.deepEqual(cur.map((c) => c.reached), [true, true, false]);
});

test('motoren: guld, materialer og små kister fra delbelønninger; vises i "Siden sidst"', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, createdAt: T0 - DAYMS };
  const acts = Array.from({ length: 20 }, (_, i) => act({ id: `a${i}`, start: T0 + i * DAYMS, avgHr: 140 }));
  const g1 = computeGame(acts.slice(0, 3), settings, T0 + 3 * DAYMS);
  const snap = makeSnapshot(g1);
  const g = computeGame(acts, settings, T0 + 21 * DAYMS);
  const ms = g.milestones.list;
  assert.ok(ms.length >= 3);
  const goldLines = g.gold.ledger.filter((l) => l.kind === 'milestone');
  assert.equal(goldLines.reduce((s, l) => s + l.amount, 0), ms.filter((m) => m.reward.kind === 'gold').reduce((s, m) => s + m.reward.amount, 0));
  for (const m of ms.filter((x) => x.reward.kind === 'materials')) {
    assert.ok(g.materials.ledger.some((l) => l.label === `Delbelønning: ${Math.round(m.frac * 100)} % mod niveau ${m.level + 1}` && JSON.stringify(l.mats) === JSON.stringify(m.reward.mats)), m.id);
  }
  assert.equal(g.chests.list.filter((c) => c.source === 'level').length, ms.filter((m) => m.reward.kind === 'chest').length);
  const ev = diffEvents(snap, g).find((e) => e.type === 'milestones');
  const fresh = ms.filter((m) => !g1.milestones.list.some((x) => x.id === m.id));
  assert.deepEqual(ev.items.map((m) => m.id), fresh.map((m) => m.id));
  // Et gammelt snapshot uden milepæle giver ingen hændelse (så alt det gamle ikke vises på én gang)
  const { milestones, ...old } = snap;
  assert.ok(!diffEvents(old, g).some((e) => e.type === 'milestones'));
});

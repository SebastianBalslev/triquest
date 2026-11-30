import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { xpForLevel, levelFor, XP_CURVE, RESTED } from '../src/config/game.js';
import { applyRested, restedCap } from '../src/game/rested.js';
import { computeGame } from '../src/game/engine.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';

const orig = (n) => Math.round(XP_CURVE.base * (n - 1) ** XP_CURVE.exp);

test('XP-kurven er fladere op til niveau 20 og som før over niveau 20', () => {
  assert.equal(xpForLevel(1), 0);
  const step = (n) => xpForLevel(n) - xpForLevel(n - 1);
  for (let n = 2; n <= 60; n++) assert.ok(step(n) > 0, `niveau ${n} koster mere end ${n - 1}`);
  // Mellemniveauerne kommer jævnere: skridtene ved niveau 15–20 er mindst 15 % mindre end før
  for (const n of [15, 18, 20]) assert.ok(step(n) <= (orig(n) - orig(n - 1)) * 0.85, `niveau ${n}`);
  // Over niveau 20 er skridtene uændrede (± afrunding)
  for (const n of [21, 30, 45, 50]) assert.ok(Math.abs(step(n) - (orig(n) - orig(n - 1))) <= 1, `niveau ${n}`);
  assert.equal(xpForLevel(20), Math.round(XP_CURVE.base * 19 ** XP_CURVE.exp * XP_CURVE.flatShare));
  // Elite-niveauet ender omtrent samme sted (højst ~2 niveauer højere for samme XP)
  const xp = orig(48) + 1000;
  assert.ok(levelFor(xp).level - 48 <= 2 && levelFor(xp).level >= 48);
});

const week = (start, n, points = 100) => Array.from({ length: n }, (_, i) => ({ id: `${start}-${i}`, start: start + i * DAYMS, points, archived: false }));

test('udhvilet XP: efter 7+ dage uden aktivitet giver de næste ture dobbelt XP op til en halv uges gennemsnit', () => {
  // 4 uger med 3 ture à 100 point pr. uge (300 XP/uge) → loft 150
  const before = [0, 1, 2, 3].flatMap((w) => week(T0 + w * 7 * DAYMS, 3));
  const last = before.at(-1).start;
  assert.equal(restedCap(before, last), 150);
  const after = week(last + 10 * DAYMS, 3); // pause på 10 dage
  const cards = [...before, ...after].map((c) => ({ ...c }));
  const r = applyRested(cards, cards, last + 13 * DAYMS);
  assert.equal(r.total, 150);
  assert.deepEqual(after.map((c) => r.byCard.get(c.id) ?? 0), [100, 50, 0], 'dobbelt XP indtil loftet');
  assert.equal(r.status.state, null, 'brugt op');
  // Kortere pause end 7 dage giver intet
  const short = [...before, ...week(last + 6 * DAYMS, 2)].map((c) => ({ ...c }));
  assert.equal(applyRested(short, short, last + 9 * DAYMS).total, 0);
  // Status: udhvilet nu (ingen ture endnu efter pausen)
  const ready = applyRested(before.map((c) => ({ ...c })), before.map((c) => ({ ...c })), last + 8 * DAYMS);
  assert.deepEqual([ready.status.state, ready.status.pool, ready.status.days], ['ready', 150, 8]);
  // Delvist brugt: resten vises
  const one = [...before, ...week(last + 9 * DAYMS, 1)].map((c) => ({ ...c }));
  const act1 = applyRested(one, one, last + 10 * DAYMS);
  assert.deepEqual([act1.status.state, act1.status.pool], ['active', 50]);
  // Arkivkort (forhistorie) får intet
  const arch = [...before, ...week(last + 9 * DAYMS, 1).map((c) => ({ ...c, archived: true }))].map((c) => ({ ...c }));
  assert.equal(applyRested(arch, arch, last + 10 * DAYMS).total, 0);
  assert.equal(RESTED.minDays, 7);
});

test('motoren: udhvilet XP giver XP men ikke guld, og vises i "Siden sidst"', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, createdAt: T0 - DAYMS };
  const acts = [...Array.from({ length: 12 }, (_, i) => act({ id: `a${i}`, start: T0 + i * 2 * DAYMS, avgHr: 140 }))];
  const lastT = acts.at(-1).start;
  const back = act({ id: 'tilbage', start: lastT + 12 * DAYMS, avgHr: 140 });
  const before = computeGame(acts, settings, lastT + 11 * DAYMS);
  assert.equal(before.rested.state, 'ready');
  assert.ok(before.rested.pool > 0);
  const snap = makeSnapshot(before);
  const g = computeGame([...acts, back], settings, back.start + DAYMS);
  const card = g.activityCards.find((c) => c.id === 'tilbage');
  assert.ok(card.restedXp > 0);
  assert.equal(card.restedXp, Math.min(card.points, before.rested.pool));
  assert.equal(g.points.rested, card.restedXp);
  assert.equal(g.points.total, g.points.cards + g.points.combos + g.points.bosses + g.points.trials + g.points.rested);
  // Guld er kun ud fra kortets point
  const goldLine = g.gold.ledger.find((l) => l.kind === 'card' && l.at === card.start);
  assert.equal(goldLine.amount, Math.floor(card.points * 0.1 * (1 + card.goldPct)));
  const ev = diffEvents(snap, g).find((e) => e.type === 'rested');
  assert.equal(ev.xp, card.restedXp);
});

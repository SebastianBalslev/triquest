import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stageFor, bodyFor, figureScale, appearanceFor } from '../src/game/appearance.js';
import { APPEARANCE_STAGES, BODY_TRAITS } from '../src/config/appearance.js';
import { act, T0, DAYMS } from './helpers.js';
import { computeGame } from '../src/game/engine.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { heroFigure } from '../src/ui/art/heroFigure.js';

test('udseendetrin ved niveau 1, 10, 20, 35 og 50', () => {
  assert.deepEqual(APPEARANCE_STAGES.map((s) => s.level), [1, 10, 20, 35, 50]);
  const at = (l) => stageFor(l).stage.id;
  assert.deepEqual([1, 9, 10, 19, 20, 34, 35, 49, 50, 80].map(at), ['nybegynder', 'nybegynder', 'motionist', 'motionist', 'atlet', 'atlet', 'mester', 'mester', 'legende', 'legende']);
  assert.equal(stageFor(12).next.id, 'atlet');
  assert.equal(stageFor(60).next, null);
  assert.ok(APPEARANCE_STAGES.at(-1).aura, 'legenden har en aura');
});

test('kropsændringer ud fra egenskaberne er små og positive', () => {
  const attrs = (water, power, endurance) => [{ id: 'water', value: water }, { id: 'power', value: power }, { id: 'endurance', value: endurance }];
  assert.deepEqual(bodyFor(attrs(10, 10, 10)), { shoulders: 0, legs: 0, lean: 0 });
  const max = Object.fromEntries(BODY_TRAITS.map((t) => [t.part, t.max]));
  assert.deepEqual(bodyFor(attrs(99, 99, 99)), max);
  const mid = bodyFor(attrs(60, 30, 30));
  assert.ok(mid.shoulders > 0 && mid.shoulders < max.shoulders && mid.legs === 0);
  for (const t of BODY_TRAITS) assert.ok(t.max <= 0.1, 'subtilt: højst 10 % af bredden');
  // Skalaen holder sig tæt på normal
  const sc = figureScale(APPEARANCE_STAGES[2], bodyFor(attrs(99, 99, 99)));
  assert.ok(sc.upper > 1 && sc.upper < 1.1 && sc.legs > 1 && sc.legs < 1.1);
  assert.ok(figureScale(APPEARANCE_STAGES[0], bodyFor([])).upper < 1, 'nybegynderen er spinkel');
  // Svg'en bruger trinnets tøj og skala, også med udstyr
  const svg = heroFigure({ animate: false, outfit: 'jogging', scale: { upper: 0.93, legs: 0.93 } });
  assert.match(svg, /scale\(0\.93 1\)/);
  assert.match(heroFigure({ animate: false, outfit: 'legend', legendAura: '#facc15' }), /class="aura"/);
  assert.match(heroFigure({ animate: false, silhouette: true }), /silhouette/);
});

test('motoren og "Siden sidst": nyt udseendetrin giver en forvandling', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, createdAt: T0 - DAYMS };
  const acts = Array.from({ length: 150 }, (_, i) => act({ id: `a${i}`, start: T0 + i * DAYMS, avgHr: 150, duration: 5400 }));
  const g1 = computeGame(acts.slice(0, 2), settings, T0 + 2 * DAYMS);
  assert.equal(g1.appearance.stage.id, 'nybegynder');
  const g2 = computeGame(acts, settings, T0 + 151 * DAYMS);
  assert.ok(g2.points.level >= 10, `niveau ${g2.points.level}`);
  assert.equal(g2.appearance.index, stageFor(g2.points.level).index);
  const ev = diffEvents(makeSnapshot(g1), g2).find((e) => e.type === 'appearance');
  assert.equal(ev.from.id, 'nybegynder');
  assert.equal(ev.to.id, g2.appearance.stage.id);
  const { appearance, ...old } = makeSnapshot(g1);
  assert.ok(!diffEvents(old, g2).some((e) => e.type === 'appearance'), 'gamle snapshots uden trin giver ingen hændelse');
  assert.equal(appearanceFor(1, []).stages.length, 5);
});

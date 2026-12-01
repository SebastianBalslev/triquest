import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { townStats, requirements, buildingLevel, monuments, townFigures, townTime, buildTown, freezeDistrict } from '../src/game/town.js';
import { TOWN, buildingById } from '../src/config/town.js';
import { computeGame } from '../src/game/engine.js';
import { carryFromGame } from '../src/game/finale.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { townSvg } from '../src/ui/art/townSvg.js';

const swim = buildingById('svoem');

test('byggetrin ud fra km og hviledage – skaleret efter måldistancen', () => {
  assert.deepEqual(requirements(swim, 'half'), swim.req);
  const sprint = requirements(swim, 'sprint');
  assert.ok(sprint.every((r, i) => r < swim.req[i]), 'sprint kræver mindre');
  assert.ok(requirements(swim, 'full').every((r, i) => r > swim.req[i]), 'Ironman kræver mere');
  assert.deepEqual(requirements(buildingById('hvile'), 'sprint'), buildingById('hvile').req, 'hviledage skaleres ikke');
  const b = buildingLevel(swim, 25, 'half'); // 20 ≤ 25 < 45 → trin 2
  assert.deepEqual([b.level, b.name, b.next.level, b.next.req], [2, 'Svømmehal', 3, 45]);
  assert.ok(Math.abs(b.progress - (25 - 20) / (45 - 20)) < 1e-9);
  assert.equal(buildingLevel(swim, 999, 'half').next, null);
  assert.equal(buildingLevel(swim, 0, 'half').level, 0);
  // En sprint-atlet når det højeste trin med sprint-mængder
  assert.equal(buildingLevel(swim, swim.req[4] * TOWN.scale.sprint, 'sprint').level, 5);
  for (const bd of TOWN.buildings) assert.equal(bd.tiers.length, 6, bd.id);
});

test('byens tal, figurer og tid', () => {
  const acts = [act({ sport: 'swim', distance: 2000, start: T0 }), act({ sport: 'run', distance: 10000, start: T0 + DAYMS }), act({ sport: 'bike', distance: 40000, start: T0 - 10 * DAYMS })];
  assert.deepEqual(townStats(acts, [{ t: 1 }, { t: 2 }]), { swimKm: 2, bikeKm: 40, runKm: 10, restDays: 2 });
  assert.deepEqual(townFigures(acts, T0 + 2 * DAYMS), { swim: 1, bike: 0, run: 1 });
  assert.equal(townTime(new Date(2026, 0, 10, 12).getTime()).season, 'winter');
  assert.equal(townTime(new Date(2026, 6, 10, 20).getTime()).time, 'evening');
  assert.equal(townTime(new Date(2026, 6, 10, 23).getTime()).time, 'night');
  assert.deepEqual(townTime(new Date(2026, 3, 10, 9).getTime()), { season: 'spring', time: 'day' });
});

test('statuer: én pr. besejret bosstype og én pr. bestået prøvelse', () => {
  const boss = (id, at, defeated = true, counts = true) => ({ boss: { id, name: id, color: '#fff' }, defeated, defeatedAt: at, counts });
  const m = monuments([boss('isdragen', 3), boss('isdragen', 9), boss('bakkekongen', 5), boss('zonemunken', 1, false), boss('hvalrossen', 2, true, false)],
    [{ start: 4, test: { id: 'run5k', name: '5 km' } }, { start: 8, test: { id: 'run5k', name: '5 km' } }]);
  assert.deepEqual(m.map((x) => x.id), ['boss-isdragen', 'boss-bakkekongen', 'trial-run5k']);
});

test('motoren: kun træning efter startdatoen tæller; Ny sæson+ beholder byen og bygger et nyt kvarter', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, raceDistance: 'half', createdAt: T0 };
  const acts = [act({ id: 'gl', sport: 'swim', distance: 50000, start: T0 - 20 * DAYMS }),
    ...Array.from({ length: 12 }, (_, i) => act({ id: `s${i}`, sport: 'swim', distance: 2000, start: T0 + i * DAYMS }))];
  const g = computeGame(acts, settings, T0 + 13 * DAYMS);
  const s = g.town.current.buildings.find((b) => b.id === 'svoem');
  assert.equal(Math.round(s.value), 24, 'forhistorien tæller ikke');
  assert.equal(s.level, 2);
  // Ny sæson+: kvarteret gemmes og et nyt begynder
  const carry = carryFromGame(g, T0 + 13 * DAYMS);
  assert.equal(carry.town.length, 1);
  const g2 = computeGame(acts, { ...settings, createdAt: T0 + 14 * DAYMS }, T0 + 15 * DAYMS, { player: { carry } });
  assert.equal(g2.town.districts.length, 2);
  assert.equal(g2.town.districts[0].buildings.find((b) => b.id === 'svoem').level, 2);
  assert.equal(g2.town.current.buildings.find((b) => b.id === 'svoem').level, 0);
  assert.equal(g2.town.current.season, 2);
  assert.deepEqual(Object.keys(freezeDistrict(g.town.current)), ['season', 'buildings', 'monuments']);
  // Tegningen virker for begge kvarterer
  assert.match(townSvg(g2.town), /data-season="2"/);
});

test('"Siden sidst": nye byggetrin', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, raceDistance: 'half', createdAt: T0 - DAYMS };
  const acts = Array.from({ length: 12 }, (_, i) => act({ id: `s${i}`, sport: 'swim', distance: 2000, start: T0 + i * DAYMS }));
  const g1 = computeGame(acts.slice(0, 2), settings, T0 + 2 * DAYMS);
  const g2 = computeGame(acts, settings, T0 + 13 * DAYMS);
  const ev = diffEvents(makeSnapshot(g1), g2).find((e) => e.type === 'town');
  assert.deepEqual(ev.upgrades.map((u) => [u.id, u.from, u.to]), [['svoem', 0, 2]]);
  const { town, ...old } = makeSnapshot(g1);
  assert.ok(!diffEvents(old, g2).some((e) => e.type === 'town'));
});

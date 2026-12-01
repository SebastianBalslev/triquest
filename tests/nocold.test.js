import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { migrateNoCold, migrateSnapshotNoCold } from '../src/game/migrations.js';
import { equippedAt, inventory, EMPTY_PLAYER } from '../src/game/gear.js';
import { resolveStyle } from '../src/game/chests.js';
import { computeAttributes } from '../src/game/character.js';
import { buildTown } from '../src/game/town.js';
import { BOSSES } from '../src/config/bosses.js';
import { GEAR } from '../src/config/gear.js';
import { SKILLS } from '../src/config/skills.js';
import { BADGES } from '../src/config/badges.js';
import { COSMETICS } from '../src/config/cosmetics.js';
import { TOWN } from '../src/config/town.js';

const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : p.endsWith('.js') ? [p] : []; });

test('vandtemperatur bruges ingen steder i spillet (src/game og src/config)', () => {
  // renames.js er migreringens omdøbningstabel (gamle navne → nye) og må nævne de gamle tal.
  const hits = [...files('src/game'), ...files('src/config')].filter((f) => !f.endsWith('renames.js')).filter((f) => /waterTemp|coldSwims|isCold|coldMultiplier/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(hits, []);
});

test('intet is- og koldtvandsindhold er tilbage', () => {
  const ids = [...BOSSES, ...GEAR, ...SKILLS, ...BADGES, ...COSMETICS, ...TOWN.extra].map((x) => x.id);
  for (const old of ['isdragen', 'hvalrossen', 'frostrune', 'neoprenhaette', 'gletsjerbriller', 'kold-blod', 'titel-hvalrossen', 'isbad']) assert.ok(!ids.includes(old), old);
  for (const x of [...GEAR, ...SKILLS]) assert.ok(!(x.bonus?.when ?? x.effect?.when)?.cold, x.id);
  const text = JSON.stringify([BOSSES, GEAR, SKILLS, BADGES.map(({ check, ...b }) => b), TOWN.extra]);
  assert.ok(!/°C|kulde|isbad|vinterbad|iskold/i.test(text));
});

test('Disciplin: uger med stabil træning på skalaen 0–99', () => {
  const WS = new Date(2026, 0, 5, 8).getTime();
  const week = (w, n) => Array.from({ length: n }, (_, i) => ({ sport: 'run', start: WS + w * 7 * 86400000 + i * 86400000, duration: 1800 }));
  const disc = (acts) => computeAttributes({ records: [], activities: acts }).find((a) => a.id === 'discipline');
  assert.equal(disc([]).value, 1);
  assert.equal(disc(week(0, 2)).value, 1, '2 korte ture er ikke en stabil uge');
  assert.equal(disc(week(0, 3)).value, 11);
  assert.equal(disc(Array.from({ length: 12 }, (_, w) => week(w, 3)).flat()).value, 38);
  assert.equal(disc(Array.from({ length: 52 }, (_, w) => week(w, 3)).flat()).value, 79);
  assert.equal(disc(Array.from({ length: 90 }, (_, w) => week(w, 3)).flat()).value, 99);
  assert.match(disc(week(0, 3)).detail, /1 uge med stabil/);
});

test('migrering af gemte spil: udstyr, titel, færdighed, boss og byen', () => {
  const T = new Date(2026, 10, 25).getTime();
  const old = {
    ...EMPTY_PLAYER,
    purchases: [{ uid: 'a', gearId: 'neoprenhaette', at: 1, price: 10 }, { uid: 'b', gearId: 'gletsjerbriller', at: 1, price: 10 }, { uid: 'c', gearId: 'kasket', at: 1, price: 5 }],
    equipLog: [{ at: 2, slot: 'swim', uid: 'a' }, { at: 2, slot: 'head', uid: 'b' }],
    cosmetics: [{ id: 'titel-hvalrossen', at: 1, price: 0, via: 'shop' }],
    style: { title: 'titel-hvalrossen' },
    skillLog: [{ at: 1, skills: ['saelskind', 'kold-blod'] }],
    bossChoice: { '2026-U48': { id: 'isdragen', at: T }, '2026-U47': { id: 'bakkekongen', at: T } },
    carry: { badges: [{ id: 'frostrune', at: 1 }], town: { stats: { swimKm: 40, coldSwims: 7 }, stableWeeks: 3, monuments: [] } },
  };
  const p = migrateNoCold(old);
  assert.deepEqual(p.purchases.map((x) => x.gearId), ['konkurrencebriller', 'sportsbriller', 'kasket']);
  const eq = equippedAt(p, T);
  assert.deepEqual([eq.swim.gear.id, eq.head.gear.id], ['konkurrencebriller', 'sportsbriller'], 'også det, der er taget på');
  assert.equal(inventory(p, T).length, 3);
  assert.deepEqual(p.cosmetics.map((c) => c.id), ['titel-boelgebryderen']);
  assert.equal(resolveStyle(p).title, 'Bølgebryderen', 'den valgte titel følger med');
  assert.deepEqual(p.skillLog[0].skills, ['saelskind', 'lang-vejrtraekning']);
  assert.deepEqual(Object.keys(p.bossChoice), ['2026-U47'], 'ugens boss findes ikke længere → vælg igen');
  assert.deepEqual(p.carry.badges.map((b) => b.id), ['boelgebryder']);
  assert.deepEqual(p.carry.town.stats, { swimKm: 40, openSwims: 7 });
  assert.equal(migrateNoCold(p).purchases, p.purchases, 'kører kun én gang');

  // Byen: tidligere sæsoners isbad-tal + denne sæsons åbent vand-ture (genberegnet) giver havnebadet
  const swim = (i, subSport) => ({ id: `s${i}`, sport: 'swim', subSport, start: T + i * 86400000, duration: 1800, distance: 1500 });
  const town = buildTown({ activities: [swim(0, 'openwater'), swim(1, 'pool'), swim(2, 'openwater')], restDays: [], raceDistance: 'half', now: T + 5 * 86400000, level: 15, carried: p.carry.town });
  const hb = town.extras.find((x) => x.id === 'havnebad');
  assert.equal(hb.value, 9);
  assert.equal(hb.level, 2);
});

test('Siden sidst-øjebliksbilledet omdøbes, så intet vises som nyt', () => {
  const snap = { badges: ['frostrune', 'morgenfugl'], town: { v: 2, levels: { isbad: 2 }, construction: ['isbad:2'] } };
  assert.deepEqual(migrateSnapshotNoCold(snap), { badges: ['boelgebryder', 'morgenfugl'], town: { v: 2, levels: { havnebad: 2 }, construction: ['havnebad:2'] } });
  assert.equal(migrateSnapshotNoCold(null), null);
});

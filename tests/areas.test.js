import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { areaRequirements, areaUnlocked, bossPool, kmBefore } from '../src/game/areas.js';
import { AREAS, areaById } from '../src/config/areas.js';
import { BOSSES, BOSSES_PER_WEEK } from '../src/config/bosses.js';
import { computeGame } from '../src/game/engine.js';
import { carryFromGame } from '../src/game/finale.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';

const settings = { raceDate: T0 + 300 * DAYMS, createdAt: T0 - DAYMS };

test('fem områder; hver boss hører til præcis ét område; startområdet har nok bosser til en uge', () => {
  assert.deepEqual(AREAS.map((a) => a.id), ['vadehavet', 'skovene', 'alperne', 'vulkanoeen', 'kona']);
  const all = AREAS.flatMap((a) => a.bosses);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), BOSSES.map((b) => b.id).sort());
  assert.ok(bossPool(new Set(['vadehavet'])).filter((b) => !b.months).length >= BOSSES_PER_WEEK);
  for (const a of AREAS) assert.ok(a.chapter.title && a.chapter.text, a.id);
});

test('krav og fremgang: km pr. sportsgren, prøvelser, niveau og mesterskab', () => {
  const alps = areaById('alperne');
  const r = areaRequirements(alps, { km: { bike: 320 }, trials: 1, level: 5 });
  assert.deepEqual(r.map((x) => [x.have, x.need, x.done]), [[320, 500, false], [1, 1, true], [5, 8, false]]);
  assert.equal(areaUnlocked(alps, { km: { bike: 500 }, trials: 1, level: 8 }), true);
  assert.equal(areaUnlocked(areaById('vadehavet'), {}), true);
  assert.equal(areaUnlocked(areaById('vulkanoeen'), { km: { swim: 20, bike: 1000, run: 250 }, level: 12, mastery: { swim: { level: 2 } } }), false);
  assert.deepEqual(kmBefore([act({ sport: 'run', distance: 5000, start: 1 }), act({ sport: 'run', distance: 5000, start: 10 })], 5), { swim: 0, bike: 0, run: 5 });
});

test('motoren: kun træning efter startdatoen tæller; ugens bosser kommer fra områderne ved ugens start', () => {
  // 12 løbeture à 10 km: 120 km løb, men de første 6 er forhistorie
  const runs = Array.from({ length: 12 }, (_, i) => act({ id: `r${i}`, sport: 'run', distance: 10000, start: T0 + (i - 6) * 7 * DAYMS }));
  const g = computeGame(runs, { ...settings, createdAt: T0 }, T0 + 50 * DAYMS);
  const forest = g.areas.list.find((a) => a.area.id === 'skovene');
  assert.equal(forest.reqs[0].have, 60, 'kun 60 km efter start');
  assert.equal(forest.unlocked, false);
  assert.equal(g.areas.current.area.id, 'vadehavet');
  const vade = new Set(areaById('vadehavet').bosses);
  assert.ok(g.bosses.weeks.every((w) => w.results.every((r) => vade.has(r.boss.id))));
  // Med startdato før alle ture: 120 km → Skovene låses op (niveau 4 nås også), og ugerne derefter kan byde på skovens bosser
  const g2 = computeGame(runs, settings.createdAt < runs[0].start ? settings : { ...settings, createdAt: runs[0].start - DAYMS }, T0 + 50 * DAYMS);
  const f2 = g2.areas.list.find((a) => a.area.id === 'skovene');
  assert.equal(f2.unlocked, g2.points.level >= 4);
  if (f2.unlocked) {
    const first = f2.unlockedAt;
    const before = g2.bosses.weeks.filter((w) => w.weekStart < first);
    assert.ok(before.every((w) => w.results.every((r) => vade.has(r.boss.id))), 'før oplåsning kun Vadehavet');
  }
});

test('ugens pulje skifter, når et område låses op (mange uger → områdebosser dukker op)', () => {
  const acts = [];
  for (let i = 0; i < 40; i++) {
    acts.push(act({ id: `b${i}`, sport: 'bike', distance: 60000, duration: 7200, avgHr: 140, start: T0 + i * 3 * DAYMS }));
    acts.push(act({ id: `l${i}`, sport: 'run', distance: 12000, duration: 3600, avgHr: 150, start: T0 + i * 3 * DAYMS + DAYMS }));
  }
  const g = computeGame(acts, settings, T0 + 125 * DAYMS);
  const forest = g.areas.list.find((a) => a.area.id === 'skovene');
  assert.equal(forest.unlocked, true);
  const forestBosses = new Set(areaById('skovene').bosses);
  const later = g.bosses.weeks.filter((w) => w.weekStart >= forest.unlockedAt);
  assert.ok(later.some((w) => w.results.some((r) => forestBosses.has(r.boss.id))), 'skovens bosser er med i puljen');
  const earlier = g.bosses.weeks.filter((w) => w.weekStart < forest.unlockedAt);
  assert.ok(earlier.every((w) => w.results.every((r) => !forestBosses.has(r.boss.id))));
});

test('kapitel pr. område i historien og i "Siden sidst"; områder overføres ved Ny sæson+', () => {
  const acts = Array.from({ length: 30 }, (_, i) => act({ id: `r${i}`, sport: 'run', distance: 10000, duration: 3600, avgHr: 150, start: T0 + i * 2 * DAYMS }));
  const g1 = computeGame(acts.slice(0, 2), settings, T0 + 60 * DAYMS);
  const snap = makeSnapshot(g1);
  const g2 = computeGame(acts, settings, T0 + 60 * DAYMS);
  assert.ok(g2.chapters.some((c) => c.id === 'omraade-vadehavet' && c.unlocked));
  const forestUnlocked = g2.areas.list.find((a) => a.area.id === 'skovene').unlocked;
  assert.equal(g2.chapters.find((c) => c.id === 'omraade-skovene').unlocked, forestUnlocked);
  if (forestUnlocked) assert.ok(diffEvents(snap, g2).some((e) => e.type === 'chapter' && e.chapter.id === 'omraade-skovene'));
  const carry = carryFromGame(g2, T0 + 60 * DAYMS);
  const g3 = computeGame([], { ...settings, createdAt: T0 + 60 * DAYMS }, T0 + 61 * DAYMS, { player: { carry } });
  assert.deepEqual(g3.areas.list.filter((a) => a.unlocked).map((a) => a.area.id), g2.areas.list.filter((a) => a.unlocked).map((a) => a.area.id));
});

test('balance: Skovene kræver 60 km løb, Vulkanøen niveau 16 og Kona niveau 25', () => {
  assert.equal(areaById('skovene').req.km.run, 60);
  assert.equal(areaById('vulkanoeen').req.level, 16);
  assert.equal(areaById('kona').req.level, 25);
  assert.equal(areaUnlocked(areaById('kona'), { km: { swim: 40, bike: 2000, run: 500 }, trials: 3, level: 24 }), false);
  assert.equal(areaUnlocked(areaById('kona'), { km: { swim: 40, bike: 2000, run: 500 }, trials: 3, level: 25 }), true);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeGame } from '../src/game/engine.js';
import { computeStartPack, isPrehistory, gameStartOf } from '../src/game/startpack.js';
import { carryFromGame, newSeasonPlus } from '../src/game/finale.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';
import { START_PACK } from '../src/config/economy.js';
import { xpForLevel, levelFor } from '../src/config/game.js';

const DAY = 86400000;
const NOW = new Date(2026, 10, 29, 20).getTime();
const ACTS = attachSummaries(generateSampleActivities(NOW));
const BASE = sampleSettings(NOW);
const START = NOW - 14 * DAY; // spillet startede for 2 uger siden

test('startdato: før = forhistorie, efter = med i spillet; uden dato er intet forhistorie', () => {
  assert.equal(isPrehistory({ start: START - 1 }, START), true);
  assert.equal(isPrehistory({ start: START }, START), false);
  assert.equal(gameStartOf({}), -Infinity);
  assert.equal(gameStartOf({ createdAt: START }), START);
});

test('aktiviteter før startdatoen giver ingen point, guld, boss-skade, badges eller udforsker-belønning', () => {
  const g = computeGame(ACTS, { ...BASE, createdAt: START }, NOW);
  const pre = g.activityCards.filter((c) => c.start < START);
  const post = g.activityCards.filter((c) => c.start >= START);
  assert.ok(pre.length > 50 && post.length > 5);
  assert.ok(pre.every((c) => c.archived && c.points === 0 && c.wouldPoints > 0), 'arkivkort');
  assert.ok(pre.every((c) => c.newCells === 0 && c.newRecords.length === 0));
  assert.ok(post.every((c) => !c.archived && c.points > 0));
  assert.ok(g.comboCards.filter((c) => c.start < START).every((c) => c.points === 0));
  assert.equal(g.points.total, post.reduce((s, c) => s + c.points, 0) + g.comboCards.reduce((s, c) => s + c.points, 0) + g.points.bosses + g.points.trials);
  assert.ok(g.bosses.weeks.every((w) => w.weekStart + 7 * DAY > START), 'ingen bosser i uger før start');
  assert.ok(g.badges.filter((b) => b.earned).every((b) => b.at >= START), 'ingen badges fra forhistorien');
  assert.ok(g.gold.ledger.every((l) => l.at >= START), 'intet guld fra forhistorien');
  assert.equal(g.prehistory.count, pre.length);
  // Men forhistorien bruges stadig: statistik, skaderisiko og rekorder
  assert.ok(g.weekly.length > 8);
  assert.ok(g.load.current.ratio != null);
  assert.ok(g.records.board.find((r) => r.def.id === 'run-5k').entry);
});

test('en gammel fil importeret senere giver heller ingen belønning (reglen går på starttidspunktet)', () => {
  const settings = { ...BASE, createdAt: START };
  const recent = ACTS.filter((a) => a.start >= START);
  const before = computeGame(recent, settings, NOW, { player: { startPack: { xp: 500, at: START } } });
  const old = ACTS.filter((a) => a.start < START);
  const after = computeGame([...recent, ...old], settings, NOW, { player: { startPack: { xp: 500, at: START } } });
  assert.ok(after.activityCards.filter((c) => c.start < START).every((c) => c.points === 0));
  // Gamle ture ændrer normaliseringen af de nye (forhistorien bruges som udgangspunkt), men giver i sig selv intet:
  const gainedFromOld = after.activityCards.filter((c) => c.start < START).reduce((s, c) => s + c.points, 0);
  assert.equal(gainedFromOld, 0);
  assert.equal(after.gold.ledger.filter((l) => l.at < START).length, 0);
  assert.equal(after.prehistory.count, old.length);
  assert.equal(before.prehistory.count, 0);
});

test('en rekord i forhistorien er udgangspunktet – kun en ny rekord efter start giver bonus', () => {
  const mk = (id, start, t5k) => ({ id, sport: 'run', start, duration: 2400, distance: 8000, avgHr: 150, summary: { best: { dist: { 5000: t5k }, win: {} } } });
  const settings = { raceDistance: 'olympic', raceDate: NOW + 100 * DAY, maxHr: 190, createdAt: START };
  const acts = [mk('a', START - 30 * DAY, 1400), mk('b', START - 10 * DAY, 1300), mk('c', START + DAY, 1320), mk('d', START + 2 * DAY, 1250)];
  const g = computeGame(acts, settings, NOW);
  const card = (id) => g.activityCards.find((c) => c.id === id);
  assert.equal(card('b').newRecords.length, 0, 'forhistorien giver ingen rekordbonus');
  assert.equal(card('c').newRecords.length, 0, 'langsommere end rekorden fra forhistorien');
  assert.ok(card('d').newRecords.some((r) => r.key === 'run-5k'), 'slår forhistoriens rekord');
  assert.equal(g.records.board.find((r) => r.def.id === 'run-5k').entry.previous.value, 1300);
  assert.equal(g.gold.ledger.filter((l) => l.kind === 'record').length, 1);
});

test('startpakke: start-XP med loft, Veteran ved over 6 måneders historik og én kiste', () => {
  const big = computeStartPack({ count: 300, points: 1e6, first: NOW - 400 * DAY }, NOW);
  assert.equal(big.xp, xpForLevel(START_PACK.maxLevel));
  assert.equal(levelFor(big.xp).level, START_PACK.maxLevel);
  assert.equal(big.veteran, true);
  assert.equal(big.chest, START_PACK.chestTier);
  const small = computeStartPack({ count: 10, points: 800, first: NOW - 60 * DAY }, NOW);
  assert.equal(small.xp, Math.round(800 * START_PACK.xpShare));
  assert.equal(small.veteran, false);
  assert.equal(computeStartPack({ count: 0, points: 0 }, NOW), null, 'ingen forhistorie, ingen pakke');
});

test('startpakken giver XP, kiste og titlen Veteran i spillet', () => {
  const pack = computeStartPack({ count: 90, points: 20000, first: NOW - 220 * DAY }, START);
  const g = computeGame(ACTS, { ...BASE, createdAt: START }, NOW, { player: { startPack: pack } });
  const g0 = computeGame(ACTS, { ...BASE, createdAt: START }, NOW);
  assert.equal(g.points.total - g0.points.total, pack.xp);
  assert.ok(g.chests.list.some((c) => c.id === 'startpakke'));
  assert.ok(g.cosmetics.has('titel-veteran'));
});

test('første import: "Siden sidst" viser startpakken – ikke hundredvis af kort', () => {
  const empty = computeGame([], { ...BASE, createdAt: START }, NOW);
  const snap = makeSnapshot(empty);
  const pack = computeStartPack({ count: 90, points: 20000, first: NOW - 220 * DAY }, NOW);
  const g = computeGame(ACTS.filter((a) => a.start < START), { ...BASE, createdAt: START }, NOW, { player: { startPack: pack } });
  const ev = diffEvents(snap, g);
  assert.equal(ev[0].type, 'startPack');
  assert.equal(ev.filter((e) => e.type === 'card' || e.type === 'moreCards').length, 0);
  assert.equal(ev.filter((e) => e.type === 'record').length, 0);
  assert.ok(ev.some((e) => e.type === 'chest'));
  assert.ok(ev.some((e) => e.type === 'xp'));
});

test('eksempeldata giver fortsat point (startdatoen ligger før dem)', () => {
  const g = computeGame(ACTS, { ...BASE, createdAt: ACTS[0].start - DAY }, NOW);
  assert.equal(g.prehistory.count, 0);
  assert.ok(g.activityCards.every((c) => !c.archived));
});

test('Ny sæson+: startdatoen nulstilles, gamle ture bliver forhistorie, men niveau, guld og badges beholdes', () => {
  const settings = { ...BASE, createdAt: ACTS[0].start - DAY };
  const before = computeGame(ACTS, settings, NOW);
  const carry = carryFromGame(before, NOW);
  const next = newSeasonPlus({}, settings, { raceDistance: 'full', raceDate: NOW + 300 * DAY }, NOW, carry);
  assert.equal(next.settings.createdAt, NOW);
  assert.equal(next.player.prestige, 1);
  const after = computeGame(ACTS, next.settings, NOW, { player: next.player });
  assert.ok(after.activityCards.every((c) => c.archived), 'alle gamle ture er nu forhistorie');
  assert.equal(after.points.total, before.points.total, 'samme XP');
  assert.equal(after.points.level, before.points.level, 'samme niveau');
  assert.equal(after.gold.balance, before.gold.balance, 'samme guld');
  assert.deepEqual(after.badges.filter((b) => b.earned).map((b) => b.id).sort(), before.badges.filter((b) => b.earned).map((b) => b.id).sort(), 'badges beholdes');
  // Ny træning efter den nye start giver point igen
  const fresh = { id: 'ny', sport: 'run', start: NOW + DAY, duration: 3600, distance: 10000, avgHr: 140 };
  const later = computeGame([...ACTS, fresh], next.settings, NOW + 2 * DAY, { player: next.player });
  assert.ok(later.activityCards.find((c) => c.id === 'ny').points > 0);
  assert.ok(later.points.total > after.points.total);
});

test('ingen badges ud fra forhistoriens tilstand (fx fuld energibar fra gamle hviledage)', () => {
  const old = ACTS.filter((a) => a.start < NOW - 10 * DAY);
  const g = computeGame(old, { ...BASE, createdAt: NOW - 3600e3 }, NOW);
  assert.equal(g.badges.filter((b) => b.earned).length, 0);
});

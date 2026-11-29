import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riegel, prognosis, raceGrade, prepScore, finaleState, recordRace, newSeasonPlus, parseClock } from '../src/game/finale.js';
import { RACE_DISTANCES } from '../src/config/distances.js';
import { EMPTY_PLAYER } from '../src/game/gear.js';
import { buyCosmetic, setStyle } from '../src/game/chests.js';
import { bossWeeks } from '../src/game/bosses.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

const DAY = 86400000;

test('Riegel: 10 km ud fra 5 km', () => {
  assert.ok(Math.abs(riegel(1200, 5000, 10000) - 1200 * 2 ** 1.06) < 1e-9);
});

test('prognose for olympisk distance ud fra CSS, cykelfart og 10 km-rekord', () => {
  const p = prognosis({ race: RACE_DISTANCES.olympic, cssPace: 96, bike20Kmh: 36, runRecords: [{ meters: 10000, sec: 2700 }, { meters: 5000, sec: 1300 }] });
  assert.equal(p.swim, 15 * 100); // (96 + 4) s/100 m × 15
  assert.equal(p.bike, Math.round((40 / (36 * 0.9)) * 3600));
  assert.equal(p.run, Math.round(2700 * 1.07), '10 km-rekorden er nærmest – kun træthedstillæg');
  assert.equal(p.total, p.swim + p.bike + p.run + 240);
  assert.equal(p.basis.run, 'rekord på 10 km');
});

test('prognose uden data bruger standardværdier', () => {
  const p = prognosis({ race: RACE_DISTANCES.sprint });
  assert.ok(p.total > 3600 && p.total < 3 * 3600);
  assert.equal(p.basis.swim, 'standardværdi');
});

test('karakter på løbsdagen: S/A/B/C efter tid i forhold til prognosen', () => {
  assert.equal(raceGrade(9500, 10000).grade, 'S');
  assert.equal(raceGrade(9700, 10000).grade, 'S');
  assert.equal(raceGrade(10100, 10000).grade, 'A');
  assert.equal(raceGrade(10500, 10000).grade, 'B');
  assert.equal(raceGrade(11500, 10000).grade, 'C');
});

test('karakter for forberedelsen', () => {
  const perfect = prepScore({ weeks: Array(12).fill({ count: 5 }), trials: 3, acwrDays: Array(30).fill({ status: 'green' }), contractsChosen: 4, contractsCompleted: 4 });
  assert.equal(perfect.score, 100);
  assert.equal(perfect.grade, 'S');
  const weak = prepScore({ weeks: Array(12).fill({ count: 1 }), trials: 0, acwrDays: Array(30).fill({ status: 'red' }), contractsChosen: 4, contractsCompleted: 0 });
  assert.equal(weak.grade, 'C');
});

test('tider kan skrives som t:mm:ss eller mm:ss', () => {
  assert.equal(parseClock('2:45:30'), 9930);
  assert.equal(parseClock('45:30'), 2730);
  assert.equal(parseClock('abc'), null);
  assert.equal(parseClock(''), null);
});

test('finalen er aktiv på løbsdagen og op til 14 dage efter – indtil løbet er registreret', () => {
  const race = new Date(2027, 5, 13, 8).getTime();
  const g = (now) => ({ raceDate: race, now });
  assert.equal(finaleState(g(race - DAY), EMPTY_PLAYER).active, false);
  assert.equal(finaleState(g(race + 3600e3), EMPTY_PLAYER).active, true);
  assert.equal(finaleState(g(race + 3600e3), EMPTY_PLAYER).raceDay, true);
  assert.equal(finaleState(g(race + 10 * DAY), EMPTY_PLAYER).active, true);
  assert.equal(finaleState(g(race + 20 * DAY), EMPTY_PLAYER).active, false);
  const { player } = recordRace(EMPTY_PLAYER, { raceDate: race, distance: 'olympic', finish: 9900, prognosis: { total: 10000 }, prep: { grade: 'A', score: 75 } }, race + DAY);
  const st = finaleState(g(race + 2 * DAY), player);
  assert.equal(st.active, false);
  assert.equal(st.done.grade, 'A');
  assert.equal(st.awaitingNewSeason, true);
});

test('løbet gemmes i Hall of Fame og kan kun registreres én gang', () => {
  const race = new Date(2027, 5, 13, 8).getTime();
  const data = { raceDate: race, distance: 'olympic', finish: 9600, splits: { swim: 1500 }, prognosis: { total: 10000 }, prep: { grade: 'S', score: 90 } };
  const { player, race: r } = recordRace(EMPTY_PLAYER, data, race);
  assert.equal(r.grade, 'S');
  assert.equal(player.races.length, 1);
  assert.throws(() => recordRace(player, data, race), /allerede/);
  assert.throws(() => recordRace(EMPTY_PLAYER, { ...data, finish: 0 }, race), /sluttid/);
});

test('Ny sæson+: nyt mål, prestige-stjerne, og niveau/kosmetik/titler beholdes', () => {
  const now = new Date(2027, 5, 14).getTime();
  let p = buyCosmetic(EMPTY_PLAYER, 'hat-krone', 1, { gold: 5000 });
  p = setStyle(p, 'hat', 'hat-krone');
  const settings = { raceDistance: 'olympic', raceDate: now - DAY, playerName: 'Helt', maxHr: 188 };
  const next = newSeasonPlus(p, settings, { raceDistance: 'half', raceDate: now + 200 * DAY }, now);
  assert.equal(next.player.prestige, 1);
  assert.equal(next.player.style.hat, 'hat-krone', 'kosmetik beholdes');
  assert.equal(next.player.cosmetics.length, 1);
  assert.equal(next.settings.raceDistance, 'half');
  assert.equal(next.settings.playerName, 'Helt');
  assert.equal(next.settings.maxHr, 188);
  assert.throws(() => newSeasonPlus(p, settings, { raceDistance: 'half', raceDate: now - DAY }, now), /fremtiden/);
  assert.equal(newSeasonPlus(next.player, next.settings, { raceDistance: 'full', raceDate: now + 400 * DAY }, now).player.prestige, 2);
});

test('Ny sæson+: bosserne får +10 % HP pr. stjerne, og niveauet er det samme', () => {
  const acts = [{ id: 'a', sport: 'run', start: new Date(2026, 10, 24, 8).getTime(), duration: 3600, ascent: 50 }];
  const now = new Date(2026, 10, 26).getTime();
  const hp0 = bossWeeks(acts, [], { now })[0].results.map((r) => r.hp);
  const hp1 = bossWeeks(acts, [], { now, prestige: 1 })[0].results.map((r) => r.hp);
  hp0.forEach((h, i) => assert.equal(hp1[i], Math.round(h * 1.1)));
  const t = new Date(2026, 10, 29, 20).getTime();
  const all = attachSummaries(generateSampleActivities(t));
  const g0 = computeGame(all, sampleSettings(t), t);
  const g1 = computeGame(all, sampleSettings(t), t, { player: { prestige: 1 } });
  assert.equal(g1.prestige, 1);
  assert.ok(g1.points.level >= g0.points.level - 1, 'niveauet beholdes (kun bosser bliver sværere)');
});

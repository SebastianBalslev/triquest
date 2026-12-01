import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { townStats, requirements, buildingLevel, monuments, townFigures, townTime, buildTown, carryTown, addStats, ornaments, lightRestDays, stableWeeks, residents, chooseTownBranch, migrateCarried, winterWeeks, winterDecor } from '../src/game/town.js';
import { TOWN, buildingById } from '../src/config/town.js';
import { computeGame } from '../src/game/engine.js';
import { carryFromGame } from '../src/game/finale.js';
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { townSvg } from '../src/ui/art/townSvg.js';

const WEEK = 7 * DAYMS;
const swim = buildingById('svoem');

test('10 trin pr. kernebygning med stigende krav – skaleret efter måldistancen (Ironman 1,5)', () => {
  for (const b of TOWN.buildings) {
    assert.equal(b.req.length, 10, b.id);
    assert.ok(b.req.every((r, i) => i === 0 || r > b.req[i - 1]), `${b.id}: stigende`);
    assert.equal(b.branches.length, 2);
    for (const br of b.branches) assert.equal(br.tiers.length, 5, `${b.id}/${br.id}`);
  }
  assert.equal(TOWN.scale.full, 1.5);
  assert.deepEqual(requirements(swim, 'full'), swim.req.map((r) => Math.round(r * 1.5)));
  assert.deepEqual(requirements(buildingById('hvile'), 'sprint'), buildingById('hvile').req, 'hviledage skaleres ikke');
  const b = buildingLevel(swim, 25, 'half');
  assert.deepEqual([b.level, b.name, b.next.level], [2, 'Svømmehal', 3]);
});

test('retning på trin 5: uden valg står bygningen stille; valget giver eget navn for trin 6–10', () => {
  const value = swim.req[7] + 1; // nok til trin 8
  const none = buildingLevel(swim, value, 'half');
  assert.deepEqual([none.level, none.needsChoice, none.next], [5, true, null]);
  const comp = buildingLevel(swim, value, 'half', 'konkurrence');
  assert.deepEqual([comp.level, comp.needsChoice, comp.name], [8, false, 'Konkurrencebassinet: Buet tag']);
  assert.equal(buildingLevel(swim, value, 'half', 'wellness').name, 'Wellnessbadet: Glaskuppel');
  // Valget gemmes; at skifte koster meget guld
  let p = chooseTownBranch({}, 'svoem', 'konkurrence', T0, { gold: 0, level: 5 });
  assert.equal(p.townChoices.svoem.branch, 'konkurrence');
  assert.throws(() => chooseTownBranch(p, 'svoem', 'wellness', T0 + 1, { gold: 100, level: 8 }), /koster 3000 guld/);
  p = chooseTownBranch(p, 'svoem', 'wellness', T0 + 1, { gold: 5000, level: 8 });
  assert.equal(p.townRechoices[0].price, TOWN.rechoosePrice);
  assert.throws(() => chooseTownBranch({}, 'svoem', 'wellness', T0, { gold: 0, level: 4 }), /trin 5/);
  const g = computeGame([], { raceDate: T0 + 100 * DAYMS, createdAt: T0 }, T0 + 1, { player: p });
  assert.equal(g.gold.spent, TOWN.rechoosePrice);
});

test('uendelig pynt efter trin 10: hver detalje kræver 15 % mere end den forrige', () => {
  const o = ornaments(0, 100);
  assert.deepEqual([o.count, o.need], [0, 100]);
  assert.equal(ornaments(100, 100).count, 1);
  assert.equal(ornaments(214, 100).count, 1, '100 + 115 = 215 til nr. 2');
  assert.equal(ornaments(215, 100).count, 2);
  assert.equal(ornaments(215, 100).need, Math.round(100 * 1.15 ** 2));
  const top = buildingLevel(swim, swim.req[9] + swim.ornament.base * 2.2, 'half', 'wellness');
  assert.deepEqual([top.level, top.ornaments.count], [10, 2]);
  assert.ok(top.progress > 0 && top.progress < 1);
});

test('præstationsbygninger, kvarterer og byens tal', () => {
  const acts = [
    act({ sport: 'swim', subSport: 'openwater', distance: 1500, start: T0, waterTemp: 22 }), act({ sport: 'swim', subSport: 'pool', distance: 1500, start: T0 + DAYMS, waterTemp: 4 }),
    act({ sport: 'run', distance: 10000, start: T0 + 2 * DAYMS, ascent: 300 }), act({ sport: 'bike', distance: 40000, start: T0 + 3 * DAYMS, ascent: 700 }),
  ];
  const st = townStats(acts, { restDays: [{ t: 1 }], bricks: 2, cells: 120, badges: 5, upgrades: 1 });
  assert.deepEqual([st.openSwims, st.ascentKm, st.bricks, st.cells, st.badges, st.upgrades], [1, 1, 2, 120, 5, 1]);
  const t = (level) => buildTown({ activities: acts, restDays: [], raceDistance: 'half', now: T0 + 4 * DAYMS, level, bricks: 2, cells: 120, badges: 5, upgrades: 1 });
  assert.deepEqual(t(10).quarters.filter((q) => q.unlocked).map((q) => q.id), ['centrum']);
  assert.deepEqual(t(15).quarters.filter((q) => q.unlocked).map((q) => q.id), ['centrum', 'havn']);
  assert.deepEqual(t(40).quarters.filter((q) => q.unlocked).map((q) => q.id), ['centrum', 'havn', 'bjerg', 'strand']);
  const havnebad = (lvl) => t(lvl).extras.find((x) => x.id === 'havnebad');
  assert.equal(havnebad(10).unlocked, false, 'Havnen er ikke låst op endnu');
  assert.deepEqual([havnebad(15).unlocked, havnebad(15).level, havnebad(15).name], [true, 1, 'Badebro']);
  assert.equal(t(40).extras.find((x) => x.id === 'museum').unlocked, true);
  assert.equal(t(40).extras.find((x) => x.id === 'vandrerhjem').level, 1, '120 felter');
  for (const b of TOWN.extra) assert.ok(TOWN.quarters.some((q) => q.id === b.quarter) && b.req.length === 5 && b.tiers.length === 6, b.id);
});

test('haven: lette restitutionsdage (kun zone 1, under 45 min) tæller halvt', () => {
  const light = [act({ start: T0, duration: 1800, zone: 1 }), act({ start: T0 + DAYMS, duration: 3600, zone: 1 }), act({ start: T0 + 2 * DAYMS, duration: 1800, zone: 2 })]
    .map((a, i) => ({ ...a, zone: [1, 1, 2][i] }));
  assert.equal(lightRestDays(light), 1);
  assert.equal(townStats(light, { restDays: [{ t: 1 }, { t: 2 }] }).restDays, 2 + 0.5);
});

test('indbyggere: stiger med uger med stabil træning; byfest ved milepæle', () => {
  const weeks = (n, per = 3) => Array.from({ length: n }, (_, w) => Array.from({ length: per }, (_, i) => act({ start: T0 + w * WEEK + i * DAYMS, duration: 1800 }))).flat();
  assert.equal(stableWeeks(weeks(5)).length, 5);
  assert.equal(stableWeeks(weeks(5, 2)).length, 0, '2 korte ture er ikke stabil træning');
  const r = residents(stableWeeks(weeks(12)));
  assert.equal(r.count, TOWN.residents.start + TOWN.residents.perStableWeek * 12);
  assert.deepEqual(r.milestones.filter((m) => m.reached).map((m) => m.n), [50]);
  assert.equal(r.next.n, 100);
  // Overførte uger tæller med; milepæle fra tidligere sæsoner er markeret
  const r2 = residents(stableWeeks(weeks(3)), 20);
  assert.deepEqual(r2.milestones.filter((m) => m.reached).map((m) => [m.n, m.carried]), [[50, true], [100, false]]); // 10 + 4 × 23 = 102
});

test('motoren: tal lægges sammen over sæsoner; byfest giver en kiste; kun træning efter startdatoen', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, raceDistance: 'half', createdAt: T0 };
  const acts = [act({ id: 'gl', sport: 'swim', distance: 50000, start: T0 - 20 * DAYMS }),
    ...Array.from({ length: 36 }, (_, i) => act({ id: `s${i}`, sport: 'swim', distance: 2000, start: T0 + Math.floor(i / 3) * WEEK + (i % 3) * DAYMS }))];
  const g = computeGame(acts, settings, T0 + 12 * WEEK);
  const sw = g.town.buildings.find((b) => b.id === 'svoem');
  assert.equal(Math.round(sw.value), 72, 'forhistorien tæller ikke');
  assert.ok(g.chests.list.some((c) => c.id === 'by-indbyggere-50'), 'byfest-kiste');
  const carry = carryFromGame(g, T0 + 12 * WEEK);
  assert.equal(Math.round(carry.town.stats.swimKm), 72);
  const later = [...acts, ...Array.from({ length: 6 }, (_, i) => act({ id: `n${i}`, sport: 'swim', distance: 2000, start: T0 + 13 * WEEK + i * DAYMS }))];
  const g2 = computeGame(later, { ...settings, createdAt: T0 + 13 * WEEK }, T0 + 14 * WEEK, { player: { carry } });
  assert.equal(Math.round(g2.town.buildings.find((b) => b.id === 'svoem').value), 84, 'sæsonerne lægges sammen');
  assert.equal(g2.town.residents.stableWeeks, g.town.residents.stableWeeks + 1, '6 ture i én uge = én stabil uge');
  assert.ok(!g2.chests.list.some((c) => c.id === 'by-indbyggere-50' && !c.carried), 'byfest fra en tidligere sæson giver ikke en ny kiste');
  // Gammelt overført format (liste af kvarterer) migreres
  assert.equal(migrateCarried([{ buildings: [{ id: 'svoem', level: 3 }] }]).stats.swimKm, swim.req[2]);
  assert.deepEqual(addStats({ swimKm: 10, badges: 9 }, { swimKm: 2, badges: 3 }), { swimKm: 12, badges: 3 });
});

test('statuer, figurer og tid', () => {
  const boss = (id, at) => ({ boss: { id, name: id, color: '#fff' }, defeated: true, defeatedAt: at, counts: true });
  assert.deepEqual(monuments([boss('kraken', 3), boss('kraken', 9)], [{ start: 4, test: { id: 'run5k', name: '5 km' } }], [{ id: 'boss-lavinen' }]).map((m) => m.id), ['boss-lavinen', 'boss-kraken', 'trial-run5k']);
  assert.deepEqual(townFigures([act({ sport: 'run', start: T0 })], T0 + DAYMS), { swim: 0, bike: 0, run: 1 });
  assert.deepEqual(townTime(new Date(2026, 3, 10, 9).getTime()), { season: 'spring', time: 'day' });
});

test('"Siden sidst": nye byggetrin, kvarterer og byfester', () => {
  const settings = { raceDate: T0 + 300 * DAYMS, raceDistance: 'half', createdAt: T0 - DAYMS };
  const acts = Array.from({ length: 36 }, (_, i) => act({ id: `s${i}`, sport: 'swim', distance: 2000, start: T0 + Math.floor(i / 3) * WEEK + (i % 3) * DAYMS }));
  const g1 = computeGame(acts.slice(0, 2), settings, T0 + 2 * DAYMS);
  const g2 = computeGame(acts, settings, T0 + 12 * WEEK);
  const evs = diffEvents(makeSnapshot(g1), g2);
  const up = evs.find((e) => e.type === 'town');
  assert.ok(up.upgrades.some((u) => u.id === 'svoem' && u.to > u.from));
  assert.ok(evs.some((e) => e.type === 'townParty' && e.n === 50));
  const { town, ...old } = makeSnapshot(g1);
  assert.ok(!diffEvents(old, g2).some((e) => e.type === 'town'), 'gammelt snapshot uden by');
  assert.deepEqual(Object.keys(carryTown(g2.town)), ['stats', 'stableWeeks', 'winterWeeks', 'monuments']);
});

test('byggeplads halvvejs mod næste trin (der sker noget mellem trinene)', () => {
  const at = (v) => buildingLevel(swim, v, 'half');
  assert.equal(at(25).construction, false, '5 af 25 km mod trin 3');
  assert.equal(at(33).construction, true, '13 af 25 km mod trin 3');
  assert.equal(buildingLevel(swim, swim.req[6], 'half').construction, false, 'trin 5 uden retning: intet byggeri');
  assert.equal(TOWN.constructionAt, 0.5);
});

test('vinterpynt: uger med 3+ aktiviteter i dec.–feb., fast rækkefølge, kun synlig om vinteren', () => {
  const W = new Date(2026, 11, 7, 8).getTime(); // mandag i december
  const week = (w, n, base = W) => Array.from({ length: n }, (_, i) => act({ id: `w${base}-${w}-${i}`, sport: 'run', distance: 5000, start: base + w * WEEK + i * DAYMS }));
  const dec = [...week(0, 3), ...week(1, 2), ...week(2, 4)]; // uge 2 har kun 2 aktiviteter
  assert.equal(winterWeeks(dec).length, 2);
  assert.equal(winterWeeks(week(0, 5, new Date(2026, 2, 2, 8).getTime())).length, 0, 'marts tæller ikke');
  const d = winterDecor(dec, 0, 'winter');
  assert.deepEqual(d.pieces.map((p) => p.id), TOWN.winterDecor.pieces.slice(0, 2).map((p) => p.id));
  assert.equal(d.next.id, TOWN.winterDecor.pieces[2].id);
  assert.equal(winterDecor(dec, 0, 'summer').visible, false);
  assert.equal(winterDecor(dec, 3, 'winter').count, 5, 'overført fra tidligere sæsoner');
  assert.equal(winterDecor([], 99).count, TOWN.winterDecor.pieces.length);
  // I motoren: kun aktiviteter efter startdatoen, overføres ved Ny sæson+ og vises igen næste vinter
  const settings = { raceDate: W + 300 * DAYMS, raceDistance: 'half', createdAt: W + 7 * DAYMS };
  const g = computeGame(dec, settings, W + 3 * WEEK);
  assert.equal(g.town.winter.count, 1, 'uge 1 ligger før startdatoen');
  const carried = carryTown(g.town);
  assert.equal(carried.winterWeeks, 1);
  const next = buildTown({ activities: [], restDays: [], raceDistance: 'half', now: new Date(2027, 11, 20).getTime(), level: 1, carried });
  assert.deepEqual([next.winter.count, next.winter.visible], [1, true]);
  const svg = townSvg(next);
  assert.ok(svg.includes('winter-decor'));
  assert.ok(!townSvg(buildTown({ activities: [], restDays: [], raceDistance: 'half', now: new Date(2027, 6, 20).getTime(), level: 1, carried })).includes('winter-decor'), 'ikke om sommeren');
  // Siden sidst
  const g1 = computeGame(dec.slice(0, 3), settings, W + 8 * DAYMS);
  const evs = diffEvents(makeSnapshot(g1), computeGame(dec, settings, W + 3 * WEEK));
  assert.deepEqual(evs.find((e) => e.type === 'town')?.winter, [TOWN.winterDecor.pieces[0].name]);
});

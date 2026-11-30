import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { skillsAt, learnSkill, respecSkills, respecPrice, skillLockReason, skillEffects, sportMastery, pointsSpent, validSkills, migrateSkills } from '../src/game/skills.js';
import { SKILLS, SKILL_BRANCHES, SKILL_COST, EXCLUSIVE_TIERS, skillById } from '../src/config/skills.js';
import { GEAR_CAP } from '../src/config/gear.js';
import { computeGame } from '../src/game/engine.js';
import { normalizePlayer, isNegativeSplit, cadenceOf } from '../src/game/gear.js';
import { distanceHalves } from '../src/game/streams.js';

const M = (lvl) => ({ swim: { level: lvl }, bike: { level: lvl }, run: { level: lvl } });
const settings = { raceDate: T0 + 200 * DAYMS, createdAt: T0 - DAYMS };

test('færdighedernes pointbonusser ligger på 2–5 %', () => {
  for (const s of SKILLS.filter((x) => x.effect.kind === 'points')) assert.ok(s.effect.pct >= 0.02 && s.effect.pct <= 0.05, s.id);
});

test('træet: fire grene med seks færdigheder i tre trin', () => {
  assert.equal(SKILL_BRANCHES.length, 4);
  for (const b of SKILL_BRANCHES) {
    const list = SKILLS.filter((s) => s.branch === b.id);
    assert.equal(list.length, 6, b.id);
    assert.deepEqual([1, 2, 3].map((t) => list.filter((s) => s.tier === t).length), [2, 2, 2]);
  }
  assert.equal(new Set(SKILLS.map((s) => s.id)).size, SKILLS.length);
});

test('krav: trin koster 1/2/3 point (ét point pr. niveau), forrige trin og mesterskab', () => {
  let p = normalizePlayer(null);
  assert.deepEqual([1, 2, 3].map((t) => SKILL_COST[t]), [1, 2, 3]);
  assert.match(skillLockReason(skillById('negativ-split'), { level: 5, mastery: M(1), skills: new Set() }), /trin 1/);
  assert.throws(() => learnSkill(p, 'negativ-split', T0, { level: 5, mastery: M(1) }), /trin 1/);
  p = learnSkill(p, 'morgenrytme', T0, { level: 3, mastery: M(1) }); // 1 point
  assert.throws(() => learnSkill(p, 'negativ-split', T0 + 1, { level: 2, mastery: M(1) }), /Koster 2 point – du har 1/);
  p = learnSkill(p, 'negativ-split', T0 + 1, { level: 3, mastery: M(1) }); // 2 point → 3 brugt
  assert.equal(pointsSpent(skillsAt(p, T0 + 2)), 3);
  assert.throws(() => learnSkill(p, 'gummisaaler', T0 + 2, { level: 3, mastery: M(1) }), /Ingen ledige/);
  assert.throws(() => learnSkill(p, 'morgenrytme', T0 + 2, { level: 9, mastery: M(1) }), /Allerede/);
  // Trin 3 kræver mesterskab og koster 3
  assert.throws(() => learnSkill(p, 'trailkatten', T0 + 2, { level: 9, mastery: M(3) }), /løb-mesterskab 4/);
  assert.throws(() => learnSkill(p, 'trailkatten', T0 + 2, { level: 5, mastery: M(4) }), /Koster 3 point – du har 2/);
  p = learnSkill(p, 'trailkatten', T0 + 2, { level: 6, mastery: M(4) });
  assert.deepEqual([...skillsAt(p, T0 + 3)], ['morgenrytme', 'negativ-split', 'trailkatten']);
  assert.deepEqual([...skillsAt(p, T0 + 0.5)], ['morgenrytme'], 'tidslinje');
  assert.equal(skillsAt(p, T0 - 1).size, 0);
});

test('trin 3 er et valg: kun én af grenens to færdigheder ad gangen', () => {
  for (const b of SKILL_BRANCHES) assert.equal(SKILLS.filter((s) => s.branch === b.id && s.tier === 3).length, 2);
  assert.deepEqual(EXCLUSIVE_TIERS, [3]);
  let p = learnSkill(null, 'morgenrytme', T0, { level: 20, mastery: M(9) });
  p = learnSkill(p, 'negativ-split', T0 + 1, { level: 20, mastery: M(9) });
  p = learnSkill(p, 'trailkatten', T0 + 2, { level: 20, mastery: M(9) });
  assert.throws(() => learnSkill(p, 'langturen', T0 + 3, { level: 20, mastery: M(9) }), /Du har valgt Trailkatten – kun én af dem/);
  // Efter omfordeling kan den anden vælges
  p = respecSkills(p, T0 + 4, { gold: 1000 });
  p = learnSkill(p, 'morgenrytme', T0 + 5, { level: 20, mastery: M(9) });
  p = learnSkill(p, 'negativ-split', T0 + 6, { level: 20, mastery: M(9) });
  p = learnSkill(p, 'langturen', T0 + 7, { level: 20, mastery: M(9) });
  assert.ok(skillsAt(p, T0 + 8).has('langturen'));
});

test('migrering af gemte spil: færdigheder, der ikke længere er råd til, refunderes som point', () => {
  // Gammelt spil (1 point pr. færdighed): niveau 6 med 6 færdigheder, heraf begge i trin 3
  const old = { skillLog: [{ at: T0, skills: ['morgenrytme', 'negativ-split', 'trailkatten', 'langturen', 'andet-pust', 'kildevaeld'] }] };
  assert.deepEqual([...validSkills(old.skillLog[0].skills, 6)], ['morgenrytme', 'negativ-split', 'trailkatten'], '1 + 2 + 3 = 6 point; langturen er i konflikt');
  const { player, removed } = migrateSkills(old, 6, T0 + DAYMS);
  assert.deepEqual(removed, ['langturen', 'andet-pust', 'kildevaeld']);
  assert.equal(player.skillsV, 2);
  assert.deepEqual([...skillsAt(player, T0 + 2 * DAYMS)], ['morgenrytme', 'negativ-split', 'trailkatten']);
  assert.ok(skillsAt(player, T0 + 1).has('langturen'), 'gælder stadig for ture før migreringen (kun fremover)');
  // Kører kun én gang
  assert.equal(migrateSkills(player, 6, T0 + 3 * DAYMS).player.skillLog.length, player.skillLog.length);
  // Et spil, der stadig har råd, ændres ikke
  const ok = migrateSkills({ skillLog: [{ at: T0, skills: ['morgenrytme', 'andet-pust'] }] }, 10, T0 + DAYMS);
  assert.deepEqual(ok.removed, []);
  assert.equal(ok.player.skillLog.length, 1);
  // Motoren regner ledige point ud fra prisen
  const g = computeGame([act({ start: T0 })], settings, T0 + DAYMS, { player });
  assert.equal(g.skills.spent, 6);
  assert.equal(g.skills.free, g.points.level - 6);
});

test('omfordeling giver alle point tilbage og koster stigende guld', () => {
  let p = learnSkill(null, 'andet-pust', T0, { level: 3, mastery: M(1) });
  assert.equal(respecPrice(p), 150);
  assert.throws(() => respecSkills(p, T0 + 1, { gold: 100 }), /Mangler 50 guld/);
  p = respecSkills(p, T0 + 1, { gold: 1000 });
  assert.equal(skillsAt(p, T0 + 2).size, 0);
  assert.equal(skillsAt(p, T0 + 0.5).has('andet-pust'), true, 'gælder stadig for ture før omfordelingen');
  assert.equal(respecPrice(p), 300);
  assert.throws(() => respecSkills(p, T0 + 3, { gold: 1000 }), /ingen færdigheder/);
  p = learnSkill(p, 'kildevaeld', T0 + 4, { level: 3, mastery: M(1) });
  p = respecSkills(p, T0 + 5, { gold: 1000 });
  assert.equal(respecPrice(p), 600);
  // Guldet trækkes fra saldoen
  const g = computeGame([], settings, T0 + 6, { player: p });
  assert.equal(g.gold.spent, 150 + 300);
});

test('negativ split og kadence fra dataserien', () => {
  const stream = { t: [0, 300, 600, 900, 1200], dist: [0, 900, 1800, 3200, 4600] }; // halvvejs (2.300 m) efter ~707 sek.
  const halves = distanceHalves(stream);
  assert.ok(halves.second < halves.first);
  const run = (o) => ({ ...act({ sport: 'run', start: T0 + DAYMS }), summary: o });
  assert.equal(isNegativeSplit(run({ halves: { first: 900, second: 870 } })), true);
  assert.equal(isNegativeSplit(run({ halves: { first: 900, second: 930 } })), false);
  assert.equal(isNegativeSplit(run(null)), false);
  assert.equal(cadenceOf(run({ avgCad: 86 })), 172, 'ét ben → skridt pr. min');
  const fx = skillEffects(run({ halves: { first: 900, second: 870 }, avgCad: 88 }), new Set(['negativ-split', 'let-paa-foedderne']));
  assert.deepEqual(fx.points.map((x) => x.pct), [skillById('negativ-split').effect.pct, skillById('let-paa-foedderne').effect.pct]);
  const bike = { ...act({ sport: 'bike' }), summary: { avgCad: 92 } };
  assert.deepEqual(skillEffects(bike, new Set(['kadenskonge'])).points.map((x) => x.pct), [skillById('kadenskonge').effect.pct]);
  assert.equal(skillEffects({ ...bike, summary: { avgCad: 80 } }, new Set(['kadenskonge'])).points.length, 0);
});

test('motoren: færdigheder virker kun fremover og kun efter startdatoen; deler GEAR_CAP', () => {
  const early = (id, d) => act({ id, sport: 'run', start: T0 + d * DAYMS - 2 * 3600000 }); // kl. 5
  const acts = [early('a', 1), early('b', 3)];
  const p = learnSkill(null, 'morgenrytme', T0 + 2 * DAYMS, { level: 5, mastery: M(1) });
  const g = computeGame(acts, settings, T0 + 4 * DAYMS, { player: p });
  const has = (id) => g.activityCards.find((c) => c.id === id).bonuses.some((b) => b.skill === 'morgenrytme');
  assert.equal(has('a'), false, 'lært efter turen');
  assert.equal(has('b'), true);
  // Loftet: udstyr + færdigheder kan aldrig give over GEAR_CAP
  const many = { skillLog: [{ at: T0, skills: ['vandfornemmelse', 'staerk-afslutning', 'havets-herre', 'distancesvoemmer', 'morgenrytme', 'zen'] }] };
  const swim = { ...act({ id: 's', sport: 'swim', subSport: 'openwater', duration: 3600, distance: 3000, avgHr: 130, start: T0 + DAYMS - 3 * 3600000 }), summary: { halves: { first: 1000, second: 900 } } };
  const g2 = computeGame([swim], settings, T0 + 2 * DAYMS, { player: many });
  const sum = g2.activityCards[0].bonuses.filter((b) => b.skill).reduce((s, b) => s + b.pct, 0);
  // Summen af de seks færdigheder – men aldrig over loftet
  const want = Math.min(GEAR_CAP, many.skillLog[0].skills.reduce((s, id) => s + skillById(id).effect.pct, 0));
  assert.ok(Math.abs(sum - want) < 1e-9, `samlet ${sum}, forventet ${want}`);
  assert.ok(sum <= GEAR_CAP + 1e-9);
});

test('Andet pust og Kildevæld virker på hviledage; færdighedspoint = niveau', () => {
  const acts = [act({ id: 'x', sport: 'run', start: T0 }), act({ id: 'y', sport: 'run', start: T0 + 5 * DAYMS })];
  const now = T0 + 6 * DAYMS;
  const base = computeGame(acts, settings, now);
  const p = { skillLog: [{ at: T0 - DAYMS, skills: ['andet-pust', 'kildevaeld'] }] };
  const g = computeGame(acts, settings, now, { player: p });
  const restDay = (game) => game.energy.days.find((d) => d.type === 'rest' && d.t > T0);
  assert.equal(restDay(g).delta - restDay(base).delta, 5);
  assert.equal(g.materials.earned.kildevand, Math.floor(base.materials.earned.kildevand * 1.5));
  assert.equal(g.skills.points, g.points.level);
  assert.equal(g.skills.free, g.points.level - 2); // to trin 1-færdigheder à 1 point
});

test('mesterskab pr. sportsgren ud fra kortenes point (arkivkort giver 0) og overføres', () => {
  const m = sportMastery([{ sport: 'run', points: 400 }, { sport: 'run', points: 200 }, { sport: 'swim', points: 0 }, { sport: 'combo', points: 99 }]);
  assert.equal(m.run.xp, 600);
  assert.equal(m.run.level, 2);
  assert.equal(m.swim.level, 1);
  assert.equal(sportMastery([], { bike: 1600 }).bike.level, 3);
});

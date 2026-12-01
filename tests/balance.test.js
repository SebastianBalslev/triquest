import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { generateAthlete, profileById, PROFILES } from '../scripts/balance/athletes.js';
import { simulate } from '../scripts/balance/simulate.js';
import { parseSets, transformSource } from '../scripts/balance/overrides.js';
import { evaluate, TARGETS, pausedWeeks } from '../scripts/balance/targets.js';
import { parseArgs } from '../scripts/balance.js';

const WEEK = 7 * 86400000;
const fingerprint = (acts) => acts.map((a) => `${a.id}|${a.start}|${a.duration}|${a.distance}|${a.avgHr}`).join('\n');

test('samme seed giver samme atlet og samme simulering; andet seed giver andre data', () => {
  const p = profileById('nybegynder');
  assert.equal(fingerprint(generateAthlete(p, { seed: 7, weeks: 8 }).activities), fingerprint(generateAthlete(p, { seed: 7, weeks: 8 }).activities));
  assert.notEqual(fingerprint(generateAthlete(p, { seed: 7, weeks: 8 }).activities), fingerprint(generateAthlete(p, { seed: 8, weeks: 8 }).activities));
  const a = simulate({ profile: 'motionist', policy: 'greedy', seed: 3, weeks: 6 });
  const b = simulate({ profile: 'motionist', policy: 'greedy', seed: 3, weeks: 6 });
  assert.deepEqual(a, b);
});

test('generatoren laver gyldige aktiviteter med dataserie-resuméer og periodisering', () => {
  for (const p of PROFILES) {
    const ath = generateAthlete(p, { seed: 1, weeks: 12 });
    const acts = ath.activities;
    assert.ok(acts.length > 10, p.id);
    for (let i = 0; i < acts.length; i++) {
      const a = acts[i];
      assert.ok(['swim', 'bike', 'run'].includes(a.sport), `${p.id}: sport ${a.sport}`);
      assert.ok(a.duration > 0 && a.distance >= 0 && a.avgHr > 60 && a.avgHr < p.maxHr, `${p.id}: ${a.id}`);
      assert.ok(a.summary?.hrHist && a.summary.v, 'resumé fra dataserien');
      if (i) assert.ok(a.start >= acts[i - 1].start, 'kronologisk');
      assert.ok(a.start < ath.start + 12 * WEEK);
      if (a.sport === 'swim' && a.subSport === 'openwater') assert.ok(a.waterTemp != null);
    }
    const outdoorBike = acts.filter((a) => a.sport === 'bike' && a.subSport !== 'indoor');
    assert.ok(outdoorBike.every((a) => a.summary.cells.length > 0), 'GPS på udendørs ture');
    if (p.power) assert.ok(outdoorBike.every((a) => a.summary.hasPower), 'wattmåler');
    assert.equal(acts.some((a) => a.start < ath.gameStart), Boolean(p.prehistoryWeeks), 'forhistorie kun for veteranen');
  }
  // Skadespausen: ingen ture i pauseugerne
  const u = profileById('ujaevn');
  const ath = generateAthlete(u, { seed: 1, weeks: 52 });
  const from = ath.start + u.injury.week * WEEK, to = from + u.injury.weeks * WEEK;
  assert.equal(ath.activities.filter((a) => a.start >= from && a.start < to).length, 0);
  // Eliten tager prøvelserne (uge 6, 12, …)
  const e = generateAthlete(profileById('elite'), { seed: 1, weeks: 52 });
  assert.ok(e.activities.filter((a) => a.start < e.start + 12 * WEEK && a.name?.startsWith('Prøvelse')).length >= 6);
});

test('--set: ændringer i config gælder uden at rette filerne', async () => {
  assert.deepEqual(parseSets(['economy.goldPerPoint=0.15', 'gear.GEAR_CAP=0.25', 'economy.ECONOMY.boss=99']), {
    economy: [{ path: ['goldPerPoint'], value: 0.15 }, { path: ['ECONOMY', 'boss'], value: 99 }], gear: [{ path: ['GEAR_CAP'], value: 0.25 }],
  });
  assert.throws(() => parseSets(['uden-lighedstegn']), /Ugyldig/);
  const load = async (file, sets) => import(`data:text/javascript,${encodeURIComponent(transformSource(readFileSync(new URL(`../src/config/${file}.js`, import.meta.url), 'utf8'), file, parseSets(sets)[file]))}`);
  const eco = await load('economy', ['economy.goldPerPoint=0.15', 'economy.ECONOMY.boss=99']);
  assert.equal(eco.ECONOMY.goldPerPoint, 0.15);
  assert.equal(eco.ECONOMY.boss, 99);
  const gear = await load('gear', ['gear.GEAR_CAP=0.25']);
  assert.equal(gear.GEAR_CAP, 0.25);
  await assert.rejects(() => load('economy', ['economy.findesikke=1']), /Ukendt indstilling/);
  // Hele vejen gennem en separat proces med indlæsningskrogen
  const dir = mkdtempSync(join(tmpdir(), 'tq-bal-'));
  try {
    const out = join(dir, 'r.json');
    const res = spawnSync(process.execPath, ['--import', './scripts/balance/loader.js', './scripts/balance/worker.js', JSON.stringify([{ profile: 'nybegynder', policy: 'greedy', seed: 1, weeks: 2 }]), out],
      { env: { ...process.env, BALANCE_SET: JSON.stringify(parseSets(['economy.goldPerPoint=0.5', 'gear.GEAR_CAP=0.11'])) }, encoding: 'utf8' });
    assert.equal(res.status, 0, res.stderr);
    const data = JSON.parse(readFileSync(out, 'utf8'));
    assert.deepEqual(data.config, { GEAR_CAP: 0.11, goldPerPoint: 0.5 });
    assert.equal(data.runs[0].weeks.length, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  // Kommandolinjen
  const o = parseArgs(['--profile=elite', '--policy', 'saver', '--seed=4', '--weeks=10', '--set', 'gear.GEAR_CAP=0.2', '--compare']);
  assert.deepEqual([o.profiles, o.policies, o.seed, o.weeks, o.sets, o.compare], [['elite'], ['saver'], 4, 10, ['gear.GEAR_CAP=0.2'], true]);
});

/** Konstruér en kørsel med uger, hvor fn(uge) giver ændringer i forhold til et neutralt udgangspunkt. */
function fakeRun(profile, fn = () => ({}), { weeks = 52, injury = null, policy = 'greedy' } = {}) {
  const base = (w) => ({
    week: w, level: 1 + Math.floor(w / 2), xp: w * 500, gold: { balance: 100, earned: w * 300, spent: w * 200, earnedBy: {}, spentBy: {} }, maxBuyable: 900,
    gearOwned: w, shopUnlocked: 0.5, bonusAvg: 0.1, capShare: 0, gearCap: 0.3, bikes: ['landevej'], componentAvg: 1, bikeMastery: 1,
    materials: { earned: 0, spent: 0, balance: 0 }, skills: { learned: w, free: 0 }, areas: w > 6 ? ['vadehavet', 'skovene'] : ['vadehavet'],
    bosses: { defeated: Math.round(w * 0.5), total: w }, contracts: { completed: Math.round(w * 0.6), chosen: w }, chests: { opened: 0, earned: 0 },
    badges: 0, energy: { Frisk: 7 }, hours: 5, points: 600, pph: 120, unlocks: 1, events: ['Udstyr: +1'],
  });
  return { profile, profileName: profile, policy, policyName: policy, seed: 1, injury, weeks: Array.from({ length: weeks }, (_, i) => ({ ...base(i + 1), ...fn(i + 1) })) };
}
const rules = (runs) => new Set(evaluate(runs).map((w) => w.rule));

test('advarselsreglerne udløses korrekt på konstruerede data', () => {
  // Neutral kørsel: ingen advarsler
  assert.equal(evaluate([fakeRun('motionist', (w) => ({ areas: ['a', 'b', 'c', 'd', 'e'] }))]).length, 0);
  // Guld bliver liggende
  assert.ok(rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), gold: { balance: w > 10 && w < 20 ? 5000 : 100, earned: 0, spent: 0, earnedBy: {}, spentBy: {} } }))]).has('idle-gold'));
  // Intet nyt at låse op / lang tid mellem niveauer
  const stuck = rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), level: Math.min(w, 20), unlocks: w > 30 && w < 40 ? 0 : 1 }))]);
  assert.ok(stuck.has('no-unlock') && stuck.has('level-gap'));
  // Fejl fundet i rapporten: en nybegynder med 4–5 uger mellem niveauer og enkelte oversprungne uger skal give en advarsel
  const skipper = rules([fakeRun('nybegynder', (w) => ({ areas: Array(5).fill('x'), level: w <= 36 ? Math.floor(w / 2) : w < 42 ? 18 : 19, hours: [38, 39, 41].includes(w) ? 0 : 3 }))]);
  assert.ok(skipper.has('level-gap'), 'oversprungne enkeltuger fritager ikke');
  // … men ikke, når atleten slet ikke træner (skadespause)
  const paused = rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), level: w > 30 && w < 40 ? 15 : Math.floor(w / 2), unlocks: w > 30 && w < 40 ? 0 : 1, hours: w > 30 && w < 40 ? 0 : 5 }))]);
  assert.ok(!paused.has('no-unlock') && !paused.has('level-gap'));
  // Nybegynder uden område 2 efter 12 uger · Motionist uden alle områder
  assert.ok(rules([fakeRun('nybegynder', () => ({ areas: ['vadehavet'] }))]).has('beginner-area'));
  assert.ok(rules([fakeRun('motionist')]).has('motionist-areas'));
  // Elite låser for meget op for tidligt
  assert.ok(rules([fakeRun('elite', () => ({ shopUnlocked: 1, areas: Array(5).fill('x'), bikes: Array(4).fill('b'), skills: { learned: 30, free: 0 } }))]).has('elite-unlock'));
  // Boss- og kontraktrate
  const rates = rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), bosses: { defeated: w, total: w }, contracts: { completed: 0, chosen: w } }))]);
  assert.ok(rates.has('boss-rate') && rates.has('contract-rate'));
  // Udstyrsbonus når loftet før uge 20
  assert.ok(rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), capShare: w > 10 ? 0.8 : 0 }))]).has('gear-cap'));
  assert.ok(!rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), capShare: w === 7 ? 0.9 : 0.2 }))]).has('gear-cap'), 'én enkelt topuge er ikke et loft');
  // Point pr. time ikke fair (elite > 2 × nybegynder)
  assert.ok(rules([fakeRun('elite', () => ({ pph: 300 })), fakeRun('nybegynder', () => ({ pph: 100 }))]).has('pph-fair'));
  assert.ok(!rules([fakeRun('elite', () => ({ pph: 150 })), fakeRun('nybegynder', () => ({ pph: 100 }))]).has('pph-fair'));
  // Skadespause: langsom comeback udløser, hurtigt comeback gør ikke
  const injury = { week: 24, weeks: 4 };
  assert.ok(rules([fakeRun('ujaevn', (w) => ({ areas: Array(5).fill('x'), pph: w > 28 && w <= 30 ? 50 : 120 }), { injury })]).has('comeback'));
  assert.ok(!rules([fakeRun('ujaevn', (w) => ({ areas: Array(5).fill('x'), pph: w > 28 && w <= 30 ? 110 : 120 }), { injury })]).has('comeback'));
  assert.ok(TARGETS.idleGoldWeeks > 0);
  // Uger uden nogen belønning: 3 uger i træk → gul; 2 → ingen; pauser tæller ikke
  assert.ok(rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), rewards: w >= 20 && w < 23 ? 0 : 1 }))]).has('no-reward'));
  assert.ok(!rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), rewards: w >= 20 && w < 22 ? 0 : 1 }))]).has('no-reward'));
  assert.ok(!rules([fakeRun('motionist', (w) => ({ areas: Array(5).fill('x'), rewards: w >= 20 && w < 24 ? 0 : 1, hours: w >= 20 && w < 24 ? 0 : 5 }))]).has('no-reward'));
  // Motionisten: ≥ 90 % låst op i uge 30 → gul advarsel; under 90 % → ingen
  const full = () => ({ areas: Array(5).fill('x'), shopUnlocked: 1, bikes: Array(4).fill('b'), skills: { learned: 24, free: 0 } });
  const mu = evaluate([fakeRun('motionist', full)]).filter((x) => x.rule === 'motionist-unlock');
  assert.equal(mu.length, 1);
  assert.equal(mu[0].level, 'yellow');
  assert.ok(!rules([fakeRun('motionist', () => ({ areas: Array(5).fill('x') }))]).has('motionist-unlock'));
});

test('pauser: kun mindst 3 uger i træk uden træning er en pause', () => {
  const weeks = [3, 0, 3, 0, 0, 3, 0, 0, 0, 0, 3].map((h, i) => ({ week: i + 1, hours: h }));
  assert.deepEqual([...pausedWeeks(weeks, 3)], [7, 8, 9, 10]);
});

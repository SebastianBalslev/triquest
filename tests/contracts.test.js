import { test } from 'node:test';
import assert from 'node:assert/strict';
import { drawContracts, contractProgress, contractById, contractWeight } from '../src/game/contracts.js';
import { CONTRACTS } from '../src/config/contracts.js';
import { chooseContract, EMPTY_PLAYER } from '../src/game/gear.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';
import { startOfWeek, weekKey } from '../src/util/date.js';

const ctx = (over = {}) => ({ weekKey: '2026-U48', season: 'base', classId: 'rider', weakest: 'swim', acwrStatus: 'green', ...over });
const ids = (list) => list.map((c) => c.id);

test('trækningen er deterministisk: samme uge giver samme 3 kontrakter', () => {
  const a = drawContracts(ctx());
  assert.equal(a.length, 3);
  assert.deepEqual(ids(a), ids(drawContracts(ctx())));
  assert.equal(new Set(ids(a)).size, 3, 'ingen dubletter');
});

test('forskellige uger giver (som regel) forskellige tilbud', () => {
  const weeks = Array.from({ length: 12 }, (_, i) => ids(drawContracts(ctx({ weekKey: `2026-U${10 + i}` }))).join(','));
  assert.ok(new Set(weeks).size >= 6, `kun ${new Set(weeks).size} forskellige`);
});

test('én af hver sværhedsgrad, sorteret let → svær', () => {
  const t = drawContracts(ctx()).map((c) => c.tier);
  assert.deepEqual(t, ['easy', 'medium', 'hard']);
});

test('rød skaderisiko: kun hvilekontrakter, der ikke belønner mere belastning', () => {
  for (let w = 1; w <= 20; w++) {
    const list = drawContracts(ctx({ weekKey: `2026-U${w}`, acwrStatus: 'red' }));
    assert.ok(list.length >= 1);
    assert.ok(list.every((c) => c.load === false), `uge ${w}: ${ids(list)}`);
  }
  for (let w = 1; w <= 20; w++) assert.ok(drawContracts(ctx({ weekKey: `2026-U${w}` })).every((c) => c.load !== false), 'ingen hvilekontrakter ved grøn');
});

test('tilpasning: svageste sportsgren og sæson øger chancen', () => {
  const swim3 = contractById('swim3');
  assert.ok(contractWeight(swim3, ctx({ weakest: 'swim' })) > contractWeight(swim3, ctx({ weakest: 'run' })));
  let withWeak = 0;
  for (let w = 1; w <= 40; w++) if (drawContracts(ctx({ weekKey: `2026-U${w}`, weakest: 'swim' })).some((c) => c.weakest === 'swim')) withWeak++;
  assert.ok(withWeak >= 25, `svageste sportsgren i ${withWeak}/40 uger`);
  for (let w = 1; w <= 20; w++) assert.ok(!drawContracts(ctx({ weekKey: `2026-U${w}`, season: 'taper' })).some((c) => c.notSeasons?.includes('taper')), 'ingen lange ture i nedtrapning');
});

test('fremgang: antal ture, minutter, længste tur og brick', () => {
  const ws = new Date(2026, 10, 23).getTime();
  const d = (day, h = 8) => ws + day * 86400000 + h * 3600000;
  const acts = [
    { sport: 'swim', start: d(0), duration: 1800, zone: 2 },
    { sport: 'swim', start: d(2), duration: 2400, zone: 2 },
    { sport: 'run', start: d(3), duration: 4800, zone: 2 },
    { sport: 'swim', start: d(4), duration: 2000, zone: 1 },
  ];
  const swim3 = contractProgress(contractById('swim3'), { activities: acts, weekStart: ws, now: d(6) });
  assert.equal(swim3.value, 3);
  assert.equal(swim3.completed, true);
  assert.equal(swim3.completedAt, d(4) + 2000 * 1000);
  const z2 = contractProgress(contractById('z2-3'), { activities: acts, weekStart: ws, now: d(6) });
  assert.equal(z2.value, 3, 'zone 2 og mindst 30 min');
  const longRun = contractProgress(contractById('long-run'), { activities: acts, weekStart: ws, now: d(6) });
  assert.equal(longRun.value, 80);
  assert.ok(longRun.completed);
  const brick = contractProgress(contractById('brick90'), { activities: acts, bricks: [{ bike: { duration: 4500 }, run: { start: d(5), duration: 1500 } }], weekStart: ws, now: d(6) });
  assert.equal(brick.value, 100);
  assert.ok(brick.completed);
});

test('hvilekontrakt afgøres, når ugen er slut, og brydes af for meget eller hård træning', () => {
  const ws = new Date(2026, 10, 23).getTime();
  const d = (day) => ws + day * 86400000 + 8 * 3600000;
  const easy = [0, 2, 4].map((day) => ({ sport: 'run', start: d(day), duration: 3600, zone: 2 }));
  const rest = contractById('rest2');
  assert.equal(contractProgress(rest, { activities: easy, weekStart: ws, now: d(5) }).completed, false, 'ugen er ikke slut endnu');
  const done = contractProgress(rest, { activities: easy, weekStart: ws, now: ws + 8 * 86400000 });
  assert.equal(done.value, 4);
  assert.equal(done.completed, true);
  const tooMuch = [...easy, ...[1, 3, 5].map((day) => ({ sport: 'bike', start: d(day), duration: 3600, zone: 2 }))];
  assert.equal(contractProgress(rest, { activities: tooMuch, weekStart: ws, now: ws + 8 * 86400000 }).completed, false, '6 timer > 5');
  const hard = [{ sport: 'run', start: d(1), duration: 1800, zone: 5 }];
  assert.equal(contractProgress(contractById('easy-only'), { activities: hard, weekStart: ws, now: ws + 8 * 86400000 }).completed, false);
});

test('valg: kun blandt tilbuddet og kun én gang pr. uge', () => {
  const offer = { weekKey: '2026-U48', weekStart: 1, offeredIds: ['swim3', 'z2-3', 'brick90'] };
  const p = chooseContract(EMPTY_PLAYER, offer, 'swim3', 10);
  assert.deepEqual(p.contracts['2026-U48'], { id: 'swim3', weekStart: 1, at: 10 });
  assert.throws(() => chooseContract(p, offer, 'z2-3', 11), /allerede/);
  assert.throws(() => chooseContract(EMPTY_PLAYER, offer, 'rest2', 11), /tilbydes ikke/);
});

test('alle kontrakter har gyldige data', () => {
  for (const c of CONTRACTS) {
    assert.ok(c.id && c.name && c.text && c.goal?.metric && c.reward?.gold > 0, c.id);
    assert.ok(['easy', 'medium', 'hard'].includes(c.tier), c.id);
  }
});

test('motoren: gennemført kontrakt giver guld', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const acts = attachSummaries(generateSampleActivities(now));
  const settings = sampleSettings(now);
  const ws = startOfWeek(now);
  const g0 = computeGame(acts, settings, now);
  const pick = g0.contracts.offered.find((o) => o.contract.goal.metric === 'minutes') ?? g0.contracts.offered[0];
  const g = computeGame(acts, settings, now, { player: { contracts: { [weekKey(ws)]: { id: pick.contract.id, weekStart: ws, at: ws } } } });
  assert.equal(g.contracts.chosen.contract.id, pick.contract.id);
  if (g.contracts.chosen.completed) assert.equal(g.gold.balance - g0.gold.balance, pick.contract.reward.gold);
  else assert.equal(g.gold.balance, g0.gold.balance);
  assert.equal(g.contracts.offered.length, 3);
});

test('ture før valget tæller ikke (man kan ikke vælge en kontrakt, der allerede er klaret)', () => {
  const ws = new Date(2026, 10, 23).getTime();
  const d = (day, h = 8) => ws + day * 86400000 + h * 3600000;
  const acts = [0, 1, 2, 4].map((day) => ({ sport: 'swim', start: d(day), duration: 1800, zone: 2 }));
  const chosenThursday = d(3, 12);
  const p = contractProgress(contractById('swim3'), { activities: acts, weekStart: ws, now: d(6), from: chosenThursday });
  assert.equal(p.value, 1, 'kun fredagens tur efter valget');
  assert.equal(p.completed, false);
  // Hviledage tælles fra valgdagen
  const rest = contractProgress(contractById('rest2'), { activities: acts, weekStart: ws, now: ws + 8 * 86400000, from: chosenThursday });
  assert.equal(rest.value, 3, 'torsdag, lørdag og søndag');
  assert.equal(rest.completed, true);
});

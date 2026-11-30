import { test } from 'node:test';
import assert from 'node:assert/strict';
import { act, T0, DAYMS } from './helpers.js';
import { activityDrops, zone45Sec, computeMaterials, canAfford, materialSpent } from '../src/game/materials.js';
import { computeGame } from '../src/game/engine.js';
import { materialById } from '../src/config/materials.js';

const rate = (id) => materialById(id).drop.rate;
import { makeSnapshot, diffEvents } from '../src/game/events.js';
import { carryFromGame } from '../src/game/finale.js';

test('drop-regler: bolte fra cykel-km, gummi fra løbe-km, neopren fra åbent vand', () => {
  assert.equal(rate('bolte'), 0.2);
  assert.equal(rate('gummi'), 0.5);
  assert.deepEqual(activityDrops(act({ sport: 'bike', distance: 41000, duration: 5400 }), 190), { bolte: Math.floor(41 * rate('bolte')) });
  assert.deepEqual(activityDrops(act({ sport: 'run', distance: 10400 }), 190), { gummi: Math.floor(10.4 * rate('gummi')) });
  assert.deepEqual(activityDrops(act({ sport: 'swim', subSport: 'openwater', distance: 2000 }), 190), { neopren: 10 });
  assert.deepEqual(activityDrops(act({ sport: 'swim', subSport: 'pool', distance: 2000 }), 190), {});
  // Modifikatorer (fx fra drivlinjen): +50 % bolte
  assert.deepEqual(activityDrops(act({ sport: 'bike', distance: 40000 }), 190, { bolte: 0.5 }), { bolte: Math.floor(40 * rate('bolte') * 1.5) });
});

test('aero-fragmenter fra minutter i zone 4–5 (pulshistogram eller gennemsnitszone)', () => {
  const hist = { min: 150, sec: new Array(40).fill(60) }; // 150–189 bpm, 60 sek. hver
  const a = { ...act({ sport: 'run' }), summary: { hrHist: hist } };
  // Zone 4 starter ved 0,8 × 190 = 152 → 38 spand à 60 sek. = 38 min
  assert.equal(zone45Sec(a, 190), 38 * 60);
  assert.equal(activityDrops(a, 190).aero, 19);
  assert.equal(zone45Sec({ ...act(), zone: 4, duration: 1200 }, 190), 1200);
  assert.equal(zone45Sec({ ...act(), zone: 3, duration: 1200 }, 190), 0);
});

test('kildevand fra hviledage, kulfiber fra bosser og kister; brugt trækkes fra', () => {
  const m = computeMaterials({
    activities: [], restDays: [{ t: T0 }, { t: T0 + DAYMS }],
    bosses: [{ defeatedAt: T0, boss: { name: 'X' } }], chests: [{ tier: 'rare', at: T0 }, { tier: 'epic', at: T0 }],
  }, { workshop: { upgrades: [{ at: T0, cost: { gold: 10, mats: { kulfiber: 4 } } }] } });
  assert.equal(m.earned.kildevand, 6);
  assert.equal(m.earned.kulfiber, 3 + 2 + 4);
  assert.equal(m.spent.kulfiber, 4);
  assert.equal(m.balance.kulfiber, 5);
  assert.equal(materialSpent(null).bolte, 0);
});

test('canAfford tjekker guld og hvert materiale', () => {
  assert.equal(canAfford({ gold: 100, mats: { bolte: 5 } }, { gold: 100, materials: { bolte: 5 } }).ok, true);
  assert.match(canAfford({ gold: 100 }, { gold: 40, materials: {} }).reason, /Mangler 60 guld/);
  assert.match(canAfford({ mats: { bolte: 5 } }, { gold: 0, materials: { bolte: 2 } }).reason, /Mangler 3 bolte/);
});

test('kun aktiviteter efter spilstartdatoen giver materialer', () => {
  const acts = [
    act({ id: 'old', sport: 'bike', distance: 60000, start: T0 - 10 * DAYMS }),
    act({ id: 'new', sport: 'bike', distance: 20000, start: T0 + DAYMS }),
  ];
  const now = T0 + 4 * DAYMS;
  const g = computeGame(acts, { raceDate: T0 + 100 * DAYMS, createdAt: T0 }, now);
  assert.equal(g.materials.earned.bolte, Math.floor(20 * rate('bolte')));
  assert.ok(g.materials.ledger.every((l) => l.at >= T0));
  // Kildevand kun for hele hviledage efter start
  // Startdagen er ikke en hel dag efter start, T0+1 har en tur, T0+2 og T0+3 er hviledage, T0+4 er i dag
  assert.equal(g.materials.earned.kildevand, 6);
});

test('"Siden sidst" viser nye materialer, og de overføres ved Ny sæson+', () => {
  const now = T0 + 2 * DAYMS;
  const settings = { raceDate: T0 + 100 * DAYMS, createdAt: T0 - DAYMS };
  const a1 = act({ id: 'r1', sport: 'run', distance: 8000, start: T0 });
  const g1 = computeGame([a1], settings, now);
  const snap = makeSnapshot(g1);
  const g2 = computeGame([a1, act({ id: 'r2', sport: 'run', distance: 5000, start: T0 + DAYMS })], settings, now);
  const ev = diffEvents(snap, g2).find((e) => e.type === 'materials');
  assert.deepEqual(ev.gains.map((x) => [x.id, x.amount]), [['gummi', Math.floor(13 * rate('gummi')) - Math.floor(8 * rate('gummi'))]]);
  // Et gammelt snapshot uden materialer giver ingen hændelse
  const { materials, ...old } = snap;
  assert.ok(!diffEvents(old, g2).some((e) => e.type === 'materials'));
  // Ny sæson+
  const carry = carryFromGame(g2, now);
  const g3 = computeGame([], { ...settings, createdAt: now }, now, { player: { carry } });
  assert.equal(g3.materials.balance.gummi, g2.materials.earned.gummi);
});

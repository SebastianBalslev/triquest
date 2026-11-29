import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { downsample, bestDistanceTime, bestWindow, heartRateDrift, hrHistogram, summarizeStream, recordsFromStrava } from '../src/game/streams.js';
import { upgradeSchema, DB_VERSION } from '../src/data/schema.js';
import { unzip, isZip } from '../src/data/unzip.js';
import { generateSampleActivities } from '../src/data/sample.js';
import { dedupe } from '../src/data/importers/dedupe.js';

const T0 = Date.UTC(2026, 10, 1, 7);

/** Konstant tempo: `speed` m/s i `sec` sekunder, ét punkt pr. sekund. */
function steady(sec, speed, hr = 150) {
  return Array.from({ length: sec + 1 }, (_, i) => ({ t: T0 + i * 1000, hr, spd: speed, dist: i * speed, lat: 56 + i * 1e-5, lon: 10 }));
}

test('nedsampling: højst ét punkt pr. 5 sek., puls midles og distance tages fra sidste punkt', () => {
  const recs = Array.from({ length: 20 }, (_, i) => ({ t: T0 + i * 1000, hr: 100 + i, dist: i * 3 }));
  const s = downsample(recs, T0, 5);
  assert.deepEqual(s.t, [0, 5, 10, 15]);
  assert.deepEqual(s.hr, [102, 107, 112, 117]);
  assert.deepEqual(s.dist, [12, 27, 42, 57]);
  assert.equal(s.pwr, undefined, 'kanaler uden data udelades');
});

test('nedsampling ignorerer punkter før start og sorterer', () => {
  const s = downsample([{ t: T0 + 6000, hr: 120 }, { t: T0 - 5000, hr: 90 }, { t: T0 + 1000, hr: 110 }], T0, 5);
  assert.deepEqual(s.t, [0, 5]);
  assert.deepEqual(s.hr, [110, 120]);
});

test('glidende vindue: hurtigste 1 km midt i en tur', () => {
  // 2 km roligt (4 m/s) – 1 km hurtigt (5 m/s) – 1 km roligt
  const t = []; const dist = [];
  let d = 0;
  for (let sec = 0; sec <= 500 + 200 + 250; sec++) {
    t.push(sec); dist.push(d);
    d += sec < 500 ? 4 : sec < 700 ? 5 : 4;
  }
  assert.equal(bestDistanceTime(t, dist, 1000), 200);
  assert.equal(bestDistanceTime(t, dist, 3000), 700); // 2 km på 500 s + 1 km på 200 s
  assert.equal(bestDistanceTime(t, dist, 10000), null, 'for kort tur giver ingen rekord');
});

test('glidende vindue interpolerer mellem punkter', () => {
  const t = [0, 10, 20, 30];
  const dist = [0, 40, 80, 120];
  assert.equal(bestDistanceTime(t, dist, 100), 25);
});

test('bedste tidsvindue finder højeste gennemsnit og pulsen i samme vindue', () => {
  const recs = [...steady(600, 8, 130), ...steady(1200, 10, 165).map((r) => ({ ...r, t: r.t + 601000 })), ...steady(600, 8, 125).map((r) => ({ ...r, t: r.t + 1802000 }))];
  const s = downsample(recs.map((r) => ({ ...r, pwr: r.spd * 25 })), T0, 5);
  const w = bestWindow(s, 1200, 'pwr');
  assert.ok(Math.abs(w.pwr - 250) < 3, `watt ${w.pwr}`);
  assert.ok(Math.abs(w.hr - 165) < 2, `puls ${w.hr}`);
});

test('pulsdrift: stigende puls ved samme fart giver positiv drift', () => {
  const n = 4000;
  const recs = Array.from({ length: n }, (_, i) => ({ t: T0 + i * 1000, spd: 3, hr: 140 + (i / n) * 14 }));
  const drift = heartRateDrift(downsample(recs, T0, 5));
  assert.ok(drift > 4 && drift < 6, `drift ${drift}`);
  const flat = heartRateDrift(downsample(recs.map((r) => ({ ...r, hr: 140 })), T0, 5));
  assert.equal(flat, 0);
  assert.equal(heartRateDrift(downsample(recs.slice(0, 1800), T0, 5)), null, 'kun ture over 60 min');
});

test('pulshistogram summerer sekunder pr. slag/min', () => {
  const s = { t: [0, 5, 10, 15], hr: [120, 120, 121, 122] };
  const h = hrHistogram(s);
  assert.equal(h.min, 120);
  assert.deepEqual(h.sec, [10, 5, 5]);
});

test('resumé: rekorder, GPS-celler og flag', () => {
  const s = downsample(steady(1500, 4), T0, 5);
  const sum = summarizeStream(s, { sport: 'run' });
  assert.equal(sum.best.dist[1000], 250);
  assert.equal(sum.best.dist[5000], 1250);
  assert.ok(sum.hasGps && sum.hasHr && !sum.hasPower);
  assert.ok(sum.cells.length >= 8, `celler ${sum.cells.length}`); // ca. 1,7 km mod nord
});

test('Strava-serier omdannes til records', () => {
  const recs = recordsFromStrava({ time: { data: [0, 1] }, heartrate: { data: [100, 101] }, latlng: { data: [[56, 10], [56.0001, 10]] }, distance: { data: [0, 3] } }, T0);
  assert.deepEqual(recs[1], { t: T0 + 1000, hr: 101, spd: undefined, dist: 3, pwr: undefined, cad: undefined, alt: undefined, temp: undefined, lat: 56.0001, lon: 10 });
});

test('dedupe: FIT med dataserie vinder over CSV, men beholder det gemte id', () => {
  const csv = { id: 'gemt', sport: 'run', start: T0, distance: 10000, duration: 3000, source: 'csv', name: 'Morgenløb' };
  const fit = { id: 'ny', sport: 'run', start: T0 + 2000, distance: 10050, duration: 3000, source: 'fit', avgHr: 150, stream: { t: [0], hr: [150] } };
  const [merged] = dedupe([fit], [csv]).activities;
  assert.equal(merged.id, 'gemt');
  assert.ok(merged.stream);
  assert.equal(merged.name, 'Morgenløb');
});

/** Attrap af en IDBDatabase til migreringstest. */
function fakeDb(stores = []) {
  const names = new Set(stores);
  const created = [];
  return {
    objectStoreNames: { contains: (n) => names.has(n) },
    createObjectStore(name, opts) { names.add(name); created.push({ name, opts }); return { createIndex: () => {} }; },
    created, names,
  };
}

test('migrering: ny database får alle stores', () => {
  const db = fakeDb();
  assert.deepEqual(upgradeSchema(db, 0), [1, 2]);
  assert.deepEqual([...db.names].sort(), ['activities', 'kv', 'streams']);
  assert.equal(DB_VERSION, 2);
});

test('migrering v1 → v2: tilføjer kun streams og rører ikke eksisterende data', () => {
  const db = fakeDb(['activities', 'kv']);
  assert.deepEqual(upgradeSchema(db, 1), [2]);
  assert.deepEqual(db.created, [{ name: 'streams', opts: { keyPath: 'id' } }]);
});

test('migrering kan køres igen uden at fejle', () => {
  const db = fakeDb(['activities', 'kv', 'streams']);
  assert.deepEqual(upgradeSchema(db, 1), [2]);
  assert.equal(db.created.length, 0);
});

/** Byg en ZIP med én deflate-komprimeret fil. */
function makeZip(name, content) {
  const data = Buffer.from(content);
  const comp = deflateRawSync(data);
  const nameBuf = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nameBuf.length, 28); central.writeUInt32LE(0, 42);
  const cdOffset = local.length + nameBuf.length + comp.length;
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(central.length + nameBuf.length, 12); eocd.writeUInt32LE(cdOffset, 16);
  return new Uint8Array(Buffer.concat([local, nameBuf, comp, central, nameBuf, eocd]));
}

test('unzip pakker Garmins ZIP med FIT-fil ud', async () => {
  const zip = makeZip('12345_ACTIVITY.fit', 'FIT-indhold '.repeat(50));
  assert.ok(isZip(zip));
  const [file] = await unzip(zip);
  assert.equal(file.name, '12345_ACTIVITY.fit');
  assert.equal(new TextDecoder().decode(file.data), 'FIT-indhold '.repeat(50));
});

test('eksempeldata har dataserier med puls, fart, distance og GPS', () => {
  const acts = generateSampleActivities(Date.UTC(2026, 10, 29, 20));
  const withStream = acts.filter((a) => a.stream);
  assert.ok(withStream.length >= acts.length - 6, 'næsten alle aktiviteter har en serie');
  const ride = acts.find((a) => a.sport === 'bike' && a.subSport === 'road');
  assert.ok(ride.stream.lat.length > 100 && ride.stream.hr && ride.stream.dist);
  assert.ok(acts.some((a) => a.stream?.pwr), 'nogle ture har watt');
  assert.ok(acts.some((a) => a.stream?.temp), 'åbent vand har temperatur');
  for (const a of withStream) assert.ok(a.stream.t.every((v, i) => i === 0 || v - a.stream.t[i - 1] >= 5), 'højst ét punkt pr. 5 sek.');
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { FitEncoder, FitBaseType } from '../vendor/fit-file-parser.js';
import { createGarminClient, GARMIN } from '../src/data/importers/garmin.js';
import { createStravaClient } from '../src/data/importers/strava.js';
import worker from '../proxy/garmin-proxy.worker.js';

const FIT_EPOCH = 631065600;
const ft = (ms) => Math.round(ms / 1000) - FIT_EPOCH;

function fitRun(start, seconds = 120) {
  const enc = new FitEncoder();
  enc.writeMessage(0, [{ number: 0, size: 1, baseType: FitBaseType.Enum, value: 4 }], 0);
  for (let i = 0; i <= seconds; i += 1) {
    enc.writeMessage(20, [
      { number: 253, size: 4, baseType: FitBaseType.Uint32, value: ft(start + i * 1000) },
      { number: 3, size: 1, baseType: FitBaseType.Uint8, value: 140 + (i % 10) },
      { number: 5, size: 4, baseType: FitBaseType.Uint32, value: i * 300 }, // distance (cm)
      { number: 0, size: 4, baseType: FitBaseType.Sint32, value: Math.round((56 + i * 1e-5) * (2 ** 31 / 180)) },
      { number: 1, size: 4, baseType: FitBaseType.Sint32, value: Math.round(10 * (2 ** 31 / 180)) },
    ], 1);
  }
  enc.writeMessage(18, [
    { number: 253, size: 4, baseType: FitBaseType.Uint32, value: ft(start + seconds * 1000) },
    { number: 2, size: 4, baseType: FitBaseType.Uint32, value: ft(start) },
    { number: 5, size: 1, baseType: FitBaseType.Enum, value: 1 },
    { number: 7, size: 4, baseType: FitBaseType.Uint32, value: seconds * 1000 },
    { number: 8, size: 4, baseType: FitBaseType.Uint32, value: seconds * 1000 },
    { number: 9, size: 4, baseType: FitBaseType.Uint32, value: seconds * 300 },
  ], 2);
  return enc.close();
}

function zipOf(name, data) {
  const comp = deflateRawSync(Buffer.from(data));
  const nb = Buffer.from(name);
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nb.length, 26);
  const central = Buffer.alloc(46); central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(8, 10); central.writeUInt32LE(comp.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(nb.length, 28);
  const eocd = Buffer.alloc(22); eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(46 + nb.length, 12); eocd.writeUInt32LE(30 + nb.length + comp.length, 16);
  return Buffer.concat([local, nb, comp, central, nb, eocd]);
}

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = `${b64({ alg: 'RS256' })}.${b64({ exp: Math.floor(Date.now() / 1000) + 86400 })}.sig`;

test('Garmin: henter FIT-filen som ZIP og returnerer en nedsamplet dataserie', async () => {
  const start = Date.UTC(2026, 10, 2, 6, 0, 0);
  const zip = zipOf('99_ACTIVITY.fit', fitRun(start));
  const calls = [];
  const fetch = async (url, opts) => {
    calls.push({ url: new URL(url), opts });
    if (url.endsWith(GARMIN.tokenPath)) return { ok: true, status: 200, text: async () => jwt };
    return { ok: true, status: 200, arrayBuffer: async () => zip.buffer.slice(zip.byteOffset, zip.byteOffset + zip.byteLength) };
  };
  let conn = { apiKey: 'k', connectedAt: 1, proxyUrl: 'https://p.example' };
  const client = createGarminClient({ storage: { get: async () => ({ ...conn }), set: async (c) => { conn = c; } }, fetch });
  const stream = await client.fetchStream({ garminId: 99, start });
  const dl = calls.find((c) => c.url.pathname.startsWith(GARMIN.downloadPath));
  assert.equal(dl.url.href, 'https://p.example/download-service/files/activity/99');
  assert.match(dl.opts.headers.Authorization, /^Bearer /);
  assert.ok(stream.t.length >= 24 && stream.t.length <= 26, `punkter ${stream.t.length}`);
  assert.ok(stream.hr.every((h) => h >= 140 && h <= 150));
  assert.ok(Math.abs(stream.lat[0] - 56) < 0.001);
  assert.equal(Math.round(stream.dist.at(-1)), 360);
});

test('Garmin: manglende FIT-fil (404) giver null', async () => {
  const fetch = async (url) => (url.endsWith(GARMIN.tokenPath) ? { ok: true, status: 200, text: async () => jwt } : { ok: false, status: 404 });
  const client = createGarminClient({ storage: { get: async () => ({ apiKey: 'k', connectedAt: 1 }), set: async () => {} }, fetch });
  assert.equal(await client.fetchStream({ garminId: 1, start: 0 }), null);
});

test('Strava: henter streams og nedsampler', async () => {
  const start = Date.UTC(2026, 10, 2, 6, 0, 0);
  const n = 61;
  const body = {
    time: { data: Array.from({ length: n }, (_, i) => i) },
    heartrate: { data: Array.from({ length: n }, () => 150) },
    distance: { data: Array.from({ length: n }, (_, i) => i * 3) },
    latlng: { data: Array.from({ length: n }, (_, i) => [56 + i * 1e-5, 10]) },
  };
  const calls = [];
  const fetch = async (url) => { calls.push(new URL(url)); return { ok: true, status: 200, json: async () => body }; };
  const conn = { clientId: '1', clientSecret: 's', tokens: { access_token: 'a', refresh_token: 'r', expires_at: Math.floor(Date.now() / 1000) + 9999 } };
  const client = createStravaClient({ storage: { get: async () => ({ ...conn }), set: async () => {} }, fetch });
  const stream = await client.fetchStream({ stravaId: 77, start });
  assert.equal(calls[0].pathname, '/api/v3/activities/77/streams');
  assert.equal(calls[0].searchParams.get('key_by_type'), 'true');
  assert.match(calls[0].searchParams.get('keys'), /heartrate/);
  assert.equal(stream.t.length, 13);
  assert.equal(stream.dist.at(-1), 180);
});

test('proxy: tillader download af FIT-filer', async () => {
  const real = globalThis.fetch;
  globalThis.fetch = async () => new Response(new Uint8Array([0x50, 0x4b, 3, 4]), { status: 200, headers: { 'Content-Type': 'application/zip' } });
  try {
    const res = await worker.fetch(new Request('https://w.dev/download-service/files/activity/123', { headers: { Origin: 'https://sebastianbalslev.github.io', Authorization: 'Bearer t' } }), { ALLOWED_ORIGIN: 'https://sebastianbalslev.github.io' });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Content-Type'), 'application/zip');
  } finally { globalThis.fetch = real; }
});

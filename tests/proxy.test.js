import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../proxy/garmin-proxy.worker.js';

const env = { ALLOWED_ORIGIN: 'https://sebastianbalslev.github.io' };
const origin = { Origin: 'https://sebastianbalslev.github.io' };

function withFetch(fn) {
  const real = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, opts) => { calls.push({ url, opts }); return new Response('jwt.token.sig', { status: 200, headers: { 'Content-Type': 'text/plain' } }); };
  return fn(calls).finally(() => { globalThis.fetch = real; });
}

test('proxy: preflight giver CORS-headers', async () => {
  const res = await worker.fetch(new Request('https://w.dev/x', { method: 'OPTIONS', headers: origin }), env);
  assert.equal(res.status, 204);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin.Origin);
  assert.match(res.headers.get('Access-Control-Allow-Headers'), /Authorization/);
});

test('proxy: videresender token-kald med Authorization til Garmin', () => withFetch(async (calls) => {
  const res = await worker.fetch(new Request('https://w.dev/personalapitoken-service/personal-api/personal-api-key/token', { method: 'POST', headers: { ...origin, Authorization: 'ApiKey abc' } }), env);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), 'jwt.token.sig');
  assert.equal(calls[0].url, 'https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token');
  assert.equal(calls[0].opts.headers.Authorization, 'ApiKey abc');
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), origin.Origin);
}));

test('proxy: bevarer query-parametre på aktivitetslisten', () => withFetch(async (calls) => {
  await worker.fetch(new Request('https://w.dev/activitylist-service/activities/search/activities?start=0&limit=100', { headers: { ...origin, Authorization: 'Bearer t' } }), env);
  assert.match(calls[0].url, /search\/activities\?start=0&limit=100$/);
}));

test('proxy: afviser andre stier og fremmede oprindelser', () => withFetch(async (calls) => {
  const a = await worker.fetch(new Request('https://w.dev/userprofile-service/userprofile/settings', { headers: origin }), env);
  assert.equal(a.status, 404);
  const b = await worker.fetch(new Request('https://w.dev/activitylist-service/activities/search/activities', { headers: { Origin: 'https://ond.example' } }), env);
  assert.equal(b.status, 403);
  assert.equal(calls.length, 0);
}));

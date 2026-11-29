import { test } from 'node:test';
import assert from 'node:assert/strict';
import { garminToActivity, jwtExpiry, createGarminClient, GARMIN } from '../src/data/importers/garmin.js';

const g = {
  activityId: 17001, activityName: 'Isbad i havnen', startTimeLocal: '2026-11-02 07:05:00', startTimeGMT: '2026-11-02 06:05:00',
  activityType: { typeKey: 'open_water_swimming' }, distance: 1250.4, duration: 1720.6, movingDuration: 1700, averageHR: 132.4, maxHR: 151,
  elevationGain: null, minTemperature: 3.5, maxTemperature: 4.5,
};

const b64url = (o) => Buffer.from(JSON.stringify(o)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const jwt = (exp) => `${b64url({ alg: 'RS256' })}.${b64url({ sub: 'x', exp })}.sig`;

test('Garmin-aktivitet mappes til TriQuest-format', () => {
  const a = garminToActivity(g);
  assert.equal(a.id, 'garmin-17001');
  assert.equal(a.source, 'garmin');
  assert.equal(a.sport, 'swim');
  assert.equal(a.subSport, 'openwater');
  assert.equal(a.start, Date.parse('2026-11-02T06:05:00Z'));
  assert.equal(a.duration, 1721);
  assert.equal(a.distance, 1250);
  assert.equal(a.avgHr, 132);
  assert.equal(a.maxHr, 151);
  assert.equal(a.waterTemp, 4);
  assert.equal(a.name, 'Isbad i havnen');
});

test('Garmins typeKeys normaliseres', () => {
  const cases = [['lap_swimming', 'swim', 'pool'], ['road_biking', 'bike', 'road'], ['indoor_cycling', 'bike', 'indoor'], ['virtual_ride', 'bike', 'indoor'],
    ['mountain_biking', 'bike', 'mtb'], ['treadmill_running', 'run', 'treadmill'], ['trail_running', 'run', 'trail'], ['running', 'run', 'road'],
    ['strength_training', 'other', null], ['multi_sport', 'other', null], ['walking', 'other', null]];
  for (const [key, sport, sub] of cases) {
    const a = garminToActivity({ ...g, activityType: { typeKey: key } });
    assert.equal(a.sport, sport, key);
    assert.equal(a.subSport, sub, key);
  }
});

test('temperatur kun på svømning; manglende GMT-tid falder tilbage til lokal tid', () => {
  assert.equal(garminToActivity({ ...g, activityType: { typeKey: 'running' } }).waterTemp, null);
  const a = garminToActivity({ ...g, startTimeGMT: undefined });
  assert.equal(new Date(a.start).getHours(), 7);
});

test('udløb læses fra JWT', () => {
  assert.equal(jwtExpiry(jwt(1800000000)), 1800000000);
  assert.equal(jwtExpiry('ikke-en-jwt'), null);
});

function fakeGarmin({ pages = [[]], keyOk = true, networkDown = false } = {}) {
  const calls = [];
  let tokenNo = 0;
  const fetch = async (url, opts = {}) => {
    if (networkDown) throw new TypeError('Failed to fetch');
    const u = new URL(url);
    calls.push({ url: u, opts });
    if (u.pathname === GARMIN.tokenPath) {
      if (!keyOk) return { ok: false, status: 401, text: async () => '' };
      tokenNo++;
      return { ok: true, status: 200, text: async () => jwt(Math.floor(Date.now() / 1000) + 86400) + (tokenNo > 1 ? '' : '') };
    }
    if (u.pathname === GARMIN.activitiesPath) {
      const page = Number(u.searchParams.get('start')) / Number(u.searchParams.get('limit'));
      return { ok: true, status: 200, json: async () => pages[page] ?? [] };
    }
    return { ok: false, status: 404 };
  };
  let conn = null;
  const storage = { get: async () => (conn ? structuredClone(conn) : null), set: async (c) => { conn = structuredClone(c); } };
  return { fetch, calls, storage, getConn: () => conn, setConn: (c) => { conn = c; } };
}

test('forbind: nøglen byttes til token med "ApiKey"-header', async () => {
  const s = fakeGarmin();
  await createGarminClient({ storage: s.storage, fetch: s.fetch }).connect({ apiKey: '  min-nøgle  ' });
  assert.equal(s.calls[0].opts.method, 'POST');
  assert.equal(s.calls[0].url.origin, GARMIN.baseUrl);
  assert.equal(s.calls[0].opts.headers.Authorization, 'ApiKey min-nøgle');
  assert.ok(s.getConn().token);
  assert.ok(s.getConn().tokenExpiresAt > Date.now() / 1000);
  assert.ok(s.getConn().connectedAt);
});

test('forkert nøgle giver en forståelig fejl', async () => {
  const s = fakeGarmin({ keyOk: false });
  await assert.rejects(createGarminClient({ storage: s.storage, fetch: s.fetch }).connect({ apiKey: 'x' }), /afviste API-nøglen/);
});

test('blokeret netværk (CORS) peger på proxy', async () => {
  const s = fakeGarmin({ networkDown: true });
  await assert.rejects(createGarminClient({ storage: s.storage, fetch: s.fetch }).connect({ apiKey: 'x' }), /proxy/);
});

test('proxy-URL bruges som base for alle kald', async () => {
  const s = fakeGarmin();
  await createGarminClient({ storage: s.storage, fetch: s.fetch }).connect({ apiKey: 'k', proxyUrl: 'https://proxy.example/' });
  assert.equal(s.calls[0].url.href, 'https://proxy.example' + GARMIN.tokenPath);
});

test('hentning: sider, Bearer-token, og næste hentning starter dagen før sidste aktivitet', async () => {
  const mk = (i, day) => ({ ...g, activityId: i, activityType: { typeKey: 'running' }, startTimeGMT: `2026-11-${String(day).padStart(2, '0')} 06:00:00` });
  const page1 = Array.from({ length: GARMIN.pageSize }, (_, i) => mk(i + 1, 1 + (i % 20)));
  const page2 = [mk(999, 25)];
  const s = fakeGarmin({ pages: [page1, page2] });
  const client = createGarminClient({ storage: s.storage, fetch: s.fetch });
  await client.connect({ apiKey: 'k' });
  const acts = await client.fetchNewActivities();
  assert.equal(acts.length, GARMIN.pageSize + 1);
  const listCalls = s.calls.filter((c) => c.url.pathname === GARMIN.activitiesPath);
  assert.equal(listCalls.length, 2);
  assert.match(listCalls[0].opts.headers.Authorization, /^Bearer .+\..+\..+/);
  assert.match(listCalls[0].url.searchParams.get('startDate'), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(s.getConn().lastActivityAt, Date.parse('2026-11-25T06:00:00Z'));
  // kun ét token-kald: tokenet genbruges
  assert.equal(s.calls.filter((c) => c.url.pathname === GARMIN.tokenPath).length, 1);

  await client.fetchNewActivities();
  const last = s.calls.filter((c) => c.url.pathname === GARMIN.activitiesPath).at(-1);
  const d = new Date(Date.parse('2026-11-25T06:00:00Z') - 86400000);
  const expected = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  assert.equal(last.url.searchParams.get('startDate'), expected);
});

test('udløbet token fornyes automatisk', async () => {
  const s = fakeGarmin({ pages: [[]] });
  s.setConn({ apiKey: 'k', connectedAt: 1, token: jwt(1), tokenExpiresAt: 1 });
  await createGarminClient({ storage: s.storage, fetch: s.fetch }).fetchNewActivities();
  assert.equal(s.calls[0].url.pathname, GARMIN.tokenPath);
});

test('afbryd glemmer nøgle og token, men beholder proxy-URL', async () => {
  const s = fakeGarmin();
  s.setConn({ apiKey: 'k', token: 't', connectedAt: 1, lastActivityAt: 5, proxyUrl: 'https://p.example' });
  await createGarminClient({ storage: s.storage, fetch: s.fetch }).disconnect();
  assert.equal(s.getConn().apiKey, undefined);
  assert.equal(s.getConn().token, undefined);
  assert.equal(s.getConn().proxyUrl, 'https://p.example');
});

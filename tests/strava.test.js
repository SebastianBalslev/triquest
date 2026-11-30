import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stravaToActivity, authorizeUrl, needsRefresh, createStravaClient, STRAVA } from '../src/data/importers/strava.js';
import { dedupe } from '../src/data/importers/dedupe.js';

const base = { id: 111, name: 'Morgenløb', start_date: '2026-11-02T05:30:00Z', moving_time: 3000, elapsed_time: 3100, distance: 10012.4, has_heartrate: true, average_heartrate: 148.6, max_heartrate: 171, total_elevation_gain: 84.6, start_latlng: [55.6, 12.5] };

test('Strava-sportsgrene normaliseres', () => {
  const cases = [
    ['Run', 'run', 'road'], ['TrailRun', 'run', 'trail'], ['VirtualRun', 'run', 'road'],
    ['Ride', 'bike', 'road'], ['VirtualRide', 'bike', 'indoor'], ['GravelRide', 'bike', 'gravel'], ['MountainBikeRide', 'bike', 'mtb'], ['EBikeRide', 'bike', 'road'],
    ['Swim', 'swim', 'openwater'], ['WeightTraining', 'other', null], ['Walk', 'other', null], ['Workout', 'other', null], ['Rowing', 'other', null],
  ];
  for (const [type, sport, sub] of cases) {
    const a = stravaToActivity({ ...base, sport_type: type });
    assert.equal(a.sport, sport, type);
    assert.equal(a.subSport, sub, type);
  }
});

test('Strava-felter mappes til TriQuest-format', () => {
  const a = stravaToActivity({ ...base, sport_type: 'Run' });
  assert.equal(a.id, 'strava-111');
  assert.equal(a.source, 'strava');
  assert.equal(a.start, Date.parse('2026-11-02T05:30:00Z'));
  assert.equal(a.duration, 3000); // bevægelsestid
  assert.equal(a.distance, 10012);
  assert.equal(a.avgHr, 149);
  assert.equal(a.maxHr, 171);
  assert.equal(a.ascent, 85);
  assert.equal(a.name, 'Morgenløb');
});

test('svøm uden GPS = bassin, med GPS = åbent vand med temperatur', () => {
  const pool = stravaToActivity({ ...base, sport_type: 'Swim', start_latlng: [], average_temp: 27 });
  assert.equal(pool.subSport, 'pool');
  const ow = stravaToActivity({ ...base, sport_type: 'Swim', average_temp: 4 });
  assert.equal(ow.subSport, 'openwater');
  assert.equal(ow.waterTemp, 4);
  assert.equal(stravaToActivity({ ...base, sport_type: 'Run', average_temp: 4 }).waterTemp, null);
});

test('hometrainer og løbebånd genkendes via trainer-flaget', () => {
  assert.equal(stravaToActivity({ ...base, sport_type: 'Ride', trainer: true }).subSport, 'indoor');
  assert.equal(stravaToActivity({ ...base, sport_type: 'Run', trainer: true }).subSport, 'treadmill');
});

test('uden pulsmåler: ingen puls', () => {
  const a = stravaToActivity({ ...base, sport_type: 'Run', has_heartrate: false, average_heartrate: 120 });
  assert.equal(a.avgHr, null);
});

test('Strava-aktivitet og samme FIT-fil bliver én aktivitet', () => {
  const fromStrava = stravaToActivity({ ...base, sport_type: 'Run' });
  const fromFit = { ...fromStrava, id: 'run-fit', source: 'fit', start: fromStrava.start + 4000, distance: 10030, name: null };
  assert.equal(dedupe([fromStrava], [fromFit]).activities.length, 1);
});

test('login-link indeholder client_id, redirect, scope og state', () => {
  const url = new URL(authorizeUrl({ clientId: 42, redirectUri: 'https://x.github.io/triquest/', state: 'abc' }));
  assert.equal(url.origin + url.pathname, STRAVA.authorizeUrl);
  assert.equal(url.searchParams.get('client_id'), '42');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://x.github.io/triquest/');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.match(url.searchParams.get('scope'), /activity:read_all/);
  assert.equal(url.searchParams.get('state'), 'abc');
});

test('token fornyes kort før udløb', () => {
  const now = 1_800_000_000_000;
  assert.ok(needsRefresh({ expires_at: now / 1000 + 30 }, now));
  assert.ok(!needsRefresh({ expires_at: now / 1000 + 3600 }, now));
  assert.ok(needsRefresh(null, now));
});

/** Falsk Strava-server. */
function fakeStrava({ pages = [[]], tokenStatus = 200 } = {}) {
  const calls = [];
  const fetch = async (url, opts = {}) => {
    const u = new URL(url);
    calls.push({ url: u, opts, body: opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : null });
    const json = (data, status = 200) => ({ ok: status < 400, status, json: async () => data });
    if (u.pathname.endsWith('/oauth/token') || u.hostname === 'proxy.example') {
      if (tokenStatus !== 200) return json({ message: 'Bad Request' }, tokenStatus);
      return json({ access_token: `acc-${calls.length}`, refresh_token: 'ref-2', expires_at: Math.floor(Date.now() / 1000) + 21600, athlete: { id: 7, firstname: 'Sebastian', lastname: 'B' } });
    }
    if (u.pathname.endsWith('/athlete/activities')) return json(pages[Number(u.searchParams.get('page')) - 1] ?? []);
    return json({});
  };
  let conn = null;
  const storage = { get: async () => (conn ? structuredClone(conn) : null), set: async (c) => { conn = structuredClone(c); } };
  return { fetch, calls, storage, getConn: () => conn, setConn: (c) => { conn = c; } };
}

test('login: koden byttes til tokens med Client Secret', async () => {
  const s = fakeStrava();
  s.setConn({ clientId: '42', clientSecret: 'hemmelig' });
  const client = createStravaClient({ storage: s.storage, fetch: s.fetch });
  const conn = await client.exchangeCode('kode-1');
  assert.equal(s.calls[0].body.client_secret, 'hemmelig');
  assert.equal(s.calls[0].body.code, 'kode-1');
  assert.equal(s.calls[0].body.grant_type, 'authorization_code');
  assert.ok(conn.tokens.access_token);
  assert.equal(conn.athlete.firstname, 'Sebastian');
});

test('med proxy sendes Client Secret ikke', async () => {
  const s = fakeStrava();
  s.setConn({ clientId: '42', clientSecret: '', proxyUrl: 'https://proxy.example/token' });
  await createStravaClient({ storage: s.storage, fetch: s.fetch }).exchangeCode('kode-1');
  assert.equal(s.calls[0].url.hostname, 'proxy.example');
  assert.equal(s.calls[0].body.client_secret, undefined);
});

test('forkert Client Secret giver en forståelig fejl', async () => {
  const s = fakeStrava({ tokenStatus: 400 });
  s.setConn({ clientId: '42', clientSecret: 'forkert' });
  await assert.rejects(createStravaClient({ storage: s.storage, fetch: s.fetch }).exchangeCode('x'), /Client ID og Client Secret/);
});

test('hentning: udløbet token fornyes, sider hentes, og næste hentning starter efter sidste aktivitet', async () => {
  const full = Array.from({ length: STRAVA.perPage }, (_, i) => ({ ...base, id: i + 1, sport_type: 'Ride', start_date: new Date(Date.parse('2026-10-01T08:00:00Z') + i * 3600e3).toISOString() }));
  const last = [{ ...base, id: 9999, sport_type: 'Swim', start_date: '2026-11-20T07:00:00Z' }];
  const s = fakeStrava({ pages: [full, last] });
  s.setConn({ clientId: '42', clientSecret: 'h', tokens: { access_token: 'gammel', refresh_token: 'ref-1', expires_at: 1 } });
  const client = createStravaClient({ storage: s.storage, fetch: s.fetch });
  const acts = await client.fetchNewActivities();

  assert.equal(s.calls[0].body.grant_type, 'refresh_token');
  assert.equal(s.calls[0].body.refresh_token, 'ref-1');
  const apiCalls = s.calls.filter((c) => c.url.pathname.endsWith('/athlete/activities'));
  assert.equal(apiCalls.length, 2);
  assert.match(apiCalls[0].opts.headers.Authorization, /^Bearer acc-/);
  assert.equal(acts.length, STRAVA.perPage + 1);
  assert.equal(s.getConn().tokens.refresh_token, 'ref-2');
  assert.equal(s.getConn().lastActivityAt, Date.parse('2026-11-20T07:00:00Z'));
  assert.ok(s.getConn().lastSyncAt);

  await client.fetchNewActivities();
  const next = s.calls.filter((c) => c.url.pathname.endsWith('/athlete/activities')).at(-1);
  assert.equal(next.url.searchParams.get('after'), String(Date.parse('2026-11-20T07:00:00Z') / 1000));
});

test('afbryd glemmer tokens men beholder Client ID', async () => {
  const s = fakeStrava();
  s.setConn({ clientId: '42', clientSecret: 'h', tokens: { access_token: 'a', refresh_token: 'r', expires_at: 9e9 }, athlete: { id: 7 }, lastActivityAt: 5 });
  await createStravaClient({ storage: s.storage, fetch: s.fetch }).disconnect();
  assert.equal(s.getConn().tokens, undefined);
  assert.equal(s.getConn().lastActivityAt, undefined);
  assert.equal(s.getConn().clientId, '42');
  assert.ok(s.calls.some((c) => c.url.pathname.endsWith('/oauth/deauthorize')));
});

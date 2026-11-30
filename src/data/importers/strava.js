// Strava-integration: OAuth-login, token-fornyelse og automatisk hentning af aktiviteter.
//
// Strava kræver en "client secret" for at udstede tokens. En statisk side kan ikke skjule en hemmelighed,
// så brugeren opretter sin egen (gratis) Strava API-app og indtaster Client ID + Secret, som kun gemmes
// lokalt på enheden. Alternativt kan man angive en token-proxy (fx en lille Cloudflare Worker),
// der holder hemmeligheden – så sendes kun "code"/"refresh_token" til proxyen.
import { makeActivity } from './normalize.js';
import { downsample, recordsFromStrava } from '../../game/streams.js';

export const STRAVA = {
  authorizeUrl: 'https://www.strava.com/oauth/authorize',
  tokenUrl: 'https://www.strava.com/oauth/token',
  deauthorizeUrl: 'https://www.strava.com/oauth/deauthorize',
  apiBase: 'https://www.strava.com/api/v3',
  scope: 'read,activity:read_all',
  perPage: 200,
  maxPages: 10,
  initialDays: 182, // første synkronisering henter ca. et halvt år
  autoSyncMinutes: 15,
  streamsPerSync: 20, // Strava tillader 100 kald pr. 15 min – hent højst 20 dataserier pr. gang
  streamKeys: 'time,latlng,distance,altitude,velocity_smooth,heartrate,cadence,watts,temp',
};

/** Omdan én Strava-aktivitet (SummaryActivity) til TriQuests format. */
export function stravaToActivity(s) {
  const type = s.sport_type || s.type || '';
  const start = Date.parse(s.start_date);
  const hasGps = Array.isArray(s.start_latlng) && s.start_latlng.length === 2;
  let subSport;
  if (/swim/i.test(type)) subSport = hasGps ? 'openwater' : 'pool';
  else if (/run/i.test(type) && s.trainer) subSport = 'treadmill';
  else if (/ride/i.test(type) && s.trainer && !/virtual/i.test(type)) subSport = 'indoor';
  const a = makeActivity({
    id: `strava-${s.id}`,
    source: 'strava',
    rawType: type,
    name: s.name,
    start,
    duration: s.moving_time || s.elapsed_time || 0,
    distance: Math.round(s.distance || 0),
    avgHr: s.has_heartrate === false ? null : s.average_heartrate ? Math.round(s.average_heartrate) : null,
    maxHr: s.has_heartrate === false ? null : s.max_heartrate ? Math.round(s.max_heartrate) : null,
    ascent: s.total_elevation_gain != null ? Math.round(s.total_elevation_gain) : null,
    waterTemp: s.average_temp ?? null,
  });
  if (subSport) a.subSport = subSport;
  if (a.sport !== 'swim') a.waterTemp = null;
  a.stravaId = s.id;
  if (s.gear_id) a.gearId = String(s.gear_id); // Stravas cykel/sko – kan kobles til en cykel i værkstedet
  return a;
}

/** Link til Stravas login-side. */
export function authorizeUrl({ clientId, redirectUri, state }) {
  const p = new URLSearchParams({
    client_id: String(clientId), response_type: 'code', redirect_uri: redirectUri,
    approval_prompt: 'auto', scope: STRAVA.scope, state,
  });
  return `${STRAVA.authorizeUrl}?${p}`;
}

/** Skal access-token fornyes? (Strava-tokens gælder 6 timer.) */
export function needsRefresh(tokens, now = Date.now()) {
  return !tokens?.expires_at || tokens.expires_at * 1000 < now + 60_000;
}

export class StravaError extends Error {
  constructor(message, status) { super(message); this.status = status; }
}

/**
 * Strava-klient. `storage` = { get(): Promise<conn|null>, set(conn): Promise }, hvor conn er
 * { clientId, clientSecret, proxyUrl, tokens, athlete, lastActivityAt, lastSyncAt }.
 */
export function createStravaClient({ storage, fetch = globalThis.fetch.bind(globalThis), now = () => Date.now() }) {
  async function tokenRequest(conn, params) {
    const useProxy = Boolean(conn.proxyUrl);
    const body = new URLSearchParams(useProxy ? params : { client_id: String(conn.clientId), client_secret: conn.clientSecret, ...params });
    const res = await fetch(useProxy ? conn.proxyUrl : STRAVA.tokenUrl, { method: 'POST', body });
    if (!res.ok) {
      const msg = res.status === 400 || res.status === 401 ? 'Strava afviste login – tjek Client ID og Client Secret.' : `Strava svarede ${res.status}.`;
      throw new StravaError(msg, res.status);
    }
    return res.json();
  }

  async function validToken() {
    const conn = await storage.get();
    if (!conn?.tokens) throw new StravaError('Ikke forbundet til Strava.');
    if (!needsRefresh(conn.tokens, now())) return conn.tokens.access_token;
    const t = await tokenRequest(conn, { grant_type: 'refresh_token', refresh_token: conn.tokens.refresh_token });
    conn.tokens = { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at };
    await storage.set(conn);
    return conn.tokens.access_token;
  }

  async function api(path, params = {}) {
    const token = await validToken();
    const res = await fetch(`${STRAVA.apiBase}${path}?${new URLSearchParams(params)}`, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 401) throw new StravaError('Strava-forbindelsen er udløbet. Forbind igen.', 401);
    if (res.status === 429) throw new StravaError('Strava begrænser antallet af kald. Prøv igen om 15 minutter.', 429);
    if (!res.ok) throw new StravaError(`Strava svarede ${res.status}.`, res.status);
    return res.json();
  }

  return {
    /** Byt engangskoden fra Strava til tokens. */
    async exchangeCode(code) {
      const conn = await storage.get();
      if (!conn?.clientId) throw new StravaError('Mangler Client ID.');
      const t = await tokenRequest(conn, { code, grant_type: 'authorization_code' });
      conn.tokens = { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: t.expires_at };
      conn.athlete = t.athlete ? { id: t.athlete.id, firstname: t.athlete.firstname, lastname: t.athlete.lastname } : null;
      conn.connectedAt = now();
      await storage.set(conn);
      return conn;
    },

    /** Hent nye aktiviteter siden sidste synkronisering. */
    async fetchNewActivities() {
      const conn = await storage.get();
      const after = Math.floor((conn.lastActivityAt ?? now() - STRAVA.initialDays * 86400000) / 1000);
      const raw = [];
      for (let page = 1; page <= STRAVA.maxPages; page++) {
        const list = await api('/athlete/activities', { after, page, per_page: STRAVA.perPage });
        raw.push(...list);
        if (list.length < STRAVA.perPage) break;
      }
      const activities = raw.filter((s) => s.start_date && !s.manual_hidden).map(stravaToActivity).filter((a) => Number.isFinite(a.start));
      const fresh = await storage.get();
      fresh.lastSyncAt = now();
      if (activities.length) fresh.lastActivityAt = Math.max(fresh.lastActivityAt ?? 0, ...activities.map((a) => a.start));
      await storage.set(fresh);
      return activities;
    },

    /** Hent aktivitetens dataserie fra Stravas streams-API – eller null. */
    async fetchStream(activity) {
      if (activity.stravaId == null) return null;
      let data;
      try {
        data = await api(`/activities/${activity.stravaId}/streams`, { keys: STRAVA.streamKeys, key_by_type: 'true' });
      } catch (e) {
        if (e.status === 404) return null;
        throw e;
      }
      const recs = recordsFromStrava(data, activity.start);
      return recs.length > 1 ? downsample(recs, activity.start) : null;
    },

    /** Afbryd forbindelsen hos Strava (bedste forsøg) og glem tokens. */
    async disconnect() {
      const conn = await storage.get();
      if (conn?.tokens?.access_token && !conn.proxyUrl) {
        try { await fetch(STRAVA.deauthorizeUrl, { method: 'POST', headers: { Authorization: `Bearer ${conn.tokens.access_token}` } }); } catch { /* offline er ok */ }
      }
      if (conn) {
        delete conn.tokens; delete conn.athlete; delete conn.lastActivityAt; delete conn.lastSyncAt; delete conn.connectedAt;
        await storage.set(conn);
      }
    },
  };
}

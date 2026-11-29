// Garmin Connect Personal API: brugeren laver en personlig API-nøgle i Garmin Connect og indsætter den her.
// Nøglen byttes til et kortlivet adgangstoken (JWT), som bruges til at hente aktiviteter.
// Docs: https://developer.garmin.com/gc-developer-program/personal/personal-api
//
// Hvis Garmins server ikke tillader kald fra en browser (CORS), kan man angive en proxy-URL
// (se proxy/garmin-proxy.worker.js), som bare videresender kaldene.
import { makeActivity } from './normalize.js';
import { unzip, isZip } from '../unzip.js';
import { parseFitFile } from './fit.js';

export const GARMIN = {
  baseUrl: 'https://personal.connectapi.garmin.com',
  tokenPath: '/personalapitoken-service/personal-api/personal-api-key/token',
  activitiesPath: '/activitylist-service/activities/search/activities',
  downloadPath: '/download-service/files/activity/',
  streamsPerSync: 30, // højst så mange FIT-filer pr. hentning – resten tages næste gang
  keyPageUrl: 'https://connect.garmin.com/app/settings/personalApiToken',
  pageSize: 100,
  maxPages: 20,
  initialDays: 182,
  refreshMarginSec: 3600, // forny tokenet, når der er under 1 time tilbage (som Garmins egen klient)
  autoSyncMinutes: 15,
};

export class GarminError extends Error {
  constructor(message, code) { super(message); this.code = code; this.status = code; }
}

/** Læs udløbstidspunktet (sek.) fra en JWT uden at validere signaturen. */
export function jwtExpiry(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(typeof atob === 'function' ? atob(part.padEnd(Math.ceil(part.length / 4) * 4, '=')) : Buffer.from(part, 'base64').toString());
    return typeof json.exp === 'number' ? json.exp : null;
  } catch {
    return null;
  }
}

/** "2026-11-02 05:30:00" i UTC → epoch ms. */
function parseGmt(s) {
  if (!s) return NaN;
  return Date.parse(String(s).trim().replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? '' : 'Z'));
}
/** "2026-11-02 06:30:00" i lokal tid → epoch ms. */
function parseLocal(s) {
  const m = String(s ?? '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0)).getTime() : NaN;
}

const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Omdan én aktivitet fra Garmins aktivitetsliste til TriQuests format. */
export function garminToActivity(g) {
  let start = parseGmt(g.startTimeGMT);
  if (!Number.isFinite(start)) start = n(g.beginTimestamp) ?? parseLocal(g.startTimeLocal);
  const typeKey = g.activityType?.typeKey ?? g.activityTypeDTO?.typeKey ?? '';
  const temps = [n(g.minTemperature), n(g.maxTemperature)].filter((x) => x != null);
  const temp = n(g.avgTemperature) ?? n(g.averageTemperature) ?? (temps.length ? temps.reduce((a, b) => a + b, 0) / temps.length : null);
  const a = makeActivity({
    id: `garmin-${g.activityId}`,
    source: 'garmin',
    rawType: typeKey,
    name: g.activityName,
    start,
    duration: Math.round(n(g.duration) ?? n(g.movingDuration) ?? n(g.elapsedDuration) ?? 0),
    distance: Math.round(n(g.distance) ?? 0),
    avgHr: n(g.averageHR) != null ? Math.round(g.averageHR) : null,
    maxHr: n(g.maxHR) != null ? Math.round(g.maxHR) : null,
    ascent: n(g.elevationGain) != null ? Math.round(g.elevationGain) : null,
    waterTemp: temp != null ? Math.round(temp * 10) / 10 : null,
  });
  a.garminId = g.activityId;
  return a;
}

const ymd = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/**
 * Garmin-klient. `storage` = { get(): Promise<conn|null>, set(conn) }, hvor conn er
 * { apiKey, proxyUrl, token, tokenExpiresAt, lastActivityAt, lastSyncAt, connectedAt }.
 */
export function createGarminClient({ storage, fetch = globalThis.fetch.bind(globalThis), now = () => Date.now() }) {
  const base = (conn) => (conn.proxyUrl || GARMIN.baseUrl).replace(/\/+$/, '');

  async function call(url, opts) {
    try {
      return await fetch(url, opts);
    } catch {
      throw new GarminError('Kunne ikke nå Garmin. Er du offline? Ellers blokerer Garmin måske kald direkte fra browseren – så skal du bruge en proxy (se "Avanceret").', 'network');
    }
  }

  async function newToken(conn) {
    const res = await call(base(conn) + GARMIN.tokenPath, { method: 'POST', headers: { Accept: '*/*', Authorization: `ApiKey ${conn.apiKey}` } });
    if (res.status === 401 || res.status === 403) throw new GarminError('Garmin afviste API-nøglen. Tjek at den er kopieret helt, og at den ikke er udløbet.', 401);
    if (!res.ok) throw new GarminError(`Garmin svarede ${res.status} ved login.`, res.status);
    const token = (await res.text()).trim().replace(/^"|"$/g, '');
    if (!token.includes('.')) throw new GarminError('Garmin sendte et uventet svar ved login.', 'format');
    conn.token = token;
    conn.tokenExpiresAt = jwtExpiry(token) ?? Math.floor(now() / 1000) + 3600;
    await storage.set(conn);
    return token;
  }

  async function validToken({ force = false } = {}) {
    const conn = await storage.get();
    if (!conn?.apiKey) throw new GarminError('Ikke forbundet til Garmin.', 'auth');
    if (!force && conn.token && conn.tokenExpiresAt - GARMIN.refreshMarginSec > now() / 1000) return conn.token;
    return newToken(conn);
  }

  async function api(path, params) {
    const conn = await storage.get();
    const url = `${base(conn)}${path}?${new URLSearchParams(params)}`;
    let res = await call(url, { headers: { Accept: 'application/json', Authorization: `Bearer ${await validToken()}` } });
    if (res.status === 401) res = await call(url, { headers: { Accept: 'application/json', Authorization: `Bearer ${await validToken({ force: true })}` } });
    if (res.status === 401 || res.status === 403) throw new GarminError('Garmin-nøglen virker ikke længere. Lav en ny nøgle i Garmin Connect.', 401);
    if (res.status === 429) throw new GarminError('Garmin begrænser antallet af kald. Prøv igen senere.', 429);
    if (!res.ok) throw new GarminError(`Garmin svarede ${res.status}.`, res.status);
    return res.json();
  }

  return {
    /** Gem nøglen og tjek, at den virker. */
    async connect({ apiKey, proxyUrl }) {
      const conn = { ...((await storage.get()) ?? {}), apiKey: apiKey.trim(), proxyUrl: proxyUrl?.trim() || null };
      delete conn.token;
      await storage.set(conn);
      await newToken(conn);
      const fresh = await storage.get();
      fresh.connectedAt = now();
      await storage.set(fresh);
      return fresh;
    },

    /** Hent aktiviteter siden sidste hentning (med 1 dags overlap – dubletter fjernes bagefter). */
    async fetchNewActivities() {
      const conn = await storage.get();
      const from = conn.lastActivityAt ? conn.lastActivityAt - 86400000 : now() - GARMIN.initialDays * 86400000;
      const params = { startDate: ymd(from), endDate: ymd(now() + 86400000), limit: GARMIN.pageSize };
      const raw = [];
      for (let page = 0; page < GARMIN.maxPages; page++) {
        const data = await api(GARMIN.activitiesPath, { ...params, start: page * GARMIN.pageSize });
        const list = Array.isArray(data) ? data : data?.activityList ?? data?.activities ?? [];
        raw.push(...list);
        if (list.length < GARMIN.pageSize) break;
      }
      const activities = raw.filter((g) => g?.activityId != null).map(garminToActivity).filter((a) => Number.isFinite(a.start));
      const fresh = await storage.get();
      fresh.lastSyncAt = now();
      if (activities.length) fresh.lastActivityAt = Math.max(fresh.lastActivityAt ?? 0, ...activities.map((a) => a.start));
      await storage.set(fresh);
      return activities;
    },

    /** Hent aktivitetens FIT-fil (ZIP) og returnér dens nedsamplede dataserie – eller null. */
    async fetchStream(activity) {
      if (activity.garminId == null) return null;
      const conn = await storage.get();
      const url = `${base(conn)}${GARMIN.downloadPath}${encodeURIComponent(activity.garminId)}`;
      const headers = (token) => ({ Accept: 'application/zip, application/x-zip-compressed, application/octet-stream', Authorization: `Bearer ${token}` });
      let res = await call(url, { headers: headers(await validToken()) });
      if (res.status === 401) res = await call(url, { headers: headers(await validToken({ force: true })) });
      if (res.status === 404) return null;
      if (res.status === 429) throw new GarminError('Garmin begrænser antallet af kald. Prøv igen senere.', 429);
      if (!res.ok) throw new GarminError(`Garmin svarede ${res.status} ved hentning af FIT-fil.`, res.status);
      let bytes = new Uint8Array(await res.arrayBuffer());
      if (isZip(bytes)) {
        const fit = (await unzip(bytes)).find((f) => /\.fit$/i.test(f.name));
        if (!fit) return null;
        bytes = fit.data;
      }
      const acts = await parseFitFile(bytes, `${activity.garminId}.fit`);
      // En multisport-fil har flere sessioner – vælg den, der starter tættest på aktiviteten.
      const match = acts.filter((a) => a.stream).sort((x, y) => Math.abs(x.start - activity.start) - Math.abs(y.start - activity.start))[0];
      return match?.stream ?? null;
    },

    async disconnect() {
      const conn = await storage.get();
      if (!conn) return;
      for (const k of ['apiKey', 'token', 'tokenExpiresAt', 'lastActivityAt', 'lastSyncAt', 'connectedAt']) delete conn[k];
      await storage.set(conn);
    },
  };
}

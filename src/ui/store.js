// App-tilstand: aktiviteter og indstillinger i IndexedDB, spiltilstanden beregnes ud fra dem.
import { db } from '../data/db.js';
import { computeGame, DEFAULT_SETTINGS } from '../game/engine.js';
import { importFiles, dedupe } from '../data/importers/index.js';
import { generateSampleActivities, sampleSettings } from '../data/sample.js';
import { createStravaClient, authorizeUrl, STRAVA } from '../data/importers/strava.js';

const listeners = new Set();
export const state = { activities: [], settings: { ...DEFAULT_SETTINGS }, game: null, ready: false, strava: null, stravaSyncing: false };

function recompute() {
  state.game = computeGame(state.activities, state.settings, Date.now());
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function load() {
  const [activities, settings, strava] = await Promise.all([db.getAllActivities(), db.get('settings'), db.get('strava')]);
  state.activities = activities ?? [];
  state.strava = strava ?? null;
  state.settings = { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
  state.ready = true;
  recompute();
}

export const isSetUp = () => Boolean(state.settings.raceDate);

export async function saveSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  if (!state.settings.createdAt) state.settings.createdAt = Date.now();
  await db.set('settings', state.settings);
  recompute();
}

async function replaceActivities(list) {
  await db.clearActivities();
  await db.putActivities(list);
  state.activities = list;
}

export async function importUserFiles(files) {
  const res = await importFiles(files, state.activities);
  await replaceActivities(res.activities);
  recompute();
  return res;
}

export async function loadSampleData() {
  const now = Date.now();
  const sample = generateSampleActivities(now);
  const { activities, duplicates } = dedupe(sample, state.activities);
  await replaceActivities(activities);
  if (!state.settings.raceDate) await saveSettings({ ...sampleSettings(now), createdAt: sample[0]?.start ?? now });
  else recompute();
  return { added: sample.length - duplicates };
}

export async function removeSampleData() {
  const keep = state.activities.filter((a) => a.source !== 'eksempel');
  await replaceActivities(keep);
  recompute();
  return keep.length;
}

export function exportBackup() {
  return {
    app: 'TriQuest', version: 1, exportedAt: new Date().toISOString(),
    settings: state.settings, activities: state.activities,
  };
}

export async function restoreBackup(json) {
  if (json?.app !== 'TriQuest' || !Array.isArray(json.activities)) throw new Error('Filen er ikke en TriQuest-backup.');
  await replaceActivities(json.activities);
  state.settings = { ...DEFAULT_SETTINGS, ...(json.settings ?? {}) };
  await db.set('settings', state.settings);
  recompute();
}

export async function resetAll() {
  await db.resetAll();
  state.activities = [];
  state.strava = null;
  state.settings = { ...DEFAULT_SETTINGS };
  recompute();
}

// ---- Strava ----
// Forbindelsen (inkl. Client Secret og tokens) gemmes for sig i IndexedDB og kommer ikke med i JSON-backup.
const stravaStorage = {
  get: async () => (await db.get('strava')) ?? null,
  set: async (conn) => { await db.set('strava', conn); state.strava = conn; },
};
const strava = createStravaClient({ storage: stravaStorage });

export const stravaConnected = () => Boolean(state.strava?.tokens);
export const stravaRedirectUri = () => `${location.origin}${location.pathname}`;

/** Gem Client ID/Secret og send brugeren til Stravas login. */
export async function startStravaLogin({ clientId, clientSecret, proxyUrl }) {
  const pendingState = Math.random().toString(36).slice(2) + Date.now().toString(36);
  await stravaStorage.set({ ...(state.strava ?? {}), clientId: String(clientId).trim(), clientSecret: (clientSecret ?? '').trim(), proxyUrl: (proxyUrl ?? '').trim() || null, pendingState });
  location.assign(authorizeUrl({ clientId: String(clientId).trim(), redirectUri: stravaRedirectUri(), state: pendingState }));
}

/** Håndtér tilbagevenden fra Strava (?code=…&state=…). Returnerer null, hvis URL'en ikke er et Strava-svar. */
export async function handleStravaRedirect(search = location.search) {
  const q = new URLSearchParams(search);
  if (!q.has('state') || (!q.has('code') && !q.has('error'))) return null;
  const conn = await stravaStorage.get();
  history.replaceState(null, '', `${location.pathname}#indstillinger`);
  if (!conn || q.get('state') !== conn.pendingState) return { ok: false, message: 'Strava-svaret passede ikke til en igangværende forbindelse. Prøv igen.' };
  delete conn.pendingState;
  await stravaStorage.set(conn);
  if (q.has('error')) return { ok: false, message: 'Du afviste adgangen hos Strava.' };
  if (!/activity:read/.test(q.get('scope') ?? 'activity:read')) return { ok: false, message: 'TriQuest skal have adgang til dine aktiviteter. Sæt flueben ved aktiviteter hos Strava.' };
  try {
    await strava.exchangeCode(q.get('code'));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

/** Hent nye aktiviteter fra Strava og flet dem ind. */
export async function syncStrava() {
  if (!stravaConnected() || state.stravaSyncing) return null;
  state.stravaSyncing = true;
  listeners.forEach((fn) => fn(state));
  try {
    const incoming = await strava.fetchNewActivities();
    const before = state.activities.length;
    const { activities, duplicates } = dedupe(incoming, state.activities);
    if (activities.length !== before || duplicates) await replaceActivities(activities);
    return { fetched: incoming.length, added: activities.length - before, duplicates };
  } finally {
    state.stravaSyncing = false;
    recompute();
  }
}

/** Synkronisér automatisk, hvis det er mere end 15 min. siden sidst. */
export function stravaSyncDue(now = Date.now()) {
  return stravaConnected() && (!state.strava.lastSyncAt || now - state.strava.lastSyncAt > STRAVA.autoSyncMinutes * 60000);
}

export async function disconnectStrava({ removeActivities = false } = {}) {
  await strava.disconnect();
  if (removeActivities) await replaceActivities(state.activities.filter((a) => a.source !== 'strava'));
  recompute();
}

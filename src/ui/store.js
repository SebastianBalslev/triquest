// App-tilstand: aktiviteter og indstillinger i IndexedDB, spiltilstanden beregnes ud fra dem.
import { migrateNoCold, migrateSnapshotNoCold } from '../game/migrations.js';
import { NO_COLD_VERSION } from '../config/renames.js';
import { db } from '../data/db.js';
import { computeGame, DEFAULT_SETTINGS } from '../game/engine.js';
import { importFiles, dedupe } from '../data/importers/index.js';
import { generateSampleActivities, sampleSettings, sampleTrialMarks } from '../data/sample.js';
import { createStravaClient, authorizeUrl, STRAVA } from '../data/importers/strava.js';
import { createGarminClient, GARMIN } from '../data/importers/garmin.js';
import { summarizeStream } from '../game/streams.js';
import { STREAMS } from '../config/streams.js';
import { buy, equip, unequip, useConsumable, normalizePlayer, markTrial, unmarkTrial, chooseContract } from '../game/gear.js';
import { makeSnapshot, diffEvents, summary, emptySnapshot } from '../game/events.js';
import { openChest, buyCosmetic, setStyle } from '../game/chests.js';
import { chooseBoss } from '../game/bosses.js';
import { recordRace, newSeasonPlus, parseClock, carryFromGame } from '../game/finale.js';
import { computeStartPack } from '../game/startpack.js';
import { learnSkill, respecSkills, migrateSkills } from '../game/skills.js';
import { chooseSubclass, buyFromMerchant } from '../game/unlocks.js';
import { chooseTownBranch } from '../game/town.js';
import { exchangeBolts, buyBike, setActiveBike, upgradeComponent, serviceComponent, serviceShoes, linkStravaGear, setPaint } from '../game/workshop.js';

const listeners = new Set();
export const state = { activities: [], settings: { ...DEFAULT_SETTINGS }, game: null, ready: false, strava: null, garmin: null, syncing: {}, player: null, snapshot: undefined };

function recompute() {
  state.game = computeGame(state.activities, state.settings, Date.now(), { player: state.player });
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function load() {
  const [activities, settings, strava, garmin, player, snapshot] = await Promise.all([db.getAllActivities(), db.get('settings'), db.get('strava'), db.get('garmin'), db.get('player'), db.get('snapshot')]);
  state.snapshot = snapshot ?? null;
  state.player = normalizePlayer(player);
  // Engangsmigrering: is- og koldtvandssvømning er fjernet (omdøbt udstyr, titel, færdighed, badge og bygning).
  if ((state.player.noColdV ?? 0) < NO_COLD_VERSION) {
    state.player = migrateNoCold(state.player);
    state.snapshot = migrateSnapshotNoCold(state.snapshot);
    await db.set('player', state.player);
    if (state.snapshot) await db.set('snapshot', state.snapshot);
  }
  // De nye bosregler (vælg én boss) gælder fra den uge, hvor spilleren første gang åbner denne version.
  if (state.player.bossRulesFrom == null) {
    state.player = { ...state.player, bossRulesFrom: Date.now() };
    await db.set('player', state.player);
  }
  state.activities = activities ?? [];
  await refreshSummaries(); // ny resuméversion → genberegn fra de gemte dataserier
  state.strava = strava ?? null;
  state.garmin = garmin ?? null;
  state.settings = { ...DEFAULT_SETTINGS, ...(settings ?? {}) };
  // Engangsmigrering: før startdatoen blev indført, blev createdAt sat ved introen. For nuværende spillere flyttes
  // den til før deres første aktivitet, så ingen mister point eller guld.
  if (state.settings.createdAt && !state.settings.startDateV) {
    const first = state.activities.length ? Math.min(...state.activities.map((a) => a.start)) : null;
    if (first != null && first < state.settings.createdAt) state.settings.createdAt = first - 86400000;
    state.settings.startDateV = 1;
    await db.set('settings', state.settings);
  }
  state.ready = true;
  recompute();
  // Migrering: færdigheder koster nu 1–3 point efter trin, og trin 3 er et valg. Det, der ikke er råd til, refunderes.
  const mig = migrateSkills(state.player, state.game.points.level, Date.now());
  if (mig.player !== state.player && (mig.player.skillsV !== state.player.skillsV || mig.removed.length)) {
    state.player = mig.player;
    await db.set('player', state.player);
    state.skillsRefunded = mig.removed;
    recompute();
  }
}

export const isSetUp = () => Boolean(state.settings.raceDate);

export async function saveSettings(patch) {
  state.settings = { ...state.settings, ...patch };
  await db.set('settings', state.settings);
  recompute();
}

/**
 * Gem hele aktivitetslisten. Dataserier (a.stream) flyttes til deres eget store, og aktiviteten får et resumé.
 * Serier for aktiviteter, der ikke længere findes, slettes.
 */
async function replaceActivities(list) {
  const streams = [];
  for (const a of list) {
    if (a.stream) {
      a.stream.id = a.id;
      a.summary = summarizeStream(a.stream, a);
      a.streamStatus = 'ok';
      streams.push(a.stream);
      delete a.stream;
    }
  }
  const keep = new Set(list.map((a) => a.id));
  const stale = (await db.getStreamIds()).filter((id) => !keep.has(id));
  await db.clearActivities();
  await db.putActivities(list);
  if (streams.length) await db.putStreams(streams);
  if (stale.length) await db.deleteStreams(stale);
  state.activities = list;
}

/** Genberegn resuméer, hvis beregningen er ændret siden de blev gemt (STREAMS.summaryVersion). */
async function refreshSummaries() {
  const old = state.activities.filter((a) => a.summary && a.summary.v !== STREAMS.summaryVersion);
  if (!old.length) return false;
  for (const a of old) {
    const stream = await db.getStream(a.id);
    if (stream) a.summary = summarizeStream(stream, a);
  }
  await db.putActivities(old);
  return true;
}

/** Sæt spillets startdato ved første import/forbindelse, hvis den mangler. */
async function ensureGameStart(now = Date.now()) {
  if (state.settings.createdAt) return false;
  state.settings = { ...state.settings, createdAt: now, startDateV: 1 };
  await db.set('settings', state.settings);
  return true;
}

/** Startpakke ud fra forhistorien – beregnes og gemmes én gang (senere importer ændrer den ikke). */
async function grantStartPackIfDue() {
  const p = normalizePlayer(state.player);
  if (p.startPack || p.carry || !state.game?.prehistory?.count) return null;
  const pack = computeStartPack(state.game.prehistory, Date.now());
  if (!pack) return null;
  state.player = { ...p, startPack: pack };
  await db.set('player', state.player);
  recompute();
  return pack;
}

export async function importUserFiles(files) {
  const res = await importFiles(files, state.activities);
  if (res.added) await ensureGameStart();
  await replaceActivities(res.activities);
  recompute();
  res.startPack = await grantStartPackIfDue();
  return res;
}

export async function loadSampleData() {
  const now = Date.now();
  const sample = generateSampleActivities(now);
  const marks = sampleTrialMarks(sample);
  const { activities, duplicates } = dedupe(sample, state.activities);
  await replaceActivities(activities);
  const p = normalizePlayer(state.player);
  const known = new Set(p.trials.map((t) => t.activityId));
  state.player = { ...p, trials: [...p.trials, ...marks.filter((m) => !known.has(m.activityId))] };
  await db.set('player', state.player);
  // Eksempeldata giver point: startdatoen sættes før eksempeldataene.
  const sampleStart = (sample[0]?.start ?? now) - 86400000;
  if (!state.settings.raceDate) await saveSettings({ ...sampleSettings(now), createdAt: sampleStart, startDateV: 1 });
  else await saveSettings({ createdAt: Math.min(state.settings.createdAt ?? sampleStart, sampleStart), startDateV: 1 });
  return { added: sample.length - duplicates };
}

export async function removeSampleData() {
  const keep = state.activities.filter((a) => a.source !== 'eksempel');
  await replaceActivities(keep);
  const ids = new Set(keep.map((a) => a.id));
  const p = normalizePlayer(state.player);
  state.player = { ...p, trials: p.trials.filter((t) => ids.has(t.activityId)) };
  await db.set('player', state.player);
  recompute();
  return keep.length;
}

export async function exportBackup() {
  return {
    app: 'TriQuest', version: 2, exportedAt: new Date().toISOString(),
    settings: state.settings, activities: state.activities, streams: await db.getAllStreams(),
    player: (await db.get('player')) ?? null,
  };
}

export async function restoreBackup(json) {
  if (json?.app !== 'TriQuest' || !Array.isArray(json.activities)) throw new Error('Filen er ikke en TriQuest-backup.');
  // Version 1 havde ingen dataserier; version 2 har dem i "streams".
  const byId = new Map((json.streams ?? []).map((st) => [st.id, st]));
  const list = json.activities.map((a) => (byId.has(a.id) ? { ...a, stream: byId.get(a.id) } : a));
  await db.clearStreams();
  await replaceActivities(list);
  if (json.player) { state.player = migrateNoCold(json.player); await db.set('player', state.player); }
  state.settings = { ...DEFAULT_SETTINGS, ...(json.settings ?? {}) };
  await db.set('settings', state.settings);
  recompute();
}

export async function resetAll() {
  await db.resetAll();
  state.activities = [];
  state.strava = null;
  state.garmin = null;
  state.player = normalizePlayer(null);
  state.snapshot = null;
  state.settings = { ...DEFAULT_SETTINGS };
  recompute();
}

// ---- Automatiske kilder (Strava og Garmin Connect) ----
// Forbindelser (nøgler og tokens) gemmes for sig i IndexedDB og kommer ikke med i JSON-backup.
const storageFor = (key) => ({
  get: async () => (await db.get(key)) ?? null,
  set: async (conn) => { await db.set(key, conn); state[key] = conn; },
});
const stravaStorage = storageFor('strava');
const garminStorage = storageFor('garmin');

export const SOURCES = {
  strava: { name: 'Strava', client: createStravaClient({ storage: stravaStorage }), connected: (c) => Boolean(c?.tokens), autoMin: STRAVA.autoSyncMinutes, streamsPerSync: STRAVA.streamsPerSync },
  garmin: { name: 'Garmin Connect', client: createGarminClient({ storage: garminStorage }), connected: (c) => Boolean(c?.apiKey && c?.connectedAt), autoMin: GARMIN.autoSyncMinutes, streamsPerSync: GARMIN.streamsPerSync },
};

export const sourceConnected = (id) => SOURCES[id].connected(state[id]);
export const stravaConnected = () => sourceConnected('strava');
export const stravaRedirectUri = () => `${location.origin}${location.pathname}`;

/** Hent nye aktiviteter fra en kilde og flet dem ind. */
export async function syncSource(id) {
  if (!sourceConnected(id) || state.syncing[id]) return null;
  state.syncing[id] = true;
  listeners.forEach((fn) => fn(state));
  try {
    await ensureGameStart();
    const incoming = await SOURCES[id].client.fetchNewActivities();
    const before = state.activities.length;
    const { activities, duplicates } = dedupe(incoming, state.activities);
    await replaceActivities(activities);
    recompute();
    const streams = await fetchMissingStreams(id);
    const startPack = await grantStartPackIfDue();
    return { fetched: incoming.length, added: activities.length - before, duplicates, streams, startPack };
  } finally {
    state.syncing[id] = false;
    recompute();
  }
}

/**
 * Hent dataserier for aktiviteter fra en kilde, der endnu ikke har én (nyeste først, begrænset pr. gang).
 * Aktiviteter, kilden ikke har en serie for (fx manuelle), markeres, så de ikke prøves igen.
 */
export async function fetchMissingStreams(id, limit = SOURCES[id].streamsPerSync) {
  const client = SOURCES[id].client;
  const idKey = id === 'garmin' ? 'garminId' : 'stravaId';
  const todo = state.activities
    .filter((a) => a[idKey] != null && !a.summary && a.streamStatus !== 'none' && (a.streamTries ?? 0) < 3)
    .sort((a, b) => b.start - a.start)
    .slice(0, limit);
  let fetched = 0;
  for (const a of todo) {
    try {
      const stream = await client.fetchStream(a);
      if (stream) {
        stream.id = a.id;
        a.summary = summarizeStream(stream, a);
        a.streamStatus = 'ok';
        await db.putStreams([stream]);
        fetched++;
      } else {
        a.streamStatus = 'none';
      }
    } catch (e) {
      a.streamTries = (a.streamTries ?? 0) + 1;
      await db.putActivities([a]);
      if (e.status === 429 || e.status === 401 || e.code === 'network') break;
      continue;
    }
    await db.putActivities([a]);
  }
  return { fetched, remaining: Math.max(0, state.activities.filter((a) => a[idKey] != null && !a.summary && a.streamStatus !== 'none').length) };
}

/** Kilder, der skal synkroniseres automatisk (mere end 15 min. siden sidst). */
export function sourcesDue(now = Date.now()) {
  return Object.keys(SOURCES).filter((id) => sourceConnected(id) && (!state[id].lastSyncAt || now - state[id].lastSyncAt > SOURCES[id].autoMin * 60000));
}

export async function disconnectSource(id, { removeActivities = false } = {}) {
  await SOURCES[id].client.disconnect();
  if (removeActivities) await replaceActivities(state.activities.filter((a) => a.source !== id));
  recompute();
}

// Strava: OAuth via Stravas login-side.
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
    await SOURCES.strava.client.exchangeCode(q.get('code'));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// Garmin: personlig API-nøgle fra Garmin Connect.
export async function connectGarmin({ apiKey, proxyUrl }) {
  try {
    await SOURCES.garmin.client.connect({ apiKey, proxyUrl });
  } finally {
    state.garmin = await garminStorage.get();
    recompute();
  }
}

// ---- Spiller: udstyr og butik ----
async function savePlayer(next) {
  state.player = next;
  await db.set('player', next);
  recompute();
}

/** Det, butikken skal vide om spilleren lige nu (guld, niveau, klasse, badges). */
export function shopContext() {
  const g = state.game;
  return {
    gold: g.gold.balance, level: g.points.level, classId: g.class.id,
    badges: new Set(g.badges.filter((b) => b.earned).map((b) => b.id)),
    badgeNames: Object.fromEntries(g.badges.map((b) => [b.id, b.name])),
    mastery: g.mastery,
    areas: new Set((g.areas?.list ?? []).filter((a) => a.unlocked).map((a) => a.area.id)),
    areaNames: Object.fromEntries((g.areas?.list ?? []).map((a) => [a.area.id, a.area.name])),
    player: state.player,
  };
}

export const buyGear = (gearId) => savePlayer(buy(state.player, gearId, Date.now(), shopContext()));
export const equipItem = (uid) => savePlayer(equip(state.player, uid, Date.now()));
export const unequipSlot = (slot) => savePlayer(unequip(state.player, slot, Date.now()));
export const useItem = (uid) => savePlayer(useConsumable(state.player, uid, Date.now()));
export const markActivityTrial = (activityId, testId) => savePlayer(markTrial(state.player, activityId, testId, Date.now()));
export const unmarkActivityTrial = (activityId) => savePlayer(unmarkTrial(state.player, activityId));

// ---- "Siden sidst" ----
/** Hændelser siden spilleren sidst så spillet (tom liste, hvis der ikke er et snapshot endnu). */
export const pendingEvents = () => diffEvents(state.snapshot ?? (state.game.startPack ? emptySnapshot(state.game) : null), state.game);
export const hasSnapshot = () => Boolean(state.snapshot);
export const gameSummary = () => summary(state.game);

/** Gem, at spilleren har set den nuværende tilstand. */
export async function markSeen() {
  state.snapshot = makeSnapshot(state.game, Date.now());
  await db.set('snapshot', state.snapshot);
}
export function chooseWeeklyContract(contractId) {
  const k = state.game.contracts;
  return savePlayer(chooseContract(state.player, { weekKey: k.weekKey, weekStart: k.weekStart, offeredIds: k.offered.map((o) => o.contract.id) }, contractId, Date.now()));
}

// ---- Kister og kosmetik ----
export async function openChestById(id) {
  const chest = state.game.chests.unopened.find((c) => c.id === id);
  if (!chest) throw new Error('Kisten findes ikke');
  const badges = new Set(state.game.badges.filter((b) => b.earned).map((b) => b.id));
  const { player, result } = openChest(state.player, chest, Date.now(), { badges });
  await savePlayer(player);
  return { chest, result };
}
export const buyCosmeticById = (id) => savePlayer(buyCosmetic(state.player, id, Date.now(), { gold: state.game.gold.balance, badges: new Set(state.game.badges.filter((b) => b.earned).map((b) => b.id)) }));
export const setStyleItem = (kind, id) => savePlayer(setStyle(state.player, kind, id));
export function chooseWeeklyBoss(bossId) {
  const w = state.game.bosses.currentWeek;
  const choices = chooseBoss(state.player.bossChoice ?? {}, { key: w.key, offeredIds: w.results.map((r) => r.boss.id) }, bossId, Date.now());
  return savePlayer({ ...state.player, bossChoice: choices });
}

// ---- Løbsdag og Ny sæson+ ----
export async function finishRace({ total, splits }) {
  const g = state.game;
  const finish = parseClock(total);
  const sp = Object.fromEntries(Object.entries(splits ?? {}).map(([k, v]) => [k, parseClock(v)]).filter(([, v]) => v));
  const { player, race } = recordRace(state.player, { raceDate: g.raceDate, distance: g.race.id, finish, splits: sp, prognosis: g.finale.prognosis, prep: g.finale.prep }, Date.now());
  await savePlayer(player);
  return race;
}

export async function startNewSeason(goal) {
  const now = Date.now();
  const next = newSeasonPlus(state.player, state.settings, goal, now, carryFromGame(state.game, now));
  state.player = next.player;
  await db.set('player', next.player);
  await saveSettings({ raceDistance: next.settings.raceDistance, raceDate: next.settings.raceDate, createdAt: next.settings.createdAt });
}

// ---- Værkstedet ----
/** Det, værkstedet skal vide om spilleren lige nu. */
export function workshopContext() {
  const g = state.game;
  return {
    gold: g.gold.balance, materials: g.materials.balance, level: g.points.level,
    bikes: g.workshop.bikes, shoes: g.workshop.shoes,
    areas: new Set((g.areas?.list ?? []).filter((a) => a.unlocked).map((a) => a.area.id)),
    areaNames: Object.fromEntries((g.areas?.list ?? []).map((a) => [a.area.id, a.area.name])),
  };
}
export const buyBikeById = (id) => savePlayer(buyBike(state.player, id, Date.now(), workshopContext()));
export const activateBike = (id) => savePlayer(setActiveBike(state.player, id, Date.now()));
export const upgradeBikePart = (bike, comp) => savePlayer(upgradeComponent(state.player, bike, comp, Date.now(), workshopContext()));
export const serviceBikePart = (bike, comp) => savePlayer(serviceComponent(state.player, bike, comp, Date.now(), workshopContext()));
export const serviceShoesById = (uid) => savePlayer(serviceShoes(state.player, uid, Date.now(), workshopContext()));
export const linkGear = (gearId, bike) => savePlayer(linkStravaGear(state.player, gearId, bike));
export const exchangeGoldForBolts = (n) => savePlayer(exchangeBolts(state.player, n, Date.now(), { gold: state.game.gold.balance }));
export const paintBike = (bike, paint) => savePlayer(setPaint(state.player, bike, paint, workshopContext()));

// ---- Færdigheder ----
export const learnSkillById = (id) => savePlayer(learnSkill(state.player, id, Date.now(), { level: state.game.skills.points, mastery: state.game.mastery }));
export const respecAll = () => savePlayer(respecSkills(state.player, Date.now(), { gold: state.game.gold.balance }));

// ---- Underklasser og købmanden ----
export const chooseSubclassById = (classId, id) => savePlayer(chooseSubclass(state.player, classId, id, Date.now(), { level: state.game.points.level }));
export const buyMerchantOffer = () => savePlayer(buyFromMerchant(state.player, state.game.merchant.weekKey, Date.now(), { gold: state.game.gold.balance }));

// ---- Træningsbyen ----
export function chooseTownBranchById(buildingId, branchId) {
  const b = state.game.town.buildings.find((x) => x.id === buildingId);
  return savePlayer(chooseTownBranch(state.player, buildingId, branchId, Date.now(), { gold: state.game.gold.balance, level: b?.level ?? 0 }));
}

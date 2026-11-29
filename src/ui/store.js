// App-tilstand: aktiviteter og indstillinger i IndexedDB, spiltilstanden beregnes ud fra dem.
import { db } from '../data/db.js';
import { computeGame, DEFAULT_SETTINGS } from '../game/engine.js';
import { importFiles, dedupe } from '../data/importers/index.js';
import { generateSampleActivities, sampleSettings } from '../data/sample.js';

const listeners = new Set();
export const state = { activities: [], settings: { ...DEFAULT_SETTINGS }, game: null, ready: false };

function recompute() {
  state.game = computeGame(state.activities, state.settings, Date.now());
  listeners.forEach((fn) => fn(state));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export async function load() {
  const [activities, settings] = await Promise.all([db.getAllActivities(), db.get('settings')]);
  state.activities = activities ?? [];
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
  state.settings = { ...DEFAULT_SETTINGS };
  recompute();
}

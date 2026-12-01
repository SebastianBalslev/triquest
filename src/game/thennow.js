// "Dengang mod nu": find spillerens første og nuværende præstation og regn kapløbet ud. Ren JS.
import { THEN_NOW } from '../config/thennow.js';
import { RECORDS } from '../config/records.js';
import { recordValue } from './records.js';

const WEEK = 7 * 86400000;

/**
 * Fart (m/s) for 20 min ud fra dataseriens bedste vindue. Watt er mest pålideligt (farten på en hometrainer er tænkt),
 * så watt omregnes til fart, hvis den findes – ellers bruges farten.
 */
export function windowSpeed(win, cfg = THEN_NOW.powerToSpeed) {
  if (!win) return null;
  if (win.pwr) return Math.round(cfg.refSpeed * (win.pwr / cfg.refWatt) ** (1 / 3) * 1000) / 1000;
  if (win.spd) return win.spd;
  return null;
}

/** Alle præcise præstationer (fra dataserier) for et kapløb efter `gameStart`: [{ at, activityId, value }]. value = sekunder eller m/s. */
export function efforts(activities, race, gameStart = -Infinity) {
  const def = RECORDS.find((d) => d.id === race.recordId);
  const out = [];
  for (const a of activities) {
    if (a.sport !== race.sport || a.start < gameStart || !a.summary) continue;
    if (race.kind === 'distance') {
      const rv = recordValue(a, def);
      if (rv?.precise) out.push({ at: a.start, activityId: a.id, value: rv.value });
    } else {
      const win = a.summary.best?.win?.[race.sec];
      const v = windowSpeed(win);
      if (v) out.push({ at: a.start, activityId: a.id, value: v, pwr: win.pwr ?? null });
    }
  }
  return out.sort((x, y) => x.at - y.at);
}

const better = (race) => (race.kind === 'distance' ? (a, b) => a.value < b.value : (a, b) => a.value > b.value);

/**
 * Vælg "dengang" og "nu": dengang = bedste præstation i de første `thenWeeks` uger efter spilstart (ellers den første),
 * nu = bedste præstation efter den periode. Returnerer { then, now } eller null, hvis der ikke er nok data.
 */
export function pickThenNow(list, race, start, cfg = THEN_NOW) {
  if (!list.length) return null;
  const origin = Number.isFinite(start) ? start : list[0].at;
  const cut = origin + cfg.thenWeeks * WEEK;
  const isBetter = better(race);
  const early = list.filter((e) => e.at < cut);
  const then = early.length ? early.reduce((b, e) => (isBetter(e, b) ? e : b)) : list[0];
  const later = list.filter((e) => e.at >= Math.max(cut, then.at + 1));
  if (!later.length) return null;
  const now = later.reduce((b, e) => (isBetter(e, b) ? e : b));
  return { then: { ...then, week: Math.floor((then.at - origin) / WEEK) + 1 }, now: { ...now, week: Math.floor((now.at - origin) / WEEK) + 1 } };
}

/**
 * Kapløbet mellem dengang og nu. Returnerer { winner: 'now'|'then'|'tie', meters, seconds, frac: { then, now } }.
 * frac er hvor langt hver figur er nået (0–1), når kapløbet slutter (den hurtigste i mål / tiden er gået).
 */
export function raceResult(race, then, now) {
  if (race.kind === 'distance') {
    const t1 = then.value, t2 = now.value;
    const fast = Math.min(t1, t2), slow = Math.max(t1, t2);
    const meters = Math.round(race.meters * (1 - fast / slow));
    const winner = t2 < t1 ? 'now' : t2 > t1 ? 'then' : 'tie';
    return { winner, meters, seconds: Math.round(slow - fast), frac: { then: winner === 'now' ? fast / slow : 1, now: winner === 'then' ? fast / slow : 1 } };
  }
  const v1 = then.value, v2 = now.value;
  const fast = Math.max(v1, v2), slow = Math.min(v1, v2);
  const meters = Math.round((fast - slow) * race.sec);
  const seconds = Math.round((fast * race.sec) / slow - race.sec);
  const winner = v2 > v1 ? 'now' : v2 < v1 ? 'then' : 'tie';
  return { winner, meters, seconds, frac: { then: v1 / fast, now: v2 / fast } };
}

/** Alle kapløb til spiltilstanden. */
export function thenNowAll(activities, gameStart, cfg = THEN_NOW) {
  return cfg.races.map((race) => {
    const tn = pickThenNow(efforts(activities, race, gameStart), race, gameStart, cfg);
    if (!tn) return { race, ready: false };
    return { race, ready: true, ...tn, result: raceResult(race, tn.then, tn.now) };
  });
}

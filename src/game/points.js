// Pointberegning: point = varighed × pulszone-faktor (uden puls: × sportsgrensfaktor),
// normaliseret i forhold til spillerens eget gennemsnit de sidste 4 uger.
import { SPORT_FACTORS, DEFAULT_BASELINE, MIN_HISTORY, BONUS } from '../config/game.js';
import { zoneOf, zoneFactor } from './zones.js';
import { DAY } from '../util/date.js';
import { zoneOfLthr } from './trials.js';

/** Råpoint for én aktivitet. */
export function rawPoints(activity, maxHr, lthr = null) {
  const minutes = (activity.duration || 0) / 60;
  // Efter en prøvelse bruges tærskelpulsen (kun for ture efter testen).
  const zone = lthr ? zoneOfLthr(activity.avgHr, lthr) : zoneOf(activity.avgHr, maxHr);
  if (zone != null) return { raw: minutes * zoneFactor(zone), zone, method: 'puls' };
  return { raw: minutes * (SPORT_FACTORS[activity.sport] ?? 1), zone: null, method: 'sport' };
}

/**
 * Normalisering: en træning på spillerens eget gennemsnit giver 100 point.
 * Over gennemsnittet aftager udbyttet (logaritmisk), så rå mængde ikke løber løbsk.
 */
export function normalizedPoints(raw, baseline) {
  const b = baseline > 0 ? baseline : DEFAULT_BASELINE;
  const r = raw / b;
  const f = r <= 1 ? r : 1 + Math.log(r);
  return 100 * Math.min(f, 3);
}

/** Gennemsnitlige råpoint pr. aktivitet i historikken (eller standard ved for lidt data). */
export function baselineFrom(history) {
  if (history.length < MIN_HISTORY) return DEFAULT_BASELINE;
  return history.reduce((s, a) => s + a.raw, 0) / history.length;
}

/**
 * Sund fremgang: de seneste 7 dages belastning (inkl. denne aktivitet) er 100–120 % af
 * gennemsnitsugen i de 4 foregående uger.
 */
export function progressBonus(activity, history) {
  if (history.length < MIN_HISTORY) return false;
  const weekAvg = history.reduce((s, a) => s + a.raw, 0) / 4;
  const last7 = history.filter((a) => a.start > activity.start - 7 * DAY).reduce((s, a) => s + a.raw, 0) + activity.raw;
  const ratio = last7 / weekAvg;
  return ratio >= 1 && ratio <= 1.2;
}

/** Stabilitet: mindst 2 træninger i hver af de 4 foregående uger (7-dagesvinduer). */
export function stabilityBonus(activity, history) {
  for (let w = 0; w < 4; w++) {
    const to = activity.start - w * 7 * DAY;
    const from = to - 7 * DAY;
    if (history.filter((a) => a.start >= from && a.start < to).length < 2) return false;
  }
  return true;
}

/** Saml de endelige point ud fra grundpoint, bonusser (andele) og energifaktor. */
export function finalPoints(base, bonuses, energyFactor = 1) {
  const pct = bonuses.reduce((s, b) => s + b.pct, 0);
  return Math.round(base * (1 + pct) * energyFactor);
}

export { BONUS };

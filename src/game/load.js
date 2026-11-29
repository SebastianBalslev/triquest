// Træningsbelastning (Banisters TRIMP) og akut/kronisk-ratio (ACWR). Ren JS.
import { LOAD } from '../config/load.js';
import { DAY, dayKey, startOfDay, addDays } from '../util/date.js';

/** TRIMP pr. minut ved en given puls. */
export function trimpPerMinute(hr, maxHr, restHr = LOAD.defaultRestHr) {
  if (!hr || !maxHr || maxHr <= restHr) return 0;
  const hrr = Math.min(1, Math.max(0, (hr - restHr) / (maxHr - restHr)));
  return hrr * LOAD.trimp.a * Math.exp(LOAD.trimp.b * hrr);
}

/**
 * Belastning for én aktivitet. Bruger dataseriens pulshistogram, hvis det findes,
 * ellers gennemsnitspuls × varighed, ellers varighed × sportsgrensfaktor.
 */
export function activityTrimp(a, { maxHr, restHr = LOAD.defaultRestHr }) {
  const hist = a.summary?.hrHist;
  if (hist && hist.sec?.length) {
    let t = 0;
    hist.sec.forEach((sec, i) => { if (sec) t += (sec / 60) * trimpPerMinute(hist.min + i, maxHr, restHr); });
    return { trimp: Math.round(t * 10) / 10, method: 'serie' };
  }
  const minutes = (a.duration || 0) / 60;
  if (a.avgHr) return { trimp: Math.round(minutes * trimpPerMinute(a.avgHr, maxHr, restHr) * 10) / 10, method: 'gennemsnit' };
  return { trimp: Math.round(minutes * (LOAD.sportPerMin[a.sport] ?? LOAD.sportPerMin.other) * 10) / 10, method: 'sport' };
}

/** Samlet belastning pr. dag (dayKey → TRIMP). Aktiviteterne skal have feltet trimp. */
export function dailyLoad(activities) {
  const m = new Map();
  for (const a of activities) m.set(dayKey(a.start), (m.get(dayKey(a.start)) ?? 0) + (a.trimp ?? 0));
  return m;
}

/** Status ud fra ratioen. */
export function acwrStatus(ratio) {
  const c = LOAD.acwr;
  if (ratio == null) return 'unknown';
  if (ratio > c.yellowMax) return 'red';
  if (ratio > c.greenMax) return 'yellowHigh';
  if (ratio < c.greenMin) return 'yellowLow';
  return 'green';
}

/** Kort tekst, fx "Du har øget belastningen 40 % på en uge". */
export function acwrText(ratio) {
  if (ratio == null) return 'For lidt data endnu.';
  const pct = Math.round((ratio - 1) * 100);
  if (pct >= 5) return `Du har øget belastningen ${pct} % på en uge.`;
  if (pct <= -5) return `Du har sænket belastningen ${-pct} % på en uge.`;
  return 'Belastningen er stabil.';
}

/**
 * Akut/kronisk-ratio på dagen `at` (inkl. den dag):
 * belastning de sidste 7 dage / gennemsnitlig ugentlig belastning de sidste 28 dage.
 */
export function acwr(daily, at, firstDay) {
  const c = LOAD.acwr;
  const end = startOfDay(at);
  let acute = 0;
  let chronic = 0;
  for (let i = 0; i < c.chronicDays; i++) {
    const v = daily.get(dayKey(addDays(end, -i))) ?? 0;
    chronic += v;
    if (i < c.acuteDays) acute += v;
  }
  const chronicWeekly = chronic / (c.chronicDays / 7);
  const historyDays = firstDay != null ? Math.round((end - startOfDay(firstDay)) / DAY) + 1 : 0;
  const ratio = historyDays >= c.minHistoryDays && chronicWeekly >= c.minChronicWeekly ? acute / chronicWeekly : null;
  const r = ratio == null ? null : Math.round(ratio * 100) / 100;
  return { acute: Math.round(acute), chronicWeekly: Math.round(chronicWeekly), ratio: r, status: acwrStatus(r), text: acwrText(r) };
}

/** Ratio dag for dag de sidste `days` dage (til graf). */
export function acwrSeries(daily, now, firstDay, days = 84) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const t = addDays(startOfDay(now), -i);
    out.push({ t, ...acwr(daily, t, firstDay) });
  }
  return out;
}

// Personlig skalering af bosser og kontrakter ud fra spillerens egen træningsmængde. Ren JS.
import { PERSONAL_SCALE } from '../config/scaling.js';

const WEEK = 7 * 86400000;

/**
 * Gennemsnitlige timer pr. uge i de `weeks` uger før `ws`. Har spilleren trænet i færre uger, deles med det
 * antal uger, der er gået siden første aktivitet (mindst 1). Uden aktiviteter før ws: null.
 */
export function weeklyHoursBefore(activities, ws, weeks = PERSONAL_SCALE.weeks) {
  const from = ws - weeks * WEEK;
  let first = Infinity; let sec = 0;
  for (const a of activities) {
    if (a.start >= ws) continue;
    if (a.start < first) first = a.start;
    if (a.start >= from) sec += a.duration ?? 0;
  }
  if (!Number.isFinite(first)) return null;
  const span = Math.min(weeks, Math.max(1, Math.ceil((ws - first) / WEEK)));
  return sec / 3600 / span;
}

/** Skala ud fra timer pr. uge, holdt mellem gulv og loft. null (ingen historik) → null. */
export function personalScale(hours, { floor, ceiling, refHours: own }, refHours = own ?? PERSONAL_SCALE.refHours) {
  if (hours == null) return null;
  return Math.min(ceiling, Math.max(floor, hours / refHours));
}

/** Kontrakt med kravet skaleret og teksten udfyldt ({n} = tal, {t} = timer/min, {gange}/{ture} bøjes). */
export function scaleContract(c, scale = 1) {
  const g = c.goal;
  let n = g.n;
  if (scale !== 1 && n != null && g.metric !== 'rest') {
    const raw = g.n * scale;
    // Antal rundes til hele ture; minutter til halve timer fra 90 min (så teksten kan skrives i timer), ellers til 5 min.
    n = g.metric === 'count' ? Math.max(1, Math.round(raw)) : raw >= 90 ? Math.round(raw / 30) * 30 : Math.max(10, Math.round(raw / 5) * 5);
  }
  const t = n >= 60 && n % 30 === 0 ? `${String(n / 60).replace('.', ',')} ${n === 60 ? 'time' : 'timer'}` : `${n} min`;
  const text = (c.text ?? '').replace('{n}', String(n)).replace('{t}', t).replace('{gange}', n === 1 ? 'gang' : 'gange').replace('{ture}', n === 1 ? 'tur' : 'ture');
  return { ...c, goal: { ...g, n }, text, scale };
}

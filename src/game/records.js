// Personlige rekorder fra dataseriernes glidende vinduer (eller grove rekorder uden serie). Ren JS.
import { RECORDS, RECORD_MIN_GAIN } from '../config/records.js';

/**
 * En aktivitets værdi for én rekordtype – eller null.
 * { key, value, metric: 'time'|'pwr'|'spd', better: 'lower'|'higher', precise }
 */
export function recordValue(a, def) {
  if (a.sport !== def.sport) return null;
  const best = a.summary?.best;
  if (def.kind === 'dist') {
    const sec = best?.dist?.[def.meters];
    if (sec) return { key: def.id, value: sec, metric: 'time', better: 'lower', precise: true };
    // Grov rekord uden dataserie: hele turens gennemsnitstempo over distancen.
    if (!a.summary && a.distance >= def.meters && a.duration > 0) {
      return { key: def.id, value: Math.round((a.duration * def.meters) / a.distance), metric: 'time', better: 'lower', precise: false };
    }
    return null;
  }
  const w = best?.win?.[def.sec];
  if (w?.pwr) return { key: `${def.id}:pwr`, value: w.pwr, metric: 'pwr', better: 'higher', precise: true };
  if (w?.spd) return { key: `${def.id}:spd`, value: w.spd, metric: 'spd', better: 'higher', precise: true };
  if (!a.summary && a.duration >= def.sec && a.distance > 0) {
    return { key: `${def.id}:spd`, value: Math.round((a.distance / a.duration) * 1000) / 1000, metric: 'spd', better: 'higher', precise: false };
  }
  return null;
}

const beats = (rv, cur, minGain = RECORD_MIN_GAIN) => (rv.better === 'lower' ? rv.value < cur.value * (1 - minGain) : rv.value > cur.value * (1 + minGain));

/**
 * Gennemgå aktiviteterne kronologisk.
 * board: Map key → { def, ...rekord, activityId, start, previous }
 * byActivity: Map aktivitets-id → [nye rekorder] (kun når en tidligere rekord slås – den første værdi er udgangspunktet).
 */
export function computeRecords(activities, defs = RECORDS) {
  const board = new Map();
  const byActivity = new Map();
  const sorted = [...activities].sort((a, b) => a.start - b.start);
  for (const a of sorted) {
    for (const def of defs) {
      const rv = recordValue(a, def);
      if (!rv) continue;
      const cur = board.get(rv.key);
      if (!cur || beats(rv, cur)) {
        const entry = { def, ...rv, activityId: a.id, start: a.start, previous: cur ? { value: cur.value, start: cur.start, activityId: cur.activityId } : null };
        board.set(rv.key, entry);
        if (cur) {
          if (!byActivity.has(a.id)) byActivity.set(a.id, []);
          byActivity.get(a.id).push(entry);
        }
      }
    }
  }
  return { board, byActivity };
}

/** Rekordtavlen som liste i konfigurationens rækkefølge. For tidsvinduer vises watt, hvis der findes, ellers fart. */
export function recordBoard(board, defs = RECORDS) {
  const out = [];
  for (const def of defs) {
    const entry = def.kind === 'dist' ? board.get(def.id) : board.get(`${def.id}:pwr`) ?? board.get(`${def.id}:spd`);
    out.push({ def, entry: entry ?? null });
  }
  return out;
}

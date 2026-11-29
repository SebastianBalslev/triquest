import { CLASSES, ALLROUNDER } from '../config/classes.js';
import { TRI_SPORTS } from '../config/distances.js';

/** Fordeling af træningstid (andele) for svøm/cykel/løb. */
export function timeShares(activities) {
  const t = { swim: 0, bike: 0, run: 0 };
  for (const a of activities) if (a.sport in t) t[a.sport] += a.duration || 0;
  const total = t.swim + t.bike + t.run;
  const shares = Object.fromEntries(TRI_SPORTS.map((s) => [s, total ? t[s] / total : 0]));
  return { seconds: t, total, shares };
}

/**
 * Klasse ud fra træningstid de sidste 4 uger. Den disciplin, der trænes mindst, er "svagheden"
 * og giver +25 % point.
 */
export function classFor(activities) {
  const { shares, total, seconds } = timeShares(activities);
  if (!total) return { ...CLASSES.allrounder, shares, seconds, weakest: null };
  const sorted = [...TRI_SPORTS].sort((a, b) => shares[b] - shares[a]);
  const top = sorted[0];
  const weakest = [...TRI_SPORTS].sort((a, b) => shares[a] - shares[b])[0];
  const isAll = shares[top] <= ALLROUNDER.maxShare && TRI_SPORTS.every((s) => shares[s] >= ALLROUNDER.minShare);
  const cls = isAll ? CLASSES.allrounder : Object.values(CLASSES).find((c) => c.sport === top);
  return { ...cls, shares, seconds, weakest };
}

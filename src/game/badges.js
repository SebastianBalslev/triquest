import { BADGES } from '../config/badges.js';

export function evaluateBadges(ctx, list = BADGES) {
  return list.map((b) => {
    let res;
    try { res = b.check(ctx); } catch { res = { earned: false }; }
    return { ...b, ...res, check: undefined };
  });
}

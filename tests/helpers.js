import { makeActivity } from '../src/data/importers/normalize.js';
export const T0 = new Date(2026, 9, 5, 7, 0, 0).getTime(); // mandag 5. okt. 2026 kl. 7
export const DAYMS = 86400000;
let n = 0;
export function act(o = {}) {
  n++;
  return makeActivity({ id: o.id ?? `t${n}`, source: 'test', sport: 'run', start: T0, duration: 3600, distance: 10000, ...o });
}

// Dato-hjælpere. Alle "dage" er lokale kalenderdage (brugerens tidszone).
export const DAY = 86400000;
export const WEEK = 7 * DAY;

export function startOfDay(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Lokal dagsnøgle, fx "2026-11-29". */
export function dayKey(t) {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function parseDayKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

export function addDays(t, n) {
  const d = new Date(t);
  d.setDate(d.getDate() + n);
  return d.getTime();
}

/** Mandag kl. 00:00 i den uge, t ligger i. */
export function startOfWeek(t) {
  const d = new Date(startOfDay(t));
  const dow = (d.getDay() + 6) % 7; // mandag = 0
  d.setDate(d.getDate() - dow);
  return d.getTime();
}

/** ISO-ugenummer og -år. */
export function isoWeek(t) {
  const d = new Date(startOfDay(t));
  d.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7));
  const year = d.getFullYear();
  const jan4 = new Date(year, 0, 4);
  const week = 1 + Math.round(((d - jan4) / DAY - 3 + ((jan4.getDay() + 6) % 7)) / 7);
  return { year, week };
}

export function weekKey(t) {
  const { year, week } = isoWeek(t);
  return `${year}-U${String(week).padStart(2, '0')}`;
}

export function daysBetween(a, b) {
  return Math.round((startOfDay(b) - startOfDay(a)) / DAY);
}

const MD = ['jan.', 'feb.', 'mar.', 'apr.', 'maj', 'jun.', 'jul.', 'aug.', 'sep.', 'okt.', 'nov.', 'dec.'];
const WD = ['søn.', 'man.', 'tir.', 'ons.', 'tor.', 'fre.', 'lør.'];

export function fmtDate(t, withWeekday = false) {
  const d = new Date(t);
  return `${withWeekday ? WD[d.getDay()] + ' ' : ''}${d.getDate()}. ${MD[d.getMonth()]} ${d.getFullYear()}`;
}

export function fmtShortDate(t) {
  const d = new Date(t);
  return `${d.getDate()}. ${MD[d.getMonth()]}`;
}

export function fmtTime(t) {
  const d = new Date(t);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

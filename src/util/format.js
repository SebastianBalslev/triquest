// Formatering af tal på dansk.
export function fmtDuration(sec) {
  if (!sec && sec !== 0) return '–';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h === 0) return `${m} min`;
  return `${h} t ${String(m).padStart(2, '0')} min`;
}

export function fmtNumber(n, digits = 0) {
  if (n == null || Number.isNaN(n)) return '–';
  return n.toLocaleString('da-DK', { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtDistance(m, sport) {
  if (!m) return '–';
  if (sport === 'swim' || m < 1000) return `${fmtNumber(Math.round(m))} m`;
  return `${fmtNumber(m / 1000, m < 100000 ? 1 : 0)} km`;
}

export function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Tid som 4:05, 21:30 eller 1:32:10. */
export function fmtClock(sec) {
  if (sec == null) return '–';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
}

/** En rekords værdi med enhed (tid, watt eller km/t). */
export function fmtRecord(r) {
  if (!r) return '–';
  if (r.metric === 'time') return fmtClock(r.value);
  if (r.metric === 'pwr') return `${fmtNumber(r.value)} W`;
  return `${fmtNumber(r.value * 3.6, 1)} km/t`;
}

/** Forbedring i procent mellem to rekordværdier (positiv = bedre). */
export function recordGain(r) {
  if (!r?.previous) return null;
  const p = r.previous.value;
  return r.better === 'lower' ? (p - r.value) / p : (r.value - p) / p;
}

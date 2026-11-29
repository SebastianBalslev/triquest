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

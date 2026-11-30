// Fælles farver til de håndtegnede SVG'er.
export const RARITY_HEX = { common: '#94a3b8', rare: '#3b82f6', epic: '#a855f7', legendary: '#f59e0b' };
export const SKIN = { base: '#f1c9a5', shade: '#d9a37e', line: '#b07b57' };
export const HAIR = '#4a3426';

/** Lysere/mørkere udgave af en hex-farve (amt −1…1). */
export function shade(hex, amt) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;
  const n = parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(amt >= 0 ? v + (255 - v) * amt : v * (1 + amt));
  const r = ch((n >> 16) & 255), g = ch((n >> 8) & 255), b = ch(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

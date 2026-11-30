// Håndtegnede ikoner til udstyr og pladser (SVG, 48 × 48). Ingen emoji.
import { RARITY_HEX, shade } from './palette.js';

/** Hvilken tegning og farve hvert stykke udstyr har. */
export const GEAR_ART = {
  kasket: { type: 'cap', color: '#ef4444' },
  pandelampe: { type: 'lamp', color: '#334155' },
  vinterhue: { type: 'beanie', color: '#0ea5e9' },
  aerohjelm: { type: 'aero', color: '#e11d48' },
  laurbaer: { type: 'wreath', color: '#eab308' },
  havhaette: { type: 'swimcap', color: '#0284c7' },
  bjerghjelm: { type: 'climb', color: '#f97316' },
  gletsjerbriller: { type: 'glacier', color: '#1e293b' },
  'lei-krans': { type: 'lei', color: '#f43f5e' },
  vindvest: { type: 'vest', color: '#84cc16' },
  kompression: { type: 'longsleeve', color: '#6366f1' },
  trisuit: { type: 'trisuit', color: '#2563eb' },
  havdragt: { type: 'trisuit', color: '#0891b2' },
  bjergtroeje: { type: 'jacket', color: '#65a30d' },
  aerodragt: { type: 'trisuit', color: '#be123c' },
  loebesko: { type: 'shoe', color: '#38bdf8' },
  trailsko: { type: 'trail', color: '#a16207' },
  cykelsko: { type: 'cleat', color: '#f8fafc' },
  karbonsko: { type: 'carbon', color: '#facc15' },
  lavasokker: { type: 'socks', color: '#f97316' },
  guldsko: { type: 'carbon', color: '#f59e0b' },
  briller: { type: 'goggles', color: '#0ea5e9' },
  pullbuoy: { type: 'buoy', color: '#facc15' },
  vaaddragt: { type: 'wetsuit', color: '#111827' },
  svoemmefoedder: { type: 'fins', color: '#22c55e' },
  neoprenhaette: { type: 'hood', color: '#1f2937' },
  pulsbaelte: { type: 'strap', color: '#ef4444' },
  pulsur: { type: 'watch', color: '#0f172a' },
  ernaering: { type: 'gelbelt', color: '#f97316' },
  'gps-ur': { type: 'watch', color: '#0ea5e9' },
  aerobriller: { type: 'shades', color: '#e11d48' },
  stjerneur: { type: 'watch', color: '#a855f7' },
  skovstav: { type: 'bottle', color: '#16a34a' },
  energigel: { type: 'gel', color: '#f97316' },
  restitution: { type: 'shake', color: '#a855f7' },
  eliksir: { type: 'potion', color: '#22d3ee' },
};

const ICONS = {
  cap: (c) => `<path d="M8 30c0-11 7-19 16-19s16 8 16 19z" fill="${c}"/><path d="M24 11v19" stroke="${shade(c, -0.3)}" stroke-width="1.5"/><path d="M6 30h38c0 3-3 5-8 5H8z" fill="${shade(c, -0.25)}"/><circle cx="24" cy="11" r="2" fill="${shade(c, -0.3)}"/>`,
  lamp: (c) => `<path d="M6 26c4-6 32-6 36 0v5c-4-5-32-5-36 0z" fill="${c}"/><rect x="18" y="18" width="12" height="12" rx="3" fill="#64748b"/><circle cx="24" cy="24" r="4" fill="#fef08a"/><path d="M28 22l14-6v16l-14-6z" fill="#fef9c3" opacity=".7"/>`,
  beanie: (c) => `<path d="M9 32c0-13 7-21 15-21s15 8 15 21z" fill="${c}"/><rect x="7" y="30" width="34" height="8" rx="3" fill="${shade(c, -0.25)}"/><path d="M12 31v6M17 31v6M22 31v6M27 31v6M32 31v6M37 31v6" stroke="${shade(c, -0.45)}" stroke-width="1.2"/><circle cx="24" cy="9" r="5" fill="#f8fafc"/>`,
  aero: (c) => `<path d="M6 30c0-12 10-19 22-18 9 1 15 6 17 13L32 34H8z" fill="${c}"/><path d="M8 30h22l-4 6H10z" fill="#0f172a" opacity=".85"/><path d="M14 20c6-4 14-4 20 0" stroke="#fff" stroke-width="2" fill="none" opacity=".6"/>`,
  wreath: (c) => `${Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.15 + i * 0.12); const x = 24 - Math.cos(a) * 15, y = 30 - Math.sin(a) * 15; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5" ry="2.6" transform="rotate(${(-a * 57.3 + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? c : shade(c, -0.2)}"/>`; }).join('')}${Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (0.85 - i * 0.12); const x = 24 - Math.cos(a) * 15, y = 30 - Math.sin(a) * 15; return `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5" ry="2.6" transform="rotate(${(-a * 57.3 + 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? c : shade(c, -0.2)}"/>`; }).join('')}`,
  swimcap: (c) => `<path d="M8 32c0-13 7-21 16-21s16 8 16 21c-10 3-22 3-32 0z" fill="${c}"/><path d="M12 22c8-5 16-5 24 0" stroke="#fff" stroke-width="2.5" fill="none"/>`,
  climb: (c) => `<path d="M8 30c0-12 7-19 16-19s16 7 16 19z" fill="${c}"/><path d="M15 17l3 7M24 13v8M33 17l-3 7" stroke="${shade(c, -0.4)}" stroke-width="2.5" stroke-linecap="round"/><rect x="6" y="29" width="36" height="5" rx="2" fill="${shade(c, -0.3)}"/><path d="M14 34l-2 8M34 34l2 8" stroke="#1f2937" stroke-width="2"/>`,
  glacier: (c) => `<path d="M4 22h40" stroke="${c}" stroke-width="3"/><circle cx="15" cy="26" r="8" fill="#0f172a" stroke="${c}" stroke-width="3"/><circle cx="33" cy="26" r="8" fill="#0f172a" stroke="${c}" stroke-width="3"/><path d="M11 22l5 0M29 22l5 0" stroke="#7dd3fc" stroke-width="2"/><rect x="3" y="20" width="4" height="12" rx="1" fill="#64748b"/><rect x="41" y="20" width="4" height="12" rx="1" fill="#64748b"/>`,
  lei: (c) => `${Array.from({ length: 9 }, (_, i) => { const a = Math.PI * 2 * (i / 9); const x = 24 + Math.cos(a) * 14, y = 24 + Math.sin(a) * 14; const col = [c, '#facc15', '#fb923c', '#f472b6'][i % 4]; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5" fill="${col}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.6" fill="#fff7ed"/>`; }).join('')}`,
  vest: (c) => `<path d="M15 8l-7 6v26h13V14zM33 8l7 6v26H27V14z" fill="${c}"/><path d="M21 14l3 4 3-4" stroke="${shade(c, -0.4)}" stroke-width="2" fill="none"/><path d="M24 18v22" stroke="#e5e7eb" stroke-width="1.5" stroke-dasharray="2 2"/>`,
  longsleeve: (c) => `<path d="M16 8h16l12 8-4 26h-5l1-22v22H12V20l1 22H8L4 16z" fill="${c}"/><path d="M20 8c1 4 7 4 8 0" fill="${shade(c, -0.3)}"/><path d="M12 24h24" stroke="${shade(c, 0.3)}" stroke-width="2"/>`,
  trisuit: (c) => `<path d="M16 6h4c1 4 7 4 8 0h4l2 14-2 10 2 12H28l-4-10-4 10h-8l2-12-2-10z" fill="${c}"/><path d="M17 18h14" stroke="${shade(c, 0.45)}" stroke-width="3"/><path d="M16 26h16" stroke="${shade(c, -0.35)}" stroke-width="2"/>`,
  jacket: (c) => `<path d="M14 8h20l10 9-5 4-3-3v24H12V18l-3 3-5-4z" fill="${c}"/><path d="M24 10v32" stroke="#e5e7eb" stroke-width="1.5"/><path d="M18 8c0-4 12-4 12 0" fill="${shade(c, -0.3)}"/><rect x="15" y="26" width="6" height="5" rx="1" fill="${shade(c, -0.25)}"/><rect x="27" y="26" width="6" height="5" rx="1" fill="${shade(c, -0.25)}"/>`,
  shoe: (c) => `<path d="M5 33c0-6 3-14 9-15l7 3c6 2 12 2 16 6 4 2 6 5 6 8H5z" fill="${c}"/><path d="M4 35h40v4c0 1-1 2-2 2H6c-1 0-2-1-2-2z" fill="#f8fafc"/><path d="M14 25l6 6M18 24l5 5" stroke="#fff" stroke-width="1.6"/><path d="M22 31c6-2 12-1 16 2" stroke="${shade(c, -0.35)}" stroke-width="2.4" fill="none"/>`,
  trail: (c) => `<path d="M5 32c0-6 3-13 9-14l7 3c6 2 12 2 16 6 4 2 6 5 6 7H5z" fill="${c}"/><path d="M4 34h40v4H4z" fill="#374151"/><path d="M7 38v3M13 38v3M19 38v3M25 38v3M31 38v3M37 38v3" stroke="#111827" stroke-width="2.5"/><path d="M14 25l6 6M18 24l5 5" stroke="#fde68a" stroke-width="1.6"/>`,
  cleat: (c) => `<path d="M5 33c0-6 4-13 10-14l8 2c7 2 13 3 16 7 3 2 5 4 5 6H5z" fill="${c}"/><path d="M4 35h40v3H4z" fill="#111827"/><rect x="20" y="38" width="10" height="3" fill="#ef4444"/><path d="M13 23l14 4M15 27l16 3" stroke="#111827" stroke-width="2.2"/>`,
  carbon: (c) => `<path d="M5 30c0-6 3-13 9-14l7 3c6 2 12 2 16 6 4 2 6 4 6 6H5z" fill="${c}"/><path d="M4 31h40l-2 9H6z" fill="#f8fafc"/><path d="M6 35h36" stroke="#111827" stroke-width="2"/><path d="M20 28c6-2 12-1 16 1" stroke="${shade(c, -0.4)}" stroke-width="2.4" fill="none"/>`,
  socks: (c) => `<path d="M14 4h12v22l10 6c4 3 2 9-3 9H18c-4 0-6-3-6-6z" fill="${c}"/><path d="M14 8h12M14 12h12" stroke="${shade(c, 0.4)}" stroke-width="2"/><path d="M28 30c3 1 6 3 6 7" stroke="${shade(c, -0.3)}" stroke-width="2" fill="none"/>`,
  goggles: (c) => `<path d="M3 24c6-3 36-3 42 0" stroke="#1f2937" stroke-width="3" fill="none"/><ellipse cx="15" cy="25" rx="8" ry="6" fill="${c}" stroke="#0f172a" stroke-width="2"/><ellipse cx="33" cy="25" rx="8" ry="6" fill="${c}" stroke="#0f172a" stroke-width="2"/><path d="M23 25h2" stroke="#0f172a" stroke-width="3"/><path d="M11 23l4-1M29 23l4-1" stroke="#fff" stroke-width="1.6" opacity=".8"/>`,
  buoy: (c) => `<path d="M12 8c8 0 10 6 12 8 2-2 4-8 12-8 6 0 8 6 8 16s-2 16-8 16c-8 0-10-6-12-8-2 2-4 8-12 8-6 0-8-6-8-16S6 8 12 8z" fill="${c}"/><path d="M24 16v16" stroke="${shade(c, -0.3)}" stroke-width="2"/>`,
  wetsuit: (c) => `<path d="M17 4h14l9 8-3 14-3-2-1 20h-6l-3-16-3 16h-6l-1-20-3 2-3-14z" fill="${c}"/><path d="M17 4c2 5 12 5 14 0" fill="#374151"/><path d="M15 20h18" stroke="#38bdf8" stroke-width="2"/>`,
  fins: (c) => `<path d="M8 10c4-2 8-2 10 0l2 12 0 18c-6 4-14 0-14-6z" fill="${c}"/><path d="M30 10c4-2 8-2 10 0l2 12v18c-6 4-14 0-14-6z" fill="${shade(c, -0.15)}"/><rect x="9" y="10" width="9" height="7" rx="3" fill="#0f172a"/><rect x="31" y="10" width="9" height="7" rx="3" fill="#0f172a"/>`,
  hood: (c) => `<path d="M10 28c0-12 6-20 14-20s14 8 14 20v10c0 3-4 4-6 2l-2-4H18l-2 4c-2 2-6 1-6-2z" fill="${c}"/><ellipse cx="24" cy="28" rx="8" ry="9" fill="#f1c9a5"/><circle cx="21" cy="27" r="1.3" fill="#1f2937"/><circle cx="27" cy="27" r="1.3" fill="#1f2937"/>`,
  strap: (c) => `<path d="M3 24c8 4 34 4 42 0" stroke="#1f2937" stroke-width="4" fill="none"/><rect x="16" y="20" width="16" height="10" rx="5" fill="${c}"/><path d="M21 25l2 2 4-5" stroke="#fff" stroke-width="1.8" fill="none"/>`,
  watch: (c) => `<rect x="17" y="2" width="14" height="44" rx="5" fill="#1f2937"/><circle cx="24" cy="24" r="12" fill="#334155" stroke="#94a3b8" stroke-width="2"/><circle cx="24" cy="24" r="9" fill="${c}"/><path d="M24 18v6l4 3" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`,
  gelbelt: (c) => `<rect x="2" y="21" width="44" height="6" rx="3" fill="#1f2937"/>${[8, 18, 28, 38].map((x, i) => `<rect x="${x - 3}" y="14" width="7" height="16" rx="2" fill="${i % 2 ? shade(c, 0.2) : c}"/>`).join('')}`,
  shades: (c) => `<path d="M4 20h40l-3 10c-2 4-7 4-10 2l-3-3h-8l-3 3c-3 2-8 2-10-2z" fill="${c}"/><path d="M8 22l10 0" stroke="#fff" stroke-width="1.8" opacity=".7"/>`,
  bottle: (c) => `<rect x="19" y="4" width="10" height="6" rx="2" fill="#1f2937"/><path d="M16 12h16l2 6v22c0 3-2 5-5 5H19c-3 0-5-2-5-5V18z" fill="${c}"/><rect x="16" y="22" width="16" height="10" fill="${shade(c, 0.35)}"/>`,
  gel: (c) => `<path d="M14 8h20l-2 32H16z" fill="${c}"/><path d="M14 8h20l-3-5h-14z" fill="${shade(c, -0.3)}"/><path d="M18 20h12" stroke="#fff" stroke-width="2"/>`,
  shake: (c) => `<path d="M14 12h20l-3 32H17z" fill="${c}"/><rect x="12" y="6" width="24" height="7" rx="2" fill="#1f2937"/><path d="M28 6l4-5" stroke="#f8fafc" stroke-width="2.5"/>`,
  potion: (c) => `<rect x="20" y="3" width="8" height="8" rx="1" fill="#a16207"/><path d="M20 11h8v6c7 3 11 8 11 14 0 8-7 13-15 13S9 39 9 31c0-6 4-11 11-14z" fill="${c}" opacity=".9"/><circle cx="19" cy="30" r="3" fill="#fff" opacity=".5"/>`,
};

/** Pladsernes ikoner (tom plads). */
const SLOT_ICONS = {
  head: ICONS.climb('#64748b'),
  body: ICONS.longsleeve('#64748b'),
  feet: ICONS.shoe('#64748b'),
  swim: ICONS.goggles('#64748b'),
  acc: ICONS.watch('#64748b'),
};

const wrap = (inner, { size = 32, cls = '', label = '' } = {}) => `<svg class="gear-svg ${cls}" viewBox="0 0 48 48" width="${size}" height="${size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;

/** Ikon for et stykke udstyr (farvet efter sit design; kanten efter sjældenhed). */
export function gearIcon(gear, opts = {}) {
  const art = GEAR_ART[gear?.id] ?? { type: 'shoe', color: RARITY_HEX[gear?.rarity] ?? '#94a3b8' };
  const draw = ICONS[art.type] ?? ICONS.shoe;
  return wrap(draw(art.color), { ...opts, label: opts.label ?? '' });
}

export function slotIcon(slotId, opts = {}) {
  return wrap(SLOT_ICONS[slotId] ?? '', { ...opts, cls: `${opts.cls ?? ''} slot-empty` });
}

/** Cykel-ikon til cykelpladsen. */
export function bikeIcon(opts = {}) {
  return wrap(`<circle cx="12" cy="32" r="9" fill="none" stroke="#111827" stroke-width="3"/><circle cx="36" cy="32" r="9" fill="none" stroke="#111827" stroke-width="3"/><path d="M12 32l8-14h12l4 14M20 18l6 14h-14M30 12h6" stroke="#3b82f6" stroke-width="3" fill="none" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 14h7" stroke="#111827" stroke-width="3" stroke-linecap="round"/>`, opts);
}

export { ICONS };

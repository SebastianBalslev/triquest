// Små håndtegnede ikoner til karaktersiden (egenskaber, materialer, guld, klasser og sektioner). Ingen emoji.
const svg = (inner, size = 20, label = '') => `<svg class="ui-icon" viewBox="0 0 24 24" width="${size}" height="${size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;

const ICONS = {
  // Egenskaber
  endurance: '<path d="M12 3v7M12 10c-2 0-3-2-5-2-3 0-4 4-4 8 0 3 1 5 3 5 3 0 4-3 4-6M12 10c2 0 3-2 5-2 3 0 4 4 4 8 0 3-1 5-3 5-3 0-4-3-4-6" stroke="#f472b6" stroke-width="2" fill="none" stroke-linecap="round"/>',
  speed: '<path d="M13 2L4 14h7l-2 8 9-12h-7z" fill="#facc15"/>',
  power: '<circle cx="12" cy="12" r="5" fill="none" stroke="#fb923c" stroke-width="2.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" stroke="#fb923c" stroke-width="2.2" stroke-linecap="round"/>',
  water: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3-1 4 0" stroke="#38bdf8" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  heart: '<path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 8-10 13z" fill="#ef4444"/><path d="M5 11h3l2-3 2 6 2-3h4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/>',
  cold: '<path d="M12 2v20M3 7l18 10M21 7L3 17" stroke="#7dd3fc" stroke-width="2" stroke-linecap="round"/><path d="M9 3l3 3 3-3M9 21l3-3 3 3" stroke="#7dd3fc" stroke-width="1.6" fill="none"/>',
  // Materialer
  bolte: '<path d="M8 3h8l2 4-2 4H8L6 7z" fill="#94a3b8"/><rect x="10" y="11" width="4" height="10" fill="#cbd5e1"/><path d="M10 13h4M10 16h4M10 19h4" stroke="#64748b" stroke-width="1.2"/>',
  kulfiber: '<rect x="3" y="3" width="18" height="18" rx="3" fill="#1f2937"/><path d="M3 9l6-6M3 15L15 3M3 21L21 3M9 21l12-12M15 21l6-6" stroke="#475569" stroke-width="1.6"/>',
  aero: '<path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" stroke="#22d3ee" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  neopren: '<path d="M6 3h12l2 6-2 12H6L4 9z" fill="#111827"/><path d="M4 9h16" stroke="#38bdf8" stroke-width="2"/><path d="M9 3c1 3 5 3 6 0" fill="#374151"/>',
  gummi: '<circle cx="12" cy="12" r="9" fill="#78350f"/><circle cx="12" cy="12" r="4" fill="#0f1530"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M6 6l2 2M16 16l2 2M6 18l2-2M16 8l2-2" stroke="#a16207" stroke-width="1.6"/>',
  kildevand: '<path d="M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13z" fill="#38bdf8"/><path d="M9 15a3 3 0 0 0 3 3" stroke="#fff" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  // Diverse
  coin: '<circle cx="12" cy="12" r="10" fill="#f59e0b"/><circle cx="12" cy="12" r="7" fill="#fbbf24" stroke="#b45309" stroke-width="1"/><path d="M12 7v10M9.5 9.5h4a1.5 1.5 0 0 1 0 3h-3a1.5 1.5 0 0 0 0 3h4" stroke="#b45309" stroke-width="1.6" fill="none" stroke-linecap="round"/>',
  star: '<path d="M12 2l3 7 7 .6-5.4 4.6L18 21l-6-3.7L6 21l1.4-6.8L2 9.6 9 9z" fill="#facc15"/>',
  shark: '<path d="M3 18c4-1 7-8 8-14 4 3 6 8 6 14z" fill="#38bdf8"/><path d="M2 20c3-2 5 2 8 0s5 2 8 0 3-1 4 0" stroke="#7dd3fc" stroke-width="1.6" fill="none"/>',
  rider: '<circle cx="12" cy="12" r="9" fill="none" stroke="#a78bfa" stroke-width="2.4"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M5.6 18.4L18.4 5.6" stroke="#a78bfa" stroke-width="1.2"/><circle cx="12" cy="12" r="2.4" fill="#a78bfa"/>',
  gazelle: '<path d="M9 22v-9L4 4M9 13L5 9M15 22v-9l5-9M15 13l4-4" stroke="#fbbf24" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  allrounder: '<path d="M12 3v17M5 7h14M5 7l-3 6h6zM19 7l-3 6h6zM8 20h8" stroke="#34d399" stroke-width="2" fill="none" stroke-linejoin="round"/>',
  season: '<path d="M3 20h18L14 8l-3 5-2-2z" fill="#94a3b8"/><path d="M14 8l2 3h-4z" fill="#f8fafc"/>',
  chest: '<rect x="3" y="9" width="18" height="12" rx="2" fill="#a16207"/><path d="M3 11a9 6 0 0 1 18 0" fill="#ca8a04"/><rect x="10" y="12" width="4" height="5" rx="1" fill="#facc15"/>',
  wardrobe: '<path d="M12 4a2 2 0 0 0-2 2c0 1 2 2 2 3L3 15c-1 1 0 3 1 3h16c1 0 2-2 1-3l-9-6" stroke="#e5e7eb" stroke-width="1.8" fill="none" stroke-linejoin="round"/>',
  dna: '<path d="M7 2c0 7 10 9 10 20M17 2c0 7-10 9-10 20M8 6h8M7.5 12h9M8 18h8" stroke="#a78bfa" stroke-width="1.8" fill="none" stroke-linecap="round"/>',
  sparkle: '<path d="M12 2l2 7 7 3-7 3-2 7-2-7-7-3 7-3z" fill="#facc15"/>',
  bag: '<path d="M5 8h14l-1 13H6z" fill="#a16207"/><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke="#fbbf24" stroke-width="2" fill="none"/>',
  trial: '<path d="M4 20L18 6M14 6h4v4M20 20L6 6M10 6H6v4" stroke="#f87171" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  prestige: '<path d="M12 3l2 6h6l-5 4 2 7-5-4-5 4 2-7-5-4h6z" fill="#a78bfa"/>',
};

export const uiIcon = (id, size = 20, label = '') => (ICONS[id] ? svg(ICONS[id], size, label) : '');
export const coin = (size = 16) => uiIcon('coin', size);

// Små håndtegnede ikoner til karaktersiden (egenskaber, materialer, guld, klasser og sektioner). Ingen emoji.
const svg = (inner, size = 20, label = '') => `<svg class="ui-icon" viewBox="0 0 24 24" width="${size}" height="${size}" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}>${inner}</svg>`;

const ICONS = {
  // Egenskaber
  endurance: '<path d="M12 3v7M12 10c-2 0-3-2-5-2-3 0-4 4-4 8 0 3 1 5 3 5 3 0 4-3 4-6M12 10c2 0 3-2 5-2 3 0 4 4 4 8 0 3-1 5-3 5-3 0-4-3-4-6" stroke="#f472b6" stroke-width="2" fill="none" stroke-linecap="round"/>',
  speed: '<path d="M13 2L4 14h7l-2 8 9-12h-7z" fill="#facc15"/>',
  power: '<circle cx="12" cy="12" r="5" fill="none" stroke="#fb923c" stroke-width="2.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M5 19l3-3M16 8l3-3" stroke="#fb923c" stroke-width="2.2" stroke-linecap="round"/>',
  water: '<path d="M2 9c3-3 5 3 8 0s5 3 8 0 3-1 4 0M2 15c3-3 5 3 8 0s5 3 8 0 3-1 4 0" stroke="#38bdf8" stroke-width="2.2" fill="none" stroke-linecap="round"/>',
  heart: '<path d="M12 21C5 16 2 12 2 8a5 5 0 0 1 10-1 5 5 0 0 1 10 1c0 4-3 8-10 13z" fill="#ef4444"/><path d="M5 11h3l2-3 2 6 2-3h4" stroke="#fff" stroke-width="1.6" fill="none" stroke-linejoin="round"/>',
  discipline: '<rect x="3" y="5" width="18" height="16" rx="2" fill="#1e293b" stroke="#a78bfa" stroke-width="2"/><path d="M3 10h18M8 3v4M16 3v4" stroke="#a78bfa" stroke-width="2" stroke-linecap="round"/><path d="M7 15l2 2 4-4M14 16h3" stroke="#4ade80" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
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
  // Menu
  'm-karakter': '<circle cx="12" cy="7" r="4" fill="#f1c9a5"/><path d="M8 4a4 4 0 0 1 8 0z" fill="#4a3426"/><path d="M5 22c0-6 3-10 7-10s7 4 7 10z" fill="#3b82f6"/><circle cx="12" cy="16" r="2" fill="#fff"/>',
  'm-vaerksted': '<path d="M15 3a5 5 0 0 0-4 7l-8 8 3 3 8-8a5 5 0 0 0 7-4l-3 2-3-1-1-3z" fill="#94a3b8"/><circle cx="5.5" cy="18.5" r="1.2" fill="#0f1530"/>',
  'm-faerdigheder': '<circle cx="12" cy="4.5" r="2.5" fill="#facc15"/><circle cx="5" cy="12" r="2.5" fill="#a78bfa"/><circle cx="19" cy="12" r="2.5" fill="#a78bfa"/><circle cx="8" cy="20" r="2.5" fill="#38bdf8"/><circle cx="16" cy="20" r="2.5" fill="#38bdf8"/><path d="M12 7L5 10M12 7l7 3M5 14l3 4M19 14l-3 4" stroke="#64748b" stroke-width="1.6"/>',
  'm-butik': '<path d="M3 9l2-5h14l2 5z" fill="#f43f5e"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" fill="#fda4af"/><rect x="4" y="12" width="16" height="9" fill="#e2e8f0"/><rect x="10" y="15" width="4" height="6" fill="#64748b"/>',
  'm-kister': '<rect x="3" y="10" width="18" height="11" rx="2" fill="#a16207"/><path d="M3 12a9 7 0 0 1 18 0z" fill="#ca8a04"/><path d="M3 12h18" stroke="#78350f" stroke-width="1.5"/><rect x="10" y="11" width="4" height="5" rx="1" fill="#facc15"/>',
  'm-badges': '<path d="M8 2h8l-2 7h-4z" fill="#3b82f6"/><path d="M10 2h4l-1 7h-2z" fill="#ef4444"/><circle cx="12" cy="15" r="7" fill="#f59e0b"/><circle cx="12" cy="15" r="4.5" fill="#fbbf24"/><path d="M12 12.5l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" fill="#b45309"/>',
  'm-trofaeer': '<path d="M7 3h10v5a5 5 0 0 1-10 0z" fill="#facc15"/><path d="M7 5H4a3 3 0 0 0 3 4M17 5h3a3 3 0 0 1-3 4" stroke="#facc15" stroke-width="1.8" fill="none"/><rect x="11" y="13" width="2" height="4" fill="#ca8a04"/><rect x="7" y="17" width="10" height="4" rx="1" fill="#a16207"/>',
  'm-bosser': '<path d="M4 20c0-7 3-12 8-12s8 5 8 12z" fill="#16a34a"/><path d="M7 9L5 3l5 4M17 9l2-6-5 4" fill="#16a34a"/><circle cx="9.5" cy="13" r="1.6" fill="#fef08a"/><circle cx="14.5" cy="13" r="1.6" fill="#fef08a"/><path d="M9 17l1.5 1.5L12 17l1.5 1.5L15 17" stroke="#fff" stroke-width="1.3" fill="none"/>',
  'm-proevelser': '<path d="M4 20L17 7M13 5l4 0 0 4M20 20L7 7M11 5H7v4" stroke="#f87171" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M3 21l3-3M21 21l-3-3" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>',
  'm-udforsker': '<circle cx="12" cy="12" r="9.5" fill="#0f766e"/><circle cx="12" cy="12" r="7.5" fill="#ccfbf1"/><path d="M12 5l2.5 7H9.5z" fill="#ef4444"/><path d="M12 19l-2.5-7h5z" fill="#334155"/><circle cx="12" cy="12" r="1.3" fill="#0f172a"/>',
  'm-byen': '<path d="M2 20h20" stroke="#64748b" stroke-width="1.6"/><rect x="3" y="11" width="6" height="9" fill="#93c5fd"/><path d="M3 11l3-3 3 3z" fill="#ef4444"/><rect x="10" y="5" width="6" height="15" fill="#e2e8f0"/><rect x="11.5" y="7" width="1.4" height="1.8" fill="#facc15"/><rect x="13.5" y="7" width="1.4" height="1.8" fill="#facc15"/><rect x="11.5" y="11" width="1.4" height="1.8" fill="#facc15"/><rect x="13.5" y="11" width="1.4" height="1.8" fill="#facc15"/><circle cx="19.5" cy="14" r="3" fill="#22c55e"/><rect x="19" y="16" width="1" height="4" fill="#7c4a24"/>',
  prestige: '<path d="M12 3l2 6h6l-5 4 2 7-5-4-5 4 2-7-5-4h6z" fill="#a78bfa"/>',
};

export const uiIcon = (id, size = 20, label = '') => (ICONS[id] ? svg(ICONS[id], size, label) : '');
export const coin = (size = 16) => uiIcon('coin', size);

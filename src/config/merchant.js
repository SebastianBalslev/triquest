// Den rejsende købmand: én sjælden vare pr. uge, valgt deterministisk ud fra ugen. Kan købes én gang pr. uge.
// kind: gear (udstyr med merchant: true – kun hos købmanden) | cosmetic (merchant: true) | materials (en kasse materialer)
export const MERCHANT = { name: 'Den rejsende købmand', icon: '🧳' };

export const MERCHANT_POOL = [
  { id: 'm-guldsko', kind: 'gear', gearId: 'guldsko', price: 1400 },
  { id: 'm-eliksir', kind: 'gear', gearId: 'eliksir', price: 350 },
  { id: 'm-ramme', kind: 'cosmetic', cosmeticId: 'ramme-koebmand', price: 900 },
  { id: 'm-titel', kind: 'cosmetic', cosmeticId: 'titel-eventyreren', price: 700 },
  { id: 'm-kulfiber', kind: 'materials', name: 'Kasse kulfiber', icon: '⬛', mats: { kulfiber: 40 }, price: 500 },
  { id: 'm-aero', kind: 'materials', name: 'Pose aero-fragmenter', icon: '🌀', mats: { aero: 60 }, price: 450 },
  { id: 'm-vaerksted', kind: 'materials', name: 'Værkstedskasse', icon: '🧰', mats: { bolte: 80, gummi: 60 }, price: 550 },
  { id: 'm-ur', kind: 'gear', gearId: 'stjerneur', price: 2200 },
];

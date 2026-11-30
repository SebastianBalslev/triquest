// Materialer: findes ved rigtig træning efter spillets startdato og bruges (sammen med guld) til opgraderinger.
// Alt er data – justér drop-reglerne her.
//
// drop.per:  'bikeKm' | 'runKm' | 'openWaterKm' | 'zone45Min' | 'restDay' | 'boss' | 'chest'
// drop.rate: antal pr. enhed (km, minut, hviledag, boss). For 'chest' angives et antal pr. kistetype.
export const MATERIALS = [
  { id: 'bolte', name: 'Bolte', icon: '🔩', text: 'Fra cykel-km: 1 pr. 5 km.', drop: { per: 'bikeKm', rate: 0.2 } },
  { id: 'kulfiber', name: 'Kulfiber', icon: '⬛', text: 'Fra besejrede bosser (3) og kister (1–4).', drop: { per: 'boss', rate: 3 }, chestDrop: { common: 1, rare: 2, epic: 4 } },
  { id: 'aero', name: 'Aero-fragmenter', icon: '🌀', text: 'Fra minutter i zone 4–5: 1 pr. 2 min.', drop: { per: 'zone45Min', rate: 0.5 } },
  { id: 'neopren', name: 'Neopren', icon: '🤿', text: 'Fra svøm i åbent vand: 5 pr. km.', drop: { per: 'openWaterKm', rate: 5 } },
  { id: 'gummi', name: 'Gummi', icon: '🟤', text: 'Fra løbe-km: 1 pr. 2 km.', drop: { per: 'runKm', rate: 0.5 } },
  { id: 'kildevand', name: 'Kildevand', icon: '💧', text: 'Fra hviledage: 3 pr. hviledag.', drop: { per: 'restDay', rate: 3 } },
];

export const materialById = (id) => MATERIALS.find((m) => m.id === id);

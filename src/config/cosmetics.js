// Kosmetik: påvirker aldrig point. Kan købes i butikken eller findes i kister.
// kind: color (dragtfarve) | hat | frame (kortramme) | title (titel under navnet) | theme (appens farvetema)
// unlock: { badge } – kan først købes/findes, når badget er låst op
// starter: kun fra startpakken
// merchant: kun hos den rejsende købmand
export const COSMETIC_KINDS = [
  { id: 'color', name: 'Dragtfarve', icon: '🎨' },
  { id: 'hat', name: 'Hat', icon: '🎩' },
  { id: 'frame', name: 'Kortramme', icon: '🖼️' },
  { id: 'title', name: 'Titel', icon: '🏷️' },
  { id: 'theme', name: 'Farvetema', icon: '🌈' },
];

export const COSMETIC_PRICES = { common: 120, rare: 300, epic: 700, legendary: 1500 };

export const COSMETICS = [
  // Dragtfarver
  { id: 'farve-havblaa', kind: 'color', name: 'Havblå dragt', value: '#1e6fd9', rarity: 'common' },
  { id: 'farve-skov', kind: 'color', name: 'Skovgrøn dragt', value: '#1f8a4c', rarity: 'common' },
  { id: 'farve-lava', kind: 'color', name: 'Lavarød dragt', value: '#d63a2f', rarity: 'rare' },
  { id: 'farve-nat', kind: 'color', name: 'Midnatssort dragt', value: '#1b1b24', rarity: 'rare' },
  { id: 'farve-guld', kind: 'color', name: 'Gulddragt', value: '#d4a017', rarity: 'epic' },
  { id: 'farve-regnbue', kind: 'color', name: 'Nordlysdragt', value: 'url(#nordlys)', rarity: 'legendary' },
  // Hatte
  { id: 'hat-kasket', kind: 'hat', name: 'Baseballkasket', value: '🧢', rarity: 'common' },
  { id: 'hat-nisse', kind: 'hat', name: 'Nissehue', value: '🎅', rarity: 'common' },
  { id: 'hat-viking', kind: 'hat', name: 'Vikinghjelm', value: '🪖', rarity: 'rare' },
  { id: 'hat-hoej', kind: 'hat', name: 'Høj hat', value: '🎩', rarity: 'epic' },
  { id: 'hat-krone', kind: 'hat', name: 'Krone', value: '👑', rarity: 'legendary' },
  // Kortrammer
  { id: 'ramme-skov', kind: 'frame', name: 'Skovramme', value: 'skov', rarity: 'common' },
  { id: 'ramme-is', kind: 'frame', name: 'Isramme', value: 'is', rarity: 'rare' },
  { id: 'ramme-ild', kind: 'frame', name: 'Ildramme', value: 'ild', rarity: 'epic' },
  { id: 'ramme-stjerne', kind: 'frame', name: 'Stjernestøv', value: 'stjerne', rarity: 'legendary' },
  // Titler
  { id: 'titel-morgenfuglen', kind: 'title', name: 'Morgenfuglen', value: 'Morgenfuglen', rarity: 'common' },
  { id: 'titel-kilometer', kind: 'title', name: 'Kilometerslugeren', value: 'Kilometerslugeren', rarity: 'common' },
  { id: 'titel-boelgebryderen', kind: 'title', name: 'Bølgebryderen', value: 'Bølgebryderen', rarity: 'rare', unlock: { badge: 'boelgebryder' } },
  { id: 'titel-bjerggeden', kind: 'title', name: 'Bjerggeden', value: 'Bjerggeden', rarity: 'rare', unlock: { badge: 'bjerggeden' } },
  { id: 'titel-dragedraeber', kind: 'title', name: 'Dragedræberen', value: 'Dragedræberen', rarity: 'epic', unlock: { badge: 'dragedraeber' } },
  // Kun fra startpakken (starter: kan ikke købes eller findes i kister)
  { id: 'titel-veteran', kind: 'title', name: 'Veteran', value: 'Veteran', rarity: 'epic', starter: true },
  { id: 'titel-jernvilje', kind: 'title', name: 'Jernviljen', value: 'Jernviljen', rarity: 'legendary', unlock: { badge: 'jernvilje' } },
  // Kun hos den rejsende købmand (merchant: kan ikke købes i butikken eller findes i kister)
  { id: 'ramme-koebmand', kind: 'frame', name: 'Købmandens messing', value: 'messing', rarity: 'epic', merchant: true },
  { id: 'titel-eventyreren', kind: 'title', name: 'Eventyreren', value: 'Eventyreren', rarity: 'epic', merchant: true },
  // Farvetemaer (ændrer appens accentfarve og baggrund)
  { id: 'tema-skov', kind: 'theme', name: 'Skovtema', value: 'skov', rarity: 'common' },
  { id: 'tema-is', kind: 'theme', name: 'Istema', value: 'is', rarity: 'rare' },
  { id: 'tema-solnedgang', kind: 'theme', name: 'Solnedgang', value: 'solnedgang', rarity: 'epic' },
  { id: 'tema-kongelig', kind: 'theme', name: 'Kongelig', value: 'kongelig', rarity: 'legendary' },
];

export const cosmeticById = (id) => COSMETICS.find((c) => c.id === id);
export const cosmeticPrice = (c) => c.price ?? COSMETIC_PRICES[c.rarity];

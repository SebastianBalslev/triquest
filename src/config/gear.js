// Udstyr. Alt er data: tilføj et objekt for at lave nyt udstyr.
//
// slot:     head | body | feet | swim | acc   (cyklen har sit eget værksted: src/config/bikes.js)
// rarity:   common | rare | epic | legendary (prisen og bonussen stiger)
// bonus:    { pct, when } – pct lægges til kortets bonusser, når betingelserne i `when` er opfyldt:
//             sports, subSports, zones (puls-zoner), cold (vand under 10 °C eller vintermåned), minMinutes,
//             early (start før kl. 7), late (start kl. 20 eller senere), hasHr, brick
// consumable: { energy } – engangsudstyr, der bruges med det samme og giver energi
// unlock:   { level, classId, badge } – krav for at kunne købe
// wearKm:   slides efter så mange km (løbesko). Slidt udstyr giver halv bonus, indtil det serviceres i værkstedet.
export const SLOTS = [
  { id: 'head', name: 'Hoved', icon: '⛑️' },
  { id: 'body', name: 'Krop', icon: '👕' },
  { id: 'feet', name: 'Fødder', icon: '👟' },
  { id: 'swim', name: 'Svøm', icon: '🥽' },
  { id: 'acc', name: 'Tilbehør', icon: '⌚' },
];

export const GEAR_RARITY = {
  common: { name: 'Almindelig', price: 150 },
  rare: { name: 'Sjælden', price: 400 },
  epic: { name: 'Episk', price: 900 },
  legendary: { name: 'Legendarisk', price: 2000 },
};

/** Loft over den samlede udstyrsbonus pr. aktivitet (og dermed pr. sportsgren). */
export const GEAR_CAP = 0.3;

export const GEAR = [
  // Hoved
  { id: 'kasket', slot: 'head', name: 'Løbekasket', icon: '🧢', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['run'] } }, text: '+3 % på løb' },
  { id: 'pandelampe', slot: 'head', name: 'Pandelampe', icon: '🔦', rarity: 'common', bonus: { pct: 0.06, when: { early: true, late: true } }, text: '+6 % på ture før kl. 7 eller efter kl. 20' },
  { id: 'vinterhue', slot: 'head', name: 'Vinterhue', icon: '🧶', rarity: 'rare', bonus: { pct: 0.08, when: { cold: true } }, text: '+8 % i kulde (vand under 10 °C eller nov.–feb.)' },
  { id: 'aerohjelm', slot: 'head', name: 'Aerohjelm', icon: '🪖', rarity: 'rare', bonus: { pct: 0.06, when: { sports: ['bike'] } }, text: '+6 % på cykel' },
  { id: 'laurbaer', slot: 'head', name: 'Gyldne laurbær', icon: '🌿', rarity: 'legendary', bonus: { pct: 0.08, when: {} }, unlock: { badge: 'jernvilje' }, text: '+8 % på alt' },
  // Krop
  { id: 'vindvest', slot: 'body', name: 'Vindvest', icon: '🦺', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['bike'] } }, text: '+3 % på cykel' },
  { id: 'kompression', slot: 'body', name: 'Kompressionstrøje', icon: '👕', rarity: 'common', bonus: { pct: 0.04, when: { sports: ['run'] } }, text: '+4 % på løb' },
  { id: 'trisuit', slot: 'body', name: 'Trisuit', icon: '🩱', rarity: 'epic', bonus: { pct: 0.06, when: { sports: ['swim', 'bike', 'run'] } }, unlock: { level: 6 }, text: '+6 % på svøm, cykel og løb' },
  // Fødder
  { id: 'loebesko', slot: 'feet', wearKm: 700, name: 'Løbesko', icon: '👟', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['run'] } }, text: '+3 % på løb' },
  { id: 'trailsko', slot: 'feet', wearKm: 700, name: 'Trailsko', icon: '🥾', rarity: 'rare', bonus: { pct: 0.12, when: { subSports: ['trail'] } }, text: '+12 % på trailløb' },
  { id: 'cykelsko', slot: 'feet', name: 'Klikpedalsko', icon: '👞', rarity: 'rare', bonus: { pct: 0.06, when: { sports: ['bike'] } }, text: '+6 % på cykel' },
  { id: 'karbonsko', slot: 'feet', wearKm: 700, name: 'Karbonsko', icon: '⚡', rarity: 'epic', bonus: { pct: 0.1, when: { sports: ['run'] } }, unlock: { level: 8 }, text: '+10 % på løb' },
  // Svøm
  { id: 'briller', slot: 'swim', name: 'Svømmebriller', icon: '🥽', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['swim'] } }, text: '+3 % på svøm' },
  { id: 'pullbuoy', slot: 'swim', name: 'Pull buoy', icon: '🛟', rarity: 'common', bonus: { pct: 0.05, when: { subSports: ['pool'] } }, text: '+5 % på bassinsvømning' },
  { id: 'vaaddragt', slot: 'swim', name: 'Våddragt', icon: '🤿', rarity: 'rare', bonus: { pct: 0.1, when: { subSports: ['openwater'] } }, text: '+10 % på svøm i åbent vand' },
  { id: 'svoemmefoedder', slot: 'swim', name: 'Svømmefødder', icon: '🐸', rarity: 'rare', bonus: { pct: 0.07, when: { sports: ['swim'] } }, unlock: { classId: 'shark' }, text: '+7 % på svøm' },
  { id: 'neoprenhaette', slot: 'swim', name: 'Neoprenhætte', icon: '🧊', rarity: 'epic', bonus: { pct: 0.14, when: { sports: ['swim'], cold: true } }, unlock: { badge: 'frostrune' }, text: '+14 % på svøm i koldt vand' },
  // Tilbehør
  { id: 'pulsbaelte', slot: 'acc', name: 'Pulsbælte', icon: '❤️', rarity: 'common', bonus: { pct: 0.03, when: { hasHr: true } }, text: '+3 % på ture med puls' },
  { id: 'pulsur', slot: 'acc', name: 'Pulsur', icon: '⌚', rarity: 'rare', bonus: { pct: 0.08, when: { zones: [2] } }, text: '+8 % på ture i zone 2' },
  { id: 'ernaering', slot: 'acc', name: 'Ernæringsplan', icon: '📋', rarity: 'epic', bonus: { pct: 0.08, when: { minMinutes: 90 } }, unlock: { level: 7 }, text: '+8 % på ture over 90 min' },
  { id: 'gps-ur', slot: 'acc', name: 'Multisport-ur', icon: '🧭', rarity: 'legendary', bonus: { pct: 0.07, when: {} }, unlock: { level: 12 }, text: '+7 % på alt' },
  // Engangsudstyr (bruges med det samme, fylder ingen plads)
  { id: 'energigel', slot: 'acc', name: 'Energigel', icon: '🧃', rarity: 'common', price: 60, consumable: { energy: 15 }, text: 'Engangs: +15 energi' },
  { id: 'restitution', slot: 'acc', name: 'Restitutionsdrik', icon: '🥤', rarity: 'rare', price: 150, consumable: { energy: 35 }, text: 'Engangs: +35 energi' },
];

export const gearById = (id) => GEAR.find((g) => g.id === id);
export const gearPrice = (g) => g.price ?? GEAR_RARITY[g.rarity].price;

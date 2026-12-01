// Udstyr. Alt er data: tilføj et objekt for at lave nyt udstyr.
//
// slot:     head | body | feet | swim | acc   (cyklen har sit eget værksted: src/config/bikes.js)
// rarity:   common | rare | epic | legendary (prisen og bonussen stiger)
// bonus:    { pct, when } – pct lægges til kortets bonusser, når betingelserne i `when` er opfyldt:
//             sports, subSports, zones (puls-zoner), winter (vintermåned nov.–feb.), minMinutes,
//             early (start før kl. 7), late (start kl. 20 eller senere), hasHr, brick
// consumable: { energy } – engangsudstyr, der bruges med det samme og giver lidt energi (energibaren skal primært
//             afspejle træning og hvile, så værdierne er små)
// unlock:   { level, classId, badge } – krav for at kunne købe
// set:      udstyrssæt (se SETS): 3 dele af samme sæt giver en ekstra effekt og en aura
// merchant: kun hos den rejsende købmand (ikke i butikken eller kister)
// unlock.mastery: { [sport]: niveau } – kræver mesterskab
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
  { id: 'vinterhue', slot: 'head', name: 'Vinterhue', icon: '🧶', rarity: 'rare', bonus: { pct: 0.08, when: { winter: true } }, text: '+8 % i vintermånederne (nov.–feb.)' },
  { id: 'aerohjelm', set: 'tid', slot: 'head', name: 'Aerohjelm', icon: '🪖', rarity: 'rare', bonus: { pct: 0.06, when: { sports: ['bike'] } }, text: '+6 % på cykel' },
  { id: 'laurbaer', slot: 'head', name: 'Gyldne laurbær', icon: '🌿', rarity: 'legendary', bonus: { pct: 0.08, when: {} }, unlock: { badge: 'jernvilje' }, text: '+8 % på alt' },
  // Krop
  { id: 'vindvest', slot: 'body', name: 'Vindvest', icon: '🦺', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['bike'] } }, text: '+3 % på cykel' },
  { id: 'kompression', slot: 'body', name: 'Kompressionstrøje', icon: '👕', rarity: 'common', bonus: { pct: 0.04, when: { sports: ['run'] } }, text: '+4 % på løb' },
  { id: 'trisuit', slot: 'body', name: 'Trisuit', icon: '🩱', rarity: 'epic', bonus: { pct: 0.06, when: { sports: ['swim', 'bike', 'run'] } }, unlock: { level: 6 }, text: '+6 % på svøm, cykel og løb' },
  // Fødder
  { id: 'loebesko', slot: 'feet', wearKm: 700, name: 'Løbesko', icon: '👟', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['run'] } }, text: '+3 % på løb' },
  { id: 'trailsko', set: 'bjerg', slot: 'feet', wearKm: 700, name: 'Trailsko', icon: '🥾', rarity: 'rare', bonus: { pct: 0.12, when: { subSports: ['trail'] } }, text: '+12 % på trailløb' },
  { id: 'cykelsko', slot: 'feet', name: 'Klikpedalsko', icon: '👞', rarity: 'rare', bonus: { pct: 0.06, when: { sports: ['bike'] } }, text: '+6 % på cykel' },
  { id: 'karbonsko', slot: 'feet', wearKm: 700, name: 'Karbonsko', icon: '⚡', rarity: 'epic', bonus: { pct: 0.1, when: { sports: ['run'] } }, unlock: { level: 8 }, text: '+10 % på løb' },
  // Svøm
  { id: 'briller', slot: 'swim', name: 'Svømmebriller', icon: '🥽', rarity: 'common', bonus: { pct: 0.03, when: { sports: ['swim'] } }, text: '+3 % på svøm' },
  { id: 'pullbuoy', slot: 'swim', name: 'Pull buoy', icon: '🛟', rarity: 'common', bonus: { pct: 0.05, when: { subSports: ['pool'] } }, text: '+5 % på bassinsvømning' },
  { id: 'vaaddragt', set: 'havet', slot: 'swim', name: 'Våddragt', icon: '🤿', rarity: 'rare', bonus: { pct: 0.1, when: { subSports: ['openwater'] } }, text: '+10 % på svøm i åbent vand' },
  { id: 'svoemmefoedder', slot: 'swim', name: 'Svømmefødder', icon: '🐸', rarity: 'rare', bonus: { pct: 0.07, when: { sports: ['swim'] } }, unlock: { classId: 'shark' }, text: '+7 % på svøm' },
  { id: 'konkurrencebriller', slot: 'swim', name: 'Konkurrencebriller', icon: '🥽', rarity: 'epic', bonus: { pct: 0.14, when: { sports: ['swim'], subSports: ['openwater'] } }, unlock: { badge: 'boelgebryder' }, text: '+14 % på svøm i åbent vand' },
  // Tilbehør
  { id: 'pulsbaelte', slot: 'acc', name: 'Pulsbælte', icon: '❤️', rarity: 'common', bonus: { pct: 0.03, when: { hasHr: true } }, text: '+3 % på ture med puls' },
  { id: 'pulsur', slot: 'acc', name: 'Pulsur', icon: '⌚', rarity: 'rare', bonus: { pct: 0.08, when: { zones: [2] } }, text: '+8 % på ture i zone 2' },
  { id: 'ernaering', slot: 'acc', name: 'Ernæringsplan', icon: '📋', rarity: 'epic', bonus: { pct: 0.08, when: { minMinutes: 90 } }, unlock: { level: 7 }, text: '+8 % på ture over 90 min' },
  { id: 'gps-ur', slot: 'acc', name: 'Multisport-ur', icon: '🧭', rarity: 'legendary', bonus: { pct: 0.07, when: {} }, unlock: { level: 12 }, text: '+7 % på alt' },
  // Udstyrssæt (de øvrige dele: Aerohjelm, Trailsko og Våddragt)
  { id: 'havhaette', set: 'havet', slot: 'head', name: 'Havets badehætte', icon: '🧢', rarity: 'rare', bonus: { pct: 0.03, when: { sports: ['swim'] } }, text: '+3 % på svøm' },
  { id: 'havdragt', set: 'havet', slot: 'body', name: 'Havets trisuit', icon: '🩱', rarity: 'rare', bonus: { pct: 0.04, when: { sports: ['swim'] } }, unlock: { mastery: { swim: 3 } }, text: '+4 % på svøm' },
  { id: 'bjerghjelm', set: 'bjerg', slot: 'head', name: 'Bjerghjelm', icon: '⛑️', rarity: 'rare', bonus: { pct: 0.05, when: { minAscentPerKm: 10 } }, unlock: { area: 'alperne' }, text: '+5 % på ture med mindst 10 højdemeter pr. km' },
  { id: 'bjergtroeje', set: 'bjerg', slot: 'body', name: 'Bjergtrøje', icon: '🧥', rarity: 'rare', bonus: { pct: 0.04, when: { subSports: ['trail', 'gravel', 'mtb'] } }, unlock: { mastery: { run: 3 }, area: 'skovene' }, text: '+4 % på trail, grus og MTB' },
  { id: 'aerodragt', set: 'tid', slot: 'body', name: 'Aerodragt', icon: '🦸', rarity: 'epic', bonus: { pct: 0.06, when: { sports: ['bike'] } }, unlock: { mastery: { bike: 3 }, area: 'vulkanoeen' }, text: '+6 % på cykel' },
  { id: 'aerobriller', set: 'tid', slot: 'acc', name: 'Aerobriller', icon: '🕶️', rarity: 'rare', bonus: { pct: 0.03, when: { sports: ['bike'] } }, text: '+3 % på cykel' },
  // Områdevarer (sælges, når området er låst op)
  { id: 'skovstav', slot: 'acc', name: 'Skovløberens vandflaske', icon: '🍶', rarity: 'rare', bonus: { pct: 0.06, when: { sports: ['run'], minMinutes: 60 } }, unlock: { area: 'skovene' }, text: '+6 % på løb over 60 min' },
  { id: 'sportsbriller', slot: 'head', name: 'Sportsbriller', icon: '🕶️', rarity: 'epic', bonus: { pct: 0.08, when: { minMinutes: 90 } }, unlock: { area: 'alperne' }, text: '+8 % på ture over 90 min' },
  { id: 'lavasokker', slot: 'feet', name: 'Lavasokker', icon: '🧦', rarity: 'epic', bonus: { pct: 0.07, when: { brick: true } }, unlock: { area: 'vulkanoeen' }, text: '+7 % på brick-ture' },
  { id: 'lei-krans', slot: 'head', name: 'Blomsterkrans fra Kona', icon: '🌺', rarity: 'legendary', bonus: { pct: 0.08, when: { sports: ['swim', 'bike', 'run'] } }, unlock: { area: 'kona' }, text: '+8 % på svøm, cykel og løb' },
  // Kun hos den rejsende købmand
  { id: 'guldsko', slot: 'feet', wearKm: 900, name: 'Gyldne løbesko', icon: '🥇', rarity: 'legendary', merchant: true, bonus: { pct: 0.12, when: { sports: ['run'] } }, text: '+12 % på løb (slides efter 900 km)' },
  { id: 'stjerneur', slot: 'acc', name: 'Stjerneuret', icon: '🌠', rarity: 'legendary', merchant: true, bonus: { pct: 0.09, when: {} }, text: '+9 % på alt' },
  { id: 'eliksir', slot: 'acc', name: 'Købmandens eliksir', icon: '⚗️', rarity: 'epic', merchant: true, consumable: { energy: 30 }, text: 'Engangs: +30 energi' },
  // Engangsudstyr (bruges med det samme, fylder ingen plads)
  { id: 'energigel', slot: 'acc', name: 'Energigel', icon: '🧃', rarity: 'common', price: 60, consumable: { energy: 8 }, text: 'Engangs: +8 energi' },
  { id: 'restitution', slot: 'acc', name: 'Restitutionsdrik', icon: '🥤', rarity: 'rare', price: 150, consumable: { energy: 18 }, text: 'Engangs: +18 energi' },
];

export const gearById = (id) => GEAR.find((g) => g.id === id);
export const gearPrice = (g) => g.price ?? GEAR_RARITY[g.rarity].price;

/**
 * Udstyrssæt: med mindst `pieces` dele af samme sæt på giver sættet ekstra effekt (som færdigheder: points deler loftet
 * GEAR_CAP, gold, material) og en aura om figuren.
 */
export const SETS = [
  { id: 'havet', name: 'Havets sæt', icon: '🌊', pieces: 3, aura: '#38bdf8', effects: [{ kind: 'points', pct: 0.06, when: { subSports: ['openwater'] } }, { kind: 'material', material: 'neopren', pct: 0.3 }], text: '+6 % i åbent vand og +30 % neopren' },
  { id: 'bjerg', name: 'Bjergets sæt', icon: '⛰️', pieces: 3, aura: '#a3e635', effects: [{ kind: 'points', pct: 0.06, when: { minAscentPerKm: 10 } }, { kind: 'material', material: 'gummi', pct: 0.25 }], text: '+6 % på kuperede ture og +25 % gummi' },
  { id: 'tid', name: 'Tidskørerens sæt', icon: '⏱️', pieces: 3, aura: '#f43f5e', effects: [{ kind: 'points', pct: 0.05, when: { sports: ['bike'] } }, { kind: 'material', material: 'aero', pct: 0.25 }], text: '+5 % på cykel og +25 % aero-fragmenter' },
];
export const setById = (id) => SETS.find((s) => s.id === id);

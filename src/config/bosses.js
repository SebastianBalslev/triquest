// Ugentlige bosser. Helt datadrevne: tilføj et objekt her for at lave en ny boss.
//
// metric:     'duration' (minutter) | 'distance' (meter) | 'ascent' (meter) | 'count' | 'zoneMinutes' | 'bricks'
// aggregate:  'sum' (alt i ugen tæller) | 'max' (kun den bedste aktivitet)
// filter:     sports, subSports, waterTempBelow, startHourBefore, zoneMin, zoneMax, nameMatches (regex-tekst)
// hp:         livspoint; ganges med måldistancens skala, hvis scale !== false
// months:     (valgfri) måneder 1–12, hvor bossen kan dukke op
// reward:     point for at besejre bossen
// quote:      replikker { start, half, defeat }
// ability:    særevne – type:
//   healIfNoSport   { sport, days, pct }   heler pct af HP for hver `days` dage i træk uden sportsgrenen
//   zoneMultiplier  { zone, mult }         ture i zonen gør mult gange skade
//   timeMultiplier  { before, mult }       ture, der starter før kl. `before`, gør mult gange skade
//   coldMultiplier  { below, mult }        svøm i vand under `below` °C gør mult gange skade
//   weekendMultiplier { mult }             ture lørdag/søndag gør mult gange skade
//   minDuration     { minutes }            kun ture på mindst så mange minutter gør skade
//   shield          { amount }             de første `amount` skade absorberes (skaleres som HP)
//   healOnZone      { zoneMin, amount }    ture i zonen eller højere heler `amount` (i bossens enhed)
//   minBrickMinutes { minutes }            kun bricks på mindst så mange minutter tæller
export const BOSSES = [
  {
    id: 'isdragen', name: 'Isdragen', icon: '🐉', color: '#7dd3fc',
    description: 'Svøm i vand under 5 °C. Hvert minut i det iskolde vand gør skade.',
    metric: 'duration', aggregate: 'sum', unit: 'min', hp: 20, scale: false,
    filter: { sports: ['swim'], waterTempBelow: 5 }, months: [11, 12, 1, 2, 3, 4], reward: 250,
    quote: { start: 'Mit vand er koldt som evigheden. Tør du?', half: 'Grrr … isen revner!', defeat: 'Du … har tæmmet kulden.' },
    ability: { type: 'healIfNoSport', sport: 'swim', days: 3, pct: 0.15, text: 'Heler 15 %, hvis du ikke svømmer i 3 dage.' },
  },
  {
    id: 'bakkekongen', name: 'Bakkekongen', icon: '👑', color: '#fbbf24',
    description: 'Saml højdemeter på cykel og i løbesko.',
    metric: 'ascent', aggregate: 'sum', unit: 'hm', hp: 1500,
    filter: { sports: ['bike', 'run'] }, reward: 200,
    quote: { start: 'Ingen bestiger mit bjerg!', half: 'Du klatrer hurtigere, end jeg troede …', defeat: 'Kronen er din. Bjerget bøjer sig.' },
    ability: { type: 'shield', amount: 200, text: 'Kongens skjold: de første 200 højdemeter absorberes.' },
  },
  {
    id: 'vadehavet', name: 'Vadehavets Spøgelse', icon: '👻', color: '#a5b4fc',
    description: 'Svøm i åbent vand. Spøgelset forsvinder kun for dem, der tør.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 3000,
    filter: { sports: ['swim'], subSports: ['openwater'] }, reward: 200,
    quote: { start: 'Bølgerne hvisker dit navn … og jeg lytter.', half: 'Tågen letter. Jeg kan se dig nu.', defeat: 'Du har jaget mig ud i havet for altid.' },
    ability: { type: 'minDuration', minutes: 20, text: 'Kun svømmeture på mindst 20 min gør skade.' },
  },
  {
    id: 'langevej', name: 'Den Lange Vej', icon: '🛤️', color: '#f97316',
    description: 'Kun din længste tur i ugen tæller. Hvor langt kan du holde?',
    metric: 'duration', aggregate: 'max', unit: 'min', hp: 180, reward: 200,
    quote: { start: 'Vejen har ingen ende. Hvor langt holder du?', half: 'Du er halvvejs … men er du træt?', defeat: 'Selv den længste vej har en ende. Du fandt den.' },
    ability: { type: 'weekendMultiplier', mult: 1.25, text: 'Ture i weekenden tæller 25 % mere.' },
  },
  {
    id: 'zonemunken', name: 'Zonemunken', icon: '🧘', color: '#34d399',
    description: 'Tålmodighed er en dyd. Saml minutter i zone 1–2.',
    metric: 'zoneMinutes', aggregate: 'sum', unit: 'min', hp: 300,
    filter: { zoneMax: 2 }, reward: 150,
    quote: { start: 'Ro. Tålmodighed. Zone 2.', half: 'Din ånd er rolig. Jeg mærker det.', defeat: 'Du har fundet roen. Gå i fred.' },
    ability: { type: 'healOnZone', zoneMin: 4, amount: 15, text: 'Ture i zone 4–5 heler ham 15 min.' },
  },
  {
    id: 'brickbjornen', name: 'Brickbjørnen', icon: '🐻', color: '#d97706',
    description: 'Cykel direkte efterfulgt af løb inden for 30 min. To bricks fælder bjørnen.',
    metric: 'bricks', aggregate: 'sum', unit: 'bricks', hp: 2, scale: false, reward: 250,
    quote: { start: 'Cykel OG løb? Det klarer du aldrig!', half: 'Hmpf … dine ben er seje.', defeat: 'Jeg går i hi. Du vandt.' },
    ability: { type: 'minBrickMinutes', minutes: 60, text: 'Tyk pels: kun bricks på mindst 60 min tæller.' },
  },
  {
    id: 'morgentrolden', name: 'Morgentrolden', icon: '🌅', color: '#fb7185',
    description: 'Trolden sover til kl. 7. Træn før den vågner – tre gange.',
    metric: 'count', aggregate: 'sum', unit: 'pas', hp: 3, scale: false,
    filter: { startHourBefore: 7 }, reward: 150,
    quote: { start: 'Zzz … hvem tør vække mig så tidligt?', half: 'Gaab … du er vist morgenfrisk.', defeat: 'Godnat … for evigt.' },
    ability: { type: 'timeMultiplier', before: 6, mult: 2, text: 'Ture før kl. 6 tæller dobbelt.' },
  },
  {
    id: 'pulsfyrsten', name: 'Pulsfyrsten', icon: '⚡', color: '#f43f5e',
    description: 'Kun hård træning bider. Saml minutter i zone 4–5.',
    metric: 'zoneMinutes', aggregate: 'sum', unit: 'min', hp: 60,
    filter: { zoneMin: 4 }, reward: 200,
    quote: { start: 'Kun de modige når min tærskel!', half: 'Din puls banker … jeg vakler!', defeat: 'Dit hjerte er stærkere end mit.' },
    ability: { type: 'zoneMultiplier', zone: 5, mult: 2, text: 'Tager kun skade af zone 4–5 – og zone 5 tæller dobbelt.' },
  },
  {
    id: 'hvalrossen', name: 'Hvalrossen', icon: '🦭', color: '#38bdf8',
    description: 'Svøm, svøm, svøm. Al svømmedistance i ugen tæller.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 6000,
    filter: { sports: ['swim'] }, reward: 150,
    quote: { start: 'Svøm med mig, hvis du kan!', half: 'Puh, du er hurtig i vandet!', defeat: 'Du er den nye hersker over havet.' },
    ability: { type: 'coldMultiplier', below: 10, mult: 2, text: 'Svøm i vand under 10 °C tæller dobbelt.' },
  },
  // Områdebosser (se src/config/areas.js)
  {
    id: 'skovtrolden', name: 'Skovtrolden', icon: '🧌', color: '#16a34a',
    description: 'Trolden bor mellem rødderne. Løb på trail og i kuperet terræn.',
    metric: 'ascent', aggregate: 'sum', unit: 'hm', hp: 400,
    filter: { sports: ['run'] }, reward: 200,
    quote: { start: 'Hvem tramper på mine stier?', half: 'Grr … dine ben er seje som rødder.', defeat: 'Skoven er din. Jeg kryber under en sten.' },
    ability: { type: 'weekendMultiplier', mult: 1.5, text: 'Weekendløb i skoven tæller 50 % mere.' },
  },
  {
    id: 'lavinen', name: 'Lavinen', icon: '🏂', color: '#e0f2fe',
    description: 'Kun din længste cykeltur i ugen tæller. Kør fra lavinen!',
    metric: 'distance', aggregate: 'max', unit: 'm', hp: 80000,
    filter: { sports: ['bike'] }, reward: 250,
    quote: { start: 'Jeg kommer brølende ned ad bjerget!', half: 'Du er hurtigere, end sneen tillader …', defeat: 'Jeg smelter. Passet er dit.' },
    ability: { type: 'minDuration', minutes: 90, text: 'Kun cykelture på mindst 90 min tæller.' },
  },
  {
    id: 'lavaslangen', name: 'Lavaslangen', icon: '🐍', color: '#ea580c',
    description: 'Hård træning holder slangen væk. Saml minutter i zone 4–5.',
    metric: 'zoneMinutes', aggregate: 'sum', unit: 'min', hp: 90,
    filter: { zoneMin: 4 }, reward: 250,
    quote: { start: 'Ssså varmt … tør du løbe gennem ilden?', half: 'Ssstop! Du brænder for hurtigt!', defeat: 'Ssså … du er hedere end lavaen.' },
    ability: { type: 'zoneMultiplier', zone: 5, mult: 1.5, text: 'Minutter i zone 5 tæller 50 % mere.' },
  },
  {
    id: 'konavinden', name: 'Konavinden', icon: '🌬️', color: '#fb7185',
    description: 'Den varme vind fra bjergene. Al cykeldistance i ugen tæller.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 250000,
    filter: { sports: ['bike'] }, reward: 300,
    quote: { start: 'Jeg blæser dig af vejen!', half: 'Du ligger lavt og stædigt …', defeat: 'Selv vinden må give op over for dig.' },
    ability: { type: 'shield', amount: 30000, text: 'Modvind: de første 30 km absorberes.' },
  },
  {
    id: 'lavamarken', name: 'Lavamarken', icon: '🔥', color: '#dc2626',
    description: 'Endeløse sorte marker. Al løbedistance i ugen tæller.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 50000,
    filter: { sports: ['run'] }, reward: 300,
    quote: { start: 'Ingen løber over mine marker.', half: 'Dine sko smelter ikke …?', defeat: 'Marken køler af. Målstregen venter.' },
    ability: { type: 'healIfNoSport', sport: 'run', days: 2, pct: 0.1, text: 'Heler 10 %, hvis du ikke løber i 2 dage.' },
  },
];

/** Antal bosser pr. uge (spilleren vælger én). */
export const BOSSES_PER_WEEK = 3;
/** Ekstra HP pr. prestige-stjerne (Ny sæson+). */
export const PRESTIGE_HP = 0.1;
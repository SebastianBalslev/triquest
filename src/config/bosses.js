// Ugentlige bosser. Helt datadrevne: tilføj et objekt her for at lave en ny boss.
//
// metric:     'duration' (minutter) | 'distance' (meter) | 'ascent' (meter) | 'count' | 'zoneMinutes' | 'bricks'
// aggregate:  'sum' (alt i ugen tæller) | 'max' (kun den bedste aktivitet)
// filter:     sports, subSports, waterTempBelow, startHourBefore, zoneMin, zoneMax, nameMatches (regex-tekst)
// hp:         livspoint; ganges med måldistancens skala, hvis scale !== false
// months:     (valgfri) måneder 1–12, hvor bossen kan dukke op
// reward:     point for at besejre bossen
export const BOSSES = [
  {
    id: 'isdragen', name: 'Isdragen', icon: '🐉', color: '#7dd3fc',
    description: 'Svøm i vand under 5 °C. Hvert minut i det iskolde vand gør skade.',
    metric: 'duration', aggregate: 'sum', unit: 'min', hp: 20, scale: false,
    filter: { sports: ['swim'], waterTempBelow: 5 }, months: [11, 12, 1, 2, 3, 4], reward: 250,
  },
  {
    id: 'bakkekongen', name: 'Bakkekongen', icon: '👑', color: '#fbbf24',
    description: 'Saml højdemeter på cykel og i løbesko.',
    metric: 'ascent', aggregate: 'sum', unit: 'hm', hp: 1500,
    filter: { sports: ['bike', 'run'] }, reward: 200,
  },
  {
    id: 'vadehavet', name: 'Vadehavets Spøgelse', icon: '👻', color: '#a5b4fc',
    description: 'Svøm i åbent vand. Spøgelset forsvinder kun for dem, der tør.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 3000,
    filter: { sports: ['swim'], subSports: ['openwater'] }, reward: 200,
  },
  {
    id: 'langevej', name: 'Den Lange Vej', icon: '🛤️', color: '#f97316',
    description: 'Kun din længste tur i ugen tæller. Hvor langt kan du holde?',
    metric: 'duration', aggregate: 'max', unit: 'min', hp: 180, reward: 200,
  },
  {
    id: 'zonemunken', name: 'Zonemunken', icon: '🧘', color: '#34d399',
    description: 'Tålmodighed er en dyd. Saml minutter i zone 1–2.',
    metric: 'zoneMinutes', aggregate: 'sum', unit: 'min', hp: 300,
    filter: { zoneMax: 2 }, reward: 150,
  },
  {
    id: 'brickbjornen', name: 'Brickbjørnen', icon: '🐻', color: '#d97706',
    description: 'Cykel direkte efterfulgt af løb inden for 30 min. To bricks fælder bjørnen.',
    metric: 'bricks', aggregate: 'sum', unit: 'bricks', hp: 2, scale: false, reward: 250,
  },
  {
    id: 'morgentrolden', name: 'Morgentrolden', icon: '🌅', color: '#fb7185',
    description: 'Trolden sover til kl. 7. Træn før den vågner – tre gange.',
    metric: 'count', aggregate: 'sum', unit: 'pas', hp: 3, scale: false,
    filter: { startHourBefore: 7 }, reward: 150,
  },
  {
    id: 'pulsfyrsten', name: 'Pulsfyrsten', icon: '⚡', color: '#f43f5e',
    description: 'Kun hård træning bider. Saml minutter i zone 4–5.',
    metric: 'zoneMinutes', aggregate: 'sum', unit: 'min', hp: 60,
    filter: { zoneMin: 4 }, reward: 200,
  },
  {
    id: 'hvalrossen', name: 'Hvalrossen', icon: '🦭', color: '#38bdf8',
    description: 'Svøm, svøm, svøm. Al svømmedistance i ugen tæller.',
    metric: 'distance', aggregate: 'sum', unit: 'm', hp: 6000,
    filter: { sports: ['swim'] }, reward: 150,
  },
];

/** Antal bosser pr. uge. */
export const BOSSES_PER_WEEK = 3;

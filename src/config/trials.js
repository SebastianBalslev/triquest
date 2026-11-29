// Prøvelser: testuger med faste tests, der måler formen og opdaterer zonerne.
export const TRIALS = {
  intervalWeeks: 6, // hver 6. uge er en prøvelsesuge (Nedtrapning og løbsugen springes over)
  points: 300, // XP (point) pr. gennemført prøvelse
  attributeLevels: { base: 2, perPctGain: 1, maxPerTrial: 10 }, // niveauer i den tilhørende egenskab
};

/**
 * Tests. better: 'lower' | 'higher'. attribute: egenskaben, der stiger.
 * Resultatet findes i aktivitetens resumé (bedste præstationer fra dataserien).
 */
export const TESTS = [
  { id: 'run5k', sport: 'run', name: '5 km på tid', icon: '🏃', attribute: 'speed', better: 'lower', text: 'Løb 5 km så hurtigt du kan (efter opvarmning).' },
  { id: 'run30', sport: 'run', name: '30 min på fuld fart', icon: '⏱️', attribute: 'speed', better: 'higher', text: 'Løb så langt du kan på 30 min. Gennemsnitspulsen de sidste 20 min giver din tærskelpuls.' },
  { id: 'css', sport: 'swim', name: '400 m + 200 m på tid', icon: '🏊', attribute: 'water', better: 'higher', text: 'Svøm 400 m og (efter pause) 200 m på tid. Giver din CSS (critical swim speed).' },
  { id: 'ftp', sport: 'bike', name: '20 min fuld indsats', icon: '🚴', attribute: 'power', better: 'higher', text: 'Cykl 20 min så hårdt du kan holde det. FTP = 95 % af gennemsnitswatt (uden wattmåler: fart og puls).' },
];

/** Pulszoner efter en test: andel af tærskelpulsen (nedre grænse). Ligger tæt på zonerne ud fra maks-puls. */
export const LTHR_ZONES = [0, 0.75, 0.85, 0.92, 1.0];
/** Cykelzoner (Coggan) i andel af FTP. */
export const POWER_ZONES = [
  { zone: 1, name: 'Restitution', from: 0, to: 0.55 },
  { zone: 2, name: 'Udholdenhed', from: 0.56, to: 0.75 },
  { zone: 3, name: 'Tempo', from: 0.76, to: 0.9 },
  { zone: 4, name: 'Tærskel', from: 0.91, to: 1.05 },
  { zone: 5, name: 'VO2-maks', from: 1.06, to: 1.5 },
];
/** Svømmezoner: sekunder pr. 100 m i forhold til CSS-tempoet. */
export const SWIM_ZONES = [
  { zone: 1, name: 'Restitution', from: 15, to: 30 },
  { zone: 2, name: 'Udholdenhed', from: 8, to: 15 },
  { zone: 3, name: 'Tempo', from: 3, to: 8 },
  { zone: 4, name: 'Tærskel (CSS)', from: -3, to: 3 },
  { zone: 5, name: 'Fart', from: -10, to: -3 },
];

// Løbsdag: prognose, karakterer og Ny sæson+.
export const FINALE = {
  // Karakter for løbet: din tid i forhold til prognosen (1,00 = præcis som forudsagt).
  raceGrades: [{ grade: 'S', max: 0.97 }, { grade: 'A', max: 1.02 }, { grade: 'B', max: 1.08 }, { grade: 'C', max: Infinity }],
  // Karakter for forberedelsen: point 0–100.
  prepGrades: [{ grade: 'S', min: 85 }, { grade: 'A', min: 70 }, { grade: 'B', min: 50 }, { grade: 'C', min: 0 }],
  // Prognose pr. distance: skift (sek.), cykelfart i forhold til bedste 20 min, løbstillæg for træthed efter svøm + cykel.
  byDistance: {
    // raceBoost: løbsfart i forhold til din gennemsnitsfart på (mest rolige) træningsture
    sprint: { transitions: 150, bikeFactor: 0.95, raceBoost: 1.15, runFatigue: 1.04 },
    olympic: { transitions: 240, bikeFactor: 0.9, raceBoost: 1.1, runFatigue: 1.07 },
    half: { transitions: 360, bikeFactor: 0.84, raceBoost: 1.05, runFatigue: 1.12 },
    full: { transitions: 600, bikeFactor: 0.77, raceBoost: 1.0, runFatigue: 1.2 },
  },
  riegel: 1.06, // T2 = T1 × (D2 / D1)^1,06
  swimOpenWater: 4, // sek. pr. 100 m langsommere end CSS i åbent vand
  defaults: { swimPace100: 130, bikeKmh: 28, run5k: 1800 }, // bruges, hvis der ingen data er
  afterRaceDays: 14, // finalen kan stadig afsluttes så mange dage efter løbsdatoen
};

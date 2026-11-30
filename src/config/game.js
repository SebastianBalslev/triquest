// Centrale spilkonstanter – justér balancen her.
export const ZONES = [
  // Andel af maks-puls (nedre grænse). Zone 1 er alt under 60 %.
  { zone: 1, min: 0, name: 'Zone 1 · Restitution', factor: 1.0 },
  { zone: 2, min: 0.6, name: 'Zone 2 · Grundform', factor: 1.5 },
  { zone: 3, min: 0.7, name: 'Zone 3 · Tempo', factor: 2.0 },
  { zone: 4, min: 0.8, name: 'Zone 4 · Tærskel', factor: 2.5 },
  { zone: 5, min: 0.9, name: 'Zone 5 · Maks', factor: 3.0 },
];

/** Bruges, når der ikke er pulsdata: point = minutter × sportsgrensfaktor. */
export const SPORT_FACTORS = { swim: 1.8, bike: 1.4, run: 1.8, other: 1.0 };

export const DEFAULT_MAX_HR = 190;

/** Råpoint for en "typisk" træning (60 min i zone 2), når der endnu ikke er 4 ugers historik. */
export const DEFAULT_BASELINE = 90;
/** Antal aktiviteter i de sidste 4 uger, før vi normaliserer efter spillerens eget gennemsnit. */
export const MIN_HISTORY = 4;
export const HISTORY_DAYS = 28;

export const BONUS = {
  weakestSport: 0.25,
  progress: 0.10,
  stability: 0.10,
};

export const ENERGY = {
  start: 80,
  max: 100,
  rest: 30,
  restTaper: 40,
  easy: 10,
  moderate: -3,
  hard: -10,
  hardStreak: -25, // 3. hårde dag i træk og frem
  hardStreakLength: 3,
  hardDayRaw: 240, // gulv: dagens samlede råpoint, der mindst skal til for en hård dag …
  hardDayFactor: 1.6, // … ellers 1,6 × spillerens eget gennemsnit pr. træningsdag (de sidste hardDayWindow dage)
  hardDayWindow: 28,
  easyDayFactor: 0.6, // en let dag: under 0,6 × eget gennemsnit (men mindst easyDayRaw)
  hardZone: 4, // en aktivitet i denne zone (eller højere) på mindst 20 min = hård dag
  easyDayRaw: 80, // gulv for en let dag
  levels: [
    { min: 50, factor: 1.0, label: 'Frisk' },
    { min: 25, factor: 0.85, label: 'Træt' },
    { min: 0, factor: 0.6, label: 'Overtrænet' },
  ],
};

export const BRICK = { maxGapMin: 30, minGapMin: -5, shareOfPoints: 0.3, minPoints: 40 };

export const RARITY = [
  { id: 'legendary', name: 'Legendarisk', min: 240 },
  { id: 'epic', name: 'Episk', min: 170 },
  { id: 'rare', name: 'Sjælden', min: 115 },
  { id: 'common', name: 'Almindelig', min: 0 },
];

/** Niveau ud fra samlede point. */
export function levelFor(xp) {
  let level = 1;
  while (xp >= xpForLevel(level + 1)) level++;
  return { level, current: xp - xpForLevel(level), needed: xpForLevel(level + 1) - xpForLevel(level) };
}
export function xpForLevel(level) {
  return Math.round(250 * (level - 1) ** 1.6);
}

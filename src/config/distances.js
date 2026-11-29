// Måldistancer (meter). Bruges til etaper, bosser og badget Jernvilje.
export const RACE_DISTANCES = {
  sprint: { id: 'sprint', name: 'Sprint', swim: 750, bike: 20000, run: 5000, scale: 0.6 },
  olympic: { id: 'olympic', name: 'Olympisk', swim: 1500, bike: 40000, run: 10000, scale: 0.8 },
  half: { id: 'half', name: '70.3', swim: 1900, bike: 90000, run: 21100, scale: 1 },
  full: { id: 'full', name: 'Ironman', swim: 3800, bike: 180000, run: 42200, scale: 1.3 },
};

export const SPORTS = {
  swim: { id: 'swim', name: 'Svømning', short: 'Svøm', icon: '🏊', color: 'var(--swim)' },
  bike: { id: 'bike', name: 'Cykling', short: 'Cykel', icon: '🚴', color: 'var(--bike)' },
  run: { id: 'run', name: 'Løb', short: 'Løb', icon: '🏃', color: 'var(--run)' },
  other: { id: 'other', name: 'Andet', short: 'Andet', icon: '💪', color: 'var(--other)' },
};

export const TRI_SPORTS = ['swim', 'bike', 'run'];

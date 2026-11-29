// Personlige rekorder. kind 'dist' = hurtigste tid over en distance; 'win' = bedste gennemsnit over et tidsvindue.
// Distancer og vinduer skal også stå i EFFORTS (src/config/streams.js), så dataserierne gennemsøges for dem.
export const RECORDS = [
  { id: 'run-1k', sport: 'run', label: '1 km', kind: 'dist', meters: 1000 },
  { id: 'run-5k', sport: 'run', label: '5 km', kind: 'dist', meters: 5000 },
  { id: 'run-10k', sport: 'run', label: '10 km', kind: 'dist', meters: 10000 },
  { id: 'run-hm', sport: 'run', label: 'Halvmaraton', kind: 'dist', meters: 21097 },
  { id: 'swim-100', sport: 'swim', label: '100 m', kind: 'dist', meters: 100 },
  { id: 'swim-400', sport: 'swim', label: '400 m', kind: 'dist', meters: 400 },
  { id: 'swim-1500', sport: 'swim', label: '1.500 m', kind: 'dist', meters: 1500 },
  { id: 'bike-5min', sport: 'bike', label: 'Bedste 5 min', kind: 'win', sec: 300 },
  { id: 'bike-20min', sport: 'bike', label: 'Bedste 20 min', kind: 'win', sec: 1200 },
  { id: 'bike-40k', sport: 'bike', label: '40 km', kind: 'dist', meters: 40000 },
];

export const RECORD_BONUS = { pct: 0.15, label: 'Ny rekord' };
/** En ny rekord skal være mindst så meget bedre end den gamle (0,005 = 0,5 %), så små udsving ikke giver bonus. */
export const RECORD_MIN_GAIN = 0.005;

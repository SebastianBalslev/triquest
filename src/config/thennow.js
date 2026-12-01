// "Dengang mod nu": kapløb mellem spillerens første og nuværende præstation (efter spilstartdatoen).
// kind 'distance': begge tilbagelægger `meters` – forskellen måles, når den hurtigste kommer i mål.
// kind 'time':     begge kører i `sec` sekunder – forskellen er distancen imellem dem.
// track: løbebane | bassin | landevej (bruges til tegningen).
export const THEN_NOW = {
  thenWeeks: 4, // "dengang" = bedste præstation i de første 4 uger efter spilstart (ellers den første)
  animSec: 6, // kapløbet vises på ca. 6 sekunder
  races: [
    { id: 'run5k', recordId: 'run-5k', testId: 'run5k', sport: 'run', name: '5 km løb', kind: 'distance', meters: 5000, track: 'track' },
    { id: 'swim400', recordId: 'swim-400', testId: 'css', sport: 'swim', name: '400 m svøm', kind: 'distance', meters: 400, track: 'pool' },
    { id: 'bike20', recordId: 'bike-20min', testId: 'ftp', sport: 'bike', name: '20 min cykel', kind: 'time', sec: 1200, track: 'road' },
  ],
  // Watt omregnes til fart (fart = refSpeed × (watt / refWatt)^(1/3)); uden watt bruges farten
  powerToSpeed: { refWatt: 250, refSpeed: 10.5 },
};

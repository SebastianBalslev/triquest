// Dataserier (sekund-for-sekund-data fra FIT, Garmin og Strava).
export const STREAMS = {
  intervalSec: 5, // højst ét punkt pr. 5 sekunder
  channels: ['hr', 'spd', 'dist', 'pwr', 'cad', 'alt', 'temp', 'lat', 'lon'],
  // Hæv versionen, når resuméberegningen ændres – så genberegnes resuméer automatisk ud fra de gemte serier.
  summaryVersion: 2, // 2: halvdele (negativ split) og gns. kadence
};

/** Udforskerens gitter. */
export const GRID = {
  cellMeters: 200, // ca. 200 × 200 m pr. celle
  regionCells: 50, // 50 × 50 celler (ca. 10 × 10 km) = ét "område" til badget "Ny by"
};

/** Distancer og tidsvinduer, som dataserierne gennemsøges for (bruges af rekorder og prøvelser). */
export const EFFORTS = {
  distances: {
    run: [1000, 5000, 10000, 21097],
    swim: [100, 200, 400, 1500],
    bike: [40000],
  },
  windowsSec: {
    run: [1200, 1800], // 20 og 30 min (prøvelser)
    bike: [300, 1200], // 5 og 20 min
    swim: [],
  },
  minDriftSec: 3600, // pulsdrift kun for ture over 60 min
  hrSpeedBucket: 2, // slag/min pr. spand i puls→fart-fordelingen (aerob udvikling)
};

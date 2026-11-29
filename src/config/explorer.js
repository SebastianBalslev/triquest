// Udforskeren: verden inddelt i felter (se GRID i src/config/streams.js).
export const EXPLORER = {
  pointsPerCell: 2, // XP pr. nyt felt
  maxPointsPerActivity: 150, // loft pr. tur, så en lang tur et nyt sted ikke giver absurd mange point
  badges: [100, 500, 1000], // badges for antal udforskede felter
  defaultCenter: { lat: 56.0, lon: 10.5, zoom: 7 }, // Danmark, når der ingen celler er
  privacyRadii: [200, 500, 1000, 2000],
  tiles: {
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>-bidragydere',
    maxZoom: 18,
  },
};

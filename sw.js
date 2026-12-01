// TriQuest service worker: app-skallen caches, så appen virker offline.
// Fillisten og VERSION genereres af `npm run sw` (scripts/build-sw.js).
const VERSION = 'triquest-227b457ef1';
const ASSETS = [
  './',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/icon.svg',
  './index.html',
  './manifest.webmanifest',
  './src/config/aerobic.js',
  './src/config/appearance.js',
  './src/config/areas.js',
  './src/config/attributes.js',
  './src/config/badges.js',
  './src/config/bikes.js',
  './src/config/bosses.js',
  './src/config/calendar.js',
  './src/config/chests.js',
  './src/config/classes.js',
  './src/config/contracts.js',
  './src/config/cosmetics.js',
  './src/config/distances.js',
  './src/config/economy.js',
  './src/config/events.js',
  './src/config/explorer.js',
  './src/config/feel.js',
  './src/config/finale.js',
  './src/config/game.js',
  './src/config/gear.js',
  './src/config/intro.js',
  './src/config/load.js',
  './src/config/mastery.js',
  './src/config/materials.js',
  './src/config/merchant.js',
  './src/config/records.js',
  './src/config/renames.js',
  './src/config/scaling.js',
  './src/config/seasons.js',
  './src/config/skills.js',
  './src/config/story.js',
  './src/config/streams.js',
  './src/config/subclasses.js',
  './src/config/thennow.js',
  './src/config/town.js',
  './src/config/trials.js',
  './src/data/db.js',
  './src/data/importers/csv.js',
  './src/data/importers/dedupe.js',
  './src/data/importers/fit.js',
  './src/data/importers/garmin.js',
  './src/data/importers/index.js',
  './src/data/importers/normalize.js',
  './src/data/importers/strava.js',
  './src/data/sample.js',
  './src/data/schema.js',
  './src/data/unzip.js',
  './src/game/activityDetail.js',
  './src/game/aerobic.js',
  './src/game/appearance.js',
  './src/game/areas.js',
  './src/game/badges.js',
  './src/game/bosses.js',
  './src/game/calendar.js',
  './src/game/cards.js',
  './src/game/character.js',
  './src/game/chests.js',
  './src/game/classes.js',
  './src/game/combos.js',
  './src/game/contracts.js',
  './src/game/economy.js',
  './src/game/energy.js',
  './src/game/engine.js',
  './src/game/events.js',
  './src/game/explorer.js',
  './src/game/finale.js',
  './src/game/gear.js',
  './src/game/geo.js',
  './src/game/load.js',
  './src/game/materials.js',
  './src/game/migrations.js',
  './src/game/milestones.js',
  './src/game/points.js',
  './src/game/records.js',
  './src/game/rested.js',
  './src/game/scaling.js',
  './src/game/seasons.js',
  './src/game/skills.js',
  './src/game/startpack.js',
  './src/game/story.js',
  './src/game/streams.js',
  './src/game/thennow.js',
  './src/game/town.js',
  './src/game/trials.js',
  './src/game/unlocks.js',
  './src/game/workshop.js',
  './src/game/zones.js',
  './src/main.js',
  './src/ui/activityDetail.js',
  './src/ui/art/gearIcons.js',
  './src/ui/art/heroFigure.js',
  './src/ui/art/palette.js',
  './src/ui/art/townSvg.js',
  './src/ui/art/uiIcons.js',
  './src/ui/bikeSvg.js',
  './src/ui/charts.js',
  './src/ui/components.js',
  './src/ui/dom.js',
  './src/ui/fx.js',
  './src/ui/reveal.js',
  './src/ui/screens/aerobic.js',
  './src/ui/screens/badges.js',
  './src/ui/screens/bosses.js',
  './src/ui/screens/calendar.js',
  './src/ui/screens/cards.js',
  './src/ui/screens/chests.js',
  './src/ui/screens/contracts.js',
  './src/ui/screens/explorer.js',
  './src/ui/screens/finale.js',
  './src/ui/screens/hero.js',
  './src/ui/screens/home.js',
  './src/ui/screens/intro.js',
  './src/ui/screens/settings.js',
  './src/ui/screens/skills.js',
  './src/ui/screens/stats.js',
  './src/ui/screens/town.js',
  './src/ui/screens/trials.js',
  './src/ui/screens/trophies.js',
  './src/ui/screens/workshop.js',
  './src/ui/sfx.js',
  './src/ui/store.js',
  './src/ui/swipe.js',
  './src/ui/thenNow.js',
  './src/util/date.js',
  './src/util/format.js',
  './styles.css',
  './vendor/fit-file-parser.js',
  './vendor/leaflet/leaflet.css',
  './vendor/leaflet/leaflet.js',
];

self.addEventListener('install', (event) => {
  // cache: 'reload' – hent frisk fra serveren, så en ny version aldrig blandes med gamle filer fra browserens HTTP-cache.
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('triquest-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Stale-while-revalidate: svar straks fra cachen (virker offline) og hent en frisk kopi i baggrunden,
// så næste åbning får den nyeste version.
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(caches.open(VERSION).then(async (cache) => {
    const hit = await cache.match(req, { ignoreSearch: true });
    const fresh = fetch(req, { cache: 'no-cache' }).then((res) => {
      if (res.ok) cache.put(req, res.clone());
      return res;
    }).catch(() => null);
    if (hit) { event.waitUntil(fresh); return hit; }
    const res = await fresh;
    if (res) return res;
    if (req.mode === 'navigate') return (await cache.match('./index.html')) || Response.error();
    return Response.error();
  }));
});

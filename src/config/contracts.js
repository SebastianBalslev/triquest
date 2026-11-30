// Ugens kontrakter: hver mandag vælger spilleren 1 af 3. Alt er data.
//
// goal.metric:
//   count        – antal ture, der opfylder filter
//   minutes      – minutter i alt for ture, der opfylder filter
//   longest      – længste enkelttur (minutter), der opfylder filter
//   brickMinutes – længste brick (cykel + løb, minutter)
//   rest         – hvilekontrakt: mindst `restDays` hviledage og højst `maxHours` træning i ugen (afgøres når ugen er slut)
// filter: sports, subSports, zones, minMinutes, maxMinutes, before (time på dagen)
// tier:   easy | medium | hard – sværere giver mere
// load:   false for hvilekontrakter (de eneste, der tilbydes ved rød skaderisiko)
// seasons / classes / weakest: tilpasning – giver højere chance for at blive trukket
// strictSeason: kun i de nævnte sæsoner · notSeasons: aldrig i disse sæsoner
// reward: { gold, chest? } – chest er kistens sjældenhed (se src/config/chests.js)
// Kravet (goal.n) skaleres efter spillerens egen træningsmængde (src/config/scaling.js). I teksten er {n} kravet,
// {t} kravet i timer/min og {gange}/{ture} bøjes efter tallet.
export const CONTRACTS = [
  { id: 'z2-3', icon: '🧘', name: 'Rolig motor', text: '{n} {ture} i zone 2 (mindst 30 min)', tier: 'easy', goal: { metric: 'count', n: 3, filter: { zones: [2], minMinutes: 30 } }, reward: { gold: 150 }, seasons: ['base', 'build'] },
  { id: 'swim3', icon: '🏊', name: 'Våde uge', text: 'Svøm {n} {gange}', tier: 'medium', goal: { metric: 'count', n: 3, filter: { sports: ['swim'] } }, reward: { gold: 200 }, weakest: 'swim', classes: ['rider', 'gazelle'] },
  { id: 'bike3', icon: '🚴', name: 'Pedalkraft', text: 'Cykl {n} {gange}', tier: 'medium', goal: { metric: 'count', n: 3, filter: { sports: ['bike'] } }, reward: { gold: 200 }, weakest: 'bike', classes: ['shark', 'gazelle'] },
  { id: 'run3', icon: '🏃', name: 'Løbelyst', text: 'Løb {n} {gange}', tier: 'medium', goal: { metric: 'count', n: 3, filter: { sports: ['run'] } }, reward: { gold: 200 }, weakest: 'run', classes: ['shark', 'rider'] },
  { id: 'swim-90', icon: '🌊', name: 'Lange baner', text: 'Svøm {t} i alt', tier: 'hard', goal: { metric: 'minutes', n: 90, filter: { sports: ['swim'] } }, reward: { gold: 300, chest: 'rare' }, weakest: 'swim' },
  { id: 'long-run', icon: '🛤️', name: 'Den lange tur', text: 'Én løbetur over {t}', tier: 'hard', goal: { metric: 'longest', n: 75, filter: { sports: ['run'] } }, reward: { gold: 300, chest: 'rare' }, seasons: ['base', 'build'], notSeasons: ['taper'] },
  { id: 'long-ride', icon: '🗺️', name: 'Landevejsridder', text: 'Én cykeltur over {t}', tier: 'hard', goal: { metric: 'longest', n: 150, filter: { sports: ['bike'] } }, reward: { gold: 300, chest: 'rare' }, seasons: ['base', 'build'], classes: ['rider'], notSeasons: ['taper'] },
  { id: 'brick90', icon: '🔗', name: 'Brick-mester', text: 'Én brick over {t} i alt', tier: 'hard', goal: { metric: 'brickMinutes', n: 90 }, reward: { gold: 250, chest: 'epic' }, seasons: ['build', 'peak'], notSeasons: ['taper'] },
  { id: 'intervals2', icon: '⚡', name: 'Tærskeljæger', text: '{n} {ture} i zone 4–5', tier: 'medium', goal: { metric: 'count', n: 2, filter: { zones: [4, 5], minMinutes: 20 } }, reward: { gold: 220 }, seasons: ['build', 'peak'] },
  { id: 'early2', icon: '🌅', name: 'Morgenfriskhed', text: '{n} {ture}, der starter før kl. 7', tier: 'easy', goal: { metric: 'count', n: 2, filter: { before: 7 } }, reward: { gold: 150 } },
  { id: 'hours6', icon: '⏳', name: 'Ugens timer', text: '{t} træning i ugen', tier: 'medium', goal: { metric: 'minutes', n: 360, filter: {} }, reward: { gold: 220 }, seasons: ['base', 'build'], notSeasons: ['taper'] },
  { id: 'openwater2', icon: '🐟', name: 'Åbent vand', text: 'Svøm {n} {gange} i åbent vand', tier: 'hard', goal: { metric: 'count', n: 2, filter: { subSports: ['openwater'] } }, reward: { gold: 300, chest: 'rare' }, seasons: ['peak', 'build'], weakest: 'swim' },
  { id: 'sharp3', icon: '🍃', name: 'Skarp og let', text: '{n} korte {ture} under 45 min i zone 1–2', tier: 'easy', goal: { metric: 'count', n: 3, filter: { zones: [1, 2], maxMinutes: 45 } }, reward: { gold: 160 }, seasons: ['taper'], strictSeason: true },
  // Lette kontrakter, der kan klares med 3 pas om ugen
  { id: 'any3', icon: '✅', name: 'Tre pas', text: 'Træn {n} {gange} (alle sportsgrene)', tier: 'easy', goal: { metric: 'count', n: 3, filter: {} }, reward: { gold: 140 } },
  { id: 'mins150', icon: '⏱️', name: 'Ugens minutter', text: 'Træn {t} i alt', tier: 'easy', goal: { metric: 'minutes', n: 150, filter: {} }, reward: { gold: 140 }, notSeasons: ['taper'] },
  { id: 'long45', icon: '🚶', name: 'En rolig langtur', text: 'Én tur over {t} i zone 1–2', tier: 'easy', goal: { metric: 'longest', n: 45, filter: { zones: [1, 2] } }, reward: { gold: 150 }, seasons: ['base', 'build'] },
  // Hvilekontrakter – de eneste, der tilbydes, når skaderisikoen er rød.
  { id: 'rest2', icon: '😴', name: 'Hvil som en helt', text: 'Mindst 2 hviledage og højst 5 timers træning', tier: 'easy', load: false, goal: { metric: 'rest', restDays: 2, maxHours: 5 }, reward: { gold: 180 } },
  { id: 'rest3', icon: '🛌', name: 'Genopladning', text: 'Mindst 3 hviledage og højst 4 timers træning', tier: 'medium', load: false, goal: { metric: 'rest', restDays: 3, maxHours: 4 }, reward: { gold: 220, chest: 'common' } },
  { id: 'easy-only', icon: '🌿', name: 'Kun let', text: 'Ingen ture i zone 4–5 og mindst 2 hviledage', tier: 'medium', load: false, goal: { metric: 'rest', restDays: 2, maxHours: 99, noHard: true }, reward: { gold: 200 } },
];

export const CONTRACT_WEIGHTS = { base: 1, season: 2, weakest: 3, classMatch: 1 };
export const CONTRACT_TIERS = ['easy', 'medium', 'hard'];

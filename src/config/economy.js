// Guld: spillerens valuta. Optjenes ud fra spillet; brugt guld trækkes fra ved køb.
export const ECONOMY = {
  goldPerPoint: 0.1, // 10 % af pointene på hvert kort bliver til guld
  boss: 60, // pr. besejret boss
  badge: 100, // pr. badge
  record: 40, // pr. ny personlig rekord
  trial: 80, // pr. gennemført prøvelse
  newCell: 0.25, // pr. nyt udforsket felt (Udforskeren) – 1 guld pr. 4 felter
};

/**
 * Startpakke ved første import: aktiviteter før spillets startdato ("forhistorie") giver ingen point,
 * men en engangsbelønning ud fra forhistorien.
 */
export const START_PACK = {
  xpShare: 0.5, // andel af forhistoriens (tænkte) point, der bliver til start-XP …
  maxLevel: 5, // … men højst nok til dette niveau
  veteranMonths: 6, // mere end så mange måneders historik giver titlen "Veteran"
  veteranTitle: 'titel-veteran',
  chestTier: 'rare', // én kiste
};

/**
 * Delbelønninger på niveau-baren: når spilleren når 25 %, 50 % og 75 % af et niveau, er der en lille belønning.
 * Værdierne skaleres efter niveauet (base + perLevel × niveau). XP fra startpakken og tidligere sæsoner giver ingen.
 * kind: gold | materials (materialet skifter mellem `cycle` efter niveau) | chest (lille kiste; med `rareEvery` > 0 en jernkiste hvert N. niveau)
 * Værdierne er holdt små: mere guld fik Elite og Motionist til at låse op for hurtigt i balance-scriptet.
 */
export const LEVEL_MILESTONES = [
  { at: 0.25, kind: 'gold', base: 5, perLevel: 1.5, label: 'Guld' },
  { at: 0.5, kind: 'materials', base: 4, perLevel: 1, cycle: ['bolte', 'gummi', 'aero', 'kulfiber'], label: 'Materialer' },
  { at: 0.75, kind: 'chest', tier: 'common', rareEvery: 0, label: 'Lille kiste' },
];

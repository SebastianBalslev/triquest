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

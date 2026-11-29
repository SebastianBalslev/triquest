// Guld: spillerens valuta. Optjenes ud fra spillet; brugt guld trækkes fra ved køb.
export const ECONOMY = {
  goldPerPoint: 0.1, // 10 % af pointene på hvert kort bliver til guld
  boss: 60, // pr. besejret boss
  badge: 100, // pr. badge
  record: 40, // pr. ny personlig rekord
  trial: 80, // pr. gennemført prøvelse
  newCell: 0.25, // pr. nyt udforsket felt (Udforskeren) – 1 guld pr. 4 felter
};

/** Smedjen: byt almindelige kort til udstyr eller en rabat. */
export const SMITHY = {
  cardsNeeded: 3,
  cardRarity: 'common',
  couponPct: 0.25, // rabat på næste køb
  gearRarities: ['common', 'common', 'rare'], // smedet udstyr: 2/3 almindeligt, 1/3 sjældent
};

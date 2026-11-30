// Personlig skalering: bosser og kontrakter tilpasses spillerens egen træningsmængde (samme princip som
// pointnormaliseringen). Mængden er gennemsnitlige timer pr. uge i de `weeks` uger før ugen starter.
// Skala = timer / refHours, holdt mellem gulv og loft. Uden historik bruges måldistancens skala (bosser) eller 1.
export const PERSONAL_SCALE = {
  weeks: 4,
  refHours: 7, // standard: en uge med 7 timers træning = grundværdierne (kan sættes pr. del nedenfor)
  boss: { refHours: 7.5, floor: 0.35, ceiling: 1.5 }, // boss-HP (bosser med scale: false skaleres aldrig)
  contract: { refHours: 7, floor: 0.5, ceiling: 1.4 }, // kontraktkrav (antal, minutter, længste tur, brick) – hvilekontrakter skaleres ikke
};

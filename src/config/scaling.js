// Personlig skalering: bosser og kontrakter tilpasses spillerens egen træningsmængde (samme princip som
// pointnormaliseringen). Mængden er gennemsnitlige timer pr. uge i de `weeks` uger før ugen starter.
// Skala = timer / refHours, holdt mellem gulv og loft. Uden historik bruges måldistancens skala (bosser) eller 1.
export const PERSONAL_SCALE = {
  weeks: 4,
  refHours: 7, // en uge med 7 timers træning = bossernes og kontrakternes grundværdier
  boss: { floor: 0.35, ceiling: 1.5 }, // boss-HP (bosser med scale: false skaleres aldrig)
  contract: { floor: 0.5, ceiling: 1.4 }, // kontraktkrav (antal, minutter, længste tur, brick) – hvilekontrakter skaleres ikke
};

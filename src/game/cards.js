import { RARITY } from '../config/game.js';

/** Sjældenhedsgrad ud fra point og antal bonusser. */
export function rarityFor(points, bonusCount = 0) {
  const boosted = points + bonusCount * 10;
  return RARITY.find((r) => boosted >= r.min).id;
}

export function rarityName(id) {
  return RARITY.find((r) => r.id === id)?.name ?? id;
}

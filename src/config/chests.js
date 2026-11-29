// Kister: tilfældigt indhold med åbne sandsynligheder (i procent – skal summe til 100 pr. kiste).
// kind: gold (beløb mellem min og max) | cosmetic (af en sjældenhed) | gear (udstyr af en sjældenhed)
// Får man noget, man allerede ejer, bliver det til guld (DUPLICATE_GOLD).
export const CHESTS = {
  common: {
    name: 'Træskiste', icon: '📦',
    table: [
      { kind: 'gold', min: 60, max: 120, chance: 60 },
      { kind: 'cosmetic', rarity: 'common', chance: 30 },
      { kind: 'gear', rarity: 'common', chance: 10 },
    ],
  },
  rare: {
    name: 'Jernkiste', icon: '🧰',
    table: [
      { kind: 'gold', min: 150, max: 300, chance: 40 },
      { kind: 'cosmetic', rarity: 'common', chance: 20 },
      { kind: 'cosmetic', rarity: 'rare', chance: 20 },
      { kind: 'gear', rarity: 'common', chance: 12 },
      { kind: 'gear', rarity: 'rare', chance: 8 },
    ],
  },
  epic: {
    name: 'Guldkiste', icon: '🎁',
    table: [
      { kind: 'gold', min: 300, max: 600, chance: 30 },
      { kind: 'cosmetic', rarity: 'rare', chance: 25 },
      { kind: 'cosmetic', rarity: 'epic', chance: 15 },
      { kind: 'cosmetic', rarity: 'legendary', chance: 5 },
      { kind: 'gear', rarity: 'rare', chance: 15 },
      { kind: 'gear', rarity: 'epic', chance: 10 },
    ],
  },
};

export const DUPLICATE_GOLD = { common: 60, rare: 150, epic: 350, legendary: 800 };

/** Hvilken kiste giver hvad. */
export const CHEST_SOURCES = { boss: 'rare', trial: 'rare' }; // kontrakter angiver selv kisten i reward.chest

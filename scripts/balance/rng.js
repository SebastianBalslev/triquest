// Seedet tilfældighed (mulberry32): samme seed giver altid samme talrække.
export function rng(seed) {
  let s = (typeof seed === 'string' ? [...seed].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) : seed) >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.between = (a, b) => a + (b - a) * next();
  next.int = (a, b) => Math.floor(next.between(a, b + 1));
  next.chance = (p) => next() < p;
  next.pick = (list) => list[Math.floor(next() * list.length)];
  return next;
}

/** Afledt seed (fx pr. atlet eller pr. strategi), så delene ikke påvirker hinanden. */
export const subSeed = (seed, label) => `${seed}:${label}`;

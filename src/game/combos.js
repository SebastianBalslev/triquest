// Brick/combo: en cykeltur efterfulgt af et løb, der starter inden for 30 min efter cykelturen sluttede.
import { BRICK } from '../config/game.js';

export function findBricks(activities) {
  const sorted = [...activities].sort((a, b) => a.start - b.start);
  const bricks = [];
  const usedRuns = new Set();
  for (const bike of sorted) {
    if (bike.sport !== 'bike') continue;
    const end = bike.start + (bike.duration || 0) * 1000;
    const run = sorted.find((r) => {
      if (r.sport !== 'run' || usedRuns.has(r.id)) return false;
      const gapMin = (r.start - end) / 60000;
      return gapMin >= BRICK.minGapMin && gapMin <= BRICK.maxGapMin;
    });
    if (run) {
      usedRuns.add(run.id);
      bricks.push({ id: `brick-${bike.id}-${run.id}`, bike, run, gapMin: Math.max(0, Math.round((run.start - end) / 60000)) });
    }
  }
  return bricks;
}

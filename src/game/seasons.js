import { SEASONS } from '../config/seasons.js';
import { DAY, startOfDay } from '../util/date.js';

/** Sæson på et givet tidspunkt ud fra løbsdatoen. Efter løbet (eller uden dato) er man i Base. */
export function seasonFor(t, raceDate) {
  if (!raceDate) return { ...SEASONS.find((s) => s.id === 'base'), weeksToRace: null, daysToRace: null };
  const days = Math.round((startOfDay(raceDate) - startOfDay(t)) / DAY);
  const weeks = days / 7;
  if (days < 0) return { ...SEASONS.find((s) => s.id === 'base'), weeksToRace: weeks, daysToRace: days, afterRace: true };
  const s = SEASONS.find((x) => weeks <= x.maxWeeks);
  return { ...s, weeksToRace: weeks, daysToRace: days };
}

export { SEASONS };

// Løbsdag: prognose, karakterer, Hall of Fame og Ny sæson+. Ren JS.
import { FINALE } from '../config/finale.js';
import { freezeDistrict } from './town.js';
import { RACE_DISTANCES } from '../config/distances.js';
import { DAY, startOfDay } from '../util/date.js';
import { normalizePlayer } from './gear.js';

/** Riegels formel: forventet tid på distancen d2 ud fra tiden t1 på d1. */
export const riegel = (t1, d1, d2, k = FINALE.riegel) => t1 * (d2 / d1) ** k;

/**
 * Prognose for løbet ud fra spillerens data (sek. pr. disciplin).
 * input = { race, cssPace?, rec400?, bike20Kmh?, bikeAvgKmh?, runRecords: [{ meters, sec }] }
 */
export function prognosis({ race, cssPace = null, rec400 = null, bike20Kmh = null, bikeAvgKmh = null, runRecords = [] }) {
  const cfg = FINALE.byDistance[race.id] ?? FINALE.byDistance.olympic;
  const pace100 = cssPace ? cssPace + FINALE.swimOpenWater : rec400 ? rec400 / 4 + 8 : FINALE.defaults.swimPace100;
  const swim = (race.swim / 100) * pace100;
  // Det højeste af to bud: bedste 20 min × distancefaktor eller træningsfart × løbstillæg.
  const fromBest = bike20Kmh ? bike20Kmh * cfg.bikeFactor : 0;
  const fromAvg = bikeAvgKmh ? bikeAvgKmh * cfg.raceBoost : 0;
  const kmh = Math.max(fromBest, fromAvg) || FINALE.defaults.bikeKmh;
  const bike = (race.bike / 1000 / kmh) * 3600;
  // Brug den rekord, der er nærmest løbsdistancen.
  const best = [...runRecords].sort((a, b) => Math.abs(Math.log(a.meters / race.run)) - Math.abs(Math.log(b.meters / race.run)))[0];
  const runBase = best ? riegel(best.sec, best.meters, race.run) : riegel(FINALE.defaults.run5k, 5000, race.run);
  const run = runBase * cfg.runFatigue;
  const total = swim + bike + run + cfg.transitions;
  return {
    swim: Math.round(swim), bike: Math.round(bike), run: Math.round(run), transitions: cfg.transitions, total: Math.round(total),
    basis: {
      swim: cssPace ? 'CSS fra prøvelse' : rec400 ? '400 m-rekord' : 'standardværdi',
      bike: !bike20Kmh && !bikeAvgKmh ? 'standardværdi' : fromBest >= fromAvg ? 'bedste 20 min' : 'træningsfart + løbstillæg',
      run: best ? `rekord på ${best.meters >= 21000 ? 'halvmaraton' : `${best.meters / 1000} km`}` : 'standardværdi',
    },
  };
}

/** Samle prognosens input fra spiltilstanden. */
export function prognosisFromGame(game) {
  const rec = (id) => game.records.board.find((r) => r.def.id === id)?.entry;
  const lastCss = [...game.trials.results].reverse().find((t) => t.derived.cssPace)?.derived.cssPace ?? null;
  const b20 = game.records.all.get('bike-20min:spd');
  const avgSpeeds = game.aerobic.bike.speed.filter((w) => w.value).map((w) => w.value);
  const runRecords = ['run-5k', 'run-10k', 'run-hm'].map((id) => rec(id)).filter((e) => e && e.metric === 'time').map((e) => ({ meters: e.def?.meters ?? { 'run-5k': 5000, 'run-10k': 10000, 'run-hm': 21097 }[e.key], sec: e.value }));
  return prognosis({
    race: game.race, cssPace: lastCss, rec400: rec('swim-400')?.value ?? null,
    bike20Kmh: b20 ? b20.value * 3.6 : null, bikeAvgKmh: avgSpeeds.length ? avgSpeeds.slice(-4).reduce((s, v) => s + v, 0) / Math.min(4, avgSpeeds.length) : null,
    runRecords,
  });
}

/** Karakter for løbet: sluttid i forhold til prognosen. */
export function raceGrade(actual, predicted) {
  const ratio = actual / predicted;
  return { grade: FINALE.raceGrades.find((g) => ratio <= g.max).grade, ratio };
}

/**
 * Karakter for forberedelsen (0–100 point): stabile uger, prøvelser, sund belastning og gennemførte kontrakter.
 * input = { weeks: [{ count }], trials, acwrDays: [{ status }], contracts: { chosen, completed } }
 */
export function prepScore({ weeks = [], trials = 0, acwrDays = [], contractsChosen = 0, contractsCompleted = 0 }) {
  const recent = weeks.slice(-12);
  const steady = recent.length ? recent.filter((w) => w.count >= 3).length / recent.length : 0;
  const known = acwrDays.filter((d) => d.status !== 'unknown');
  const healthy = known.length ? known.filter((d) => d.status === 'green' || d.status === 'yellowLow').length / known.length : 0.5;
  const trialScore = Math.min(1, trials / 3);
  const contractScore = contractsChosen ? contractsCompleted / contractsChosen : 0.5;
  const score = Math.round(steady * 45 + healthy * 25 + trialScore * 15 + contractScore * 15);
  return { score, grade: FINALE.prepGrades.find((g) => score >= g.min).grade, parts: { steady, healthy, trialScore, contractScore } };
}

export function prepFromGame(game) {
  return prepScore({
    weeks: game.weekly, trials: game.trials.results.length, acwrDays: game.load.series,
    contractsChosen: game.contracts.history.length, contractsCompleted: game.contracts.completed.length,
  });
}

/** Er det tid til finalen? På løbsdagen og op til 14 dage efter – indtil løbet er registreret. */
export function finaleState(game, player) {
  if (game.raceDate == null) return { active: false };
  const p = normalizePlayer(player);
  const day = startOfDay(game.raceDate);
  const done = p.races.find((r) => startOfDay(r.raceDate) === day);
  const today = startOfDay(game.now);
  const active = !done && today >= day && today <= day + FINALE.afterRaceDays * DAY;
  return { active, done: done ?? null, raceDay: today === day, awaitingNewSeason: Boolean(done) && !p.races.some((r) => r.raceDate > done.raceDate) && today >= day };
}

/** Parse "1:02:03", "62:03" eller "3723" til sekunder. */
export function parseClock(s) {
  if (s == null) return null;
  const parts = String(s).trim().replace(',', '.').split(':').map(Number);
  if (!parts.length || parts.some((x) => !Number.isFinite(x) || x < 0)) return null;
  const sec = parts.reduce((acc, x) => acc * 60 + x, 0);
  return sec > 0 ? Math.round(sec) : null;
}

/** Gem løbet i Hall of Fame. */
export function recordRace(player, { raceDate, distance, finish, splits = {}, prognosis: prog, prep }, now) {
  const p = normalizePlayer(player);
  if (!finish || finish <= 0) throw new Error('Indtast din sluttid, fx 2:45:30');
  if (p.races.some((r) => startOfDay(r.raceDate) === startOfDay(raceDate))) throw new Error('Løbet er allerede registreret');
  const g = raceGrade(finish, prog.total);
  const race = { raceDate, distance, finish, splits, prognosis: prog.total, ratio: Math.round(g.ratio * 1000) / 1000, grade: g.grade, prepGrade: prep.grade, prepScore: prep.score, at: now, prestige: p.prestige };
  return { player: { ...p, races: [...p.races, race] }, race };
}

/**
 * Det, der overføres til næste sæson: samlet XP, optjent guld (uden kisteguld, som altid regnes fra spilleren),
 * optjente badges og uåbnede kister. Ved Ny sæson+ nulstilles startdatoen, så alle gamle ture bliver forhistorie –
 * derfor gemmes resultaterne her, så niveau, guld og badges beholdes.
 */
export function carryFromGame(game, now) {
  const chestGoldSum = (game.gold.ledger ?? []).filter((l) => l.kind === 'chest').reduce((s, l) => s + l.amount, 0);
  return {
    xp: game.points.total,
    goldEarned: game.gold.earned - chestGoldSum,
    badges: game.badges.filter((b) => b.earned).map((b) => ({ id: b.id, at: b.at })),
    chests: game.chests.unopened.map(({ opened, carried, ...c }) => c),
    materials: { ...(game.materials?.earned ?? {}) },
    areas: (game.areas?.list ?? []).filter((a) => a.unlocked).map((a) => a.area.id),
    // Byen beholdes: alle kvarterer gemmes, og den nye sæson bygger et nyt
    town: game.town ? [...game.town.districts.slice(0, -1), freezeDistrict(game.town.current)] : [],
    mastery: Object.fromEntries(Object.entries(game.mastery ?? {}).map(([k, m]) => [k, m.xp])),
    at: now,
  };
}

/**
 * Ny sæson+: nyt mål og ny dato. Niveau, guld, badges, kosmetik og titler beholdes (via carry), startdatoen
 * nulstilles til i dag, og en prestige-stjerne lægges til (bosserne får +10 % HP pr. stjerne).
 */
export function newSeasonPlus(player, settings, { raceDistance, raceDate }, now, carry = null) {
  const p = normalizePlayer(player);
  if (!RACE_DISTANCES[raceDistance]) throw new Error('Vælg en distance');
  if (!raceDate || startOfDay(raceDate) <= startOfDay(now)) throw new Error('Løbsdatoen skal ligge i fremtiden');
  return {
    player: { ...p, prestige: (p.prestige ?? 0) + 1, carry: carry ?? p.carry },
    settings: { ...settings, raceDistance, raceDate, createdAt: now },
  };
}

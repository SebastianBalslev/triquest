// Syntetiske atleter til balance-simuleringen. Seedet tilfældighed: samme profil + seed = samme aktiviteter.
// Aktiviteterne bygges med spillets egne funktioner (makeActivity og summarizeStream), så de ligner rigtige
// importerede ture med dataserier: puls, fart, distance, højde, watt og kadence (hvor relevant), GPS og temperatur.
import { makeActivity } from '../../src/data/importers/normalize.js';
import { summarizeStream } from '../../src/game/streams.js';
import { STREAMS } from '../../src/config/streams.js';
import { rng, subSeed } from './rng.js';

const DAY = 86400000;
const WEEK = 7 * DAY;

/**
 * Profiler som data – tilføj et objekt for at lave en ny spillertype.
 * hours: timer pr. uge [min, maks] · share: fordeling af tiden · power: wattmåler · skipWeek: chance for at springe en uge over
 * bricksPerMonth · hardShare: andel af pas med intervaller/tempo · trialRate: chance for at gennemføre en test i prøvelsesugen
 * pattern: 'steady' | 'erratic' (skiftevis meget og intet) · injury: { week, weeks } skadespause
 * prehistoryWeeks: træning før spilstartdatoen (veteranen) · fitness: fart (m/s) og FTP · early: andel af pas før kl. 7
 */
export const PROFILES = [
  {
    id: 'nybegynder', name: 'Nybegynder', race: 'sprint', hours: [3, 4], share: { swim: 0.2, bike: 0.4, run: 0.4 },
    power: false, skipWeek: 0.18, bricksPerMonth: 0.3, hardShare: 0.12, trialRate: 0.35, pattern: 'steady',
    fitness: { run: 2.6, bike: 6.8, swim: 0.75, ftp: 150 }, maxHr: 192, restHr: 62, early: 0.05, openWater: 0.3,
  },
  {
    id: 'motionist', name: 'Motionist', race: 'half', hours: [6, 9], share: { swim: 0.18, bike: 0.5, run: 0.32 },
    power: false, skipWeek: 0.03, bricksPerMonth: 2, hardShare: 0.25, trialRate: 0.7, pattern: 'steady',
    fitness: { run: 3.0, bike: 8.0, swim: 0.9, ftp: 220 }, maxHr: 186, restHr: 52, early: 0.2, openWater: 0.6,
  },
  {
    id: 'elite', name: 'Elite', race: 'full', hours: [12, 18], share: { swim: 0.2, bike: 0.52, run: 0.28 },
    power: true, skipWeek: 0, bricksPerMonth: 4, hardShare: 0.38, trialRate: 1, pattern: 'steady',
    fitness: { run: 3.6, bike: 9.4, swim: 1.15, ftp: 310 }, maxHr: 184, restHr: 44, early: 0.35, openWater: 0.9,
  },
  {
    id: 'ujaevn', name: 'Ujævn', race: 'half', hours: [5, 9], share: { swim: 0.18, bike: 0.47, run: 0.35 },
    power: false, skipWeek: 0.05, bricksPerMonth: 1, hardShare: 0.3, trialRate: 0.5, pattern: 'erratic', injury: { week: 24, weeks: 4 },
    fitness: { run: 3.0, bike: 7.8, swim: 0.88, ftp: 210 }, maxHr: 188, restHr: 54, early: 0.1, openWater: 0.5,
  },
  {
    id: 'veteran', name: 'Veteran', race: 'half', hours: [6, 9], share: { swim: 0.18, bike: 0.5, run: 0.32 },
    power: false, skipWeek: 0.03, bricksPerMonth: 2, hardShare: 0.25, trialRate: 0.7, pattern: 'steady', prehistoryWeeks: 104,
    fitness: { run: 3.05, bike: 8.1, swim: 0.92, ftp: 230 }, maxHr: 185, restHr: 50, early: 0.2, openWater: 0.6,
  },
];

export const profileById = (id) => PROFILES.find((p) => p.id === id);

// Havtemperatur i Danmark pr. måned (ca.) og generiske startpunkter (ingen rigtige adresser).
const SEA_TEMP = [3, 2.5, 3, 5, 9, 14, 17, 18, 15, 12, 8, 5];
const PLACES = [{ lat: 56.1572, lon: 10.2107 }, { lat: 56.1309, lon: 10.1962 }, { lat: 56.8030, lon: 9.8390 }, { lat: 56.1230, lon: 9.6010 }];
const HARBOUR = { lat: 56.1505, lon: 10.229 };

/** Simulationens faste startdato (mandag), så kørsler kan sammenlignes. Lokal tid som i appen. */
export function simStart(year = 2026) {
  const d = new Date(year, 0, 5, 0, 0, 0, 0); // mandag 5. januar 2026
  return d.getTime();
}

/** Periodisering: fase og volumenfaktor ud fra uger til løbet. */
export function phaseFor(weeksToRace, week) {
  const recovery = week % 4 === 3;
  if (weeksToRace <= 0) return { phase: 'race', vol: 0.35, recovery: false };
  if (weeksToRace <= 2) return { phase: 'taper', vol: 0.55, recovery: false };
  if (weeksToRace <= 6) return { phase: 'peak', vol: recovery ? 0.8 : 1.15, recovery };
  if (weeksToRace <= 14) return { phase: 'build', vol: recovery ? 0.75 : 1.1, recovery };
  return { phase: 'base', vol: recovery ? 0.7 : 1.0, recovery };
}

/** Byg en dataserie (5 sek. pr. punkt) ud fra segmenter [{ sec, hrPct, speed, pwr }]. */
function buildStream(r, p, { segments, drift = 0, route = null, ascent = 0, power = false, cadence = null, temp = null, hr = true }) {
  const dt = STREAMS.intervalSec;
  const duration = segments.reduce((s, x) => s + x.sec, 0);
  const n = Math.max(4, Math.round(duration / dt));
  const st = { t: [], spd: [], dist: [], alt: [] };
  if (hr) st.hr = [];
  if (power) st.pwr = [];
  if (cadence) st.cad = [];
  if (temp != null) st.temp = [];
  if (route) { st.lat = []; st.lon = []; }
  const segAt = (sec) => { let acc = 0; for (const s of segments) { acc += s.sec; if (sec < acc) return s; } return segments.at(-1); };
  const lap = route?.length ?? 1;
  const radius = lap / (2 * Math.PI);
  let dist = 0;
  for (let i = 0; i < n; i++) {
    const sec = i * dt;
    const seg = segAt(sec);
    const warm = Math.min(1, sec / 480);
    const speed = Math.max(0, seg.speed * (0.94 + r() * 0.12));
    dist += speed * dt;
    st.t.push(sec);
    if (hr) st.hr.push(Math.round(seg.hrPct * p.maxHr * (0.86 + 0.14 * warm) + drift * (sec / duration) + (r() - 0.5) * 4));
    st.spd.push(Math.round(speed * 100) / 100);
    st.dist.push(Math.round(dist * 10) / 10);
    st.alt.push(Math.round((20 + ascent * 0.25 * (Math.sin(sec / 600) + Math.sin(sec / 173) * 0.4)) * 10) / 10);
    if (power) st.pwr.push(Math.max(0, Math.round((seg.pwr ?? p.fitness.ftp * 0.65) * (0.9 + r() * 0.2))));
    if (cadence) st.cad.push(Math.round(cadence + (r() - 0.5) * 8));
    if (temp != null) st.temp.push(temp);
    if (route) {
      const f = (dist % lap) / lap;
      const a = route.heading + f * Math.PI * 2;
      const rr = radius * (1 + 0.15 * Math.sin(f * Math.PI * 6));
      const dx = rr * (Math.cos(a) - Math.cos(route.heading));
      const dy = rr * (Math.sin(a) - Math.sin(route.heading));
      st.lat.push(Math.round((route.start.lat + dy / 111320) * 1e6) / 1e6);
      st.lon.push(Math.round((route.start.lon + dx / (111320 * Math.cos((route.start.lat * Math.PI) / 180))) * 1e6) / 1e6);
    }
  }
  return st;
}

const mean = (a) => { const v = a.filter((x) => x != null); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : null; };

/**
 * Lav en atlets aktiviteter. Returnerer { profile, activities, settings, start, raceDate, gameStart, weeks }.
 * Dataserierne bruges kun til at lave resuméet (som ved import) og gemmes ikke, så hukommelsen holdes nede.
 */
export function generateAthlete(profile, { seed = 1, weeks = 52, start = simStart() } = {}) {
  const r = rng(subSeed(seed, profile.id));
  const raceDate = start + (weeks - 1) * WEEK + 6 * DAY + 8 * 3600000; // søndag i sidste uge kl. 8
  const preWeeks = profile.prehistoryWeeks ?? 0;
  const out = [];
  let n = 0;
  const at = (day, h, m = 0) => { const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); };
  const routeFor = (sport) => {
    const v = r.int(0, 2);
    const lens = { run: [6000, 9000, 12000], bike: [25000, 40000, 60000], swim: [1500, 1500, 1500] }[sport];
    return { start: sport === 'swim' ? HARBOUR : PLACES[(v + sport.length) % PLACES.length], heading: v * 2.1, length: lens[v] };
  };
  const add = (fields, spec) => {
    const stream = buildStream(r, profile, spec);
    const a = makeActivity({
      source: 'balance', id: `${profile.id}-${++n}`, ...fields,
      duration: stream.t.at(-1) + STREAMS.intervalSec,
      distance: Math.round(stream.dist.at(-1)),
      avgHr: stream.hr ? Math.round(mean(stream.hr)) : null,
      maxHr: stream.hr ? Math.max(...stream.hr) : null,
    });
    stream.start = a.start;
    a.summary = summarizeStream(stream, a);
    a.streamStatus = 'ok';
    out.push(a);
    return a;
  };

  for (let w = -preWeeks; w < weeks; w++) {
    const mon = start + w * WEEK;
    const weeksToRace = Math.round((raceDate - mon) / WEEK);
    const { phase, vol, recovery } = phaseFor(weeksToRace, w);
    const month = new Date(mon + 3 * DAY).getMonth();
    const form = 1 + Math.max(0, w + preWeeks) * (profile.prehistoryWeeks ? 0.002 : 0.004);
    // Hvor meget træner atleten i denne uge?
    let hours = r.between(profile.hours[0], profile.hours[1]) * vol;
    if (r.chance(profile.skipWeek)) hours = 0;
    if (profile.pattern === 'erratic') hours *= Math.floor(w / 2) % 2 === 0 ? 1.5 : r.chance(0.5) ? 0 : 0.25;
    if (profile.injury && w >= profile.injury.week && w < profile.injury.week + profile.injury.weeks) hours = 0;
    if (hours <= 0) continue;

    const trialWeek = w >= 0 && (w + 1) % 6 === 0 && phase !== 'taper' && phase !== 'race';
    const minutes = { swim: hours * 60 * profile.share.swim, bike: hours * 60 * profile.share.bike, run: hours * 60 * profile.share.run };
    const days = [0, 1, 2, 3, 4, 5, 6];
    const time = () => (r.chance(profile.early) ? [r.int(5, 6), r.pick([0, 15, 30, 45])] : r.chance(0.6) ? [r.int(16, 19), r.pick([0, 15, 30])] : [r.int(8, 11), 0]);
    const day = (d) => mon + d * DAY;
    const hard = () => !recovery && r.chance(profile.hardShare);
    const bricks = r.chance(Math.min(1, profile.bricksPerMonth / 4.3)) && phase !== 'race';
    const sea = SEA_TEMP[month];
    const f = profile.fitness;

    const run = (d, min, kind = 'easy', opts = {}) => {
      const [h, m] = opts.time ?? time();
      let segments;
      if (kind === 'test5k') segments = [{ sec: 720, hrPct: 0.68, speed: f.run * 0.9 * form }, { sec: 5000 / (f.run * 1.25 * form), hrPct: 0.93, speed: f.run * 1.25 * form }, { sec: 600, hrPct: 0.65, speed: f.run * 0.85 }];
      else if (kind === 'interval') { segments = [{ sec: 600, hrPct: 0.68, speed: f.run * form }]; for (let k = 0; k < 5; k++) segments.push({ sec: 240, hrPct: 0.91, speed: f.run * 1.3 * form }, { sec: 120, hrPct: 0.72, speed: f.run * 0.85 }); segments.push({ sec: Math.max(300, min * 60 - 2400), hrPct: 0.67, speed: f.run * form }); }
      else segments = [{ sec: Math.max(900, min * 60), hrPct: kind === 'tempo' ? 0.86 : kind === 'brick' ? 0.78 : 0.7, speed: f.run * (kind === 'tempo' ? 1.15 : 1) * form * (opts.trail ? 0.88 : 1) }];
      return add({ sport: 'run', subSport: opts.trail ? 'trail' : 'road', start: opts.start ?? at(day(d), h, m), ascent: Math.round(opts.trail ? r.between(150, 350) : r.between(20, 120)), name: kind === 'test5k' ? 'Prøvelse: 5 km på tid' : 'Løb' },
        { segments, drift: min >= 60 ? 6 : 2, route: routeFor('run'), ascent: opts.trail ? 300 : 60, cadence: profile.id === 'nybegynder' ? 158 : 172 });
    };
    const bike = (d, min, kind = 'easy', opts = {}) => {
      const [h, m] = opts.time ?? time();
      const indoor = opts.indoor ?? ([0, 1, 2, 10, 11].includes(month) ? r.chance(0.6) : r.chance(0.1));
      let segments;
      if (kind === 'ftp') segments = [{ sec: 900, hrPct: 0.66, speed: f.bike, pwr: f.ftp * 0.6 }, { sec: 1200, hrPct: 0.89, speed: f.bike * 1.3, pwr: f.ftp * 1.05 * form }, { sec: 600, hrPct: 0.64, speed: f.bike, pwr: f.ftp * 0.5 }];
      else if (kind === 'interval') segments = [{ sec: 600, hrPct: 0.65, speed: f.bike, pwr: f.ftp * 0.6 }, { sec: Math.max(900, min * 60 - 900), hrPct: 0.85, speed: f.bike * 1.18 * form, pwr: f.ftp * 0.95 * form }, { sec: 300, hrPct: 0.62, speed: f.bike * 0.9, pwr: f.ftp * 0.5 }];
      else segments = [{ sec: Math.max(1200, min * 60), hrPct: 0.67, speed: f.bike * form, pwr: f.ftp * 0.68 * form }];
      const climb = indoor ? 0 : Math.round(r.between(4, 12) * (segments.reduce((s, x) => s + x.sec * x.speed, 0) / 1000));
      return add({ sport: 'bike', subSport: indoor ? 'indoor' : r.chance(0.12) ? 'gravel' : 'road', start: opts.start ?? at(day(d), h, m), ascent: climb, name: kind === 'ftp' ? 'Prøvelse: 20 min FTP' : 'Cykel' },
        { segments, drift: min >= 60 ? 5 : 2, route: indoor ? null : routeFor('bike'), ascent: climb, power: profile.power || (indoor && r.chance(0.7)), cadence: indoor || profile.power ? 88 : null });
    };
    const swim = (d, meters, kind = 'easy') => {
      const [h, m] = time();
      const open = kind !== 'css' && month >= 4 && month <= 8 && r.chance(profile.openWater);
      const winterDip = !open && kind === 'easy' && [0, 1, 11].includes(month) && r.chance(profile.openWater * 0.15);
      let segments;
      if (kind === 'css') { const v4 = f.swim * 1.12 * form, v2 = f.swim * 1.2 * form; segments = [{ sec: 300 / (f.swim * 0.95), hrPct: 0.62, speed: f.swim * 0.95 }, { sec: 400 / v4, hrPct: 0.86, speed: v4 }, { sec: 180, hrPct: 0.6, speed: 0 }, { sec: 200 / v2, hrPct: 0.88, speed: v2 }, { sec: 200 / (f.swim * 0.9), hrPct: 0.6, speed: f.swim * 0.9 }]; }
      else { const v = f.swim * (open ? 0.92 : 1) * form; const dist = winterDip ? 300 : meters; segments = [{ sec: dist / v, hrPct: open ? 0.62 : 0.68, speed: v }]; }
      const temp = open || winterDip ? Math.round((sea + r.between(-1, 1)) * 10) / 10 : null;
      return add({ sport: 'swim', subSport: open || winterDip ? 'openwater' : 'pool', start: at(day(d), h, m), ascent: null, waterTemp: temp ?? 27, name: kind === 'css' ? 'Prøvelse: 400 + 200 m' : 'Svøm' },
        { segments, route: open || winterDip ? routeFor('swim') : null, temp, hr: true });
    };

    // Prøvelsesuge: testene køres tidligt i ugen (hvis atleten tager dem).
    if (trialWeek && r.chance(profile.trialRate)) { run(1, 0, 'test5k'); minutes.run -= 30; }
    if (trialWeek && r.chance(profile.trialRate)) { swim(0, 1300, 'css'); minutes.swim -= 30; }
    if (trialWeek && r.chance(profile.trialRate)) { bike(2, 0, 'ftp', { indoor: true }); minutes.bike -= 45; }

    // Fordel resten af minutterne på pas (lange pas i weekenden).
    const plan = (sport, total, sessionMin) => {
      const k = Math.max(total > 15 ? 1 : 0, Math.round(total / sessionMin));
      return Array.from({ length: k }, (_, i) => (i === 0 && k > 1 ? total * 0.4 : total * (k > 1 ? 0.6 / (k - 1) : 1)));
    };
    const used = new Set();
    const freeDay = (prefer) => { const d = prefer.find((x) => !used.has(`${x}`)) ?? r.pick(days); used.add(`${d}`); return d; };
    let brickDone = false;
    for (const min of plan('bike', minutes.bike, 75)) {
      const long = min > 80;
      const d = long ? freeDay([5, 6]) : freeDay([2, 4, 1]);
      const ride = bike(d, min, !long && hard() ? 'interval' : 'easy', { indoor: long ? false : undefined });
      if (long && bricks && !brickDone && phase !== 'base') {
        brickDone = true;
        run(d, Math.max(15, Math.min(35, minutes.run * 0.25)), 'brick', { start: ride.start + ride.duration * 1000 + r.int(3, 12) * 60000 });
        minutes.run *= 0.75;
      }
    }
    used.clear();
    for (const min of plan('run', minutes.run, 45)) {
      const long = min > 55;
      const d = long ? freeDay([6, 0]) : freeDay([1, 3, 4]);
      run(d, min, !long && hard() ? r.pick(['interval', 'tempo']) : 'easy', { trail: long && r.chance(0.3) });
    }
    used.clear();
    for (const min of plan('swim', minutes.swim, 45)) swim(freeDay([0, 3, 5]), Math.max(600, Math.round((min * 60 * f.swim) / 100) * 100));
  }
  out.sort((a, b) => a.start - b.start);
  return {
    profile, activities: out, start, raceDate, gameStart: start, weeks,
    settings: { raceDistance: profile.race, raceDate, maxHr: profile.maxHr, restHr: profile.restHr, playerName: profile.name, createdAt: start, startDateV: 1 },
  };
}

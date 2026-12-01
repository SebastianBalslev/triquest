// Eksempeldata: ~10 realistiske triatlonuger frem til "nu", så appen kan prøves uden egne filer.
// Genereres deterministisk (samme frø), men datoerne følger altid dags dato.
// Hver aktivitet har en dataserie (puls, fart, distance, watt, kadence, højde, temperatur og GPS-rute).
import { makeActivity } from './importers/normalize.js';
import { startOfWeek, addDays } from '../util/date.js';
import { STREAMS } from '../config/streams.js';

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_HR = 188;
const REST_HR = 48;
// Havtemperatur i Danmark pr. måned (ca.)
const SEA_TEMP = [3, 2.5, 3, 5, 13, 16, 18, 19, 16, 12, 8, 5]; // kun informativ – vises på åbent vand-ture
const OPEN_WATER_MONTHS = [4, 5, 6, 7, 8]; // maj–september
// Generiske udgangspunkter (ingen rigtige adresser).
const PLACES = {
  by: { lat: 56.1572, lon: 10.2107 }, // Aarhus midtby
  skov: { lat: 56.1309, lon: 10.1962 }, // Marselisborgskovene
  havn: { lat: 56.1505, lon: 10.2290 }, // ved bugten
  rold: { lat: 56.8030, lon: 9.8390 }, // Rold Skov
  guden: { lat: 56.1230, lon: 9.6010 }, // Gudenådalen
};

/**
 * Byg en dataserie. segments = [{ sec, hrPct, speed (m/s), pwr? }] beskriver turens forløb.
 * route: { start: {lat, lon}, shape: 'loop'|'outback'|null }.
 */
function buildStream(r, { duration, segments, avgHr, drift = 0, route = null, ascent = 0, power = false, cadence = null, temp = null }) {
  const dt = STREAMS.intervalSec;
  const n = Math.max(2, Math.round(duration / dt));
  const st = { t: [], hr: [], spd: [], dist: [], alt: [] };
  if (power) st.pwr = [];
  if (cadence) st.cad = [];
  if (temp != null) st.temp = [];
  if (route) { st.lat = []; st.lon = []; }
  const segAt = (sec) => { let acc = 0; for (const s of segments) { acc += s.sec; if (sec < acc) return s; } return segments.at(-1); };
  let dist = 0;
  // Rute: en sløjfe, der vender hjem igen, eller ud-og-tilbage.
  const totalDist = segments.reduce((s, x) => s + x.sec * x.speed, 0);
  // Fast rute: samme sløjfe hver gang (længere ture løber flere omgange).
  const lap = route?.length ?? totalDist;
  const radius = route?.shape === 'loop' ? lap / (2 * Math.PI) : 0;
  const heading0 = route?.heading ?? r() * Math.PI * 2;
  const wobble = route?.wobble ?? 0.2;
  for (let i = 0; i < n; i++) {
    const sec = i * dt;
    const seg = segAt(sec);
    const warm = Math.min(1, sec / 480);
    const hrTarget = (seg.hrPct * MAX_HR) * (0.86 + 0.14 * warm) + drift * (sec / duration) + (r() - 0.5) * 4;
    const speed = Math.max(0, seg.speed * (0.94 + r() * 0.12));
    dist += speed * dt;
    st.t.push(sec);
    st.hr.push(avgHr === null ? null : Math.round(hrTarget));
    st.spd.push(Math.round(speed * 100) / 100);
    st.dist.push(Math.round(dist * 10) / 10);
    st.alt.push(Math.round((20 + ascent * 0.25 * (Math.sin(sec / 600) + Math.sin(sec / 173) * 0.4)) * 10) / 10);
    if (power) st.pwr.push(Math.max(0, Math.round((seg.pwr ?? 180) * (0.9 + r() * 0.2))));
    if (cadence) st.cad.push(Math.round(cadence + (r() - 0.5) * 8));
    if (temp != null) st.temp.push(temp);
    if (route) {
      let dx; let dy; // meter øst/nord fra start
      if (route.shape === 'loop') {
        const f = (dist % lap) / lap;
        const a = heading0 + f * Math.PI * 2;
        const rr = radius * (1 + wobble * Math.sin(f * Math.PI * 6));
        dx = rr * (Math.cos(a) - Math.cos(heading0));
        dy = rr * (Math.sin(a) - Math.sin(heading0));
      } else {
        const f = (dist % lap) / lap;
        const along = (f < 0.5 ? f : 1 - f) * lap;
        dx = along * Math.cos(heading0) + Math.sin(along / 150) * 30;
        dy = along * Math.sin(heading0);
      }
      st.lat.push(Math.round((route.start.lat + dy / 111320) * 1e6) / 1e6);
      st.lon.push(Math.round((route.start.lon + dx / (111320 * Math.cos((route.start.lat * Math.PI) / 180))) * 1e6) / 1e6);
    }
  }
  return st;
}

const mean = (a) => a.filter((x) => x != null).reduce((s, x, _, arr) => s + x / arr.length, 0);

export function generateSampleActivities(now = Date.now(), weeks = 10) {
  const r = rng(2027);
  const between = (a, b) => a + (b - a) * r();
  const out = [];
  // Hvert sted har 3 faste ruter, som gentages (som rigtige atleter gør).
  const LAPS = { run: [6000, 9000, 12000], bike: [25000, 40000, 60000], swim: [1500, 1500, 1500] };
  const routeFor = (place, sport, shape = 'loop') => {
    const v = Math.floor(r() * 3);
    return { start: PLACES[place], shape, heading: (v * 2.1 + place.length) % (Math.PI * 2), length: LAPS[sport][v], wobble: 0.12 + v * 0.06 };
  };
  const at = (day, h, m) => { const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); };

  const add = (o, streamSpec) => {
    const stream = streamSpec ? buildStream(r, streamSpec) : null;
    const a = makeActivity({
      source: 'eksempel', ...o, id: `eks-${o.sport}-${Math.round(o.start / 1000)}`,
      duration: stream ? stream.t.at(-1) + STREAMS.intervalSec : o.duration,
      distance: stream ? Math.round(stream.dist.at(-1)) : o.distance,
      avgHr: stream?.hr ? Math.round(mean(stream.hr)) : o.avgHr,
      maxHr: stream?.hr ? Math.max(...stream.hr) : o.maxHr,
    });
    if (stream) { stream.start = a.start; stream.id = a.id; a.stream = stream; }
    out.push(a);
    return a;
  };

  // Formen forbedres gradvist: hurtigere ved samme puls og mindre pulsdrift.
  // Dagsformen svinger (søvn, vejr, træthed) – testene køres udhvilet uden udsving.
  const form = (w, test = false) => (1 + w * 0.008) * (test ? 1 : 0.95 + r() * 0.06);
  const driftFor = (w, min) => (min >= 60 ? Math.max(3, 15 - w * 1.2) : 2); // pulsstigning (slag/min) over turen

  const run = (w, start, min, kind, name, { place = 'by', ascent = between(20, 90), sub = 'road', drift } = {}) => {
    const f = form(w, kind === 'test5k');
    let segments;
    if (kind === 'interval') {
      segments = [{ sec: 600, hrPct: 0.68, speed: 2.9 * f }];
      for (let k = 0; k < 6; k++) segments.push({ sec: 240, hrPct: 0.9, speed: 4.1 * f }, { sec: 120, hrPct: 0.72, speed: 2.6 * f });
      segments.push({ sec: Math.max(300, min * 60 - 600 - 6 * 360), hrPct: 0.66, speed: 2.8 * f });
    } else if (kind === 'test5k') {
      segments = [{ sec: 720, hrPct: 0.68, speed: 2.9 * f }, { sec: 5000 / (3.75 * f), hrPct: 0.93, speed: 3.75 * f }, { sec: 600, hrPct: 0.65, speed: 2.7 * f }];
    } else {
      const pct = kind === 'tempo' ? 0.86 : kind === 'brick' ? 0.76 : 0.69;
      const spd = (kind === 'tempo' ? 3.45 : kind === 'brick' ? 3.15 : 2.85) * f * (sub === 'trail' ? 0.88 : 1);
      segments = [{ sec: min * 60, hrPct: pct, speed: spd }];
    }
    const duration = segments.reduce((s, x) => s + x.sec, 0);
    return add({ sport: 'run', subSport: sub, start, ascent: Math.round(ascent), name, rawType: null },
      { duration, segments, avgHr: true, drift: drift ?? driftFor(w, duration / 60), route: routeFor(place, 'run'), ascent, cadence: 172 });
  };

  const bike = (w, start, min, kind, name, { place = 'by', ascent = 0, sub = 'road' } = {}) => {
    const f = form(w, kind === 'ftp');
    const indoor = sub === 'indoor';
    const hasPower = indoor || w >= 4; // wattmåler på landevejscyklen fra uge 4
    let segments;
    if (kind === 'ftp') {
      const p20 = 228 + w * 3;
      segments = [{ sec: 900, hrPct: 0.66, speed: 8.5, pwr: 150 }, { sec: 1200, hrPct: 0.88, speed: 10.4, pwr: p20 }, { sec: 600, hrPct: 0.64, speed: 8, pwr: 130 }];
    } else if (kind === 'sweetspot') {
      segments = [{ sec: 600, hrPct: 0.65, speed: 8.4 * f, pwr: 150 }, { sec: Math.max(600, min * 60 - 900), hrPct: 0.8, speed: 9.4 * f, pwr: 205 + w * 2 }, { sec: 300, hrPct: 0.62, speed: 8 * f, pwr: 120 }];
    } else {
      const pct = kind === 'hard' ? 0.84 : 0.66;
      segments = [{ sec: min * 60, hrPct: pct, speed: (kind === 'hard' ? 9.2 : 7.7) * f, pwr: kind === 'hard' ? 230 : 165 + w * 2 }];
    }
    const duration = segments.reduce((s, x) => s + x.sec, 0);
    return add({ sport: 'bike', subSport: sub, start, ascent: indoor ? 0 : Math.round(ascent), name },
      { duration, segments, avgHr: true, drift: driftFor(w, duration / 60) * 0.8, route: indoor ? null : routeFor(place, 'bike'), ascent: indoor ? 0 : ascent, power: hasPower, cadence: 88 });
  };

  const swim = (w, start, meters, name, { open = false, temp = null, withHr = true, kind = 'easy' } = {}) => {
    const f = form(w, kind === 'css') ** 0.6;
    let segments;
    if (kind === 'css') {
      // 300 m opvarmning, 400 m test, 3 min pause, 200 m test, 200 m nedsvømning
      const v400 = 1.18 * f; const v200 = 1.27 * f;
      segments = [{ sec: 300 / 0.95, hrPct: 0.62, speed: 0.95 }, { sec: 400 / v400, hrPct: 0.86, speed: v400 }, { sec: 180, hrPct: 0.6, speed: 0 },
        { sec: 200 / v200, hrPct: 0.88, speed: v200 }, { sec: 200 / 0.9, hrPct: 0.6, speed: 0.9 }];
    } else {
      const v = (open ? 0.82 : 0.9) * f;
      segments = [{ sec: meters / v, hrPct: open ? 0.6 : 0.68, speed: v }];
    }
    const duration = segments.reduce((s, x) => s + x.sec, 0);
    return add({ sport: 'swim', subSport: open ? 'openwater' : 'pool', start, ascent: null, waterTemp: open ? temp : (withHr ? 27 : null), name },
      { duration, segments, avgHr: withHr ? true : null, route: open ? routeFor('havn', 'swim', 'outback') : null, temp: open ? temp : null });
  };

  const firstWeek = startOfWeek(now) - weeks * 7 * 86400000;
  for (let w = 0; w <= weeks; w++) {
    const mon = startOfWeek(firstWeek + w * 7 * 86400000 + 3 * 86400000);
    const day = (i) => addDays(mon, i);
    const recovery = w % 4 === 3; // hver 4. uge er en restitutionsuge
    const testWeek = w === 0 || w === 5; // basistest i uge 0 og prøvelsesuge i uge 5 (6. uge)
    const vol = recovery ? 0.65 : 1 + w * 0.025;
    const month = new Date(day(3)).getMonth();
    const sea = SEA_TEMP[month];

    // Mandag: bassin (nogle gange uden puls, som en ældre urmodel i vand) – i testuger 400+200 m-test
    if (testWeek) swim(w, at(day(0), 18, 15), 1300, w === 0 ? 'Svømmetest 400 + 200 m' : 'Prøvelse: 400 + 200 m', { kind: 'css' });
    else swim(w, at(day(0), 18, 15), Math.round(2000 * vol / 100) * 100, 'Bassin – teknik', { withHr: w % 2 === 0 });
    // Tirsdag: morgenintervaller på løb (før kl. 6 → Morgenfugl) – i testuger 5 km på tid
    if (testWeek) run(w, at(day(1), 5, 40), 0, 'test5k', w === 0 ? '5 km-test' : 'Prøvelse: 5 km på tid', { ascent: 25 });
    else run(w, at(day(1), 5, 40), 50 * vol, recovery ? 'easy' : 'interval', recovery ? 'Rolig morgentur' : 'Intervaller 6 × 4 min');
    // Onsdag: hometrainer – i testuger 20 min FTP-test
    if (testWeek) bike(w, at(day(2), 18, 30), 0, 'ftp', w === 0 ? 'FTP-test 20 min' : 'Prøvelse: 20 min FTP', { sub: 'indoor' });
    else bike(w, at(day(2), 18, 30), 70 * vol, recovery ? 'easy' : 'sweetspot', recovery ? 'Zwift – let' : 'Sweet spot på hometraineren', { sub: 'indoor' });
    // Torsdag: svøm + rolig løbetur
    swim(w, at(day(3), 6, 30), Math.round(2400 * vol / 100) * 100, 'Morgensvøm 400’ere');
    if (w === 8) run(w, at(day(3), 17, 30), 45, 'tempo', 'Tærskelløb – igen');
    else if (!recovery) run(w, at(day(3), 17, 30), 40, 'easy', 'Rolig restitutionsløb', { place: 'skov' });
    // Fredag: hvile (eller styrke)
    if (w % 2 === 1) add({ sport: 'other', start: at(day(4), 17, 0), duration: 40 * 60, distance: 0, avgHr: 105, maxHr: 135, name: 'Styrketræning', rawType: 'Styrketræning' });
    // Lørdag: lang tur, ofte med brick
    const climb = w === 6 ? 1180 : between(250, 700);
    const rideMin = (recovery ? 110 : 150 + w * 8) * (w === 6 ? 1.2 : 1);
    const rideStart = at(day(5), 9, 0);
    const ride = bike(w, rideStart, rideMin, 'easy', w === 6 ? 'Bakkeræs i Gudenådalen' : 'Lang tur', { ascent: climb, place: w === 6 ? 'guden' : 'by' });
    if (!recovery && w % 2 === 0) {
      run(w, ride.start + ride.duration * 1000 + Math.round(between(4, 12)) * 60000, between(20, 30), 'brick', 'Brick-løb');
    }
    // Søndag: langtur på løb + svøm (åbent vand maj–september, ellers bassin)
    const trail = w % 3 === 0;
    run(w, at(day(6), 9, 30), recovery ? 60 : 75 + w * 3, 'easy', trail ? 'Trail i Rold Skov' : 'Lang tur',
      { place: trail ? 'rold' : 'skov', sub: trail ? 'trail' : 'road', ascent: trail ? between(180, 320) : between(40, 120) });
    if (OPEN_WATER_MONTHS.includes(month)) swim(w, at(day(6), 14, 0), 1500, 'Havsvøm ved molen', { open: true, temp: Math.round((sea + between(-1, 1)) * 10) / 10 });
    else swim(w, at(day(6), 10, 0), 1500 + Math.round(between(0, 4)) * 100, 'Søndagssvøm i bassinet');

    // En overbelastet periode: ekstra hårde dage i træk i uge 8
    if (w === 8) {
      run(w, at(day(4), 6, 0), 45, 'tempo', 'Tempoløb – for meget?');
      bike(w, at(day(2), 6, 0), 50, 'hard', 'Ekstra intervaller', { sub: 'indoor' });
      run(w, at(day(2), 21, 15), 35, 'easy', 'Pandelampeløb'); // Natugle
    }
  }
  return out.filter((a) => a.start + a.duration * 1000 < now).sort((a, b) => a.start - b.start);
}

/** Standardindstillinger, der passer til eksempeldata. */
export function sampleSettings(now = Date.now()) {
  const race = new Date(now);
  race.setDate(race.getDate() + 7 * 26);
  race.setHours(8, 0, 0, 0);
  return { raceDistance: 'half', raceDate: race.getTime(), maxHr: MAX_HR, restHr: REST_HR, playerName: 'Eksempelatlet' };
}

/** Testene i eksempeldata markeret som prøvelser (basistest i uge 0 og prøvelsesuge i uge 5). */
export function sampleTrialMarks(activities) {
  const tests = {
    '5 km-test': 'run5k', 'Prøvelse: 5 km på tid': 'run5k',
    'Svømmetest 400 + 200 m': 'css', 'Prøvelse: 400 + 200 m': 'css',
    'FTP-test 20 min': 'ftp', 'Prøvelse: 20 min FTP': 'ftp',
  };
  return activities.filter((a) => tests[a.name]).map((a) => ({ activityId: a.id, testId: tests[a.name], at: a.start + a.duration * 1000 }));
}

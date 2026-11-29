// Eksempeldata: ~10 realistiske triatlonuger frem til "nu", så appen kan prøves uden egne filer.
// Genereres deterministisk (samme frø), men datoerne følger altid dags dato.
import { makeActivity } from './importers/normalize.js';
import { startOfWeek, addDays } from '../util/date.js';

function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const MAX_HR = 188;
// Havtemperatur i Danmark pr. måned (ca.)
const SEA_TEMP = [3, 2.5, 3, 5, 9, 14, 17, 18, 15, 12, 8, 5];

export function generateSampleActivities(now = Date.now(), weeks = 10) {
  const r = rng(2027);
  const between = (a, b) => a + (b - a) * r();
  const hr = (pct) => Math.round(MAX_HR * (pct + between(-0.02, 0.02)));
  const out = [];
  const at = (day, h, m) => { const d = new Date(day); d.setHours(h, m, 0, 0); return d.getTime(); };

  const add = (o) => out.push(makeActivity({ source: 'eksempel', ...o, id: `eks-${o.sport}-${Math.round(o.start / 1000)}` }));

  const run = (start, min, pct, name, ascent = between(20, 90), sub = 'road') => {
    const pace = pct > 0.78 ? 290 : pct > 0.7 ? 320 : 355; // sek/km
    const duration = Math.round(min * 60);
    add({ sport: 'run', subSport: sub, start, duration, distance: Math.round((duration / pace) * 1000), avgHr: hr(pct), maxHr: hr(Math.min(0.99, pct + between(0.08, 0.14))), ascent: Math.round(ascent), name, rawType: null });
  };
  const bike = (start, min, pct, name, ascent, sub = 'road') => {
    const kmh = sub === 'indoor' ? 31 : pct > 0.75 ? 31 : 27.5;
    const duration = Math.round(min * 60);
    add({ sport: 'bike', subSport: sub, start, duration, distance: Math.round((duration / 3600) * kmh * 1000), avgHr: hr(pct), maxHr: hr(Math.min(0.97, pct + between(0.1, 0.16))), ascent: sub === 'indoor' ? 0 : Math.round(ascent), name });
  };
  const swim = (start, meters, name, { open = false, temp = null, withHr = true, pct = 0.66 } = {}) => {
    const per100 = open ? 125 : 115;
    const duration = Math.round((meters / 100) * per100 * between(0.95, 1.05));
    add({ sport: 'swim', subSport: open ? 'openwater' : 'pool', start, duration, distance: meters, avgHr: withHr ? hr(pct) : null, maxHr: withHr ? hr(pct + 0.12) : null, ascent: null, waterTemp: open ? temp : (withHr ? 27 : null), name });
  };

  const firstWeek = startOfWeek(now) - weeks * 7 * 86400000;
  for (let w = 0; w <= weeks; w++) {
    const mon = startOfWeek(firstWeek + w * 7 * 86400000 + 3 * 86400000);
    const day = (i) => addDays(mon, i);
    const recovery = w % 4 === 3; // hver 4. uge er en restitutionsuge
    const vol = recovery ? 0.65 : 1 + w * 0.025;
    const month = new Date(day(3)).getMonth();
    const sea = SEA_TEMP[month];

    // Mandag: bassin (nogle gange uden puls, som en ældre urmodel i vand)
    swim(at(day(0), 18, 15), Math.round(2000 * vol / 100) * 100, 'Bassin – teknik', { withHr: w % 2 === 0 });
    // Tirsdag: morgenintervaller på løb (før kl. 6 → Morgenfugl)
    run(at(day(1), 5, 40), 50 * vol, recovery ? 0.7 : 0.82, recovery ? 'Rolig morgentur' : 'Intervaller 6×1000 m');
    // Onsdag: hometrainer
    bike(at(day(2), 18, 30), 70 * vol, recovery ? 0.65 : 0.76, recovery ? 'Zwift – let' : 'Sweet spot på hometraineren', 0, 'indoor');
    // Torsdag: svøm + rolig løbetur
    swim(at(day(3), 6, 30), Math.round(2400 * vol / 100) * 100, 'Morgensvøm 400’ere', { pct: 0.7 });
    if (w === 5) run(at(day(3), 17, 30), 45, 0.85, 'Tærskelløb – igen');
    else if (!recovery) run(at(day(3), 17, 30), 40, 0.66, 'Rolig restitutionsløb');
    // Fredag: hvile (eller styrke)
    if (w % 2 === 1) add({ sport: 'other', start: at(day(4), 17, 0), duration: 40 * 60, distance: 0, avgHr: 105, maxHr: 135, name: 'Styrketræning', rawType: 'Styrketræning' });
    // Lørdag: lang tur, ofte med brick
    const climb = w === 6 ? 1180 : between(250, 700);
    const rideMin = (recovery ? 110 : 150 + w * 8) * (w === 6 ? 1.2 : 1);
    const rideStart = at(day(5), 9, 0);
    bike(rideStart, rideMin, w === 6 ? 0.7 : 0.66, w === 6 ? 'Bakkeræs i Gudenådalen' : 'Lang tur', climb);
    if (!recovery && w % 2 === 0) {
      const bikeEnd = rideStart + Math.round(rideMin * 60) * 1000;
      run(bikeEnd + Math.round(between(4, 12)) * 60000, between(20, 30), 0.74, 'Brick-løb');
    }
    // Søndag: langtur på løb + (fra oktober) vinterbad/åbent vand
    run(at(day(6), 9, 30), (recovery ? 60 : 75 + w * 3) , 0.68, w % 3 === 0 ? 'Trail i Rold Skov' : 'Lang tur', w % 3 === 0 ? between(180, 320) : between(40, 120), w % 3 === 0 ? 'trail' : 'road');
    if (sea >= 10) swim(at(day(6), 14, 0), 1500, 'Havsvøm ved molen', { open: true, temp: Math.round((sea + between(-1, 1)) * 10) / 10 });
    else swim(at(day(6), 8, 0), 300 + Math.round(between(0, 3)) * 100, w % 2 ? 'Isbad i havnen' : 'Vinterbadning med klubben', { open: true, temp: Math.round((sea - 0.8 + between(-0.6, 0.4)) * 10) / 10, pct: 0.6 });

    // En overbelastet periode: ekstra hårde dage i træk i uge 5
    if (w === 5) {
      run(at(day(4), 6, 0), 45, 0.86, 'Tempoløb – for meget?');
      bike(at(day(2), 6, 0), 50, 0.84, 'Ekstra intervaller', 0, 'indoor');
    }
    // Sen aftentur en gang imellem (Natugle)
    if (w === 8) run(at(day(2), 21, 15), 35, 0.67, 'Pandelampeløb');
  }
  return out.filter((a) => a.start < now).sort((a, b) => a.start - b.start);
}

/** Standardindstillinger, der passer til eksempeldata. */
export function sampleSettings(now = Date.now()) {
  const race = new Date(now);
  race.setDate(race.getDate() + 7 * 26);
  race.setHours(8, 0, 0, 0);
  return { raceDistance: 'half', raceDate: race.getTime(), maxHr: MAX_HR, playerName: 'Eksempelatlet' };
}

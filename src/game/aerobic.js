// Aerob udvikling: tempo ved samme puls, aerob effektivitet, pulsdrift og trends. Ren JS.
import { AEROBIC } from '../config/aerobic.js';
import { ZONES } from '../config/game.js';
import { startOfWeek, WEEK, DAY } from '../util/date.js';

/** Pulsgrænser (slag/min) for zone 2 ud fra maks-puls. */
export function zone2Bounds(maxHr) {
  const z2 = ZONES.find((z) => z.zone === 2);
  const z3 = ZONES.find((z) => z.zone === 3);
  return { lo: Math.round(z2.min * maxHr), hi: Math.round(z3.min * maxHr) };
}

/**
 * Gennemsnitsfart (m/s) i pulsintervallet [lo, hi) for én tur.
 * Fra dataseriens puls→fart-fordeling; uden serie bruges hele turen, hvis gennemsnitspulsen ligger i intervallet (groft).
 */
export function speedAtHeartRate(a, { lo, hi }, minSec = AEROBIC.minZone2Sec) {
  const bins = a.summary?.hrSpeed?.bins;
  if (bins) {
    let sec = 0; let sum = 0;
    for (const [bpm, [s, sv]] of Object.entries(bins)) {
      const b = Number(bpm);
      if (b >= lo && b < hi) { sec += s; sum += sv; }
    }
    return sec >= minSec ? { speed: sum / sec, sec, precise: true } : null;
  }
  if (!a.summary && a.avgHr >= lo && a.avgHr < hi && a.distance > 0 && a.duration >= minSec) {
    return { speed: a.distance / a.duration, sec: a.duration, precise: false };
  }
  return null;
}

/** Aerob effektivitet for én tur: fart (m/min) eller watt pr. pulsslag. */
export function efficiency(a, { usePower = false } = {}) {
  const s = a.summary;
  const hr = s?.avgHr ?? a.avgHr;
  if (!hr) return null;
  if (usePower) return s?.avgPower ? s.avgPower / hr : null;
  const speed = s?.avgSpeed ?? (a.duration ? a.distance / a.duration : null);
  return speed ? (speed * 60) / hr : null;
}

export function driftStatus(drift) {
  if (drift == null) return null;
  if (drift < AEROBIC.drift.good) return 'good';
  if (drift < AEROBIC.drift.ok) return 'ok';
  return 'high';
}

/** Tom ugeliste for de sidste `weeks` uger. */
function weekBuckets(now, weeks) {
  const out = [];
  for (let i = weeks - 1; i >= 0; i--) out.push({ weekStart: startOfWeek(startOfWeek(now) - i * WEEK + 3 * DAY), n: 0, w: 0, sum: 0 });
  return out;
}

/** Vægtet ugegennemsnit af en værdi pr. tur. valueOf(a) → { value, weight } | null */
export function weeklySeries(activities, now, valueOf, weeks = AEROBIC.weeks) {
  const buckets = weekBuckets(now, weeks);
  const byWeek = new Map(buckets.map((b) => [b.weekStart, b]));
  for (const a of activities) {
    const b = byWeek.get(startOfWeek(a.start));
    if (!b) continue;
    const v = valueOf(a);
    if (!v || v.value == null || !Number.isFinite(v.value)) continue;
    b.sum += v.value * (v.weight ?? 1);
    b.w += v.weight ?? 1;
    b.n++;
  }
  return buckets.map((b) => ({ weekStart: b.weekStart, value: b.w ? b.sum / b.w : null, n: b.n }));
}

/** Samlet aerob analyse til statistiksiden. */
export function aerobicStats(activities, { now, maxHr }) {
  const z2 = zone2Bounds(maxHr);
  const runs = activities.filter((a) => a.sport === 'run');
  const rides = activities.filter((a) => a.sport === 'bike');
  const swims = activities.filter((a) => a.sport === 'swim');
  const powerRides = rides.filter((a) => a.summary?.avgPower);
  const bikeUsesPower = powerRides.length >= AEROBIC.minPowerRides;

  const runZone2 = weeklySeries(runs, now, (a) => {
    const r = speedAtHeartRate(a, z2);
    return r ? { value: r.speed, weight: r.sec } : null;
  }).map((w) => ({ ...w, pace: w.value ? 1000 / w.value : null }));

  const driftList = activities
    .filter((a) => a.summary?.drift != null && (a.sport === 'run' || a.sport === 'bike'))
    .sort((a, b) => a.start - b.start)
    .map((a) => ({ id: a.id, start: a.start, sport: a.sport, name: a.name, drift: a.summary.drift, status: driftStatus(a.summary.drift) }));

  return {
    zone2: z2,
    run: {
      zone2Pace: runZone2,
      ef: weeklySeries(runs, now, (a) => { const e = efficiency(a); return e ? { value: e, weight: a.duration } : null; }),
      hasZone2Data: runZone2.some((w) => w.value),
    },
    bike: {
      usesPower: bikeUsesPower,
      speed: weeklySeries(rides.filter((a) => a.subSport !== 'indoor'), now, (a) => (a.distance && a.duration ? { value: (a.distance / a.duration) * 3.6, weight: a.duration } : null)),
      power: weeklySeries(powerRides, now, (a) => ({ value: a.summary.avgPower, weight: a.duration })),
      ef: weeklySeries(rides, now, (a) => { const e = efficiency(a, { usePower: bikeUsesPower }); return e ? { value: e, weight: a.duration } : null; }),
    },
    swim: {
      pace100: weeklySeries(swims, now, (a) => {
        const speed = a.summary?.avgSpeed ?? (a.duration ? a.distance / a.duration : null);
        return speed ? { value: 100 / speed, weight: a.distance } : null;
      }),
    },
    drift: { list: driftList, latest: driftList.at(-1) ?? null },
  };
}

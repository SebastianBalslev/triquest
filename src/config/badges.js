// Præstationer/badges. Hvert badge har en check(ctx), der returnerer
// { earned: boolean, at?: tidspunkt, progress?: [nu, mål] }.
// ctx = { activities (berigede, sorteret), bricks, energyDays, cards, bossHistory, race, maxHr }
import { dayKey, startOfWeek, WEEK } from '../util/date.js';

const first = (list, pred) => {
  const a = list.find(pred);
  return a ? { earned: true, at: a.start } : { earned: false };
};

/** Første gang en løbende sum når målet. */
const cumulative = (list, value, goal) => {
  let sum = 0;
  for (const a of list) {
    sum += value(a);
    if (sum >= goal) return { earned: true, at: a.start, progress: [goal, goal] };
  }
  return { earned: false, progress: [sum, goal] };
};

const ICE_NAME = /(^|[^a-zæøå])is/i;

function dayStreak(activities, goal) {
  const days = [...new Set(activities.map((a) => dayKey(a.start)))].sort();
  let best = 0, run = 0, prev = null;
  for (const d of days) {
    const t = new Date(d).getTime();
    run = prev != null && Math.round((t - prev) / 86400000) === 1 ? run + 1 : 1;
    prev = t;
    best = Math.max(best, run);
    if (run >= goal) {
      const a = activities.find((x) => dayKey(x.start) === d);
      return { earned: true, at: a.start, progress: [goal, goal] };
    }
  }
  return { earned: false, progress: [best, goal] };
}

function weekStreak(activities, perWeek, goal) {
  const counts = new Map();
  for (const a of activities) {
    const w = startOfWeek(a.start);
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  const weeks = [...counts.keys()].sort((a, b) => a - b);
  let best = 0, run = 0, prev = null;
  for (const w of weeks) {
    if (counts.get(w) < perWeek) { run = 0; prev = w; continue; }
    run = prev != null && Math.round((w - prev) / WEEK) === 1 && run > 0 ? run + 1 : 1;
    prev = w;
    best = Math.max(best, run);
    if (run >= goal) return { earned: true, at: w + WEEK - 1, progress: [goal, goal] };
  }
  return { earned: false, progress: [best, goal] };
}

/** Badge for et antal udforskede felter. */
const explorerBadge = (n, name, icon, color) => ({
  id: `udforsker${n}`, name, icon, color,
  description: `Udforsk ${n.toLocaleString('da-DK')} felter (ca. 200 × 200 m) med GPS.`,
  check: ({ explorer }) => {
    const order = explorer?.order ?? [];
    return order.length >= n ? { earned: true, at: order[n - 1], progress: [n, n] } : { earned: false, progress: [order.length, n] };
  },
});

export const BADGES = [
  {
    id: 'frostrune', name: 'Frostrune', icon: 'ᚠ', color: '#7dd3fc',
    description: 'Svøm i vand under 5 °C – eller hav "is" i aktivitetens navn.',
    check: ({ activities }) => first(activities, (a) => (a.sport === 'swim' && a.waterTemp != null && a.waterTemp < 5) || (a.name && ICE_NAME.test(a.name))),
  },
  {
    id: 'morgenfugl', name: 'Morgenfugl', icon: '🐦', color: '#fbbf24',
    description: 'Start en træning før kl. 6.',
    check: ({ activities }) => first(activities, (a) => new Date(a.start).getHours() < 6),
  },
  {
    id: 'natugle', name: 'Natugle', icon: '🦉', color: '#818cf8',
    description: 'Start en træning efter kl. 21.',
    check: ({ activities }) => first(activities, (a) => new Date(a.start).getHours() >= 21),
  },
  {
    id: 'bjerggeden', name: 'Bjerggeden', icon: '🐐', color: '#a3a3a3',
    description: '1.000+ højdemeter på én tur.',
    check: ({ activities }) => first(activities, (a) => (a.ascent ?? 0) >= 1000),
  },
  {
    id: 'jernvilje', name: 'Jernvilje', icon: '🛡️', color: '#ef4444',
    description: 'Gennemfør hele din måldistance (svøm, cykel og løb) på én dag.',
    check: ({ activities, race }) => {
      const byDay = new Map();
      for (const a of activities) {
        const k = dayKey(a.start);
        const d = byDay.get(k) ?? { swim: 0, bike: 0, run: 0, last: 0 };
        if (a.sport in d) d[a.sport] += a.distance;
        d.last = a.start;
        byDay.set(k, d);
      }
      let best = 0;
      for (const d of byDay.values()) {
        const frac = Math.min(d.swim / race.swim, 1) + Math.min(d.bike / race.bike, 1) + Math.min(d.run / race.run, 1);
        if (d.swim >= race.swim * 0.95 && d.bike >= race.bike * 0.95 && d.run >= race.run * 0.95) {
          return { earned: true, at: d.last, progress: [3, 3] };
        }
        best = Math.max(best, frac);
      }
      return { earned: false, progress: [Math.round(best * 10) / 10, 3] };
    },
  },
  {
    id: 'treenighed', name: 'Treenigheden', icon: '🔱', color: '#22d3ee',
    description: 'Svøm, cykel og løb på samme dag.',
    check: ({ activities }) => {
      const byDay = new Map();
      for (const a of activities) {
        const k = dayKey(a.start);
        const s = byDay.get(k) ?? new Set();
        s.add(a.sport);
        byDay.set(k, s);
        if (s.has('swim') && s.has('bike') && s.has('run')) return { earned: true, at: a.start };
      }
      return { earned: false };
    },
  },
  {
    id: 'stribe7', name: 'Ildstribe', icon: '🔥', color: '#f97316',
    description: 'Træn 7 dage i træk.',
    check: ({ activities }) => dayStreak(activities, 7),
  },
  {
    id: 'ugestribe4', name: 'Stabil som en sten', icon: '🪨', color: '#a8a29e',
    description: 'Mindst 3 træninger om ugen i 4 uger i træk.',
    check: ({ activities }) => weekStreak(activities, 3, 4),
  },
  {
    id: 'ugestribe12', name: 'Granitvilje', icon: '🗿', color: '#78716c',
    description: 'Mindst 3 træninger om ugen i 12 uger i træk.',
    check: ({ activities }) => weekStreak(activities, 3, 12),
  },
  {
    id: 'brickmester', name: 'Brickmester', icon: '🧱', color: '#d97706',
    description: 'Gennemfør 5 bricks (cykel → løb inden for 30 min).',
    check: ({ bricks }) => (bricks.length >= 5 ? { earned: true, at: bricks[4].run.start, progress: [5, 5] } : { earned: false, progress: [bricks.length, 5] }),
  },
  {
    id: 'hajfinne', name: 'Hajfinne', icon: '🦈', color: '#0ea5e9',
    description: 'Svøm 25 km i alt.',
    check: ({ activities }) => cumulative(activities, (a) => (a.sport === 'swim' ? a.distance / 1000 : 0), 25),
  },
  {
    id: 'centurion', name: 'Centurion', icon: '💯', color: '#f59e0b',
    description: 'Cykl 100 km på én tur.',
    check: ({ activities }) => first(activities, (a) => a.sport === 'bike' && a.distance >= 100000),
  },
  {
    id: 'halvmaraton', name: 'Halvmaratonløber', icon: '🏅', color: '#22c55e',
    description: 'Løb mindst 21,1 km på én tur.',
    check: ({ activities }) => first(activities, (a) => a.sport === 'run' && a.distance >= 21097),
  },
  {
    id: 'hvilemester', name: 'Hvilemester', icon: '😴', color: '#c084fc',
    description: 'Fyld energibaren helt op (100) med fornuftig restitution.',
    check: ({ energyDays }) => {
      const d = energyDays.find((x) => x.end >= 100);
      return d ? { earned: true, at: d.t } : { earned: false };
    },
  },
  {
    id: 'legende', name: 'Legendejæger', icon: '🌟', color: '#facc15',
    description: 'Få et legendarisk aktivitetskort.',
    check: ({ cards }) => first(cards, (c) => c.rarity === 'legendary'),
  },
  explorerBadge(100, 'Spejder', '🧭', '#10b981'),
  explorerBadge(500, 'Kortlægger', '🗺️', '#14b8a6'),
  explorerBadge(1000, 'Opdagelsesrejsende', '🌍', '#06b6d4'),
  {
    id: 'nyby', name: 'Ny by', icon: '🏙️', color: '#8b5cf6',
    description: 'Træn i et nyt område (ca. 10 × 10 km) for første gang.',
    check: ({ explorer }) => {
      const first = explorer?.newRegionActivities?.[0];
      return first ? { earned: true, at: first.at } : { earned: false };
    },
  },
  {
    id: 'dragedraeber', name: 'Dragedræber', icon: '🗡️', color: '#e11d48',
    description: 'Besejr din første boss.',
    check: ({ bossHistory }) => {
      const w = bossHistory.find((b) => b.defeated);
      return w ? { earned: true, at: w.defeatedAt } : { earned: false };
    },
  },
  {
    id: 'bossjaeger', name: 'Bossjæger', icon: '🏆', color: '#eab308',
    description: 'Besejr 10 bosser.',
    check: ({ bossHistory }) => {
      const won = bossHistory.filter((b) => b.defeated).sort((a, b) => a.defeatedAt - b.defeatedAt);
      return won.length >= 10 ? { earned: true, at: won[9].defeatedAt, progress: [10, 10] } : { earned: false, progress: [won.length, 10] };
    },
  },
  // Hemmelige badges: vises som "???", indtil de er låst op.
  {
    id: 'juleaften', name: 'Juleaftensånd', icon: '🎄', color: '#dc2626', secret: true,
    description: 'Træn juleaften.',
    check: ({ activities }) => first(activities, (a) => { const d = new Date(a.start); return d.getMonth() === 11 && d.getDate() === 24; }),
  },
  {
    id: 'praecis-maraton', name: 'Præcis maraton', icon: '🎯', color: '#0ea5e9', secret: true,
    description: 'Løb præcis 42,2 km.',
    check: ({ activities }) => first(activities, (a) => a.sport === 'run' && a.distance >= 42150 && a.distance < 42250),
  },
  {
    id: 'midnatsstart', name: 'Midnatsstarten', icon: '🌑', color: '#6366f1', secret: true,
    description: 'Start en træning kl. 00:00.',
    check: ({ activities }) => first(activities, (a) => { const d = new Date(a.start); return d.getHours() === 0 && d.getMinutes() === 0; }),
  },
  {
    id: 'nytaarsforsaet', name: 'Nytårsforsættet', icon: '🎆', color: '#f472b6', secret: true,
    description: 'Træn nytårsdag.',
    check: ({ activities }) => first(activities, (a) => { const d = new Date(a.start); return d.getMonth() === 0 && d.getDate() === 1; }),
  },
];

// Evaluering af datadrevne bosser (se src/config/bosses.js).
import { BOSSES, BOSSES_PER_WEEK, PRESTIGE_HP } from '../config/bosses.js';
import { startOfWeek, startOfDay, weekKey, WEEK, dayKey, addDays } from '../util/date.js';

export function matchesFilter(a, filter = {}) {
  if (filter.sports && !filter.sports.includes(a.sport)) return false;
  if (filter.subSports && !filter.subSports.includes(a.subSport)) return false;
  if (filter.waterTempBelow != null && !(a.waterTemp != null && a.waterTemp < filter.waterTempBelow)) return false;
  if (filter.startHourBefore != null && new Date(a.start).getHours() >= filter.startHourBefore) return false;
  if (filter.zoneMin != null && !((a.zone ?? 0) >= filter.zoneMin)) return false;
  if (filter.zoneMax != null && !(a.zone != null && a.zone <= filter.zoneMax)) return false;
  if (filter.nameMatches && !new RegExp(filter.nameMatches, 'i').test(a.name ?? '')) return false;
  return true;
}

function metricValue(boss, a) {
  switch (boss.metric) {
    case 'duration':
    case 'zoneMinutes': return (a.duration || 0) / 60;
    case 'distance': return a.distance || 0;
    case 'ascent': return a.ascent || 0;
    case 'count': return 1;
    default: return 0;
  }
}

export function bossHp(boss, raceScale = 1, prestige = 0) {
  return Math.max(1, Math.round(boss.hp * (boss.scale === false ? 1 : raceScale) * (1 + PRESTIGE_HP * prestige)));
}

/** Særevnens faktor på én aktivitets skade. */
function abilityFactor(ab, a) {
  if (!ab) return 1;
  const h = new Date(a.start).getHours();
  const wd = new Date(a.start).getDay();
  switch (ab.type) {
    case 'zoneMultiplier': return a.zone === ab.zone ? ab.mult : 1;
    case 'timeMultiplier': return h < ab.before ? ab.mult : 1;
    case 'coldMultiplier': return a.sport === 'swim' && a.waterTemp != null && a.waterTemp < ab.below ? ab.mult : 1;
    case 'weekendMultiplier': return wd === 0 || wd === 6 ? ab.mult : 1;
    case 'minDuration': return (a.duration ?? 0) >= ab.minutes * 60 ? 1 : 0;
    default: return 1;
  }
}

/** Simpel deterministisk hash af en tekst (ens bosser for samme uge). */
function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Vælg ugens bosser deterministisk ud fra ugenummeret og måneden. */
export function bossesForWeek(weekStart, list = BOSSES, perWeek = BOSSES_PER_WEEK) {
  const month = new Date(weekStart + 3 * 86400000).getMonth() + 1;
  const eligible = list.filter((b) => !b.months || b.months.includes(month));
  const key = weekKey(weekStart);
  return [...eligible].sort((a, b) => hash(key + a.id) - hash(key + b.id)).slice(0, perWeek);
}

/**
 * Beregn bossens skade for én uge med særevnen. Simuleres dag for dag, så evner som "heler, hvis du ikke svømmer
 * i 3 dage" fungerer. opts = { raceScale, prestige, weekStart, now }
 */
export function evaluateBoss(boss, weekActivities, weekBricks, raceScale = 1, opts = {}) {
  const hp = bossHp(boss, raceScale, opts.prestige ?? 0);
  const ab = boss.ability;
  const scaleOf = boss.scale === false ? 1 : raceScale * (1 + PRESTIGE_HP * (opts.prestige ?? 0));
  let damage = 0; let raw = 0; let healed = 0; let defeatedAt = null;
  const shield = ab?.type === 'shield' ? ab.amount * scaleOf : 0;
  const update = () => { damage = Math.max(0, Math.min(hp * 2, raw - shield - healed)); };
  const hit = (amount, at) => {
    if (defeatedAt) return;
    raw += amount;
    update();
    if (damage >= hp) defeatedAt = at;
  };
  if (boss.metric === 'bricks') {
    const ok = weekBricks.filter((b) => ab?.type !== 'minBrickMinutes' || (b.bike.duration + b.run.duration) / 60 >= ab.minutes).sort((a, b) => a.run.start - b.run.start);
    ok.forEach((b) => hit(1, b.run.start + b.run.duration * 1000));
  } else {
    const list = weekActivities.filter((a) => matchesFilter(a, boss.filter)).sort((a, b) => a.start - b.start);
    if (boss.aggregate === 'max') {
      for (const a of list) {
        const v = metricValue(boss, a) * abilityFactor(ab, a);
        if (v > damage && !defeatedAt) { damage = v; if (damage >= hp) defeatedAt = a.start + (a.duration || 0) * 1000; }
      }
    } else {
      // Dag for dag: skade fra dagens ture, heling fra særevner.
      const ws = opts.weekStart ?? startOfWeek(list[0]?.start ?? Date.now());
      const today = opts.now != null ? startOfDay(opts.now) : Infinity;
      const lastDay = Math.min(addDays(ws, 6), today);
      // Alle ugens ture (særevner som heling kan udløses af ture, der ikke selv gør skade).
      const counted = new Set(list);
      const byDay = new Map();
      for (const a of [...weekActivities].sort((x, y) => x.start - y.start)) { const k = dayKey(a.start); if (!byDay.has(k)) byDay.set(k, []); byDay.get(k).push(a); }
      const sportDays = new Set(weekActivities.filter((a) => ab?.type === 'healIfNoSport' && a.sport === ab.sport).map((a) => dayKey(a.start)));
      let dry = 0;
      for (let t = ws; t <= lastDay; t = addDays(t, 1)) {
        for (const a of byDay.get(dayKey(t)) ?? []) {
          if (ab?.type === 'healOnZone' && (a.zone ?? 0) >= ab.zoneMin) { if (!defeatedAt) { healed += ab.amount * scaleOf; update(); } continue; }
          if (!counted.has(a)) continue;
          hit(metricValue(boss, a) * abilityFactor(ab, a), a.start + (a.duration || 0) * 1000);
        }
        if (ab?.type === 'healIfNoSport' && t < today) { // kun afsluttede dage
          dry = sportDays.has(dayKey(t)) ? 0 : dry + 1;
          if (dry >= ab.days && !defeatedAt) {
            healed += ab.pct * hp;
            update();
            dry = 0;
          }
        }
      }
    }
  }
  return { boss, hp, damage: Math.round(damage), remaining: Math.max(0, Math.round(hp - damage)), defeated: Boolean(defeatedAt), defeatedAt, pct: Math.min(1, damage / hp), healed: Math.round(healed) };
}

/**
 * Alle uger fra første aktivitet til nu: hver uges bosser og resultater.
 * Uger før `rulesFrom` følger de gamle regler (alle 3 bosser tæller). Derefter tæller kun den valgte boss
 * (player.bossChoice[ugenøgle]); er der ikke valgt, når ugen er slut, tæller den, spilleren var tættest på at besejre.
 * Resultaterne får feltet counts (true/false) og current.
 */
export function bossWeeks(activities, bricks, { now = Date.now(), raceScale = 1, scaleFor = null, list = BOSSES, choices = {}, rulesFrom = null, prestige = 0 } = {}) {
  const weeks = [];
  const firstT = activities.length ? Math.min(...activities.map((a) => a.start)) : now;
  for (let w = startOfWeek(firstT); w <= startOfWeek(now); w += WEEK) {
    // Brug ugens start (lokal) – håndtér sommertid ved at normalisere til mandag igen.
    const ws = startOfWeek(w + 3 * 86400000);
    const we = ws + WEEK;
    const key = weekKey(ws);
    const current = ws === startOfWeek(now);
    const acts = activities.filter((a) => a.start >= ws && a.start < we);
    const brs = bricks.filter((b) => b.run.start >= ws && b.run.start < we);
    // list kan være en funktion af ugen (områder: kun bosser fra de områder, der var låst op ved ugens start).
    const pool = typeof list === 'function' ? list(ws, weeks) : list;
    // HP-skala: spillerens egen træningsmængde før ugen (scaleFor) – ellers måldistancens skala.
    const scale = scaleFor?.(ws) ?? raceScale;
    const results = bossesForWeek(ws, pool).map((b) => evaluateBoss(b, acts, brs, scale, { prestige, weekStart: ws, now }));
    const newRules = rulesFrom != null && ws >= startOfWeek(rulesFrom);
    let chosenId = null; let auto = false;
    if (newRules) {
      chosenId = choices[key]?.id ?? null;
      if (!chosenId && !current) {
        chosenId = [...results].sort((a, b) => b.pct - a.pct)[0]?.boss.id ?? null;
        auto = true;
      }
    }
    for (const r of results) r.counts = !newRules || r.boss.id === chosenId;
    weeks.push({ weekStart: ws, key, current, newRules, chosenId, auto, results, scale });
    w = ws;
  }
  return weeks;
}

/** Vælg ugens boss (kun blandt ugens bosser og kun én gang). */
export function chooseBoss(choices, { key, offeredIds }, bossId, now) {
  if (choices[key]) throw new Error('Du har allerede valgt ugens boss');
  if (!offeredIds.includes(bossId)) throw new Error('Den boss er ikke med i denne uge');
  return { ...choices, [key]: { id: bossId, at: now } };
}


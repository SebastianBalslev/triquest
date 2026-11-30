// Materialer: optjent ved træning efter spillets startdato, brugt på opgraderinger og service. Ren JS.
import { MATERIALS } from '../config/materials.js';
import { ZONES } from '../config/game.js';
import { normalizePlayer } from './gear.js';

const ZONE4 = ZONES.find((z) => z.zone === 4).min;

/** Sekunder i zone 4–5: fra pulshistogrammet, hvis det findes – ellers hele turen, hvis gennemsnittet lå i zone 4–5. */
export function zone45Sec(a, maxHr) {
  const hist = a.summary?.hrHist;
  if (hist?.sec && maxHr) {
    const from = Math.round(ZONE4 * maxHr);
    return hist.sec.reduce((s, sec, i) => s + (hist.min + i >= from ? sec : 0), 0);
  }
  return (a.zone ?? 0) >= 4 ? a.duration ?? 0 : 0;
}

/** Enheder for én aktivitet: { bikeKm, runKm, openWaterKm, zone45Min }. */
export function activityUnits(a, maxHr) {
  const km = (a.distance ?? 0) / 1000;
  return {
    bikeKm: a.sport === 'bike' ? km : 0,
    runKm: a.sport === 'run' ? km : 0,
    openWaterKm: a.sport === 'swim' && a.subSport === 'openwater' ? km : 0,
    zone45Min: zone45Sec(a, maxHr) / 60,
  };
}

/** Materialer fra én aktivitet. mods = { [materiale]: ekstra andel } (fra cykeldele og færdigheder). */
export function activityDrops(a, maxHr, mods = {}) {
  const u = activityUnits(a, maxHr);
  const out = {};
  for (const m of MATERIALS) {
    const units = u[m.drop.per];
    if (!units) continue;
    const n = Math.floor(units * m.drop.rate * (1 + (mods[m.id] ?? 0)));
    if (n > 0) out[m.id] = n;
  }
  return out;
}

export const emptyBag = () => Object.fromEntries(MATERIALS.map((m) => [m.id, 0]));

const addBag = (bag, add) => { for (const [k, v] of Object.entries(add ?? {})) bag[k] = (bag[k] ?? 0) + v; return bag; };

/** Alle materialeomkostninger, spilleren har betalt (opgraderinger, service, cykler, færdigheder …). */
export function materialSpent(player) {
  const p = normalizePlayer(player);
  const bag = emptyBag();
  for (const list of [p.workshop?.upgrades, p.workshop?.services, p.workshop?.bikes]) for (const x of list ?? []) addBag(bag, x.cost?.mats);
  return bag;
}

/**
 * Optjente materialer. parts = { activities (efter start), maxHr, modsFor(a), restDays: [{t}], bosses: [{defeatedAt, boss}], chests: [{tier, at, label}], extra: [{at, mats, label}] }
 * Returnerer { earned, spent, balance, ledger, byActivity } – ledger er nyeste først.
 */
export function computeMaterials(parts, player) {
  const earned = emptyBag();
  const ledger = [];
  const byActivity = new Map();
  const rate = (per) => MATERIALS.find((m) => m.drop.per === per);
  for (const a of parts.activities ?? []) {
    const drops = activityDrops(a, parts.maxHr, parts.modsFor?.(a) ?? {});
    if (!Object.keys(drops).length) continue;
    byActivity.set(a.id, drops);
    addBag(earned, drops);
    ledger.push({ at: a.start, mats: drops, label: a.name ?? 'Træning' });
  }
  const rest = rate('restDay');
  const restDays = parts.restDays ?? [];
  if (restDays.length) {
    // restDays: [{ t, mod }] – mod er ekstra andel kildevand fra færdigheder den dag
    const mats = { [rest.id]: Math.floor(restDays.reduce((s, d) => s + rest.drop.rate * (1 + (d.mod ?? 0)), 0) + 1e-9) };
    addBag(earned, mats);
    ledger.push({ at: restDays.at(-1).t, mats, label: `${restDays.length} hviledage` });
  }
  const boss = rate('boss');
  for (const b of parts.bosses ?? []) {
    const mats = { [boss.id]: boss.drop.rate };
    addBag(earned, mats);
    ledger.push({ at: b.defeatedAt, mats, label: `Boss: ${b.boss.name}` });
  }
  for (const c of parts.chests ?? []) {
    const mats = {};
    for (const m of MATERIALS) if (m.chestDrop?.[c.tier]) mats[m.id] = m.chestDrop[c.tier];
    if (!Object.keys(mats).length) continue;
    addBag(earned, mats);
    ledger.push({ at: c.at, mats, label: c.label ?? 'Kiste' });
  }
  for (const x of parts.extra ?? []) { addBag(earned, x.mats); ledger.push({ at: x.at, mats: x.mats, label: x.label }); }
  const spent = materialSpent(player);
  const balance = Object.fromEntries(Object.keys(earned).map((k) => [k, earned[k] - (spent[k] ?? 0)]));
  return { earned, spent, balance, ledger: ledger.sort((a, b) => b.at - a.at), byActivity };
}

/** Har spilleren råd? cost = { gold, mats } */
export function canAfford(cost, { gold, materials }) {
  if ((cost.gold ?? 0) > gold) return { ok: false, reason: `Mangler ${cost.gold - gold} guld` };
  for (const [k, v] of Object.entries(cost.mats ?? {})) {
    const have = materials?.[k] ?? 0;
    if (v > have) return { ok: false, reason: `Mangler ${v - have} ${MATERIALS.find((m) => m.id === k)?.name.toLowerCase() ?? k}` };
  }
  return { ok: true };
}

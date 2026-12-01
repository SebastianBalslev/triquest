// Figurens egenskaber ud fra træningsdata (+ bonus fra prøvelser). Ren JS.
import { ATTRIBUTES, ATTRIBUTE_MAX, DISCIPLINE } from '../config/attributes.js';
import { stableWeeks } from './town.js';

/**
 * Disciplin: stabile uger efter startdatoen (+ overførte fra tidligere sæsoner) tæller fuldt.
 * Forhistorien omregnes til højst DISCIPLINE.historyMax point (tidligere sæsoner, der allerede er overført, trækkes fra).
 */
export function discipline(activities, gameStart = -Infinity, carriedWeeks = 0, cfg = DISCIPLINE) {
  const post = stableWeeks(activities.filter((a) => a.start >= gameStart)).length;
  const pre = Math.max(0, stableWeeks(activities.filter((a) => a.start < gameStart)).length - carriedWeeks);
  const preEff = Math.min(pre, (cfg.historyMax / cfg.factor) ** 2);
  const weeks = post + carriedWeeks;
  const uger = (n) => `${n} ${n === 1 ? 'uge' : 'uger'}`;
  return {
    value: cfg.factor * Math.sqrt(preEff + weeks), weeks, pre,
    detail: `${uger(weeks)} med stabil træning${pre ? ` · forhistorie ${uger(pre)} (højst ${cfg.historyMax} point)` : ''}`,
  };
}

const clamp = (v) => Math.max(1, Math.min(ATTRIBUTE_MAX, Math.round(v)));

/**
 * ctx = { load, records (board), aerobic, activities, trialBonus: { attrId: niveauer },
 *         gameStart (spillets startdato), carriedWeeks (stabile uger fra tidligere sæsoner) }
 * Returnerer [{ ...attribut, value, base, bonus, detail }]
 */
export function computeAttributes(ctx) {
  const rec = (id) => ctx.records.find((r) => r.def.id === id)?.entry;
  const longest = Math.max(0, ...ctx.activities.map((a) => a.duration ?? 0)) / 3600;
  const r5 = rec('run-5k');
  const b20 = rec('bike-20min');
  const s400 = rec('swim-400');
  const drift = ctx.aerobic?.drift?.latest?.drift;
  const ef = ctx.aerobic?.run?.ef?.filter((w) => w.value) ?? [];
  const efGain = ef.length >= 2 ? (ef.at(-1).value - ef[0].value) / ef[0].value : 0;
  const disc = discipline(ctx.activities, ctx.gameStart ?? -Infinity, ctx.carriedWeeks ?? 0);

  const base = {
    endurance: { v: (ctx.load?.current?.chronicWeekly ?? 0) / 40 + longest * 3, detail: `${Math.round(ctx.load?.current?.chronicWeekly ?? 0)} TRIMP/uge · længste tur ${longest.toFixed(1).replace('.', ',')} t` },
    // 30:00 på 5 km = 1, 16:00 ≈ 99
    speed: { v: r5 ? (1800 - r5.value) / 8.5 : 1, detail: r5 ? `5 km: ${Math.floor(r5.value / 60)}:${String(Math.round(r5.value % 60)).padStart(2, '0')}` : 'Ingen 5 km endnu' },
    power: { v: b20 ? (b20.metric === 'pwr' ? (b20.value - 100) / 2.45 : (b20.value * 3.6 - 22) * 4) : 1, detail: b20 ? (b20.metric === 'pwr' ? `20 min: ${Math.round(b20.value)} W` : `20 min: ${(b20.value * 3.6).toFixed(1).replace('.', ',')} km/t`) : 'Ingen 20 min endnu' },
    // 8:00 på 400 m = 1, 4:20 ≈ 99
    water: { v: s400 ? (480 - s400.value) / 2.2 : 1, detail: s400 ? `400 m: ${Math.floor(s400.value / 60)}:${String(Math.round(s400.value % 60)).padStart(2, '0')}` : 'Ingen 400 m endnu' },
    heart: { v: drift != null ? 30 + (10 - drift) * 4 + efGain * 100 : 1 + efGain * 100, detail: drift != null ? `Pulsdrift ${String(drift).replace('.', ',')} %` : 'Kræver lange ture med puls' },
    // 1 uge ≈ 11, 12 uger ≈ 38, en hel sæson ≈ 79, 81 uger = 99 (vokser over flere sæsoner)
    discipline: { v: disc.value, detail: disc.detail },
  };
  return ATTRIBUTES.map((attr) => {
    const b = clamp(base[attr.id].v);
    const bonus = ctx.trialBonus?.[attr.id] ?? 0;
    return { ...attr, base: b, bonus, value: clamp(b + bonus), detail: base[attr.id].detail };
  });
}

// Spillerens valg: enkle, udskiftelige strategier, der køres hver uge. De bruger spillets egne funktioner
// (køb, kontrakter, bosser, kister, værksted, færdigheder) – ingen genveje uden om reglerne.
import { GEAR, gearById } from '../../src/config/gear.js';
import { BIKES, BIKE_COMPONENTS, MAX_COMPONENT_LEVEL } from '../../src/config/bikes.js';
import { SKILLS } from '../../src/config/skills.js';
import { SUBCLASSES, SUBCLASS_LEVEL } from '../../src/config/subclasses.js';
import { chooseContract, canBuy, buy, equip, gearApplies, markTrial } from '../../src/game/gear.js';
import { contractProgress } from '../../src/game/contracts.js';
import { evaluateBoss } from '../../src/game/bosses.js';
import { chooseBoss } from '../../src/game/bosses.js';
import { openChest } from '../../src/game/chests.js';
import { upgradeComponent, serviceComponent, serviceShoes, buyBike, setActiveBike, upgradeCost, serviceCost, bikeLockReason, exchangeBolts, exchangeCost } from '../../src/game/workshop.js';
import { learnSkill, skillLockReason } from '../../src/game/skills.js';
import { chooseSubclass, effectsFor, merchantOffer, buyFromMerchant } from '../../src/game/unlocks.js';
import { canAfford } from '../../src/game/materials.js';
import { chooseTownBranch } from '../../src/game/town.js';

const WEEK = 7 * 86400000;
const CHEST_VALUE = { common: 120, rare: 300, epic: 600 };

/** Ugerne før `ws` (op til n) som lister af aktiviteter – grundlag for at vurdere, hvad atleten plejer. */
function pastWeeks(game, ws, n = 4) {
  return Array.from({ length: n }, (_, i) => {
    const s = ws - (i + 1) * WEEK;
    return { start: s, acts: game.activities.filter((a) => a.start >= s && a.start < s + WEEK), bricks: game.bricks.filter((b) => b.run.start >= s && b.run.start < s + WEEK) };
  });
}

/** Kontrakt: bedst forventet belønning = værdi × andel af de seneste uger, hvor den ville være klaret. */
export function pickContract(game) {
  const k = game.contracts;
  const weeks = pastWeeks(game, k.weekStart);
  let best = null;
  for (const o of k.offered) {
    const c = o.contract;
    const p = weeks.length ? weeks.filter((w) => contractProgress(c, { activities: w.acts, bricks: w.bricks, weekStart: w.start, now: w.start + WEEK }).completed).length / weeks.length : 0.5;
    const value = c.reward.gold + (CHEST_VALUE[c.reward.chest] ?? 0);
    const score = value * (0.15 + p);
    if (!best || score > best.score) best = { id: c.id, score, p };
  }
  return best;
}

/** Boss: den, atleten i snit ville være kommet længst med i de seneste uger. */
export function pickBoss(game) {
  const w = game.bosses.currentWeek;
  if (!w) return null;
  const weeks = pastWeeks(game, w.weekStart);
  let best = null;
  for (const r of w.results) {
    const pct = weeks.reduce((s, x) => s + evaluateBoss(r.boss, x.acts, x.bricks, w.scale ?? game.race.scale, { prestige: game.prestige, weekStart: x.start, now: x.start + WEEK }).pct, 0) / Math.max(1, weeks.length);
    if (!best || pct > best.pct) best = { id: r.boss.id, pct };
  }
  return best;
}

/** Mandag: vælg kontrakt og boss. */
export function weeklyChoices(game, player, now) {
  let p = player;
  const k = game.contracts;
  if (!k.chosen && k.offered.length) {
    const c = pickContract(game);
    if (c) p = chooseContract(p, { weekKey: k.weekKey, weekStart: k.weekStart, offeredIds: k.offered.map((o) => o.contract.id) }, c.id, now);
  }
  const w = game.bosses.currentWeek;
  if (w?.newRules && !w.chosenId && w.results.length) {
    const b = pickBoss(game);
    if (b) p = { ...p, bossChoice: chooseBoss(p.bossChoice ?? {}, { key: w.key, offeredIds: w.results.map((r) => r.boss.id) }, b.id, now) };
  }
  return p;
}

/** Prøvelsesuge: markér de ture, der ligner en test (atleten gennemførte dem). */
export function markTrials(game, player, now) {
  let p = player;
  for (const s of game.trials.suggestions) p = markTrial(p, s.activityId, s.testId, now);
  return p;
}

/** Hvor meget er et stykke udstyr værd for netop denne atlet? Bonus × andel af de seneste ture, hvor det gælder. */
export function gearValue(gear, game) {
  if (!gear?.bonus) return 0;
  const recent = game.activities.slice(-40);
  if (!recent.length) return gear.bonus.pct * 0.3;
  return gear.bonus.pct * recent.filter((a) => gearApplies(gear, a)).length / recent.length;
}

const shopCtxFrom = (game, player, gold) => ({
  gold, level: game.points.level, classId: game.class.id,
  badges: new Set(game.badges.filter((b) => b.earned).map((b) => b.id)),
  badgeNames: {}, mastery: game.mastery,
  areas: new Set(game.areas.list.filter((a) => a.unlocked).map((a) => a.area.id)), areaNames: {}, player,
});
const wsCtxFrom = (game, gold, materials) => ({
  gold, materials, level: game.points.level, bikes: game.workshop.bikes, shoes: game.workshop.shoes,
  areas: new Set(game.areas.list.filter((a) => a.unlocked).map((a) => a.area.id)), areaNames: {},
});

/** Alle ting, der kan købes nu (med adgang), og deres pris – bruges af strategierne og af advarslerne. */
export function purchasable(game, player) {
  const out = [];
  const ctx = shopCtxFrom(game, player, Infinity);
  for (const g of GEAR) {
    if (g.consumable || g.merchant) continue;
    const c = canBuy(g, ctx);
    if (c.ok) out.push({ kind: 'gear', id: g.id, price: c.price, value: gearValue(g, game) });
  }
  const wctx = wsCtxFrom(game, Infinity, {});
  for (const b of game.workshop.bikes) {
    if (b.owned) {
      for (const c of b.components) {
        if (c.level >= MAX_COMPONENT_LEVEL) continue;
        const cost = upgradeCost(c.comp, c.level + 1);
        out.push({ kind: 'upgrade', bike: b.bike.id, comp: c.comp.id, price: cost.gold, cost, value: 0.02 });
      }
    } else if (!bikeLockReason(b.bike, wctx)) out.push({ kind: 'bike', id: b.bike.id, price: b.bike.price, value: 0.05 });
  }
  return out;
}

/** Fælles "gratis" skridt: åbn kister, lær færdigheder, vælg underklasse, servicér slidte dele. */
function freeSteps(state, profile) {
  let { game, player } = state;
  const { now, recompute } = state;
  // Kister
  if (game.chests.unopened.length) {
    const badges = new Set(game.badges.filter((b) => b.earned).map((b) => b.id));
    for (const chest of game.chests.unopened) player = openChest(player, chest, now, { badges }).player;
    game = recompute(player);
  }
  // Færdigheder: bedste ledige efter atletens fordeling af tid (restitution tæller som 0,25).
  const weight = { ...profile.share, rest: 0.25 };
  for (let guard = 0; guard < 30 && game.skills.free > 0; guard++) {
    const learned = game.skills.learned;
    const ctx = { level: game.skills.points, mastery: game.mastery, skills: learned };
    const options = SKILLS.filter((s) => !skillLockReason(s, ctx)).sort((a, b) => (weight[b.branch] ?? 0) * (b.tier) - (weight[a.branch] ?? 0) * (a.tier));
    if (!options.length) break;
    player = learnSkill(player, options[0].id, now, { level: game.skills.points, mastery: game.mastery });
    game = recompute(player);
  }
  // Underklasse for den nuværende klasse: den retning, der passer bedst til de seneste ture.
  if (game.points.level >= SUBCLASS_LEVEL && !game.subclass.current && SUBCLASSES[game.class.id]) {
    const recent = game.activities.slice(-30);
    const score = (sc) => recent.reduce((s, a) => { const fx = effectsFor([sc.effect], a, ''); return s + fx.points.reduce((x, y) => x + y.pct, 0) + fx.goldPct * 0.5; }, 0);
    const pick = [...SUBCLASSES[game.class.id]].sort((a, b) => score(b) - score(a))[0];
    player = chooseSubclass(player, game.class.id, pick.id, now, { level: game.points.level });
    game = recompute(player);
  }
  // Træningsbyen: vælg retning, når en bygning når trin 5 (skiftevis første og anden retning efter bygningens nummer)
  for (const [i, b] of (game.town?.buildings ?? []).entries()) {
    if (!b.needsChoice) continue;
    player = chooseTownBranch(player, b.id, b.building.branches[i % 2].id, now, { gold: game.gold.balance, level: b.level });
    game = recompute(player);
  }
  // Service af slidte komponenter og sko
  for (const b of game.workshop.bikes.filter((x) => x.owned)) {
    for (const c of b.components.filter((x) => x.worn)) {
      const ctx = wsCtxFrom(game, game.gold.balance, game.materials.balance);
      if (canAfford(serviceCost(c.level), ctx).ok) { player = serviceComponent(player, b.bike.id, c.comp.id, now, ctx); game = recompute(player); }
    }
  }
  for (const s of game.workshop.shoes.filter((x) => x.worn)) {
    const ctx = wsCtxFrom(game, game.gold.balance, game.materials.balance);
    try { player = serviceShoes(player, s.uid, now, ctx); game = recompute(player); } catch { /* ikke råd */ }
  }
  return { ...state, game, player };
}

/** Kan prisen betales – evt. ved at veksle guld til de bolte, der mangler? Returnerer { ok, bolts }. */
export function affordable(cost, game) {
  const gold = game.gold.balance, mats = game.materials.balance;
  const shortBolts = Math.max(0, (cost.mats?.bolte ?? 0) - (mats.bolte ?? 0));
  const others = Object.entries(cost.mats ?? {}).every(([k, v]) => k === 'bolte' || (mats[k] ?? 0) >= v);
  return { ok: others && gold >= (cost.gold ?? 0) + exchangeCost(shortBolts), bolts: shortBolts };
}

/** Udfør et køb fra purchasable(); returnerer ny spiller eller null. */
function doBuy(item, game, player, now) {
  try {
    if (item.kind === 'gear') {
      let p = buy(player, item.id, now, shopCtxFrom(game, player, game.gold.balance));
      const gear = gearById(item.id);
      const cur = game.gear.equipped[gear.slot]?.gear;
      if (!cur || gearValue(gear, game) >= gearValue(cur, game)) p = equip(p, p.purchases.at(-1).uid, now);
      return p;
    }
    if (item.kind === 'bike') return buyBike(player, item.id, now, wsCtxFrom(game, game.gold.balance, game.materials.balance));
    if (item.kind === 'upgrade') {
      const a = affordable(item.cost, game);
      if (!a.ok) return null;
      let p = player;
      let gold = game.gold.balance;
      const mats = { ...game.materials.balance };
      if (a.bolts > 0) { p = exchangeBolts(p, a.bolts, now, { gold }); gold -= exchangeCost(a.bolts); mats.bolte = (mats.bolte ?? 0) + a.bolts; }
      return upgradeComponent(p, item.bike, item.comp, now, wsCtxFrom(game, gold, mats));
    }
  } catch { return null; }
  return null;
}

/** Vælg den cykel, der passer bedst til de seneste ture (som aktiv). */
function pickActiveBike(state) {
  let { game, player } = state;
  const owned = game.workshop.bikes.filter((b) => b.owned && !b.bike.indoor);
  if (owned.length < 2) return state;
  const recent = game.activities.filter((a) => a.sport === 'bike' && a.subSport !== 'indoor').slice(-15);
  const score = (b) => recent.filter((a) => gearApplies(b.bike, a)).length * b.bike.bonus.pct;
  const best = [...owned].sort((a, b) => score(b) - score(a))[0];
  if (best && !best.active && score(best) > 0) { player = setActiveBike(player, best.bike.id, state.now); game = state.recompute(player); }
  return { ...state, game, player };
}

/** Købmanden: køb kasser med materialer og udstyr, hvis der er råd (efter øvrige køb). */
function merchantStep(state) {
  let { game, player } = state;
  const m = game.merchant;
  if (!m.bought && game.gold.balance >= m.offer.price * 1.5) {
    try { player = buyFromMerchant(player, m.weekKey, state.now, { gold: game.gold.balance }); game = state.recompute(player); } catch { /* ejer den */ }
  }
  return { ...state, game, player };
}

export const POLICIES = {
  greedy: {
    id: 'greedy', name: 'Grådig', text: 'Køber straks det bedste, der er råd til.',
    spend(state, profile) {
      let s = freeSteps(state, profile);
      for (let guard = 0; guard < 25; guard++) {
        const items = purchasable(s.game, s.player)
          .filter((x) => x.price <= s.game.gold.balance && (x.kind !== 'upgrade' || affordable(x.cost, s.game).ok))
          .filter((x) => x.kind !== 'gear' || x.value > 0.002)
          .sort((a, b) => b.value - a.value || b.price - a.price);
        if (!items.length) break;
        const p = doBuy(items[0], s.game, s.player, s.now);
        if (!p) break;
        s = { ...s, player: p, game: s.recompute(p) };
      }
      s = pickActiveBike(s);
      return merchantStep(s);
    },
  },
  saver: {
    id: 'saver', name: 'Sparer', text: 'Sparer op til det dyreste, der er adgang til, og køber det så.',
    spend(state, profile) {
      let s = freeSteps(state, profile);
      for (let guard = 0; guard < 10; guard++) {
        const items = purchasable(s.game, s.player).filter((x) => x.kind !== 'gear' || x.value > 0.002).sort((a, b) => b.price - a.price || b.value - a.value);
        const target = items[0];
        if (!target || target.price > s.game.gold.balance) break;
        if (target.kind === 'upgrade' && !affordable(target.cost, s.game).ok) {
          // Mangler andre materialer end bolte: køb i stedet det næstdyreste, der kan betales.
          const alt = items.find((x) => x.price <= s.game.gold.balance && (x.kind !== 'upgrade' || affordable(x.cost, s.game).ok));
          if (!alt) break;
          const p = doBuy(alt, s.game, s.player, s.now);
          if (!p) break;
          s = { ...s, player: p, game: s.recompute(p) };
          continue;
        }
        const p = doBuy(target, s.game, s.player, s.now);
        if (!p) break;
        s = { ...s, player: p, game: s.recompute(p) };
      }
      return pickActiveBike(s);
    },
  },
};

export { BIKES, BIKE_COMPONENTS };

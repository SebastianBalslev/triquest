// Simulér én atlet med én strategi uge for uge med spillets rigtige motor (computeGame) og config.
import { computeGame } from '../../src/game/engine.js';
import { computeStartPack } from '../../src/game/startpack.js';
import { normalizePlayer } from '../../src/game/gear.js';
import { GEAR, GEAR_CAP } from '../../src/config/gear.js';
import { generateAthlete, profileById } from './athletes.js';
import { POLICIES, weeklyChoices, markTrials, purchasable } from './policies.js';
import { rng, subSeed } from './rng.js';

const DAY = 86400000;
const WEEK = 7 * DAY;
const SPENT_KIND = { shop: 'udstyr', chest: null, merchant: 'købmand' };

/** Nøgletal for én uge ud fra spiltilstanden. */
export function weekMetrics(game, player, { week, ws, prev }) {
  const p = normalizePlayer(player);
  const weekCards = game.activityCards.filter((c) => c.start >= ws && c.start < ws + WEEK && !c.archived);
  const hours = weekCards.reduce((s, c) => s + (c.activity.duration ?? 0), 0) / 3600;
  const points = weekCards.reduce((s, c) => s + c.points, 0);
  const gearLike = (c) => c.bonuses.filter((b) => b.gear || b.bikeBonus || b.component || b.skill || b.subclass || b.set).reduce((s, b) => s + b.pct, 0);
  const bonusAvg = weekCards.length ? weekCards.reduce((s, c) => s + gearLike(c), 0) / weekCards.length : 0;
  const capShare = weekCards.length ? weekCards.filter((c) => gearLike(c) >= GEAR_CAP - 1e-6).length / weekCards.length : 0;
  const earnedBy = {};
  for (const l of game.gold.ledger) earnedBy[l.kind] = (earnedBy[l.kind] ?? 0) + l.amount;
  const ws_ = p.workshop;
  const spentBy = {
    udstyr: p.purchases.filter((x) => x.via === 'shop').reduce((s, x) => s + (x.price ?? 0), 0),
    kosmetik: p.cosmetics.reduce((s, x) => s + (x.price ?? 0), 0),
    cykler: ws_.bikes.reduce((s, x) => s + (x.price ?? 0), 0),
    opgraderinger: ws_.upgrades.reduce((s, x) => s + (x.cost?.gold ?? 0), 0),
    service: ws_.services.reduce((s, x) => s + (x.cost?.gold ?? 0), 0),
    omfordeling: p.respecs.reduce((s, x) => s + (x.price ?? 0), 0),
    købmand: p.merchant.reduce((s, x) => s + (x.price ?? 0), 0),
  };
  const shopGear = GEAR.filter((g) => !g.consumable && !g.merchant);
  const buyable = purchasable(game, player);
  const unlockedShop = shopGear.filter((g) => buyable.some((x) => x.kind === 'gear' && x.id === g.id) || game.gear.inventory.some((x) => x.gearId === g.id)).length / shopGear.length;
  const owned = game.workshop.bikes.filter((b) => b.owned);
  const active = game.workshop.bikes.find((b) => b.active);
  const counted = game.bosses.history.filter((b) => b.counts && !b.current);
  const days = game.energy.days.filter((d) => d.t >= ws && d.t < ws + WEEK);
  const energy = { Frisk: 0, Træt: 0, Overtrænet: 0 };
  for (const d of days) energy[d.label] = (energy[d.label] ?? 0) + 1;
  const matSum = (bag) => Object.values(bag ?? {}).reduce((s, v) => s + v, 0);
  const m = {
    week, ws, level: game.points.level, xp: game.points.total,
    mastery: { swim: game.mastery.swim.level, bike: game.mastery.bike.level, run: game.mastery.run.level },
    gold: { balance: game.gold.balance, earned: game.gold.earned, spent: game.gold.spent, earnedBy, spentBy },
    gearOwned: game.gear.inventory.filter((x) => !x.gear.consumable).length, shopUnlocked: unlockedShop,
    maxBuyable: buyable.reduce((mx, x) => Math.max(mx, x.price), 0),
    bonusAvg, capShare, gearCap: GEAR_CAP,
    bikes: owned.map((b) => b.bike.id), bikeMastery: active?.mastery.level ?? 1,
    componentAvg: active ? active.components.reduce((s, c) => s + c.level, 0) / active.components.length : 1,
    materials: { earned: matSum(game.materials.earned), spent: matSum(game.materials.spent), balance: matSum(game.materials.balance) },
    skills: { learned: game.skills.learned.size, free: game.skills.free },
    areas: game.areas.list.filter((a) => a.unlocked).map((a) => a.area.id),
    bosses: { defeated: counted.filter((b) => b.defeated).length, total: counted.length },
    contracts: { completed: game.contracts.completed.length, chosen: game.contracts.history.filter((c) => c.weekStart + WEEK <= game.now).length },
    chests: { opened: game.chests.list.filter((c) => c.opened).length, earned: game.chests.list.length },
    badges: game.badges.filter((b) => b.earned).length,
    energy, hours, points, pph: hours > 0 ? points / hours : null,
    subclass: Object.values(game.subclass.all).find(Boolean)?.name ?? null,
    epicGear: game.gear.inventory.some((x) => ['epic', 'legendary'].includes(x.gear.rarity)),
    town: Object.fromEntries([...(game.town?.buildings ?? []), ...(game.town?.extras ?? []).filter((x) => x.unlocked)].map((b) => [b.id, b.level])),
    townTiers: Object.fromEntries([...(game.town?.buildings ?? []), ...(game.town?.extras ?? [])].map((b) => [b.id, b.name])),
    townMax: Object.fromEntries([...(game.town?.buildings ?? []), ...(game.town?.extras ?? [])].map((b) => [b.id, b.max])),
    townOrn: [...(game.town?.buildings ?? []), ...(game.town?.extras ?? [])].reduce((s2, b) => s2 + (b.ornaments?.count ?? 0), 0),
    quarters: (game.town?.quarters ?? []).filter((q) => q.unlocked).map((q) => q.name),
    parties: (game.town?.residents.milestones ?? []).filter((x) => x.reached).map((x) => x.n),
    residents: game.town?.residents.count ?? 0,
    construction: [...(game.town?.buildings ?? []), ...(game.town?.extras ?? []).filter((x) => x.unlocked)].filter((b) => b.construction).map((b) => `${b.id}:${b.level}`),
    branches: Object.fromEntries((game.town?.buildings ?? []).filter((b) => b.branch).map((b) => [b.id, b.branch.name])),
    appearance: game.appearance?.stage.name ?? null,
    winterDecor: game.town?.winter?.count ?? 0,
    attrs: Object.fromEntries((game.attributes ?? []).map((x) => [x.id, x.value])),
  };
  // Oplåsninger i ugen (til tidslinjen og advarslen "intet nyt at låse op")
  const ev = [];
  if (prev) {
    if (m.level > prev.level) ev.push(`Niveau ${m.level}`);
    for (const a of m.areas) if (!prev.areas.includes(a)) ev.push(`Område: ${game.areas.list.find((x) => x.area.id === a).area.name}`);
    for (const b of m.bikes) if (!prev.bikes.includes(b)) ev.push(`Cykel: ${game.workshop.bikes.find((x) => x.bike.id === b).bike.name}`);
    if (m.subclass && !prev.subclass) ev.push(`Underklasse: ${m.subclass}`);
    if (m.epicGear && !prev.epicGear) ev.push('Første episke udstyr');
    if (m.skills.learned > prev.skills.learned) ev.push(`Færdigheder: +${m.skills.learned - prev.skills.learned}`);
    if (m.badges > prev.badges) ev.push(`Badges: +${m.badges - prev.badges}`);
    if (m.gearOwned > prev.gearOwned) ev.push(`Udstyr: +${m.gearOwned - prev.gearOwned}`);
    if (m.shopUnlocked > prev.shopUnlocked + 1e-9) ev.push('Nyt i butikken');
    for (const [id, lvl] of Object.entries(m.town)) {
      if (!(prev.town?.[id] > 0) && ['havnebad', 'vaerksted', 'bjergbane', 'vandrerhjem', 'skiftezone', 'museum'].includes(id)) ev.push(`Ny bygning: ${m.townTiers[id]}`);
      else if (lvl > (prev.town?.[id] ?? 0)) ev.push(`By: ${m.townTiers[id]} (trin ${lvl})`);
    }
    for (const [id, name] of Object.entries(m.branches)) if (!prev.branches?.[id]) ev.push(`Byretning: ${name}`);
    for (const q of m.quarters) if (!prev.quarters?.includes(q)) ev.push(`Bykvarter: ${q}`);
    for (const n of m.parties) if (!prev.parties?.includes(n)) ev.push(`Byfest: ${n} indbyggere`);
    if (m.townOrn > (prev.townOrn ?? 0)) ev.push(`Bypynt: +${m.townOrn - (prev.townOrn ?? 0)}`);
    for (const p of (game.town?.winter?.pieces ?? []).slice(prev.winterDecor ?? 0)) ev.push(`Vinterpynt: ${p.name}`);
    for (const c of m.construction) if (!prev.construction?.includes(c)) ev.push(`Byggeplads: ${m.townTiers[c.split(':')[0]]}`);
    if (m.appearance && m.appearance !== prev.appearance) ev.push(`Udseende: ${m.appearance}`);
  } else {
    ev.push(`Start: niveau ${m.level}`);
    for (const a of m.areas) ev.push(`Område: ${game.areas.list.find((x) => x.area.id === a).area.name}`);
  }
  m.events = ev;
  m.unlocks = ev.filter((e) => !e.startsWith('Start')).length;
  // Belønninger ud over det almindelige guld pr. kort (til reglen "uger uden nogen belønning").
  m.rewardCounts = {
    chests: m.chests.earned, bosses: m.bosses.defeated, contracts: m.contracts.completed, badges: m.badges,
    records: game.gold.ledger.filter((l) => l.kind === 'record').length, milestones: game.milestones?.list?.length ?? 0, level: m.level,
  };
  const special = ev.filter((e) => /^(Område|Cykel|Underklasse|Første episke|Færdigheder|By:|Ny bygning|Byretning|Bykvarter|Byfest|Bypynt|Udseende)/.test(e)).length;
  m.townNews = ev.filter((e) => /^(By:|Ny bygning|Byretning|Bykvarter|Byfest|Bypynt|Byggeplads|Vinterpynt)/.test(e)).length;
  m.rewards = prev ? Object.keys(m.rewardCounts).reduce((s, k) => s + Math.max(0, m.rewardCounts[k] - (prev.rewardCounts?.[k] ?? 0)), 0) + special : 1;
  return m;
}

/** Kør én simulering. Returnerer { profile, policy, seed, weeks: [nøgletal], athlete-info }. */
export function simulate({ profile, policy = 'greedy', seed = 1, weeks = 52 }) {
  const prof = typeof profile === 'string' ? profileById(profile) : profile;
  if (!prof) throw new Error(`Ukendt profil: ${profile}`);
  const pol = POLICIES[policy];
  if (!pol) throw new Error(`Ukendt strategi: ${policy}`);
  const ath = generateAthlete(prof, { seed, weeks });
  const r = rng(subSeed(seed, `${prof.id}:${policy}`));
  let player = normalizePlayer({ bossRulesFrom: ath.start });
  const out = [];
  let prev = null;
  for (let w = 0; w < weeks; w++) {
    const ws = ath.start + w * WEEK;
    const known = (t) => ath.activities.filter((a) => a.start < t);
    // Mandag: vælg kontrakt og boss (kun ture efter valget tæller).
    const monday = ws + 60000;
    let game = computeGame(known(monday), ath.settings, monday, { player });
    player = weeklyChoices(game, player, monday);
    // Søndag aften: ugen er gået.
    const now = ws + WEEK - 60000;
    const acts = known(now);
    const recompute = (p) => computeGame(acts, ath.settings, now, { player: p });
    game = recompute(player);
    // Startpakke (første import med forhistorie) – som appen gør det.
    if (!player.startPack && game.prehistory.count) {
      const pack = computeStartPack(game.prehistory, now);
      if (pack) { player = { ...player, startPack: pack }; game = recompute(player); }
    }
    if (game.trials.suggestions.length && r.chance(Math.max(0.5, prof.trialRate))) { player = markTrials(game, player, now); game = recompute(player); }
    const s = pol.spend({ game, player, now, recompute }, prof);
    player = s.player;
    game = s.game;
    const m = weekMetrics(game, player, { week: w + 1, ws, prev });
    out.push(m);
    prev = m;
  }
  return { profile: prof.id, profileName: prof.name, policy: pol.id, policyName: pol.name, seed, raceWeek: weeks, injury: prof.injury ?? null, weeks: out };
}

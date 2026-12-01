// Spilmotoren: beregner hele spiltilstanden ud fra aktiviteter + indstillinger.
// Den er en ren funktion, så den er nem at teste og altid i sync med data.
import { HISTORY_DAYS, BONUS, BRICK, levelFor } from '../config/game.js';
import { RACE_DISTANCES, SPORTS, TRI_SPORTS } from '../config/distances.js';
import { DAY, WEEK, dayKey, startOfWeek, startOfDay } from '../util/date.js';
import { effectiveMaxHr } from './zones.js';
import { rawPoints, normalizedPoints, baselineFrom, progressBonus, stabilityBonus, finalPoints } from './points.js';
import { classFor } from './classes.js';
import { seasonFor } from './seasons.js';
import { findBricks } from './combos.js';
import { energyTimeline, energyLevel } from './energy.js';
import { rarityFor } from './cards.js';
import { bossWeeks } from './bosses.js';
import { evaluateBadges } from './badges.js';
import { activityTrimp, dailyLoad, acwr, acwrSeries } from './load.js';
import { LOAD } from '../config/load.js';
import { computeRecords, recordBoard } from './records.js';
import { RECORD_BONUS } from '../config/records.js';
import { aerobicStats } from './aerobic.js';
import { gearBonuses, energyBoosts, equippedAt, inventory, activeCoupon, normalizePlayer } from './gear.js';
import { computeGold } from './economy.js';
import { computeAttributes } from './character.js';
import { trialResults, trialAnchor, trialAttributeBonus, lthrAt, isTrialWeek, nextTrialWeek, trialSuggestions } from './trials.js';
import { TRIALS } from '../config/trials.js';
import { exploreCells, explorePoints, visibleCells } from './explorer.js';
import { drawContracts, contractProgress, contractById } from './contracts.js';
import { weekKey } from '../util/date.js';
import { earnedChests, chestGold, resolveStyle, ownedCosmetics } from './chests.js';
import { chapters, mentorMessages } from './story.js';
import { prognosisFromGame, prepFromGame, finaleState } from './finale.js';
import { gameStartOf, isPrehistory } from './startpack.js';
import { computeMaterials } from './materials.js';
import { applyRested } from './rested.js';
import { appearanceFor } from './appearance.js';
import { thenNowAll } from './thennow.js';
import { buildTown } from './town.js';
import { TOWN } from '../config/town.js';
import { levelMilestones, currentMilestones } from './milestones.js';
import { simulateWorkshop, shoeWear, exchangedBolts } from './workshop.js';
import { subclassEffects, setEffects, setCounts, activeSets, subclassAt, merchantOffer, merchantMaterials } from './unlocks.js';
import { SUBCLASSES, SUBCLASS_LEVEL } from '../config/subclasses.js';
import { weeklyHoursBefore, personalScale, scaleContract } from './scaling.js';
import { PERSONAL_SCALE } from '../config/scaling.js';
import { AREAS, areaRequirements, areaUnlocked, bossPool, kmBefore, currentArea } from './areas.js';
import { skillsAt, skillEffects, restEffects, sportMastery, respecPrice, pointsSpent } from './skills.js';
import { GEAR_CAP } from '../config/gear.js';

const mergeMods = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] ?? 0) + v; return o; };

export const DEFAULT_SETTINGS = { raceDistance: 'olympic', raceDate: null, maxHr: null, restHr: null, playerName: '', createdAt: null, sound: false, vibrate: true, avatar: null, avatarColor: null };

export function computeGame(rawActivities, settingsIn = {}, now = Date.now(), extras = {}) {
  const player = normalizePlayer(extras.player);
  const settings = { ...DEFAULT_SETTINGS, ...settingsIn };
  const race = RACE_DISTANCES[settings.raceDistance] ?? RACE_DISTANCES.olympic;
  const raceDate = settings.raceDate ? new Date(settings.raceDate).getTime() : null;
  const activities = [...rawActivities].filter((a) => a.start <= now).sort((a, b) => a.start - b.start);
  const maxHr = effectiveMaxHr(settings, activities);
  // Spillets startdato: aktiviteter før den er "forhistorie" – de bruges til normalisering, klasse, zoner,
  // skaderisiko, statistik, egenskaber og rekorder, men giver ingen belønning.
  const gameStart = gameStartOf(settings);
  const carry = player.carry ?? null; // overført fra tidligere sæsoner (Ny sæson+)

  // 1) Berig aktiviteter med zone og råpoint.
  const restHr = settings.restHr || LOAD.defaultRestHr;
  // Prøvelser først: de giver tærskelpuls, som bestemmer zonerne for ture efter testen.
  const anchor = trialAnchor(settings, activities[0]?.start);
  const trials = trialResults(activities, player.trials ?? [], { anchor, raceDate });
  const enriched = activities.map((a) => {
    const t = activityTrimp(a, { maxHr, restHr });
    const lthr = a.sport === 'run' || a.sport === 'bike' ? lthrAt(trials, a.sport, a.start) : null;
    return { ...a, ...rawPoints(a, maxHr, lthr), lthr, trimp: t.trimp, trimpMethod: t.method };
  });
  const daily = dailyLoad(enriched);
  const firstDay = enriched[0]?.start ?? null;

  // 2) Brick/combo.
  const bricks = findBricks(enriched);
  const brickIds = new Set(bricks.flatMap((b) => [b.bike.id, b.run.id]));
  enriched.forEach((a) => { a.isBrick = brickIds.has(a.id); });

  const post = enriched.filter((a) => !isPrehistory(a, gameStart));
  const bricksPost = bricks.filter((b) => !isPrehistory(b.bike, gameStart));

  // 2a) Værkstedet: hvilken cykel, slid, cykeldele og mesterskab (kun ture efter startdatoen).
  const shop = simulateWorkshop(post, player, now);

  // 2b) Færdigheder (kun dem, der var lært, da turen startede).
  const skillFx = new Map(post.map((a) => [a.id, skillEffects(a, skillsAt(player, a.start))]));
  const restFx = (t) => (t >= gameStart ? restEffects(skillsAt(player, t)) : { energy: 0, water: 0 });

  // 3) Energi dag for dag (engangsudstyr, sadlen efter lange ture og færdigheder).
  const boosts = energyBoosts(player);
  for (const a of post) {
    const e = (shop.byActivity.get(a.id)?.energy ?? 0) + (skillFx.get(a.id)?.energy ?? 0);
    if (e) boosts.set(dayKey(a.start), (boosts.get(dayKey(a.start)) ?? 0) + e);
  }
  const energyDays = energyTimeline(enriched, { until: now, raceDate, boosts, restBonus: (t) => restFx(t).energy });
  const energyByDay = new Map(energyDays.map((d) => [d.key, d]));

  // 3a) Udforskeren: nye felter pr. tur.
  const explorer = exploreCells(enriched);

  // 3b) Personlige rekorder (kronologisk, så hvert kort ved, om det satte en ny rekord).
  const records = computeRecords(enriched);

  // 4) Aktivitetskort.
  const cards = [];
  const cardMods = new Map(); // materialebonus fra underklasse og sæt pr. tur
  let lo = 0;
  for (let i = 0; i < enriched.length; i++) {
    const a = enriched[i];
    while (enriched[lo].start < a.start - HISTORY_DAYS * DAY) lo++;
    const history = enriched.slice(lo, i);
    const base = normalizedPoints(a.raw, baselineFrom(history));
    const bonuses = [];
    const cls = classFor(history);
    if (cls.weakest && a.sport === cls.weakest) bonuses.push({ label: `Svagest disciplin (${SPORTS[a.sport].short})`, pct: BONUS.weakestSport });
    const season = seasonFor(a.start, raceDate);
    if (season.bonus.test(a, { maxHr })) bonuses.push({ label: season.bonus.label, pct: season.bonus.pct });
    if (progressBonus(a, history)) bonuses.push({ label: 'Sund fremgang', pct: BONUS.progress });
    if (stabilityBonus(a, history)) bonuses.push({ label: 'Stabilitet', pct: BONUS.stability });
    // Udstyr virker kun, hvis det var taget på, før turen startede (ingen point bagud). Cykel og cykeldele deler loftet.
    const fx = shop.byActivity.get(a.id);
    const sk = skillFx.get(a.id);
    const sc = subclassEffects(a, cls.id, player);
    const st = setEffects(a, player);
    cardMods.set(a.id, mergeMods(sc?.mats, st.mats));
    const extra = [...(fx?.points ?? []), ...(sk?.points ?? []), ...(sc?.points ?? []), ...st.points];
    bonuses.push(...gearBonuses(a, player, GEAR_CAP, { extra, worn: fx?.wornShoes }).filter((b) => b.pct > 0));
    const archived = isPrehistory(a, gameStart);
    // Rekorder i forhistorien er udgangspunktet – kun nye rekorder efter start giver bonus.
    const newRecords = archived ? [] : records.byActivity.get(a.id) ?? [];
    if (newRecords.length) bonuses.push({ label: `${RECORD_BONUS.label}: ${newRecords.map((r) => r.def.label).join(', ')}`, pct: RECORD_BONUS.pct, record: true });
    const day = energyByDay.get(dayKey(a.start));
    const energyFactor = day?.factor ?? 1;
    const newCells = archived ? 0 : explorer.newByActivity.get(a.id) ?? 0;
    const explore = explorePoints(newCells);
    const wouldPoints = finalPoints(base, bonuses, energyFactor) + explore;
    const points = archived ? 0 : wouldPoints;
    cards.push({
      id: a.id, type: 'activity', activity: a, sport: a.sport, start: a.start,
      zone: a.zone, method: a.method, raw: a.raw, base: Math.round(base), bonuses,
      energyFactor, energyLabel: day?.label ?? 'Frisk', points,
      // Sjældenheden afspejler træningen, ikke nye felter i Udforskeren.
      rarity: rarityFor(wouldPoints - explore, bonuses.length), season: season.id, classId: cls.id, isBrick: a.isBrick,
      newRecords, newCells, explorePoints: explore, archived, wouldPoints,
      bike: fx?.bike ?? null, goldPct: (fx?.goldPct ?? 0) + (sk?.goldPct ?? 0) + (sc?.goldPct ?? 0) + st.goldPct, wornParts: fx?.worn ?? [],
    });
  }
  const cardById = new Map(cards.map((c) => [c.id, c]));

  // 4a) Udhvilet XP efter en pause (kun XP – kortets point og dermed guldet er uændret).
  const rested = applyRested(enriched, cards, now);

  // 5) Combo-kort.
  const comboCards = bricks.map((b) => {
    const sum = (cardById.get(b.bike.id)?.wouldPoints ?? 0) + (cardById.get(b.run.id)?.wouldPoints ?? 0);
    const wouldPoints = Math.max(BRICK.minPoints, Math.round(sum * BRICK.shareOfPoints));
    const archived = isPrehistory(b.bike, gameStart);
    return { id: b.id, type: 'combo', start: b.run.start, sport: 'combo', brick: b, points: archived ? 0 : wouldPoints, wouldPoints, archived, rarity: wouldPoints >= 120 ? 'legendary' : 'epic', bonuses: [] };
  });

  // 6) Områder og bosser. Ugens bosser trækkes fra de områder, der var låst op ved ugens start
  //    (niveau = XP fra kort, prøvelser, startpakke og bosser i tidligere uger).
  const trialsPost = trials.filter((t) => t.start >= gameStart);
  const startXp = carry ? carry.xp : player.startPack?.xp ?? 0;
  const carriedAreas = new Set(carry?.areas ?? []);
  const xpCards = [...cards, ...comboCards];
  const areaStatsAt = (t, bossXp) => {
    const before = xpCards.filter((c) => c.start < t);
    const trialN = trialsPost.filter((x) => x.start < t).length;
    const xp = before.reduce((s2, c) => s2 + c.points + (c.restedXp ?? 0), 0) + trialN * TRIALS.points + startXp + bossXp;
    return { km: kmBefore(post, t), trials: trialN, level: levelFor(xp).level, mastery: sportMastery(cards.filter((c) => c.start < t), carry?.mastery) };
  };
  const unlockedSet = (stats) => new Set(AREAS.filter((a) => carriedAreas.has(a.id) || areaUnlocked(a, stats)).map((a) => a.id));
  const areaFirst = new Map();
  const poolFor = (ws, prior) => {
    const bossXp = prior.flatMap((w) => w.results).filter((r) => r.counts && r.defeated).reduce((s2, r) => s2 + r.boss.reward, 0);
    const set = unlockedSet(areaStatsAt(ws, bossXp));
    for (const id of set) if (!areaFirst.has(id)) areaFirst.set(id, ws);
    return bossPool(set);
  };
  // Personlig skala: bosser og kontrakter følger spillerens gennemsnitlige træning de sidste 4 uger.
  const hoursCache = new Map();
  const hoursBefore = (ws) => { if (!hoursCache.has(ws)) hoursCache.set(ws, weeklyHoursBefore(enriched, ws)); return hoursCache.get(ws); };
  const bossScaleFor = (ws) => personalScale(hoursBefore(ws), PERSONAL_SCALE.boss);
  const contractScaleFor = (ws) => personalScale(hoursBefore(ws), PERSONAL_SCALE.contract) ?? 1;
  const weeks = bossWeeks(post, bricksPost, { now, raceScale: race.scale, scaleFor: bossScaleFor, list: poolFor, choices: player.bossChoice ?? {}, rulesFrom: player.bossRulesFrom ?? null, prestige: player.prestige ?? 0 });
  const bossHistory = weeks.flatMap((w) => w.results.map((r) => ({ ...r, weekStart: w.weekStart, key: w.key, current: w.current, newRules: w.newRules })));
  const countedBosses = bossHistory.filter((b) => b.counts);
  const currentBosses = weeks.find((w) => w.current)?.results ?? [];

  // 7) Point og niveau.
  const bossPoints = countedBosses.filter((b) => b.defeated).reduce((s, b) => s + b.boss.reward, 0);
  const cardPoints = cards.reduce((s, c) => s + c.points, 0);
  const comboPoints = comboCards.reduce((s, c) => s + c.points, 0);
  const trialPoints = trialsPost.length * TRIALS.points;
  // Start-XP: startXp ovenfor (startpakken – eller overført XP fra tidligere sæsoner, der allerede indeholder den).
  const totalPoints = cardPoints + comboPoints + bossPoints + trialPoints + startXp + rested.total;

  // 8) Badges.
  const allCards = [...cards, ...comboCards].sort((a, b) => a.start - b.start);
  const explorerPost = {
    order: [...explorer.cells.values()].filter((c) => c.at >= gameStart).map((c) => c.at).sort((a, b) => a - b),
    newRegionActivities: explorer.newRegionActivities.filter((r) => r.at >= gameStart),
  };
  const evaluated = evaluateBadges({
    activities: post, bricks: bricksPost, energyDays: energyDays.filter((d) => d.t >= gameStart), // kun dage efter start
    cards: allCards.filter((c) => !c.archived),
    bossHistory: countedBosses, race, maxHr, settings, explorer: explorerPost,
  });
  // Badges fra tidligere sæsoner beholdes.
  const carried = new Map((carry?.badges ?? []).map((b) => [b.id, b.at]));
  const badges = evaluated.map((b) => (carried.has(b.id) && (!b.earned || carried.get(b.id) < b.at) ? { ...b, earned: true, at: carried.get(b.id), carried: true } : b));

  // 8a) Ugens kontrakter: tilbuddet afhænger af sæson, klasse og skaderisiko ved ugens start (deterministisk).
  const contractCtx = (ws) => {
    const before = enriched.filter((a) => a.start >= ws - HISTORY_DAYS * DAY && a.start < ws);
    const cls = classFor(before);
    return { weekKey: weekKey(ws), season: seasonFor(ws, raceDate).id, classId: cls.id, weakest: cls.weakest, acwrStatus: acwr(daily, ws - 1, firstDay).status, scale: contractScaleFor(ws) };
  };
  const contractResults = Object.entries(player.contracts ?? {}).map(([key, choice]) => {
    const base = contractById(choice.id);
    if (!base) return null;
    const c = scaleContract(base, contractScaleFor(choice.weekStart)); // kravet, som det var i ugen
    return { weekKey: key, weekStart: choice.weekStart, contract: c, chosenAt: choice.at, ...contractProgress(c, { activities: post, bricks: bricksPost, weekStart: choice.weekStart, now, from: choice.at }) };
  }).filter(Boolean).sort((a, b) => a.weekStart - b.weekStart);
  const thisWeek = startOfWeek(now);
  const curCtx = contractCtx(thisWeek);
  const offered = drawContracts(curCtx).map((c) => ({ contract: scaleContract(c, curCtx.scale) }));
  const completedContracts = contractResults.filter((r) => r.completed);

  // 8a2) Kister fra prøvelser, kontrakter og bosser (kun uger med de nye bosregler).
  // 8a1) Delbelønninger på niveau-baren (25/50/75 % af hvert niveau) ud fra XP over tid.
  const xpEvents = [
    ...cards.filter((c) => !c.archived).map((c) => ({ at: c.start, xp: c.points + (c.restedXp ?? 0) })),
    ...comboCards.filter((c) => !c.archived).map((c) => ({ at: c.start, xp: c.points })),
    ...countedBosses.filter((b) => b.defeated).map((b) => ({ at: b.defeatedAt, xp: b.boss.reward })),
    ...trialsPost.map((t) => ({ at: t.start, xp: TRIALS.points })),
  ];
  const milestones = levelMilestones(xpEvents, startXp);

  // 8a1b) Træningsbyen: byens tal lægges sammen på tværs af sæsoner (kun træning efter startdatoen tæller).
  const town = buildTown({
    activities: post, raceDistance: settings.raceDistance, bossHistory: countedBosses, trials: trialsPost, now,
    restDays: energyDays.filter((d) => d.type === 'rest' && d.t >= gameStart && d.t + DAY <= now),
    level: levelFor(totalPoints).level, bricks: bricksPost.length, cells: explorerPost.order.length,
    badges: badges.filter((b) => b.earned).length, badgeList: badges.filter((b) => b.earned),
    upgrades: player.workshop?.upgrades?.length ?? 0, choices: player.townChoices ?? {}, carried: carry?.town ?? null,
  });
  const chestList = earnedChests({ trials: trialsPost, contracts: completedContracts, bosses: countedBosses.filter((b) => b.defeated && b.newRules) });
  if (player.startPack?.chest) chestList.unshift({ id: 'startpakke', tier: player.startPack.chest, source: 'start', label: 'Startpakke', at: player.startPack.at });
  for (const m of town.residents.milestones.filter((x) => x.reached && !x.carried)) chestList.push({ id: `by-indbyggere-${m.n}`, tier: TOWN.residents.chest, source: 'town', label: `Byfest: ${m.n} indbyggere`, at: m.at });
  for (const m of milestones) if (m.reward.kind === 'chest') chestList.push({ id: `delbeloenning-${m.id}`, tier: m.reward.tier, source: 'level', label: `Delbelønning: ${Math.round(m.frac * 100)} % mod niveau ${m.level + 1}`, at: m.at });
  for (const c of carry?.chests ?? []) if (!chestList.some((x) => x.id === c.id)) chestList.push({ ...c, carried: true });
  const chests = chestList.map((c) => ({ ...c, opened: player.chests[c.id] ?? null }));

  // 8a3) Materialer (kun efter startdatoen).
  const materials = computeMaterials({
    activities: post, maxHr, modsFor: (a) => mergeMods(mergeMods(shop.byActivity.get(a.id)?.mats, skillFx.get(a.id)?.mats), cardMods.get(a.id)),
    restDays: energyDays.filter((d) => d.type === 'rest' && d.t >= gameStart && d.t + DAY <= now).map((d) => ({ t: d.t, mod: restFx(d.t).water })),
    bosses: countedBosses.filter((b) => b.defeated), chests: chests.filter((c) => !c.carried),
    extra: [...(carry?.materials ? [{ at: carry.at, mats: carry.materials, label: 'Tidligere sæsoner' }] : []), ...merchantMaterials(player), ...exchangedBolts(player),
      ...milestones.filter((m) => m.reward.kind === 'materials').map((m) => ({ at: m.at, mats: m.reward.mats, label: `Delbelønning: ${Math.round(m.frac * 100)} % mod niveau ${m.level + 1}` }))],
  }, player);

  // 8b) Guld.
  const newRecordList = [...records.byActivity.values()].flat().filter((r) => r.start >= gameStart);
  const newCellsPost = explorerPost.order.length;
  const gold = computeGold({
    cards: allCards.map((c) => ({ start: c.start, points: c.points, goldPct: c.goldPct ?? 0, label: c.type === 'combo' ? 'Combo' : c.activity?.name })),
    bossHistory: countedBosses, badges: badges.filter((b) => !b.carried), records: newRecordList, trials: trialsPost, contracts: completedContracts, chestGold: chestGold(player), milestones,
    newCells: newCellsPost, newCellsAt: explorerPost.order.at(-1), carriedGold: carry?.goldEarned ?? 0, carriedAt: carry?.at ?? 0,
  }, player);

  // 8c) Mesterskab pr. sportsgren og færdighedspoint (ét pr. niveau).
  const mastery = sportMastery(cards, carry?.mastery);
  // Områder nu (med fuldt niveau inkl. alle bosser).
  const statsNow = { km: kmBefore(post, Infinity), trials: trialsPost.length, level: levelFor(totalPoints).level, mastery };
  const areaList = AREAS.map((a) => {
    const reqs = areaRequirements(a, statsNow);
    const unlocked = carriedAreas.has(a.id) || reqs.every((x) => x.done);
    const progress = reqs.length ? reqs.reduce((s2, x) => s2 + Math.min(1, x.have / x.need), 0) / reqs.length : 1;
    return { area: a, reqs, unlocked, progress, unlockedAt: unlocked ? (a.req ? areaFirst.get(a.id) ?? now : gameStart > 0 && Number.isFinite(gameStart) ? gameStart : 0) : null, carried: carriedAreas.has(a.id) };
  });
  const learned = skillsAt(player, now);
  const skillState = { learned, points: levelFor(totalPoints).level, spent: pointsSpent(learned), free: levelFor(totalPoints).level - pointsSpent(learned), respecPrice: respecPrice(player) };

  // 9) Aktuel status.
  const aerobic = aerobicStats(enriched, { now, maxHr });
  const recent = enriched.filter((a) => a.start > now - HISTORY_DAYS * DAY);
  const currentClass = classFor(recent);
  const currentSeason = seasonFor(now, raceDate);
  const today = energyDays[energyDays.length - 1];
  const energy = today ? today.end : 80;
  const lastHard = today?.hardStreak ?? 0;

  const game = {
    settings, race, raceDate, maxHr, now,
    activities: enriched, cards: allCards, activityCards: cards, comboCards, bricks,
    energy: { value: energy, level: energyLevel(energy), hardStreak: lastHard, days: energyDays },
    class: currentClass, season: currentSeason,
    bosses: { current: currentBosses, weeks, history: bossHistory, currentWeek: weeks.find((w) => w.current) ?? null },
    badges,
    points: { total: totalPoints, cards: cardPoints, combos: comboPoints, bosses: bossPoints, trials: trialPoints, rested: rested.total, ...levelFor(totalPoints) },
    rested: rested.status,
    milestones: { list: milestones, current: currentMilestones(totalPoints) },
    town,
    weekly: weeklyStats(enriched, allCards, now),
    aerobic,
    gold,
    materials,
    mastery,
    skills: skillState,
    areas: { list: areaList, current: currentArea(areaList), stats: statsNow },
    sets: { counts: setCounts(player, now), active: activeSets(player, now) },
    subclass: { level: SUBCLASS_LEVEL, current: subclassAt(player, currentClass.id, now), choices: SUBCLASSES[currentClass.id] ?? [], all: Object.fromEntries(Object.keys(SUBCLASSES).map((k) => [k, subclassAt(player, k, now)])) },
    merchant: { weekKey: weekKey(thisWeek), offer: merchantOffer(weekKey(thisWeek), player), bought: player.merchant.find((m) => m.weekKey === weekKey(thisWeek)) ?? null },
    player,
    gear: { equipped: equippedAt(player, now), inventory: inventory(player, now), coupon: activeCoupon(player) },
    workshop: { ...shop, shoes: shoeWear(shop, inventory(player, now)) },
    attributes: computeAttributes({ load: { current: acwr(daily, now, firstDay) }, records: recordBoard(records.board), aerobic, activities: enriched, trialBonus: trialAttributeBonus(trials), gameStart, carriedWeeks: carry?.town?.stableWeeks ?? 0 }),
    chests: { list: chests, unopened: chests.filter((c) => !c.opened) },
    style: resolveStyle(player),
    cosmetics: ownedCosmetics(player),
    contracts: {
      weekKey: curCtx.weekKey, weekStart: thisWeek, offered, restOnly: curCtx.acwrStatus === 'red', scale: curCtx.scale, hours: hoursBefore(thisWeek),
      chosen: contractResults.find((r) => r.weekKey === curCtx.weekKey) ?? null,
      history: contractResults, completed: completedContracts,
    },
    explorer: {
      total: explorer.cells.size,
      regions: explorer.regions.size,
      cells: explorer.cells,
      visible: visibleCells([...explorer.cells.keys()], settings.privacyZone),
      thisWeek: [...explorer.cells.values()].filter((c) => c.at >= startOfWeek(now)).length,
    },
    trials: {
      results: trials, anchor,
      isTrialWeek: isTrialWeek(startOfWeek(now), anchor, raceDate),
      nextWeek: nextTrialWeek(anchor, raceDate, now),
      suggestions: isTrialWeek(startOfWeek(now), anchor, raceDate) ? trialSuggestions(post, { weekStart: startOfWeek(now), marks: player.trials ?? [], maxHr }) : [],
    },
    records: { board: recordBoard(records.board), all: records.board },
    load: { current: acwr(daily, now, firstDay), series: acwrSeries(daily, now, firstDay), daily, restHr },
    journey: journey(allCards, settings, raceDate, now, enriched),
  };
  // Historie og træner bygger på den færdige tilstand.
  const pre = enriched.filter((a) => isPrehistory(a, gameStart));
  game.prehistory = {
    gameStart: Number.isFinite(gameStart) ? gameStart : null,
    count: pre.length,
    points: allCards.filter((c) => c.archived).reduce((s, c) => s + c.wouldPoints, 0),
    first: pre[0]?.start ?? null,
    last: pre.at(-1)?.start ?? null,
  };
  game.appearance = appearanceFor(game.points.level, game.attributes);
  game.thenNow = thenNowAll(enriched, gameStart);
;
  game.startPack = player.startPack ?? null;
  game.prestige = player.prestige ?? 0;
  game.races = player.races ?? [];
  game.finale = { ...finaleState(game, player), prognosis: raceDate ? prognosisFromGame(game) : null, prep: prepFromGame(game) };
  game.chapters = chapters(game);
  game.mentor = mentorMessages(game);
  return game;
}

/** Ugestatistik (op til 26 uger tilbage). */
export function weeklyStats(activities, cards, now, maxWeeks = 26) {
  if (!activities.length) return [];
  const first = Math.max(startOfWeek(activities[0].start), startOfWeek(now) - (maxWeeks - 1) * WEEK);
  const out = [];
  for (let w = first; w <= startOfWeek(now); w += WEEK) {
    const ws = startOfWeek(w + 3 * DAY);
    const we = ws + WEEK;
    const row = { weekStart: ws, points: 0, duration: 0, count: 0, trimp: 0, sports: {} };
    for (const s of [...TRI_SPORTS, 'other']) row.sports[s] = { duration: 0, distance: 0, count: 0 };
    for (const a of activities) {
      if (a.start < ws || a.start >= we) continue;
      row.sports[a.sport].duration += a.duration;
      row.sports[a.sport].distance += a.distance;
      row.sports[a.sport].count++;
      row.duration += a.duration;
      row.trimp += a.trimp ?? 0;
      row.count++;
    }
    row.points = cards.filter((c) => c.start >= ws && c.start < we).reduce((s, c) => s + c.points, 0);
    out.push(row);
    w = ws;
  }
  return out;
}

const STAGE_NAMES = {
  base: ['Basislejren', 'Skovstien', 'Lyngheden', 'Klitterne', 'Fjordstien', 'Engen', 'Bøgeskoven', 'Moselandet'],
  build: ['Bjergpasset', 'Stenbruddet', 'Vindmøllebakken', 'Ørnereden', 'Kløften', 'Højderyggen'],
  peak: ['Toppen', 'Skyborgen', 'Tindernes Kam'],
  taper: ['Nedstigningen', 'Havnen'],
};

/** Rejsen mod løbsdagen: én etape pr. uge. */
export function journey(cards, settings, raceDate, now, activities = []) {
  if (!raceDate) return { stages: [], progress: 0, raceDate: null };
  const raceWeek = startOfWeek(raceDate);
  // Rejsen begynder på spillets startdato (uden startdato: første aktivitet).
  let startT = settings.createdAt ? Math.min(settings.createdAt, now) : activities.length ? activities[0].start : now;
  let start = startOfWeek(startT);
  start = Math.max(start, raceWeek - 29 * WEEK); // højst 30 etaper
  if (start > raceWeek) start = raceWeek;
  const stages = [];
  const counters = {};
  for (let w = start; w <= raceWeek; w += WEEK) {
    const ws = startOfWeek(w + 3 * DAY);
    const season = seasonFor(ws, raceDate);
    const names = STAGE_NAMES[season.id];
    counters[season.id] ??= 0;
    const name = ws === raceWeek ? 'Målstregen' : names[counters[season.id]++ % names.length];
    const points = cards.filter((c) => c.start >= ws && c.start < ws + WEEK).reduce((s, c) => s + c.points, 0);
    stages.push({
      weekStart: ws, name, season: season.id, points,
      status: ws + WEEK <= startOfWeek(now) ? 'done' : ws === startOfWeek(now) ? 'current' : 'future',
      isRace: ws === raceWeek,
    });
    w = ws;
  }
  const total = raceDate - start;
  const progress = total > 0 ? Math.min(1, Math.max(0, (now - start) / total)) : 1;
  return { stages, progress, raceDate, daysToRace: Math.round((startOfDay(raceDate) - startOfDay(now)) / DAY) };
}

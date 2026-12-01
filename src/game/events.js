// "Siden sidst": sammenlign et gemt snapshot af spiltilstanden med den nye og lav en liste af hændelser. Ren JS.
import { EVENTS } from '../config/events.js';
import { MATERIALS } from '../config/materials.js';

/** Byens tilstand i snapshottet: niveauer, pynt, kvarterer og byfester. empty = udgangspunktet (første gang). */
function townSnap(town, empty = false) {
  if (!town) return null;
  if (empty) return { v: 2, levels: {}, ornaments: {}, quarters: ['centrum'], parties: [], construction: [], winter: 0 };
  const all = [...town.buildings, ...town.extras.filter((x) => x.unlocked)];
  return {
    v: 2,
    levels: Object.fromEntries(all.map((b) => [b.id, b.level])),
    ornaments: Object.fromEntries(all.map((b) => [b.id, b.ornaments?.count ?? 0])),
    quarters: town.quarters.filter((q) => q.unlocked).map((q) => q.id),
    parties: town.residents.milestones.filter((m) => m.reached).map((m) => m.n),
    construction: all.filter((b) => b.construction).map((b) => `${b.id}:${b.level}`),
    winter: town.winter?.count ?? 0,
  };
}

const RARITY_ORDER = { legendary: 4, epic: 3, rare: 2, common: 1 };

/** Lille snapshot af det, spilleren sidst så. */
export function makeSnapshot(game, at = game.now) {
  const bosses = {};
  for (const b of game.bosses.history) bosses[`${b.key}:${b.boss.id}`] = { damage: b.damage, defeated: b.defeated };
  const records = {};
  for (const [key, r] of game.records.all) records[key] = r.value;
  return {
    v: EVENTS.snapshotVersion,
    at,
    cardIds: game.cards.map((c) => c.id),
    level: game.points.level,
    xp: game.points.total,
    gold: game.gold.balance,
    bosses,
    badges: game.badges.filter((b) => b.earned).map((b) => b.id),
    records,
    trials: game.trials.results.map((r) => r.activityId),
    cells: game.explorer.total,
    contracts: (game.contracts?.completed ?? []).map((c) => c.weekKey),
    chests: (game.chests?.list ?? []).map((c) => c.id),
    chapters: (game.chapters ?? []).filter((c) => c.unlocked).map((c) => c.id),
    startPack: Boolean(game.startPack),
    materials: { ...(game.materials?.earned ?? {}) },
    milestones: (game.milestones?.list ?? []).map((m) => m.id),
    appearance: game.appearance?.index ?? 0,
    town: townSnap(game.town),
  };
}

/**
 * Hændelser siden snapshottet, i den rækkefølge de afspilles:
 * startpakke → kort → rekorder → prøvelser → bosser (slag/besejret) → kontrakter → kister → badges → kapitler → udhvilet XP → XP/niveau op → guld → materialer → nye felter.
 */
export function diffEvents(snap, game, { maxCardFlips = EVENTS.maxCardFlips } = {}) {
  if (!snap) return [];
  const events = [];
  // Startpakke ved første import: vises i stedet for hundredvis af gamle kort.
  if (game.startPack && !snap.startPack) events.push({ type: 'startPack', pack: game.startPack, prehistory: game.prehistory });
  const seen = new Set(snap.cardIds);
  // Arkivkort (forhistorie) giver ingen point og vises ikke i sekvensen.
  const newCards = game.cards.filter((c) => !seen.has(c.id) && !c.archived).sort((a, b) => a.start - b.start);
  // De sjældneste (og nyeste) kort vendes enkeltvis; resten samles.
  const flipped = [...newCards].sort((a, b) => (RARITY_ORDER[b.rarity] - RARITY_ORDER[a.rarity]) || (b.start - a.start)).slice(0, maxCardFlips);
  const flipSet = new Set(flipped.map((c) => c.id));
  for (const c of newCards) if (flipSet.has(c.id)) events.push({ type: 'card', card: c });
  if (newCards.length > flipped.length) {
    const rest = newCards.filter((c) => !flipSet.has(c.id));
    events.push({ type: 'moreCards', count: rest.length, points: rest.reduce((s, c) => s + c.points, 0) });
  }

  const gameStart = game.prehistory?.gameStart ?? -Infinity;
  for (const [key, r] of game.records.all) {
    if (r.start < gameStart) continue; // rekorder i forhistorien er udgangspunktet
    const before = snap.records?.[key];
    if (before == null || before !== r.value) {
      if (before == null && !r.previous) continue; // første værdi er et udgangspunkt, ikke en rekord
      events.push({ type: 'record', record: r, before: before ?? r.previous?.value ?? null });
    }
  }

  const knownTrials = new Set(snap.trials ?? []);
  for (const t of game.trials.results) if (!knownTrials.has(t.activityId) && !(t.start < gameStart)) events.push({ type: 'trial', trial: t });

  // Efter en ny rekord eller bestået prøvelse i en af kapløbets discipliner: vis "Dengang mod nu".
  const raceFor = { 'run-5k': 'run5k', 'swim-400': 'swim400', 'bike-20min': 'bike20', run5k: 'run5k', css: 'swim400', ftp: 'bike20' };
  const raceIds = new Set();
  for (const e of events) {
    if (e.type === 'record') raceIds.add(raceFor[e.record?.def?.id]);
    if (e.type === 'trial') raceIds.add(raceFor[e.trial.test?.id]);
  }
  for (const id of raceIds) {
    const item = (game.thenNow ?? []).find((t) => t.race.id === id && t.ready);
    if (item) events.push({ type: 'thenNow', item });
  }

  for (const b of game.bosses.history) {
    const key = `${b.key}:${b.boss.id}`;
    const before = snap.bosses?.[key];
    if (b.counts === false) continue; // en boss, spilleren ikke valgte, giver ingen hændelser
    if (b.defeated && !before?.defeated) events.push({ type: 'bossDefeated', boss: b, fromDamage: before?.damage ?? 0 });
    else if (!b.defeated && b.damage > (before?.damage ?? 0) && b.current) events.push({ type: 'bossHit', boss: b, fromDamage: before?.damage ?? 0 });
  }

  const knownContracts = new Set(snap.contracts ?? []);
  for (const c of game.contracts?.completed ?? []) if (!knownContracts.has(c.weekKey)) events.push({ type: 'contract', contract: c });

  const knownChests = new Set(snap.chests ?? []);
  for (const c of game.chests?.list ?? []) if (!knownChests.has(c.id) && !c.opened) events.push({ type: 'chest', chest: c });

  const knownBadges = new Set(snap.badges ?? []);
  for (const b of game.badges) if (b.earned && !knownBadges.has(b.id)) events.push({ type: 'badge', badge: b });

  if (snap.chapters) {
    const known = new Set(snap.chapters);
    for (const c of game.chapters ?? []) if (c.unlocked && !known.has(c.id)) events.push({ type: 'chapter', chapter: c });
  }

  // Delbelønninger på niveau-baren (kun hvis snapshottet kender dem)
  if (snap.milestones && game.milestones) {
    const known = new Set(snap.milestones);
    const items = game.milestones.list.filter((m) => !known.has(m.id));
    if (items.length) events.push({ type: 'milestones', items });
  }
  // Udhvilet XP på de nye kort (efter en pause)
  const restedXp = newCards.reduce((s, c) => s + (c.restedXp ?? 0), 0);
  if (restedXp > 0) events.push({ type: 'rested', xp: restedXp });
  if (game.points.total > snap.xp) events.push({ type: 'xp', from: snap.xp, to: game.points.total, fromLevel: snap.level, toLevel: game.points.level });
  if (game.points.level > snap.level) events.push({ type: 'levelUp', from: snap.level, to: game.points.level });
  // Træningsbyen (kun hvis snapshottet kender byen i det nye format)
  if (snap.town?.v === 2 && game.town) {
    const t = game.town, old = snap.town;
    const all = [...t.buildings, ...t.extras.filter((x) => x.unlocked)];
    const ups = all.filter((b) => b.level > (old.levels[b.id] ?? 0)).map((b) => ({ id: b.id, name: b.building.name, from: old.levels[b.id] ?? 0, to: b.level, tier: b.name, isNew: !(old.levels[b.id] > 0) && b.quarter != null }));
    const orn = all.filter((b) => (b.ornaments?.count ?? 0) > (old.ornaments[b.id] ?? 0)).map((b) => ({ id: b.id, name: b.building.name, count: b.ornaments.count - (old.ornaments[b.id] ?? 0) }));
    const upIds = new Set(ups.map((u) => u.id));
    const cons = all.filter((b) => b.construction && !upIds.has(b.id) && !(old.construction ?? []).includes(`${b.id}:${b.level}`)).map((b) => ({ id: b.id, name: b.building.name, next: b.next.name }));
    // Vinterpynt (ældre øjebliksbilleder uden tallet giver ingen bølge af gammel pynt)
    const wOld = old.winter ?? t.winter?.count ?? 0;
    const winter = (t.winter?.pieces ?? []).slice(wOld).map((p) => p.name);
    if (ups.length || orn.length || cons.length || winter.length) events.push({ type: 'town', upgrades: ups, ornaments: orn, construction: cons, winter });
    for (const q of t.quarters.filter((x) => x.unlocked && !old.quarters.includes(x.id))) events.push({ type: 'townQuarter', quarter: q });
    for (const m of t.residents.milestones.filter((x) => x.reached && !old.parties.includes(x.n))) events.push({ type: 'townParty', n: m.n });
  }
  // Nyt udseendetrin (forvandling): kun hvis snapshottet kender trinnet
  if (snap.appearance != null && game.appearance && game.appearance.index > snap.appearance) {
    events.push({ type: 'appearance', from: game.appearance.stages[snap.appearance], to: game.appearance.stage });
  }
  if (game.gold.balance > snap.gold) events.push({ type: 'gold', from: snap.gold, to: game.gold.balance });
  // Materialer: kun hvis snapshottet kender dem (ellers ville alt tidligere vises som nyt).
  if (snap.materials && game.materials) {
    const gains = MATERIALS.map((m) => ({ id: m.id, name: m.name, icon: m.icon, amount: (game.materials.earned[m.id] ?? 0) - (snap.materials[m.id] ?? 0) })).filter((g) => g.amount > 0);
    if (gains.length) events.push({ type: 'materials', gains });
  }
  if (game.explorer.total > snap.cells) events.push({ type: 'cells', from: snap.cells, to: game.explorer.total });
  return events;
}

/** Kort resumé (første gang eller efter eksempeldata). */
export function summary(game) {
  const rarities = {};
  for (const c of game.cards) rarities[c.rarity] = (rarities[c.rarity] ?? 0) + 1;
  return {
    cards: game.cards.length, rarities, level: game.points.level, xp: game.points.total, gold: game.gold.balance,
    badges: game.badges.filter((b) => b.earned).length, bosses: game.bosses.history.filter((b) => b.defeated).length,
  };
}

/** Et tomt udgangspunkt (første gang): bruges, så første import viser startpakken frem for alle gamle kort. */
export function emptySnapshot(game) {
  return {
    v: EVENTS.snapshotVersion, at: 0, cardIds: [], level: 1, xp: 0, gold: 0, bosses: {}, badges: [], records: {}, trials: [], cells: 0,
    contracts: [], chests: [], materials: {}, milestones: [], appearance: 0, town: townSnap(game.town, true), chapters: (game.chapters ?? []).filter((c) => c.unlocked).map((c) => c.id), startPack: false,
  };
}

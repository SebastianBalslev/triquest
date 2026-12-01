// Migrering af gemte spil, når indhold fjernes eller omdøbes. Ren JS – returnerer en ny spillertilstand.
import { RENAMES, NO_COLD_VERSION } from '../config/renames.js';
import { BOSSES } from '../config/bosses.js';
import { normalizePlayer } from './gear.js';

const ren = (map, id) => map[id] ?? id;
const renKeys = (obj, map) => (obj ? Object.fromEntries(Object.entries(obj).map(([k, v]) => [ren(map, k), v])) : obj);

/** Byens overførte tal: isbad → havnebad. Er begge der, lægges de sammen. */
function migrateTownCarry(town, map = RENAMES.townStats) {
  if (!town || Array.isArray(town) || !town.stats) return town;
  const stats = {};
  for (const [k, v] of Object.entries(town.stats)) stats[ren(map, k)] = (stats[ren(map, k)] ?? 0) + v;
  return { ...town, stats };
}

/**
 * Fjern is- og koldtvandssvømning fra et gemt spil:
 * udstyr, kosmetik, færdigheder, badges i overførsler, byens tal og valgte bosser, der ikke findes længere.
 * Kører kun én gang (player.noColdV).
 */
export function migrateNoCold(player, bosses = BOSSES) {
  const p = normalizePlayer(player);
  if ((p.noColdV ?? 0) >= NO_COLD_VERSION) return p;
  const known = new Set(bosses.map((b) => b.id));
  const carry = p.carry ? {
    ...p.carry,
    badges: (p.carry.badges ?? []).map((b) => ({ ...b, id: ren(RENAMES.badges, b.id) })),
    town: migrateTownCarry(p.carry.town),
  } : p.carry;
  return {
    ...p,
    purchases: p.purchases.map((x) => ({ ...x, gearId: ren(RENAMES.gear, x.gearId) })),
    cosmetics: p.cosmetics.map((c) => ({ ...c, id: ren(RENAMES.cosmetics, c.id) })),
    style: Object.fromEntries(Object.entries(p.style).map(([k, v]) => [k, ren(RENAMES.cosmetics, v)])),
    skillLog: p.skillLog.map((e) => ({ ...e, skills: (e.skills ?? []).map((id) => ren(RENAMES.skills, id)) })),
    // Valgt boss, der ikke findes længere: valget fjernes, så spilleren kan vælge igen
    bossChoice: Object.fromEntries(Object.entries(p.bossChoice ?? {}).filter(([, c]) => known.has(c?.id))),
    townChoices: renKeys(p.townChoices, RENAMES.buildings),
    carry,
    noColdV: NO_COLD_VERSION,
  };
}

/** "Siden sidst"-øjebliksbilledet: omdøb id'er, så omdøbt indhold ikke vises som nyt. */
export function migrateSnapshotNoCold(snap) {
  if (!snap) return snap;
  const maps = [RENAMES.badges, RENAMES.buildings, RENAMES.gear, RENAMES.cosmetics, RENAMES.skills];
  let json = JSON.stringify(snap);
  for (const m of maps) for (const [from, to] of Object.entries(m)) json = json.split(`"${from}"`).join(`"${to}"`).split(`"${from}:`).join(`"${to}:`);
  return JSON.parse(json);
}

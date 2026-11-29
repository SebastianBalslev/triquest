// Startdato og startpakke. Ren JS.
import { START_PACK } from '../config/economy.js';
import { xpForLevel } from '../config/game.js';
import { DAY } from '../util/date.js';

/** Spillets startdato: aktiviteter før den er forhistorie. Uden dato er intet forhistorie. */
export const gameStartOf = (settings) => (settings?.createdAt ? settings.createdAt : -Infinity);

/** Er aktiviteten forhistorie? Reglen går på aktivitetens starttidspunkt – ikke importtidspunktet. */
export const isPrehistory = (a, gameStart) => a.start < gameStart;

/**
 * Startpakke ud fra forhistorien: start-XP (andel af de tænkte point, med loft ved et niveau),
 * titlen "Veteran" ved lang historik og én kiste. Beregnes og gemmes én gang ved første import.
 * pre = { points, first, last } – forhistoriens tænkte point og første/sidste aktivitet.
 */
export function computeStartPack(pre, now, cfg = START_PACK) {
  if (!pre || !pre.count) return null;
  const xp = Math.min(Math.round(pre.points * cfg.xpShare), xpForLevel(cfg.maxLevel));
  const months = (now - pre.first) / (30.44 * DAY);
  return { xp, veteran: months > cfg.veteranMonths, months: Math.round(months * 10) / 10, activities: pre.count, chest: cfg.chestTier, at: now };
}

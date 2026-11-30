// Kapitler og trænerens beskeder. Ren JS – bygger på den færdige spiltilstand.
import { CHAPTERS, MENTOR_LINES } from '../config/story.js';
import { DAY, startOfDay } from '../util/date.js';

const fill = (text, vals) => text.replace(/\{(\w+)\}/g, (_, k) => vals[k] ?? '');

/** Kapitler med status: låst op, når sæsonen er startet (løbsdagen åbner finalen). */
export function chapters(game) {
  const seen = new Set((game.journey?.stages ?? []).filter((s) => s.status !== 'future').map((s) => s.season));
  seen.add(game.season.id);
  const raceDay = game.raceDate != null && startOfDay(game.now) >= startOfDay(game.raceDate);
  const seasons = CHAPTERS.map((c) => ({ ...c, unlocked: c.season === 'race' ? raceDay : seen.has(c.season), current: c.season === (raceDay ? 'race' : game.season.id) }));
  // Hvert område har sit eget kapitel, der låses op sammen med området.
  const areas = (game.areas?.list ?? []).map((a) => ({ id: `omraade-${a.area.id}`, area: a.area.id, title: a.area.chapter.title, text: a.area.chapter.text, unlocked: a.unlocked, current: game.areas.current?.area.id === a.area.id }));
  return [...seasons, ...areas];
}

/** Hvornår startede den aktuelle sæson (første etape i sæsonen)? */
function seasonStart(game) {
  const st = (game.journey?.stages ?? []).filter((s) => s.season === game.season.id && s.status !== 'future');
  return st[0]?.weekStart ?? null;
}

/** Trænerens beskeder, sorteret efter prioritet. */
export function mentorMessages(game, { now = game.now } = {}) {
  const out = [];
  const L = MENTOR_LINES;
  const push = (key, vals = {}, extra = {}) => out.push({ key, prio: L[key].prio, text: fill(L[key].text, vals), ...extra });
  const recent = (t) => t != null && now - t < 3 * DAY;

  if (game.raceDate != null && startOfDay(now) === startOfDay(game.raceDate)) push('raceDay');
  const st = game.load?.current?.status;
  if (st === 'red') push('red');
  else if (st === 'yellowHigh') push('yellowHigh');
  if ((game.energy?.value ?? 100) < 25) push('overtrained');

  const rec = [...(game.records?.all?.values() ?? [])].filter((r) => r.previous && recent(r.start)).sort((a, b) => b.start - a.start)[0];
  if (rec) push('record', { label: rec.def.label }, { link: rec.activityId });
  const trial = [...(game.trials?.results ?? [])].reverse().find((t) => recent(t.start));
  if (trial) push('trial', { test: trial.test.name, result: trial.gain != null ? `${trial.gain >= 0 ? '+' : ''}${Math.round(trial.gain * 1000) / 10} %`.replace('.', ',') : 'første måling' });
  const ss = seasonStart(game);
  if (ss != null && now - ss < 7 * DAY && game.activities.length && ss > game.activities[0].start) {
    const ch = CHAPTERS.find((c) => c.season === game.season.id);
    if (ch) push('newChapter', { title: ch.title });
  }
  if (game.trials?.isTrialWeek) push('trialWeek');
  const last = game.activities.at(-1);
  if (last) {
    const days = Math.floor((startOfDay(now) - startOfDay(last.start)) / DAY);
    if (days >= 4) push('absent', { days });
  }
  if (game.contracts && !game.contracts.chosen) push('chooseContract');
  if (game.bosses?.currentWeek?.newRules && !game.bosses.currentWeek.chosenId) push('chooseBoss');
  if (game.chests?.unopened?.length) push('chests', { n: game.chests.unopened.length });
  // Et tip, der skifter dagligt (samme hele dagen).
  const tips = L.tips.list;
  out.push({ key: 'tip', prio: L.tips.prio, text: tips[Math.floor(startOfDay(now) / DAY) % tips.length] });
  return out.sort((a, b) => b.prio - a.prio);
}


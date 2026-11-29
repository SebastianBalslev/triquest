import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarGrid, levelFor, missedWeekdays, trainingStreaks, dayValues } from '../src/game/calendar.js';

const day = (y, m, d, h = 8) => new Date(y, m - 1, d, h).getTime();
const act = (t, trimp = 50, duration = 3600) => ({ id: `a${t}`, start: t, trimp, duration });

test('gitteret har 52 uger × 7 dage, mandag først, og i dag i sidste kolonne', () => {
  const now = day(2026, 11, 29, 20); // søndag
  const g = calendarGrid([act(day(2026, 11, 29))], now);
  assert.equal(g.weeks.length, 52);
  assert.ok(g.weeks.every((w) => w.days.length === 7));
  assert.equal(new Date(g.weeks[0].days[0].t).getDay(), 1, 'kolonner starter mandag');
  const last = g.weeks.at(-1).days.at(-1);
  assert.equal(last.key, '2026-11-29');
  assert.equal(last.count, 1);
});

test('dage efter i dag markeres som fremtid', () => {
  const now = day(2026, 11, 25, 12); // onsdag
  const g = calendarGrid([], now);
  const lastWeek = g.weeks.at(-1).days;
  assert.deepEqual(lastWeek.map((d) => d.future), [false, false, false, true, true, true, true]);
});

test('farvetrin efter spillerens egne percentiler', () => {
  assert.equal(levelFor(0, [10, 20, 30]), 0);
  assert.equal(levelFor(5, [10, 20, 30]), 1);
  assert.equal(levelFor(15, [10, 20, 30]), 2);
  assert.equal(levelFor(25, [10, 20, 30]), 3);
  assert.equal(levelFor(99, [10, 20, 30]), 4);
  const now = day(2026, 11, 29, 20);
  const acts = [10, 20, 30, 40, 50, 60, 70, 80].map((v, i) => act(day(2026, 11, 20 + i), v));
  const g = calendarGrid(acts, now);
  const levels = g.weeks.flatMap((w) => w.days).filter((d) => d.count).map((d) => d.level);
  assert.equal(Math.min(...levels), 1);
  assert.equal(Math.max(...levels), 4);
});

test('timer som mål summerer varighed pr. dag', () => {
  const v = dayValues([act(day(2026, 11, 1, 6), 10, 1800), act(day(2026, 11, 1, 18), 10, 3600)], 'hours');
  assert.equal(v.get('2026-11-01').value, 1.5);
  assert.equal(v.get('2026-11-01').count, 2);
});

test('udeblevne ugedage tælles fra første aktivitet til i går', () => {
  // To uger fra mandag 2. nov.: træning hver dag undtagen fredage og søndag 15.
  const acts = [];
  for (let d = 2; d <= 15; d++) {
    const t = day(2026, 11, d);
    const wd = (new Date(t).getDay() + 6) % 7;
    if (wd !== 4 && d !== 15) acts.push(act(t));
  }
  const res = missedWeekdays(acts, day(2026, 11, 16, 12));
  const fri = res.find((r) => r.name === 'fredag');
  const sun = res.find((r) => r.name === 'søndag');
  const mon = res.find((r) => r.name === 'mandag');
  assert.equal(fri.missed, 2);
  assert.equal(fri.pct, 1);
  assert.equal(sun.missed, 1);
  assert.equal(mon.missed, 0);
  assert.equal(mon.total, 2);
});

test('længste stribe og nuværende stribe', () => {
  const acts = [1, 2, 3, 4, 6, 7, 9, 10, 11].map((d) => act(day(2026, 11, d)));
  const s = trainingStreaks(acts, day(2026, 11, 12, 9)); // i dag (12.) ikke trænet endnu
  assert.equal(s.longest.length, 4);
  assert.equal(new Date(s.longest.from).getDate(), 1);
  assert.equal(new Date(s.longest.to).getDate(), 4);
  assert.equal(s.current, 3, 'stribe til og med i går');
  assert.equal(trainingStreaks(acts, day(2026, 11, 14, 9)).current, 0);
  assert.equal(trainingStreaks([], day(2026, 11, 14)).longest.length, 0);
});

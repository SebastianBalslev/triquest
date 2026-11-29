import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mentorMessages, chapters } from '../src/game/story.js';
import { CHAPTERS } from '../src/config/story.js';
import { computeGame } from '../src/game/engine.js';
import { generateSampleActivities, sampleSettings } from '../src/data/sample.js';
import { attachSummaries } from '../src/game/streams.js';

const DAY = 86400000;
const NOW = new Date(2026, 10, 29, 12).getTime();
const base = (over = {}) => ({
  now: NOW, raceDate: NOW + 100 * DAY, season: { id: 'base' }, journey: { stages: [] },
  load: { current: { status: 'green' } }, energy: { value: 80 }, records: { all: new Map() }, trials: { results: [], isTrialWeek: false },
  activities: [{ start: NOW - DAY }], contracts: { chosen: {} }, bosses: { currentWeek: { newRules: false } }, chests: { unopened: [] },
  ...over,
});

test('rød skaderisiko: træneren siger, at helte også hviler – før alt andet', () => {
  const m = mentorMessages(base({ load: { current: { status: 'red' } }, trials: { results: [], isTrialWeek: true } }));
  assert.equal(m[0].key, 'red');
  assert.match(m[0].text, /også helte hviler/);
});

test('nye rekorder og prøvelser nævnes', () => {
  const rec = { def: { label: '5 km' }, previous: { value: 1300 }, start: NOW - DAY, activityId: 'x', value: 1250 };
  const trial = { test: { name: '5 km på tid' }, gain: 0.042, start: NOW - DAY };
  const m = mentorMessages(base({ records: { all: new Map([['run-5k', rec]]) }, trials: { results: [trial], isTrialWeek: false } }));
  assert.ok(m.some((x) => x.key === 'record' && /5 km/.test(x.text)));
  assert.ok(m.some((x) => x.key === 'trial' && /\+4,2 %/.test(x.text)));
});

test('fravær, manglende valg og et dagligt tip', () => {
  const m = mentorMessages(base({ activities: [{ start: NOW - 6 * DAY }], contracts: { chosen: null }, bosses: { currentWeek: { newRules: true, chosenId: null } } }));
  const keys = m.map((x) => x.key);
  assert.ok(keys.includes('absent'));
  assert.match(m.find((x) => x.key === 'absent').text, /6 dage/);
  assert.ok(keys.includes('chooseContract'));
  assert.ok(keys.includes('chooseBoss'));
  assert.equal(keys.at(-1), 'tip');
  assert.equal(mentorMessages(base()).find((x) => x.key === 'tip').text, mentorMessages(base({ now: NOW + 3600e3 })).find((x) => x.key === 'tip').text, 'samme tip hele dagen');
});

test('kapitler låses op, når sæsonen starter; finalen på løbsdagen', () => {
  const stages = [{ season: 'base', status: 'done' }, { season: 'build', status: 'current' }, { season: 'peak', status: 'future' }];
  const c = chapters({ ...base(), season: { id: 'build' }, journey: { stages } });
  assert.deepEqual(c.map((x) => x.unlocked), [true, true, false, false, false]);
  assert.equal(c.find((x) => x.current).id, 'build');
  const race = chapters({ ...base(), raceDate: NOW, season: { id: 'taper' }, journey: { stages } });
  assert.equal(race.find((x) => x.id === 'race').unlocked, true);
  assert.equal(race.find((x) => x.current).id, 'race');
  assert.equal(CHAPTERS.length, 5);
});

test('motoren leverer kapitler og trænerens beskeder', () => {
  const now = new Date(2026, 10, 29, 20).getTime();
  const g = computeGame(attachSummaries(generateSampleActivities(now)), sampleSettings(now), now);
  assert.ok(g.mentor.length >= 1);
  assert.ok(g.chapters.find((c) => c.id === 'base').unlocked);
});

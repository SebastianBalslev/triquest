import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cellId, cellBounds, cellCenter, cellsFromTrack, inPrivacyZone, regionOf, haversine } from '../src/game/geo.js';
import { exploreCells, explorePoints, visibleCells } from '../src/game/explorer.js';
import { EXPLORER } from '../src/config/explorer.js';

test('celle-id er stabilt, og punktet ligger i sin celle', () => {
  const lat = 56.1572; const lon = 10.2107;
  const id = cellId(lat, lon);
  assert.equal(id, cellId(lat + 0.00001, lon + 0.00001), 'nabopunkt i samme celle');
  const b = cellBounds(id);
  assert.ok(lat >= b.south && lat < b.north && lon >= b.west && lon < b.east);
});

test('cellerne er ca. 200 × 200 m – også på dansk breddegrad', () => {
  const b = cellBounds(cellId(56.15, 10.2));
  const h = haversine(b.south, b.west, b.north, b.west);
  const w = haversine(b.south, b.west, b.south, b.east);
  assert.ok(Math.abs(h - 200) < 2, `højde ${h}`);
  assert.ok(Math.abs(w - 200) < 5, `bredde ${w}`);
});

test('en GPS-rute giver de celler, den passerer – også ved spring mellem punkter', () => {
  // 1 km mod nord med kun to punkter: cellerne imellem skal med (indskudte punkter)
  const lat0 = 56.1;
  const cells = cellsFromTrack([lat0, lat0 + 1000 / 111320], [10.2, 10.2]);
  assert.ok(cells.length >= 5 && cells.length <= 7, `celler ${cells.length}`);
  assert.equal(new Set(cells).size, cells.length, 'ingen dubletter');
  assert.deepEqual(cellsFromTrack([null, 56.1], [null, 10.2]).length, 1, 'manglende punkter springes over');
  assert.equal(cellsFromTrack([56.1, 57.1], [10.2, 10.2]).length, 2, 'GPS-spring over 2 km forbindes ikke');
});

test('privatzone skjuler celler inden for radius (plus halv celle)', () => {
  const home = { lat: 56.15, lon: 10.2, radius: 500 };
  const inside = cellId(56.15, 10.2);
  const near = cellId(56.15 + 450 / 111320, 10.2);
  const far = cellId(56.15 + 1500 / 111320, 10.2);
  assert.equal(inPrivacyZone(inside, home), true);
  assert.equal(inPrivacyZone(near, home), true);
  assert.equal(inPrivacyZone(far, home), false);
  assert.equal(inPrivacyZone(inside, null), false, 'ingen zone');
  assert.deepEqual(visibleCells([inside, far], home), [far]);
  const c = cellCenter(inside);
  assert.ok(haversine(c.lat, c.lon, 56.15, 10.2) < 150);
});

test('udforskning: nye felter pr. tur, kronologisk, og nye områder', () => {
  const a = { id: 'a', start: 1, summary: { cells: ['10:10', '10:11', '10:12'] } };
  const b = { id: 'b', start: 2, summary: { cells: ['10:11', '10:13'] } };
  const c = { id: 'c', start: 3, summary: { cells: ['500:500'] } }; // langt væk → nyt område
  const ex = exploreCells([c, b, a]);
  assert.equal(ex.cells.size, 5);
  assert.equal(ex.newByActivity.get('a'), 3);
  assert.equal(ex.newByActivity.get('b'), 1);
  assert.equal(ex.cells.get('10:11').activityId, 'a', 'første besøg tæller');
  assert.equal(ex.regions.size, 2);
  assert.deepEqual(ex.newRegionActivities.map((x) => x.activityId), ['c']);
  assert.equal(regionOf('10:10'), regionOf('49:49'));
  assert.notEqual(regionOf('10:10'), regionOf('50:10'));
});

test('XP for nye felter har et loft pr. tur', () => {
  assert.equal(explorePoints(10), 10 * EXPLORER.pointsPerCell);
  assert.equal(explorePoints(100000), EXPLORER.maxPointsPerActivity);
});

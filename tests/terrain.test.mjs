import test from 'node:test';
import assert from 'node:assert/strict';
import { terrain, config, defaults, inspect, erode, raw, obj } from '../src/terrain.ts';
test('repeatable heights and distinct seeds', () => {
  const field = terrain(defaults);
  assert.deepEqual(terrain(defaults), field);
  assert.notDeepEqual(terrain({ ...defaults, seed: 1 }), field);
  assert.equal(field.length, 129 * 129);
  assert.ok(field.every((v) => Number.isFinite(v) && v >= 0 && v <= 1));
});
test('changing sea level and climate preserves the field', () => {
  const field = terrain(defaults);
  assert.deepEqual(field, terrain({ ...defaults, climate: 1, sea: 54 }));
  assert.ok(inspect(field, defaults).land > inspect(field, { ...defaults, sea: 55 }).land);
});
test('thermal transport conserves total material', () => {
  const v = terrain({ ...defaults, erosion: 0 }),
    sum = () => v.reduce((a, b) => a + b, 0),
    before = sum(),
    peak = Math.max(...v);
  erode(v, 129, 48);
  assert.ok(Math.abs(before - sum()) < 1e-8);
  assert.ok(Math.max(...v) < peak);
});
test('a flat field is fixed under erosion', () => {
  const a = new Float64Array(65 * 65).fill(0.4);
  erode(a, 65, 41);
  assert.ok(a.every((x) => x === 0.4));
});
test('3 landforms by 3 resolutions all include underwater borders', () => {
  for (const size of [65, 129, 257])
    for (const shape of [0, 1, 2]) {
      const opts = { ...defaults, size, shape },
        v = terrain(opts);
      assert.ok(v.slice(0, size).every((x) => x < 0.18));
      const s = inspect(v, opts);
      assert.ok(s.land > 0 && s.land < 98 && s.coast > 0 && s.peak > 0);
    }
});
test('obj contains matching vertex and UV indices with upward winding', () => {
  const opts = { ...defaults, size: 65 },
    lines = obj(terrain(opts), opts).trim().split('\n');
  for (const keyword of ['v ', 'vt '])
    assert.equal(lines.filter((l) => l.startsWith(keyword)).length, 4225);
  const faces = lines.filter((l) => l.startsWith('f '));
  assert.equal(faces.length, 8192);
  assert.equal(faces[0], 'f 1/1 66/66 2/2');
  assert.ok(faces.at(-1).endsWith('4225/4225'));
});
test('unsigned little-endian raw format', () =>
  assert.deepEqual([...raw(new Float64Array([0, 0.5, 1]))], [0, 0, 0, 128, 255, 255]));
test('invalid input rejected before allocation', () => {
  for (const params of [
    null,
    {},
    { size: 9 },
    { erosion: 50 },
    { climate: 4 },
    { sea: 1 },
    { seed: 1.2 },
    { rough: -1 },
  ])
    assert.throws(() =>
      config(params === null ? null : !Object.keys(params).length ? {} : { ...defaults, ...params })
    );
  assert.throws(() => erode(new Float64Array(1), 5, 1));
});

'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, 'match.js'), 'utf8');
const context = { Uint32Array };
vm.runInNewContext(source, context, { filename: 'match.js' });
const plan = context.plan;

test('color matching chooses nearest tile in weighted RGB', () => {
  const tiles = [{ rgb: [0, 0, 0] }, { rgb: [255, 255, 255] }];
  const pixels = new Uint8Array([
    0, 0, 0, 255,
    255, 255, 255, 255,
  ]);
  const { result, minimum } = plan(tiles, pixels, 2);
  assert.equal(minimum, 1);
  assert.deepEqual(Array.from(result), [0, 1]);
});

test('insufficient capacity returns metadata and no result', () => {
  const tiles = [{ rgb: [0, 0, 0] }, { rgb: [255, 255, 255] }];
  const pixels = new Uint8Array([
    0, 0, 0, 255,
    0, 0, 0, 255,
    0, 0, 0, 255,
  ]);
  const res = plan(tiles, pixels, 1);
  assert.equal(res.minimum, 2);
  assert.ok(res.recommended >= res.minimum);
  assert.equal(res.result, undefined);
});

test('duplicate colors are grouped and shared', () => {
  const tiles = [{ rgb: [255, 0, 0] }, { rgb: [255, 0, 0] }];
  const pixels = new Uint8Array([
    255, 0, 0, 255,
    255, 0, 0, 255,
    255, 0, 0, 255,
    255, 0, 0, 255,
  ]);
  const res = plan(tiles, pixels, 2);
  const ids = Array.from(res.result);
  assert.deepEqual(Array.from(new Set(ids)).sort(), [0, 1]);
  assert.equal(ids.filter(id => id === 0).length, 2);
  assert.equal(ids.filter(id => id === 1).length, 2);
});

test('recommendations reflect uneven demand', () => {
  const tiles = [{ rgb: [255, 0, 0] }, { rgb: [0, 0, 255] }];
  const pixels = new Uint8Array(10 * 4);
  for (let i = 0; i < 10; i++) {
    pixels[i * 4] = 255;
    pixels[i * 4 + 3] = 255;
  }
  const res = plan(tiles, pixels);
  assert.equal(res.minimum, 5);
  assert.equal(res.recommended, 10);
  tiles[1].rgb = [240, 5, 5];
  assert.equal(plan(tiles, pixels).recommended, 9);
  assert.ok(res.result instanceof Uint32Array);
  assert.equal(res.result.length, 10);
});

test('placement is deterministic', () => {
  const tiles = [
    { rgb: [0, 0, 0] },
    { rgb: [255, 255, 255] },
    { rgb: [0, 255, 0] },
  ];
  const pixels = new Uint8Array([
    0, 0, 0, 255,
    255, 255, 255, 255,
    0, 255, 0, 255,
    0, 0, 0, 255,
  ]);
  const a = plan(tiles, pixels, 3);
  const b = plan(tiles, pixels, 3);
  assert.deepEqual(Array.from(a.result), Array.from(b.result));
});

test('cap invariant limits each tile usage', () => {
  const tiles = [
    { rgb: [0, 0, 0] },
    { rgb: [255, 255, 255] },
    { rgb: [0, 255, 0] },
  ];
  const pixels = new Uint8Array([
    0, 0, 0, 255,
    0, 0, 0, 255,
    0, 0, 0, 255,
    255, 255, 255, 255,
    0, 255, 0, 255,
  ]);
  const cap = 2;
  const res = plan(tiles, pixels, cap);
  const counts = new Map();
  for (const id of res.result) counts.set(id, (counts.get(id) || 0) + 1);
  assert.ok([...counts.values()].every(count => count <= cap));
});
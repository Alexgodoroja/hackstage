import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listen } from '../../server/adapters/listen.js';

const song = (parts, rate = 1000) => Float32Array.from(parts.flatMap(([seconds, level]) => Array.from({ length: seconds * rate }, (_, i) => level * Math.sin(i * 0.9))));
test('finds the loud part and where it starts', () => {
  const r = listen(song([[30, 0.1], [20, 0.9], [30, 0.2]]), 1000), at = (id) => r.moments.find((m) => m.id === id)?.start;
  assert.equal(r.duration, 80); assert.ok(Math.abs(at('biggest') - 30) <= 1.5, String(at('biggest'))); assert.equal(at('opening'), 0); assert.equal(r.peaks.length, 180);
});
test('every part leaves room for a full clip, even in a very short or silent song', () => {
  for (const s of [song([[15, 0.5]]), song([[40, 0]]), song([[60, 0.1], [4, 1]])]) { const r = listen(s, 1000); assert.ok(r.moments.length >= 1); for (const m of r.moments) assert.ok(m.start >= 0 && m.start <= r.duration - 15 + 0.01); assert.ok(r.peaks.every(Number.isFinite)); }
});

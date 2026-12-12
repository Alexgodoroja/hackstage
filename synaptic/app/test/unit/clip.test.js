import assert from 'node:assert/strict';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import armatune from '../../server/adapters/armatune.mock.js';

test('asking twice for the same video makes it once and leaves nothing behind', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'synaptic-')), still = path.join(dir, 'a.jpg'), audio = path.join(dir, 'a.m4a'), clips = path.join(dir, 'clips');
  try {
    spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'color=c=gray:s=90x160', '-frames:v', '1', still]); spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'sine=f=220:d=16', '-c:a', 'aac', audio]);
    const make = () => tool.makeClip({ footage: still, audio, start: 0, lines: [{ from: 0, to: 15, words: 'Zażółć' }], label: 'Made with AI' }), tool = armatune({ uploads: dir, clips }), [a, b] = await Promise.all([make(), make()]);
    assert.equal(a, b); assert.deepEqual(await readdir(clips), [`${a}.mp4`]);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

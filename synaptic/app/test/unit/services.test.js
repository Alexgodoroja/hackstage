// The adapters: what the mocks send, what happens when a service sends something else, and what the server accepts.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { wrongWith } from '../../server/adapters/contract.js';
import { connect } from '../../server/adapters/index.js';
import { BRANDS, COUNTRY } from '../../shared/labels.js';
import { PICKED } from '../../shared/creators.js';
import { everyone, services, trends } from '../world.js';

const ids = Object.keys(COUNTRY);
test('trends: every one is complete, and can be asked for by id', async () => {
  assert.equal(new Set(trends.map((t) => t.id)).size, trends.length); for (const t of trends) assert.equal(Object.values(t.feel).reduce((a, b) => a + b), 100, t.id);
  assert.deepEqual((await services.trends.list({ ids: ['mum', 'nobody'] })).map((t) => t.id), ['mum']);
});
test('creators: every country has eight, who film every trend that can work there', async () => {
  for (const k of ['id', 'handle']) assert.equal(new Set(everyone.map((w) => w[k])).size, everyone.length);
  for (const x of ids) { const here = await services.creators.list({ countries: [x] }); assert.equal(here.length, PICKED, x); for (const t of trends) if (t.state !== 'fading' && t.where.includes(x)) assert.ok(here.some((w) => w.makes.includes(t.id)), `${x} ${t.id}`); }
});
test('creators: the list in the search is full and never repeats, even for one small country', async () => {
  for (const x of ids) { const except = everyone.filter((w) => w.country === x).map((w) => w.handle), { rows } = await services.creators.scan({ countries: [x], count: 110, except }); assert.equal(new Set([...except, ...rows.map((r) => r.handle)]).size, 110 + except.length, x); }
});
test('clips: twelve are read, three are kept, and the brief names the right link', async () => {
  const want = { song: 'song link', event: 'ticket link', product: 'shop link', other: ', link last' };
  for (const brand of Object.keys(BRANDS)) { const { clips, brief } = await services.clips.read({ id: 'a', brand, countries: ['RO'] }); assert.equal(clips.filter((x) => x.views).length, 3); assert.ok(brief[2].text.includes(want[brand]), brand); }
});
test('songs: found by title, by artist and without accents, best match first, and never more than ten', async () => {
  const find = async (text) => (await services.songs.search({ text })).map((x) => `${x.artist}: ${x.title}`);
  assert.ok((await find('inna')).every((x) => x.startsWith('INNA'))); assert.equal((await find('morenito'))[0], 'INNA: Morenito'); assert.equal((await find('picatura chin'))[0], 'Irina Rimes: Picătura chinezească'); assert.equal((await find('motans minunata')).length, 1);
  assert.equal((await find('inna')).length, 10); for (const x of ['zzzz', '???', 'inna zzzz']) assert.deepEqual(await find(x), [], x);
  const fresh = await services.songs.search({ text: '' }), days = fresh.map((x) => x.released); assert.equal(fresh.length, 10); assert.deepEqual(days, [...days].sort().reverse()); assert.equal(new Set(fresh.map((x) => x.artist)).size, 10);
});
test('an answer in the wrong shape is caught, and says where', () => {
  assert.equal(wrongWith('trends', 'list', trends), null); assert.match(wrongWith('trends', 'list', [{ ...trends[0], state: 'huge' }]), /trends\.list\.0\.state .*growing/);
  assert.match(wrongWith('creators', 'answers', { 'mum:ioana': 'maybe' }), /yes, no/); assert.match(wrongWith('tests', 'results', { mum: [{}] }), /tests\.results\.mum\.0/); assert.ok(wrongWith('clips', 'read', { film: null, clips: [], brief: [] }));
});
test('a live adapter that is missing stops the start, not a screen', async () => {
  await assert.rejects(connect({}, { TRENDS: 'live' }), /trends\.live\.js/); await assert.rejects(connect({}, { TESTS: '../x' }), /needs/);
});

const port = 4499, url = `http://127.0.0.1:${port}/api/`; let app, dir;
before(async () => { dir = await mkdtemp(path.join(os.tmpdir(), 'synaptic-')); app = spawn('node', ['server/index.js'], { env: { ...process.env, PORT: port, DATA: dir }, stdio: ['ignore', 'pipe', 'inherit'] }); await new Promise((r, no) => { app.stdout.once('data', r); app.once('exit', no); }); });
after(async () => { app.kill(); await rm(dir, { recursive: true, force: true }); });
const status = async (q, o) => (await fetch(url + q, o)).status, post = (q, body, headers = { 'x-synaptic': '1' }) => status(q, { method: 'POST', headers, body: JSON.stringify(body) });
test('the server answers every question, and refuses what makes no sense', async () => {
  for (const q of ['sources', 'library', 'examples', 'trends', 'creators?countries=RO,ES', 'scan?countries=RO&count=5', 'answers?asked=mum:ioana', 'results?id=a&brand=song&countries=RO&round=0&trends=mum', 'clips?id=a&brand=song&countries=RO', 'songs', 'songs?text=in%C4%83']) assert.equal(await status(q), 200, q);
  for (const q of ['creators?countries=XX', 'trends?ids=../x', 'scan?countries=RO&count=9999', 'results?id=a&brand=song&countries=RO&round=0&trends=nope', 'results?id=a', 'clips?id=a&brand=toString&countries=RO', 'answers?asked=x', `songs?text=${'a'.repeat(81)}`]) assert.equal(await status(q), 400, q);
  assert.equal(await status('nothing'), 404); assert.equal(await status('constructor'), 404);
});
test('actions need the app, and complete input', async () => {
  const about = { id: 'a', brand: 'song', countries: ['RO'] }, ok = { ...about, round: 0, trends: ['mum'], clips: { mum: '0123456789abcd' } }, send = { ...about, proposals: [{ trend: 'mum', who: 'ioana', text: 'Hi' }] };
  assert.equal(await post('test', ok), 200); assert.equal(await post('test', ok, {}), 403); assert.equal(await post('test', { ...ok, clips: {} }), 400); assert.equal(await post('test', 'x'), 400);
  assert.equal(await post('proposals', send), 200); assert.equal(await post('proposals', { ...about, proposals: [] }), 400); assert.equal(await post('proposals', { ...about, proposals: [{ trend: 'mum', who: 'ioana', text: ' ' }] }), 400);
});

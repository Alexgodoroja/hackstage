// Every page returns the data schema/pages.json describes, for campaigns in every state.
import Ajv from 'ajv/dist/2020.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { newRound, tested } from '../../shared/campaign.js';
import { BRANDS, CHOOSE, COUNTRY, MOOD, SITES, STATES } from '../../shared/labels.js';
import * as functions from '../../shared/pages.js';
import { THEMES } from '../../shared/reactions.js';
import { done, examples, load, own, phone, trends } from '../world.js';

const read = (name) => JSON.parse(readFileSync(new URL(`../../schema/${name}.json`, import.meta.url), 'utf8')), ajv = new Ajv({ strict: false, allErrors: true }), types = read('types').$defs;
ajv.addSchema(['types', 'device', 'pages'].map(read));
const pages = Object.fromEntries(Object.entries(read('pages').$defs).filter(([, x]) => x.route)), fits = (name, data, at) => { const check = ajv.getSchema(name); assert.ok(check(data), `${at ?? name}: ${ajv.errorsText(check.errors)}`); };
const seen = new Set(), closed = new Set();
function page(name, ...args) { const data = functions[name](...args); if (data.missing) { assert.ok(pages[name].closes, `${name} can't be closed`); fits('pages.json#/$defs/closed', data, name); closed.add(name); } else { fits(`pages.json#/$defs/${name}`, data, `${name} ${JSON.stringify(args.slice(1))}`); seen.add(name); } return data; }

const clip = '0123456789abcd', made = (ids) => ({ ...newRound(ids), videos: { [ids[0]]: { clip, words: ['One', 'Two', 'Three'], start: 12, footage: 'vid:0123456789ab' } } }), track = { duration: 60, moments: [{ id: 'biggest', name: 'Biggest', start: 20 }], peaks: [0.1, 0.9] };
const on = { rounds: [done(['mum', 'street', 'game'])], seen: true, agreed: true }, mine = await Promise.all([
  own({ id: 'new' }), own({ id: 'making', rounds: [made(['mum', 'game'])], song: '0123456789ab', track, uploads: ['vid:0123456789ab', 'img:0123456789ab'] }), own({ id: 'testing', brand: 'event', rounds: [{ ...made(['trip']), posted: true }] }),
  own({ id: 'failed', rounds: [done(['reveal', 'lyric'])] }), own({ id: 'twice', brand: 'other', by: '', countries: ['UK', 'IT', 'NL'], rounds: [done(['reveal']), done(['mum', 'street', 'game', 'text'])], flagged: ['1-mum-0', '1-mum-1'] }), own({ id: 'seen', brand: 'product', rounds: on.rounds, seen: true }),
  own({ id: 'agreed', ...on }), own({ id: 'found', ...on, found: true, draft: { picked: ['mum:ioana'], texts: { 'mum:ioana': 'Hi' } } }), own({ id: 'sent', ...on, found: true, proposals: { 'mum:ioana': { state: 'sent', text: 'Hi' }, 'mum:daria': { state: 'no', text: 'Hi' } } }), own({ id: 'live', ...on, found: true, live: true, proposals: { 'mum:ioana': { state: 'yes', text: 'Hi' } } }),
].map(load));
const worlds = { empty: phone([]), examples: phone(examples), own: phone(mine, { countries: ['RO', 'PL'], account: { name: 'Ana', team: 'Team' }, look: 'dark' }) };
await load(own({ countries: ['RO', 'PL'] })); await load(own({ countries: ['RO'] })); await load(own({ countries: functions.placesOf(worlds.examples) })); // the Creators tab

test('what is kept on the phone has the right shape', () => { for (const [name, s] of Object.entries(worlds)) fits('device.json', JSON.parse(JSON.stringify(s)), name); });
test('every page has the right shape, in every state and for every choice', () => {
  for (const s of Object.values(worlds)) {
    for (const name of ['frame', 'today', 'start', 'menu', 'account', 'countries', 'connections', 'notifications', 'how', 'demo']) page(name, s);
    for (const brand of Object.keys(BRANDS)) page('add', s, brand);
    for (const country of [null, 'RO', 'XX']) { page('creators', s, { country }); for (const state of [null, ...Object.keys(STATES)]) page('trends', s, { country, state, site: null, person: 'yes' }); for (const mood of [null, 'bad', 'x']) for (const campaign of [null, 'live', 'nope']) page('fans', s, { country, mood, campaign }); }
    for (const id of [...s.campaigns.map((c) => c.id), 'nobody']) {
      for (const name of ['campaign', 'choose', 'videos', 'results', 'ready', 'search', 'proposals', 'live']) page(name, s, id); page('choose', s, id, { first: 'mum', country: 'RO', person: 'no' });
      for (const t of trends) { page('video', s, id, t.id); for (const pick of [{}, { country: 'RO', mood: 'good' }, { country: 'XX', mood: 'x' }]) page('verdict', s, id, t.id, pick); }
      for (const v of tested(s.campaigns.find((c) => c.id === id) ?? { rounds: [] })) for (const x of v.all) page('comment', s, id, x.id);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(pages).sort(), 'every page was checked'); assert.deepEqual([...closed].sort(), Object.keys(pages).filter((x) => pages[x].closes && x !== 'comment').sort());
});
test('every page function has a schema', () => assert.deepEqual(Object.keys(functions).filter((x) => !['videoOf', 'placesOf'].includes(x)).sort(), Object.keys(pages).sort()));
test('the schema and the words in the app list the same things', () => {
  for (const [name, words] of Object.entries({ country: COUNTRY, brand: BRANDS, mood: MOOD, theme: THEMES, trendState: STATES, site: Object.fromEntries(SITES.map((x) => [x, 1])) })) assert.deepEqual([...types[name].enum].sort(), Object.keys(words).sort(), name);
  assert.deepEqual([...CHOOSE].sort(), Object.keys(COUNTRY).sort());
});
test('the Trends tab shows the measured trends, and no examples', () => {
  const real = trends.filter((t) => t.measured), ids = (x) => x.map((t) => t.id).sort(), tab = functions.trends(worlds.own);
  assert.ok(real.length && real.length < trends.length); assert.deepEqual(ids(tab.trends), ids(real)); assert.ok(tab.trends.every((t) => t.read));
  for (const x of tab.places) assert.deepEqual(ids(functions.trends(worlds.own, { country: x }).trends), ids(real.filter((t) => t.where.includes(x))), x);
});
test('numbers on one page add up', () => {
  for (const c of mine) { const r = functions.results(worlds.own, c.id); for (const v of [...(r.latest ?? []), ...(r.earlier ?? [])]) { assert.equal(Object.values(v.feel).reduce((a, b) => a + b), v.total); assert.equal(v.feel.good, v.happy); }
    const d = functions.ready(worlds.own, c.id); if (!d.missing) { assert.equal(d.countries.reduce((a, x) => a + x.happy, 0), d.happy); assert.equal(d.countries.reduce((a, x) => a + x.total, 0), d.total); } }
  const f = functions.fans(worlds.examples); assert.equal(Object.values(f.feel).reduce((a, b) => a + b), f.total); assert.equal(f.countries.reduce((a, x) => a + x.value, 0), f.total); assert.equal(f.comments.length, f.total);
});

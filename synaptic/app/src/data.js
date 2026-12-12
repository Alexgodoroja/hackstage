// The only place where the screens get data or ask for something. It calls /api, the server asks the
// right adapter, and what comes back is kept in shared/catalog.js, where the screens read it.
import { useEffect, useRef, useState } from 'react';
import { blank, renewed, tested, winners } from '../shared/campaign.js';
import { allTrends, commentsOf, creatorOf, creatorsIn, insightOf, keep, testOf, trendOf } from '../shared/catalog.js';
import { placesOf } from '../shared/pages.js';
import { get, set } from './state.js';

async function reach(path, options) {
  let res; try { res = await fetch(`/api/${path}`, options); } catch { throw new Error("Can't reach the app's server. Check that it is still running."); }
  const data = await res.json().catch(() => ({})); if (!res.ok) throw new Error(data.error ?? 'Something went wrong. Please try again.'); return data;
}
const open = new Map(); // the same question is only asked once at a time
export function ask(what, about = {}) { const key = `${what}?${new URLSearchParams(about)}`; if (!open.has(key)) open.set(key, reach(key).finally(() => open.delete(key))); return open.get(key); }
export const call = (path, body) => reach(path, { method: 'POST', headers: { 'x-synaptic': '1' }, body });

// Things a screen may need. Each has a name, and a way to get it.
const results = (c, n) => ({ name: `results ${c.id} ${n}`, load: async () => { const test = testOf(c, n); keep.results(test, await ask('results', test)); } });
const creators = (countries) => ({ name: `creators ${[...countries].sort()}`, load: async () => keep.creators(countries, await ask('creators', { countries })) });
const insight = (c) => ({ name: `clips ${c.id}`, load: async () => keep.insight(c, await ask('clips', { id: c.id, brand: c.brand, countries: c.countries })) });
const some = (what, ids, put) => ({ name: `${what} ${ids}`, load: async () => put(await ask(what, { ids })) });
let examples = [];
const basics = { name: 'basics', load: async () => {
  const [sources, library, trends, example] = await Promise.all(['sources', 'library', 'trends', 'examples'].map((x) => ask(x)));
  if (sources.creators === 'mock') {
    const load = name => fetch('/media/wall/' + name + '.json', {cache:'no-cache'}).then(r => r.ok ? r.json() : []).catch(() => []);
    const [list, posts] = await Promise.all(['profiles','social'].map(load));
    if (Array.isArray(list) && Array.isArray(posts) && posts.length) keep.directory(list, posts);
  }
  keep.sources(sources); keep.library(library); keep.today(example.today); keep.trends(trends); examples = example.campaigns.map(blank);
  // Invalidate only pre-venue preview files. Keep user edits and posted rounds intact.
  if (library.scenes.some(x => x.id === 'nibiru-dusk')) {
    const campaigns = get().campaigns.map(c => {
      if (c.id !== 'nibiru') return c;
      return {...c, rounds:c.rounds.map(r => r.posted ? r : {...r, videos:Object.fromEntries(
        Object.entries(r.videos).map(([id,v]) => [id, v.clip && (!v.footage || v.footage.startsWith('nibiru-')) && !v.words && !v.nibiruEdit ? {...v,clip:null} : v])
      )})};
    });
    set({campaigns});
  }
  const now = renewed(get().campaigns, examples); if (now) set({ campaigns: now });
  if (!get().started) set({ started: true, campaigns: [...get().campaigns, ...examples] }); // the first time the app opens
} };

// What these campaigns need that isn't here yet: old trends, test results, and the creators who were asked.
function missing(campaigns) {
  const trends = [...new Set(campaigns.flatMap((c) => c.rounds.flatMap((r) => r.trends)))].filter((x) => !trendOf(x)), people = [...new Set(campaigns.flatMap((c) => Object.keys(c.proposals).map((k) => k.split(':')[1])))].filter((x) => !creatorOf(x));
  return [...(trends.length ? [some('trends', trends, keep.trends)] : []), ...(people.length ? [some('creators', people, keep.people)] : []), ...campaigns.flatMap((c) => c.rounds.flatMap((r, n) => (r.done && !commentsOf(c, n) ? [results(c, n)] : [])))];
}
const search = (c) => [...(creatorsIn(c.countries) ? [] : [creators(c.countries)]), ...(insightOf(c) ? [] : [insight(c)])];

// What a screen can't do without, and what the next one will probably want.
function needs(path, state) {
  if (!allTrends().length) return [basics];
  const [, a, id, step] = path.split('/').map(decodeURIComponent), c = a === 'c' && state.campaigns.find((x) => x.id === id);
  if (c) return [...missing([c]), ...(c.agreed && ['search', 'creators'].includes(step) ? search(c) : [])];
  return a === 'creators' && !creatorsIn(placesOf(state)) ? [creators(placesOf(state))] : [];
}
function soon(path, state) {
  const [, a, id] = path.split('/').map(decodeURIComponent), c = a === 'c' && state.campaigns.find((x) => x.id === id);
  return [...missing(state.campaigns.length ? state.campaigns : examples), ...(c && tested(c).length ? search(c) : []), ...(creatorsIn(placesOf(state)) ? [] : [creators(placesOf(state))])];
}

// Opens a screen once its data is here. `ready` is true right away when there is nothing to get.
export function useData(path, state) {
  const [, draw] = useState(0), [problem, setProblem] = useState(null), [turn, setTurn] = useState(0);
  const left = needs(path, state), ready = !left.length, which = left.map((x) => x.name).join();
  useEffect(() => {
    let here = true; const show = () => here && draw((n) => n + 1); setProblem(null);
    // The first time, results come along too, so the first screen is complete. A test that fails to load doesn't stop the rest.
    if (!ready) Promise.all(left.map((x) => x.load())).then(() => (left[0] === basics ? Promise.allSettled(missing(get().campaigns).map((x) => x.load())) : null)).then(() => { if (here && left[0] !== basics && needs(path, state).length) setProblem("Something on this screen isn't there any more."); show(); }, (e) => here && setProblem(e.message));
    else { const next = soon(path, state); if (next.length) Promise.allSettled(next.map((x) => x.load())).then(show); }
    return () => { here = false; };
  }, [which, path, turn]);
  return { ready, problem, again: () => setTurn((n) => n + 1) };
}

// For a button that has to wait for a service: one tap at a time, and what went wrong.
export function useAct() {
  const [at, setAt] = useState({ busy: false, problem: null }), busy = useRef(false);
  const act = async (run) => { if (busy.current) return; busy.current = true; setAt({ busy: true, problem: null }); try { await run(); setAt({ busy: false, problem: null }); } catch (e) { setAt({ busy: false, problem: e.message }); } busy.current = false; };
  return [act, at];
}

export const loadResults = (c, n) => results(c, n).load();
export async function getExamples() { const left = missing(examples); if (left.length) await Promise.allSettled(left.map((x) => x.load())); return examples; }

import { campaignBeats as beatsOf } from '../shared/catalog.js';
export const campaignBeats = (c,id) => beatsOf(c,id,winners(c).map(v => v.id));
export { directory, profile, referencesFor } from '../shared/catalog.js';

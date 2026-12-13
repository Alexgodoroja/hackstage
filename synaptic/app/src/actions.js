// What the buttons do. Screens call these and never touch a campaign or the server themselves.
// The ones that need a service are async, and throw an error the person can read when it can't.
import { asked, blank, newRound } from '../shared/campaign.js';
import { testOf } from '../shared/catalog.js';
import { videoOf } from '../shared/pages.js';
import { ask, call, getExamples, loadResults } from './data.js';
import { get, set } from './state.js';

const find = (id) => get().campaigns.find((c) => c.id === id);
const brief = (c) => ({ id: c.id, brand: c.brand, countries: c.countries });
const update = (id, patch) => set({ campaigns: get().campaigns.map((c) => (c.id === id ? { ...c, ...(typeof patch === 'function' ? patch(c) : patch) } : c)) });
// Changes the round that is being worked on, always the last one.
const updateRound = (id, patch) => update(id, (c) => ({ rounds: c.rounds.map((r, i) => (i === c.rounds.length - 1 ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch) } : r)) }));

// Step one
export const upload = (kind, file) => call(`upload?kind=${kind}`, file);
export const searchSongs = (text) => ask('songs', { text });
export function addCampaign(c) { const id = `own-${Math.random().toString(36).slice(2, 9)}`; set({ started: true, campaigns: [blank({ ...c, id }), ...get().campaigns] }); return id; }
export async function showExamples() { const examples = await getExamples(); set({ started: true, campaigns: [...get().campaigns.filter((c) => !c.example), ...examples] }); }

// Step two
export const chooseTrends = (id, trends) => update(id, (c) => {
  const r = c.rounds.at(-1), old = r && !r.posted ? r.videos : {};
  const retained = trends.filter(t => old[t]).map(t => {
    const saved = old[t];
    return [t, id === 'nibiru' ? {...saved, clip:null} : saved];
  });
  return { rounds: [...c.rounds.filter((x) => x.posted), newRound(trends, Object.fromEntries(retained))], seen: false, agreed: false, found: false, draft: null };
});
export const changeVideo = (id, trend, patch) => updateRound(id, (r) => ({ videos: { ...r.videos, [trend]: { ...r.videos[trend], ...patch } } }));
export const dropVideo = (id, trend) => updateRound(id, (r) => ({ trends: r.trends.filter((t) => t !== trend) }));
export const keepUpload = (id, ref) => update(id, (c) => ({ uploads: [ref, ...c.uploads] }));
// Makes the real file: footage, music, words and the label. Remembers it so it can be deleted later.
export async function makeClip(id, v) {
  const r = await call('clip', JSON.stringify({ footage: v.footage, song: find(id).song, start: v.start, label: v.label, lines: v.shots }));
  update(id, (c) => ({ clips: [...new Set([...(c.clips ?? []), r.id])] })); return r.id;
}
// Makes the videos of the last round one by one, skipping the ones that are ready. Stops when `go()` says no.
export async function makeVideos(id, go) {
  for (const t of find(id)?.rounds.at(-1).trends ?? []) {
    const c = find(id), saved = c?.rounds.at(-1).videos[t]; if (!go() || !c) return; if (saved?.clip) continue;
    const v = videoOf(c, t, saved), clip = await makeClip(id, v);
    if (!go()) return;
    changeVideo(id, t, {clip, ...(v.footage.startsWith('nibiru-') ? {footage:v.footage,nibiruEdit:true} : {})});
  }
}
export async function startTest(id) { const c = find(id), n = c.rounds.length - 1, { trends, videos } = c.rounds[n]; await call('test', JSON.stringify({ ...testOf(c, n), clips: Object.fromEntries(trends.map((t) => [t, videos[t]?.clip])) })); updateRound(id, { posted: true }); }

// Steps three and four
export async function readTest(id) { const c = find(id); await loadResults(c, c.rounds.length - 1); updateRound(id, { done: true }); }
export const setAside = (id, comment, off) => update(id, (c) => ({ flagged: off ? [...c.flagged, comment] : c.flagged.filter((x) => x !== comment) }));
export const seeResults = (id) => update(id, { seen: true });
export const agree = (id) => update(id, { seen: true, agreed: true });

// Step five
// The list that flicks past in the search, with the picks in the places (`slots`) where it stops.
export async function scanCreators(countries, picks, count, slots) { const { total, rows } = await ask('scan', { countries, count, except: picks.map((x) => x.handle) }); return { total, rows: rows.map((x, i) => picks[slots.indexOf(i)] ?? x) }; }
export const foundCreators = (id) => update(id, { found: true });
export const pickCreators = (id, picked) => update(id, (c) => ({ draft: { texts: {}, ...c.draft, picked } }));
export const writeProposal = (id, picked, key, text) => update(id, (c) => ({ draft: { ...c.draft, picked, texts: { ...c.draft?.texts, [key]: text } } }));
export async function sendProposals(id, people) {
  await call('proposals', JSON.stringify({ ...brief(find(id)), proposals: people.map((x) => ({ trend: x.video.id, who: x.who.id, text: x.text })) }));
  update(id, (c) => ({ proposals: { ...c.proposals, ...Object.fromEntries(people.map((x) => [x.key, { state: 'sent', text: x.text }])) } }));
}
export async function readAnswers(id) {
  const got = await ask('answers', { asked: asked(find(id), 'sent').map((x) => x.key) }); if (!Object.keys(got).length) throw new Error('Nobody has answered yet.');
  update(id, (c) => ({ proposals: Object.fromEntries(Object.entries(c.proposals).map(([k, x]) => [k, x.state === 'sent' && got[k] ? { ...x, state: got[k] } : x])) }));
}
export const startCampaign = (id) => update(id, { live: true });

// The menu
export const setLook = (look) => set({ look });
export const setCountries = (countries) => set({ countries });
export const setAccount = (patch) => set({ account: { ...get().account, ...patch } });
export const setTell = (patch) => set({ tell: { ...get().tell, ...patch } });
// Deletes campaigns, and the files that were made or uploaded for them.
async function remove(list) {
  const ids = list.flatMap((c) => [c.song, ...[c.art, ...c.uploads].map((x) => /(?:uploads\/|:)([0-9a-f]{12})/.exec(x ?? '')?.[1])]).filter(Boolean), clips = list.flatMap((c) => c.clips ?? []);
  set({ campaigns: get().campaigns.filter((c) => !list.includes(c)) });
  if (ids.length || clips.length) await call('forget', JSON.stringify({ ids: [...new Set(ids)], clips })).catch(() => {});
}
export const deleteCampaign = (id) => remove([find(id)]);
export async function startOver() { await remove(get().campaigns); set(null); await showExamples(); }

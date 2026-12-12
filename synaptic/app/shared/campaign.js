// One campaign: what was tested, what worked, and what it needs next.
import { commentsOf, trendOf } from './catalog.js';
import { judge } from './reactions.js';
import { videoFor } from './trends.js';

export const blank = (c) => ({ brand: 'song', title: '', by: '', art: null, countries: [], song: null, track: null, rounds: [], flagged: [], seen: false, agreed: false, found: false, draft: null, proposals: {}, live: false, uploads: [], ...c });
export const newRound = (trends, videos = {}) => ({ trends, videos, posted: false, done: false });

// False when something this campaign needs could not be loaded.
export const loaded = (c) => c.rounds.every((r, n) => r.trends.every(trendOf) && (!r.done || commentsOf(c, n)));
// Every video with results, newest round first, with its comments and its three checks.
export const tested = (c) => c.rounds.flatMap((r, n) => (r.done && commentsOf(c, n) ? r.trends.filter(trendOf).map((id) => { const all = commentsOf(c, n)[id]; return { ...videoFor(c, id, r.videos[id]), round: n, all, ...judge(all, c.flagged) }; }) : [])).sort((a, b) => b.round - a.round);
export const winners = (c) => tested(c).filter((v) => v.passed);
export const tried = (c) => c.rounds.filter((r) => r.posted).flatMap((r) => r.trends);
export const asked = (c, state) => Object.entries(c.proposals).filter(([, x]) => !state || x.state === state).map(([key, x]) => ({ key, video: key.split(':')[0], who: key.split(':')[1], ...x }));

const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
// `at` is the step, counted from 0. `next` is what the person has to do, `wait` what we are waiting for.
export function stage(c) {
  const r = c.rounds.at(-1), to = (x) => `/c/${c.id}/${x}`;
  if (!r) return { at: 1, next: 'Choose trends to test', to: to('trends') };
  if (!r.posted) return { at: 1, next: `Check ${many(r.trends.length, 'video')}`, to: to('videos') };
  if (!r.done) return { at: 2, wait: `Testing ${many(r.trends.length, 'video')}`, to: to('results') };
  if (!loaded(c)) return { at: 2, wait: "The results didn't load", to: to('results') };
  const good = winners(c).length;
  if (!good) return { at: 2, next: 'None worked. Try other trends', failed: true, to: to('results') };
  if (!c.seen) return { at: 2, next: 'See the test results', to: to('results') };
  if (!c.agreed) return { at: 3, next: 'See what works', to: to('ready') };
  if (c.live) return { at: 5, wait: 'Running', to: to('campaign') };
  const waiting = asked(c, 'sent').length, yes = asked(c, 'yes').length, sent = asked(c).length;
  return { at: 4, to: to(sent || c.found ? 'creators' : 'search'), ...(!sent ? { next: c.found ? 'Choose creators' : 'Find creators' } : waiting ? { wait: `Waiting for ${many(waiting, 'answer')}` } : yes ? { next: `${many(yes, 'creator')} said yes` } : { next: 'Ask other creators' }) };
}

// A phone can still hold examples from an older list. Returns the campaigns with the changed examples replaced,
// or null when nothing is out of date. Examples the person deleted stay deleted, unless the list itself is a new one.
export function renewed(campaigns, examples) {
  const now = (c) => examples.find((x) => x.id === c.id), same = (c) => !c.example || (now(c)?.art === c.art && now(c).brand === c.brand);
  if (campaigns.every(same)) return null;
  return campaigns.every((c) => same(c) || now(c)) ? campaigns.map((c) => (same(c) ? c : now(c))) : [...campaigns.filter((c) => !c.example), ...examples];
}

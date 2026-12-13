// What each page shows. One function for each page: it takes what is on the phone (`s`) and what the
// person picked on the page, and returns plain data in the shape schema/pages.json describes.
// The screens in src/ draw this and nothing else, so they never know where the data came from.
import { asked, stage, tested, tried, winners } from './campaign.js';
import { matches, closing, person } from './curation.js';
import { roster, creatorOf, creatorsIn, insightOf, isMock, mediaOf, now, scenes, standInTrack, trendOf } from './catalog.js';
import { CLOSEST, factsOf, PICKED, proposalText, shortlist } from './creators.js';
import { BRANDS, CHOOSE, COUNTRY, MOOD, STEPS } from './labels.js';
import { THEMES, themesOf } from './reactions.js';
import { campaignTrend, curated, fitOf, trendsFor, videoFor } from './trends.js';
import { inCountry, list, plural } from './words.js';

const find = (s, id) => s.campaigns.find((c) => c.id === id);
// A page that can't open yet: `missing` is where Back leads.
const closed = (c, step = '') => ({ missing: c ? `/c/${c.id}${step}` : '/' });
const known = (words, x) => (Object.hasOwn(words, x ?? '') ? x : null);
const unique = (a) => [...new Set(a)];

const feelOf = (comments) => Object.fromEntries(Object.keys(MOOD).map((m) => [m, comments.filter((x) => x.mood === m).length]));
const themes = (found) => found.map((t) => ({ id: t.id, title: t.title, count: t.comments.length, quote: t.comments[0].english ?? t.comments[0].text }));
const trendCard = (t) => ({ ...(t.evidence ? {evidence:t.evidence} : {}), id: t.id, name: t.name, what: t.what, state: t.state, left: t.left, site: t.site, person: t.person, where: t.where, feel: t.feel, media: t.preview ?? mediaOf(t.still), read:t.measured?.on ?? null });
const trackOf = (c) => ({ ...standInTrack(), ...c.track, url: c.song ? `/uploads/${c.song}.m4a` : standInTrack().url });
const result = (v) => ({ id: v.id, name: v.trend.name, still: mediaOf(v.footage).still, passed: v.passed, happy: v.good, total: v.list.length, feel: feelOf(v.list) });
export const videoOf = (c, id, saved = {}) => { const v = videoFor(c, id, saved); return { id, name: v.trend.name, what: v.trend.what, site: v.trend.site, label: v.label, language: v.language, shots: v.shots, footage: v.footage, media: mediaOf(v.footage), start: v.start ?? trackOf(c).moments[0].start, clip: saved.clip ?? null }; };
// The countries a tab shows: your own, or the ones your campaigns are in.
export const placesOf = (s) => { const used = unique(s.campaigns.flatMap((c) => c.countries)); return s.countries.length ? s.countries : used.length ? used : ['RO']; };

// The last thing that happened, in one sentence.
function news(c, at) {
  const n = c.rounds.at(-1)?.trends.length ?? 0, good = winners(c).length, where = list(c.countries.map(inCountry));
  return [null, n ? `${plural(n, 'video is', 'videos are')} ready to check.` : `Added for ${where}.`, `We tested ${plural(n, 'video')} in ${where}.`, `${plural(good, 'video')} worked in the test.`, asked(c).length ? `You asked ${plural(asked(c).length, 'creator')}.` : `${plural(good, 'video')} can go to creators.`, ''][at];
}

export const frame = (s) => ({ todo: s.campaigns.filter((c) => stage(c).next).length });

// ---------------------------------------------------------------- the tabs

export function today(s) {
  const all = s.campaigns.map((c) => { const { at, next = null, wait = null } = stage(c); return { id: c.id, brand: c.brand, title: c.title, by: c.by, art: c.art, step: at, next, wait, news: news(c, at) }; }), date = now(), two = (n) => String(n).padStart(2, '0');
  return { date: `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`, todo: all.filter((x) => x.next), rest: all.filter((x) => !x.next), example: s.campaigns.some((c) => c.example) };
}

// pick: { country, site, state, person }
export function trends(s, { country, ...pick } = {}) {
  const real = country === 'Global' ? [] : trendsFor(pick).filter((t) => t.measured), on = known(COUNTRY, country), ready = s.campaigns.filter((c) => stage(c).at === 1 && !c.rounds.length);
  return { places: unique(trendsFor().filter((t) => t.measured).flatMap((t) => t.where)), country: on, trends: real.filter((t) => !on || t.where.includes(on)).map(trendCard), waiting: ready.length === 1 ? { id: ready[0].id, title: ready[0].title, countries: ready[0].countries } : null };
}

// pick: { country, mood, campaign }
export function fans(s, pick = {}) {
  const all = s.campaigns.flatMap((c) => tested(c).flatMap((v) => v.list.map((x) => ({ c, v, x })))).filter(({ x }) => !s.countries.length || s.countries.includes(x.market));
  const withResults = s.campaigns.filter((c) => all.some((y) => y.c === c)), one = withResults.find((c) => c.id === pick.campaign), mine = one ? all.filter((y) => y.c === one) : all;
  const ids = unique(mine.map((y) => y.x.market)), country = ids.includes(pick.country) ? pick.country : null, mood = known(MOOD, pick.mood), here = mine.filter((y) => !country || y.x.market === country);
  // One comment from each video in turn, so a single video doesn't fill the list.
  const seen = {}, shown = here.filter((y) => !mood || y.x.mood === mood).map((y) => { const k = y.c.id + y.v.id; seen[k] = (seen[k] ?? 0) + 1; return { ...y, turn: seen[k] }; }).sort((a, b) => a.turn - b.turn);
  return { started: s.campaigns.length > 0, total: mine.length, campaigns: withResults.map((c) => ({ id: c.id, title: c.title })), campaign: one?.id ?? null, countries: ids.map((id) => ({ id, value: mine.filter((y) => y.x.market === id).length })), country, mood, feel: feelOf(here.map((y) => y.x)), comments: shown.map(({ c, v, x }) => ({ campaign: { id: c.id, title: c.title }, video: v.trend.name, comment: x })) };
}

// pick: { country }
export function creators(s, pick = {}) {
  const places = roster().length ? unique(roster().map(x => x.country)) : placesOf(s), country = places.includes(pick.country) ? pick.country : null, count = (c) => Object.fromEntries(['sent', 'yes', 'no'].map((k) => [k, asked(c, k).length]));
  return {
    needs: s.campaigns.filter((c) => stage(c).at === 4 && !asked(c).length).map((c) => ({ id: c.id, title: c.title, next: stage(c).next, to: stage(c).to })),
    asked: s.campaigns.filter((c) => asked(c).length).map((c) => ({ id: c.id, title: c.title, art: c.art, to: `/c/${c.id}/${c.live ? 'campaign' : 'creators'}`, answers: count(c) })),
    places, country, people: (roster().length ? roster() : creatorsIn(places)).filter((w) => !country || w.country === country).map((w) => ({ who: person(w), trends: w.makes.map(trendOf).filter(Boolean).map((t) => t.name), facts: factsOf(w) })), example: !roster().length && isMock('creators'),
  };
}

// ---------------------------------------------------------------- step one

export const start = () => ({ brands: Object.keys(BRANDS) });
export const add = (s, brand) => { const mine = s.countries.filter((x) => CHOOSE.includes(x)); return { brand, artist: s.account.name, countries: mine.length ? mine.slice(0, 3) : ['RO'] }; };

// ---------------------------------------------------------------- one campaign

// The six steps: what is done, what is next, and what comes later.
export function campaign(s, id) {
  const c = find(s, id); if (!c) return closed();
  const st = stage(c), r = c.rounds.at(-1), all = tested(c), good = all.filter((v) => v.passed), yes = unique(asked(c, 'yes').map((x) => x.who)), base = `/c/${id}`, like = themesOf(good.flatMap((v) => v.list), 1).find((t) => t.id !== 'find'), used = unique(c.rounds.flatMap((x) => x.trends)), rounds = c.rounds.filter((x) => x.posted).length;
  const done = [
    () => [`${c.brand === 'event' ? 'An' : 'A'} ${BRANDS[c.brand].toLowerCase()}`, `For ${list(c.countries.map(inCountry))}.`],
    () => [plural(used.length, 'video'), `${list(used.map((t) => campaignTrend(c,trendOf(t)).name))}.`, `${base}/videos`],
    () => [`${good.length} of ${all.length} videos worked`, rounds > 1 ? `After ${rounds} rounds.` : 'In one round.', `${base}/results`],
    () => [like?.title ?? 'It works', `${plural(good.length, 'video')} ready.`, `${base}/ready`],
    () => [plural(yes.length, 'creator'), `${list(yes.map((x) => creatorOf(x).name))}.`, `${base}/creators`],
  ];
  const here = [null, r ? [`${plural(r.trends.length, 'video is', 'videos are')} ready. Watch them before we test them.`, 'Check the videos'] : ['We make one video for each trend you choose.', 'Choose trends'],
    !r?.done ? [`${plural(r?.trends.length ?? 0, 'video is', 'videos are')} on our test accounts.`, 'See the test'] : st.failed ? ['None of the videos worked. Different trends can change that.', 'See what happened'] : ['The results are in.', 'See the results'],
    ['See what people liked, where, and what to avoid.', 'See what works'], asked(c).length ? [st.wait ? `${st.wait}.` : `${st.next}.`, st.wait ? 'See the proposals' : 'See the answers'] : c.found ? ['Review the creator matches.', 'Choose who to ask'] : ['We look for people who already film this kind of video.', 'Find creators'], ['The creators are making their videos.', 'See the campaign']];
  const steps = STEPS.map(({ id: step, ask }, i) => {
    if (i === st.at) return { id: step, ask, is: 'now', title: null, text: here[i][0], button: here[i][1], to: st.to };
    if (i > st.at) return { id: step, ask, is: 'later', title: null, text: null, button: null, to: null };
    const [title, text, to = null] = done[i](); return { id: step, ask, is: 'done', title, text, button: null, to };
  });
  return { id, title: c.title, by: c.by, still: c.still, example: !!c.example, steps };
}

// Step two, first half. pick: { country, site, state, person, first }, where `first` is a trend chosen on the Trends tab.
export function choose(s, id, { first, ...pick } = {}) {
  const c = find(s, id); if (!c) return closed();
  const r = c.rounds.at(-1), used = tried(c); if (c.live || stage(c).at > 4 || Object.keys(c.proposals).length || (r?.posted && !r.done)) return closed(c);
  const cast = matches(c, roster());
  const eligible = [...cast.map(w => w.makes[0]), ...cast.flatMap(w => w.makes.slice(1))];
  const requested = trendOf(first);
  const withMeasured = filter => {
    const list = trendsFor(filter, c);
    if (curated(c) && requested?.measured && trendsFor(filter, {countries:c.countries}).includes(requested)) list.unshift(requested);
    return list;
  };
  const all = withMeasured(pick), found = [...all.filter((t) => !used.includes(t.id)), ...all.filter((t) => used.includes(t.id))];
  const options = curated(c) ? all : trendsFor({}, c);
  const suggested = options.filter(t => !used.includes(t.id) && (curated(c) ||
    (t.state !== 'fading' && (!eligible.length || eligible.includes(t.id)))))
    .sort((a,b) => curated(c) ? 0 : eligible.indexOf(a.id) - eligible.indexOf(b.id)).slice(0,3).map(t => t.id);
  const available = withMeasured({}).map(t => t.id);
  const picked = r && !r.posted ? r.trends : trendOf(first) ? [first] : [];
  return { id, countries:c.countries, round:c.rounds.filter(x => x.posted).length + 1,
    picked:curated(c) ? picked.filter(t => available.includes(t)) : picked, suggested,
    trends:found.map(t => ({...trendCard(t), match:!!t.evidence || (eligible.length ? eligible.includes(t.id) : fitOf(c,t) === 2), tested:used.includes(t.id)})),
    example:isMock('trends') };
}

// Step two, second half. `clip` is the finished file, or null while it still has to be made.
export function videos(s, id) {
  const c = find(s, id), r = c?.rounds.at(-1); if (!r) return closed(c, '/trends');
  return { id, countries: c.countries, posted: r.posted, videos: (r.posted ? c.rounds : [r]).flatMap((x) => x.trends.map((t) => videoOf(c, t, x.videos[t]))) };
}

export function video(s, id, trend) {
  const c = find(s, id), r = c?.rounds.findLast((x) => x.trends.includes(trend)); if (!r) return closed(c);
  const v = videoOf(c, trend, r.videos[trend]), track = trackOf(c), library = scenes();
  return { id, title: c.title, posted: r.posted, next: r.posted ? null : r.trends[r.trends.indexOf(trend) + 1] ?? null, alone: r.trends.length === 1, video: v, sound: track.url, track: c.brand === 'song' ? track : null, pictures: unique([v.footage, ...c.uploads, ...library.map((x) => x.id)]).map((ref) => ({ ref, name: library.find((x) => x.id === ref)?.name ?? 'Yours', still: mediaOf(ref).still })) };
}

// Step three: the test is running, or the verdicts are in.
export function results(s, id) {
  const c = find(s, id), r = c?.rounds.at(-1); if (!r?.posted) return closed(c);
  const all = r.done ? tested(c) : [], last = c.rounds.length - 1, latest = all.filter((v) => v.round === last);
  return { id, countries: c.countries, done: r.done, testing: r.done ? [] : r.trends.map((t) => { const v = videoOf(c, t, r.videos[t]); return { id: t, name: v.name, site: v.site, still: v.media.still }; }), latest: latest.map(result), earlier: all.filter((v) => v.round < last).map(result), wrong: themes(themesOf(latest.flatMap((v) => v.list), -1).slice(0, 2)), agreed: c.agreed, open: !c.live && !Object.keys(c.proposals).length, example: isMock('tests') };
}

// One tested video. pick: { country, mood }
export function verdict(s, id, trend, pick = {}) {
  const c = find(s, id), v = c && tested(c).find((x) => x.id === trend); if (!v) return closed(c);
  const country = c.countries.includes(pick.country) ? pick.country : null, mood = known(MOOD, pick.mood), here = v.all.filter((x) => !country || x.market === country), off = (x) => c.flagged.includes(x.id);
  return { id, trend, name: v.trend.name, still: mediaOf(v.footage).still, passed: v.passed, checks: v.checks, countries: c.countries, country, mood, feel: feelOf(here.filter((x) => !off(x))), comments: here.filter((x) => !mood || x.mood === mood).map((x) => ({ comment: x, aside: off(x) })) };
}

// How we read one comment. `locked` means the videos are already chosen, so it can't be corrected any more.
export function comment(s, id, which) {
  const c = find(s, id), v = c && tested(c).find((x) => x.all.some((y) => y.id === which)); if (!v) return closed(c);
  const x = v.all.find((y) => y.id === which); return { id, title: c.title, video: v.trend.name, comment: x, says: x.theme === 'other' ? 'Just a question' : THEMES[x.theme].title, aside: c.flagged.includes(which), locked: c.agreed };
}

// Step four: what the test taught us.
export function ready(s, id) {
  const c = find(s, id), good = c ? winners(c) : []; if (!good.length) return closed(c);
  const said = good.flatMap((v) => v.list), happy = said.filter((x) => x.mood === 'good'), all = tested(c), countries = c.countries.map((x) => ({ id: x, happy: happy.filter((y) => y.market === x).length, total: said.filter((y) => y.market === x).length })), top = Math.max(...countries.map((x) => x.happy / x.total));
  return { id, agreed: c.agreed, videos: good.map((v) => ({ id: v.id, name: v.trend.name, still: mediaOf(v.footage).still, words: v.shots[0].words })), countries, best: countries.filter((x) => x.happy / x.total === top).map((x) => x.id), happy: happy.length, total: said.length, likes: themes(themesOf(said, 1).slice(0, 3)), avoid: themes(themesOf(all.flatMap((v) => v.list), -1).slice(0, 2)), tested: all.length };
}

// Between steps four and five: the search for creators.
export function search(s, id) {
  const c = find(s, id); if (!c?.agreed || !winners(c).length) return closed(c);
  const selected = shortlist(c, winners(c)).slice(0, PICKED);
  const picks = selected.map(({ who }) => person(who));
  const lead = selected[0]?.who, insight = insightOf(c);
  const brief = lead?.post ? insight.brief.map((x,i) => ({...x, text: i === 2 && !curated(c) ? closing(c) : lead.beats[i]})) : insight.brief;
  return { id, title: c.title, art: c.art, countries: c.countries, picks, closest: Math.min(CLOSEST,picks.length), ...insight, brief, example: isMock('clips') };
}

// Step five: one proposal for each creator. `key` is "trend:creator".
export function proposals(s, id) {
  const c = find(s, id), good = c ? winners(c) : []; if (!c?.agreed || !good.length) return closed(c);
  const keyOf = ({ who, v }) => `${v.id}:${who.id}`, all = shortlist(c, good), eight = all.slice(0, PICKED), sent = asked(c), where = list(c.countries.map(inCountry)), picked = (c.draft?.picked ?? eight.slice(0, CLOSEST).map(keyOf)).filter((k) => eight.some((x) => keyOf(x) === k));
  const row = (x) => { const key = keyOf(x), was = c.proposals[key]; return { key, who: person(x.who), video: { id: x.v.id, name: x.v.trend.name }, answer: was?.state ?? null, text: was?.text ?? c.draft?.texts?.[key] ?? proposalText(c, x.v, x.who, where), facts: factsOf(x.who, x.v.id) }; };
  const rows = sent.length ? sent.map((x) => ({ who: creatorOf(x.who), v: good.find((v) => v.id === x.video) })).filter((x) => x.who && x.v) : eight, others = all.filter((x) => !sent.some((y) => y.who === x.who.id)).slice(0, PICKED);
  return { id, countries: c.countries, live: c.live, picked, answers: Object.fromEntries(['sent', 'yes', 'no'].map((k) => [k, asked(c, k).length])), groups: good.map((v) => ({ id: v.id, name: v.trend.name, still: mediaOf(v.footage).still, people: rows.filter((x) => x.v.id === v.id).map(row) })).filter((g) => g.people.length), others: others.map(row), example: isMock('creators') };
}

// Step six: who is making the videos. How we measure it is still to be decided.
export function live(s, id) {
  const c = find(s, id); if (!c?.live) return closed(c); const yes = asked(c, 'yes');
  return { id, people: yes.map((x) => ({ key: x.key, who: person(creatorOf(x.who)), video: campaignTrend(c,trendOf(x.video)).name })), countries: unique(yes.map((x) => creatorOf(x.who).country)) };
}

// ---------------------------------------------------------------- the menu

export const menu = (s) => ({ name: s.account.name, team: s.account.team, countries: s.countries, dark: s.look === 'dark' });
export const account = (s) => ({ name: s.account.name, team: s.account.team });
export const countries = (s) => ({ countries: s.countries });
export const notifications = (s) => s.tell;
export const how = () => ({ steps: STEPS.map(({ id, name }) => ({ id, name })) });
export const demo = (s) => ({ examples: s.campaigns.some((c) => c.example), own: s.campaigns.some((c) => !c.example) });
export function connections() {
  const is = (service, name, mocked) => ({ name, status: isMock(service) ? mocked : 'Connected' }), not = (name) => ({ name, status: 'Not connected' });
  return { example: ['songs', 'trends', 'creators', 'tests', 'armatune'].every(isMock), groups: [
    { title: 'Comes with Synaptic', services: [is('trends', 'Trend database', 'Example data'), is('creators', 'Creator database', 'Example data'), is('tests', 'Test accounts', 'Not connected')] },
    { title: 'Yours', services: ['TikTok', 'Instagram', 'YouTube'].map(not) }, { title: 'Music', services: [is('songs', 'Spotify', 'Replaced by a saved list of songs')] }, { title: 'Making videos', services: [is('armatune', 'ArmaTune', 'Replaced by a stand-in')] }] };
}

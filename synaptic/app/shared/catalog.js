// What the services have sent so far. The rules in this folder and the screens read it here, and
// never know where it came from. Only src/data.js and the tests put things in.
import { isNibiru, editFor, validReference } from './nibiru.js';
import { profiles, matches, person, forVideo } from './curation.js';
export const profile = id => creatorOf(id)?.avatar ? creatorOf(id) : null;
export const campaignBeats = (c,id,winning) => {
  const who = matches(c, roster()).find(w => w.id === id);
  return who && forVideo(c, who, who.makes.find(x => winning.includes(x))).beats.slice(0,isNibiru(c) ? 3 : 2);
};
export const directory = () => roster().map(person);
export const referencesFor = c => {
  const selected = c.rounds.at(-1)?.trends ?? [];
  if (isNibiru(c)) return selected.map(editFor).filter(x => validReference(x, referencePost(x?.ref))).map(x => x.ref);
  return roster().length ? matches(c, roster()).filter(w => w.makes.some(id => selected.includes(id))).map(w => w.post.id) : null;
};
let accounts = [], postsById = new Map();
export const referencePost = id => postsById.get(id);
export const roster = () => accounts;
const lists = new Map(), people = new Map(), results = new Map(), insights = new Map();
let trends = [], library = { scenes: [], track: null }, sources = {}, today = null;

// The order of countries doesn't matter for a list of creators, so it isn't part of the name.
const place = (countries) => [...countries].sort().join();
// One test: the videos of one round. This is what the test service needs to know.
export const testOf = (c, n) => ({ id: c.id, round: n, brand: c.brand, countries: c.countries, trends: c.rounds[n].trends });
const nameOf = (t) => [t.id, t.brand, t.round, t.trends, t.countries].join('/');

export const keep = {
  trends: (list) => { trends = [...trends.filter((t) => !list.some((x) => x.id === t.id)), ...list]; },
  library: (x) => { library = x; },
  sources: (x) => { sources = x; },
  today: (x) => { today = x; },
  directory: (list, posts) => { postsById = new Map(posts.map(x => [x.id,x])); accounts = profiles(list, posts); keep.people(accounts); },
  people: (list) => list.forEach((x) => people.set(x.id, x)),
  creators: (countries, list) => { lists.set(place(countries), list); keep.people(list); },
  results: (test, comments) => { results.set(nameOf(test), comments); },
  insight: (c, x) => { insights.set(c.id, x); },
};

export const allTrends = () => trends;
export const trendOf = (id) => trends.find((t) => t.id === id) ?? null;
// Everyone in these countries, best first, or null when we haven't asked yet.
export const creatorsIn = (countries) => lists.get(place(countries)) ?? null;
export const creatorOf = (id) => people.get(id) ?? null;
// Every comment of one test, by trend, or null when we haven't asked yet.
export const commentsOf = (c, n) => results.get(nameOf(testOf(c, n))) ?? null;
// The clips the search reads for a campaign, and the clip to make. Null when we haven't asked yet.
export const insightOf = (c) => insights.get(c.id) ?? null;
export const scenes = () => library.scenes;
// "night-drive" is a scene from the library, "img:…" and "vid:…" were uploaded.
export function mediaOf(ref) {
  const [kind, id] = ref.split(':'); if (id !== undefined) return { still: `/uploads/${id}.jpg`, video: kind === 'vid' ? `/uploads/${id}.mp4` : null };
  const { still = '', video = null } = library.scenes.find((x) => x.id === kind) ?? {}; return { still, video };
}
// The song that plays when a campaign has none of its own.
export const standInTrack = () => library.track;
export const isMock = (service) => sources[service] !== 'live';
export const now = () => (today ? new Date(`${today}T12:00:00Z`) : new Date());

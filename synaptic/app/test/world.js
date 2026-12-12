// Helpers for the tests: the mock services, and campaigns in any state with their data loaded.
import { blank, newRound } from '../shared/campaign.js';
import { keep, testOf } from '../shared/catalog.js';
import { COUNTRY } from '../shared/labels.js';
import { connect } from '../server/adapters/index.js';

export const services = await connect({ media: 'media', uploads: 'test-uploads', clips: 'test-clips' }, {});
export const trends = await services.trends.list(), everyone = await services.creators.list({ countries: Object.keys(COUNTRY) });
const example = await services.campaigns.examples();
keep.trends(trends); keep.people(everyone); keep.library(await services.armatune.library()); keep.today(example.today); keep.sources(services.sources);

export const own = (over) => blank({ id: 'own-1', brand: 'song', title: 'Test', by: 'Someone', art: '/a.jpg', still: '/a.jpg', countries: ['RO', 'ES'], ...over });
export const done = (trends) => ({ ...newRound(trends), posted: true, done: true });
export const examples = example.campaigns.map(blank);
// Gets what a campaign needs from the services, as src/data.js does in the app.
export async function load(c) {
  for (const [n, r] of c.rounds.entries()) if (r.done) { const test = testOf(c, n); keep.results(test, await services.tests.results(test)); }
  keep.creators(c.countries, await services.creators.list({ countries: c.countries })); keep.insight(c, await services.clips.read(c)); return c;
}
for (const c of examples) await load(c);
export const phone = (campaigns, over) => ({ campaigns, started: campaigns.length > 0, countries: [], look: 'light', account: { name: '', team: '' }, tell: { test: true, yes: true, trend: true }, ...over });

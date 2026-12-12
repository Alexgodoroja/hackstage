// Who suits a video, what we can say about them, and the proposal we write.
import { creatorsIn, insightOf, trendOf } from './catalog.js';
import { COUNTRY } from './labels.js';

export const makesIt = (who, trend) => who.makes.includes(trend);
export const lineOf = (who) => `${who.role} · ${who.city}`;
export const followers = (who) => (who.fans >= 1000 ? `${(who.fans / 1000).toFixed(1)}M` : `${who.fans}K`);

export const factsOf = (who, trend) => [
  trend && { name: 'Fits the video', state: makesIt(who, trend) ? 'yes' : 'no', text: makesIt(who, trend) ? `Already films “${trendOf(trend).name}”.` : `Hasn't filmed “${trendOf(trend).name}” before.` },
  { name: `Fans in ${COUNTRY[who.country][1]}`, state: who.home >= 60 ? 'yes' : 'no', text: `${who.home}% of followers.` },
  { name: 'Followers accept ads', state: { good: 'yes', mixed: 'no', unknown: 'ask' }[who.ads], text: { good: 'Few complaints under paid posts.', mixed: 'Some followers complained about the last ad.', unknown: "We haven't looked at their paid posts yet." }[who.ads] },
].filter(Boolean);

// Everyone in the campaign's countries, each with the video that suits them best. The countries
// take turns and so do the videos, so the first three are the closest match in each country.
export const PICKED = 8, CLOSEST = 3;
export function shortlist(c, videos) {
  const left = new Set(creatorsIn(c.countries)), used = Object.fromEntries(videos.map((v) => [v.id, 0])), out = [];
  while (left.size && videos.length) {
    const turn = c.countries[out.length % c.countries.length], near = [...left].filter((x) => x.country === turn), from = near.length ? near : [...left]; let best = null;
    for (const who of from) for (const v of videos) { const score = (makesIt(who, v.id) ? 6 : 0) + { good: 3, unknown: 1, mixed: 0 }[who.ads] - used[v.id]; if (!best || score > best.score) best = { who, v, score }; }
    left.delete(best.who); used[best.v.id] += 1; out.push({ who: best.who, v: best.v });
  }
  return out;
}

export function proposalText(c, v, who, places) {
  const asks = v.list.filter((x) => x.theme === 'find').length, [a, b, z] = insightOf(c).brief.map((x) => x.text[0].toLowerCase() + x.text.slice(1));
  return `Hi ${who.name},\n\nWe tested a short video idea for ${c.title} with people in ${places}. ${v.good} of ${v.list.length} comments were happy${asks > 1 ? `, and ${asks} people asked where to find it` : ''}.\n\nThe idea: ${trendOf(v.id).what}\n\nWhat works in videos like yours: ${a}, ${b}, and ${z}.\n\nWould you make your own version, in your own words? We pay for your time, and the post says it's an ad.\n\nTell us if you're interested and what you would charge.`;
}

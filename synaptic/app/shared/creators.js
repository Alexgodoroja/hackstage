// Who suits a video, what we can say about them, and the proposal we write.
import { isNibiru } from './nibiru.js';
import { matches, closing, forVideo } from './curation.js';
import { roster, creatorsIn, insightOf, trendOf } from './catalog.js';
import { COUNTRY } from './labels.js';

export const makesIt = (who, trend) => who.makes.includes(trend);
export const factsOf = (who, trend) => who.avatar ? [
  ...(who.post ? [{ name: who.post.format, state:'yes', text:who.reason ?? who.post.idea }] : []),
  {name:'Audience location', state:'ask', text:who.country + ' is the content market. Request a country breakdown before booking.'},
] : [
  trend && { name: 'Fits the video', state: makesIt(who, trend) ? 'yes' : 'no', text: makesIt(who, trend) ? `Already films “${trendOf(trend).name}”.` : `Hasn't filmed “${trendOf(trend).name}” before.` },
  { name: `Fans in ${COUNTRY[who.country][1]}`, state: who.home >= 60 ? 'yes' : 'no', text: `${who.home}% of followers.` },
  { name: 'Followers accept ads', state: { good: 'yes', mixed: 'no', unknown: 'ask' }[who.ads], text: { good: 'Few complaints under paid posts.', mixed: 'Some followers complained about the last ad.', unknown: "We haven't looked at their paid posts yet." }[who.ads] },
].filter(Boolean);

// Everyone in the campaign's countries, each with the video that suits them best. The countries
// take turns and so do the videos, so the first three are the closest match in each country.
export const PICKED = 8, CLOSEST = 3;
export function shortlist(c, videos) {
  if (roster().length) {
    const candidates = matches(c, roster()).flatMap(who => {
      const v = who.makes.map(id => videos.find(video => video.id === id)).find(Boolean);
      return v ? [{who:forVideo(c,who,v.id), v}] : [];
    });
    if (!isNibiru(c)) return candidates;
    // Prefer a creator’s primary format. Cover each winning video before repeating one.
    candidates.sort((a,b) => a.who.makes.indexOf(a.v.id) - b.who.makes.indexOf(b.v.id));
    const seen = new Set(), first = [], rest = [];
    for (const pair of candidates) {
      (seen.has(pair.v.id) ? rest : first).push(pair);
      seen.add(pair.v.id);
    }
    return [...first, ...rest];
  }
  const left = new Set(creatorsIn(c.countries)), used = Object.fromEntries(videos.map((v) => [v.id, 0])), out = [];
  while (left.size && videos.length) {
    const turn = c.countries[out.length % c.countries.length], near = [...left].filter((x) => x.country === turn), from = near.length ? near : [...left]; let best = null;
    for (const who of from) for (const v of videos) { const score = (makesIt(who, v.id) ? 6 : 0) + { good: 3, unknown: 1, mixed: 0 }[who.ads] - used[v.id]; if (!best || score > best.score) best = { who, v, score }; }
    left.delete(best.who); used[best.v.id] += 1; out.push({ who: best.who, v: best.v });
  }
  return out;
}

export function proposalText(c, v, who, places) {
  if (who.reason) return `Hi @${who.handle},\n\nFor ${c.title}, we'd like to commission a paid version of your “${who.post.format}” video.\n\nOur idea for “${v.trend.name}”\n${who.beats.join(' → ')}\n\nWould you share your audience split by country and your rate for one video with a clearly labelled partnership?`;
  if (who.post) return `Hi @${who.handle},\n\nFor ${c.title}, we'd like to commission a paid ${who.site} post for ${COUNTRY[who.country][1]}. We liked your “${who.post.format}” clip.\n\nOur take on “${v.trend.name}” for ${c.title}\n${who.beats.join('. ')}. ${closing(c)}.\n\nWould you share your audience split by country, availability and rate for a clearly labelled ad?`;
  const asks = v.list.filter((x) => x.theme === 'find').length, [a, b, z] = insightOf(c).brief.map((x) => x.text[0].toLowerCase() + x.text.slice(1));
  return `Hi ${who.name},\n\nWe tested a short video idea for ${c.title} with people in ${places}. ${v.good} of ${v.list.length} comments were happy${asks > 1 ? `, and ${asks} people asked where to find it` : ''}.\n\nThe idea: ${trendOf(v.id).what}\n\nWhat works in videos like yours: ${a}, ${b}, and ${z}.\n\nWould you make your own version, in your own words? We pay for your time, and the post says it's an ad.\n\nTell us if you're interested and what you would charge.`;
}

const root = '/media/wall/';
let pending;
export function library() {
  pending ??= fetch(root + 'social.json', { cache: 'no-cache' }).then(r => r.ok ? r.json().then(posts => posts.filter(x => x.format !== 'Open verse')) : []).catch(() => []);
  return pending;
}
export const file = (x, ext = '.jpg') => root + x.id + ext + (ext === '.jpg' && x.idea ? '?cover=3' : '');
export const compact = n => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export function sample(items, countries = [], site = null) {
  const pool = items.filter(x => (!countries.length || countries.includes(x.market)) && (!site || site === x.platform));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

// Editorial fit describes the reusable edit, independent of post popularity.
const formats = {
  event: ['Stage highlight', 'Backstage interview', 'Front row freestyle', 'Crowd comedy', 'Street freestyle', 'Cypher', 'Season recap', 'Street interview', 'Vocal battle', 'Backstage to stage', 'Crowd singalong', 'Stage entrance', 'Queue to encore', 'Pass the mic', 'Tour reveal', 'Ticket offer', 'Comment reply'],
  song: ['Street freestyle', 'Surprise feature', 'Mic challenge', 'Courtside freestyle', 'Unexpected cover', 'Vocal battle', 'Remix teaser', 'Cypher', 'Open verse', 'Live session', 'Football bars', 'Crowd singalong', 'Pass the mic'],
  product: ['Fan colours', 'Season recap', 'Colour match', 'Comment reply', 'Ticket offer', 'DJ stories'],
  other: ['Crowd comedy', 'Season recap', 'Street interview', 'Interview cuts', 'Comment reply', 'Colour match', 'DJ stories']
};
const fits = (post, brand) => !formats[brand] || formats[brand].includes(post.format);

// Snapshot thresholds for the demo. Missing view counts cannot qualify for TikTok.
export const breakout = x => x.platform === 'TikTok'
  ? x.views >= 500000 && x.likes >= 50000
  : x.platform === 'Instagram' && x.likes >= 200000;

const priority = (a,b) => Number(breakout(b)) - Number(breakout(a)) ||
  Number(!!b.featured) - Number(!!a.featured);

// Randomize within the reviewed set. Give each creator a turn before repeats.
export function shortlist(items, markets = [], site = null, brand) {
  const handles = new Set(), first = [], rest = [];
  const pool = sample(items, markets, site).filter(post => fits(post, brand)).sort(priority);
  for (const post of pool) {
    (handles.has(post.handle) ? rest : first).push(post);
    handles.add(post.handle);
  }
  return [...first, ...rest];
}


// Only the background directory is shuffled. Stops, kept clips and proposals share one order.
export function references(directory, countries, picks, slots, count, profile) {
  const handles = new Set(picks.map(x => x.handle));
  const candidates = sample(directory).filter(x => !handles.has(x.handle))
    .sort((a,b) => Number(countries.includes(b.country)) - Number(countries.includes(a.country)));
  const face = x => ({...x, avatar:profile(x.id).avatar});
  const rows = Array.from({length:count}, (_,i) => {
    const who = picks[slots.indexOf(i)] ?? candidates.shift();
    return who ? face(who) : {handle:'', line:'', fans:'', tone:0};
  });
  const wall = picks.map((who,i) => {
    const x = profile(who.id).post;
    return {picture:file(x), video:file(x,'.mp4'), rate:x.comments, why:'@'+x.handle+' · '+x.market,
      beats:who.beats ?? profile(who.id).beats, tag:x.format, platform:x.platform, views:i < 3 ? x.platform : null};
  });
  return {rows, total:directory.length, wall, film:null};
}

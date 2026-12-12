const root = '/media/wall/';
let pending;
export function library() {
  pending ??= fetch(root + 'social.json').then(r => r.ok ? r.json() : []).catch(() => []);
  return pending;
}
export const file = (x, ext = '.jpg') => root + x.id + ext;
export const compact = n => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);
export function sample(items, countries = [], site = null) {
  const pool = items.filter(x => (!countries.length || countries.includes(x.market)) && (!site || site === x.platform));
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

// Never mix real accounts with the fictional replies or the proposed deals.
export function references(items, countries, rows, slots) {
  const sources = sample(items, countries).filter(x => x.avatar && x.followers && /^[\w.]+$/.test(x.handle) && /^[\w-]+$/.test(x.id));
  const scan = rows.map((row, i) => {
    if (slots.includes(i) || !sources.length) return row;
    const x = sources.pop();
    return { ...row, handle: x.handle, line: x.platform + ' · ' + x.market, fans: compact(x.followers), avatar: file(x, '-avatar.jpg'), ring: false };
  });
  const posts = sample(items, [], 'TikTok').filter(x => x.views > 0 && x.comments != null && /^[\w-]+$/.test(x.id))
    .sort((a,b) => Number(countries.includes(b.market)) - Number(countries.includes(a.market))).slice(0,12);
  if (posts.length !== 12) return {rows:scan};
  const ranked = posts.map(x => ({picture:file(x), video:file(x,'.mp4'), rate:x.comments * 1000 / x.views,
    why:'@' + x.handle + ' · ' + x.comments + ' comments', tag:x.topic, count:compact(x.views)})).sort((a,b) => b.rate-a.rate);
  const wall = sample(ranked.slice(3));
  for (const i of [1,5,9]) {
    const item = ranked.shift();
    wall.splice(i,0,{...item,views:item.count});
  }
  return {rows:scan,wall,film:null};
}

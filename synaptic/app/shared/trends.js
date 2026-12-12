// Which trends suit a campaign, and the words of the video we make for one.
// A trend says where it is strong, how people feel about it in percent, how well it fits each
// kind of brand (2 good, 1 possible, 0 poor), and what the AI video says.
import { allTrends, trendOf } from './catalog.js';

export const fitOf = (c, t) => (t.state === 'fading' ? 0 : t.fits[c.brand]);

// f: { country, site, state, person }. Empty means any. Good fits come first, then time left.
export function trendsFor(f = {}, c) {
  const countries = f.country ? [f.country] : c?.countries ?? [];
  return allTrends().filter((t) => (!countries.length || countries.some((x) => t.where.includes(x))) && (!f.site || t.site === f.site) && (!f.state || t.state === f.state) && (!f.person || (f.person === 'yes') === t.person))
    .sort((a, b) => (c ? fitOf(c, b) - fitOf(c, a) : 0) || b.left - a.left);
}

const TIMES = [[0, 4], [4, 10], [10, 15]];
// The AI video for one trend, with any changes the person made.
export function videoFor(c, id, saved = {}) {
  const t = trendOf(id), fill = (s) => s.replaceAll('{t}', c.title).replaceAll('{b}', c.by || c.title);
  return { id, trend: t, label: `Made with AI | ${c.title}`, language: 'en', footage: saved.footage ?? t.still, start: saved.start ?? null, shots: t.words[c.brand].map((w, i) => ({ from: TIMES[i][0], to: TIMES[i][1], words: saved.words?.[i] ?? fill(w) })) };
}

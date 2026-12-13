// Stands in for the creator database, and for what creators answer.
import { makesIt } from '../../shared/creators.js';
import { mock } from './mock.js';

const plain = (s) => s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase();

export default function creators() {
  const all = mock('creators'), { total, places, endings, topics } = mock('creator-search');
  return {
    // Everyone in these countries, or only the people with these ids.
    list: async ({ countries = [], ids = [] }) => all.filter((x) => (ids.length ? ids.includes(x.id) : countries.includes(x.country))),

    // The accounts that flick past in the search, always the same for the same countries. `except` are handles already in use.
    async scan({ countries, count, except }) {
      let s = 7; const r = () => (s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32, p = (a) => a[Math.floor(r() * a.length)], taken = new Set(except);
      const rows = Array.from({ length: count }, () => {
        const { names, cities } = places[p(countries)]; let handle = plain(p(names)) + p(endings);
        for (let n = 2; taken.has(handle); n++) handle = plain(p(names)) + p(endings) + (n > 6 ? n : ''); // a small country runs out of names
        taken.add(handle); return { handle, line: `${p(topics)} · ${p(cities)}`, fans: r() < 0.2 ? `${(1 + r() * 2).toFixed(1)}M` : `${Math.round(8 + r() * 900)}K`, tone: Math.floor(r() * 6), ring: r() < 0.4 };
      });
      return { total, rows };
    },

    // campaign: { id, brand, countries }, proposals: [{ trend, who, text }]. Nothing is really sent.
    send: async () => {},

    // asked: [{ trend, who }]. Creators who often do paid posts say yes, the others only when the video is their kind.
    answers: async ({ asked }) => Object.fromEntries(asked.flatMap(({ trend, who }) => {
      const key = trend + ':' + who;
      // The public sample follows a scripted demo reply. It has no ad history or audience estimates.
      if (who.startsWith('pub-')) return [[key, 'yes']];
      const x = all.find(person => person.id === who);
      if (!x) return [];
      const yes = x.ads === 'good' || (x.ads === 'unknown' && makesIt(x, trend) && x.home >= 65);
      return [[key, yes ? 'yes' : 'no']];
    })),
  };
}

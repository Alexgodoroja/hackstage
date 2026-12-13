// Stands in for the test accounts: what people say under the videos. The comments are invented,
// and always the same for the same test.
import { isNibiru, treatments } from '../../shared/nibiru.js';
import { fitOf } from '../../shared/trends.js';
import { mock } from './mock.js';

const seed = (s) => { let h = 2166136261; for (const x of s) h = Math.imul(h ^ x.codePointAt(0), 16777619) >>> 0; return () => { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489917) >>> 0; h = (h ^ (h >>> 16)) >>> 0; return h / 4294967296; }; };
const turn = (list, n) => list.map((_, i) => list[(i + n) % list.length]);

export default function tests() {
  const trends = mock('trends'), { outOfTwelve, chance, general, about, asking, local, names } = mock('comments'), trendOf = (id) => trends.find((t) => t.id === id);
  // The best match in a round always works. Other good matches usually do, and fading trends never do.
  const works = (test, t) => t.id === test.trends.find((x) => fitOf(test, trendOf(x)) === 2) || seed(`${test.id}/${t.id}`)() < chance[fitOf(test, t)];

  return {
    // test: the same as below, with `clips`, the finished video for each trend. Nothing is really posted.
    start: async () => {},

    // test: { id, round, brand, countries, trends }. No comment is used twice in a round.
    // A live one throws { status: 409, message: 'The results are not in yet.' } while the test is running.
    async results(test) {
      const used = new Set(), taken = new Set(), kind = test.brand, out = {}, { countries, round } = test;
      if (!test.trends.every(trendOf)) throw Object.assign(new Error("We don't know one of these trends."), { status: 400 });
      for (const id of test.trends) {
        const t = trendOf(id), rnd = seed(`${test.id}/${round}/${id}`), good = works(test, t), [g, m, o, b] = (good ? outOfTwelve.worked : outOfTwelve.failed)[Math.floor(rnd() * 3)];
        const plan = [...Array(g).fill('good'), ...Array(m).fill('mixed'), ...Array(o).fill('neutral'), ...Array(b).fill('bad')]; let find = good ? 3 : 1;
        out[id] = plan.map((mood, i) => {
          const market = countries[(i + Math.floor(i / countries.length)) % countries.length], here = local[market], at = Math.floor(rnd() * 40), asks = mood === 'neutral' && find > 0, feels = (l) => l.filter((x) => x.mood === mood); if (asks) find--;
          const bank = asks ? [...(here ? [here.asking[kind]] : []), ...turn(asking[kind], at).map((text) => ({ text }))].map((x) => ({ theme: 'find', ...x })) : [feels(here?.comments ?? []), feels(isNibiru(test) && treatments[id] ? [] : about[id]), feels(general)].flatMap((l, k) => (l.length ? turn(l, k === 1 ? i : at) : []));
          const pick = bank.find((x) => !used.has(x.text)) ?? bank[at % bank.length]; used.add(pick.text);
          const pool = names[market] ?? names.any; let name; for (let k = 0; k < 200; k++) { name = `${pool[Math.floor(rnd() * pool.length)]} ${'ABCDEFGHILMNPRSTVZ'[Math.floor(rnd() * 18)]}.`; if (!taken.has(name)) break; } taken.add(name);
          return { id: `${round}-${id}-${i}`, name, source: isNibiru(test) && treatments[id] ? 'TikTok' : t.site, market, theme: pick.theme, mood, text: pick.text, english: pick.english ?? null, language: pick.english ? here.language : 'en', order: rnd() };
        }).sort((x, y) => x.order - y.order);
      }
      return out;
    },
  };
}

// Stands in for Spotify's search. The songs, artists, covers and lengths are real, but the list is a saved one.
import { mock } from './mock.js';

const plain = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export default function songs() {
  const all = mock('songs').sort((a, b) => b.released.localeCompare(a.released)).map((song) => ({ song, title: plain(song.title), artist: plain(song.artist) }));
  // How well a song fits what was typed, best first: that artist, then names that start with it, then the words in order, then anywhere.
  const rank = (x, text) => (x.artist === text ? 0 : x.title.startsWith(text) || x.artist.startsWith(text) ? 1 : ` ${x.title} ${x.artist}`.includes(` ${text}`) ? 2 : 3);
  const newest = [...new Map(all.toReversed().map((x) => [x.artist.split(' ')[0], x])).values()].sort((a, b) => b.song.released.localeCompare(a.song.released));
  return {
    // Without text, the newest song of each artist.
    async search({ text }) {
      const wanted = plain(text), words = wanted.split(' '), has = (x) => words.every((w) => ` ${x.title} ${x.artist}`.includes(` ${w}`));
      return (wanted ? all.filter(has).sort((a, b) => rank(a, wanted) - rank(b, wanted)) : text ? [] : newest).slice(0, 10).map((x) => x.song);
    },
  };
}

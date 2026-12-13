// The optional local bundle supplies examples. Campaign renders still use
// the editable scene library, never the source creator's video.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { mock } from './mock.js';

// Keep the existing IDs so saved campaigns, filters and creator matches survive.
const edits = {
  street: ['Street freestyle', 'Freestyle on the street', 'Set up a beat outside', 'Who wants the mic?', 'Eight bars for {t}'],
  game: ['Football bars', 'Rap the team sheet', 'Give me three player names', 'One verse. All three.', 'Your turn, {t}'],
  mum: ['Unexpected cover', 'An unlikely cover', 'You know the original', 'Wait for the new voice', 'Their take on {t}'],
  swap: ['Cypher', 'Pass the verse', 'Four bars each', 'Pick up the last rhyme', 'Who closed {t} best?'],
  setup: ['Courtside freestyle', 'Rap what you see', 'Pick an object', 'Work it into the verse', 'Next prompt: {t}'],
  whisper: ['Interview cuts', 'Leave the pause in', 'One awkward question', 'Wait for the reaction', 'So, {t}?'],
  text: ['Front row freestyle', 'Let the front row write it', 'Shout out a word', 'Now it’s in the verse', 'Live from {t}'],
  hours: ['Season recap', 'Match the entrance', 'Same move', 'Three different nights', 'A season of {t}'],
  receipt: ['Comment challenge', 'Rap a fan request', 'You left a challenge', 'We put it on a beat', 'Your next prompt for {t}?'],
  trip: ['Crowd comedy', 'Put a fan on the spot', 'Pass the mic to the crowd', 'Let the answer land', 'Only at {t}'],
  reveal: ['Surprise feature', 'Reveal the guest verse', 'It starts as a solo', 'Then someone steps in', 'Meet the guest on {t}'],
  lyric: ['Vocal battle', 'Two voices, one hook', 'One hook', 'Two different voices', 'Pick your version of {t}']
};

function withExample(trend, posts, folder) {
  const edit = edits[trend.id];
  if (!edit) return trend;
  const [format, name, ...beats] = edit;
  const post = posts.find(x => x.format === format && x.idea && /^(tt|ig)-[\w-]+$/.test(x.id)
    && (x.platform === 'TikTok' ? x.views >= 500000 && x.likes >= 50000 : x.platform === 'Instagram' && x.likes >= 200000)
    && ['jpg','mp4'].every(ext => existsSync(join(folder, x.id + '.' + ext))));
  if (!post) return trend;
  const base = '/media/wall/' + post.id;
  const counts = [post.views && post.views.toLocaleString('en') + ' views', post.likes.toLocaleString('en') + ' likes'].filter(Boolean).join(' · ');
  return {
    ...trend, name, site: post.platform, person: true,
    what: post.idea + ' @' + post.handle + ' · ' + counts + '.',
    preview: { still: base + '.jpg?cover=3', video: base + '.mp4' },
    words: Object.fromEntries(Object.keys(trend.words).map(brand => [brand, beats]))
  };
}

export default function trends({ media } = {}) {
  const folder = join(media ?? 'media', 'wall'), manifest = join(folder, 'social.json');
  const posts = existsSync(manifest) ? JSON.parse(readFileSync(manifest, 'utf8')) : [];
  const all = mock('trends').map(t => withExample(t, posts, folder));
  return { list: async ({ ids } = {}) => (ids?.length ? all.filter((t) => ids.includes(t.id)) : all) };
}

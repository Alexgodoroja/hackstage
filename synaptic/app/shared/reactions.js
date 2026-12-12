// Step three: what comments are about, and whether a video worked.

// What a comment is about. `sign` says if it helps or hurts.
export const THEMES = {
  copy: { title: 'They want to make their own', sign: 1 }, funny: { title: 'It makes them laugh', sign: 1 }, again: { title: 'They watch it more than once', sign: 1 }, love: { title: 'They simply love it', sign: 1 }, same: { title: 'They see themselves in it', sign: 1 },
  find: { title: 'They ask where to find it', sign: 1 }, unsure: { title: "They don't get it", sign: -1 }, ad: { title: 'It feels like an ad', sign: -1 }, old: { title: 'They have seen it too often', sign: -1 }, dull: { title: "It isn't for them", sign: -1 }, fake: { title: 'They notice the AI', sign: -1 }, other: { title: 'Other questions', sign: 0 },
};
// The three checks a video has to pass. Comments someone marked as read wrong don't count.
export function judge(comments, flagged = []) {
  const list = comments.filter((c) => !flagged.includes(c.id)), n = (f) => list.filter(f).length, good = n((c) => c.mood === 'good'), asks = n((c) => c.theme === 'find'), off = n((c) => ['ad', 'old', 'fake'].includes(c.theme) && c.mood === 'bad');
  const checks = [
    { name: 'Most people like it', state: good * 2 > list.length ? 'yes' : 'no', text: `${good} of ${list.length} comments are happy.` },
    { name: 'They want to know more', state: asks >= 2 ? 'yes' : 'no', text: asks ? `${asks} ${asks === 1 ? 'person asks' : 'people ask'} where to find it.` : 'Nobody asks where to find it.' },
    { name: 'It puts few people off', state: off * 6 <= list.length ? 'yes' : 'no', text: off ? `${off} ${off === 1 ? 'person is' : 'people are'} tired of ads, AI or this trend.` : 'Nobody complains about ads, AI or the trend.' },
  ];
  return { list, good, checks, passed: checks.every((x) => x.state === 'yes') };
}

// Most common themes first. `sign` keeps only what helps (1) or hurts (-1).
export const themesOf = (list, sign) => Object.entries(THEMES).filter(([id, t]) => id !== 'other' && t.sign === sign).map(([id, t]) => ({ id, ...t, comments: list.filter((c) => c.theme === id) })).filter((t) => t.comments.length).sort((a, b) => b.comments.length - a.comments.length);

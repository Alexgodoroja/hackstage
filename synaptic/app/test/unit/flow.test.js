// The rules of the product: which trends fit, when a video works, who gets picked, and what comes next.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newRound, renewed, stage, tested, tried, winners } from '../../shared/campaign.js';
import { commentsOf, trendOf } from '../../shared/catalog.js';
import { CLOSEST, factsOf, makesIt, PICKED, proposalText, shortlist } from '../../shared/creators.js';
import { BRANDS, COUNTRY, MOOD } from '../../shared/labels.js';
import { judge, THEMES, themesOf } from '../../shared/reactions.js';
import { fitOf, trendsFor, videoFor } from '../../shared/trends.js';
import { done, everyone, examples, load, own, services, trends } from '../world.js';

const KINDS = Object.keys(BRANDS);

test('trends are filtered by country, and the best matches come first', () => {
  assert.ok(trendsFor({ country: 'HU' }).every((t) => t.where.includes('HU')));
  const c = own(), list = trendsFor({}, c).map((t) => fitOf(c, t)); assert.deepEqual(list, [...list].sort((a, b) => b - a));
  assert.ok(trendsFor({ site: 'YouTube', state: 'growing' }).every((t) => t.site === 'YouTube' && t.state === 'growing'));
});
test('every country has enough trends and videos say the right name', () => {
  for (const c of Object.keys(COUNTRY)) assert.ok(trendsFor({ country: c }).length >= 2, c);
  for (const brand of KINDS) for (const t of trends) { const v = videoFor(own({ brand, title: 'Alba' }), t.id); assert.ok(v.shots.some((s) => s.words.includes('Alba')), `${brand} ${t.id}`); assert.ok(!v.shots.some((s) => /[{}—]/.test(s.words))); assert.ok(v.shots.every((s) => s.words.length <= 70)); }
});
test('comments are stable, named, placed and never repeated in a round', async () => {
  for (const brand of KINDS) for (const ids of [['street', 'mum', 'game', 'hours'], ['reveal', 'lyric', 'text', 'receipt']]) for (const countries of [['RO'], ['UK', 'ES', 'IT'], ['DE', 'FR'], ['HU', 'BG', 'PL']]) {
    const c = await load(own({ brand, countries, rounds: [done(ids)] })), all = tested(c).flatMap((v) => v.all), first = commentsOf(c, 0);
    assert.equal(all.length, 48); assert.equal(new Set(all.map((x) => x.text)).size, 48, `${brand} ${countries}`); assert.equal(new Set(all.map((x) => x.name)).size, 48);
    for (const x of all) { assert.ok(countries.includes(x.market) && THEMES[x.theme] && MOOD[x.mood] && !x.text.includes('—')); assert.equal(x.language === 'en', x.english === null); }
    await load(c); assert.deepEqual(commentsOf(c, 0), first);
  }
});
test('a good match works and a fading trend does not', async () => {
  for (const brand of KINDS) for (let i = 0; i < 40; i++) {
    const c = own({ id: `own-${i}`, brand }), best = trendsFor({}, c)[0]; assert.equal(fitOf(c, best), 2);
    assert.ok(tested(await load({ ...c, rounds: [done([best.id, 'reveal'])] })).find((v) => v.id === best.id).passed); assert.equal(winners(await load({ ...c, rounds: [done(['reveal', 'lyric'])] })).length, 0);
  }
});
test('setting a comment aside takes it out of the counts', async () => {
  const v = tested(await load(own({ rounds: [done(['mum'])] })))[0], gone = v.all.filter((x) => x.mood === 'good').map((x) => x.id), after = judge(v.all, gone);
  assert.equal(after.good, 0); assert.equal(after.list.length, v.all.length - gone.length); assert.equal(after.passed, false);
});
test('themes never count the same comment twice', async () => { const v = tested(await load(own({ rounds: [done(['mum'])] })))[0], n = [...themesOf(v.list, 1), ...themesOf(v.list, -1)].reduce((a, t) => a + t.comments.length, 0); assert.ok(n > 0 && n <= v.list.length); });
test('a campaign moves through the steps in order', async () => {
  const rounds = [done(['mum', 'game'])], at = async (o) => { const s = stage(await load(own(o))); return [s.at, !!s.next]; }, yes = { state: 'yes' }, sent = { state: 'sent' }, on = { rounds, seen: true, agreed: true };
  for (const [o, want] of [[{}, [1, true]], [{ rounds: [newRound(['mum'])] }, [1, true]], [{ rounds: [{ ...newRound(['mum']), posted: true }] }, [2, false]], [{ rounds }, [2, true]], [{ rounds, seen: true }, [3, true]], [on, [4, true]], [{ ...on, proposals: { 'mum:ioana': sent } }, [4, false]], [{ ...on, proposals: { 'mum:ioana': yes } }, [4, true]], [{ ...on, live: true, proposals: { 'mum:ioana': yes } }, [5, false]]]) assert.deepEqual(await at(o), want);
  assert.equal(stage(await load(own({ rounds: [done(['reveal'])], seen: true }))).failed, true);
});
test('a campaign says so when its results could not be loaded', () => { const s = stage(own({ id: 'never-loaded', rounds: [done(['mum'])] })); assert.equal(s.next, undefined); assert.match(s.wait, /didn't load/); });
test('only tested trends count as tried', () => assert.deepEqual(tried(own({ rounds: [done(['mum']), newRound(['game'])] })), ['mum']));
test('the search always finds eight, the closest three first', async () => {
  const ids = Object.keys(COUNTRY); let close = 0, fit = 0, n = 0;
  for (const brand of KINDS) for (let i = 0; i < ids.length; i++) for (const countries of [[ids[i]], [ids[i], ids[(i + 4) % 17]], [ids[i], ids[(i + 4) % 17], ids[(i + 9) % 17]]]) {
    const c = own({ id: `own-${i}`, brand, countries }), best = trendsFor({}, c).filter((t) => t.state !== 'fading').slice(0, 3).map((t) => t.id), full = await load({ ...c, rounds: [done(best)] }), eight = shortlist(full, winners(full)).slice(0, PICKED), three = eight.slice(0, CLOSEST);
    assert.equal(eight.length, PICKED); assert.equal(new Set(eight.map((x) => x.who.id)).size, PICKED); assert.ok(eight.every((x) => countries.includes(x.who.country)));
    assert.equal(new Set(three.map((x) => x.who.country)).size, countries.length); assert.ok(makesIt(eight[0].who, eight[0].v.id));
    const got = await services.creators.answers({ asked: three.map((x) => ({ trend: x.v.id, who: x.who.id })) }); n += 1; fit += three.every((x) => makesIt(x.who, x.v.id)); close += Object.values(got).includes('yes');
  }
  assert.ok(fit / n > 0.9, `${fit} of ${n}`); assert.equal(close, n);
});
test('every creator films known trends and has three facts', () => { for (const w of everyone) { assert.ok(w.makes.every(trendOf)); assert.equal(factsOf(w, w.makes[0]).length, 3); } });
test('a proposal only says what the test showed', async () => { const c = await load(own({ rounds: [done(['mum'])] })), v = winners(c)[0], text = proposalText(c, v, everyone[0], 'Romania and Spain'); assert.ok(text.includes(`${v.good} of ${v.list.length}`) && text.includes("it's an ad") && !text.includes('—') && text.length < 1100); });
test('the examples are in the agreed order and make sense', () => {
  assert.deepEqual(examples.map((c) => c.title), ['Beach, Please! 2027', 'NIBIRU 2027', 'Morenito', 'Teambuilding 2']); assert.deepEqual(examples.map((c) => stage(c).at), [2, 1, 4, 5]); assert.deepEqual(examples.map((c) => BRANDS[c.brand]), ['Event', 'Brand', 'Song', 'Brand']);
  const beach = tested(examples[0]); assert.ok(beach.some((v) => v.passed) && beach.some((v) => !v.passed));
  for (const c of examples) for (const key of Object.keys(c.proposals)) { const [v, w] = key.split(':'), who = everyone.find((x) => x.id === w); assert.ok(winners(c).some((x) => x.id === v), `${c.id} ${v}`); assert.ok(who.makes.includes(v) && c.countries.includes(who.country), key); }
});
test('old examples are replaced, deleted ones stay deleted, and own campaigns are never touched', () => {
  const mine = own({ id: 'own-9' }), was = { ...examples[2], id: 'gone' };
  assert.equal(renewed([mine, ...examples], examples), null); assert.equal(renewed([mine, examples[0]], examples), null); assert.equal(renewed([mine], examples), null);
  assert.deepEqual(renewed([was, mine], examples), [mine, ...examples]); assert.deepEqual(renewed([mine, { ...examples[0], art: '/old.jpg' }, examples[2]], examples), [mine, examples[0], examples[2]]); assert.deepEqual(renewed([{ ...examples[1], brand: 'event' }], examples), [examples[1]]);
});

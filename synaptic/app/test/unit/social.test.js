import { test } from 'node:test';
import assert from 'node:assert/strict';
import { breakout } from '../../src/social.js';

test('TikTok requires both metrics, including after rounding for display', () => {
  const post = { platform: 'TikTok', views: 500000, likes: 50000 };
  assert.ok(breakout(post));
  for (const patch of [{ views: null }, { likes: null }, { views: 499999 }, { likes: 49999 }]) {
    assert.ok(!breakout({ ...post, ...patch }));
  }
});

test('Reels qualify on likes alone and missing counts never qualify', () => {
  assert.ok(breakout({ platform: 'Instagram', likes: 200000 }));
  assert.ok(!breakout({ platform: 'Instagram', likes: 199999 }));
  assert.ok(!breakout({ platform: 'Instagram', views: 1000000 }));
});

import { keep, directory, profile } from '../../shared/catalog.js';
import { shortlist } from '../../shared/creators.js';
import { references } from '../../src/social.js';
import { ROWS, SLOTS } from '../../src/search.js';

test('only reviewed market and winning format matches reach the scan stops and kept clips', () => {
  const sources = [
    ['ariathome','tt-7699659702971403550','UK'],
    ['glasatnasofia','tt-7700678826069593366','BG'],
    ['unreviewed','tt-1','UK'],
  ].map(([handle,id,market]) => ({handle,id,market,platform:'TikTok',followers:10000,comments:100}));
  const extras = Array.from({length:70}, (_,i) => ({...sources[2],handle:'sample'+i}));
  keep.directory([...sources,...extras],sources);
  const pick = (title, country, id) => shortlist({title,countries:[country]},[{id}]).map(x => x.who);
  const picks = pick('Beach, Please!','UK','street');
  assert.deepEqual(picks.map(x => x.handle),['ariathome']);
  assert.deepEqual(pick('Beach, Please!','UK','lyric'),[]);
  assert.deepEqual(pick('NIBIRU','UK','street'),[]);
  assert.deepEqual(pick('NIBIRU','BG','trip'),[]);
  assert.deepEqual(pick('NIBIRU','RO','trip'),[]);
  const {rows,wall} = references(directory(),['UK'],picks,SLOTS,ROWS,profile);
  assert.equal(new Set(rows.map(x => x.handle)).size,ROWS);
  assert.equal(rows[SLOTS[0]].handle,'ariathome');
  assert.deepEqual(wall.map(x => x.video),['/media/wall/tt-7699659702971403550.mp4']);
});

test('NIBIRU uses reviewed treatments and respects the selected content market', async () => {
  const { examples, phone } = await import('../world.js');
  const { choose, videoOf } = await import('../../shared/pages.js');
  const c = examples.find(x => x.id === 'nibiru');
  const options = country => choose(phone([c]), c.id, {country});
  assert.deepEqual(options().suggested, ['lyric','trip','receipt']);
  assert.deepEqual(options('RO').suggested, options().suggested);
  assert.deepEqual(options('BG').suggested, options().suggested);
  assert.deepEqual(options('MD').suggested, options().suggested);
  for (const t of options().trends) {
    const video = videoOf(c,t.id);
    assert.equal(video.name,t.name);
    assert.match(video.shots.at(-1).words,/NIBIRU/);
  }
});

test('NIBIRU references are external and only qualified creators are shortlisted', async () => {
  const { referencesFor } = await import('../../shared/catalog.js');
  const { treatments } = await import('../../shared/nibiru.js');
  const c = {id:'nibiru',title:'NIBIRU',countries:['RO','BG','MD'],rounds:[{trends:Object.keys(treatments)}]};
  const posts = Object.values(treatments).map(x => ({
    handle:x.handle, platform:'TikTok', market:x.market, id:x.ref, views:750000, comments:100, followers:13000
  }));
  keep.directory(posts,posts);
  assert.deepEqual(referencesFor(c),posts.map(x => x.id));
  assert.ok(posts.every(x => x.handle !== 'nibiru' && x.id.startsWith('tt-')));
  assert.deepEqual(shortlist(c,c.rounds[0].trends.map(id => ({id}))).map(x => x.who.handle),['musiclifestyle_______']);
  keep.directory(posts,posts.map(x => ({...x,handle:'nibiru'})));
  assert.deepEqual(referencesFor(c),[]);
});

test('saved NIBIRU winners keep their own brief when a different creator supplies the format', () => {
  const posts = [
    ['musiclifestyle_______','tt-7672202728642383106','RO'],
    ['vodkasutehaa','tt-7697935169587662112','BG'],
    ['19.mrnn','tt-7705160629946191127','RO'],
  ].map(([handle,id,market]) => ({handle,id,market,platform:'TikTok',followers:12000,comments:100}));
  keep.directory(posts, posts);
  const c = {id:'nibiru',title:'NIBIRU',countries:['RO','BG','MD']};
  for (const [id,i,hook] of [['trip',0,/street/],['lyric',0,/lights/],['receipt',1,/mic/],['reveal',2,/hour/]]) {
    const picks = shortlist(c,[{id}]);
    assert.deepEqual(picks.map(x => x.who.handle),[posts[i].handle]);
    assert.match(picks[0].who.beats[0],hook);
  }
  assert.deepEqual(shortlist({...c,countries:['MD']},[{id:'trip'}]),[]);
});

test('NIBIRU covers distinct winning formats first and keeps candidate pitches specific', () => {
  const sources = [
    ['musiclifestyle_______','tt-7672202728642383106','RO'],
    ['denissedinca2','tt-7660671189689322774','RO'],
    ['wesseluphoff','tt-7672749157047668001','BG'],
    ['krisence','tt-7710508856798956822','BG'],
    ['ksiorofficial','tt-7702929225128398102','BG'],
    ['nemzzzarchive15','tt-7676575488848055574','RO'],
  ].map(([handle,id,market]) => ({handle,id,market,platform:'TikTok',followers:12000,comments:100}));
  keep.directory(sources,sources);
  const c = {id:'nibiru',countries:['RO','BG']};
  const picks = shortlist(c,[{id:'lyric'},{id:'trip'},{id:'receipt'}]);
  assert.equal(new Set(picks.slice(0,3).map(p=>p.v.id)).size,3);
  assert.equal(new Set(picks.map(p=>p.who.id)).size,picks.length);
  assert.match(picks.find(p=>p.who.handle==='wesseluphoff').who.beats[0],/aux/);
  assert.ok(shortlist({...c,countries:['BG']},[{id:'receipt'}]).every(p=>p.who.country==='BG'));
});

test('Global posts have a display label without leaking country-specific measured trends', async () => {
  const { country } = await import('../../shared/words.js');
  const { trends } = await import('../../shared/pages.js');
  assert.equal(country('Global'), 'Global');
  assert.deepEqual(trends({ campaigns: [] },{ country:'Global' }).trends,[]);
});

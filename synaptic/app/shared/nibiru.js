// A reference is a creator's post. The render uses a separate venue scene.
export const isNibiru = c => c?.id === 'nibiru' || /\bnibiru\b/i.test(c?.title ?? '');
export const treatments = {
  lyric: {
    name:'Rank the summer nights', source:'nibiru-arena', still:'live-show',
    ref:'tt-7672202728642383106', handle:'musiclifestyle_______', market:'RO',
    idea:'A fan ranks sets they actually saw across festival editions. Rank three NIBIRU moments each Monday. Let comments nominate the next challenger, then return the following weekend.',
    beats:['#3 The lights go down', '#2 The whole crowd sings', '#1 The drop. Next weekend, beat this. · NIBIRU'],
  },
  trip: {
    referenceOnly:true, name:'Where summer starts', source:'nibiru-dusk', still:'rooftop-dawn',
    ref:'tt-7659195150312279303', handle:'dianavus_', market:'BG',
    idea:'The Sunny Beach clip lets you recognise the street before the caption names it. Film the walk onto the Promenade at sunset. Cut to the Arena as the sound changes.',
    beats:['How summer sounds when I see this street', 'You know where we are.', 'NIBIRU · Costinești, all summer'],
  },
  receipt: {
    name:'The chorus takes over', source:'nibiru-garden', still:'studio-take',
    ref:'tt-7680134494376217878', handle:'concertbecca', market:'UK',
    idea:'Borrow the front-row perspective from Leeds. Hold on the singer as the crowd joins in. Compare the loudest chorus at the Beer Garden each weekend.',
    beats:['One mic at the Beer Garden', 'A whole crowd on backing vocals', 'Can next Friday sing louder? · NIBIRU'],
  },
  reveal: {
    name:'That one festival friend', source:'nibiru-play', still:'night-drive',
    ref:'tt-7625391291777453334', handle:'sam.tayy', market:'UK',
    idea:'Turn a recognisable festival character into a group-chat joke. The friend who can only stay for an hour is already planning the next weekend.',
    beats:['“I can only stay an hour”', 'Same friend, five rides later…', '“Same time next weekend?” · NIBIRU'],
  },
};
export const editFor = id => treatments[id === 'mum' ? 'receipt' : id];
export const validReference = (x,post) => !!x && post?.id === x.ref && post.handle === x.handle &&
  post.platform === 'TikTok' && post.market === x.market && Number.isFinite(post.views);
export function treatment(t, scene, countries, post) {
  const x = editFor(t.id);
  if (!x) return t;
  const found = validReference(x,post), base = '/media/wall/'+x.ref;
  return {...t, name:x.name, still:scene?.id ?? x.still, site:'TikTok', person:true, where:countries,
    evidence:found ? post.views.toLocaleString('en')+' views' : 'Campaign idea',
    what:(found ? '@'+x.handle+' · '+x.market+' · ' : '')+x.idea,
    preview:found ? {still:base+'.jpg',video:base+'.mp4'} : null,
    words:{...t.words, other:x.beats, event:x.beats}};
}

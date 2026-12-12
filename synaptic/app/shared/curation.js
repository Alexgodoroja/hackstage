// Reviewed source posts in editorial order. A profile alone is never evidence of fit.
// Each entry links a specific clip to the formats we could commission from its creator.
import { isNibiru, treatments, editFor } from './nibiru.js';
// Reviewed posts, separate from the references used to explain each format.
// Each pitch is specific to its source. Order within a format is editorial.
const festivalCreators = [
  ['musiclifestyle_______','tt-7672202728642383106','RO','lyric trip hours swap'],
  ['denissedinca2','tt-7660671189689322774','RO','trip reveal'],
  ['vodkasutehaa','tt-7697935169587662112','BG','receipt mum text'],
  ['19.mrnn','tt-7705160629946191127','RO','reveal whisper'],
  ['krisence','tt-7710508856798956822','BG','receipt lyric mum'],
  ['ksiorofficial','tt-7702929225128398102','BG','reveal lyric'],
  ['nemzzzarchive15','tt-7676575488848055574','RO','lyric receipt'],
  ['wesseluphoff','tt-7672749157047668001','BG','trip reveal'],
  ['visual_esthetica','tt-7615011410799545622','BG','lyric receipt'],
  ['maya_beycheva','tt-7647586545913974038','BG','trip'],
  ['digitalpiratesbg','tt-7717018520088857878','BG','reveal'],
  ['allaboutrage','tt-7715572881844948246','RO','lyric trip'],
  ['spd.arc','tt-7631554344772455702','BG','receipt mum'],
  ['crisangelova_','tt-7680314994591845665','BG','reveal'],
];
const pitches = {
  denissedinca2: {
    trip:['Start in rain ponchos', 'Turn the phone to the stage', 'Was it worth the rain?'],
    reveal:['“We should leave before it rains”', 'Cut to your friend in a poncho', 'First in line again next weekend'],
  },
  krisence: {
    receipt:['Hold on the singer', 'Drop the backing track for one line', 'Let the Beer Garden finish it'],
    lyric:['Three voices from the weekend', 'Replay one raw note from each', 'Fans vote for the encore'],
  },
  ksiorofficial: {
    reveal:['The friend who knows every Balkan hit', 'Switch languages mid-verse', 'Who is singing along by the end?'],
    lyric:['Give each friend a country', 'One pick each for the group playlist', 'Vote for the closing track'],
  },
  nemzzzarchive15: {
    lyric:['Rank three stage entrances', 'Match the first step to the beat', 'Who gets the next slot?'],
    receipt:['Cut from the entrance to the mic', 'Hold the first line', 'Let fans shout the second'],
  },
  wesseluphoff: {
    trip:['Pass me the aux', 'One chalga hook later…', 'Match the car singalong to the coast'],
    reveal:['“I only know one song”', 'Give that friend the aux', 'Three choruses later…'],
  },
  visual_esthetica: {
    lyric:['Three moments, same framing', 'Cut from wide to close on each drop', 'Which one wins this weekend?'],
    receipt:['Start on a close-up of the singer', 'Pull back on the chorus', 'Hold the crowd response'],
  },
  maya_beycheva: { trip:['Start a summer hook at home', 'Repeat the gesture at sunset', 'Finish it on the Promenade'] },
  digitalpiratesbg: { reveal:['Three friends compare holiday plans', 'Everyone has an excuse', 'Cut to all three at the same table'] },
  allaboutrage: {
    lyric:['Rank three drops from the pit', 'Freeze each crowd at the peak', 'Can next weekend beat it?'],
    trip:['Start on a quiet walk in', 'Hard cut to a full crowd', 'Replay the same route next weekend'],
  },
  'spd.arc': { receipt:['Type the chorus on the beat', 'Leave the final word blank', 'Reveal it with the crowd audio'] },
  crisangelova_: { reveal:['Play both sides of the group chat', '“I have to leave early”', '“Who booked us for next week?”'] },
};
const edits = [
  ...festivalCreators.map(([handle,id,,formats]) => [handle,id,formats,...treatments[formats.split(' ')[0]].beats]),
  ...Object.entries(treatments).map(([id,x]) => [x.handle,x.ref,id,...x.beats]),
  ['ariathome','tt-7699659702971403550','street setup swap','Ask for a grime beat','Give a Brixton fan eight bars','Cut to the stage'],
  ['crashadamsbackup','tt-7712728760914660621','reveal street swap','Ask a passer-by to rap','Reveal the guest artist','Trade the last two lines'],
  ['mc_hammersmith','tt-7696673150234414358','text trip setup receipt','Ask the front row for a job title','Rhyme it with a fan’s name','Keep the crowd reaction'],
  ['glasatnasofia','tt-7700678826069593366','trip whisper','Stop a fan in Sofia','Ask who owns the night','Reveal their pick on stage'],
  ['glasatnabulgaria','tt-7705896586240593184','lyric reveal swap','Start with a solo hook','Bring in a second voice','Let fans pick the closer'],
  ['huey.co.uk','tt-7712830809001954582','game setup receipt','Ask for three names','Rap them like a team sheet','Let fans call the next three'],
  ['ameliadimz','tt-7705104414796795169','whisper trip','Ask a rapper one awkward question','Hold the silence','End on the first laugh'],
  ['rapping.with.the','tt-7665042274103037186','mum lyric','Play the familiar opening','Reveal an unexpected singer','Keep the room’s reaction'],
  ['juandavila__','ig-DbiH2d7Ofqn','trip whisper','Ask a couple in the front row','Wait for the contradiction','Play back their best line'],
  ['galdervaras','ig-Df2pdtCNJBX','trip','Take a story from the audience','Turn the detail into a joke','Cut back to the storyteller'],
  ['nynovargas','ig-Df7TTiIulvK','lyric swap','Start a verse on stage','Pass the next line to the crowd','Bring both voices together'],
  ['flamenco24h','ig-DgyBkkQAlOL','mum lyric','Open on a familiar melody','Rework it as live flamenco','Return to the original hook'],
  ['officialchip','ig-DgSOCo0IJox','swap reveal','Tease the original verse','Drop in a new guest verse','Ask who should go next'],
  ['mayajama','ig-DffeXLeRhO4','hours','Walk into the first show','Match the entrance across nights','Finish on the last crowd'],
  ['nuria.adraos.makeup','ig-Da4xOMRMPQo','reveal','Start with a bare face','Cut on the beat to fan colours','Show the product behind the look'],
];
const casts = {
  festival: ['ariathome','crashadamsbackup','mc_hammersmith','huey.co.uk','ameliadimz','glasatnasofia','glasatnabulgaria','nynovargas','mayajama','officialchip','rapping.with.the'],
  nightlife: ['glasatnasofia','mayajama','glasatnabulgaria','ameliadimz','nynovargas','crashadamsbackup'],
  comedy: ['juandavila__','galdervaras','ameliadimz','mc_hammersmith'],
  song: ['nynovargas','flamenco24h','glasatnabulgaria','officialchip','crashadamsbackup','rapping.with.the','ariathome'],
  product: ['nuria.adraos.makeup'],
};
function theme(c) {
  const title = c.title.toLowerCase();
  if (/nibiru|nightlife|club night/.test(title)) return 'nightlife';
  if (/teambuilding|comedy|stand.?up/.test(title)) return 'comedy';
  if (/beach,?\s*please|festival|concert|hip.?hop|rap show/.test(title)) return 'festival';
  if (c.brand === 'song') return 'song';
  if (c.brand === 'product' && /beauty|makeup|make.up|cosmetic/.test(title)) return 'product';
  return null;
}
export function profiles(list, posts) {
  const seen = new Set(), out = [];
  for (const {handle, market, platform, followers, code} of list) {
    if (!/^[\w.]{1,45}$/.test(handle) || !['UK','RO','BG','ES'].includes(market) ||
        !['TikTok','Instagram'].includes(platform) || !Number.isSafeInteger(followers) || followers < 1000) continue;
    const id = 'pub-' + (platform === 'TikTok' ? 'tt-' : 'ig-') + handle.replaceAll('.','-');
    if (seen.has(id)) continue;
    seen.add(id);
    const edit = edits.find(x => x[0] === handle);
    const post = edit && posts.find(p => p.id === edit[1] && p.handle === handle && p.market === market &&
      p.platform === platform && Number.isInteger(p.comments) && p.comments >= 0);
    const role = post?.format || platform;
    out.push({id, handle, name:'@'+handle, country:market, city:market, site:platform, fans:followers/1000,
      tone:0, ring:false, avatar:'/media/wall/'+id+'.jpg', role, post, code,
      makes:post ? edit[2].split(' ') : [], beats:post ? edit.slice(3) : []});
  }
  return out.sort((a,b) => Number(!!b.post)-Number(!!a.post));
}
export function matches(c, directory) {
  if (isNibiru(c)) return festivalCreators.flatMap(([handle,id,market,formats]) => directory
    .filter(w => c.countries.includes(market) && w.country === market && w.handle === handle &&
      w.post?.id === id && w.post.platform === 'TikTok')
    .map(w => ({...w, makes:formats.split(' '), reason:w.post.idea})));
  return (casts[theme(c)] || []).flatMap(handle => directory.filter(w =>
    w.handle === handle && w.post && c.countries.includes(w.country)));
}
export function forVideo(c, who, id) {
  if (!isNibiru(c)) return who;
  const beats = pitches[who.handle]?.[id === 'mum' ? 'receipt' : id] ?? editFor(id)?.beats ?? who.beats;
  const reason = who.handle === 'musiclifestyle_______' && id === 'lyric' ? 'Their top ten ranks sets filmed across several festival editions. Repeat the countdown weekly and ask fans which night deserves the top spot.' : who.reason;
  return {...who, beats, reason};
}
export function closing(c) {
  return {festival:'Show the festival date and ticket link', nightlife:'Reveal the night and entry link',
    song:'Name the track and link to listen', comedy:'Reveal the title and release date', product:'Show the shade and product name'}[theme(c)];
}

export const lineOf = (who) => `${who.role} · ${who.city}`;
export const followers = (who) => who.avatar ? Intl.NumberFormat('en', {notation:'compact', maximumFractionDigits:1}).format(who.fans*1000) : (who.fans >= 1000 ? `${(who.fans / 1000).toFixed(1)}M` : `${who.fans}K`);

export const person = (w) => ({ id: w.id, handle: w.handle, name: w.name, line: lineOf(w), fans: followers(w), role: w.role, city: w.city, country: w.country, site: w.site, tone: w.tone, ring: w.ring });

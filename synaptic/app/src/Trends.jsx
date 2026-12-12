import { groupsOf, PostSheet, Social, usePosts } from './Social.jsx';
import { compact, file } from './social.js';
import { useMemo, useState } from 'react';
import { ArrowLineUp, Check, Info, SlidersHorizontal, Smiley, TrendDown, TrendUp } from '@phosphor-icons/react';
import { MOOD, SITES, STATES } from '../shared/labels.js';
import { choose, trends } from '../shared/pages.js';
import { country, list, plural } from '../shared/words.js';
import { chooseTrends } from './actions.js';
import { useStore } from './state.js';
import { go, Missing, Page, Sheet, useParam } from './parts.jsx';
import { WorldMap } from './Map.jsx';

const ICON = { growing: TrendUp, top: ArrowLineUp, fading: TrendDown };
export const TrendState = ({ t }) => { const Icon = ICON[t.state]; return <span className={`state ${t.state}`}><Icon weight="bold" aria-hidden="true" />{STATES[t.state]}</span>; };
const Likes = ({ t }) => t.evidence ? <span className="likes">{t.evidence}</span> : <span className="likes"><Smiley weight="fill" aria-hidden="true" />{t.feel.good}% like it</span>;

// One row of filters: the countries, and a button for the rest.
function Filters({ ids, on, onPick, more, onMore }) {
  const [open, setOpen] = useState(false), used = Object.values(more).filter(Boolean).length, put = (k, v) => onMore({ ...more, [k]: more[k] === v ? null : v });
  const group = (k, name, items) => <fieldset><legend>{name}</legend><div className="chips">{items.map(([v, x]) => <button type="button" key={v} aria-pressed={more[k] === v} onClick={() => put(k, v)}>{x}</button>)}</div></fieldset>;
  return <><div className="filter flush" role="group" aria-label="Filter trends"><button type="button" aria-label={`More filters${used ? `, ${used} on` : ''}`} onClick={() => setOpen(true)}><SlidersHorizontal weight="bold" />{!ids.length && 'Filters'}{used > 0 && <small>{used}</small>}</button>{(ids.length ? [null, ...ids] : []).map((x) => <button type="button" key={x ?? 'all'} aria-pressed={(on ?? null) === x} onClick={() => onPick(x)}>{x ? country(x) : 'All'}</button>)}</div>
    {open && <Sheet title="Filters" onClose={() => setOpen(false)} footer={<button type="button" className="main" onClick={() => setOpen(false)}>Show trends</button>}>{group('site', 'Where it is popular', SITES.map((x) => [x, x]))}{group('state', 'How it is doing', Object.entries(STATES))}{group('person', 'Someone on camera', [['yes', 'Yes'], ['no', 'No']])}</Sheet>}</>;
}
const NONE = { site: null, state: null, person: null };

// The map keeps to the countries that matter here: the campaign's, or your own.
function TrendSheet({ t, ids, example, onClose, footer }) {
  const f = t.media, here = t.where.filter((x) => ids.includes(x)), more = t.where.length - here.length;
  return (
    <Sheet title={t.name} onClose={onClose} footer={footer}>
      <div className="frame"><video src={f.video} poster={f.still} muted loop playsInline autoPlay aria-label={`Example of ${t.name}`} /></div>
      <p className="lead">{t.what}</p>
      {t.evidence ? <p className="note">{t.evidence} · {t.site} concept</p> : <><dl><div><dt>Now</dt><dd>{STATES[t.state]}<small>{t.state === 'fading' ? `Probably over in ${t.left} days` : `About ${t.left} days left`}</small></dd></div><div><dt>Where</dt><dd>{t.site}<small>{t.person ? 'Someone has to be on camera' : 'Nobody has to be on camera'}</small></dd></div></dl>
      <h3>How people feel about it</h3><div className="feel">{Object.keys(MOOD).map((m) => <div key={m}><span>{MOOD[m]}</span><i><em className={`is-${m}`} style={{ width: `${t.feel[m]}%` }} /></i><b>{t.feel[m]}%</b></div>)}</div>
      {here.length > 0 && <><h3>Strong in</h3><WorldMap places={here.map((id) => ({ id, hot: true }))} height={200} label={list(here.map(country))} /></>}
      <p className="note">{more > 0 && `Also strong in ${plural(more, `${here.length ? 'other ' : ''}country`, `${here.length ? 'other ' : ''}countries`)}. `}{t.read ? `Read from ${t.site} on ${new Date(`${t.read}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}. The days left are our estimate.` : example && 'Example data.'}</p></>}
    </Sheet>
  );
}

// The Trends tab: the trends we measured, then posts from the private bundle, in one list.
export function Trends() {
  const [at, setAt] = useParam('in'), [more, setMore] = useState(NONE), [open, setOpen] = useState(null), [round, shuffle] = useState(0), s = useStore(), { places, waiting } = trends(s), posts = usePosts();
  const ids = [...new Set([...places, ...posts.map((x) => x.market)])], on = ids.includes(at) ? at : null, { trends: found } = trends(s, { country: on, ...more }), vague = more.state || more.person; // a post doesn't say these
  const groups = useMemo(() => (vague ? [] : groupsOf(posts, on ? [on] : [], more.site)), [posts, on, more.site, vague, round]), fits = open?.where && waiting?.countries.some((x) => open.where.includes(x));
  return (
    <Page className="home" title="Trends right now" sub={posts.length ? 'Real trends and posts. Pick one to test.' : 'Real trends from TikTok. Pick one to test.'}>
      <Filters ids={ids} on={on} onPick={setAt} more={more} onMore={setMore} />
      {found.length + groups.length ? <ul className="posters">
        {found.map((t) => <li key={t.id}><button type="button" className="poster" onClick={() => setOpen(t)}><img src={t.media.still} alt="" /><span><strong>{t.name}</strong><Likes t={t} /><TrendState t={t} /></span></button></li>)}
        {groups.map(([name, [x, ...rest]]) => <li key={`posts ${name}`}><button type="button" className="poster" onClick={() => setOpen({ name, posts: [x, ...rest] })}><img loading="lazy" src={file(x)} alt="" /><span><strong>{name}</strong><small>{x.platform}, {country(x.market)}</small><small>{rest.length ? plural(rest.length + 1, 'post') : x.views ? `${compact(x.views)} views` : `${compact(x.likes)} likes`}</small></span></button></li>)}
      </ul> : <p className="empty">No trend matches these filters.</p>}
      {groups.length > 0 && <button type="button" className="second wide gap" onClick={() => shuffle(round + 1)}>Show other posts</button>}
      {open?.posts && <PostSheet title={open.name} posts={open.posts} onClose={() => setOpen(null)} />}
      {open?.where && <TrendSheet t={open} ids={open.where} onClose={() => setOpen(null)} footer={<button type="button" className="main step" onClick={() => go(fits ? `/c/${waiting.id}/trends?with=${open.id}` : '/new')}>{fits ? `Test it for ${waiting.title}` : 'Start a campaign'}</button>} />}
    </Page>
  );
}

const MAX = 4;
// Step two, first half: choose which trends to test.
export function Choose({ id }) {
  const [on, setOn] = useState(null), [more, setMore] = useState(NONE), [open, setOpen] = useState(null), first = new URLSearchParams(location.search).get('with'), d = choose(useStore(), id, { country: on, ...more, first }), [picked, setPicked] = useState(d.picked ?? []);
  if (d.missing) return <Missing up={d.missing} />;
  const { round: n, trends: found, suggested, countries } = d;
  const toggle = (t) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : p.length < MAX ? [...p, t] : p));
  const make = () => { chooseTrends(id, picked); go(`/c/${id}/videos`); };
  return (
    <Page up={`/c/${id}`} step={2} title="Which trends should we test?" sub={n > 1 ? `Round ${n}. Choose different ones this time.` : 'Choose up to four. We make a video for each.'}
      dock={picked.length ? <button type="button" className="main step" onClick={make}>Make {plural(picked.length, 'video')}</button> : <button type="button" className="main" disabled={!suggested.length} onClick={() => setPicked(suggested)}>Choose {suggested.length || 3} for me</button>}>
      <Filters ids={countries.length > 1 ? countries : []} on={on} onPick={setOn} more={more} onMore={setMore} />
      {!found.some(t => t.evidence) && <Social market={on} countries={countries} site={more.site} />}
      {found.length ? <ul className="posters">{found.map((t) => { const old = t.tested, is = picked.includes(t.id); return (
        <li key={t.id}><button type="button" className="poster" aria-pressed={is} disabled={old || (!is && picked.length >= MAX)} onClick={() => toggle(t.id)}><img src={t.media.still} alt="" /><span><strong>{t.name}</strong>{old ? <small>Already tested</small> : <><Likes t={t} />{t.match ? <span className="state match"><Check weight="bold" aria-hidden="true" />Good match</span> : <TrendState t={t} />}</>}</span>{is && <i className="tick"><Check weight="bold" /></i>}</button>
          <button type="button" className="round info" onClick={() => setOpen(t)} aria-label={`About ${t.name}`}><Info weight="bold" /></button></li>); })}</ul> : <p className="empty">No trend matches these filters.</p>}
      {picked.some((x) => !found.some((t) => t.id === x)) && <p className="note">{plural(picked.filter((x) => !found.some((t) => t.id === x)).length, 'chosen trend is', 'chosen trends are')} hidden by the filter.</p>}
      {open && <TrendSheet t={open} ids={countries} example={d.example} onClose={() => setOpen(null)} footer={open.tested ? null : <button type="button" className="main" disabled={!picked.includes(open.id) && picked.length >= MAX} onClick={() => { toggle(open.id); setOpen(null); }}>{picked.includes(open.id) ? "Don't test this one" : 'Test this one'}</button>} />}
    </Page>
  );
}

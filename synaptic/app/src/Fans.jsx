import { useState } from 'react';
import { fans } from '../shared/pages.js';
import { inCountry, plural } from '../shared/words.js';
import { useStore } from './state.js';
import { go, Page, useParam } from './parts.jsx';
import { CountryFilter } from './Map.jsx';
import { CommentSheet, Moods, Quote } from './Fan.jsx';

// The Fans tab: every comment on every test, by country, by feeling and by campaign.
export function Fans() {
  const [at, setAt] = useParam('in'), [mood, setMood] = useParam('feels'), [one, setOne] = useParam('campaign'), [open, setOpen] = useState(null), [max, setMax] = useState(8);
  const d = fans(useStore(), { country: at, mood, campaign: one });
  if (!d.campaigns.length) return <Page className="home" title="What people say"><p className="empty">{d.started ? 'Comments appear here after your first test.' : 'Comments appear here once you test a video.'}</p><button type="button" className="second wide" onClick={() => go(d.started ? '/' : '/new')}>{d.started ? 'See your campaigns' : 'New campaign'}</button></Page>;
  const reset = (f) => (v) => { f(v); setMax(8); };
  return (
    <Page className="home" title="What people say" sub={`About the videos we tested${d.country ? ` in ${inCountry(d.country)}` : ''}.`}>
      {d.campaigns.length > 1 && <div className="filter flush" role="group" aria-label="Show only">{[null, ...d.campaigns].map((c) => <button type="button" key={c?.id ?? 'all'} aria-pressed={d.campaign === (c?.id ?? null)} onClick={() => { reset(setOne)(c?.id ?? null); setAt(null); }}>{c?.title ?? 'All campaigns'}</button>)}</div>}
      <CountryFilter places={d.countries} all={d.total} on={d.country} onPick={reset(setAt)} height={230} label="Comments by country" />
      <Moods feel={d.feel} on={d.mood} onPick={reset(setMood)} />
      <div className="stack">{d.comments.slice(0, max).map(({ campaign: c, video, comment: x }) => <Quote key={c.id + x.id} c={x} from={`${c.title}, “${video}”`} onOpen={() => setOpen([c.id, x.id])} />)}</div>
      {!d.comments.length && <p className="empty">Nobody said that here.</p>}
      {d.comments.length > max && <button type="button" className="second wide" onClick={() => setMax(max + 12)}>Show more, {plural(d.comments.length - max, 'comment')} left</button>}
      {open && <CommentSheet id={open[0]} which={open[1]} onClose={() => setOpen(null)} />}
    </Page>
  );
}

import { NoMatches } from './Creators.jsx';
import { references } from './social.js';
import { useEffect, useRef, useState } from 'react';
import { directory, profile, campaignBeats } from './data.js';
import { search } from '../shared/pages.js';
import { foundCreators, scanCreators } from './actions.js';
import { useStore } from './state.js';
import { back, go, Missing, Page } from './parts.jsx';
import { play, ROWS, SLOTS, wake } from './search.js';
import './search.css';

// Between steps four and five: find the creators. Plays the search, then leads to the proposals.
export function Search({ id }) {
  const state = useStore();
  const d = search(state, id), box = useRef(null), stage = useRef(null), show = useRef(null), [problem, setProblem] = useState(null), ready = !!d.picks?.length;
  useEffect(() => {
    if (!ready || problem) return undefined;
    let here = true; const { title, art, picks, film, clips, brief, example } = d;
    // Almost the right size counts as the right size, so text stays sharp.
    const fit = () => { const a = box.current, fits = Math.min(a.clientWidth / 390, a.clientHeight / 760), s = Math.abs(fits - 1) < 0.03 && fits >= 1 ? 1 : fits; stage.current.style.transform = `translate(${(a.clientWidth - 390 * s) / 2}px, 0) scale(${s})`; const h = Math.round(a.clientHeight / s); stage.current.style.setProperty('--h', `${h}px`); return h; };
    wake(); fit();
    const campaign = state.campaigns.find(c => c.id === id);
    const selected = picks.map(x => ({...x, avatar:profile(x.id)?.avatar, beats:campaignBeats(campaign,x.id)}));
    const scan = selected[0].avatar
      ? Promise.resolve(references(directory(), d.countries, selected, SLOTS, ROWS, profile))
      : scanCreators(d.countries, picks, ROWS, SLOTS);
    scan.then(data => {
      if (here) show.current = play(stage.current, { height:fit(), title, art, picks:selected, film, wall:clips,
        ...data, brief, example, to:selected.slice(0,d.closest), button:'Choose who to ask',
        quick:matchMedia('(prefers-reduced-motion: reduce)').matches });
    }).catch(e => here && setProblem(e.message));
    const ro = new ResizeObserver(fit); ro.observe(box.current);
    return () => { here = false; ro.disconnect(); show.current?.stop(); show.current = null; };
  }, [id, ready, problem]);
  if (d.missing) return <Missing up={d.missing} />;
  if (!ready) return <NoMatches id={id} />;
  if (problem) return <Page up={`/c/${id}`} title="The search didn't start" sub={problem} dock={<button type="button" className="main" onClick={() => setProblem(null)}>Try again</button>} />;
  const tap = (e) => { const t = (x) => e.target.closest(`[data-${x}]`); if (t('back')) back(`/c/${id}`); else if (t('skip')) show.current?.skip(); else if (t('done')) { foundCreators(id); go(`/c/${id}/creators`, true); } };
  return (
    <div className="search" ref={box} onClick={tap}>
      <h1 className="unseen">Finding creators for {d.title}</h1><div className="stage" ref={stage} />
    </div>
  );
}

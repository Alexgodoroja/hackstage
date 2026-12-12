import { useState } from 'react';
import { CaretRight, CheckCircle, Play, WarningCircle } from '@phosphor-icons/react';
import { ready, results, verdict } from '../shared/pages.js';
import { country, inCountry, list, plural } from '../shared/words.js';
import { agree, readTest, seeResults } from './actions.js';
import { useAct } from './data.js';
import { useStore } from './state.js';
import { Checks, Chips, go, Missing, Page, useParam } from './parts.jsx';
import { CommentSheet, MoodBar, Moods, Quote } from './Fan.jsx';
import { WorldMap } from './Map.jsx';
import { wake } from './search.js';

export const Verdict = ({ v }) => <span className={`verdict ${v.passed ? 'yes' : 'no'}`}>{v.passed ? <CheckCircle weight="fill" aria-hidden="true" /> : <WarningCircle weight="fill" aria-hidden="true" />}{v.passed ? 'It worked' : "It didn't work"}</span>;
const Row = ({ id, v }) => <li><button type="button" className="line" onClick={() => go(`/c/${id}/result/${v.id}`)}><img className="tall" src={v.still} alt="" /><span><b>{v.name}</b><Verdict v={v} /><MoodBar feel={v.feel} /><small>{v.happy} of {v.total} comments are happy</small></span><CaretRight weight="bold" /></button></li>;

// Step three: wait for the test, then see what worked.
export function Results({ id }) {
  const d = results(useStore(), id), [act, { busy, problem }] = useAct(); if (d.missing) return <Missing up={d.missing} />;
  const n = d.done ? d.latest.length : d.testing.length, up = `/c/${id}`, at = list(d.countries.map(inCountry));
  if (!d.done) return (
    <Page up={up} step={3} title={`Testing ${plural(n, 'video')}`} sub={`They are on our test accounts in ${at}. We read every comment.`} dock={<>{problem ? <p className="problem" role="alert">{problem}</p> : d.example && <p>Results come tomorrow at 10:00. This demo can skip ahead.</p>}<button type="button" className="main step" disabled={busy} onClick={() => act(() => readTest(id))}>{d.example ? 'Skip to the results' : 'Check for results'}</button></>}>
      <ul className="stack">{d.testing.map((v) => <li className="line" key={v.id}><img className="tall" src={v.still} alt="" /><span><b>{v.name}</b><small>{v.site}</small><small>Marked as made with AI</small></span><i className="beacon" aria-hidden="true" /></li>)}</ul>
    </Page>
  );
  const good = d.latest.filter((v) => v.passed).length, any = good > 0 || d.earlier.some((v) => v.passed);
  return (
    <Page up={up} step={3} title={good === n ? (n === 1 ? 'It worked' : `All ${n} videos worked`) : good ? `${good} of ${n} videos worked` : n === 1 ? "It didn't work" : "None of them worked"} sub={good || any ? 'Tap a video to see what people said.' : 'That happens. Trends that fit better can change the result.'}
      dock={any ? (d.agreed ? null : <>{d.open && <button type="button" className="second" onClick={() => go(`/c/${id}/trends`)}>Test more</button>}<button type="button" className="main step" onClick={() => { seeResults(id); go(`/c/${id}/ready`, true); }}>See what works</button></>) : <button type="button" className="main step" onClick={() => go(`/c/${id}/trends`)}>Try other trends</button>}>
      <ul className="stack">{d.latest.map((v) => <Row key={v.id} id={id} v={v} />)}</ul>
      {!any && d.wrong.length > 0 && <section><h2 className="section">What went wrong</h2><Themes items={d.wrong} /></section>}
      {d.earlier.length > 0 && <section><h2 className="section">Earlier tests</h2><ul className="stack">{d.earlier.map((v) => <Row key={v.id} id={id} v={v} />)}</ul></section>}
      <p className="note">A video works when most people like it, at least two ask where to find it, and few are put off.</p>
    </Page>
  );
}
// A theme, how often it came up, and one comment that shows it.
const Themes = ({ items }) => <ul className="themes">{items.map((t) => <li key={t.id}><b>{t.title}</b><small>{plural(t.count, 'comment')}</small><p>“{t.quote}”</p></li>)}</ul>;

// One tested video: the verdict, the checks behind it, and the comments.
export function Result({ id, trend }) {
  const [mood, setMood] = useParam('feels'), [at, setAt] = useParam('in'), [open, setOpen] = useState(null), d = verdict(useStore(), id, trend, { mood, country: at }); if (d.missing) return <Missing up={d.missing} />;
  return (
    <Page up={`/c/${id}/results`} step={3}>
      <header className="head"><button type="button" onClick={() => go(`/c/${id}/video/${trend}`)} aria-label="Watch the video"><img src={d.still} alt="" /><i><Play weight="fill" /></i></button><div><h1>{d.name}</h1><Verdict v={d} /></div></header>
      <Checks items={d.checks} />
      <section><h2 className="section">What people said</h2>{d.countries.length > 1 && <Chips label="Show only" items={d.countries} on={d.country ? [d.country] : []} onChange={(x) => setAt(x.at(-1) ?? null)} />}<div className="gap"><Moods feel={d.feel} on={d.mood} onPick={setMood} /></div></section>
      <div className="stack">{d.comments.map(({ comment: x, aside }) => <Quote key={x.id} c={x} off={aside} onOpen={() => setOpen(x.id)} />)}</div>
      {!d.comments.length && <p className="empty">Nobody {d.country && `in ${inCountry(d.country)} `}said that.</p>}
      {open && <CommentSheet id={id} which={open} onClose={() => setOpen(null)} />}
    </Page>
  );
}

// Step four: what the test taught us, and the videos to take further.
export function Ready({ id }) {
  const d = ready(useStore(), id); if (d.missing) return <Missing up={d.missing} />;
  const good = d.videos, by = d.countries, most = Math.max(...by.map((x) => x.happy));
  return (
    <Page up={`/c/${id}`} step={4} title={`${good.length === 1 ? 'One video is' : `${good.length} videos are`} ready`} sub={by.length > 1 ? `${d.best.length === by.length ? 'People liked them in every country' : `People in ${list(d.best.map(inCountry))} liked ${good.length === 1 ? 'it' : 'them'} most`}.` : null} dock={d.agreed ? null : <button type="button" className="main step" onClick={() => { wake(); agree(id); go(`/c/${id}/search`, true); }}>Find creators</button>}>
      <ul className="posters">{good.map((v) => <li key={v.id}><button type="button" className="poster play" onClick={() => go(`/c/${id}/video/${v.id}`)}><img src={v.still} alt="" /><em>{v.words}</em><span><strong>{v.name}</strong></span><i><Play weight="fill" /></i></button></li>)}</ul>
      <section><h2 className="section">Happy comments</h2><WorldMap places={by.map((x) => ({ id: x.id, value: x.happy, of: x.total, share: x.happy / most, signal: d.best.length === 1 && by.length > 1 && d.best[0] === x.id }))} height={220} label={by.map((x) => `${country(x.id)} ${x.happy} of ${x.total}`).join(', ')} /><p className="note tight">{d.happy} of {d.total} comments on {good.length === 1 ? 'this video' : 'these videos'}.</p></section>
      <section><h2 className="section">What people liked</h2><Themes items={d.likes} /></section>
      {d.avoid.length > 0 && <section><h2 className="section">What to avoid</h2><Themes items={d.avoid} /><p className="note">From all {d.tested} videos we tested.</p></section>}
    </Page>
  );
}

import { Social } from './Social.jsx';
import { useState } from 'react';
import { CaretRight, Check, CheckCircle, Clock, Question, XCircle } from '@phosphor-icons/react';
import { creators, live, proposals } from '../shared/pages.js';
import { country, inCountry, list, plural } from '../shared/words.js';
import { pickCreators, readAnswers, sendProposals, startCampaign, writeProposal } from './actions.js';
import { profile, useAct } from './data.js';
import { useStore } from './state.js';
import { Checks, go, Missing, Page, Sheet, useParam } from './parts.jsx';

const STATE = { sent: [Clock, 'Waiting for an answer'], yes: [CheckCircle, 'Said yes'], no: [XCircle, 'Said no'] };
const Answer = ({ state, n }) => { const [Icon, word] = STATE[state]; return <span className={`verdict ${state}`}><Icon weight="fill" aria-hidden="true" />{n ? `${n} ${word.toLowerCase()}` : word}</span>; };
const at = (who) => `@${who.handle}`;
// One creator, with the same picture and the same two lines as in the search.
const Creator = ({ who, below, tight, onClick }) => {
  const inside = <>{profile(who.id) ? <img className="av" src={profile(who.id).avatar} alt="" /> : <span className={`av tone${who.tone}${who.ring ? ' ring' : ''}`} aria-hidden="true" />}<span><b>{at(who)}</b><small>{who.line}</small>{below}</span><em aria-label={`${who.fans} followers`}>{who.fans}</em></>;
  return onClick ? <button type="button" className="creator" onClick={onClick}>{inside}{!tight && <CaretRight weight="bold" />}</button> : <div className="creator">{inside}</div>;
};
const Intro = ({ who }) => {
  const account = profile(who.id);
  if (!account) return <p className="lead">{who.name} from {who.city}, {country(who.country)}. {who.role} on {who.site}, {who.fans} followers.</p>;
  const {post, code} = account;
  const url = who.site === 'TikTok' ? 'https://www.tiktok.com/@'+who.handle+(post ? '/video/'+post.id.slice(3) : '')
    : 'https://www.instagram.com/'+(post || code ? 'reel/'+(post?.id.slice(3) || code) : who.handle)+'/';
  return <>
    <p className="lead">{who.site} · {who.fans} followers · {country(who.country)}</p>
    {post && <><video controls playsInline preload="none" style={{width:'100%',maxHeight:'40vh',borderRadius:16}} poster={'/media/wall/'+post.id+'.jpg'} src={'/media/wall/'+post.id+'.mp4'} />
      <p>{['views','likes','comments'].filter(k => post[k] != null).map(k => post[k].toLocaleString('en')+' '+k).join(' · ')}</p></>}
    <a style={{color:'inherit'}} href={url} target="_blank" rel="noreferrer">Open {post || code ? 'original post' : 'profile'} ↗</a>
  </>;
};

// Step five: one proposal for each creator the search picked.
export function NoMatches({ id }) {
  return <Page up={'/c/'+id} title="No creator match yet" sub="None of the reviewed clips fits both the winning format and your selected markets."
    dock={<button type="button" className="main" onClick={() => go('/c/'+id+'/trends')}>Test another format</button>} />;
}
export function Proposals({ id }) {
  const d = proposals(useStore(), id), [open, setOpen] = useState(null), [more, setMore] = useState(false), [act, { busy, problem }] = useAct(); if (d.missing) return <Missing up={d.missing} />;
  const { picked, groups, others, answers: { sent: waiting, yes, no } } = d, sent = waiting + yes + no > 0, rows = groups.flatMap((g) => g.people), one = open && [...rows, ...others].find((x) => x.key === open), done = one && (one.answer || d.live);
  if (!rows.length) return <NoMatches id={id} />;
  const toggle = (key) => pickCreators(id, picked.includes(key) ? picked.filter((x) => x !== key) : [...picked, key]), send = (people, then) => act(async () => { await sendProposals(id, people); then?.(); });
  const wrong = problem && <p className="problem" role="alert">{problem}</p>;
  const dock = d.live ? null : !sent ? <>{wrong}<button type="button" className={picked.length ? 'main step' : 'main'} disabled={!picked.length || busy} onClick={() => send(rows.filter((x) => picked.includes(x.key)))}>{picked.length ? `Send ${plural(picked.length, 'proposal')}` : 'Choose at least one'}</button></>
    : waiting ? <>{wrong || <p>Most people answer within two days.{d.example && ' This demo can skip ahead.'}</p>}<button type="button" className="main step" disabled={busy} onClick={() => act(() => readAnswers(id))}>{d.example ? 'Skip to the answers' : 'Check for answers'}</button></>
      : yes ? <button type="button" className="main step" onClick={() => { startCampaign(id); go(`/c/${id}/campaign`, true); }}>Start with {plural(yes, 'creator')}</button> : <button type="button" className="main" onClick={() => setMore(true)}>Ask someone else</button>;
  return (
    <Page up={`/c/${id}`} step={5} title={!sent ? 'Who should post it?' : waiting ? `Waiting for ${plural(waiting, 'answer')}` : yes ? `${plural(yes, 'creator')} said yes` : 'Nobody said yes yet'} sub={rows.some(x => profile(x.who.id)) ? 'Tap a name to see the source clip. Outreach and replies are simulated.' : !sent ? 'Tap a name to read the proposal.' : waiting ? 'You see the answers here.' : 'Tap a name to see what you sent.'} dock={dock}>
      {groups.map((v) => (
        <section key={v.id} className="group"><h2><img src={v.still} alt="" />{v.name}</h2>
          <ul>{v.people.map((x) => { const k = x.key, on = picked.includes(k); return <li key={k}>{!sent && <button type="button" className="box" role="checkbox" aria-checked={on} aria-label={`Ask ${at(x.who)}`} onClick={() => toggle(k)}>{on && <Check weight="bold" />}</button>}<Creator who={x.who} tight={!sent} below={x.answer && <Answer state={x.answer} />} onClick={() => setOpen(k)} /></li>; })}</ul>
        </section>))}
      {sent ? !d.live && yes + waiting > 0 && others.length > 0 && <button type="button" className="second wide" onClick={() => setMore(true)}>Ask someone else</button> : <button type="button" className="plain wide" onClick={() => go(`/c/${id}/search`)}>Watch the search again</button>}
      {d.example && <p className="note">Demo only. No messages are sent.</p>}
      {more && !one && <Sheet title="Ask someone else" onClose={() => setMore(false)}>{others.length ? <ul className="people">{others.map((x) => <li key={x.who.id}><Creator who={x.who} below={<small>For “{x.video.name}”</small>} onClick={() => setOpen(x.key)} /></li>)}</ul> : <p className="lead">You have asked everyone we found in {list(d.countries.map(inCountry))}.</p>}</Sheet>}
      {one && <Sheet title={at(one.who)} onClose={() => setOpen(null)} footer={done ? null : sent ? <>{wrong}<button type="button" className="main" disabled={!one.text.trim() || busy} onClick={() => send([one], () => { setOpen(null); setMore(false); })}>Send the proposal</button></> : <button type="button" className={picked.includes(open) ? 'second' : 'main'} onClick={() => { toggle(open); setOpen(null); }}>{picked.includes(open) ? `Don't ask ${one.who.name}` : `Ask ${one.who.name}`}</button>}>
        <Intro who={one.who} /><h3>Why this creator</h3><Checks items={one.facts} />
        {done ? <><h3>What you sent</h3><p className="letter">{one.text}</p></> : <label className="field">Your proposal<textarea rows={13} value={one.text} maxLength={1200} onChange={(e) => writeProposal(id, picked, open, e.target.value)} /></label>}
      </Sheet>}
    </Page>
  );
}

// Step six is still to be decided, so this only shows what is certain.
export function Live({ id }) {
  const d = live(useStore(), id); if (d.missing) return <Missing up={d.missing} />;
  const yes = d.people;
  return (
    <Page up={`/c/${id}`} step={6} title="The campaign is running" sub={`${plural(yes.length, 'creator is', 'creators are')} making ${yes.length === 1 ? 'a video' : 'their own videos'} in ${list(d.countries.map(inCountry))}.`}>
      <ul className="people card">{yes.map((x) => <li key={x.key}><Creator who={x.who} below={<small>“{x.video}”</small>} /></li>)}</ul>
      <section className="open"><Question weight="fill" /><div><h2>How did it do?</h2><p>We haven't decided how to measure a finished campaign yet. The answer will appear here.</p></div></section>
    </Page>
  );
}

// The Creators tab: who you asked, then the creator database, a few at a time.
export function Creators() {
  const [place, setPlace] = useParam('in'), [open, setOpen] = useState(null), [max, setMax] = useState(8), { needs: next, asked: mine, places: ids, country: on, people: all, example } = creators(useStore(), { country: place });
  return (
    <Page className="home" title="Creators" sub={next.length ? `${list(next.map((c) => c.title))} ${next.length === 1 ? 'needs' : 'need'} creators.` : null}>
      {next.map((c) => <button type="button" key={c.id} className="main step" onClick={() => go(c.to)}>{c.next} for {c.title}</button>)}
      {mine.length > 0 && <section><h2 className="section first">In your campaigns</h2><ul className="stack">{mine.map((c) => <li key={c.id}><button type="button" className="line" onClick={() => go(c.to)}><img src={c.art} alt="" /><span><b>{c.title}</b>{Object.entries(c.answers).filter(([, n]) => n).map(([k, n]) => <Answer key={k} state={k} n={n} />)}</span><CaretRight weight="bold" /></button></li>)}</ul></section>}
      <Social profiles grid />
      <section><h2 className="section">{example ? 'Example profiles' : 'Creator directory'}</h2>{ids.length > 1 && <div className="filter flush" role="group" aria-label="Show only">{[null, ...ids].map((x) => <button type="button" key={x ?? 'all'} aria-pressed={on === x} onClick={() => { setPlace(x); setMax(8); }}>{x ? country(x) : 'All'}</button>)}</div>}
        <ul className="people card gap">{all.slice(0, max).map((x) => <li key={x.who.id}><Creator who={x.who} onClick={() => setOpen(x)} /></li>)}</ul></section>
      {all.length > max && <button type="button" className="second wide" onClick={() => setMax(max + 8)}>Show more</button>}
      {example && <p className="note">Example creators. Synaptic has not contacted anyone.</p>}
      {open && <Sheet title={at(open.who)} onClose={() => setOpen(null)}><Intro who={open.who} />{!profile(open.who.id) && <h3>Films these trends</h3>}<ul className="names">{!profile(open.who.id) && open.trends.map((t) => <li key={t}>{t}</li>)}</ul><h3>What we know</h3><Checks items={open.facts} /></Sheet>}
    </Page>
  );
}

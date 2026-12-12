import { useRef, useState } from 'react';
import { ArrowRight, CaretUpDown, UploadSimple } from '@phosphor-icons/react';
import { add, start } from '../shared/pages.js';
import { BRANDS } from '../shared/labels.js';
import { country, list } from '../shared/words.js';
import { addCampaign, showExamples, upload } from './actions.js';
import { useAct } from './data.js';
import { get } from './state.js';
import { Badge, CountryList, Field, go, Page, Sheet, TYPE } from './parts.jsx';

// What each type of campaign needs: one line about it, the two names to fill in, an example
// of each, what its picture is called, and the scene we show until there is one.
const KIND = {
  song: ['A new release, or one to bring back.', 'Song', 'Artist', '', '', 'Cover'],
  festival: ['An event with a date and tickets.', 'Name', 'When and where', 'Beach, Please!', '7 to 11 July, Costinești', 'Picture', 'live-show'],
  product: ['Something people can buy.', 'Name', 'Describe it in one line', 'Tram 5 Coffee', 'Cold coffee in a can', 'Picture', 'kitchen'],
  other: ['Anything else, like a film or a show.', 'Name', 'Describe it in one line', 'Night Bus Radio', 'A show for people who work late', 'Picture', 'street'],
};

// Step one. Everything we promote is a brand, and a song is one of them.
export function New({ first }) {
  const [act, { busy, problem }] = useAct();
  return (
    <Page up={first ? null : '/'} step={first ? null : 1} className={first ? 'welcome' : ''} title="What do you want to promote?" sub="Synaptic tests video ideas on today's trends, then finds the creators to post the ones that work.">
      <div className="kinds">{start().brands.map((k) => { const Icon = TYPE[k]; return <button type="button" key={k} data-type={k} onClick={() => go(`/new/${k}`)}><Icon weight="duotone" /><i aria-hidden="true"><ArrowRight weight="bold" /></i><strong>{BRANDS[k]}</strong><span>{KIND[k][0]}</span></button>; })}</div>
      {first && <button type="button" className="second wide" disabled={busy} onClick={() => act(async () => { await showExamples(); go('/', true); })}>Look at examples first</button>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </Page>
  );
}

// A button that opens the phone's own file or photo picker.
export function Pick({ kind, accept, onDone, onError, className = 'second', children, busyText = 'Getting it ready' }) {
  const input = useRef(null), [busy, setBusy] = useState(false);
  const send = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return; onError(null); setBusy(true);
    try { await onDone(await upload(kind, file), file); } catch (x) { onError(x.message); } setBusy(false);
  };
  return <><button type="button" className={className} disabled={busy} onClick={() => input.current.click()}>{busy ? <span role="status">{busyText}…</span> : children}</button><input ref={input} type="file" hidden accept={accept} onChange={send} aria-label="Choose a file" /></>;
}

// The second half of step one: the details. A song starts with its file, which fills in the rest.
export function Add({ brand }) {
  const [, name, line, sayName, sayLine, picture, still] = KIND[brand], isSong = brand === 'song', [first] = useState(() => add(get(), brand));
  const [song, setSong] = useState(null), [d, setD] = useState({ title: '', by: '', countries: first.countries, picture: null }), [error, setError] = useState(null), [where, setWhere] = useState(false), put = (k, v) => setD((x) => ({ ...x, [k]: v })), type = (k) => (e) => put(k, e.target.value);
  const loaded = (r, file) => { setSong(r); setD((x) => ({ ...x, title: r.title || file.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' '), by: r.artist || first.artist, picture: r.id })); };
  const create = () => {
    const art = d.picture ? `/uploads/${d.picture}.jpg` : `/media/footage/${still}.jpg`;
    const id = addCampaign({ brand, title: d.title.trim(), by: d.by.trim(), art, still: art, countries: d.countries, song: song?.id ?? null, track: song?.track ?? null, uploads: d.picture ? [`img:${d.picture}`] : [] }); go(`/c/${id}/trends`, true);
  };
  if (isSong && !song) return (
    <Page up="/new" step={1} title="Add your song" above={<Badge type="song" />} sub="We listen for the parts that work best in a short video.">
      <Pick kind="song" accept="audio/*,.mp3,.wav,.m4a,.flac" className="drop" onDone={loaded} onError={setError} busyText="Listening to your song"><UploadSimple weight="bold" /><strong>Choose a song</strong><span>MP3, WAV, M4A or FLAC</span></Pick>
      {error && <p className="problem" role="alert">{error}</p>}
      <p className="note">Only this demo uses it. Add music you are allowed to use.</p>
    </Page>
  );
  return (
    <Page up="/new" step={1} title={isSong ? 'Check the details' : `Add your ${BRANDS[brand].toLowerCase()}`} above={<Badge type={brand} />} dock={<button type="button" className="main step" disabled={!d.title.trim() || (isSong && !d.by.trim()) || !d.countries.length} onClick={create}>Choose trends</button>}>
      <div className="form">
        <Field label={name} value={d.title} maxLength={40} placeholder={sayName} onChange={type('title')} />
        <Field label={line} value={d.by} maxLength={60} placeholder={sayLine} onChange={type('by')} />
        <button type="button" className="row" onClick={() => setWhere(true)}><span><small>Countries</small><b>{d.countries.length ? list(d.countries.map(country)) : 'Choose up to three'}</b></span><CaretUpDown weight="bold" /></button>
        <div className="row">{d.picture && <img src={`/uploads/${d.picture}.jpg`} alt={`Your ${picture.toLowerCase()}`} />}<span><small>{picture}</small><b>{d.picture ? 'Added' : 'Optional'}</b></span><Pick kind="image" accept="image/*" className="second small" busyText="Adding" onDone={(r) => put('picture', r.id)} onError={setError}>{d.picture ? 'Change' : 'Add'}</Pick></div>
      </div>
      {where && <Sheet title="Which countries?" onClose={() => setWhere(false)} footer={<button type="button" className="main" onClick={() => setWhere(false)}>Done</button>}><p className="lead">Choose up to three.</p><div className="gap"><CountryList on={d.countries} max={3} onChange={(v) => put('countries', v)} /></div></Sheet>}
      {error && <p className="problem" role="alert">{error}</p>}
    </Page>
  );
}

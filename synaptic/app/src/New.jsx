import { useRef, useState } from 'react';
import { ArrowRight, CaretUpDown, UploadSimple } from '@phosphor-icons/react';
import { add, start } from '../shared/pages.js';
import { BRANDS } from '../shared/labels.js';
import { country, list } from '../shared/words.js';
import { addCampaign, upload } from './actions.js';
import { get } from './state.js';
import { Badge, CountryList, day, Field, go, Page, Sheet, TYPE } from './parts.jsx';
import { Cover, OnSpotify, SongSearch } from './Songs.jsx';

// What each type of campaign needs: one line about it, the two names to fill in, an example
// of each, what its picture is called, and the scene we show until there is one.
const KIND = {
  song: ['A new release, or one to bring back.', 'Song', 'Artist', '', '', 'Cover'],
  event: ['Something with a date and tickets.', 'Name', 'When and where', 'Beach, Please!', '7 to 11 July, Costinești', 'Picture', 'live-show'],
  product: ['Something people can buy.', 'Name', 'Describe it in one line', 'Tram 5 Coffee', 'Cold coffee in a can', 'Picture', 'kitchen'],
  other: ['Anything else, like a film or a show.', 'Name', 'Describe it in one line', 'Night Bus Radio', 'A show for people who work late', 'Picture', 'street'],
};

// Step one. Everything we promote is a brand, and a song is one of them.
export function New() {
  return (
    <Page up="/" step={1} title="What do you want to promote?" sub="Synaptic tests video ideas on today's trends, then finds the creators to post the ones that work.">
      <div className="kinds">{start().brands.map((k) => { const Icon = TYPE[k]; return <button type="button" key={k} data-type={k} onClick={() => go(`/new/${k}`)}><Icon weight="duotone" /><i aria-hidden="true"><ArrowRight weight="bold" /></i><strong>{BRANDS[k]}</strong><span>{KIND[k][0]}</span></button>; })}</div>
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

// The second half of step one: the details. A song starts on Spotify, or with its file when it isn't out yet. Both fill in the rest.
export function Add({ brand }) {
  const [, name, line, sayName, sayLine, picture, still] = KIND[brand], isSong = brand === 'song', [first] = useState(() => add(get(), brand));
  const [song, setSong] = useState(null), [d, setD] = useState({ title: '', by: '', countries: first.countries, picture: null }), [error, setError] = useState(null), [where, setWhere] = useState(false), put = (k, v) => setD((x) => ({ ...x, [k]: v })), type = (k) => (e) => put(k, e.target.value);
  const loaded = (r, file) => { setSong(r); setD((x) => ({ ...x, title: r.title || file.name.replace(/\.[^.]+$/, '').replace(/_+/g, ' '), by: r.artist || first.artist, picture: r.id })); };
  const found = (x) => { setError(null); setSong({ ...x, id: null, out: true }); setD((y) => ({ ...y, title: x.title.slice(0, 80), by: x.artist.slice(0, 80) })); };
  const create = () => {
    const art = song?.out ? song.cover : d.picture ? `/uploads/${d.picture}.jpg` : `/media/footage/${still}.jpg`;
    const id = addCampaign({ brand, title: d.title.trim(), by: d.by.trim(), art, still: art, countries: d.countries, song: song?.id ?? null, track: song?.track ?? null, uploads: d.picture ? [`img:${d.picture}`] : [] }); go(`/c/${id}/trends`, true);
  };
  if (isSong && !song) return (
    <Page up="/new" step={1} title="Add your song" above={<Badge type="song" />} sub="Find it on Spotify, or upload it if it isn't out yet." dock={<><Pick kind="song" accept="audio/*,.mp3,.wav,.m4a,.flac" onDone={loaded} onError={setError} busyText="Listening to your song"><UploadSimple weight="bold" />Upload an unreleased song</Pick><p className="hint">MP3, WAV, M4A or FLAC. Only this demo uses it.</p></>}>
      {error && <p className="problem" role="alert">{error}</p>}
      <SongSearch onPick={found} />
    </Page>
  );
  return (
    <Page up="/new" step={1} title={isSong ? 'Check the details' : `Add your ${BRANDS[brand].toLowerCase()}`} above={<Badge type={brand} />} dock={<button type="button" className="main step" disabled={!d.title.trim() || (isSong && !d.by.trim()) || !d.countries.length} onClick={create}>Choose trends</button>}>
      {song?.out && <div className="picked"><Cover src={song.cover} big /><div><b>{song.title}</b><span>{song.artist}</span><small>Released {day(song.released, true)}</small><OnSpotify /></div></div>}
      <div className="form">
        {!song?.out && <>
          <Field label={name} value={d.title} maxLength={40} placeholder={sayName} onChange={type('title')} />
          <Field label={line} value={d.by} maxLength={60} placeholder={sayLine} onChange={type('by')} />
        </>}
        <button type="button" className="row" onClick={() => setWhere(true)}><span><small>Countries</small><b>{d.countries.length ? list(d.countries.map(country)) : 'Choose up to three'}</b></span><CaretUpDown weight="bold" /></button>
        {!song?.out && <div className="row">{d.picture && <img src={`/uploads/${d.picture}.jpg`} alt={`Your ${picture.toLowerCase()}`} />}<span><small>{picture}</small><b>{d.picture ? 'Added' : 'Optional'}</b></span><Pick kind="image" accept="image/*" className="second small" busyText="Adding" onDone={(r) => put('picture', r.id)} onError={setError}>{d.picture ? 'Change' : 'Add'}</Pick></div>}
      </div>
      {song?.out && <button type="button" className="plain wide" onClick={() => setSong(null)}>Choose another song</button>}
      {where && <Sheet title="Which countries?" onClose={() => setWhere(false)} footer={<button type="button" className="main" onClick={() => setWhere(false)}>Done</button>}><p className="lead">Choose up to three.</p><div className="gap"><CountryList on={d.countries} max={3} onChange={(v) => put('countries', v)} /></div></Sheet>}
      {error && <p className="problem" role="alert">{error}</p>}
    </Page>
  );
}

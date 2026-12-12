import { referencesFor } from './data.js';
import { Social } from './Social.jsx';
import { useEffect, useRef, useState } from 'react';
import { CheckCircle, CircleNotch, DownloadSimple, Play, Plus, Stop } from '@phosphor-icons/react';
import { video, videos } from '../shared/pages.js';
import { inCountry, list, plural } from '../shared/words.js';
import { changeVideo, dropVideo, keepUpload, makeClip, makeVideos, startTest } from './actions.js';
import { useAct } from './data.js';
import { useStore } from './state.js';
import { back, Back, Field, go, Missing, Page, Preview, Sheet } from './parts.jsx';
import { Pick } from './New.jsx';

// Step two, second half: the videos are made one by one, then you check them.
export function Videos({ id }) {
  const state = useStore(), brand = state.campaigns.find(c => c.id === id)?.brand;
  const d = videos(state, id), [error, setError] = useState(null), [turn, setTurn] = useState(0), [act, sending] = useAct();
  useEffect(() => {
    if (d.missing || d.posted) return undefined; let on = true; setError(null);
    makeVideos(id, () => on).catch((e) => on && setError(e.message)); return () => { on = false; };
  }, [id, turn]);
  if (d.missing) return <Missing up={d.missing} />;
  const left = !d.posted && d.videos.some((v) => !v.clip), n = d.videos.length, at = list(d.countries.map(inCountry));
  const test = () => act(async () => { await startTest(id); go(`/c/${id}/results`, true); });
  if (left) return (
    <Page up={`/c/${id}/trends`} step={2} title={`Making ${plural(n, 'video')}`} sub="This takes a few seconds." dock={error ? <button type="button" className="main" onClick={() => setTurn(turn + 1)}>Try again</button> : null}>
      <ul className="stack" aria-live="polite">{d.videos.map((v) => { const ok = v.clip, now = !ok && !error && d.videos.find((x) => !x.clip) === v; return <li key={v.id} className="line"><img className="tall" src={v.media.still} alt="" /><span><b>{v.name}</b><small>{ok ? 'Ready' : now ? 'Making it' : 'Next'}</small></span>{ok ? <CheckCircle weight="fill" className="yes" /> : now ? <CircleNotch weight="bold" className="spin" /> : null}</li>; })}</ul>
      {error && <p className="problem" role="alert">{error}</p>}
    </Page>
  );
  return (
    <Page className="video-review" up={d.posted ? `/c/${id}` : `/c/${id}/trends`} step={2} title={d.posted ? 'The videos we tested' : 'Check your videos'} sub={d.posted ? null : 'Tap one to watch it or change the words.'} dock={d.posted ? null : <><p>They go on our test accounts in {at}, marked as made with AI.</p>{sending.problem && <p className="problem" role="alert">{sending.problem}</p>}<button type="button" className="main step" disabled={sending.busy} onClick={test}>Test {plural(n, 'video')}</button></>}>
      <Social heading="Creative references" countries={d.countries} brand={brand} reviewed={referencesFor(state.campaigns.find(c => c.id === id))} />
      <h2 className="section">Campaign videos</h2>
      <ul className="posters">{d.videos.map((v) => <li key={v.id}><button type="button" className="poster play" onClick={() => go(`/c/${id}/video/${v.id}`)}><img src={v.media.still} alt="" /><em>{v.shots[0].words}</em><span><strong>{v.name}</strong></span><i><Play weight="fill" /></i></button></li>)}</ul>
    </Page>
  );
}

// One video, full screen.
export function Video({ id, trend }) {
  const d = video(useStore(), id, trend), [edit, setEdit] = useState(false), [file, setFile] = useState({}); if (d.missing) return <Missing up={d.missing} />;
  const { video: v, posted, next } = d, up = `/c/${id}/${posted ? 'results' : 'videos'}`;
  const save = async () => { setFile({ busy: true }); try { setFile({ url: `/clips/${await makeClip(id, v)}.mp4` }); } catch (e) { setFile({ error: e.message }); } };
  return (
    <div className="full"><Preview video={v} sound={d.sound} bar={<Back to={up} close free />}>
      <div className="foot"><h1>{v.name}</h1><p>{v.what}</p>
        <div className="acts">{!posted && <button type="button" className="second" onClick={() => setEdit(true)}>Change it</button>}{file.url ? <a className="second" href={file.url} download={`${d.title} - ${v.name}.mp4`}><DownloadSimple weight="bold" />Save the file</a> : <button type="button" className="second" disabled={file.busy} onClick={save}>{file.busy ? 'Making it…' : 'Download'}</button>}
          {!posted && (next ? <button type="button" className="main step" onClick={() => go(`/c/${id}/video/${next}`, true)}>Next video</button> : <button type="button" className="main" onClick={() => back(up, true)}>Done</button>)}</div>{file.error && <p className="problem" role="alert">{file.error}</p>}
      </div></Preview>
      {edit && <Edit id={id} d={d} onClose={() => { setEdit(false); setFile({}); }} />}
    </div>
  );
}

function Edit({ id, d, onClose }) {
  const v = d.video, [e, setE] = useState({ words: v.shots.map((s) => s.words), start: v.start, footage: v.footage }), [error, setError] = useState(null), put = (k, x) => setE((y) => ({ ...y, [k]: x }));
  return (
    <Sheet title="Change the video" onClose={onClose} footer={<button type="button" className="main" disabled={e.words.some((w) => !w.trim())} onClick={() => { changeVideo(id, v.id, { ...e, clip: null }); onClose(); }}>Save</button>}>
      <fieldset><legend>Words on the video</legend><div className="form">{e.words.map((w, i) => <Field key={i} label={`Part ${i + 1}`} value={w} maxLength={70} onChange={(x) => put('words', e.words.map((y, k) => (k === i ? x.target.value : y)))} />)}</div></fieldset>
      <fieldset><legend>Picture</legend><div className="reel"><Pick kind="video" accept="video/*" className="addvideo" onError={setError} onDone={(r) => { const ref = `vid:${r.id}`; keepUpload(id, ref); put('footage', ref); }} busyText="Adding"><Plus weight="bold" />Add yours</Pick>{d.pictures.map((x) => <label key={x.ref}><input type="radio" name="footage" checked={e.footage === x.ref} onChange={() => put('footage', x.ref)} /><img src={x.still} alt="" /><span>{x.name}</span></label>)}</div></fieldset>{error && <p className="problem" role="alert">{error}</p>}
      {d.track && <fieldset><legend>Part of the song</legend><Wave track={d.track} start={e.start} onChange={(x) => put('start', x)} /></fieldset>}
      {!d.alone && <button type="button" className="plain wide" onClick={() => { dropVideo(id, v.id); go(`/c/${id}/videos`, true); }}>Don't test this one</button>}
    </Sheet>
  );
}

const CLIP = 15, clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
function Wave({ track, start, onChange }) {
  const { peaks } = track, audio = useRef(null), timer = useRef(0), drag = useRef(null), [on, setOn] = useState(false), max = Math.max(0, Math.floor((track.duration - CLIP) * 10) / 10), at = (v) => `${(v / track.duration) * 100}%`;
  const stop = () => { clearTimeout(timer.current); audio.current?.pause(); setOn(false); };
  const ref = (el) => { if (!el) { clearTimeout(timer.current); audio.current?.pause(); } };
  const hear = () => { if (on) return stop(); const a = (audio.current ??= new Audio(track.url)); a.currentTime = start; return a.play().then(() => { setOn(true); timer.current = setTimeout(stop, CLIP * 1000); }, () => setOn(false)); };
  const move = (v) => { if (on) stop(); onChange(Math.round(Math.min(max, Math.max(0, v)) * 10) / 10); }, time = (e) => { const b = e.currentTarget.getBoundingClientRect(); return ((e.clientX - b.left) / b.width) * track.duration; };
  const down = (e) => { const t = time(e), inside = t >= start && t <= start + CLIP; e.currentTarget.setPointerCapture(e.pointerId); drag.current = inside ? t - start : CLIP / 2; if (!inside) move(t - CLIP / 2); }, up = () => { drag.current = null; };
  return (
    <div ref={useRef(ref).current}>
      <div className="wave" onPointerDown={down} onPointerMove={(e) => drag.current !== null && move(time(e) - drag.current)} onPointerUp={up} onPointerCancel={up}>
        <svg viewBox={`0 0 ${peaks.length} 40`} preserveAspectRatio="none" aria-hidden="true">{peaks.map((k, i) => { const t = (i / peaks.length) * track.duration; return <rect key={i} className={t >= start && t < start + CLIP ? 'in' : ''} x={i + 0.15} width={0.7} y={20 - k * 19} height={Math.max(1, k * 38)} />; })}</svg><span style={{ left: at(start), width: at(CLIP) }} />
        <input type="range" min={0} max={max} step={0.5} value={start} onChange={(e) => move(+e.target.value)} aria-label="Start of the clip" aria-valuetext={`${clock(start)} to ${clock(start + CLIP)}`} /></div>
      <div className="wave-row"><span>{clock(start)} to {clock(start + CLIP)}</span><button type="button" className="second small" onClick={hear}>{on ? <Stop weight="fill" /> : <Play weight="fill" />}{on ? 'Stop' : 'Listen'}</button></div>
      <div className="chips">{track.moments.map((m) => <button type="button" key={m.id} aria-pressed={Math.abs(m.start - start) < 0.1} onClick={() => move(m.start)}>{m.name}</button>)}</div>
    </div>
  );
}

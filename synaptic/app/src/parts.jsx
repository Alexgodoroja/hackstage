import { useEffect, useRef, useState } from 'react';
import { CaretLeft, Check, CheckCircle, Confetti, MusicNotes, Package, Pause, Play, Question, SpeakerHigh, SpeakerSlash, Star, WarningCircle, X } from '@phosphor-icons/react';
import { BRANDS, CHOOSE, STEPS } from '../shared/labels.js';
import { country } from '../shared/words.js';

export const day = (date, year) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', { ...(year ? { year: 'numeric' } : { weekday: 'long' }), day: 'numeric', month: 'long' });

// What a campaign promotes. The same badge everywhere: an icon, the word, and its own fill.
export const TYPE = { song: MusicNotes, event: Confetti, product: Package, other: Star };
export const Badge = ({ type }) => { const Icon = TYPE[type]; return <span className="badge" data-type={type}><Icon weight="fill" aria-hidden="true" />{BRANDS[type]}</span>; };

// Small in-app router. Every screen has a parent, and Back always leads there. `free` screens,
// such as the menu pages and a video, return to wherever they were opened from.
export function go(to, replace) { history[replace ? 'replaceState' : 'pushState'](replace ? history.state : { from: location.pathname }, '', to); dispatchEvent(new Event('route')); }
export function back(parent, free) { const from = history.state?.from; if (from && (free || from === parent)) history.back(); else go(parent, true); }
export const Back = ({ to, close, free }) => <button type="button" className="round" onClick={() => back(to, free)} aria-label={close ? 'Close' : 'Back'}>{close ? <X weight="bold" /> : <CaretLeft weight="bold" />}</button>;
// `step` shows where this screen sits in the six steps, counted from 1.
export const Page = ({ up, free, step, title, sub, above, children, dock, className = '' }) => {
  // When the same screen moves on, for example from waiting to results, start at the top again.
  const ref = useRef(null), was = useRef(title); useEffect(() => { if (was.current !== title) ref.current.closest('.scroll')?.scrollTo(0, 0); was.current = title; }, [title]);
  return <div ref={ref} className={`page ${dock ? 'docked' : ''} ${className}`}>
    {up && <div className="bar"><Back to={up} free={free} />{step && <div className="at"><small>Step {step} of 6</small><b>{STEPS[step - 1].name}</b></div>}</div>}
    {title && <header className="title">{above}<h1>{title}</h1>{sub && <p>{sub}</p>}</header>}
    {children}{dock && <footer className="dock">{dock}</footer>}
  </div>;
};
export const Missing = ({ up = '/' }) => <Page up={up} title={up === '/' ? "This isn't here any more" : "This step isn't open yet"} />;

export function Sheet({ title, onClose, children, footer }) {
  const ref = useRef(null); useEffect(() => { const d = ref.current; d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className="sheet" aria-labelledby="sheet-title" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="sheet-in"><header><h2 id="sheet-title" tabIndex={-1} autoFocus>{title}</h2><button type="button" className="round" onClick={onClose} aria-label="Close"><X weight="bold" /></button></header>
        <div className="sheet-body">{children}</div>{footer && <footer>{footer}</footer>}</div>
    </dialog>
  );
}

// Keeps a filter in the address, so it is still there when you come back.
export function useParam(name) {
  const [v, setV] = useState(() => new URLSearchParams(location.search).get(name));
  return [v, (x) => { const q = new URLSearchParams(location.search); if (x) q.set(name, x); else q.delete(name); history.replaceState(history.state, '', `${location.pathname}${q.size ? `?${q}` : ''}`); setV(x); }];
}

const STATE = { yes: [CheckCircle, 'Yes'], no: [WarningCircle, 'No'], ask: [Question, 'Not checked'] };
export const Checks = ({ items }) => <ul className="checks">{items.map((c) => { const [Icon, word] = STATE[c.state]; return <li key={c.name} className={c.state}><Icon weight="fill" aria-label={word} /><span><b>{c.name}</b><small>{c.text}</small></span></li>; })}</ul>;

export const Chips = ({ label, items, on, onChange, max = 99 }) => (
  <div className="chips" role="group" aria-label={label}>{items.map((c) => <button type="button" key={c} aria-pressed={on.includes(c)} disabled={!on.includes(c) && on.length >= max} onClick={() => onChange(on.includes(c) ? on.filter((x) => x !== c) : [...on, c])}>{country(c)}</button>)}</div>
);

// A form: one group, with a row for each field.
export const Field = ({ label, ...input }) => <label className="row"><span><small>{label}</small><input autoComplete="off" {...input} /></span></label>;
export const CountryList = ({ on, onChange, max = 99 }) => (
  <div className="form" role="group" aria-label="Countries">{CHOOSE.map((c) => <button type="button" key={c} className="row tickrow" aria-pressed={on.includes(c)} disabled={!on.includes(c) && on.length >= max} onClick={() => onChange(on.includes(c) ? on.filter((x) => x !== c) : [...on, c])}>{country(c)}{on.includes(c) && <Check weight="bold" aria-hidden="true" />}</button>)}</div>
);

// Plays a video before it is made: footage, the part of the song, and the words.
// `bar` puts the controls next to something, such as a close button.
export function Preview({ video: v, sound: url, bar, children }) {
  const f = v.media, start = v.start, video = useRef(null), audio = useRef(null), clock = useRef(0);
  const [t, setT] = useState(0), [on, setOn] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches), [sound, setSound] = useState(false);
  useEffect(() => { const el = video.current; if (el) { if (on) el.play().catch(() => {}); else el.pause(); } if (audio.current) { if (on && sound) audio.current.play().catch(() => setSound(false)); else audio.current.pause(); } }, [on, sound, f.video]);
  useEffect(() => {
    if (!on) return undefined; let raf, last = performance.now(), before = clock.current;
    const tick = (now) => {
      clock.current = video.current ? video.current.currentTime % 15 : (clock.current + (now - last) / 1000) % 15; last = now;
      if (clock.current < before - 1 && audio.current) audio.current.currentTime = start + clock.current;
      before = clock.current; setT(Math.floor(before * 5) / 5); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [on, start, f.video]);
  useEffect(() => () => audio.current?.pause(), []);
  useEffect(() => { if (audio.current) audio.current.currentTime = start + clock.current; }, [start]);
  const hear = () => { const a = (audio.current ??= new Audio(url)); a.currentTime = start + clock.current; if (!sound) { setOn(true); a.play().catch(() => {}); } setSound(!sound); };
  const shot = v.shots.find((s) => t >= s.from && t < s.to) ?? v.shots.at(-1);
  return (
    <div className={`preview ${on ? '' : 'paused'}`}>
      {f.video ? <video ref={video} src={f.video} poster={f.still} muted loop playsInline autoPlay={on} aria-label="The video" onClick={() => setOn(!on)} /> : <img className="slow" src={f.still} alt="" onClick={() => setOn(!on)} />}
      <div className="over"><div className="preview-bar">{bar ?? <span />}<div><button type="button" className="round" onClick={() => setOn(!on)} aria-label={on ? 'Pause' : 'Play'}>{on ? <Pause weight="fill" /> : <Play weight="fill" />}</button><button type="button" className="round" onClick={hear} aria-label={sound ? 'Turn sound off' : 'Turn sound on'}>{sound ? <SpeakerHigh weight="fill" /> : <SpeakerSlash weight="fill" />}</button></div></div>
        <p className="adlabel">{v.label}</p><p className="words" lang={v.language} key={shot.from}>{shot.words}</p></div>
      {children}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { Bell, Flask, GlobeHemisphereWest, Info, Moon, Plugs } from '@phosphor-icons/react';
import { account, connections, countries, demo, how, menu, notifications } from '../shared/pages.js';
import { country, list } from '../shared/words.js';
import { setAccount, setCountries, setLook, setTell, showExamples, startOver } from './actions.js';
import { useAct } from './data.js';
import { useStore } from './state.js';
import { CountryList, Field, go, Missing, Page } from './parts.jsx';

const ITEMS = [['countries', GlobeHemisphereWest, 'Your countries'], ['connections', Plugs, 'Connections'], ['notifications', Bell, 'Notifications'], ['how', Info, 'How it works'], ['demo', Flask, 'About this demo']];

// The logo floats over every main screen. It opens into the menu.
export function Menu() {
  const { name: mine, team, countries: places, dark } = menu(useStore()), [open, setOpen] = useState(false), button = useRef(null), panel = useRef(null), to = (x) => { setOpen(false); go(`/menu/${x}`); };
  useEffect(() => {
    if (!open) return undefined; panel.current.querySelector('button')?.focus({ preventScroll: true });
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } if (e.key === 'Tab') { const all = [button.current, ...panel.current.querySelectorAll('button')], i = all.indexOf(document.activeElement); e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus(); } };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [open]);
  return (
    <div className={`menu ${open ? 'open' : ''}`}>
      <button type="button" className="scrim" tabIndex={-1} aria-hidden="true" onClick={() => setOpen(false)} />
      <nav id="menu" ref={panel} aria-label="Menu" inert={!open}>
        <button type="button" className="who" onClick={() => to('account')}><span className="face">{(mine || 'Y')[0].toUpperCase()}</span><span><b>{mine || 'Your account'}</b><small>{team || 'Add your name'}</small></span></button>
        <ul>{ITEMS.map(([k, Icon, name]) => <li key={k}><button type="button" onClick={() => to(k)}><Icon /><span>{name}{k === 'countries' && places.length > 0 && <small>{places.length > 2 ? `${places.length} chosen` : list(places.map(country))}</small>}</span></button></li>)}
          <li><button type="button" role="switch" aria-checked={dark} onClick={() => setLook(dark ? 'light' : 'dark')}><Moon /><span>Dark mode<small>For focused analysis</small></span><i className="knob" /></button></li></ul>
      </nav>
      <button type="button" ref={button} className="logo" aria-label={open ? 'Close menu' : 'Synaptic menu'} aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}><Logo /></button>
    </div>
  );
}
// A wave through three dots, inside a broken ring. Open, it turns into a cross.
const WAVE = 'M-88.978-27.964C-83.047-36.418-77.115-43.555-71.183-48.436C-65.251-53.316-59.319-55.929-53.387-55.929C-47.455-55.929-41.523-53.316-35.591-48.436C-29.659-43.555-23.728-36.418-17.796-27.964';
const RING = 'M-97.003-44.622A106.774 106.774 0 0 1 97.003-44.622';
const Logo = () => <svg viewBox="-126 -126 252 252" aria-hidden="true"><g className="mark-s">{[0, 180].map((turn) => <path key={turn} className="ring" d={RING} transform={`rotate(${turn})`} />)}{[0, 180].map((turn) => <path key={turn} d={WAVE} transform={`rotate(${turn})`} />)}<circle cx="-106.774" r="18.991" /><circle r="20.26" /><circle cx="106.774" r="18.991" /></g><g className="mark-x"><path d="M-54-54 54 54" /><path d="M54-54-54 54" /></g></svg>;

const Countries = ({ on, onChange }) => <><p className="lead">{on.length ? `Trends, fans and creators show only ${list(on.map(country))}.` : 'Choose the ones you care about. Until then you see every country your campaigns are in.'}</p>{on.length > 0 && <button type="button" className="second" onClick={() => onChange([])}>Show all again</button>}<CountryList on={on} onChange={onChange} /></>;
const Switch = ({ name, on, onChange }) => <label className="toggle"><span><b>{name}</b></span><input type="checkbox" role="switch" checked={on} onChange={(e) => onChange(e.target.checked)} /></label>;

const PAGES = {
  account: function Account() { const d = account(useStore()), put = (k) => (e) => setAccount({ [k]: e.target.value }); return <Page up="/" free title="Your account" sub="Kept on this device. There is no sign-in yet."><div className="form"><Field label="Your name" value={d.name} maxLength={60} autoComplete="name" onChange={put('name')} /><Field label="Label, brand or team" value={d.team} maxLength={60} autoComplete="organization" onChange={put('team')} /></div></Page>; },
  countries: function Mine() { return <Page up="/" free title="Your countries"><Countries on={countries(useStore()).countries} onChange={setCountries} /></Page>; },
  connections: function Connections() { const d = connections(); return <Page up="/" free title="Connections" sub={d.example ? 'In this demo these are examples.' : null}>{d.groups.map((g) => <section key={g.title}><h2 className="section">{g.title}</h2><ul className="lines">{g.services.map((x) => <li key={x.name} className="plainrow"><b>{x.name}</b><small>{x.status}</small></li>)}</ul></section>)}</Page>; },
  notifications: function Tell() { const t = notifications(useStore()), put = (k) => (v) => setTell({ [k]: v }); return <Page up="/" free title="Notifications" sub="Your choices are saved, but this demo doesn't send anything yet."><div className="toggles"><Switch name="Test results are in" on={t.test} onChange={put('test')} /><Switch name="A creator answers" on={t.yes} onChange={put('yes')} /><Switch name="A new trend fits a campaign" on={t.trend} onChange={put('trend')} /></div></Page>; },
  how: () => <Page up="/" free title="How it works" sub="Every campaign goes through the same six steps."><ol className="path how">{['Choose what to promote: a song, an event, a product or anything else. Add the countries you care about.', 'Choose a few trends. We make one AI video for each.', "The videos go on our test accounts and we read every comment. If none of them works, you test other trends.", 'You see what people liked, where, and what to avoid.', 'We search the creator database, pick eight who fit, and you send them a proposal.', 'Still to be decided: how we measure the finished campaign.'].map((b, i) => <li key={b} className="done"><span className="mark">{i + 1}</span><div><h2>{how().steps[i].name}</h2><p>{b}</p></div></li>)}</ol></Page>,
  demo: function Demo() { const { examples: has, own } = demo(useStore()), [act, { busy, problem }] = useAct(); return <Page up="/" free title="About this demo"><div className="real"><h2>Real</h2><p>The names, dates and pictures of the four examples, and the songs you can search for. The trends in the UK and Bulgaria, read from TikTok on 12 December 2026. How long each will last, how well it fits and what our videos say are our own judgement.</p><h2>Invented</h2><p>The trends in other countries, and every comment, result and creator. In the creator search, only the numbers on the three clips we keep are real. Nobody behind the examples took part.</p><h2>Placeholder</h2><p>Spotify isn't connected, so the search uses a saved list of songs. Those songs and the examples all play the same track. The videos use drawn scenes. The clips in the creator search are public TikToks from festivals. Nothing is posted and nobody is contacted.</p></div>{!has && <button type="button" className="second wide" disabled={busy} onClick={() => act(async () => { await showExamples(); go('/'); })}>Add the examples</button>}{problem && <p className="problem" role="alert">{problem}</p>}<button type="button" className="second wide" onClick={async () => { if (own && !confirm('This deletes the campaigns you added. Start over?')) return; await startOver(); go('/', true); }}>Start over</button></Page>; },
};
export function MenuPage({ name }) { const P = Object.hasOwn(PAGES, name) && PAGES[name]; return P ? <P /> : <Missing />; }

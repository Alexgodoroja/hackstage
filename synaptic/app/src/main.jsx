import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/schibsted-grotesk';
import './styles.css';
import { CalendarCheck, ChatsCircle, CircleNotch, Plus, TrendUp, UsersThree } from '@phosphor-icons/react';
import { BRANDS } from '../shared/labels.js';
import { frame } from '../shared/pages.js';
import { useData } from './data.js';
import { go, Page } from './parts.jsx';
import { useStore } from './state.js';
import { Campaign, Today } from './Home.jsx';
import { Backdrop } from './Backdrop.jsx';
import { Add, New } from './New.jsx';
import { Choose, Trends } from './Trends.jsx';
import { Video, Videos } from './Videos.jsx';
import { Ready, Result, Results } from './Results.jsx';
import { Creators, Live, Proposals } from './Creators.jsx';
import { Search } from './Search.jsx';
import { Fans } from './Fans.jsx';
import { Menu, MenuPage } from './Menu.jsx';

// The tabs follow the flow from left to right, with Create in the middle.
const TABS = [['/', 'Today', CalendarCheck], ['/trends', 'Trends', TrendUp], ['/new', 'Create', Plus], ['/fans', 'Fans', ChatsCircle], ['/creators', 'Creators', UsersThree]];
const STEP = { trends: Choose, videos: Videos, video: Video, results: Results, result: Result, ready: Ready, search: Search, creators: Proposals, campaign: Live };
if (!['', 'trends', 'new', 'fans', 'creators', 'c', 'menu'].includes(location.pathname.split('/')[1])) history.replaceState(null, '', '/');

function route(path, started) {
  const [a, b, c, d] = path.split('/').slice(1).map(decodeURIComponent);
  if (a === 'new') return Object.hasOwn(BRANDS, b ?? '') ? <Add brand={b} /> : <New />;
  if (a === 'c') { const Step = Object.hasOwn(STEP, c ?? '') ? STEP[c] : Campaign; return <Step id={b} trend={d} />; }
  if (a === 'menu') return <MenuPage name={b} />;
  return a === 'trends' ? <Trends /> : a === 'fans' ? <Fans /> : a === 'creators' ? <Creators /> : started ? <Today /> : <New first />;
}

function App() {
  const state = useStore(), { started, todo } = frame(state), [path, setPath] = useState(location.pathname), data = useData(path, state);
  useEffect(() => { if (FRAMED) parent.history.replaceState(parent.history.state, '', path); }, [path]); // the address bar follows the app in the phone
  useEffect(() => { const f = () => setPath(location.pathname); addEventListener('popstate', f); addEventListener('route', f); return () => { removeEventListener('popstate', f); removeEventListener('route', f); }; }, []);
  const top = TABS.some(([to]) => to === path && to !== '/new'), first = path === '/' && !started, full = /\/(video\/.+|search)$/.test(path);
  return (
    <div className="app">
      {path === '/' && <Backdrop />}
      <main className="scroll" key={path}>{data.ready ? route(path, started) : data.problem ? <Page up={path === '/' ? null : '/'} title="We couldn't load this" sub={data.problem} dock={<button type="button" className="main" onClick={data.again}>Try again</button>} /> : <p className="loading" role="status"><CircleNotch weight="bold" className="spin" aria-hidden="true" /><span className="unseen">Loading</span></p>}</main>
      {!full && <Menu />}
      {top && !first && <nav className="tabs" aria-label="Main" style={{ '--at': TABS.findIndex(([to]) => to === path) }}><i className="bubble" aria-hidden="true" />{TABS.map(([to, name, Icon]) => <button type="button" key={to} className={to === '/new' ? 'plus' : ''} aria-current={to === path ? 'page' : undefined} onClick={() => to !== path && go(to, to !== '/new')}><span><Icon weight={to === '/new' ? 'bold' : to === path ? 'fill' : 'regular'} />{to === '/' && path !== '/' && todo > 0 && <b role="img" aria-label={`${todo} to do`} />}</span>{name}</button>)}</nav>}
    </div>
  );
}

// On a computer the app runs inside a phone with the screen of an iPhone, 393 x 852, made smaller when the window is low.
const FRAMED = self !== top, WIDE = matchMedia('(min-width: 600px)');
function Phone() {
  const [src] = useState(location.pathname + location.search), ref = useRef(null);
  useLayoutEffect(() => { const fit = () => ref.current.style.setProperty('--fit', Math.min(1, (innerHeight - 32) / 876)); fit(); addEventListener('resize', fit); return () => removeEventListener('resize', fit); }, []);
  return <div className="desk" ref={ref}><div className="phone"><iframe title="Synaptic" src={src} allow="autoplay" /></div></div>;
}
function Root() {
  const [wide, setWide] = useState(WIDE.matches); useEffect(() => { const f = () => setWide(WIDE.matches); WIDE.addEventListener('change', f); return () => WIDE.removeEventListener('change', f); }, []);
  return wide && !FRAMED ? <Phone /> : <App />;
}

createRoot(document.getElementById('root')).render(<Root />);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

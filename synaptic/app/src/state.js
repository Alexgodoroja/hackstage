import { useSyncExternalStore } from 'react';
import { blank } from '../shared/campaign.js';

// Everything the person does is kept on their own device, in the shape schema/device.json describes.
const KEY = 'synaptic-1', OLD = 'day-four-platform-1';
const FIRST = { campaigns: [], started: false, countries: [], look: 'light', account: { name: '', team: '' }, tell: { test: true, yes: true, trend: true } };
let state = FIRST;
try { state = { ...FIRST, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* start fresh */ }
// Songs and brands added before the app was called Synaptic come along once.
try {
  const was = JSON.parse(localStorage.getItem(OLD));
  if (was) {
    const mine = was.projects.filter((p) => !p.example).map((p) => blank({ id: p.id, brand: { song: 'song', festival: 'event' }[p.kind] ?? 'other', title: p.title, by: p.by, art: p.art, still: p.still, countries: p.countries, song: p.song, track: p.track, uploads: p.videos ?? [], clips: p.clips ?? [] }));
    state = { ...state, campaigns: [...mine, ...state.campaigns], started: state.started || mine.length > 0, countries: was.countries ?? [], account: was.account ?? state.account }; localStorage.setItem(KEY, JSON.stringify(state)); localStorage.removeItem(OLD);
  }
} catch { /* nothing to bring along */ }
// Songs used to be a separate kind of campaign, and events were called festivals.
state = { ...state, campaigns: state.campaigns.map(({ kind, ...c }) => ({ ...c, brand: kind === 'song' ? 'song' : c.brand === 'festival' ? 'event' : c.brand })) };
const subs = new Set();
const dress = () => { document.documentElement.dataset.look = state.look; document.querySelector('meta[name=theme-color]').content = state.look === 'dark' ? '#142522' : '#F5F3EE'; }; dress();
// null starts over.
export function set(patch) { state = { ...state, ...(patch ?? FIRST) }; try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* private window */ } dress(); subs.forEach((f) => f()); }
// On a computer the app runs in a frame. The page around it only needs to follow light and dark.
addEventListener('storage', (e) => { if (e.key === KEY && e.newValue && self === top && document.querySelector('.desk')) { state = { ...state, ...JSON.parse(e.newValue) }; dress(); } });
export const get = () => state;
export const useStore = () => useSyncExternalStore((f) => (subs.add(f), () => subs.delete(f)), get);

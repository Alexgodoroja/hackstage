import { useEffect, useState } from 'react';
import { MagnifyingGlass, MusicNotes, Plus, SpotifyLogo, XCircle } from '@phosphor-icons/react';
import { searchSongs } from './actions.js';

// The cover of a song, with a note under it for when there is none.
export const Cover = ({ src, big }) => <span className={`cover ${big ? 'big' : ''}`}><MusicNotes weight="fill" aria-hidden="true" />{src && <img src={src} alt="" onError={(e) => { e.target.hidden = true; }} />}</span>;
export const OnSpotify = () => <span className="onspotify"><SpotifyLogo weight="fill" aria-hidden="true" />Spotify</span>;
const length = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

// Searches while you type. An answer that comes after a newer question is dropped.
function useSongs(text) {
  const [s, setS] = useState({ list: null, text: null, problem: null });
  useEffect(() => {
    let here = true; const wait = setTimeout(() => searchSongs(text).then((list) => here && setS({ list, text, problem: null }), (e) => here && setS((x) => ({ ...x, text, problem: e.message }))), text ? 200 : 0);
    return () => { here = false; clearTimeout(wait); };
  }, [text]);
  return { ...s, busy: s.text !== text };
}

export function SongSearch({ onPick }) {
  const [typed, setTyped] = useState(''), text = typed.trim().replace(/\s+/g, ' '), { list, problem, busy } = useSongs(text);
  return (
    <section className="songsearch">
      <div className="find" role="search"><MagnifyingGlass weight="bold" aria-hidden="true" /><input type="search" aria-label="Search songs on Spotify" placeholder="Song or artist" enterKeyHint="search" autoComplete="off" autoCorrect="off" spellCheck="false" maxLength={80} value={typed} onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.target.blur()} />{typed && <button type="button" aria-label="Clear" onClick={() => setTyped('')}><XCircle weight="fill" /></button>}</div>
      <header><h2>{text ? 'Songs' : 'New releases'}</h2><OnSpotify /></header>
      {problem ? <p className="problem" role="alert">{problem}</p>
        : !list ? <ul className="songs" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <li key={i} className="blank"><span className="cover" /><span><i /><i /></span></li>)}</ul>
          : list.length ? <ul className="songs" aria-busy={busy}>{list.map((x) => (
            <li key={x.id}><button type="button" onClick={() => onPick(x)}><Cover src={x.cover} /><span><b>{x.title}</b><small>{x.explicit && <abbr title="Explicit">E</abbr>}{x.artist}</small></span><time>{length(x.seconds)}</time><i aria-hidden="true"><Plus weight="bold" /></i></button></li>))}</ul>
            : <p className="empty" role="status">No songs found for “{text}”. Check the spelling, or upload the file.</p>}
    </section>
  );
}

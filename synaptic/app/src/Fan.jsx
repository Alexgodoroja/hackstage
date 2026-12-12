import { InstagramLogo, Smiley, SmileyBlank, SmileyMeh, SmileySad, TiktokLogo, YoutubeLogo } from '@phosphor-icons/react';
import { MOOD } from '../shared/labels.js';
import { comment } from '../shared/pages.js';
import { country, num } from '../shared/words.js';
import { setAside } from './actions.js';
import { Sheet } from './parts.jsx';
import { useStore } from './state.js';

// One person and what they said: who, where and how it feels.
export const SITE = { TikTok: TiktokLogo, YouTube: YoutubeLogo, Instagram: InstagramLogo };
const FACE = { good: Smiley, mixed: SmileyMeh, neutral: SmileyBlank, bad: SmileySad };
// Filled for happy and mixed, an outline for the rest, so the four differ in shape as well as colour.
const Face = ({ m }) => { const Icon = FACE[m]; return <Icon weight={m === 'good' || m === 'mixed' ? 'fill' : 'bold'} aria-hidden="true" />; };
const tone = (name) => [...name].reduce((n, x) => (n * 31 + x.codePointAt(0)) % 997, 7) % 4;

export function Avatar({ name, site }) { const Site = SITE[site]; return <span className={`avatar t${tone(name)}`} aria-hidden="true">{name[0].toUpperCase()}{Site && <i><Site weight="fill" /></i>}</span>; }
export const Mood = ({ m }) => <span className={`mood is-${m}`}><Face m={m} />{MOOD[m]}</span>;
const Who = ({ c }) => <span className="fan"><Avatar name={c.name} site={c.source} /><span><b>{c.name}</b><small>{c.source}, {country(c.market)}</small></span><Mood m={c.mood} /></span>;

// How many comments feel each way. Tapping one shows only those.
export const Moods = ({ feel, on, onPick }) => (
  <div className="moods" role="group" aria-label="Show only comments that are">{Object.keys(MOOD).map((m) => { const n = feel[m]; return <button type="button" key={m} className={`is-${m}`} aria-pressed={on === m} disabled={!n} onClick={() => onPick(on === m ? null : m)}><Face m={m} /><b>{num(n)}</b><small>{MOOD[m]}</small></button>; })}</div>
);
// The same counts as one thin bar, for lists.
export const MoodBar = ({ feel }) => { const n = (m) => feel[m]; return <span className="moodbar" role="img" aria-label={Object.keys(MOOD).map((m) => `${n(m)} ${MOOD[m].toLowerCase()}`).join(', ')}>{Object.keys(MOOD).map((m) => n(m) > 0 && <i key={m} className={`is-${m}`} style={{ flexGrow: n(m) }} />)}</span>; };

export const Quote = ({ c, off, from, onOpen }) => (
  <button type="button" className={`quote ${off ? 'aside' : ''}`} onClick={onOpen}><Who c={c} /><span className="comment" lang={c.language}>{c.text}</span>{c.english && <span className="english">{c.english}</span>}{(off || from) && <small>{off ? 'Set aside, not counted' : from}</small>}</button>
);
export function CommentSheet({ id, which, onClose }) {
  const { comment: c, title, video, says, aside: off, locked } = comment(useStore(), id, which);
  return (
    <Sheet title="How we read this" onClose={onClose} footer={locked ? null : <button type="button" className="second wide" onClick={() => setAside(id, c.id, !off)}>{off ? 'Count it again' : 'This was read wrong'}</button>}>
      <Who c={c} /><div className="bubble"><p lang={c.language}>{c.text}</p>{c.english && <p className="english">{c.english}</p>}</div>
      <dl><div><dt>Feels</dt><dd>{MOOD[c.mood]}</dd></div><div><dt>What it says</dt><dd>{says}</dd></div><div><dt>Country</dt><dd>{country(c.market)}<small>The test account that showed the video is there.</small></dd></div><div><dt>Video</dt><dd>{video}<small>{title}</small></dd></div></dl>
      {off && <p className="note">Set aside. It's out of every count.</p>}
    </Sheet>
  );
}

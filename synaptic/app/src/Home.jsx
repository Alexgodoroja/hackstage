import { CaretRight, Check, Plus } from '@phosphor-icons/react';
import { STEPS } from '../shared/labels.js';
import { campaign, today } from '../shared/pages.js';
import { num } from '../shared/words.js';
import { deleteCampaign } from './actions.js';
import { useStore } from './state.js';
import { Back, Badge, day, go, Missing, Page } from './parts.jsx';

const COUNT = ['Nothing needs', 'One campaign needs', 'Two campaigns need', 'Three campaigns need', 'Four campaigns need', 'Five campaigns need', 'Six campaigns need'];
const Dots = ({ at }) => <span className="dots" aria-label={`Step ${at + 1} of 6, ${STEPS[at].name}`}>{STEPS.map((s, i) => <i key={s.id} className={i < at ? 'done' : i === at ? 'now' : ''} />)}</span>;
export function Today() {
  const { date, todo, rest, example } = today(useStore()), [top, ...more] = todo;
  if (!top && !rest.length) return <Page title="Nothing here yet" sub="Add a song, a festival or a product to begin."><button type="button" className="main" onClick={() => go('/new')}><Plus weight="bold" />New campaign</button></Page>;
  return (
    <Page className="home">
      <header className="title"><p>{day(date)}</p><h1>{COUNT[todo.length] ?? `${num(todo.length)} campaigns need`} you today</h1></header>
      {top && <button type="button" className="hero" onClick={() => go(`/c/${top.id}`)}><img src={top.art} alt="" /><Badge type={top.brand} /><span className="hero-text"><strong>{top.title}</strong><em>{top.by}</em><span>{top.news}</span><span className="cta">{top.next}<CaretRight weight="bold" /></span></span></button>}
      <ul className="projects">{more.map((c) => <Row key={c.id} c={c} />)}</ul>
      {rest.length > 0 && <section>{todo.length > 0 && <h2 className="section">Nothing to do here</h2>}<ul className="projects">{rest.map((c) => <Row key={c.id} c={c} />)}</ul></section>}
      {example && <p className="note">Example campaigns. The festivals, the song, the film and their pictures are real. Everything else is invented.</p>}
    </Page>
  );
}
const Row = ({ c }) => <li><button type="button" onClick={() => go(`/c/${c.id}`)}><img src={c.art} alt="" /><span><span className="name"><b>{c.title}</b><Badge type={c.brand} /></span><small>{c.by}</small><span className={c.next ? 'next' : 'quiet'}>{c.next ?? c.wait}</span><Dots at={c.step} /></span><CaretRight weight="bold" /></button></li>;

// One campaign: six steps, one after the other. Each answer opens the next.
export function Campaign({ id }) {
  const c = campaign(useStore(), id); if (c.missing) return <Missing up={c.missing} />;
  return (
    <Page className="project">
      <div className="art"><img src={c.still} alt="" /><Back to="/" /></div>
      <header className="title"><h1>{c.title}</h1>{c.by && <p>{c.by}</p>}</header>
      <ol className="path">{c.steps.map((x, i) => (
        <li key={x.id} className={x.is === 'now' ? 'here' : x.is} aria-current={x.is === 'now' ? 'step' : undefined}>
          <span className="mark">{x.is === 'done' ? <Check weight="bold" aria-label="Done" /> : i + 1}</span>
          {x.is === 'now' ? <div><h2>{x.ask}</h2><p>{x.text}</p><button type="button" className="main step" onClick={() => go(x.to)}>{x.button}</button></div>
            : x.is === 'later' ? <p>{x.ask}</p>
              : x.to ? <button type="button" className="slot" onClick={() => go(x.to)}><small>{x.ask}</small><b>{x.title}</b><span>{x.text}</span><i className="open" aria-hidden="true"><CaretRight weight="bold" /></i></button> : <div className="told"><small>{x.ask}</small><b>{x.title}</b><span>{x.text}</span></div>}
        </li>))}</ol>
      {!c.example && <button type="button" className="plain wide" onClick={() => { if (confirm(`Delete ${c.title} and everything in it?`)) { deleteCampaign(id); go('/', true); } }}>Delete this campaign</button>}
    </Page>
  );
}

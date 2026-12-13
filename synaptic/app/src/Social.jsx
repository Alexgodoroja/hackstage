import { useEffect, useMemo, useState } from 'react';
import { Shuffle, Play } from '@phosphor-icons/react';
import { Sheet } from './parts.jsx';
import { library, file, compact, shortlist } from './social.js';
import './social.css';

// The posts of the private bundle, or none without it.
export function usePosts() {
  const [items,setItems] = useState([]);
  useEffect(() => { let live = true; library().then(x => { if (live) setItems(x); }); return () => { live = false; }; }, []);
  return items;
}
// A new sample, as up to six groups: by account, or by what people film.
export function groupsOf(items, countries, site, profiles, brand) {
  const by = new Map();
  for (const x of shortlist(items, countries, site, brand)) {
    const key = profiles ? x.handle : x.format;
    if (!by.has(key)) by.set(key,[]);
    by.get(key).push(x);
  }
  return [...by].slice(0,6);
}

export function PostSheet({ title, posts, onClose }) {
  const [index,next] = useState(0), post = posts[index];
  return <Sheet title={title} onClose={onClose}>
    <div className="source-post">
      <video key={post.id} controls muted autoPlay playsInline loop src={file(post,'.mp4')} poster={file(post)} />
      <div><b>@{post.handle}</b> · {post.platform} · {post.date}</div>
      <p>{['views','likes','comments','shares'].filter(k => post[k]!=null).map(k => post[k].toLocaleString('en')+' '+k).join(' · ')}</p>
      {post.idea && <p className="source-idea"><b>Try this cut</b> {post.idea}</p>}
      <p>{post.caption}</p>
      <a href={post.url} target="_blank" rel="noreferrer">Original post ↗</a>
      {posts.length>1 && <button className="second wide" type="button" onClick={() => next((index+1)%posts.length)}>Next post · {index+1} / {posts.length}</button>}
    </div>
  </Sheet>;
}

export function Social({ reviewed, heading, brand, profiles = false, grid = false, market, site, countries }) {
  const items = usePosts(), [round,refresh] = useState(0), [open,show] = useState(null);
  const [place, setPlace] = useState(null);
  const markets = place || market || countries?.join(',') || '';
  const groups = useMemo(() => {
    if (reviewed) return reviewed.map(id => items.find(x => x.id === id)).filter(Boolean).map(x => [x.format,[x]]);
    return groupsOf(items, markets ? markets.split(',') : [], site, profiles, brand);
  },[items,round,markets,site,profiles,reviewed,brand]);
  if (!groups.length) return null;
  return <section className="social">
    <div className="social-head"><h2>{heading || (profiles ? 'Creator spotlight' : 'Formats in the feed')}</h2>
      {!reviewed && groups.length > 1 && <button type="button" aria-label="Shuffle posts" onClick={() => refresh(n => n+1)}><Shuffle size={18} weight="bold"/> Shuffle</button>}</div>
    {grid && <div className="filter" role="group" aria-label="Post market">{[null, ...new Set(items.map(x => x.market))].map(x =>
      <button key={x || 'all'} type="button" aria-pressed={place===x} onClick={() => setPlace(x)}>{x || 'All'}</button>)}</div>}
    <div className={grid ? 'social-row social-grid' : 'social-row'} key={round+markets+site}>
      {groups.map(([label,posts]) => {
        const x = posts[0];
        return <button type="button" key={label} onClick={() => show({label,posts})}>
          <img loading="lazy" src={file(x)} alt="" />
          <small>{x.platform} · {x.market}</small>
          <span>{profiles && x.avatar && <img src={file(x,'-avatar.jpg')} alt="" />}
          <b>{profiles ? '@'+label : label}</b>
          <em>{profiles && x.followers ? compact(x.followers)+' followers' : posts.length>1 ? posts.length+' posts' : x.views ? compact(x.views)+' views' : compact(x.likes)+' likes'}</em></span>
          <Play className="social-play" weight="fill" /></button>;
      })}
    </div>
    {open && <PostSheet title={profiles ? '@'+open.label : open.label} posts={open.posts} onClose={() => show(null)} />}
  </section>;
}

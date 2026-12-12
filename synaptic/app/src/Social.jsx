import { useEffect, useMemo, useState } from 'react';
import { Shuffle, Play } from '@phosphor-icons/react';
import { Sheet } from './parts.jsx';
import { library, file, compact, sample } from './social.js';
import './social.css';

export function Social({ profiles = false, grid = false, market, site, countries }) {
  const [items,setItems] = useState([]), [round,refresh] = useState(0), [open,show] = useState(null);
  useEffect(() => { let live = true; library().then(x => { if (live) setItems(x); }); return () => { live = false; }; }, []);
  const [place, setPlace] = useState(null);
  const markets = place || market || countries?.join(',') || '';
  const groups = useMemo(() => {
    const picks = sample(items, markets ? markets.split(',') : [], site);
    const by = new Map();
    for (const x of picks) {
      const key = profiles ? x.handle : x.format;
      if (!by.has(key)) by.set(key,[]);
      by.get(key).push(x);
    }
    return [...by].slice(0,6);
  },[items,round,markets,site,profiles]);
  if (!groups.length) return null;
  const post = open?.posts[open.index];
  return <section className="social">
    <div className="social-head"><h2>{profiles ? 'Creator spotlight' : 'Formats in the feed'}</h2>
      <button type="button" aria-label="Shuffle posts" onClick={() => refresh(n => n+1)}><Shuffle size={18} weight="bold"/> Shuffle</button></div>
    {grid && <div className="filter" role="group" aria-label="Post market">{[null, ...new Set(items.map(x => x.market))].map(x =>
      <button key={x || 'all'} type="button" aria-pressed={place===x} onClick={() => setPlace(x)}>{x || 'All'}</button>)}</div>}
    <div className={grid ? 'social-row social-grid' : 'social-row'} key={round+markets+site}>
      {groups.map(([label,posts]) => {
        const x = posts[0];
        return <button type="button" key={label} onClick={() => show({label,posts,index:0})}>
          <img loading="lazy" src={file(x)} alt="" />
          <small>{x.platform} · {x.market}</small>
          <span>{profiles && x.avatar && <img src={file(x,'-avatar.jpg')} alt="" />}
          <b>{profiles ? '@'+label : label}</b>
          <em>{profiles && x.followers ? compact(x.followers)+' followers' : posts.length>1 ? posts.length+' posts' : x.views ? compact(x.views)+' views' : compact(x.likes)+' likes'}</em></span>
          <Play className="social-play" weight="fill" /></button>;
      })}
    </div>
    {post && <Sheet title={profiles ? '@'+open.label : open.label} onClose={() => show(null)}>
      <div className="source-post">
        <video key={post.id} controls muted autoPlay playsInline loop src={file(post,'.mp4')} poster={file(post)} />
        <div><b>@{post.handle}</b> · {post.platform} · {post.date}</div>
        <p>{['views','likes','comments','shares'].filter(k => post[k]!=null).map(k => post[k].toLocaleString('en')+' '+k).join(' · ')}</p>
        <p>{post.caption}</p>
        <a href={post.url} target="_blank" rel="noreferrer">Original post ↗</a>
        {open.posts.length>1 && <button className="second wide" type="button" onClick={() => show({...open,index:(open.index+1)%open.posts.length})}>Next post · {open.index+1} / {open.posts.length}</button>}
      </div>
    </Sheet>}
  </section>;
}

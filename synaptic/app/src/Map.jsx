import { useEffect, useMemo, useRef } from 'react';
import { geoMercator, geoPath } from 'd3-geo';
import world from '../shared/map.json';
import { country } from '../shared/words.js';

const W = 350;
// Draws only the countries it is given, and zooms until they fill the space.
// places: [{ id, value, share (0 to 1), hot, signal }]. `signal` marks the one that stands out. With `on`, only that country is left.
export function WorldMap({ places, on, onPick, height = 230, label }) {
  const ids = places.map((p) => p.id).join(), base = useMemo(() => layout(ids.split(','), height), [ids, height]), alone = on && fit([on], [26, 22, W - 26, height - 22]);
  const shown = spread(places.filter((p) => !on || p.id === on).map((p) => {
    const b = on ? { projection: alone, box: geoPath(alone).bounds(world[p.id].geometry) } : base[p.id], [[, top], [, bottom]] = b.box, [x, y] = b.projection(world[p.id].at), w = Math.max(country(p.id).length * 7.2, String(p.value || '').length * 10) + 8, h = p.value ? 37 : 18;
    return { ...p, w, h, x: Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, x)), y: bottom - top < h * 0.8 ? bottom + h / 2 + 1 : y };
  }), height);
  // A tap picks the country or label under it, or the closest one, since some are tiny.
  const tap = (e) => {
    if (on) return onPick(null);
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * height;
    const gap = ([[x0, y0], [x1, y1]]) => Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)), near = places.map((p) => [gap(base[p.id].box), p.id]).sort((a, b) => a[0] - b[0])[0];
    const id = e.target.closest('[data-id]')?.dataset.id ?? (near[0] < 28 ? near[1] : null); if (id) onPick(id);
  };
  return (
    <figure className={`map ${onPick ? 'live' : ''}`} style={{ aspectRatio: `${W} / ${height}` }} aria-label={label} onClick={onPick && tap}>
      <svg viewBox={`0 0 ${W} ${height}`} aria-hidden="true">{places.map((p) => {
        const { projection, d } = base[p.id], k = on === p.id ? alone.scale() / projection.scale() : 1, [x0, y0] = projection.translate(), [x1, y1] = on === p.id ? alone.translate() : [x0, y0];
        return <path key={p.id} data-id={p.id} d={d} className={`${p.hot ? 'hot' : ''} ${on && on !== p.id ? 'gone' : ''}`} style={{ transform: `translate(${x1 - k * x0}px, ${y1 - k * y0}px) scale(${k})`, ...(p.share === undefined ? {} : { fill: p.value ? `color-mix(in oklab, var(--data) ${Math.round(30 + p.share * 70)}%, var(--land))` : 'var(--land)' }) }} />; })}</svg>
      {shown.map((p) => <div key={p.id} className={`place ${p.value === 0 ? 'none' : ''}`} style={{ left: `${(p.x / W) * 100}%`, top: `${(p.y / height) * 100}%` }}>{p.value > 0 && <b data-id={p.id} className={p.signal ? 'signal' : ''}>{p.value}</b>}<span data-id={p.id}>{country(p.id)}</span></div>)}
    </figure>
  );
}

// The map with the same choice as a row of buttons, for small countries and for keyboards.
export function CountryFilter({ places, all, on, onPick, height: h, label }) {
  const height = places.length > 4 ? h + 50 : h;
  const row = useRef(null), most = Math.max(1, ...places.map((x) => x.value)), many = places.length > 1;
  useEffect(() => { const b = row.current?.querySelector('[aria-pressed=true]'); if (b) row.current.scrollTo({ left: b.offsetLeft - row.current.offsetLeft - (row.current.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); }, [on]);
  return (
    <div className="where"><WorldMap places={places.map((x) => ({ ...x, share: x.value / most }))} on={many ? on : null} onPick={many ? onPick : undefined} height={height} label={label} />
      {many && <div className="filter" role="group" aria-label="Show only" ref={row}>{[{ id: null, value: all }, ...[...places].sort((a, b) => b.value - a.value)].map((x) => <button type="button" key={x.id ?? 'all'} aria-pressed={(on ?? null) === x.id} onClick={() => onPick(on === x.id ? null : x.id)}>{x.id ? country(x.id) : 'All'}<small>{x.value}</small></button>)}</div>}</div>
  );
}

const fit = (ids, [x0, y0, x1, y1]) => geoMercator().fitExtent([[x0, y0], [x1, y1]], { type: 'GeometryCollection', geometries: ids.map((id) => world[id].geometry) });
function layout(ids, height) {
  const projection = fit(ids, [30, 20, W - 30, height - 40]), path = geoPath(projection);
  return Object.fromEntries(ids.map((id) => [id, { projection, d: path(world[id].geometry), box: path.bounds(world[id].geometry) }]));
}
// Moves labels apart when countries are close together, and keeps them inside the map.
function spread(list, height) {
  const all = list.map((p) => ({ ...p }));
  for (let n = 0, moved = true; moved && n < 200; n++) {
    moved = false;
    for (const a of all) for (const b of all) if (a.id < b.id && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2) {
      // Small overlaps at the side are solved sideways, the rest up and down.
      const dx = (a.w + b.w) / 2 - Math.abs(a.x - b.x), dy = (a.h + b.h) / 2 - Math.abs(a.y - b.y), side = dx < dy * 1.4, k = side ? 'x' : 'y', d = a[k] <= b[k] ? -1 : 1; a[k] += d; b[k] -= d; moved = true;
    }
    for (const p of all) { p.x = Math.min(W - p.w / 2 - 4, Math.max(p.w / 2 + 4, p.x)); p.y = Math.min(height - p.h / 2 - 3, Math.max(p.h / 2 + 3, p.y)); }
  }
  return all;
}

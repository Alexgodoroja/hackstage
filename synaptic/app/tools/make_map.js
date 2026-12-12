// Cuts the countries the app knows out of Natural Earth (public domain) and
// keeps only their main land, so a map of Spain isn't stretched to the Canaries.
//   node tools/make_map.js
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { geoArea, geoDistance, geoCentroid } from 'd3-geo';
import { feature } from 'topojson-client';

const world = createRequire(import.meta.url)('world-atlas/countries-50m.json');
const NAMES = { UK: 'United Kingdom', ES: 'Spain', RO: 'Romania', IT: 'Italy', BG: 'Bulgaria', HU: 'Hungary', FR: 'France', DE: 'Germany', IE: 'Ireland', NL: 'Netherlands', PL: 'Poland', MD: 'Moldova', PT: 'Portugal', AT: 'Austria', CZ: 'Czechia', RS: 'Serbia', GR: 'Greece' };
const all = feature(world, world.objects.countries).features, out = {};
for (const [id, name] of Object.entries(NAMES)) {
  const f = all.find((x) => x.properties.name === name); if (!f) throw new Error(name);
  const parts = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).map((c) => ({ c, g: { type: 'Polygon', coordinates: c } })).map((p) => ({ ...p, area: geoArea(p.g), at: geoCentroid(p.g) })).sort((a, b) => b.area - a.area);
  const main = parts[0], keep = parts.filter((p) => p.area > main.area * 0.002 && geoDistance(p.at, main.at) < 0.2);
  out[id] = { at: main.at.map((n) => +n.toFixed(2)), geometry: { type: 'MultiPolygon', coordinates: keep.map((p) => p.c.map((ring) => ring.map((q) => q.map((n) => +n.toFixed(2))))) } };
}
writeFileSync(new URL('../shared/map.json', import.meta.url), JSON.stringify(out));
console.log(Object.entries(out).map(([k, v]) => `${k}:${v.geometry.coordinates.length}`).join(' '));

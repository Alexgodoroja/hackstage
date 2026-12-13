import { randomBytes } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, stat } from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { BRANDS, COUNTRY } from '../shared/labels.js';
import { connect } from './adapters/index.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.PORT) || 4400, HOST = process.env.HOST || '127.0.0.1';
// The public link sets both: DATA keeps its uploads apart from the ones on this computer, ROOM (in MB) is how much they may fill.
const DATA = process.env.DATA || ROOT, ROOM = Number(process.env.ROOM) || Infinity;
const DIRS = { media: path.join(ROOT, 'media'), uploads: path.join(DATA, '.data'), clips: path.join(DATA, '.clips'), dist: path.join(ROOT, 'dist') };
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.mp4': 'video/mp4', '.m4a': 'audio/mp4', '.jpg': 'image/jpeg', '.json': 'application/json', '.woff2': 'font/woff2', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const MB = 2 ** 20, LIMIT = { song: 100 * MB, image: 20 * MB, video: 300 * MB };
await mkdir(DIRS.uploads, { recursive: true });
const services = await connect(DIRS), { armatune } = services;

function fail(status, message) { throw Object.assign(new Error(message), { status }); }
const isId = (v) => /^[0-9a-f]{12}$/.test(v);
// "night-drive" is our own footage, "img:…" and "vid:…" are uploads.
function footageFile(ref) {
  const [kind, id] = String(ref).split(':');
  const file = id === undefined ? /^[a-z-]+$/.test(kind) && path.join(DIRS.media, kind.startsWith('nibiru-') ? 'wall' : 'footage', `${kind}.mp4`) : isId(id) && path.join(DIRS.uploads, `${id}.${kind === 'vid' ? 'mp4' : 'jpg'}`);
  return file && existsSync(file) ? file : fail(400, "That video isn't here any more.");
}

async function room() {
  if (ROOM === Infinity) return; let used = 0;
  for (const dir of [DIRS.uploads, DIRS.clips]) for (const f of await readdir(dir).catch(() => [])) used += (await stat(path.join(dir, f)).catch(() => null))?.size ?? 0;
  if (used > ROOM * MB) fail(507, 'This demo is full. Try it with one of the examples.');
}

// What the screens read, one line for each question. The answers come from the adapters.
const words = (q, k, ok, most = 20) => { const all = (q.get(k) ?? '').split(',').filter(Boolean); return all.length <= most && all.every(ok) ? all : fail(400, `Check "${k}".`); };
const isName = (v) => typeof v === 'string' && /^[\w-]{1,60}$/.test(v), places = (q) => words(q, 'countries', (x) => Object.hasOwn(COUNTRY, x)), needs = (list) => (list.length ? list : fail(400, 'Something is missing.'));
const about = (q) => ({ id: needs(words(q, 'id', isName, 1))[0], brand: needs(words(q, 'brand', (x) => Object.hasOwn(BRANDS, x), 1))[0], countries: needs(places(q)) }), whole = (q, k, max) => { const n = Number(q.get(k)); return Number.isInteger(n) && n >= 0 && n <= max ? n : fail(400, `Check "${k}".`); };
const reads = {
  sources: async () => services.sources,
  library: () => armatune.library(),
  examples: () => services.campaigns.examples(),
  trends: (q) => services.trends.list({ ids: words(q, 'ids', isName, 200) }),
  creators: (q) => services.creators.list({ countries: places(q), ids: words(q, 'ids', isName, 200) }),
  scan: (q) => services.creators.scan({ countries: needs(places(q)), count: whole(q, 'count', 200), except: words(q, 'except', (x) => /^[\w.-]{1,60}$/.test(x)) }),
  answers: (q) => services.creators.answers({ asked: words(q, 'asked', (x) => /^[\w-]+:[\w-]+$/.test(x), 200).map((x) => ({ trend: x.split(':')[0], who: x.split(':')[1] })) }),
  results: (q) => services.tests.results(testIn(q)),
  clips: (q) => services.clips.read(about(q)),
  songs: (q) => { const text = (q.get('text') ?? '').trim(); return text.length <= 80 ? services.songs.search({ text }) : fail(400, 'That search is too long.'); },
};

const asQuery = (b) => new URLSearchParams(Object.entries(b).map(([k, v]) => [k, String(v)]));
const testIn = (q) => ({ ...about(q), round: whole(q, 'round', 999), trends: needs(words(q, 'trends', isName)) });

const routes = {
  async test(req) {
    const b = await body(req), test = testIn(asQuery(b)), clips = Object.fromEntries(test.trends.map((t) => [t, /^[0-9a-f]{14}$/.test(b.clips?.[t]) ? b.clips[t] : fail(400, 'One of the videos is missing.')]));
    await services.tests.start({ ...test, clips }); return {};
  },
  async proposals(req) {
    const b = await body(req, 100000), list = (Array.isArray(b.proposals) ? b.proposals : []).map((x) => (isName(x?.trend) && isName(x?.who) && typeof x?.text === 'string' && x.text.trim() ? { trend: x.trend, who: x.who, text: x.text.slice(0, 1200) } : fail(400, 'Check the proposals.')));
    if (!list.length || list.length > 50) fail(400, 'Choose at least one creator.'); await services.creators.send({ campaign: about(asQuery(b)), proposals: list }); return {};
  },
  async upload(req, q) {
    const kind = q.get('kind'), id = randomBytes(6).toString('hex'), tmp = path.join(DIRS.uploads, `${id}.upload`); let size = 0;
    if (!Object.hasOwn(LIMIT, kind)) fail(400, 'Unknown kind of file.'); await room();
    const limit = new Transform({ transform(chunk, _, next) { size += chunk.length; next(size > LIMIT[kind] ? Object.assign(new Error(`That file is too big. The limit is ${LIMIT[kind] / MB} MB.`), { status: 413 }) : null, chunk); } });
    try {
      await pipeline(req, limit, createWriteStream(tmp)); if (!size) fail(400, 'That file is empty.');
      return kind === 'song' ? await armatune.addSong(tmp, id) : await armatune.addFootage(tmp, id, kind);
    } catch (e) { for (const x of ['m4a', 'jpg', 'mp4']) await rm(path.join(DIRS.uploads, `${id}.${x}`), { force: true }); throw e; } finally { await rm(tmp, { force: true }); }
  },
  async clip(req) {
    await room(); const b = await body(req), audio = b.song ? isId(b.song) && path.join(DIRS.uploads, `${b.song}.m4a`) : path.join(DIRS.media, 'track.m4a');
    if (!audio || !existsSync(audio)) fail(400, "The song isn't here any more.");
    const lines = (Array.isArray(b.lines) ? b.lines : []).slice(0, 5).map((l) => ({ from: Number(l?.from) || 0, to: Number(l?.to) || 15, words: String(l?.words ?? '').slice(0, 90) })).filter((l) => l.words.trim());
    if (!lines.length) fail(400, 'Add some words to the video first.');
    const id = await armatune.makeClip({ footage: footageFile(b.footage), audio, start: Math.max(0, Math.min(900, Number(b.start) || 0)), lines, label: b.label ? String(b.label).slice(0, 60) : null });
    return { id, url: `/clips/${id}.mp4` };
  },
  async forget(req) {
    const { ids, clips } = await body(req);
    for (const id of Array.isArray(ids) ? ids.filter(isId) : []) for (const x of ['m4a', 'jpg', 'mp4']) await rm(path.join(DIRS.uploads, `${id}.${x}`), { force: true });
    for (const id of Array.isArray(clips) ? clips.filter((c) => /^[0-9a-f]{14}$/.test(c)) : []) await rm(path.join(DIRS.clips, `${id}.mp4`), { force: true });
    return {};
  },
};

async function body(req, most = 20000) {
  let s = ''; for await (const chunk of req) { s += chunk; if (s.length > most) fail(413, 'Too much data.'); }
  try { const v = JSON.parse(s || '{}'); return v && typeof v === 'object' ? v : {}; } catch { return fail(400, 'That is not valid JSON.'); }
}

// The app's own code goes out compressed, about a third of its size. Each file is compressed once.
const small = new Map(), compress = (file, { mtimeMs }) => { const key = `${file} ${mtimeMs}`; if (!small.has(key)) small.set(key, readFile(file).then((x) => promisify(gzip)(x, { level: 9 }))); return small.get(key); };

async function sendFile(req, res, dir, rel, cache) {
  const file = path.resolve(dir, rel); if (!file.startsWith(dir + path.sep)) fail(404, 'Not found.');
  const info = await stat(file).catch(() => null); if (!info?.isFile() || !TYPES[path.extname(file)]) fail(404, 'Not found.');
  const headers = { 'content-type': TYPES[path.extname(file)], 'accept-ranges': 'bytes', 'cache-control': cache, 'x-content-type-options': 'nosniff' }, m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (dir === DIRS.dist && /\.(js|css|html)$/.test(file) && !m) {
    headers.vary = 'accept-encoding';
    if (/\bgzip\b/.test(req.headers['accept-encoding'] ?? '')) { const body = await compress(file, info); res.writeHead(200, { ...headers, 'accept-ranges': 'none', 'content-encoding': 'gzip', 'content-length': body.length }); return res.end(req.method === 'HEAD' ? undefined : body); }
  }
  let start = 0, end = info.size - 1, code = 200;
  if (m && (m[1] || m[2])) {
    if (m[1]) { start = +m[1]; if (m[2]) end = Math.min(end, +m[2]); } else start = Math.max(0, info.size - +m[2]);
    if (start > end) { res.writeHead(416, { 'content-range': `bytes */${info.size}` }); return res.end(); }
    code = 206; headers['content-range'] = `bytes ${start}-${end}/${info.size}`;
  }
  res.writeHead(code, { ...headers, 'content-length': end - start + 1 }); if (req.method === 'HEAD') return res.end();
  createReadStream(file, { start, end }).on('error', () => res.destroy()).pipe(res);
}

const server = http.createServer(async (req, res) => {
  const json = (code, v) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(v)); };
  try {
    const url = new URL(req.url, 'http://local'), name = decodeURIComponent(url.pathname);
    if (name.startsWith('/api/')) {
      const route = name.slice(5); if (req.method === 'GET' && Object.hasOwn(reads, route)) return json(200, await reads[route](url.searchParams));
      if (!Object.hasOwn(routes, route)) fail(404, 'Not found.'); if (req.method !== 'POST') fail(405, 'Not allowed.');
      // Other sites can't set this header, so they can't send files or changes here.
      if (req.headers['x-synaptic'] !== '1') fail(403, 'Open the app to do this.');
      return json(200, await routes[route](req, url.searchParams));
    }
    if (!['GET', 'HEAD'].includes(req.method)) fail(405, 'Not allowed.');
    if (name === '/media/source.mp3') fail(404, 'Not found.');
    for (const k of ['media', 'clips', 'uploads']) if (name.startsWith(`/${k}/`)) return await sendFile(req, res, DIRS[k], name.slice(k.length + 2), 'max-age=3600');
    if (name.startsWith('/assets/')) return await sendFile(req, res, DIRS.dist, name.slice(1), 'max-age=31536000, immutable');
    if (/^\/[\w-]+\.(js|png|webmanifest)$/.test(name)) return await sendFile(req, res, DIRS.dist, name.slice(1), 'no-cache');
    return await sendFile(req, res, DIRS.dist, 'index.html', 'no-cache');
  } catch (e) {
    const code = e.status ?? (e instanceof URIError ? 400 : 500); if (code === 500 && e.code !== 'ERR_STREAM_PREMATURE_CLOSE') console.error(e);
    if (res.destroyed) return; if (!res.headersSent) json(code, { error: code === 500 ? 'Something went wrong. Please try again.' : e.message }); else res.destroy();
  }
});
server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is in use. Try PORT=4401 npm start` : e.message); process.exit(1); });
server.listen(PORT, HOST, () => console.log(`Synaptic is running at http://localhost:${PORT}`));

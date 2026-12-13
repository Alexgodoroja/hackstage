// Stands in for ArmaTune: understands a song, prepares footage and makes the
// finished video, all with ffmpeg on this computer. Its library has the scenes a video can
// use, and the song that plays when a campaign has none.
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { link, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { CLIP, listen } from './listen.js';
import { treatments } from '../../shared/nibiru.js';
import { mock } from './mock.js';

const W = 540, H = 960, RATE = 8000;
const FONT = createRequire(import.meta.url).resolve('@fontsource-variable/schibsted-grotesk/package.json').replace('package.json', 'files/');
for (const f of ['latin', 'latin-ext']) GlobalFonts.registerFromPath(`${FONT}schibsted-grotesk-${f}-wght-normal.woff2`, `Clip ${f}`);
// Uploads can be anything, so only real media containers are opened, never playlists.
const SAFE = ['-protocol_whitelist', 'file', '-format_whitelist', 'mp3,wav,flac,ogg,aiff,aac,mov,mp4,m4a,3gp,3g2,mj2,matroska,webm,image2,png_pipe,jpeg_pipe,webp_pipe,jpeg,png'];

class MediaError extends Error { constructor(m) { super(m); this.status = 400; } }
function run(bin, args, collect) {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, args, { stdio: ['ignore', collect ? 'pipe' : 'ignore', 'pipe'] }), out = []; let err = '';
    p.stdout?.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => { err = (err + d).slice(-800); });
    p.on('error', (e) => reject(e.code === 'ENOENT' ? new MediaError('ffmpeg is not installed on this computer.') : e));
    p.on('close', (code) => (code === 0 ? resolve(Buffer.concat(out)) : reject(new Error(err || `${bin} stopped with code ${code}`))));
  });
}
const ff = (args, collect) => run('ffmpeg', ['-nostdin', '-y', '-v', 'error', ...args], collect);
const probe = async (file) => { try { return JSON.parse(await run('ffprobe', ['-v', 'error', ...SAFE, '-show_entries', 'format=duration:format_tags=title,artist:stream=codec_type,codec_name', '-of', 'json', file], true)); } catch (e) { if (e instanceof MediaError) throw e; return { streams: [], format: {} }; } };
const tagOf = (tags = {}, k) => String(Object.entries(tags).find(([n]) => n.toLowerCase() === k)?.[1] ?? '').trim().slice(0, 80);

// An original eight-bar house loop for checkouts without a licensed backing track.
async function demoTrack(media, duration) {
  const rate = 32000, beat = 60 / 117.1, tau = 2 * Math.PI;
  const samples = new Int16Array(Math.round(32 * beat * rate));
  const wave = (hz, t) => Math.sin(tau * hz * t);
  const chords = [[110, 261.63, 329.63, 392], [87.31, 220, 261.63, 329.63],
    [130.81, 246.94, 329.63, 392], [98, 220, 293.66, 392]];
  let noise = 17;
  for (let i = 0; i < samples.length; i++) {
    const pos = i / rate / beat, t = (pos % 1) * beat, off = t - beat / 2;
    const chord = chords[Math.floor(pos / 8)];
    noise = (noise * 16807) % 2147483647;
    const hiss = noise / 1073741824 - 1;
    const kick = .54 * Math.sin(tau * (51*t + 1.8*(1-Math.exp(-45*t)))) * Math.exp(-10*t);
    const clap = Math.floor(pos)%2 ? .18*hiss*Math.exp(-19*t) : 0;
    const bass = .32*wave(chord[0]/2,t)*Math.sin(Math.PI*t/beat);
    const stab = off < 0 ? 0 : (.14*hiss*Math.exp(-45*off) +
      chord.slice(1).reduce((s,hz) => s+.08*wave(hz,off),0)*Math.exp(-10*off));
    const u = (pos % .5)*beat;
    const lead = .11*wave(2*chord[[1,3,2,1,2,3,1,2][Math.floor(pos*2)%8]],u)*Math.exp(-15*u);
    samples[i] = Math.round(30000*Math.tanh(kick+clap+bass+stab+lead));
  }
  const raw = path.join(media, '.loop-'+process.pid+'.pcm'), out = raw+'.m4a';
  try {
    await writeFile(raw, samples);
    await ff(['-stream_loop','-1','-f','s16le','-ar',String(rate),'-ac','1','-i',raw,'-t',String(duration),'-c:a','aac','-b:a','112k','-movflags','+faststart',out]);
    await link(out,path.join(media,'track.m4a')).catch(e => { if (e.code !== 'EEXIST') throw e; });
  } finally { await Promise.all([raw,out].map(f => rm(f,{force:true}))); }
}

export default function armatune({ uploads, clips, media }) {
  // A song with no cover gets one drawn from its own sound, with the part we would use in orange.
  async function drawCover(file, { peaks, moments: [best], duration }) {
    const c = createCanvas(900, 900), g = c.getContext('2d'); g.fillStyle = '#233832'; g.fillRect(0, 0, 900, 900);
    const n = 30, w = 700 / n, one = duration / n;
    for (let i = 0; i < n; i++) { const v = Math.max(...peaks.slice(i * 6, i * 6 + 6)), h = 24 + v * 400, at = i * one; g.fillStyle = at + one > best.start && at < best.start + CLIP ? '#F26841' : '#A0B1A9'; g.beginPath(); g.roundRect(100 + i * w, 450 - h / 2, w * 0.56, h, 7); g.fill(); }
    await writeFile(file, c.toBuffer('image/jpeg'));
  }

  async function addSong(src, id) {
    const info = await probe(src), seconds = Number(info.format?.duration);
    if (!info.streams.some((s) => s.codec_type === 'audio')) throw new MediaError("That file isn't a song we can open. Try MP3, WAV, M4A or FLAC.");
    if (seconds < CLIP) throw new MediaError('The song needs to be at least 15 seconds long.');
    if (seconds > 900) throw new MediaError('The song needs to be under 15 minutes.');
    const raw = await ff([...SAFE, '-i', src, '-map', '0:a:0', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], true);
    const track = listen(new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~3))), RATE);
    await ff([...SAFE, '-i', src, '-map', '0:a:0', '-map_metadata', '-1', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', path.join(uploads, `${id}.m4a`)]);
    const cover = path.join(uploads, `${id}.jpg`);
    if (info.streams.some((s) => s.codec_type === 'video')) await ff([...SAFE, '-i', src, '-map', '0:v:0', '-frames:v', '1', '-vf', 'scale=900:900:force_original_aspect_ratio=increase,crop=900:900', '-update', '1', cover]).catch(() => {});
    if (!existsSync(cover)) await drawCover(cover, track);
    return { id, track, title: tagOf(info.format.tags, 'title'), artist: tagOf(info.format.tags, 'artist') };
  }

  async function addFootage(src, id, kind) {
    const info = await probe(src);
    if (!info.streams.some((s) => s.codec_type === 'video')) throw new MediaError(kind === 'image' ? "That file isn't a picture we can open. Try JPG or PNG." : "That file isn't a video we can open. Try MP4 or MOV.");
    if (kind === 'image') await ff([...SAFE, '-i', src, '-frames:v', '1', '-vf', 'scale=900:900:force_original_aspect_ratio=increase,crop=900:900', '-update', '1', path.join(uploads, `${id}.jpg`)]);
    else {
      const mp4 = path.join(uploads, `${id}.mp4`);
      await ff([...SAFE, '-i', src, '-t', String(CLIP), '-an', '-map_metadata', '-1', '-vf', `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=24`, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
      await ff(['-i', mp4, '-frames:v', '1', '-update', '1', path.join(uploads, `${id}.jpg`)]);
    }
    return { id };
  }

  function drawWords(text, label) {
    const c = createCanvas(W, H), g = c.getContext('2d'), font = '"Clip latin", "Clip latin-ext", "Helvetica Neue", "Arial"';
    const shade = g.createLinearGradient(0, 0, 0, 500); shade.addColorStop(0, 'rgba(8,9,10,.62)'); shade.addColorStop(0.6, 'rgba(8,9,10,.45)'); shade.addColorStop(1, 'rgba(8,9,10,0)'); g.fillStyle = shade; g.fillRect(0, 0, W, 500);
    g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.75)'; g.shadowBlur = 14; g.shadowOffsetY = 2;
    if (label) { g.font = `600 22px ${font}`; g.textAlign = 'left'; g.fillText(label, 34, 120, W - 68); }
    g.font = `700 44px ${font}`; g.textAlign = 'center'; const rows = []; let row = '';
    for (const word of text.split(/\s+/)) { const next = `${row} ${word}`.trim(); if (row && g.measureText(next).width > W - 110) { rows.push(row); row = word; } else row = next; }
    rows.push(row); rows.slice(0, 5).forEach((r, i) => g.fillText(r, W / 2, 206 + i * 54, W - 50));
    return c.toBuffer('image/png');
  }

  // The finished video: footage, the chosen part of the song, the words and the label.
  // Asking twice for the same video, for example after a reload, waits for the first one.
  const making = new Map();
  async function makeClip(spec) {
    const id = createHash('sha1').update(JSON.stringify({ v: 4, ...spec })).digest('hex').slice(0, 14), out = path.join(clips, `${id}.mp4`);
    if (existsSync(out)) return id;
    if (!making.has(id)) making.set(id, render(id, out, spec).finally(() => making.delete(id)));
    return making.get(id);
  }
  async function render(id, out, { footage, audio, start, lines, label }) {
    await mkdir(clips, { recursive: true });
    const pngs = await Promise.all(lines.map(async (l, i) => { const f = path.join(clips, `${id}-${i}.png`); await writeFile(f, drawWords(l.words, label)); return f; })), tmp = path.join(clips, `${id}.part`);
    try {
      const still = footage.endsWith('.jpg');
      const chain = lines.map((l, i) => `[v${i}][${i + 2}:v]overlay=enable='between(t,${l.from},${l.to - 0.01})'[v${i + 1}]`).join(';');
      await ff([...(still ? ['-loop', '1'] : ['-stream_loop', '-1']), '-i', footage, '-ss', String(start), '-t', String(CLIP), '-i', audio, ...pngs.flatMap((f) => ['-i', f]),
        '-filter_complex', `[0:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},fps=24[v0];${chain};[1:a]afade=t=in:d=0.04,afade=t=out:st=${CLIP - 0.6}:d=0.6[a]`,
        '-map', `[v${lines.length}]`, '-map', '[a]', '-t', String(CLIP), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-f', 'mp4', tmp]);
      await rename(tmp, out);
    } finally { await Promise.all([...pngs, tmp].map((f) => rm(f, { force: true }))); }
    return id;
  }
  let preparing;
  const library = async () => {
    const track = mock('track');
    if (media && !existsSync(path.join(media, 'track.m4a'))) {
      preparing ??= demoTrack(media, track.duration).finally(() => { preparing = null; });
      await preparing;
    }
    const venues = Object.values(treatments).filter(x => media && ['jpg','mp4'].every(ext =>
      existsSync(path.join(media,'wall',x.source+'.'+ext)))).map(x => ({
        id:x.source, name:x.name, still:'/media/wall/'+x.source+'.jpg', video:'/media/wall/'+x.source+'.mp4'
      }));
    return { scenes: [...mock('scenes'), ...venues], track };
  };
  return { addSong, addFootage, makeClip, library };
}

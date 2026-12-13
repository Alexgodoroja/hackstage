// The creator search, from mockup/campaign.html: the list flicks past and stops twice to pick
// up to eight creators, their clips fill a wall and are read one by one, and the three best turn into
// the clip to make. Same steps as the mockup. Runs on a stage 390 wide and at least 760 high.
// To stay smooth, whole layers move and fade, never many rows at once, and the list passes less than half a row per frame.
const ROWH = 56;
const STOPS = [[20, [1, 4, 6, 9]], [43, [2, 3, 7, 10]]]; // the row on top at each stop, and the rows picked there
const EASE = 'cubic-bezier(.23,1,.32,1)', POP = 'cubic-bezier(.34,1.56,.64,1)', FLICK = 'cubic-bezier(.3,.15,.15,1)';
const CHECK = '<svg viewBox="0 0 12 12"><path d="M2.6 6.4 5 8.7l4.4-5.3"/></svg>';
const outCubic = (t) => 1 - (1 - t) ** 3;
export const ROWS = 61, SLOTS = STOPS.flatMap(([top, ks]) => ks.map((k) => top + k)); // where the picks sit in the list

let ac; // a short tick, and a tap on phones that vibrate, at each pick; sound needs a tap first
export function wake() { const AC = window.AudioContext || window.webkitAudioContext; if (AC && navigator.userActivation?.hasBeenActive !== false) { ac ??= new AC(); ac.resume().catch(() => {}); } }
const blip = (f, d = 0.07) => {
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(8); if (ac?.state !== 'running') return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = f; g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + d);
};

// S: the stage. rows: what the list shows, with the picks at SLOTS. picks: the eight, in order.
// wall: twelve clips, `views` marks the three that are kept. film: those three side by side, or null. brief: the clip to make, in three parts.
// Returns stop() and skip(); skip jumps to the finished picture. onReady runs when it is there.
export function play(S, { height, title, art, rows, picks, total, film: joined, wall, brief, example, to, button, quick, onReady }) {
  const dockY = `0 ${height - 58}px`; let live = true, fast = quick; const gone = Symbol('gone'), waiting = new Set();
  const ok = async (p) => { const v = await p; if (!live) throw gone; return v; };
  const W = (ms) => ok(fast ? null : new Promise((r) => { const done = () => { clearTimeout(t); waiting.delete(done); r(); }, t = setTimeout(done, ms); waiting.add(done); }));
  const tw = (ms, fn, ease = (t) => t) => ok(new Promise((r) => { const t0 = performance.now(); (function f() { if (!live) return r(); const t = fast ? 1 : Math.min(1, (performance.now() - t0) / ms); fn(ease(t)); t < 1 ? requestAnimationFrame(f) : r(); })(); }));
  const an = (el, kf, ms, o = {}) => el.animate(kf, { duration: ms, fill: 'both', easing: EASE, ...o, ...(fast && { duration: 0, delay: 0 }) }).finished.catch(() => {});
  const tick = (...a) => fast || blip(...a);
  const nKept = wall.filter(c => c.views).length;
  const BX = [18, 142, 266].map(x => x + (3-nKept)*62);
  const real = !!wall[0].video, digits = real ? 0 : 1;
  const metric = real ? 'comments' : 'shares / 1K views';
  const av = (x) => `<i class="av tone${x.tone}${x.ring ? ' ring' : ''}">${x.avatar ? `<img src="${x.avatar}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` : ''}<i class="ck">${CHECK}</i></i>`;

  S.innerHTML = `<div class="scan"><div class="col">${rows.map((r, i) => `<div class="row" style="--i:${i}">${av(r)}<span><b>@${r.handle}</b><small>${r.line}</small></span><em>${r.fans}</em></div>`).join('')}</div></div>
 <div class="layer"></div>
 <div class="hd"><button type="button" class="bk" data-back aria-label="Back"><svg viewBox="0 0 12 20"><path d="M10 2 2 10l8 8"/></svg></button><img class="ic" alt=""><b></b><span class="st" role="status"><span class="shim">Scanning creators</span><em aria-live="off">0</em></span><button type="button" class="skip" data-skip aria-label="Skip to the end"><svg viewBox="0 0 20 16"><path d="m3 3 5 5-5 5M11 3l5 5-5 5"/></svg></button><i class="bar"><i></i></i></div>`;
  const q = (s) => S.querySelector(s), layer = q('.layer'), st = q('.st'), barEl = q('.bar i'); q('.hd > b').textContent = title; q('.hd .ic').src = art;
  const pictures = Promise.all(wall.map((c) => { const i = new Image(); i.src = c.picture; return i.decode().catch(() => {}); }));
  const add = (html, into = layer) => { into.insertAdjacentHTML('beforeend', html); return into.lastElementChild; };
  const rise = (el, o = {}) => an(el, { opacity: [0, 1], transform: ['translateY(12px)', 'none'] }, 420, o);
  const bar = (p, s = 1) => { barEl.style.transitionDuration = `${s}s`; barEl.style.transform = `scaleX(${p})`; };
  const status = async (t, n = '', shim = true) => {
    await an(st, { opacity: [1, 0], transform: ['none', 'translateY(-5px)'], filter: ['blur(0)', 'blur(3px)'] }, 140, { easing: 'ease-in' }); if (!live) return;
    st.firstElementChild.textContent = t; st.firstElementChild.className = shim ? 'shim' : ''; st.lastElementChild.textContent = n;
    an(st, { opacity: [0, 1], transform: ['translateY(5px)', 'none'], filter: ['blur(3px)', 'blur(0)'] }, 240);
  };
  const count = (n) => Math.round(n).toLocaleString('en');
  // The three kept clips are one film behind their cards, so the page stays smooth. It loads after the pictures.
  const film = quick || !joined ? null : add('<video class="film" muted loop playsinline preload="auto"></video>'); if (film) film.muted = true;
  pictures.then(() => { if (film && live) film.src = joined; });
  let loop;

  async function run() {
    // 1-2. the blank page fills from the top and flicks through the creators; it stops twice,
    //      and each time four of them are picked and drop into the dock
    await W(420);
    const scan = q('.scan'), col = q('.col'), num = q('.st em'), chips = [], dockAt = (n) => `translateX(${59 + (8-picks.length)*17 + n * 34}px) scale(.8)`;
    let y0 = 0, seen = 0, dock;
    bar(0.4, 6);
    for (const [top, group] of STOPS) {
      const ks = group.filter(k => SLOTS.indexOf(top+k) < picks.length);
      const y1 = top * ROWH, c0 = seen, c1 = Math.round((total * top) / STOPS.at(-1)[0]);
      an(col, { transform: [`translateY(${-y0}px)`, `translateY(${-y1}px)`] }, 1800, { easing: FLICK });
      await tw(1800, (p) => { num.textContent = count(c0 + p * (c1 - c0)); }, outCubic); y0 = y1; seen = c1;
      await W(220);
      const picked = ks.map((k) => col.children[top + k]);
      for (const r of picked) { r.classList.add('pick'); tick(1100); an(r.querySelector('.av'), { transform: ['scale(1)', 'scale(1.16)', 'scale(1)'] }, 340); await W(120); }
      if (!dock) an(dock = add('<div class="dock-in"></div>'), { opacity: [0, 1], transform: ['translateY(20px) scale(.92)', 'none'] }, 420);
      await W(280);
      ks.forEach((k, i) => {
        const n = chips.length, y = 60 + k * ROWH + 8, o = { delay: i * 60 }, chip = add(`<div class="chip">${av({ ...picks[n], ring: false })}</div>`);
        chips.push(chip); picked[i].querySelector('.av').style.visibility = 'hidden'; an(picked[i], { opacity: [1, 0] }, 300, o);
        an(chip, { translate: [`0 ${y}px`, dockY] }, 620, { ...o, easing: 'cubic-bezier(.5,0,.3,1)' }); // y eases in and out, x leads: an arc
        an(chip, { transform: ['translateX(16px) scale(1)', dockAt(n)] }, 620, { ...o, easing: 'cubic-bezier(.2,.7,.2,1)' });
        an(chip.querySelector('.ck'), { transform: ['scale(1)', 'scale(0)'] }, 220, { delay: i * 60 + 320, easing: 'ease-in' });
      });
      await W(620 + 3 * 60 + 60);
    }
    status('Picked the ones that fit', `${picks.length} of ${count(total)}`);
    await W(300);
    an(scan, { opacity: [1, 0] }, 240, { easing: 'ease-out' });
    an(dock, { opacity: [1, 0], transform: ['none', 'scale(.92)'] }, 260, { easing: 'ease-out' });
    chips.forEach((c, n) => { const o = { delay: n * 35 };
      an(c, { translate: [dockY, '0 66px'] }, 660, { ...o, easing: 'cubic-bezier(.4,0,.1,1)' });
      an(c, { transform: [dockAt(n), `translateX(${13 + (8-picks.length)*23 + n * 46}px) scale(1)`] }, 660, { ...o, easing: 'cubic-bezier(.2,.7,.2,1)' }); });
    await W(660 + 7 * 35 + 140); scan.remove(); dock.remove(); await ok(Promise.race([pictures, W(3000)])); // a slow connection gets a moment more

    // 3. their clips fill a wall; each is read in turn, with the reasoning written under it
    status(wall[0].video ? 'Reviewing creative references' : 'Watching their clips', wall.length + (wall.length === 1 ? " clip" : " clips")); bar(0.55);
    const at = (s) => `translate(${12 + (6 - Math.min(6,wall.length))*31 + (s % 6) * 62}px,${120 + Math.floor(s / 6) * 93}px) scale(${56 / 106})`;
    const cards = wall.map((c, s) => { const el = add(`<div class="card-in" style="transform:${at(s)}"><img src="${c.picture}" alt="">${c.views ? `<em class="vw">${real ? c.platform : c.views + ' views'}</em>` : ''}<b class="rt">${c.rate.toFixed(digits)}</b><i class="ok">${CHECK}</i></div>`);
      an(el, { opacity: [0, 1], translate: ['0 14px', '0 0'] }, 400, { delay: s * 40 }); return el; });
    await W(11 * 40 + 400 + 150);
    status('Reading the numbers'); bar(0.8, 4);
    const think = add(`<div class="focus"><img alt=""><b></b><small>${metric}</small><p></p><em></em></div>`), [fi, fb, , fp, fv] = think.children;
    rise(think);
    for (const [s, c] of wall.entries()) {
      const el = cards[s]; el.classList.add('at'); an(el.querySelector('.rt'), { opacity: [0, 1], transform: ['translateY(8px) scale(.8)', 'none'] }, 260);
      fi.src = c.picture; fb.textContent = c.rate.toFixed(digits); fp.textContent = c.why; fv.textContent = c.views ? 'Keep' : 'Skip'; fv.className = c.views ? 'k' : '';
      an(fi, { opacity: [0.3, 1], transform: ['scale(.96)', 'none'] }, 240); [fb, fp, fv].forEach((e, k) => an(e, { opacity: [0, 1], transform: ['translateY(6px)', 'none'] }, 220, { delay: k * 30 }));
      if (c.views) tick(1500);
      await W(c.views ? 560 : 330);
      el.classList.remove('at'); if (c.views) el.classList.add('kp'); else an(el, { opacity: [1, 0.3] }, 260, { easing: 'ease-out' });
    }
    await W(450);

    // 4. the three kept grow and play; their numbers count up, each with the reason it was kept
    status(wall[0].video ? 'Selected formats' : 'Working out why they work', nKept + (nKept === 1 ? ' clip kept' : ' clips kept')); bar(0.9);
    an(think, { opacity: [1, 0], transform: ['none', 'translateY(8px)'] }, 220, { easing: 'ease-in' });
    const kept = wall.flatMap((c, s) => (c.views ? [s] : []));
    wall.forEach((c, s) => c.views || an(cards[s], { opacity: [0.3, 0], translate: ['0 0', '0 10px'] }, 300, { easing: 'ease-out' }));
    kept.forEach((s, j) => { const el = cards[s]; el.classList.remove('kp');
      an(el, { transform: [at(s), `translate(${BX[j]}px,120px) scale(1)`] }, 720, { delay: j * 60, easing: 'cubic-bezier(.22,1,.36,1)' });
      an(el.querySelector('.rt'), { opacity: [1, 0] }, 200, { delay: j * 60 });
      an(el.querySelector('.vw'), { opacity: [0, 1] }, 300, { delay: j * 60 + 440 });
    });
    if (!quick && wall[0].video) for (const s of kept) {
      const v = document.createElement('video');
      v.muted = v.loop = v.playsInline = true;
      v.src = wall[s].video;
      v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
      cards[s].querySelector('img').after(v);
      v.play().catch(() => v.remove());
    }
    const playing = film?.play().then(() => true, () => false);
    await W(720 + 120 + 100); think.remove();
    playing?.then((on) => { if (on && live) { film.classList.add('on'); kept.forEach((k) => cards[k].classList.add('live')); } }); // if it can't play, the pictures stay
    await ok(Promise.all(kept.map(async (s, j) => {
      const el = add(`<div class="stat" style="left:${BX[j]}px"><b>0.0</b><small>${metric}</small><i><u></u></i></div>`), b = el.firstElementChild, u = el.querySelector('u');
      an(el, { opacity: [0, 1], transform: ['translateY(8px)', 'none'] }, 360, { delay: j * 120 });
      await W(j * 120); await tw(800, (p) => { b.textContent = (wall[s].rate * p).toFixed(digits); u.style.transform = `scaleX(${(p * wall[s].rate) / Math.max(1, ...kept.map(k => wall[k].rate))})`; }, outCubic);
    })));
    kept.forEach((s, j) => { const tag = add(`<span class="tag" style="left:${BX[j]}px"></span>`); tag.textContent = wall[s].tag; an(tag, { opacity: [0, 1], transform: ['scale(.7)', 'scale(1)'] }, 380, { delay: j * 110, easing: POP }); });
    await W(2 * 110 + 500);

    // 5. the three clips fold into the one to make: a preview that cycles through its three beats
    status('Writing the clip to make'); bar(0.97);
    rise(add('<div class="bp"></div>')); rise(add('<span class="lbl" style="left:30px;top:402px">The clip to make</span>')); if (example) rise(add('<span class="lbl eg" style="right:30px;top:402px">Example data</span>'));
    const pvs = kept.map((s, j) => { const g = add(`<img class="pv" src="${wall[s].picture}" alt="" style="z-index:${3 - j}">`);
      an(g, { transform: [`translate(${BX[j] - 30}px,-304px) scale(${106 / 112},${165 / 174})`, 'none'] }, 700, { delay: 150 + j * 110, easing: 'cubic-bezier(.4,0,.1,1)' }); return g; });
    const rail = add('<i class="rail"><i></i></i>'); an(rail, { opacity: [0, 1] }, 400, { delay: 500 });
    const beats = brief.map((x, n) => { const el = add(`<div class="beat" style="top:${426 + n * 58}px"><small>${x.time}</small><b>${x.text}</b></div>`);
      an(el, { opacity: [0, 0.4], transform: ['translateX(10px)', 'none'] }, 360, { delay: 560 + n * 150, fill: 'backwards' }); return el; });
    rise(add(`<div class="to">${to.map((x) => av({ ...x, ring: false })).join('')}<span><small>Suggested creators</small><b>${to.map((x) => `@${x.handle}`).join(', ')}</b></span></div>`), { delay: 1000 });
    await W(1250);
    let on = 0, current = 0;
    const turn = () => {
      const index = real ? current : on;
      pvs.forEach((g, j) => { g.style.opacity = j === index ? 1 : 0; });
      const clip = wall[kept[index]];
      if (real) q('.lbl').textContent = clip.why;
      beats.forEach((b, j) => {
        if (clip?.beats?.[j]) b.querySelector('b').textContent = clip.beats[j];
        b.classList.toggle('on', quick || j === on);
      });
      rail.firstElementChild.style.transform = `scaleY(${quick ? 1 : (on + 1) / 3})`;
      on = (on + 1) % 3;
      if (!on) current = (current + 1) % pvs.length;
    };
    turn(); if (!quick) loop = setInterval(turn, 1500);
    const go = add('<button type="button" class="go step" data-done></button>'); go.textContent = button; an(go, { opacity: [0, 1], transform: ['translateY(14px) scale(.96)', 'none'] }, 460, { delay: 200 });
    status('Ready', `${picks.length} creator${picks.length === 1 ? "" : "s"} · ${nKept} clip${nKept === 1 ? "" : "s"}`, false); bar(1, 0.6); q('.skip').remove(); tick(1320, 0.12); setTimeout(() => live && tick(1760, 0.2), 110); onReady?.();
    await W(900); q('.bar').style.opacity = 0;
  }
  run().catch((e) => { if (e !== gone) throw e; });
  return {
    stop() { live = false; clearInterval(loop); [...waiting].forEach((f) => f()); },
    skip() { fast = true; [...waiting].forEach((f) => f()); S.getAnimations({ subtree: true }).forEach((a) => { try { a.finish(); } catch { /* the shimmer never ends */ } }); },
  };
}

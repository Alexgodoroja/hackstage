"""Generates the mock assets: twelve silent footage clips and their thumbnails,
all drawn in code. Also prepares your own track from media/source.mp3.

    pip install numpy pillow && python tools/make_media.py
"""
import json, math, random, subprocess, sys
from functools import partial
from multiprocessing import Pool
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops

OUT = Path(__file__).resolve().parent.parent / "media"
W, H, FPS, SECS = 540, 960, 24, 15
BPM = 117.1
BEAT = 60 / BPM
BAR = BEAT * 4

# ---------------------------------------------------------------- audio

def make_audio():
    """Prepares media/source.mp3 (any track you own) for the app."""
    src = OUT / "source.mp3"
    if not src.exists(): sys.exit("Put a track you own at media/source.mp3 first.")
    raw = subprocess.run(["ffmpeg", "-nostdin", "-v", "error", "-i", src, "-ac", "1", "-ar", "8000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    peaks = np.array([np.sqrt((b ** 2).mean()) for b in np.array_split(x, 180)]); peaks = (peaks / peaks.max()) ** 1.4
    subprocess.run(["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", src, "-vn", "-map_metadata", "-1", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", OUT / "track.m4a"], check=True)
    track = OUT.parent / "mock" / "track.json"; data = json.loads(track.read_text())
    data.update(duration=round(len(x) / 8000, 1), peaks=[round(float(p), 3) for p in peaks])  # the moments were chosen by ear
    track.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")

# ---------------------------------------------------------------- footage

S = 2; CW, CH = W * S, H * S   # draw at 2x, then downsample

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))

def gradient(stops):
    col = np.zeros((CH, 3))
    ys = np.linspace(0, 1, CH)
    for c in range(3): col[:, c] = np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops])
    return Image.fromarray(np.repeat(col[:, None, :], CW, 1).astype(np.uint8))

def glow(img, layer, r, gain=1.0):
    small = layer.resize((CW // 4, CH // 4)).filter(ImageFilter.GaussianBlur(r / 4)).resize((CW, CH), Image.BILINEAR)
    if gain != 1: small = small.point(lambda v: min(255, int(v * gain)))
    return ImageChops.screen(img, small)

def blank(): return Image.new("RGB", (CW, CH))

def finish(img, f, grain=7):
    grain *= .3   # heavier grain makes the files ten times larger
    img = img.resize((W, H), Image.LANCZOS)
    a = np.asarray(img).astype(np.float32)
    yy, xx = np.mgrid[0:H, 0:W]
    v = 1 - .42 * (((xx / W - .5) * 1.35) ** 2 + ((yy / H - .5) * 1.25) ** 2) * 1.6
    a = a * v[..., None] + np.random.default_rng(f).normal(0, grain, (H, W, 1))
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def skyline(seed, n, lo, hi):
    r = random.Random(seed); x = 0; out = []
    while x < 1.05:
        w = r.uniform(.05, .13); out.append((x, w, r.uniform(lo, hi), r.random())); x += w * r.uniform(.8, 1.02)
    return out

def draw_city(d, b, base, shift, color, win, seed):
    r = random.Random(seed)
    for (x, w, h, _) in b:
        x0 = int((x + shift) * CW); x1 = int((x + w + shift) * CW); y0 = int(base - h * CH)
        d.rectangle([x0, y0, x1, base], fill=color)
        for wy in range(y0 + 18, int(base) - 10, 26):
            for wx in range(x0 + 12, x1 - 14, 24):
                if r.random() < .3: d.rectangle([wx, wy, wx + 8, wy + 11], fill=win if r.random() < .75 else (150, 190, 220))

def singer(d, cx, cy, k, c, sway=0, arm=0):
    """A long-haired figure in silhouette, seen from the chest up."""
    e = lambda x, y, rx, ry: d.ellipse([cx + (x - rx) * k, cy + (y - ry) * k, cx + (x + rx) * k, cy + (y + ry) * k], fill=c)
    P = lambda pts: d.polygon([(cx + x * k, cy + y * k) for x, y in pts], fill=c)
    e(sway, -150, 62, 78); e(sway - 6, -165, 76, 80)
    P([(sway - 80, -160), (sway - 104, 40), (sway - 72, 96), (sway - 34, 20), (sway + 30, -70), (sway + 66, 36), (sway + 92, 60), (sway + 72, -150)])
    P([(sway - 26, -90), (sway + 26, -90), (36, 10), (-36, 10)])
    P([(-30, -14), (30, -14), (84, 12), (126, 30), (154, 56), (170, 96), (190, 190), (200, 420), (-200, 420), (-190, 190), (-170, 96), (-154, 56), (-126, 30), (-84, 12)])
    if arm:
        P([(150, 60), (196, 120), (112, 196), (40, 60 - arm), (14, 40 - arm), (24, 20 - arm), (66, 34 - arm), (118, 118)])

def night_drive(f):
    t = f / FPS
    img = gradient([(0, (13, 16, 38)), (.3, (44, 34, 78)), (.43, (196, 92, 84)), (.47, (250, 170, 110)), (.48, (24, 22, 34)), (1, (10, 10, 16))])
    d = ImageDraw.Draw(img); hy = int(CH * .475)
    draw_city(d, skyline(3, 12, .05, .17), hy, -.03 - .004 * t, (30, 25, 52), (244, 190, 120), 3)
    vx = CW * (.5 + .015 * math.sin(t * .6))
    d.polygon([(vx - 12, hy), (vx + 12, hy), (CW * 1.5, CH), (-CW * .5, CH)], fill=(26, 25, 34))
    L = blank(); g = ImageDraw.Draw(L)
    for i in range(12):
        z = ((i - t * 2.6) % 12) / 12
        a, b = [1 / (.04 + q * 2.2) for q in (z, min(z + .035, 1))]
        ya, yb = hy + 21 * a, hy + 21 * b
        if yb < CH: g.polygon([(vx - .9 * b, yb), (vx + .9 * b, yb), (vx + .9 * a, ya), (vx - .9 * a, ya)], fill=(225, 205, 160))
    for side in (-1, 1):
        for i in range(11):
            z = ((i + (.5 if side > 0 else 0) - t * 1.6) % 11) / 11; a = 1 / (.06 + z * 1.5)
            x, y = vx + side * 34 * a, hy - 46 * a; r = 5.2 * a
            g.line([(x + side * 6 * a, hy + 10 * a), (x + side * 6 * a, y), (x, y)], fill=(52, 46, 60), width=max(2, int(1.6 * a)))
            g.ellipse([x - r, y - r * .5, x + r, y + r * .5], fill=(255, 208, 140))
    for i in range(4):
        z = ((i * 1.9 - t * .5) % 7) / 7; a = 1 / (.09 + z * 2.4)
        for o in (-1, 1): g.ellipse([vx + 6 * a + o * 1.8 * a - .6 * a, hy + 6 * a - .4 * a, vx + 6 * a + o * 1.8 * a + .6 * a, hy + 6 * a + .4 * a], fill=(255, 62, 52))
    img = glow(ImageChops.screen(img, L), L, 26, 1.9); d = ImageDraw.Draw(img)
    w = 9 * math.sin(t * .9)
    d.polygon([(0, CH * .84), (CW * .25, CH * .805), (CW * .75, CH * .8), (CW, CH * .83), (CW, CH), (0, CH)], fill=(8, 8, 12))
    d.arc([CW * .08, CH * .80 + w, CW * .68, CH * 1.16 + w], 180, 360, fill=(3, 3, 5), width=46)
    d.ellipse([CW * .115, CH * .865 + w, CW * .225, CH * .925 + w], fill=(20, 15, 17)); d.ellipse([CW * .52, CH * .855 + w, CW * .63, CH * .915 + w], fill=(20, 15, 17))
    D = blank(); g = ImageDraw.Draw(D); g.rounded_rectangle([CW * .74, CH * .85, CW * .94, CH * .925], 14, fill=(66, 140, 150))
    for i in range(9): h = 14 + 26 * abs(math.sin(t * 5 + i * 1.3)); g.rectangle([CW * .765 + i * 18, CH * .905 - h, CW * .765 + i * 18 + 9, CH * .905], fill=(200, 244, 240))
    return finish(glow(ImageChops.screen(img, D), D, 30, .8), f)

def studio(f):
    t = f / FPS; beat = (t / BEAT) % 1; hit = math.exp(-beat * 4)
    img = gradient([(0, (26, 19, 20)), (.5, (70, 38, 28)), (1, (16, 11, 12))]); L = blank(); g = ImageDraw.Draw(L)
    cx, cy = CW * .56, CH * .40; r = 300 + 26 * hit
    g.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(228, 116, 52)); img = glow(img, L, 190, .95); d = ImageDraw.Draw(img)
    for i in range(7):
        x = i * CW / 6.6; d.polygon([(x, 0), (x + 80, 0), (x + 80, CH * .7), (x, CH * .7)], fill=None, outline=(58, 36, 30))
    R = blank(); g = ImageDraw.Draw(R)
    for row in range(5):
        for col in range(3):
            x, y = CW * .05 + col * 46, CH * .30 + row * 66; on = math.sin(t * (2 + col) + row * 1.7 + col) > .1
            g.ellipse([x, y, x + 15, y + 15], fill=(255, 170, 70) if on else (60, 30, 20))
    img = glow(ImageChops.screen(img, R), R, 16, 1.5); d = ImageDraw.Draw(img); c = (12, 8, 9)
    sway = 12 * math.sin(t * math.pi / BEAT / 2)
    singer(d, CW * .58, CH * .60, 1.75, c, sway)
    hx, hy = CW * .58 + sway * 1.75, CH * .60 - 160 * 1.75
    d.arc([hx - 146, hy - 152, hx + 130, hy + 130], 185, 355, fill=(34, 24, 23), width=22)
    for o in (-1, 1): d.rounded_rectangle([hx - 8 + o * 134 - 26, hy - 40, hx - 8 + o * 134 + 26, hy + 62], 22, fill=(34, 24, 23))
    mx, my = CW * .27, CH * .50
    d.rounded_rectangle([mx - 52, my - 104, mx + 52, my + 84], 50, fill=(22, 16, 16), outline=(124, 74, 48), width=5)
    for i in range(7): d.line([(mx - 44, my - 70 + i * 20), (mx + 44, my - 70 + i * 20)], fill=(78, 48, 36), width=3)
    d.ellipse([mx - 92, my - 128, mx + 92, my + 118], outline=(62, 40, 33), width=7); d.line([(mx, my + 90), (mx - 20, CH)], fill=(22, 16, 16), width=17)
    return finish(img, f, 9)

def live(f):
    t = f / FPS; beat = (t / BEAT) % 1; hit = math.exp(-beat * 5)
    img = gradient([(0, (8, 12, 26)), (.55, (18, 36, 62)), (.72, (20, 26, 44)), (1, (4, 5, 10))]); L = blank(); g = ImageDraw.Draw(L)
    for i in range(6):
        x = CW * (.06 + i * .176); a = math.sin(t * .8 + i * 1.1) * .34; k = .35 + .65 * (hit if i % 2 == int(t / BEAT) % 2 else .35)
        c = lerp((0, 0, 0), (70, 170, 220) if i % 3 else (240, 180, 90), k * .55)
        ln = CH * .75; g.polygon([(x - 9, 0), (x + 9, 0), (x + math.sin(a) * ln + 130, ln), (x + math.sin(a) * ln - 130, ln)], fill=c)
    img = glow(img, L, 46, 1.5); B = blank(); g = ImageDraw.Draw(B)
    for i in range(6): x = CW * (.06 + i * .176); g.ellipse([x - 20, 4, x + 20, 44], fill=(255, 244, 222))
    g.ellipse([CW * .5 - 200, CH * .36, CW * .5 + 200, CH * .62], fill=(90, 120, 150)); img = glow(img, B, 60, 1.4); d = ImageDraw.Draw(img)
    d.rectangle([0, CH * .655, CW, CH * .69], fill=(10, 13, 22)); bob = 7 * abs(math.sin(t * math.pi / BEAT))
    x, y, c = CW * .5, CH * .655 - bob, (5, 7, 13)
    d.polygon([(x - 42, y - 200), (x + 42, y - 200), (x + 58, y - 70), (x + 78, y), (x + 34, y), (x, y - 76), (x - 34, y), (x - 78, y), (x - 58, y - 70)], fill=c)
    d.polygon([(x - 62, y - 330), (x + 62, y - 330), (x + 46, y - 180), (x - 46, y - 180)], fill=c); d.ellipse([x - 33, y - 414, x + 33, y - 336], fill=c)
    d.polygon([(x - 36, y - 394), (x - 50, y - 290), (x - 20, y - 320), (x + 24, y - 320), (x + 48, y - 286), (x + 36, y - 394)], fill=c)
    up = 40 * math.sin(t * 1.4); d.line([(x - 56, y - 318), (x - 118, y - 394 - up), (x - 108, y - 490 - up)], fill=c, width=24, joint="curve")
    d.line([(x + 54, y - 314), (x + 84, y - 250), (x + 24, y - 350)], fill=c, width=22, joint="curve")
    r = random.Random(5)
    for row, (by, s, c) in enumerate([(.80, .8, (13, 19, 32)), (.88, 1.1, (7, 10, 18)), (.97, 1.5, (3, 4, 8))]):
        for i in range(13):
            px = CW * (i / 12 + r.uniform(-.03, .03)); p = r.random() * 6; jy = by * CH - 16 * s * abs(math.sin(t * math.pi / BEAT + p * .3))
            d.ellipse([px - 44 * s, jy - 50 * s, px + 44 * s, jy + 50 * s], fill=c); d.rounded_rectangle([px - 92 * s, jy + 36 * s, px + 92 * s, CH], 50, fill=c)
            if r.random() < .5:
                q = 22 * math.sin(t * 3 + p); d.line([(px + 60 * s, jy + 70 * s), (px + 84 * s + q, jy - 120 * s)], fill=c, width=int(25 * s)); d.ellipse([px + 66 * s + q, jy - 154 * s, px + 102 * s + q, jy - 108 * s], fill=c)
    return finish(img, f, 8)

def font(size, bold=False):
    return ImageFont.truetype("/System/Library/Fonts/Avenir Next.ttc", size, index=0 if bold else 5)

DRAFT = [("are you still awake", 0, 4.2), ("come up to the roof", 4.6, 8.6), ("before the lights come on", 9, 15)]
def unsent(f):
    t = f / FPS; img = gradient([(0, (16, 26, 34)), (.6, (24, 40, 48)), (1, (9, 13, 18))]); L = blank(); g = ImageDraw.Draw(L); r = random.Random(11)
    for i in range(34):
        x, y, q = r.random() * CW, r.random() * CH * .8, r.uniform(26, 84); c = r.choice([(236, 160, 84), (90, 170, 180), (210, 92, 78), (236, 206, 150)])
        k = .35 + .2 * math.sin(t * r.uniform(.3, 1) + i); g.ellipse([x - q, y - q, x + q, y + q], fill=lerp((0, 0, 0), c, k))
    img = glow(img, L, 30, 1.0); d = ImageDraw.Draw(img, "RGBA")
    for i in range(80):
        x = r.random() * CW; s = r.uniform(.04, .3); y = ((r.random() + t * s * .35) % 1.1) * CH; q = r.uniform(4, 13)
        d.line([(x, y - q * 9 * s * 3), (x, y)], fill=(190, 220, 226, 38), width=int(q * .7)); d.ellipse([x - q, y - q, x + q, y + q * 1.25], fill=(206, 230, 234, 96))
    px0, py0, px1, py1 = CW * .17, CH * .20 + 7 * math.sin(t), CW * .83, CH * .86 + 7 * math.sin(t)
    d.rounded_rectangle([px0 - 18, py0 - 18, px1 + 18, py1 + 18], 92, fill=(5, 7, 9, 255)); d.rounded_rectangle([px0, py0, px1, py1], 76, fill=(22, 28, 33, 255))
    d.ellipse([CW * .5 - 46, py0 + 54, CW * .5 + 46, py0 + 146], fill=(74, 92, 98, 255)); d.text((CW * .5, py0 + 186), "do not text", font=font(32), fill=(202, 212, 214), anchor="mm")
    for (tx, y, me) in [("home safe?", 280, 0), ("yes. you?", 386, 1), ("always", 492, 0)]:
        w = d.textlength(tx, font=font(34)) + 60; x = px1 - 40 - w if me else px0 + 40
        d.rounded_rectangle([x, py0 + y, x + w, py0 + y + 78], 38, fill=(206, 122, 70, 255) if me else (50, 60, 66, 255)); d.text((x + 30, py0 + y + 39), tx, font=font(34), fill=(250, 246, 240), anchor="lm")
    txt = ""
    for s, a, b in DRAFT:
        if a <= t < b:
            k = t - a; end = b - t
            n = int(k * 13); txt = s[:n]
            if b < 15 and end < 1.1: txt = s[:int(len(s) * max(0, end - .1))]
    y = py0 + 700; d.rounded_rectangle([px0 + 32, y, px1 - 32, y + 92], 46, outline=(94, 108, 114, 255), width=3)
    d.text((px0 + 64, y + 46), txt + ("|" if int(t * 2.4) % 2 else ""), font=font(35), fill=(240, 240, 236), anchor="lm")
    for row in range(4):
        n = [10, 9, 7, 5][row]; kw = (px1 - px0 - 60) / 10
        for i in range(n):
            x = px0 + 30 + (10 - n) * kw / 2 + i * kw; yy = y + 128 + row * 92; hot = txt and (int(t * 13) * 7 + 3) % 31 == row * 10 + i
            d.rounded_rectangle([x + 4, yy, x + kw - 4, yy + 76], 12, fill=(112, 124, 128, 255) if hot else (48, 57, 62, 255))
    return finish(img.convert("RGB"), f, 6)

def rooftop(f):
    t = f / FPS; k = t / SECS; img = gradient([(0, (50, 74, 110)), (.35, (138, 130, 150)), (.56, lerp((232, 160, 128), (250, 186, 132), k)), (.66, (252, 214, 160)), (1, (240, 190, 150))])
    L = blank(); g = ImageDraw.Draw(L); sx, sy = CW * .68, CH * (.60 - .035 * k); g.ellipse([sx - 92, sy - 92, sx + 92, sy + 92], fill=(255, 238, 196)); img = glow(ImageChops.screen(img, L), L, 130, 1.2)
    d = ImageDraw.Draw(img, "RGBA"); r = random.Random(4)
    for i in range(7):
        x = ((r.random() + t * .006) % 1.3 - .15) * CW; y = CH * r.uniform(.12, .46); w = r.uniform(140, 330)
        for j in range(4): d.rounded_rectangle([x + j * 34, y + j * 11, x + w + j * 22, y + 12 + j * 11], 8, fill=(255, 224, 206, 36))
    for s, lo, hi, c in [(8, .06, .20, (148, 116, 130, 255)), (9, .03, .14, (92, 74, 98, 255)), (10, .02, .08, (52, 44, 68, 255))]:
        for (x, w, h, a) in skyline(s, 10, lo, hi): d.rectangle([x * CW - 20, CH * .74 - h * CH, (x + w) * CW - 20, CH * .8], fill=c)
    c = (24, 21, 34, 255); d.rectangle([0, CH * .745, CW, CH], fill=c); d.rectangle([0, CH * .733, CW, CH * .75], fill=(36, 31, 47, 255))
    x, y = CW * .33, CH * .735; b = 3 * math.sin(t * 1.6)
    d.polygon([(x - 74, y), (x - 66, y - 190 + b), (x - 28, y - 236 + b), (x + 32, y - 236 + b), (x + 62, y - 180 + b), (x + 72, y)], fill=c); d.ellipse([x - 42, y - 344 + b, x + 46, y - 238 + b], fill=c)
    hair = [(x - 34, y - 336 + b), (x + 24, y - 346 + b), (x + 10, y - 250 + b)] + [(x - 60 - i * 26, y - 226 + i * 12 + b + 15 * math.sin(t * 2.4 - i * .7)) for i in range(5)] + [(x - 84 + i * -12, y - 286 + 9 * math.sin(t * 2.4 - i) + b) for i in range(3)]
    d.polygon(hair, fill=c); d.line([(x + 58, y - 176 + b), (x + 116, y - 92), (x + 150, y - 8)], fill=c, width=38, joint="curve"); d.polygon([(x + 10, y - 60), (x + 200, y - 150), (x + 232, y - 118), (x + 226, y), (x, y)], fill=c)
    for i in range(5):
        bx = ((i * .05 + t * .028) % 1.2) * CW; by = CH * (.25 + .02 * math.sin(t + i) + i * .012); w = 14 + 5 * math.sin(t * 7 + i)
        d.line([(bx - 20, by - w * .5), (bx, by), (bx + 20, by - w * .5)], fill=(60, 52, 74, 220), width=5)
    return finish(img.convert("RGB"), f, 6)

def person(d, x, y, k, c, hair=0, lean=0):
    """Someone seen from the waist up, feet below the frame."""
    P = lambda pts: d.polygon([(x + (a + lean * (-b / 300)) * k, y + b * k) for a, b in pts], fill=c); hx = x + lean * .95 * k
    d.ellipse([hx - 50 * k, y - 372 * k, hx + 50 * k, y - 244 * k], fill=c)
    if hair: d.ellipse([hx - 62 * k, y - 386 * k, hx + 62 * k, y - 270 * k], fill=c); d.rounded_rectangle([hx - 62 * k, y - 330 * k, hx + 62 * k, y - 170 * k], int(36 * k), fill=c)
    P([(-24, -270), (24, -270), (34, -214), (96, -186), (124, -120), (132, 420), (-132, 420), (-124, -120), (-96, -186), (-34, -214)])

def street(f):
    t = f / FPS; img = gradient([(0, (24, 22, 48)), (.4, (74, 48, 84)), (.62, (150, 84, 82)), (1, (26, 22, 34))]); d = ImageDraw.Draw(img); r = random.Random(12)
    for i, x in enumerate([-.06, .24, .56, .84]):
        w = .3; c = [(46, 36, 60), (38, 32, 54), (50, 38, 60), (40, 32, 52)][i]; top = CH * (.10 + .05 * (i % 2)); d.rectangle([x * CW, top, (x + w) * CW, CH * .74], fill=c)
        for wy in range(int(top) + 60, int(CH * .46), 120):
            for wx in range(int(x * CW) + 40, int((x + w) * CW) - 50, 92):
                if r.random() < .55: d.rectangle([wx, wy, wx + 44, wy + 66], fill=(236, 186, 116) if r.random() < .8 else (140, 170, 200))
    L = blank(); g = ImageDraw.Draw(L)
    for i, x in enumerate([.02, .30, .62, .88]): g.rounded_rectangle([x * CW, CH * .52, (x + .22) * CW, CH * .70], 14, fill=[(255, 190, 110), (250, 140, 110), (255, 214, 140), (130, 200, 210)][i])
    img = glow(ImageChops.lighter(img, L), L, 90, 1.1); B = blank(); g = ImageDraw.Draw(B)
    for i in range(14): x = ((r.random() + t * .012 * (1 if i % 2 else -1)) % 1.1 - .05) * CW; y = CH * r.uniform(.60, .76); q = r.uniform(18, 46); g.ellipse([x - q, y - q, x + q, y + q], fill=[(90, 60, 30), (80, 36, 34), (40, 60, 76)][i % 3])
    img = ImageChops.screen(img, B.filter(ImageFilter.GaussianBlur(3))); d = ImageDraw.Draw(img); d.rectangle([0, CH * .79, CW, CH], fill=(24, 20, 32))
    for i in range(3): x = ((i * .42 + t * .05) % 1.4 - .2) * CW; person(d, x, CH * .74 + 4 * math.sin(t * 5 + i), .62, (44, 34, 54), i % 2)
    b = 5 * math.sin(t * 2.2); c = (12, 11, 20); person(d, CW * .25, CH * .80, 1.45, c, 1, 8 + b * .4); person(d, CW * .78, CH * .80 + b, 1.5, c, 0, -8)
    d.line([(CW * .33, CH * .74), (CW * .46, CH * .775), (CW * .565, CH * .685 + b)], fill=c, width=58, joint="curve"); d.line([(CW * .56, CH * .69 + b), (CW * .60, CH * .645 + b)], fill=(26, 24, 36), width=26); d.ellipse([CW * .58, CH * .605 + b, CW * .655, CH * .65 + b], fill=(255, 202, 75))
    return finish(img, f, 7)

def receipt(f):
    t = f / FPS; img = gradient([(0, (18, 52, 58)), (.6, (28, 78, 80)), (1, (12, 34, 40))]); L = blank(); g = ImageDraw.Draw(L); g.ellipse([CW * .1, CH * .1, CW * .9, CH * .6], fill=(40, 70, 66)); img = glow(img, L, 160, 1.2)
    n = 14; h = 92; x0, x1 = CW * .19, CW * .81; y0 = CH * .66 - min(1, t / 11) * n * h * .72; lift = 6 * math.sin(t * 1.5)
    sh = Image.new("L", (CW, CH)); ImageDraw.Draw(sh).rectangle([x0 + 26, y0 + 40, x1 + 34, y0 + n * h + 290], fill=120); img.paste((6, 18, 22), mask=sh.filter(ImageFilter.GaussianBlur(30))); d = ImageDraw.Draw(img); e = y0 + n * h + 250
    d.polygon([(x0 + lift, y0), (x1 + lift, y0)] + [(x1 - i * (x1 - x0) / 18, e + (22 if i % 2 else 0)) for i in range(19)], fill=(244, 239, 226)); r = random.Random(7); ink = (66, 62, 60)
    d.rounded_rectangle([CW * .38, y0 + 50, CW * .62, y0 + 86], 8, fill=ink); d.rounded_rectangle([CW * .32, y0 + 108, CW * .68, y0 + 122], 6, fill=(168, 160, 148))
    for i in range(n):
        y = y0 + 190 + i * h; on = t * 1.25 > i; c = ink if on else (214, 207, 192); d.rounded_rectangle([x0 + 50, y, x0 + 50 + r.randint(160, 330), y + 22], 8, fill=c); d.rounded_rectangle([x1 - 50 - r.randint(60, 110), y, x1 - 50, y + 22], 8, fill=c)
        if on and t * 1.25 < i + 1: d.rounded_rectangle([x0 + 30, y - 22, x1 - 30, y + 44], 12, outline=(232, 120, 80), width=7)
    return finish(img, f, 6)

def kitchen(f):
    t = f / FPS; img = gradient([(0, (92, 66, 58)), (.5, (132, 92, 74)), (1, (58, 40, 38))]); d = ImageDraw.Draw(img); wx0, wx1, wy0, wy1 = CW * .34, CW * .92, CH * .13, CH * .50
    L = blank(); g = ImageDraw.Draw(L); g.rectangle([wx0, wy0, wx1, wy1], fill=(255, 226, 176)); img = glow(ImageChops.lighter(img, L), L, 150, .9); B = blank(); g = ImageDraw.Draw(B); g.polygon([(wx0, wy1), (wx1, wy1), (CW * .74, CH), (-CW * .1, CH)], fill=(54, 38, 22)); img = ImageChops.screen(img, B.filter(ImageFilter.GaussianBlur(40))); d = ImageDraw.Draw(img)
    for q in (.34, .62, .92): d.rectangle([CW * q - 14, wy0 - 14, CW * q + 14, wy1 + 14], fill=(74, 50, 44))
    for q in (.13, .315, .50): d.rectangle([wx0 - 14, CH * q - 12, wx1 + 14, CH * q + 12], fill=(74, 50, 44))
    sw = 5 * math.sin(t * 1.1)
    for i in range(7): a = -1.5 + i * .5; x, y = CW * .83, CH * .455; d.line([(x, y), (x + math.sin(a) * 120 + sw, y - 150 - 34 * math.cos(a * 2))], fill=(52, 70, 52), width=26)
    d.polygon([(CW * .77, CH * .45), (CW * .89, CH * .45), (CW * .87, CH * .50), (CW * .79, CH * .50)], fill=(150, 78, 54)); c = (34, 24, 28); b = 4 * math.sin(t * 1.7)
    person(d, CW * .30, CH * .78 + b, 1.5, c, 0, 6); d.ellipse([CW * .30 - 44, CH * .78 - 640 + b, CW * .30 + 62, CH * .78 - 548 + b], fill=c); d.rectangle([0, CH * .76, CW, CH], fill=(84, 54, 44)); d.rectangle([0, CH * .755, CW, CH * .775], fill=(122, 80, 60))
    d.line([(CW * .41, CH * .72 + b), (CW * .52, CH * .755), (CW * .60, CH * .735)], fill=c, width=56, joint="curve"); d.rounded_rectangle([CW * .60, CH * .69, CW * .75, CH * .772], 20, fill=(240, 228, 208)); d.arc([CW * .72, CH * .70, CW * .81, CH * .755], -90, 90, fill=(240, 228, 208), width=18)
    M = blank(); g = ImageDraw.Draw(M)
    for j in range(3): g.line([(CW * (.635 + j * .035) + 24 * math.sin(t * 1.6 + i * .5 + j), CH * .68 - i * 26) for i in range(9)], fill=(90, 82, 74), width=16, joint="curve")
    return finish(ImageChops.screen(img, M.filter(ImageFilter.GaussianBlur(12))), f, 6)

def train(f):
    t = f / FPS; img = gradient([(0, (118, 168, 196)), (.36, (196, 208, 200)), (.5, (250, 212, 160)), (1, (90, 110, 96))]); L = blank(); g = ImageDraw.Draw(L); g.ellipse([CW * .60, CH * .33, CW * .78, CH * .43], fill=(255, 240, 200)); img = glow(ImageChops.screen(img, L), L, 120, 1.1); d = ImageDraw.Draw(img)
    for sp, base, amp, c in [(.02, .46, .035, (126, 150, 160)), (.05, .50, .04, (92, 128, 122)), (.12, .56, .035, (66, 104, 84)), (.30, .63, .025, (46, 78, 58))]:
        d.polygon([(0, CH)] + [(x, CH * (base + amp * math.sin(x / CW * 5 + t * sp * 18 + base * 40) * math.sin(x / CW * 2.1 + t * sp * 9))) for x in range(0, CW + 30, 30)] + [(CW, CH)], fill=c)
    for i in range(6): x = CW * (1.2 - ((i * .24 + t * .42) % 1.44)); y = CH * .655; d.rectangle([x - 7, y - 90, x + 7, y], fill=(36, 56, 44)); d.ellipse([x - 60, y - 220, x + 60, y - 60], fill=(40, 66, 48))
    M = Image.new("L", (CW, CH), 255); ImageDraw.Draw(M).rounded_rectangle([CW * .09, CH * .13, CW * .91, CH * .67], 90, fill=0); img.paste((38, 40, 52), mask=M); d = ImageDraw.Draw(img); d.rounded_rectangle([CW * .09, CH * .13, CW * .91, CH * .67], 90, outline=(82, 86, 102), width=16)
    d.rectangle([0, CH * .70, CW, CH * .72], fill=(70, 74, 90)); d.rectangle([0, CH * .72, CW, CH], fill=(28, 30, 40)); b = 4 * math.sin(t * 7) + 3 * math.sin(t * 3); c = (14, 15, 23); person(d, CW * .24, CH * .80 + b, 1.65, c, 1, 14)
    d.rounded_rectangle([CW * .60, CH * .655 + b * .3, CW * .86, CH * .70 + b * .3], 12, fill=(214, 120, 84)); d.rounded_rectangle([CW * .64, CH * .63 + b * .3, CW * .80, CH * .657 + b * .3], 12, fill=(236, 206, 150))
    return finish(img, f, 6)

def duet(f):
    t = f / FPS; turn = .5 + .5 * math.tanh(6 * math.sin(t * math.pi / 4)); img = blank(); d = ImageDraw.Draw(img)
    for i, (hi, lo, on) in enumerate([((224, 108, 92), (96, 40, 54), turn), ((76, 146, 176), (26, 54, 84), 1 - turn)]):
        y0 = int(CH * .5 * i); g = gradient([(0, lerp(lo, hi, .35 + .65 * on)), (1, lo)]).resize((CW, CH // 2)); img.paste(g, (0, y0)); L = Image.new("RGB", (CW, CH // 2)); k = ImageDraw.Draw(L); k.ellipse([CW * .22, 60, CW * .78, 760], fill=lerp((0, 0, 0), (130, 100, 70), on))
        P = ImageChops.screen(img.crop((0, y0, CW, y0 + CH // 2)), L.filter(ImageFilter.GaussianBlur(70))); k = ImageDraw.Draw(P); c = [(34, 14, 24), (10, 22, 36)][i]; b = on * 12 * math.sin(t * 4); singer(k, CW * .5 + (30 if i else -30), CH * .34, 1.45, c, b) if i == 0 else person(k, CW * .5 + 20, CH * .56, 1.9, c, 0, b * .6)
        for n in range(9): q = 16 + on * 70 * abs(math.sin(t * 5 + n * .9)); x = CW * (.12 + n * .02 * 1.0) if i == 0 else CW * (.72 + n * .02); k.rounded_rectangle([x, CH * .25 - q, x + 11, CH * .25 + q], 5, fill=(255, 240, 220) if on > .5 else (150, 130, 126))
        img.paste(P, (0, y0))
    ImageDraw.Draw(img).rectangle([0, CH * .5 - 7, CW, CH * .5 + 7], fill=(246, 240, 230)); return finish(img, f, 6)

def whisper(f):
    t = f / FPS; img = gradient([(0, (30, 24, 56)), (.6, (62, 40, 92)), (1, (18, 14, 34))]); L = blank(); g = ImageDraw.Draw(L); p = .5 + .5 * math.sin(t * 1.6); g.ellipse([CW * .66, CH * .20, CW * .92, CH * .345], fill=lerp((200, 140, 110), (255, 206, 160), p)); img = glow(ImageChops.lighter(img, L), L, 170, 1.3); d = ImageDraw.Draw(img)
    for i in range(7): x = CW * i / 6; d.line([(x, 0), (x + 10 * math.sin(t * .7 + i), CH)], fill=(46, 32, 74), width=5)
    L = blank(); g = ImageDraw.Draw(L); g.ellipse([CW * .66, CH * .20, CW * .92, CH * .345], fill=(255, 216, 170)); img = ImageChops.lighter(img, L); d = ImageDraw.Draw(img); d.line([(CW * .79, CH * .34), (CW * .79, CH)], fill=(24, 18, 42), width=16)
    c = (13, 10, 24); b = 5 * math.sin(t * 1.3); singer(d, CW * .40, CH * .62 + b, 2.0, c, 0); d.line([(CW * .10, CH * 1.0), (CW * .16, CH * .70 + b), (CW * .395, CH * .555 + b)], fill=(20, 15, 36), width=74, joint="curve"); d.ellipse([CW * .355, CH * .515 + b, CW * .445, CH * .57 + b], fill=(20, 15, 36)); d.line([(CW * .41, CH * .54 + b), (CW * .425, CH * .488 + b)], fill=(20, 15, 36), width=26)
    A = blank(); g = ImageDraw.Draw(A)
    for i in range(3): q = ((t * .55 + i / 3) % 1); r = 60 + q * 210; k = int(190 * (1 - q)); g.arc([CW * .56 - r, CH * .49 - r, CW * .56 + r, CH * .49 + r], -38, 38, fill=(k, int(k * .84), int(k * .62)), width=9)
    return finish(ImageChops.screen(img, A), f, 6)

def karaoke(f):
    t = f / FPS; img = gradient([(0, (58, 14, 52)), (.55, (122, 30, 84)), (1, (26, 8, 30))]); L = blank(); g = ImageDraw.Draw(L)
    for i in range(16): a = i * .393 + t * .35; x = CW * (.5 + .52 * math.cos(a)); y = CH * (.40 + .40 * math.sin(a * 1.7)); q = 26 + 12 * math.sin(i); g.ellipse([x - q, y - q, x + q, y + q], fill=[(150, 60, 110), (70, 80, 160), (150, 110, 50)][i % 3])
    img = ImageChops.screen(img, L.filter(ImageFilter.GaussianBlur(12))); L = blank(); g = ImageDraw.Draw(L); g.rounded_rectangle([CW * .12, CH * .20, CW * .88, CH * .46], 30, fill=(50, 70, 150)); img = glow(ImageChops.lighter(img, L), L, 130, .9); d = ImageDraw.Draw(img); d.rounded_rectangle([CW * .12, CH * .20, CW * .88, CH * .46], 30, fill=(22, 30, 74), outline=(12, 10, 24), width=16)
    row = t * .55
    for i, w in enumerate([.46, .58, .40]):
        x0 = CW * (.5 - w / 2); y = CH * (.262 + i * .062); d.rounded_rectangle([x0, y, x0 + w * CW, y + 34], 17, fill=(86, 98, 160)); k = min(1, max(0, (row % 3.6) - i))
        if k > .05: d.rounded_rectangle([x0, y, x0 + w * CW * k, y + 34], 17, fill=(255, 202, 75))
    b = 9 * abs(math.sin(t * math.pi / BEAT)); c = (14, 5, 18); person(d, CW * .30, CH * .86 - b, 1.35, c, 1, 8); person(d, CW * .72, CH * .87 + b * .4, 1.4, c, 0, -6)
    d.line([(CW * .40, CH * .80 - b), (CW * .50, CH * .83 - b), (CW * .42, CH * .69 - b)], fill=c, width=50, joint="curve"); d.line([(CW * .425, CH * .70 - b), (CW * .385, CH * .655 - b)], fill=(70, 66, 80), width=24); d.ellipse([CW * .35, CH * .63 - b, CW * .41, CH * .665 - b], fill=(190, 188, 200))
    return finish(img, f, 6)

SCENES = {"night-drive": night_drive, "studio-take": studio, "live-show": live, "unsent-message": unsent, "rooftop-dawn": rooftop,
          "street": street, "receipt": receipt, "kitchen": kitchen, "train": train, "duet": duet, "whisper": whisper, "karaoke": karaoke}

def frame(name, f): return SCENES[name](f).tobytes()

def make_footage(only=None):
    (OUT / "footage").mkdir(exist_ok=True)
    with Pool(6) as pool:
        for name in SCENES:
            if only and name not in only: continue
            p = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                "-c:v", "libx264", "-preset", "slow", "-crf", "24", "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT / f"footage/{name}.mp4"], stdin=subprocess.PIPE)
            for b in pool.imap(partial(frame, name), range(FPS * SECS), chunksize=6): p.stdin.write(b)
            p.stdin.close(); p.wait(); SCENES[name](150).save(OUT / f"footage/{name}.jpg", quality=86); print("footage", name, flush=True)

# ---------------------------------------------------------------- icons

def make_icons():
    """The Synaptic mark: two halves of an S, and the orange square that joins them."""
    pub = OUT.parent / "public"; pub.mkdir(exist_ok=True)
    for name, size, pad in [("icon-192", 192, 0), ("icon-512", 512, 0), ("icon-maskable", 512, .1), ("apple-touch-icon", 180, 0)]:
        q = 1536; im = Image.new("RGB", (q, q), (20, 37, 34)); d = ImageDraw.Draw(im); u = q * (.60 - 2 * pad) / 24; o = q / 2 - 12 * u
        for cx, cy, a0, a1 in [(12, 7.1, 112, 338), (12, 16.9, -68, 158)]:
            w = 3.1; r = 5.3; pts = [(o + (cx + r * math.cos(math.radians(a))) * u, o + (cy + r * math.sin(math.radians(a))) * u) for a in np.linspace(a0, a1, 90)]
            for x, y in pts: d.ellipse([x - w / 2 * u, y - w / 2 * u, x + w / 2 * u, y + w / 2 * u], fill=(245, 243, 238))
        d.rounded_rectangle([o + 9.7 * u, o + 9.7 * u, o + 14.3 * u, o + 14.3 * u], radius=1.1 * u, fill=(242, 104, 65)); im.resize((size, size), Image.LANCZOS).save(pub / f"{name}.png")

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True); what = sys.argv[1:] or ["audio", "icons", "footage"]
    if "audio" in what: make_audio(); print("audio")
    if "icons" in what: make_icons(); print("icons")
    if "footage" in what: make_footage([a for a in what if a in SCENES] or None)

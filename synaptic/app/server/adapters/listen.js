// Finds the parts of a song worth posting: the loudest stretch, the biggest
// lift and the opening. Works on mono samples, so it can be tested without files.
export const CLIP = 15;

export function listen(samples, rate) {
  const step = Math.round(rate / 10), n = Math.floor(samples.length / step), level = new Float64Array(n), duration = samples.length / rate;
  for (let i = 0; i < n; i++) { let s = 0; for (let k = i * step; k < (i + 1) * step; k++) s += samples[k] ** 2; level[i] = Math.sqrt(s / step); }
  const total = new Float64Array(n + 1); for (let i = 0; i < n; i++) total[i + 1] = total[i] + level[i];
  const mean = (a, b) => { const x = Math.max(0, a), y = Math.min(n, b); return y > x ? (total[y] - total[x]) / (y - x) : 0; };
  const last = Math.max(0, n - CLIP * 10), hop = (t) => { let best = t, rise = -1; for (let i = Math.max(1, t - 8); i <= Math.min(last, t + 8); i++) { const d = level[i] - level[i - 1]; if (d > rise) { rise = d; best = i; } } return best; };
  let loud = 0, lift = 0, most = -1, jump = -1;
  for (let i = 0; i <= last; i += 2) {
    const m = mean(i, i + CLIP * 10); if (m > most * 1.005) { most = m; loud = i; }
    const j = i >= 40 ? mean(i, i + 60) - mean(i - 60, i) : -1; if (j > jump) { jump = j; lift = i; }
  }
  const found = [{ id: 'biggest', name: 'Biggest part', at: hop(loud) }, { id: 'lift', name: 'Where it lifts', at: hop(lift) }, { id: 'opening', name: 'Opening', at: 0 }], moments = [];
  for (const m of found) if (!moments.some((x) => Math.abs(x.start - m.at / 10) < 6)) moments.push({ id: m.id, name: m.name, start: m.at / 10 });
  const bars = 180, raw = Array.from({ length: bars }, (_, i) => mean(Math.floor((i * n) / bars), Math.max(Math.floor((i * n) / bars) + 1, Math.floor(((i + 1) * n) / bars)))), top = Math.max(...raw, 1e-9);
  return { duration: Math.round(duration * 1000) / 1000, moments, peaks: raw.map((v) => Math.round((v / top) ** 1.4 * 1000) / 1000) };
}

// Pitch of a recorded voice, cleaned up, and scored against an expected high/low pattern.
// Language-neutral; the shadowing page supplies the expected pattern (for Japanese, Tokyo accent by mora).
//
//   track(samples, rate)      → raw frames every 10 ms: { f (Hz, 0 = none), conf (0–1), rms }
//   clean(frames)             → { st: semitones from your median or null per frame, hz, median, voicedFrom, voicedTo }
//                               voicing gate (confidence + loudness), octave-jump repair, 5-frame median filter,
//                               dropping blips shorter than 50 ms, gaps of up to 120 ms bridged, then smoothing.
//   score(units, curve)       → each unit (a mora) placed in time, its pitch, and per-word scores 0–100.
//
// Why each step: YIN gives a confidence with every estimate, so breathy or noisy frames can be dropped rather than
// drawn as spikes. Octave errors (the estimate jumping to double or half the true pitch for a frame or two) are the
// commonest failure of any pitch tracker; they're pulled back towards the running median. The median filter removes
// single-frame outliers without rounding off real steps, and the final smoothing (a short Gaussian, ~35 ms) takes
// out the jitter that's left. Short unvoiced gaps (most consonants: か, た, さ…) are bridged in log-frequency so a word
// reads as one line; longer gaps (pauses) stay gaps.

export const HOP = 0.01;

/** YIN (de Cheveigné & Kawahara, 2002) over 40 ms windows every 10 ms. */
export function track(x, rate, { fmin = 65, fmax = 500, win = 0.04, threshold = 0.15 } = {}) {
  const W = Math.round(rate * win), hop = Math.round(rate * HOP), maxLag = Math.min(W - 1, Math.ceil(rate / fmin)), minLag = Math.floor(rate / fmax);
  const d = new Float64Array(maxLag + 2), out = [];
  for (let s = 0; s + W + maxLag < x.length; s += hop) {
    let e = 0; for (let j = 0; j < W; j++) e += x[s + j] * x[s + j];
    const rms = Math.sqrt(e / W);
    if (rms < 1e-4) { out.push({ f: 0, conf: 0, rms }); continue; }
    // Difference function and its cumulative-mean normalization.
    let run = 0; d[0] = 1;
    for (let L = 1; L <= maxLag + 1; L++) {
      let sum = 0; for (let j = 0; j < W; j++) { const v = x[s + j] - x[s + j + L]; sum += v * v; }
      run += sum; d[L] = run ? sum * L / run : 1;
    }
    // The first dip under the threshold (then its local minimum); failing that, the lowest point.
    let lag = -1;
    for (let L = minLag; L <= maxLag; L++) if (d[L] < threshold) { while (L + 1 <= maxLag && d[L + 1] < d[L]) L++; lag = L; break; }
    if (lag < 0) { let best = Infinity; for (let L = minLag; L <= maxLag; L++) if (d[L] < best) { best = d[L]; lag = L; } }
    // Parabolic interpolation for a lag between samples.
    const a = d[lag - 1] ?? d[lag], b = d[lag], c = d[lag + 1] ?? d[lag], den = a - 2 * b + c;
    const exact = den > 0 ? lag + 0.5 * (a - c) / den : lag;
    out.push({ f: rate / exact, conf: Math.max(0, 1 - b), rms });
  }
  return out;
}

const median = xs => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; };

/** Clean a raw track into a smooth line in semitones (relative to your median pitch). */
export function clean(frames, { minConf = 0.7, gap = 12, blip = 5, sigma = 2.5 } = {}) {
  const n = frames.length;
  // Voicing: confident, and not much quieter than the speech (a gate at 10% of the loud frames' level, -20 dB).
  const loud = pct(frames.map(f => f.rms), 0.9), gate = loud * 0.1;
  let f = frames.map(x => x.f && x.conf >= minConf && x.rms >= gate ? x.f : 0);
  const voiced0 = f.filter(Boolean);
  if (voiced0.length < 5) return { st: f.map(() => null), hz: f.map(() => 0), median: 0, voicedFrom: -1, voicedTo: -1 };
  // Octave repair: a frame about double or half the running median (of the 15 voiced frames around it) is folded back.
  const ref = f.map((v, i) => { if (!v) return 0; const near = []; for (let j = Math.max(0, i - 7); j <= Math.min(n - 1, i + 7); j++) if (f[j]) near.push(f[j]); return median(near); });
  const med0 = median(voiced0);
  f = f.map((v, i) => {
    if (!v) return 0;
    const r = Math.log2(v / (ref[i] || med0));
    return r > 0.75 ? v / 2 : r < -0.75 ? v * 2 : v;
  });
  // A 5-frame median filter over voiced neighbors.
  f = f.map((v, i) => { if (!v) return 0; const w = []; for (let j = i - 2; j <= i + 2; j++) if (f[j]) w.push(f[j]); return median(w); });
  // Drop voiced blips shorter than 50 ms (clicks, breath).
  for (let i = 0; i < n;) { if (!f[i]) { i++; continue; } let j = i; while (j < n && f[j]) j++; if (j - i < blip) for (let k = i; k < j; k++) f[k] = 0; i = j; }
  const voiced = f.filter(Boolean); if (voiced.length < 5) return { st: f.map(() => null), hz: f.map(() => 0), median: 0, voicedFrom: -1, voicedTo: -1 };
  const med = median(voiced);
  let st = f.map(v => v ? 12 * Math.log2(v / med) : null);
  // Bridge gaps of up to 120 ms with a straight line in semitones.
  for (let i = 0; i < n;) {
    if (st[i] != null) { i++; continue; }
    let j = i; while (j < n && st[j] == null) j++;
    if (i > 0 && j < n && j - i <= gap) for (let k = i; k < j; k++) st[k] = st[i - 1] + (st[j] - st[i - 1]) * (k - i + 1) / (j - i + 1);
    i = j;
  }
  // Gaussian smoothing within each voiced run (not across pauses).
  const K = Math.ceil(sigma * 2.5), ker = Array.from({ length: 2 * K + 1 }, (_, k) => Math.exp(-((k - K) ** 2) / (2 * sigma * sigma)));
  st = st.map((v, i, a) => {
    if (v == null) return null;
    let s = v * ker[K], w = ker[K];
    for (let k = 1; k <= K && a[i - k] != null; k++) { s += a[i - k] * ker[K - k]; w += ker[K - k]; }
    for (let k = 1; k <= K && a[i + k] != null; k++) { s += a[i + k] * ker[K + k]; w += ker[K + k]; }
    return s / w;
  });
  let voicedFrom = st.findIndex(v => v != null), voicedTo = n - 1; while (voicedTo >= 0 && st[voicedTo] == null) voicedTo--;
  return { st, hz: st.map(v => v == null ? 0 : med * 2 ** (v / 12)), median: med, voicedFrom, voicedTo };
}

/** Pauses inside the speech: runs of no voice of at least 150 ms, as [from, to) frame ranges, longest first. */
export function pauses(st, from, to, min = 15) {
  const out = [];
  for (let i = from; i <= to;) { if (st[i] != null) { i++; continue; } let j = i; while (j <= to && st[j] == null) j++; if (j - i >= min) out.push([i, j]); i = j; }
  return out.sort((a, b) => (b[1] - b[0]) - (a[1] - a[0]));
}

/**
 * Place the expected units in time and score each word.
 * units: [{ h: boolean (high), w: word index, skip: boolean (no expected pitch) } | { gap: true }] in order.
 * Timing: the speech (first to last voiced frame) is split at the longest pauses, one per expected gap if there are
 * that many, and each phrase's units share its time evenly (Japanese morae are close to even in length). This is an
 * estimate; it uses only timing, never your pitch, so a score can't be flattered by fitting the line to the pattern.
 * Returns { units: [{ from, to, st }], words: Map(w → { score, pairs, drop: { want, got } }), score }.
 */
export function score(units, curve) {
  const { st, voicedFrom, voicedTo } = curve;
  if (voicedFrom < 0) return null;
  const phrases = [[]]; for (const u of units) { if (u.gap) { if (phrases.at(-1).length) phrases.push([]); } else phrases.at(-1).push(u); }
  if (!phrases.at(-1).length) phrases.pop();
  const cuts = pauses(st, voicedFrom, voicedTo).slice(0, phrases.length - 1).sort((a, b) => a[0] - b[0]);
  // Not enough pauses for the phrases: treat it as one phrase.
  const spans = cuts.length === phrases.length - 1 ? [voicedFrom, ...cuts.flat(), voicedTo + 1].reduce((a, v, i, arr) => (i % 2 === 0 && i + 1 < arr.length ? [...a, [v, arr[i + 1]]] : a), []) : null;
  const groups = spans ? phrases : [phrases.flat()], ranges = spans || [[voicedFrom, voicedTo + 1]];
  const placed = [];
  groups.forEach((g, gi) => { const [a, b] = ranges[gi], len = (b - a) / g.length;
    g.forEach((u, k) => { const from = Math.round(a + k * len), to = Math.max(from + 1, Math.round(a + (k + 1) * len)); const xs = [];
      // The middle 60% of the unit, where its pitch has settled.
      for (let i = Math.round(from + (to - from) * 0.2); i < Math.round(to - (to - from) * 0.2) || i === from; i++) if (st[i] != null) xs.push(st[i]);
      placed.push({ ...u, g: gi, from, to, st: xs.length ? median(xs) : null }); }); });
  // Each word is scored on its own units plus the one before it (so a particle after a flat word, or the rise into
  // a word's second mora, counts): every pair of a high and a low unit in that window should have the high one at
  // least ~2 semitones higher. The score is the (weighted) share of pairs that do (with partial credit from -0.5 to 2 semitones),
  // which rewards the right shape whatever the size of your voice's range, and doesn't let a level stretch pass for a rise.
  const words = new Map();
  placed.forEach((u, i) => { if (!u.skip && !u.gap) (words.get(u.w) || words.set(u.w, { at: [] }).get(u.w)).at.push(i); });
  let n = 0, total = 0;
  for (const [, w] of words) {
    const idx = w.at.filter(i => placed[i].st != null);
    const before = w.at[0] - 1; let j = before; while (j >= 0 && placed[j].st == null && !placed[j].skip) j--;
    if (j >= 0 && !placed[j].skip && placed[j].st != null && placed[j].g === placed[w.at[0]].g) idx.unshift(j);
    let sum = 0, pairs = 0;
    for (let x = 0; x < idx.length; x++) for (let y = x + 1; y < idx.length; y++) {
      const A = placed[idx[x]], B = placed[idx[y]];
      if (A.h === B.h || A.g !== B.g) continue;
      // The fall itself (a high unit right before a low one: the accent, which tells words apart) counts 3 times.
      const d = A.h ? A.st - B.st : B.st - A.st, wt = y === x + 1 && A.h && !B.h ? 3 : 1;
      sum += wt * clamp((d + 0.5) / 2.5); pairs += wt;
    }
    // The fall: the first high unit followed by a low one.
    // (Within the word: a fall from the word before into this one isn't this word's accent.)
    const own = idx.filter(i => placed[i].w === placed[w.at[0]].w);
    for (let k = 1; k < own.length; k++) { const A = placed[own[k - 1]], B = placed[own[k]]; if (A.h && !B.h && A.g === B.g) { w.drop = { want: true, got: B.st - A.st <= -1 }; break; } }
    w.pairs = pairs; w.score = pairs ? Math.round(100 * sum / pairs) : null;
    if (pairs) { n += pairs; total += sum; }
  }
  for (const [k, w] of words) if (w.score == null) words.delete(k);
  return { units: placed, words, score: n ? Math.round(100 * total / n) : null };
}
const clamp = v => Math.max(0, Math.min(1, v));

/** A synthetic voiced signal with a given pitch curve (Hz per 10 ms frame, 0 = silence), for tests. */
export function synth(hzPerFrame, rate = 16000) {
  const per = Math.round(rate * HOP), x = new Float32Array(hzPerFrame.length * per + Math.round(rate * 0.05)); let ph = 0;
  hzPerFrame.forEach((f, k) => { for (let j = 0; j < per; j++) { const i = k * per + j; if (f) { ph += 2 * Math.PI * f / rate; x[i] = 0.3 * Math.sin(ph) + 0.15 * Math.sin(2 * ph) + 0.08 * Math.sin(3 * ph); } } });
  return x;
}

// Insights: what your mistakes have in common, from the answer log (engine/log.js).
// Language-neutral: the page passes describe(id) → { label, href, features: [[key, label, family]] } for each item,
// using the course's own data (for Japanese: the kanji's parts, how each kanji of a word is read, sounds, word class).
//
// The method, so a pattern shown is unlikely to be chance:
//   - Answers that can't show a pattern are left out: reader lookups, and a flashcard's very first showing.
//   - Kinds of answer differ a lot in difficulty (writing from memory vs a 4-way quiz), so each group is compared with
//     what you'd expect from the same mix of kinds: expected misses = Σ (your miss rate for that answer's kind).
//   - A one-sided z-test (normal approximation of the sum of Bernoullis) gives each group a p-value; groups need
//     enough answers and items. The Benjamini–Hochberg procedure then keeps the false discovery rate at 10% across
//     every group tested, so with dozens of groups tested only about 1 in 10 shown would be a fluke.
//   - Nothing is shown until there are MIN_ANSWERS answers on MIN_DAYS different days.

export const MIN_ANSWERS = 150, MIN_DAYS = 3, FDR = 0.1;
const DAY = 864e5, SESSION_GAP = 30 * 60e3;

/** Standard normal upper tail, P(Z > z) (Abramowitz–Stegun 7.1.26 erf approximation, error < 1.5e-7). */
export function upper(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  const cdf = 0.5 * (1 + Math.sign(z) * y); return 1 - cdf;
}
/** Benjamini–Hochberg: marks tests with p small enough (t.sig = true), at false discovery rate q. */
export function bh(tests, q = FDR) {
  const s = [...tests].sort((a, b) => a.p - b.p), m = s.length; let k = 0;
  s.forEach((t, i) => { if (t.p <= (i + 1) / m * q) k = i + 1; });
  s.forEach((t, i) => { t.sig = i < k; });
  return tests;
}

/** Answers to analyse: { t, id, kind, wrong, ms, given, want, x } from log entries. wrong(e) decides a miss. */
export function prepare(entries, wrong) {
  const out = [];
  for (const e of entries) {
    const kind = e[2], x = e[7] || {};
    if (kind === 'lookup') continue;
    if (kind.length === 1 && x.st === 0) continue; // a flashcard's first showing
    out.push({ t: e[0], id: e[1], kind, wrong: wrong(e), ms: e[4] || 0, given: e[5] ?? null, want: e[6] ?? null, x });
  }
  return out;
}
/** Enough data yet? { n, days, ready }. */
export function readiness(answers) {
  const days = new Set(answers.map(a => Math.floor(a.t / DAY))).size;
  return { n: answers.length, days, ready: answers.length >= MIN_ANSWERS && days >= MIN_DAYS };
}
/** Your miss rate for each kind of answer (smoothed a little towards the overall rate, so rare kinds aren't 0 or 1). */
export function baseRates(answers) {
  const all = answers.filter(a => a.wrong).length / Math.max(1, answers.length), by = new Map();
  for (const a of answers) { const b = by.get(a.kind) || [0, 0]; b[0]++; if (a.wrong) b[1]++; by.set(a.kind, b); }
  const out = new Map(); for (const [k, [n, w]] of by) out.set(k, (w + 2 * all) / (n + 2));
  return out;
}

/** Session position (1-based), counting from the first answer after a 30-minute gap. */
export function positions(answers) {
  const sorted = [...answers].sort((a, b) => a.t - b.t); let last = 0, pos = 0;
  for (const a of sorted) { pos = a.t - last > SESSION_GAP ? 1 : pos + 1; last = a.t; a.pos = pos; }
  return answers;
}
const BLOCK = h => h >= 5 && h < 11 ? ['morning', 'in the morning (5–11)'] : h >= 11 && h < 17 ? ['afternoon', 'in the afternoon (11–17)'] : h >= 17 && h < 22 ? ['evening', 'in the evening (17–22)'] : ['night', 'late at night (22–5)'];
const POS = p => p <= 20 ? ['1', 'in the first 20 answers of a session'] : p <= 60 ? ['2', 'answers 21–60 of a session'] : ['3', 'after 60 answers in a row'];

/**
 * Test every group. describe(id) gives an item's features; answers also get time-of-day and session-position groups.
 * Returns [{ key, label, family, n, items, wrong, expected, ratio, z, p, sig, examples: [[id, misses]] }].
 */
export function patterns(answers, describe, { minN = 10, minItems = 3 } = {}) {
  const base = baseRates(answers), groups = new Map(), cache = new Map();
  positions(answers);
  // An item's features, each key once (a word with two kanji sharing a part counts once for that part).
  const feats = id => { if (!cache.has(id)) { const seen = new Set(); cache.set(id, (describe(id)?.features || []).filter(([k, , f]) => !seen.has(f + k) && seen.add(f + k))); } return cache.get(id); };
  const add = (key, label, family, a) => {
    let g = groups.get(key); if (!g) groups.set(key, g = { key, label, family, n: 0, wrong: 0, expected: 0, v: 0, items: new Map() });
    const p = base.get(a.kind); g.n++; g.expected += p; g.v += p * (1 - p);
    if (a.wrong) g.wrong++;
    const it = g.items.get(a.id) || [0, 0]; it[0]++; if (a.wrong) it[1]++; g.items.set(a.id, it);
  };
  for (const a of answers) {
    for (const [key, label, family] of feats(a.id)) add(family + ':' + key, label, family, a);
    const [bk, bl] = BLOCK(new Date(a.t).getHours()); add('time:' + bk, bl, 'time', a);
    const [pk, pl] = POS(a.pos); add('pos:' + pk, pl, 'session', a);
  }
  const tests = [];
  for (const g of groups.values()) {
    const answerFeature = g.family === 'time' || g.family === 'session';
    if (g.n < (answerFeature ? minN * 2 : minN) || (!answerFeature && g.items.size < minItems) || g.v <= 0) continue;
    const z = (g.wrong - g.expected) / Math.sqrt(g.v);
    tests.push({ key: g.key, label: g.label, family: g.family, n: g.n, items: g.items.size, wrong: g.wrong, expected: g.expected,
      ratio: g.expected ? g.wrong / g.expected : 0, z, p: upper(z),
      examples: [...g.items].filter(([, [, w]]) => w).sort((a, b) => b[1][1] - a[1][1] || a[1][0] - b[1][0]).slice(0, 8).map(([id, [n, w]]) => [id, w, n]) });
  }
  return bh(tests).sort((a, b) => a.p - b.p);
}

/** By kind of answer: [{ kind, n, wrong, rate }]. */
export function byKind(answers) {
  const m = new Map(); for (const a of answers) { const b = m.get(a.kind) || { kind: a.kind, n: 0, wrong: 0 }; b.n++; if (a.wrong) b.wrong++; m.set(a.kind, b); }
  return [...m.values()].map(b => ({ ...b, rate: b.wrong / b.n })).sort((a, b) => b.n - a.n);
}

/** Items you miss most: [{ id, n, wrong, last: [given, want] }], at least 2 misses. */
export function commonMistakes(answers, top = 15) {
  const m = new Map();
  for (const a of answers) { const b = m.get(a.id) || { id: a.id, n: 0, wrong: 0, last: null, kinds: new Set() }; b.n++; if (a.wrong) { b.wrong++; b.kinds.add(a.kind); if (a.given && a.given !== '?') b.last = [a.given, a.want]; } m.set(a.id, b); }
  return [...m.values()].filter(b => b.wrong >= 2).sort((a, b) => b.wrong - a.wrong || b.wrong / b.n - a.wrong / a.n).slice(0, top);
}

/** Answers mixed up: wrong answers that were another item (a picked or typed kanji or word): [{ given, want, n, ids }]. */
export function confusions(answers, isItem = () => true) {
  const m = new Map();
  for (const a of answers) {
    if (!a.wrong || !a.given || !a.want || a.given === '?' || a.given === a.want || !isItem(a.given) || !isItem(a.want)) continue;
    const key = [a.given, a.want].sort().join('\u0000'), b = m.get(key) || { pair: [a.want, a.given], n: 0 }; b.n++; m.set(key, b);
  }
  return [...m.values()].filter(b => b.n >= 2).sort((a, b) => b.n - a.n);
}

/** Kinds of slip in typed answers: slip(right, wrong) names one or returns null. { total, kinds: [[name, n]] }. */
export function slips(answers, slip) {
  const m = new Map(); let total = 0;
  for (const a of answers) {
    if (!a.wrong || !a.given || !a.want || a.given === '?') continue;
    const k = slip(a.want, a.given); total++;
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return { total, kinds: [...m].sort((a, b) => b[1] - a[1]) };
}

/**
 * Speed: for each kind, answers slower than twice its median are "slow". Compares miss rates of slow and other answers
 * (stratified the same way), and lists items you get right but slowly (median time over twice the kind's median, 3+
 * right answers): knowledge that is there, but shaky.
 */
export function speed(answers) {
  const timed = answers.filter(a => a.ms > 0), med = new Map();
  for (const k of new Set(timed.map(a => a.kind))) { const xs = timed.filter(a => a.kind === k).map(a => a.ms).sort((a, b) => a - b); med.set(k, xs[xs.length >> 1]); }
  const base = baseRates(timed); let n = 0, w = 0, e = 0, v = 0, fn = 0, fw = 0;
  for (const a of timed) { const slow = a.ms > 2 * med.get(a.kind); if (slow) { n++; if (a.wrong) w++; const p = base.get(a.kind); e += p; v += p * (1 - p); } else { fn++; if (a.wrong) fw++; } }
  const z = v ? (w - e) / Math.sqrt(v) : 0;
  const items = new Map();
  for (const a of timed) if (!a.wrong) { const l = items.get(a.id) || []; l.push(a.ms / med.get(a.kind)); items.set(a.id, l); }
  const hesitant = [...items].filter(([, l]) => l.length >= 3).map(([id, l]) => [id, l.sort((a, b) => a - b)[l.length >> 1]]).filter(([, r]) => r > 2).sort((a, b) => b[1] - a[1]).slice(0, 16);
  return { slow: { n, wrong: w, rate: n ? w / n : 0, expected: e, z, p: upper(z) }, fast: { n: fn, wrong: fw, rate: fn ? fw / fn : 0 }, hesitant, median: med };
}

/** Words looked up in the reader 3 times or more: [[id, times]] (lookups come from the raw log, not prepare()). */
export function lookups(entries) {
  const m = new Map(); for (const e of entries) if (e[2] === 'lookup') m.set(e[1], (m.get(e[1]) || 0) + 1);
  return [...m].filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]).slice(0, 20);
}

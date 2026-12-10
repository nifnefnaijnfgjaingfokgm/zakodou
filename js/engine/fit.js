// Fitting FSRS to your own reviews (loaded only when you ask for it, from Settings → Flashcards → FSRS).
//
// What it does, the way Anki's "Optimize" does it, on a smaller scale and in the browser:
//   1. Takes each card's own list of reviews (its last 40, kept with the card). Only cards whose list goes back to
//      their first review are used, since FSRS has to replay a card's whole history to know its memory state.
//   2. Replays each card through FSRS-7 and, before every review after the first, asks the model how likely you were
//      to remember (its retrievability). Again counts as forgotten; Hard, Good and Easy as remembered.
//   3. Scores a set of weights by log loss (how surprised the model was by what you actually did), plus a small pull
//      towards the default weights, so a few hundred reviews can't drag the model somewhere silly.
//   4. Searches the 34 weights one at a time (pattern search with shrinking steps), within FSRS-7's own bounds.
//   5. Checks that fitting helps by cross-validation: five times, it fits on four fifths of the cards and tests on the
//      fifth it didn't see (split by a hash of the card, so the same way every time). The new weights, fitted on all
//      cards, are offered only if those tests beat the defaults overall.
//
// Nothing here changes your cards: the weights only change the intervals of future reviews.

/** FSRS-7's bounds for each weight (from ts-fsrs, MIT). */
const S_MIN = 1e-4, D_MIN = 1, D_MAX = 10;
const BOUNDS = [[S_MIN, 50], [S_MIN, 100], [S_MIN, 100], [S_MIN, 100], [D_MIN, D_MAX], [.001, 4], [.1, 4], [0, 4], [0, 1.2], [.3, 3], [.01, 1.5], [.1, 1], [0, 3.5],
  [0, 1], [1, 7], [0, 4], [0, 2], [.5, 6], [.001, 1.5], [.001, 1], [0, 5], [0, 1], [1, 7], [.01, .25], [.01, .95], [.2, .85], [.5, .99], [.01, 1], [.1, 1], [0, .9],
  [.1, 1.1], [0, 1], [0, .6], [0, .6]];
/** Same clipping as the library: the first four (starting stabilities) rise with the grade, and w26 ≥ w25. */
export function clip(w) {
  const c = [...w];
  BOUNDS.forEach(([lo, hi], i) => {
    const low = i > 0 && i < 4 ? Math.max(lo, c[i - 1]) : i === 26 ? Math.max(lo, c[25]) : lo;
    c[i] = Math.min(hi, Math.max(low, Number.isFinite(c[i]) ? c[i] : low));
  });
  return c;
}

export const MIN_REVIEWS = 400, MIN_CARDS = 50;
const CARD_KINDS = new Set(['r', 'w', 'l', 'c', 'p', 'a']);
const DAY = 864e5;
/** 32-bit FNV-1a, for a fixed train/test split. */
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }

/**
 * Card histories: [{ key, h (a hash, for splitting), steps: [{ rating, dt }] }], from each card's own review list
 * (card.log: [time, grade, interval, state before, ms], its last 40 reviews, kept with the card and synced).
 * A card counts only if its list starts at its first review (state before = new), since FSRS replays the whole history.
 */
export function histories(cards) {
  const out = []; let skipped = 0, used = 0;
  for (const [key, card] of Object.entries(cards || {})) {
    const log = card?.log;
    if (!Array.isArray(log) || !log.length || !CARD_KINDS.has(key[0])) continue;
    if (log[0][3] !== 0) { skipped += log.length; continue; }
    const list = log.filter(r => r[1] >= 1 && r[1] <= 4).sort((a, b) => a[0] - b[0]);
    const steps = list.map((r, i) => ({ rating: r[1], dt: i ? Math.max(0, (r[0] - list[i - 1][0]) / DAY) : 0 }));
    out.push({ key, h: hash(key), steps });
    used += steps.length;
  }
  return { cards: out, used, skipped, predictions: out.reduce((n, c) => n + c.steps.length - 1, 0) };
}

/**
 * Log loss and the numbers behind it, for weights w over the given cards.
 * Alg is FSRS-7's algorithm class from the scheduler (so the formulas are the library's own).
 */
export function evaluate(Alg, bounds, w, cards) {
  const alg = new Alg(w, bounds);
  let loss = 0, n = 0, sumP = 0, sumY = 0;
  const bins = Array.from({ length: 10 }, () => [0, 0, 0]); // predictions, outcomes, count, by predicted decile
  for (const c of cards) {
    let state = null;
    for (const { rating, dt } of c.steps) {
      if (state) {
        let p = alg.curve(dt, state).retrievability;
        p = Math.min(1 - 1e-6, Math.max(1e-6, p));
        const y = rating > 1 ? 1 : 0;
        loss -= y ? Math.log(p) : Math.log(1 - p);
        n++; sumP += p; sumY += y;
        const b = bins[Math.min(9, Math.floor(p * 10))]; b[0] += p; b[1] += y; b[2]++;
      }
      state = alg.next_state(state, dt, rating);
    }
  }
  // RMSE over the deciles, weighted by how many predictions fell in each (as the FSRS benchmark reports it).
  let se = 0; for (const [p, y, k] of bins) if (k) se += k * ((p - y) / k) ** 2;
  return { loss: n ? loss / n : 0, n, rmse: n ? Math.sqrt(se / n) : 0, predicted: n ? sumP / n : 0, actual: n ? sumY / n : 0 };
}

const tick = () => new Promise(r => setTimeout(r, 0));
const LOGS = new Set([0, 1, 2, 3]); // starting stabilities: searched and pulled back in log scale, since they span 0.1 to 100 days

/** Pattern search for the weights that best predict these cards. Returns the weights. */
async function search(Alg, bounds, defaults, cards, { budgetMs, prior, onProgress }) {
  const range = BOUNDS.map(([lo, hi]) => hi - lo);
  const n = evaluate(Alg, bounds, defaults, cards).n || 1;
  // Mean log loss plus a pull back to the defaults worth `prior` predictions: a weight moved by its whole range
  // (or, for the starting stabilities, by a factor of 10) costs as much as `prior` predictions each off by one nat.
  const score = w => {
    let pen = 0;
    for (let i = 0; i < w.length; i++) pen += (LOGS.has(i) ? Math.log(w[i] / defaults[i]) / Math.LN10 : (w[i] - defaults[i]) / range[i]) ** 2;
    return evaluate(Alg, bounds, w, cards).loss + prior * pen / n;
  };
  const move = (w, i, d) => { const c = [...w]; c[i] = LOGS.has(i) ? c[i] * Math.exp(d) : c[i] + d * range[i]; return clip(c); };
  let w = clip(defaults), best = score(w);
  const step = range.map((_, i) => LOGS.has(i) ? 0.5 : 0.05); // a factor of e^0.5 ≈ 1.6, or 5% of the range
  const start = Date.now(), passes = 8;
  // The weights that matter most for a young collection first: starting stabilities, difficulty, the slow trace.
  const order = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 15, 16, 17, 18, 19, 20, 21, 22];
  outer: for (let pass = 0; pass < passes; pass++) {
    let moved = false;
    for (let k = 0; k < order.length; k++) {
      const i = order[k];
      for (const dir of [1, -1]) {
        const c = move(w, i, dir * step[i]); if (c[i] === w[i]) continue;
        const sc = score(c);
        if (sc < best - 1e-7) {
          best = sc; w = c; moved = true;
          for (let more = 0; more < 4; more++) { const c2 = move(w, i, dir * step[i]), s2 = score(c2); if (s2 < best - 1e-7) { best = s2; w = c2; } else break; } // keep going while it helps
          break;
        }
      }
      if (k % 4 === 3) { onProgress((pass + k / order.length) / passes); await tick(); }
      if (Date.now() - start > budgetMs) break outer;
    }
    for (let i = 0; i < step.length; i++) step[i] *= moved ? 0.6 : 0.4;
  }
  return w;
}
/** Results on several folds, added up: log loss and squared calibration error weighted by predictions. */
function pool(list) {
  const n = list.reduce((a, r) => a + r.n, 0) || 1, by = k => list.reduce((a, r) => a + r[k] * r.n, 0) / n;
  return { n, loss: by('loss'), rmse: Math.sqrt(list.reduce((a, r) => a + r.rmse ** 2 * r.n, 0) / n), predicted: by('predicted'), actual: by('actual') };
}

/**
 * Fit the weights. sched is the app's FSRS scheduler (FSRS-7); defaults are the default weights; cards is state.cards.
 * Whether fitting helps is decided by cross-validation: the cards are split into k groups by a hash of the card, and
 * for each group the weights are fitted on the others and tested on it. Only if those tests beat the defaults
 * overall are the final weights (fitted on every card) offered.
 * onProgress(fraction) is called now and then; budgetMs caps the time.
 * Returns { ok, reason?, weights?, before, after (both pooled held-out results), train, data, folds, secs }.
 */
export async function fit({ sched, defaults, cards, onProgress = () => {}, budgetMs = 25000, prior = 20 }) {
  const Alg = sched.model.algorithm.constructor, bounds = sched.model.bounds, t0 = Date.now();
  const data = histories(cards);
  const all = evaluate(Alg, bounds, defaults, data.cards);
  if (data.used < MIN_REVIEWS || data.cards.length < MIN_CARDS || all.n < 200) return { ok: false, reason: 'few', data, before: all };
  const k = all.n > 20000 ? 3 : 5, each = budgetMs / (k + 1), before = [], after = [];
  for (let f = 0; f < k; f++) {
    const train = data.cards.filter(c => c.h % k !== f), test = data.cards.filter(c => c.h % k === f);
    const w = await search(Alg, bounds, defaults, train, { budgetMs: each, prior, onProgress: x => onProgress((f + x) / (k + 1)) });
    before.push(evaluate(Alg, bounds, defaults, test)); after.push(evaluate(Alg, bounds, w, test));
  }
  const w = await search(Alg, bounds, defaults, data.cards, { budgetMs: each, prior, onProgress: x => onProgress((k + x) / (k + 1)) });
  onProgress(1);
  const b = pool(before), a = pool(after), better = a.loss < b.loss;
  return { ok: better, reason: better ? null : 'no-better', weights: w.map(v => +v.toFixed(4)), before: b, after: a, folds: k,
    train: { before: all, after: evaluate(Alg, bounds, w, data.cards) }, data, secs: (Date.now() - t0) / 1000 };
}

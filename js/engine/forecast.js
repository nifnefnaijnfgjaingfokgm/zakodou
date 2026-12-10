// Forecasts and honest progress numbers, from the cards' own review lists (card.log: [time, grade, interval after
// (days; negative = minutes, still learning), state before (0 new, 1 learning, 2 review, 3 relearning), ms]).
// Pure functions of the cards, so they can be tested; the pages pass in state.cards.
//
// Finish dates: a level is "started" when every item has a card, and "known" when every card has an interval of
// 3 weeks or more (as everywhere on the site). The forecast takes your pace of new cards (last 28 days, and the last
// 7 for a range) and the time your own cards take from their first review to 3 weeks (median), and adds them up.
// Without enough history it says so instead of guessing.

export const DAY = 864e5, KNOWN_IVL = 21;
/** When a card was first reviewed, if its list goes back that far (its first entry is of a new card). */
export const firstReview = c => c?.log?.[0]?.[3] === 0 ? c.log[0][0] : null;

/** New cards started per day among these card ids, over the last `days` days (to now). */
export function pace(cards, ids, days = 28, now = Date.now()) {
  const from = now - days * DAY; let n = 0;
  for (const id of ids) { const t = firstReview(cards[id]); if (t && t >= from && t <= now) n++; }
  return n / days;
}

/** Median days from first review to the first interval of 3+ weeks, over cards that got there. null if fewer than 10. */
export function daysToKnown(cards, ids) {
  const out = [];
  for (const id of ids) {
    const c = cards[id], t0 = firstReview(c); if (!t0) continue;
    const hit = c.log.find(r => r[2] >= KNOWN_IVL); if (hit) out.push((hit[0] - t0) / DAY);
  }
  if (out.length < 10) return null;
  out.sort((a, b) => a - b); return { days: out[out.length >> 1], n: out.length };
}

/**
 * A finish forecast. remaining: items not started; learning: started but not yet known; pace: [28-day, 7-day] new
 * per day; known: median days to known (or null: 35 is used, the typical time with the default steps, and flagged).
 * Returns { started: days until all started, known: days until all known, low/high: a range, assumed: true when the
 * time to known is the default } or null when there is no pace to go on.
 */
export function finish({ remaining, learning = 0, pace: [p28, p7], known }) {
  const lag = known?.days ?? 35;
  if (!remaining) return learning ? { started: 0, known: lag, low: lag * 0.6, high: lag * 1.4, assumed: !known } : { done: true };
  if (!(p28 > 0)) return null;
  const slow = Math.min(p28, p7 || p28), fast = Math.max(p28, p7 || 0);
  const started = remaining / p28;
  return { started, known: started + lag, low: remaining / fast + lag * 0.8, high: remaining / Math.max(slow, p28 / 2) + lag * 1.2, assumed: !known };
}

/** Wilson score interval for k of n, at about 95%. */
export function wilson(k, n, z = 1.96) {
  if (!n) return [0, 1];
  const p = k / n, d = 1 + z * z / n, c = p + z * z / (2 * n), m = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n));
  return [Math.max(0, (c - m) / d), Math.min(1, (c + m) / d)];
}

/**
 * True retention: of reviews of cards in review (not learning) in the window, how many were remembered (not Again).
 * Returns { n, kept, rate, ci, byIvl: [[label, n, kept]] by days since the previous review }.
 */
export function retention(cards, { days = 30, now = Date.now(), ids = Object.keys(cards) } = {}) {
  const from = now - days * DAY, bands = [[0, 3, '1–2 days'], [3, 8, '3–7 days'], [8, 22, '1–3 weeks'], [22, 61, '3–8 weeks'], [61, 1e9, '2+ months']];
  const by = bands.map(b => [b[2], 0, 0]); let n = 0, kept = 0;
  for (const id of ids) {
    const log = cards[id]?.log; if (!log) continue;
    for (let i = 1; i < log.length; i++) {
      const r = log[i]; if (r[3] !== 2 || r[0] < from || r[0] > now) continue;
      n++; const ok = r[1] > 1; if (ok) kept++;
      const gap = (r[0] - log[i - 1][0]) / DAY, b = bands.findIndex(([lo, hi]) => gap >= lo && gap < hi);
      if (b >= 0) { by[b][1]++; if (ok) by[b][2]++; }
    }
  }
  return { n, kept, rate: n ? kept / n : null, ci: wilson(kept, n), byIvl: by };
}

/** Reviews and time from the cards' lists in a window: { reviews, ms, started, byDay: Map(dayKey → reviews) }. */
export function activity(cards, from, to, dayKey = t => new Date(t).toISOString().slice(0, 10)) {
  let reviews = 0, ms = 0, started = 0; const byDay = new Map();
  for (const c of Object.values(cards)) for (const r of c?.log || []) {
    if (r[0] < from || r[0] >= to) continue;
    reviews++; ms += r[4] || 0; if (r[3] === 0) started++;
    const k = dayKey(r[0]); byDay.set(k, (byDay.get(k) || 0) + 1);
  }
  return { reviews, ms, started, byDay };
}

/** "in about 3 weeks", "by 12 March" and so on, for a number of days from now. */
export function when(days, now = Date.now()) {
  if (days < 1) return 'today';
  if (days < 14) return `in about ${Math.round(days)} day${Math.round(days) === 1 ? '' : 's'}`;
  const d = new Date(now + days * DAY), sameYear = d.getFullYear() === new Date(now).getFullYear();
  if (days < 120) return `by ${d.toLocaleDateString('en', { month: 'long', day: 'numeric' })}`;
  if (days > 3650) return 'more than ten years away at this pace';
  return `around ${d.toLocaleDateString('en', { month: 'long', ...(sameYear ? {} : { year: 'numeric' }) })}`;
}
/** A range of days from now as dates: "Feb 1 – Feb 7", "Apr – Jun 2027", or one date when both ends agree. */
export function span(a, b, now = Date.now()) {
  const f = d => { const t = new Date(now + d * DAY), y = t.getFullYear() !== new Date(now).getFullYear();
    return d < 120 ? t.toLocaleDateString('en', { month: 'short', day: 'numeric', ...(y ? { year: 'numeric' } : {}) }) : t.toLocaleDateString('en', { month: 'short', year: 'numeric' }); };
  const x = f(a), y = f(b); return x === y ? x : `${x} – ${y}`;
}

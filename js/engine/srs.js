// Flashcard scheduling that works like Anki: FSRS (on by default, as the research recommends) or Anki's
// older default scheduler (SM-2 with learning steps, ease and fuzz), with the same deck options.
// Pure functions: no saved state lives here.

export const SRS_DEFAULTS = {
  algo: 'fsrs', rollover: 4,
  // Not in Anki: slow new cards when reviews pile up; show a common word on reading cards
  newThrottle: 'on', cardWord: 'on',
  // Daily limits
  maxReviews: 200, newIgnoresLimit: 'off', loadBalancer: 'on',
  // New cards
  learnSteps: '1m 10m', graduating: 1, easyIvl: 4, newOrder: 'set',
  // Lapses
  relearnSteps: '10m', minIvl: 1, leechThreshold: 8, leechAction: 'tag',
  // Display order
  newReviewOrder: 'mix', reviewOrder: 'due',
  // Burying
  burySiblings: 'off',
  // Audio
  autoAudio: 'off',
  // Timers
  maxAnswerSecs: 60, showTimer: 'off', stopTimer: 'off',
  // Auto advance
  autoQ: 0, autoA: 0, autoAAction: 'bury',
  // Easy days, Sunday first: 1 normal, 0.5 reduced, 0 minimum (they work through the load balancer, as in Anki)
  easyDays: [1, 1, 1, 1, 1, 1, 1],
  // Advanced
  maxIvl: 36500, startEase: 2.5, easyBonus: 1.3, ivlMod: 1, hardIvl: 1.2, newIvl: 0,
};

/** "1m 10m 1h 1d" to minutes. Bad parts are dropped. */
export const parseSteps = s => String(s ?? '').trim().split(/[\s,]+/).filter(Boolean).map(t => {
  const m = t.match(/^(\d+(?:\.\d+)?)([smhd]?)$/i);
  return m ? +m[1] * { s: 1 / 60, m: 1, h: 60, d: 1440 }[(m[2] || 'm').toLowerCase()] : 0;
}).filter(v => v > 0);
export const stepsText = mins => mins.map(m => m >= 1440 && m % 1440 === 0 ? m / 1440 + 'd' : m >= 60 && m % 60 === 0 ? m / 60 + 'h' : m < 1 ? Math.round(m * 60) + 's' : m + 'm').join(' ');

/* ---------- Days. A day starts at the rollover hour (4 am by default), like in Anki. ---------- */
export const dayNum = (ms, roll) => { const d = new Date(ms - roll * 3600e3); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
export const dayStart = (n, roll) => { const d = new Date(n * 864e5); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), roll).getTime(); };
export const weekday = n => new Date(n * 864e5).getUTCDay();

/** Same card, same review count: same random number, so the button labels match what happens. */
export function seeded(text) {
  let h = 2166136261; for (const ch of text) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296;
}

export const newCard = (now, extra) => ({ type: 0, step: 0, ivl: 0, ease: 0, reps: 0, lapses: 0, dueAt: new Date(now).toISOString(), addedAt: new Date(now).toISOString(), ...extra });

/* ---------- Anki's scheduler (v3, SM-2), ported from Anki's own source (rslib/src/scheduler/states) ---------- */
const DAY = 86400, LEARN_AHEAD = 1200, MAX_LOAD_BALANCE = 90;

/** fuzz.rs: how far either way a review interval may move. Intervals under 2.5 days are not fuzzed. */
function fuzzDelta(ivl) {
  if (ivl < 2.5) return 0;
  return [[2.5, 7, 0.15], [7, 20, 0.1], [20, Infinity, 0.05]].reduce((d, [a, b, f]) => d + f * Math.max(0, Math.min(ivl, b) - a), 1);
}
/** fuzz.rs constrained_fuzz_bounds: the range of days, kept within minimum and maximum. */
export function fuzzBounds(ivl, minimum, maximum) {
  minimum = Math.min(minimum, maximum);
  ivl = Math.min(maximum, Math.max(minimum, ivl));
  const d = fuzzDelta(ivl);
  let lo = Math.round(ivl - d), hi = Math.round(ivl + d);
  lo = Math.min(maximum, Math.max(minimum, lo)); hi = Math.min(maximum, Math.max(minimum, hi));
  if (hi === lo && hi > 2 && hi < maximum) hi = lo + 1;
  return [lo, hi];
}
const EASY_LOAD = v => +v >= 1 ? 1 : +v <= 0 ? 0.0001 : 0.5; // Normal, Minimum, Reduced
/** load_balancer.rs: pick the day in the fuzz range that keeps daily reviews even (and respects easy days). */
function loadBalance(ivl, minimum, lo, hi, cfg, rand, today, ctx) {
  if (ivl > MAX_LOAD_BALANCE || minimum > MAX_LOAD_BALANCE || !ctx.load || !ctx.anyDue) return null;
  const days = []; for (let x = lo; x <= hi; x++) days.push(x);
  const counts = days.map(x => ctx.load(today + x)), wd = days.map(x => weekday(today + x)), easy = cfg.easyDays || [];
  const total = counts.reduce((a, b) => a + b, 0), totalPct = wd.reduce((a, w) => a + EASY_LOAD(easy[w] ?? 1), 0);
  const easyMod = wd.map((w, i) => {
    const v = easy[w] ?? 1;
    if (EASY_LOAD(v) === 0.5) return counts[i] / 0.5 > (total - counts[i]) / (totalPct - 0.5) ? 0.0001 : 1;
    return EASY_LOAD(v);
  });
  const sib = days.map(x => { let m = 1; for (const s of ctx.siblings || []) { const k = x - (s - today); if (Math.abs(k) <= 5) m *= [0.000001, 0.2, 0.4, 0.6, 0.8, 1][Math.abs(k)]; } return m; });
  const weights = days.map((x, i) => counts[i] === 0 ? 1 : Math.pow(1 / counts[i], 2.15) * Math.pow(1 / x, 3) * sib[i] * easyMod[i]);
  const sum = weights.reduce((a, b) => a + b, 0); if (!(sum > 0)) return null;
  let r = rand * sum; for (let i = 0; i < days.length; i++) { r -= weights[i]; if (r < 0) return days[i]; }
  return days[days.length - 1];
}
/** fuzz.rs with_review_fuzz (or the load balancer, when on). */
function withFuzz(ivl, minimum, maximum, cfg, rand, today, ctx) {
  const [lo, hi] = fuzzBounds(ivl, minimum, maximum);
  if (cfg.loadBalancer !== 'off') { const d = loadBalance(ivl, minimum, lo, hi, cfg, rand, today, ctx); if (d != null) return d; }
  return Math.floor(lo + rand * (1 + hi - lo));
}
/** steps.rs: a hard delay over a day is rounded to whole days. */
const roundInDays = secs => secs > DAY ? Math.round(secs / DAY) * DAY : secs;
const stepSecs = cfgSteps => parseSteps(cfgSteps).map(m => Math.floor(m * 60));
function hardDelay(steps, idx) {
  if (idx > 0) return steps[idx];
  return steps.length > 1 ? roundInDays(Math.floor((steps[0] + steps[1]) / 2)) : roundInDays(Math.min(Math.floor(steps[0] * 3 / 2), steps[0] + DAY));
}

/** The card after answering it 1 Again, 2 Hard, 3 Good or 4 Easy. rand: this card's fuzz factor (0..1).
 *  ctx: { rand2 (learning-step fuzz), load(day) → cards due that day, anyDue, siblings: days a sibling card is due }.
 *  The returned card carries `_kind` ([seconds] or [days, 'd']) for the answer-button label. */
export function sm2(card, g, now, cfg, rand, ctx = {}) {
  const roll = +cfg.rollover || 0, today = dayNum(now, roll), untilRollover = Math.max(0, Math.floor((dayStart(today + 1, roll) - now) / 1000));
  const c = { ...card, reps: (card.reps || 0) + 1, lastAt: new Date(now).toISOString() };
  const maxIvl = Math.max(1, +cfg.maxIvl || 36500), bounds = minimum => [Math.min(maxIvl, Math.max(1, minimum)), maxIvl];
  const fuzz = (ivl, minimum) => { const [lo, hi] = bounds(minimum); return withFuzz(ivl, lo, hi, cfg, rand, today, ctx); };
  const label = (c, k) => Object.defineProperty(c, '_kind', { value: k, enumerable: false });
  // answering/learning.rs: short delays get up to 25% (at most 5 minutes) extra; delays past the day's end count in days.
  const learnIn = secs => {
    label(c, [secs]);
    if (secs >= untilRollover) { const days = Math.floor((secs - untilRollover) / DAY) + 1; c.dueAt = new Date(dayStart(today + days, roll)).toISOString(); c.dayLearn = true; }
    else { const up = secs + Math.floor(Math.min(secs * 0.25, 300)); c.dueAt = new Date(now + (up > secs ? secs + Math.floor((ctx.rand2 ?? 0) * (up - secs)) : secs) * 1000).toISOString(); delete c.dayLearn; }
    return c;
  };
  const reviewIn = days => { c.type = 2; c.step = 0; c.ivl = days; c.dueAt = new Date(dayStart(today + days, roll)).toISOString(); delete c.dayLearn; return label(c, [days, 'd']); };
  const lapseIvl = ivl => Math.max(1, fuzz(Math.max(ivl, 1) * (+cfg.newIvl || 0), +cfg.minIvl || 1));

  if (!c.type || c.type === 1) { // new or learning (learning.rs)
    const steps = stepSecs(cfg.learnSteps);
    if (!c.type) c.step = 0;
    c.type = 1;
    const graduate = days => { c.ease = +cfg.startEase || 2.5; return reviewIn(days); };
    if (g === 4) return graduate(fuzz(+cfg.easyIvl || 4, 1));
    if (!steps.length) return graduate(fuzz(Math.max(1, Math.round(+cfg.graduating || 1)), 1));
    const idx = Math.min(c.step || 0, steps.length - 1);
    if (g === 1) { c.step = 0; return learnIn(steps[0]); }
    if (g === 2) { c.step = idx; return learnIn(hardDelay(steps, idx)); }
    if (idx + 1 < steps.length) { c.step = idx + 1; return learnIn(steps[idx + 1]); }
    return graduate(fuzz(Math.max(1, Math.round(+cfg.graduating || 1)), 1));
  }
  if (c.type === 3) { // relearning after a lapse (relearning.rs)
    const steps = stepSecs(cfg.relearnSteps), idx = Math.min(c.step || 0, Math.max(0, steps.length - 1));
    if (g === 4) return reviewIn(Math.min(maxIvl, (c.ivl || 1) + 1));
    if (!steps.length) return reviewIn(c.ivl || 1);
    if (g === 1) { c.ivl = lapseIvl(c.ivl || 1); c.step = 0; return learnIn(steps[0]); }
    if (g === 2) { c.step = idx; return learnIn(hardDelay(steps, idx)); }
    if (idx + 1 < steps.length) { c.step = idx + 1; return learnIn(steps[idx + 1]); }
    return reviewIn(c.ivl || 1);
  }
  // review (review.rs)
  const sched = Math.max(0, c.ivl || 0), cur = Math.max(1, sched), ease = c.ease || +cfg.startEase || 2.5;
  const daysLate = today - dayNum(new Date(card.dueAt).getTime(), roll), elapsed = Math.max(0, sched + daysLate);
  if (g === 1) {
    c.lapses = (c.lapses || 0) + 1; c.ease = Math.max(1.3, ease - 0.2);
    const t = +cfg.leechThreshold || 0;
    if (t && c.lapses >= t && (c.lapses - t) % Math.max(1, Math.ceil(t / 2)) === 0) { c.leech = true; if (cfg.leechAction === 'suspend') c.susp = true; }
    c.ivl = lapseIvl(sched);
    const steps = stepSecs(cfg.relearnSteps);
    if (steps.length) { c.type = 3; c.step = 0; return learnIn(steps[0]); }
    return reviewIn(c.ivl);
  }
  const mod = +cfg.ivlMod || 1, hf = +cfg.hardIvl || 1.2, eb = +cfg.easyBonus || 1.3;
  const pass = (ivl, minimum, fz) => { ivl *= mod; const [lo, hi] = bounds(minimum); return fz ? withFuzz(ivl, lo, hi, cfg, rand, today, ctx) : Math.min(hi, Math.max(lo, Math.round(ivl))); };
  let hard, good, easy;
  if (daysLate < 0) { // reviewed before it was due
    hard = pass(Math.max(elapsed * hf, cur * hf / 2), 0, false);
    good = pass(Math.max(elapsed * ease, cur), 0, false);
    easy = pass(Math.max(elapsed * ease, cur) * (eb - (eb - 1) / 2), 0, false);
  } else {
    hard = pass(cur * hf, hf <= 1 ? 0 : sched + 1, true);
    good = pass((cur + daysLate / 2) * ease, hf <= 1 ? sched + 1 : hard + 1, true);
    easy = pass((cur + daysLate) * ease * eb, good + 1, true);
  }
  c.ease = g === 2 ? Math.max(1.3, ease - 0.15) : g === 4 ? ease + 0.15 : ease;
  return reviewIn(g === 2 ? hard : g === 3 ? good : easy);
}

/** timespan.rs: a time in Anki's short style, like "30s", "10m", "4d", "1.1mo", "2.1y". */
export function shortSpan(secs) {
  const MONTH = 365 * DAY / 12, YEAR = 365 * DAY;
  const [n, u] = secs < 60 ? [Math.round(secs), 's'] : secs < 3600 ? [Math.round(secs / 60), 'm'] : secs < DAY ? [Math.round(secs / 360) / 10, 'h']
    : secs < MONTH ? [Math.round(secs / DAY), 'd'] : secs < YEAR ? [Math.round(secs / MONTH * 10) / 10, 'mo'] : [Math.round(secs / YEAR * 10) / 10, 'y'];
  return n + u;
}
/** timespan.rs: Anki's answer-button text, like "<1m", "<10m", "1d", "4d", "1.2mo", "2.1y". */
export function buttonLabel(kind, now, roll) {
  let secs;
  if (kind[1] === 'd') secs = kind[0] * DAY;
  else {
    const today = dayNum(now, roll), until = Math.max(0, Math.floor((dayStart(today + 1, roll) - now) / 1000));
    secs = kind[0] >= until ? (Math.floor((kind[0] - until) / DAY) + 1) * DAY : kind[0];
  }
  if (secs === 0) return 'End';
  return (secs < LEARN_AHEAD ? '<' : '') + shortSpan(secs);
}

/* ---------- FSRS, for the FSRS option ---------- */
let fsrs = null, fsrsKey = null;
/** The FSRS scheduler for this retention, with your fitted weights if you applied some (34 numbers), else the defaults. */
export async function fsrsScheduler(retention, weights) {
  const w = Array.isArray(weights) && weights.length === 34 && weights.every(Number.isFinite) ? weights : undefined;
  const key = retention + '|' + (w ? w.join(',') : '');
  if (!fsrs || fsrsKey !== key) {
    try { fsrs = await FSRS.DefaultScheduler({ desiredRetention: retention, enableFuzz: false, allowModelOverride: false, weights: w }); } // fuzz is applied in fsrsNext, the way Anki does it
    catch (e) { console.error(e); fsrs = await FSRS.DefaultScheduler({ desiredRetention: retention, enableFuzz: false, allowModelOverride: false }); }
    fsrsKey = key;
  }
  return fsrs;
}
/** FSRS-7's default weights, for comparing against fitted ones. */
let defaults = null;
export async function fsrsDefaults() { return defaults ??= [...(await FSRS.DefaultScheduler({})).model.config.weights]; }
const asDate = v => v ? new Date(v) : null;
/** An FSRS card for one of our cards: the one saved from its last FSRS review, or one made from its interval. */
function toFsrs(c, now) {
  if (c.fs && c.fs.reps === c.reps) {
    const f = { ...c.fs }; for (const k in f) if (typeof f[k] === 'string' && /^\d{4}-\d\d-\d\dT/.test(f[k])) f[k] = new Date(f[k]); return f;
  }
  const base = fsrs.newCard({ now: new Date(now) });
  if (!c.type) return base;
  const s = Math.max(0.5, c.ivl || 1);
  return { ...base, state: c.type, scheduleStatus: ['new', 'learning', 'review', 'relearning'][c.type], stability: s, stabilityFast: s, difficulty: Math.min(10, Math.max(1, 5 + (2.5 - (c.ease || 2.5)) * 4)),
    reps: c.reps || 0, lapses: c.lapses || 0, learningStep: c.step || 0, dueAt: asDate(c.dueAt), lastReviewAt: asDate(c.lastAt) || new Date(now - s * 864e5), scheduledDays: c.ivl || 0 };
}
export function fsrsNext(card, g, now, cfg, rand = 0.5, ctx = {}) {
  const f = fsrs.review({ card: toFsrs(card, now), grade: g, now: new Date(now) }).card;
  const c = { ...card, reps: (card.reps || 0) + 1, lastAt: new Date(now).toISOString(), dueAt: new Date(f.dueAt).toISOString(), type: f.state, step: f.learningStep || 0, lapses: f.lapses };
  const roll = +cfg.rollover || 0, today = dayNum(now, roll);
  if (f.state === 2) {
    // As in Anki with FSRS: the interval gets the usual fuzz, or the load balancer (with easy days) picks the day.
    const ivl = withFuzz(Math.max(1, (new Date(f.dueAt) - now) / 864e5), 1, Math.max(1, +cfg.maxIvl || 36500), cfg, rand, today, ctx);
    c.ivl = ivl; c.dueAt = new Date(dayStart(today + ivl, roll)).toISOString(); f.dueAt = new Date(c.dueAt); f.scheduledDays = ivl;
    Object.defineProperty(c, '_kind', { value: [ivl, 'd'], enumerable: false });
  } else { c.ivl = card.ivl || 0; Object.defineProperty(c, '_kind', { value: [Math.max(0, Math.round((new Date(f.dueAt) - now) / 1000))], enumerable: false }); }
  if (g === 1 && card.type === 2) { c.ease = Math.max(1.3, (card.ease || 2.5) - 0.2); const t = +cfg.leechThreshold || 0;
    if (t && c.lapses >= t && (c.lapses - t) % Math.max(1, Math.ceil(t / 2)) === 0) { c.leech = true; if (cfg.leechAction === 'suspend') c.susp = true; } }
  c.ease ||= +cfg.startEase || 2.5;
  c.fs = { ...f, reps: c.reps };
  return c;
}

/** Turn a card saved by the old FSRS-only version into this format. */
export function migrate(o) {
  if (typeof o.type === 'number') return o;
  const type = typeof o.state === 'number' ? o.state : 0;
  return { type, step: o.learningStep || 0, ivl: type === 2 ? Math.max(1, Math.round(o.scheduledDays || o.stability || 1)) : 0, ease: 2.5, reps: o.reps || 0, lapses: o.lapses || 0,
    dueAt: new Date(o.dueAt || Date.now()).toISOString(), lastAt: o.lastReviewAt ? new Date(o.lastReviewAt).toISOString() : undefined, fs: { ...o } };
}

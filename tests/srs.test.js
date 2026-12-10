// Flashcard timing. Most cases are Anki's own unit tests (rslib/src/scheduler: fuzz.rs, review.rs, steps.rs),
// so the site schedules exactly like Anki.
import { test, eq, ok } from './t.js?v=20261210181840';
import * as R from '../js/engine/srs.js?v=20261210181840';

const cfg0 = { ...R.SRS_DEFAULTS, loadBalancer: 'off' };
const now = new Date(2026, 11, 7, 12).getTime(), today = R.dayNum(now, 4), dueToday = new Date(R.dayStart(today, 4)).toISOString();

test('Anki fuzz ranges (fuzz.rs)', () => {
  const fz = (ivl, mn, mx) => [0, 0.5, 0.99].map(f => { const [lo, hi] = R.fuzzBounds(ivl, mn, mx); return Math.floor(lo + f * (1 + hi - lo)); });
  for (const [i, mn, mx, want] of [[1, 1, 1000, [1, 1, 1]], [2.49, 1, 1000, [2, 2, 2]], [2.5, 1, 1000, [2, 3, 4]], [7, 1, 1000, [5, 7, 9]], [17, 1, 1000, [14, 17, 20]], [37, 1, 1000, [33, 37, 41]],
    [2, 2, 1000, [2, 2, 2]], [2, 3, 1000, [3, 4, 4]], [2, 3, 3, [3, 3, 3]], [6.9, 3, 1000, [5, 7, 9]], [19.9, 3, 1000, [17, 20, 23]], [20.1, 3, 1000, [17, 20, 23]], [100, 101, 1000, [101, 105, 108]], [100, 1, 99, [92, 96, 99]], [100, 97, 103, [97, 100, 103]]])
    eq(fz(i, mn, mx), want, `fuzz ${i} [${mn},${mx}]`);
});

const rev = (cfg, f, card) => [2, 3, 4].map(g => R.sm2({ type: 2, ivl: 1, ease: 1.3, reps: 3, lapses: 0, dueAt: dueToday, ...card }, g, now, cfg, f).ivl);
test('Anki review intervals (review.rs)', () => {
  eq(rev(cfg0, 0), [2, 3, 4], 'interval 1, ease 1.3');
  eq(rev({ ...cfg0, ivlMod: 0.1 }, 0), [2, 3, 4], 'interval modifier 0.1');
  eq(rev({ ...cfg0, ivlMod: 0.1 }, 0.99), [2, 4, 6], 'interval modifier 0.1, high fuzz');
  eq(rev({ ...cfg0, ivlMod: 10, maxIvl: 5 }, 0.99), [5, 5, 5], 'maximum interval');
  eq(rev({ ...cfg0, hardIvl: 0.1 }, 0, { ivl: 2 }), [1, 3, 4], 'low Hard multiplier');
});

const lab = (cfg, card) => [1, 2, 3, 4].map(g => R.sm2({ type: 0, step: 0, reps: 0, dueAt: dueToday, ...card }, g, now, cfg, 0.5, { rand2: 0 })._kind);
test('Anki learning steps (steps.rs)', () => {
  eq(lab(cfg0), [[60], [330], [600], [4, 'd']], 'new card, steps 1m 10m');
  eq(lab(cfg0, { type: 1, step: 1 }), [[60], [600], [1, 'd'], [4, 'd']], 'last step');
  eq(lab({ ...cfg0, learnSteps: '10m' }), [[600], [900], [1, 'd'], [4, 'd']], 'one step');
  eq(lab({ ...cfg0, learnSteps: '1m 10m 100m' }, { type: 1, step: 1 }), [[60], [600], [6000], [4, 'd']], 'three steps, middle');
});

test('Anki leeches and relearning', () => {
  const leech = n => !!R.sm2({ type: 2, ivl: 5, ease: 2.5, reps: 9, lapses: n - 1, dueAt: dueToday }, 1, now, cfg0, 0).leech;
  eq([7, 8, 9, 12, 13].map(leech), [false, true, false, true, false], 'leech at threshold 8, then every 4');
  const rl = R.sm2({ type: 3, step: 0, ivl: 3, ease: 2.3, reps: 5, lapses: 1, dueAt: dueToday }, 1, now, cfg0, 0, { rand2: 0 });
  eq([rl.type, rl.ivl, rl.lapses], [3, 1, 1], 'Again while relearning');
  eq(R.sm2({ type: 3, step: 0, ivl: 3, ease: 2.3, reps: 5, lapses: 1, dueAt: dueToday }, 4, now, cfg0, 0).ivl, 4, 'Easy while relearning');
});

test('Anki button labels', () => {
  eq(lab(cfg0).map(k => R.buttonLabel(k, now, 4)), ['<1m', '<6m', '<10m', '4d']);
  eq(R.buttonLabel([34, 'd'], now, 4), '1.1mo');
  eq([R.buttonLabel([30], now, 4), R.buttonLabel([70], now, 4)], ['<30s', '<1m']);
  eq(R.buttonLabel([1500], now, 4), '25m');
});

test('FSRS: intervals grow, and Again is shorter than Good', async () => {
  await R.fsrsScheduler(0.9);
  const cfg = { ...cfg0, algo: 'fsrs' };
  let c = R.newCard(now), t = now;
  const ivls = [];
  for (let i = 0; i < 5; i++) { c = R.fsrsNext(c, 3, t, cfg, 0.5); t = new Date(c.dueAt).getTime() + 3600e3; if (c.type === 2) ivls.push(c.ivl); }
  ok(ivls.length >= 3, 'graduates to review: ' + ivls);
  ok(ivls.every((v, i) => !i || v > ivls[i - 1]), 'Good keeps growing: ' + ivls);
  const again = R.fsrsNext(c, 1, t, cfg, 0.5), good = R.fsrsNext(c, 3, t, cfg, 0.5);
  ok(new Date(again.dueAt) < new Date(good.dueAt), 'Again comes back sooner');
  eq(again.lapses, (c.lapses || 0) + 1, 'Again counts a lapse');
});

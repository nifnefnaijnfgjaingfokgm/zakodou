// Fitting FSRS to a learner's own reviews (js/engine/fit.js), on a simulated learner.
import { test, eq, ok } from './t.js?v=20261210181840';
import * as R from '../js/engine/srs.js?v=20261210181840';
import * as Fit from '../js/engine/fit.js?v=20261210181840';

/** Reviews of a learner who remembers by FSRS-7 with weights w: random gaps, grade 1 when forgotten, else 3. */
async function simulate(w, nCards = 160, perCard = 6, seed = 7) {
  const sched = await R.fsrsScheduler(0.9), Alg = sched.model.algorithm.constructor, alg = new Alg(w, sched.model.bounds);
  let s = seed >>> 0; const rand = () => ((s = Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 >>> 0) / 2 ** 32);
  const cards = {}, t0 = Date.UTC(2026, 0, 1);
  for (let c = 0; c < nCards; c++) {
    let t = t0 + c * 36e5, state = null; const log = [];
    for (let i = 0; i < perCard; i++) {
      const dt = i ? Math.exp(Math.log(0.3) + rand() * Math.log(40 / 0.3)) : 0; // 7 hours to 40 days
      t += dt * 864e5;
      const g = !state ? (rand() < 0.3 ? 1 : 3) : rand() < alg.curve(dt, state).retrievability ? 3 : 1;
      log.push([t, g, 1, i ? 2 : 0, 4000]); state = alg.next_state(state, dt, g);
    }
    cards['r:' + String.fromCharCode(0x4e00 + c)] = { log };
  }
  return cards;
}

test('fit: clipping keeps weights in FSRS-7 bounds and in order', () => {
  const c = Fit.clip(Array(34).fill(-5));
  ok(c.every(Number.isFinite), 'finite'); eq(c[4], 1, 'difficulty at its minimum');
  const d = Fit.clip([5, 3, 2, 1, ...Array(30).fill(0.5)]);
  ok(d[1] >= d[0] && d[2] >= d[1] && d[3] >= d[2], 'starting stabilities rise with the grade');
});

test('fit: only cards whose whole history is kept are replayed', () => {
  const h = Fit.histories({ 'r:日': { log: [[1, 3, 1, 0, 0], [864e5 + 1, 3, 3, 2, 0]] }, 'r:月': { log: [[1, 3, 9, 2, 0]] }, 'x:y': { log: [[1, 3, 1, 0, 0]] } });
  eq(h.cards.length, 1, 'one card'); eq(h.used, 2, 'two reviews'); eq(h.skipped, 1, 'one review skipped');
  eq(h.cards[0].steps.map(s => [s.rating, Math.round(s.dt)]), [[3, 0], [3, 1]]);
});

test('fit: too few reviews says so and changes nothing', async () => {
  const sched = await R.fsrsScheduler(0.9), defaults = await R.fsrsDefaults();
  const r = await Fit.fit({ sched, defaults, cards: await simulate(defaults, 20, 4) });
  eq(r.ok, false); eq(r.reason, 'few');
});

test('fit: recovers a learner who remembers better than the defaults assume', async () => {
  const sched = await R.fsrsScheduler(0.9), defaults = await R.fsrsDefaults();
  const truth = Fit.clip(defaults.map((v, i) => i < 4 ? v * 4 : i === 26 ? 0.97 : v)); // longer first memories, slower forgetting
  const cards = await simulate(truth, 200, 7);
  const r = await Fit.fit({ sched, defaults, cards, budgetMs: 12000 });
  ok(r.ok, `fitted weights should beat the defaults on held-out cards: ${r.before.loss.toFixed(4)} → ${r.after.loss.toFixed(4)}`);
  ok(r.after.loss < r.before.loss - 0.005, 'by a clear margin');
  ok(Math.abs(r.after.predicted - r.after.actual) < Math.abs(r.before.predicted - r.before.actual), 'better calibrated');
  const s2 = await R.fsrsScheduler(0.9, r.weights);
  ok(s2.model.config.weights.every((v, i) => Math.abs(v - r.weights[i]) < 1e-9), 'the scheduler takes the fitted weights');
  await R.fsrsScheduler(0.9); // back to the defaults for other tests
});

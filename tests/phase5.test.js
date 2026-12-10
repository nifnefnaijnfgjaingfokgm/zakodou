// Pitch tracking and scoring (engine/pitch.js), Insights statistics (engine/insights.js), forecasts
// (engine/forecast.js) and the answer log (engine/log.js), on synthetic data with known answers.
import { test, eq, ok } from './t.js?v=20261210175746';
import * as P from '../js/engine/pitch.js?v=20261210175746';
import * as I from '../js/engine/insights.js?v=20261210175746';
import * as Fc from '../js/engine/forecast.js?v=20261210175746';
import * as Log from '../js/engine/log.js?v=20261210175746';

const RATE = 16000;
const frames = (hz, n) => Array(n).fill(hz);
const near = (a, b, tol) => Math.abs(a - b) <= tol;

test('pitch: YIN finds a steady pitch within 1%', () => {
  for (const f of [90, 140, 220, 330]) {
    const tr = P.track(P.synth(frames(f, 40), RATE), RATE), mid = tr.slice(5, 30).filter(x => x.conf > 0.7);
    ok(mid.length > 20, `${f} Hz: voiced`);
    ok(mid.every(x => near(x.f, f, f * 0.01)), `${f} Hz: got ${mid.map(x => x.f.toFixed(1)).slice(0, 5)}`);
  }
});

test('pitch: silence and noise are not voiced', () => {
  let s = 1; const noise = new Float32Array(RATE * 0.5).map(() => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.2);
  const c = P.clean(P.track(noise, RATE));
  ok(c.st.filter(v => v != null).length < 5, 'noise gives (almost) no line');
  const q = P.clean(P.track(new Float32Array(RATE * 0.5), RATE));
  eq(q.voicedFrom, -1, 'silence gives none');
});

test('pitch: octave jumps are folded back, gaps bridged, blips dropped', () => {
  const raw = Array.from({ length: 80 }, (_, i) => ({ f: 150, conf: 0.95, rms: 0.1 }));
  raw[30].f = 300; raw[31].f = 300; raw[50].f = 75;           // octave errors
  for (let i = 40; i < 46; i++) raw[i] = { f: 0, conf: 0, rms: 0.01 }; // a 60 ms consonant gap
  for (let i = 70; i < 80; i++) raw[i] = { f: 0, conf: 0, rms: 0 };
  raw[74] = { f: 400, conf: 0.9, rms: 0.1 };                    // a 10 ms blip after the speech
  const c = P.clean(raw);
  ok(c.st.slice(2, 68).every(v => v != null && Math.abs(v) < 0.3), 'one flat line at the median, no jumps: ' + c.st.slice(28, 34).map(v => v?.toFixed(2)));
  eq(c.st[74], null, 'blip removed');
  ok(near(c.median, 150, 0.5), 'median 150 Hz');
});

test('pitch: a long pause stays a gap', () => {
  const raw = Array.from({ length: 100 }, () => ({ f: 150, conf: 0.95, rms: 0.1 }));
  for (let i = 40; i < 65; i++) raw[i] = { f: 0, conf: 0, rms: 0.001 };
  const c = P.clean(raw);
  ok(c.st.slice(42, 63).every(v => v == null), '250 ms pause not filled');
  eq(P.pauses(c.st, c.voicedFrom, c.voicedTo).length, 1, 'one pause found');
});

// A word pattern as units (one per mora) and a voice that follows a pattern (h/l per mora, 20 frames each).
const units = (hs, w = 0) => [...hs].map(c => ({ h: c === 'H', w }));
const voice = hs => [...hs].flatMap(c => frames(c === 'H' ? 200 : 150, 20));
const scoreOf = (want, said) => P.score(units(want), P.clean(P.track(P.synth([...frames(0, 10), ...voice(said), ...frames(0, 10)], RATE), RATE)));

test('pitch: the right pattern scores high, the wrong one low', () => {
  for (const [want, wrong] of [['LHHH', 'HLLL'], ['HLLL', 'LHHH'], ['LHLL', 'LHHH'], ['LHHL', 'HLLL']]) {
    const good = scoreOf(want, want), bad = scoreOf(want, wrong);
    ok(good.score >= 85, `${want} said right: ${good.score}`);
    ok(bad.score <= 40, `${want} said as ${wrong}: ${bad.score}`);
  }
  const r = scoreOf('HLLL', 'HLLL');
  ok(r.words.get(0).drop?.got, 'the fall after the first mora is found');
  ok(!scoreOf('HLLL', 'LHHH').words.get(0).drop.got, 'and missed when flat');
});

test('pitch: words are scored apart, and pauses split phrases', () => {
  const u = [...units('LHH', 0), { gap: true }, ...units('HLL', 1)];
  const sig = P.synth([...frames(0, 10), ...voice('LHH'), ...frames(0, 25), ...voice('LHH'), ...frames(0, 10)], RATE);
  const r = P.score(u, P.clean(P.track(sig, RATE)));
  ok(r.words.get(0).score >= 85, 'first word right: ' + r.words.get(0).score);
  ok(r.words.get(1).score <= 40, 'second word wrong: ' + r.words.get(1).score);
});

test('insights: normal tail and Benjamini–Hochberg', () => {
  ok(near(I.upper(0), 0.5, 1e-6) && near(I.upper(1.96), 0.025, 1e-3) && near(I.upper(-1.96), 0.975, 1e-3), 'tail values');
  const t = I.bh([{ p: 0.001 }, { p: 0.02 }, { p: 0.03 }, { p: 0.5 }], 0.1);
  eq(t.map(x => x.sig), [true, true, true, false], 'BH keeps the first three at q = 0.1');
});

/** A simulated log: n answers over 6 days, items 'a0'…'a59' with feature by i % 6; group 0 missed at rate p0. */
function simLog(n, p0, p, seed = 5) {
  let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, out = [], t0 = Date.UTC(2026, 0, 1);
  for (let k = 0; k < n; k++) { const i = Math.floor(r() * 60), bad = r() < (i % 6 === 0 ? p0 : p); out.push([t0 + Math.floor(r() * 6) * 864e5 + k * 1000, 'a' + i, 'r', bad ? 1 : 3, 4000, null, null, { st: 2 }]); }
  return out;
}
const describe = id => ({ features: [['g' + (+id.slice(1) % 6), 'group ' + (+id.slice(1) % 6), 'part']] });

test('insights: finds a planted pattern, and nothing when there is none', () => {
  const a = I.prepare(simLog(1500, 0.4, 0.12), Log.wrong);
  ok(I.readiness(a).ready, 'ready');
  const sig = I.patterns(a, describe).filter(t => t.sig && t.ratio > 1);
  eq(sig.map(t => t.key), ['part:g0'], 'only the planted group');
  let false_ = 0;
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) false_ += I.patterns(I.prepare(simLog(1500, 0.12, 0.12, seed), Log.wrong), describe).filter(t => t.sig && t.ratio > 1 && t.family === 'part').length;
  // With no real pattern, each run has about a 10% chance (the false discovery rate) of one fluke.
  ok(false_ <= 3, `about no pattern in data without one (false finds over 8 runs: ${false_})`);
});

test('insights: first showings and lookups are left out; not ready on little data', () => {
  const e = [[1, 'x', 'r', 1, 0, null, null, { st: 0 }], [2, 'x', 'lookup', 0, 0], [3, 'x', 'r', 3, 0, null, null, { st: 2 }]];
  eq(I.prepare(e, Log.wrong).length, 1, 'one answer counted');
  ok(!I.readiness(I.prepare(simLog(100, 0.1, 0.1), Log.wrong)).ready, 'not ready under 150');
});

test('insights: confusions and slips', () => {
  const a = [['未', '末'], ['末', '未'], ['士', '土']].map(([g, w], k) => ({ id: w, kind: 'quiz', wrong: true, given: g, want: w, t: k }));
  eq(I.confusions(a).map(c => c.n), [2], 'the pair mixed up both ways counts twice; once is not enough');
  const s = I.slips([{ wrong: true, given: 'がこう', want: 'がっこう' }, { wrong: true, given: 'いぬ', want: 'ねこ' }], (r, w) => r.replace('っ', '') === w ? 'small っ' : null);
  eq([s.total, s.kinds], [2, [['small っ', 1]]], 'slips');
});

test('forecast: Wilson interval and finish dates', () => {
  const [lo, hi] = Fc.wilson(90, 100); ok(lo > 0.82 && lo < 0.84 && hi > 0.94 && hi < 0.95, `wilson ${lo} ${hi}`);
  const f = Fc.finish({ remaining: 100, learning: 0, pace: [10, 5], known: { days: 12 } });
  ok(f.started === 10 && f.known === 22, 'at 10 a day, started in 10 days and known 12 later');
  ok(f.low <= f.known && f.high >= f.known, 'range around it');
  eq(Fc.finish({ remaining: 0, learning: 0, pace: [1, 1], known: { days: 12 } })?.done, true, 'done');
  eq(Fc.finish({ remaining: 10, learning: 0, pace: [0, 0], known: { days: 12 } }), null, 'no pace, no date');
});

test('log: adds, reads back, drops and counts mistakes', async () => {
  await Log.clear();
  const e = Log.add({ id: '日', kind: 'r', score: 1, ms: 3000 }); Log.add({ id: '月', kind: 'quiz', score: 1, ms: 2000, given: '月', want: '月' });
  const all = await Log.all(); eq(all.length, 2, 'two entries');
  ok(Log.wrong(all[0]) && !Log.wrong(all[1]), 'Again is a miss, a right quiz answer is not');
  ok(Log.wrong([0, 'p', 'pitch', 40]) && !Log.wrong([0, 'p', 'pitch', 70]), 'pitch under 50 is a miss');
  Log.drop(e); eq((await Log.all()).length, 1, 'dropped on undo');
  await Log.clear();
});

// Placement levels on the real data. The kanji placement test once showed N5 learners words with harder kanji
// (fixed Dec 9); the vocabulary test, added later, brought it back. Both now use S.placeLevel; this checks it on every
// JLPT word, so a level's section can only show that level's kanji.
import * as St from '../js/engine/store.js?v=20261210175746';
test('placement: every word is tested at a level that covers all its kanji (real data)', async () => {
  const get = async p => { const u = new URL('../data/' + p, import.meta.url); // Node reads the file, a browser fetches it
    return u.protocol === 'file:' ? JSON.parse((await import('node:fs')).readFileSync(u, 'utf8')) : (await fetch(u)).json(); };
  const idx = await Promise.all(St.ORDER.map(l => get(`${l}/index.json`)));
  const words = (await Promise.all(St.ORDER.map(l => get(`words/${l}.json`)))).flat();
  const saved = St.data.by;
  St.data.by = new Map(idx.flatMap((d, i) => d.kanji.map(k => [k.c, { ...k, lv: St.ORDER[i] }])));
  try {
    const at = c => St.ORDER.indexOf(St.data.by.get(c)?.lv);
    let n = 0, moved = 0;
    for (const w of words) {
      const lv = St.placeLevel(w); if (!lv) continue; n++;
      const i = St.ORDER.indexOf(lv);
      ok(i >= St.ORDER.indexOf(w.l), `${w.w}: never easier than its own level`);
      for (const c of w.k || '') ok(at(c) <= i, `${w.w} (${w.l}) is placed at ${lv}, but ${c} is ${St.data.by.get(c)?.lv}`);
      if (lv !== w.l) moved++;
    }
    ok(n > words.length * 0.95, `almost every word gets a level (${n} of ${words.length})`);
    ok(moved > 0, 'some words move up to their kanji');
    const n5 = words.filter(w => St.placeLevel(w) === 'N5');
    ok(n5.length >= 200, `the N5 section still has plenty of words (${n5.length})`);
    ok(n5.every(w => [...(w.k || '')].every(c => St.data.by.get(c)?.lv === 'N5')), 'the N5 section has only N5 kanji');
    const kaisha = words.find(w => w.w === '会社' && w.l === 'N5');
    if (kaisha && St.data.by.get('社')?.lv === 'N4') eq(St.placeLevel(kaisha), 'N4', '会社 is tested with N4');
    eq(St.placeLevel({ w: '薔薇', k: '薔薇', l: 'N1' }), null, 'a kanji outside the lists: not tested');
  } finally { St.data.by = saved; }
});

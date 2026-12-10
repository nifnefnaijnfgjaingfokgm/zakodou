// The vocab course (#/words) and its placement test (#/words/test).
// The course: words of the levels you choose, most common first, with their own daily limit (see the vocab course
// in engine/store.js). The page shows each level's progress and when, at your pace, you'd finish it.
// The test estimates how many words you know: at each level it samples words from three frequency bands, asks whether
// you know each, and checks every "yes" with a meaning question, so guessing doesn't inflate the estimate.
import * as S from '../engine/store.js?v=20261210175746';
import * as Log from '../engine/log.js?v=20261210175746';
import * as Fc from '../engine/forecast.js?v=20261210175746';
import { app, ctx, esc, num } from './ui.js?v=20261210175746';

const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '–';
const wordsOf = lv => S.data.words.filter(w => w.l === lv).sort((a, b) => a.n - b.n);
const idOf = w => 'r:word:' + w.i;
/** The words a level's section of the test uses: those whose placement level (S.placeLevel: the harder of the word's
 *  level and its kanji's) is this level, so the N5 section shows only N5 kanji. A word listed lower than its kanji is
 *  tested with the harder level, so every word still counts once. The more common words of lower lists come first. */
const testWords = lv => S.data.words.filter(w => w.g?.length && S.placeLevel(w) === lv).sort((a, b) => S.ORDER.indexOf(a.l) - S.ORDER.indexOf(b.l) || a.n - b.n);

export async function wordsPage(arg) {
  const me = ctx.token;
  app.innerHTML = '<h1>Vocabulary</h1><div class="card"><p class="muted">Loading the word lists…</p></div>';
  await S.allWords(); if (me !== ctx.token) return;
  if (arg === 'test') return test();
  page();
}

/** Each level: words, started, known; and the forecast for the course's levels, one after another. */
function levels() {
  const v = S.vocab(), cards = S.state.cards, inCourse = new Set(v.levels);
  const all = S.data.words.filter(w => inCourse.has(w.l)).map(idOf);
  const p = [Fc.pace(cards, all, 28), Fc.pace(cards, all, 7)], lag = Fc.daysToKnown(cards, Object.keys(cards).filter(id => id.startsWith('r:word:')));
  let before = 0; // words still to start in the course's earlier levels
  return S.ORDER.map(lv => {
    const ws = wordsOf(lv), st = ws.map(w => S.itemStatus('word:' + w.i));
    const known = st.filter(x => x === 'known').length, learning = st.filter(x => x === 'learning').length, left = ws.length - known - learning;
    let fc = null;
    if (inCourse.has(lv) && v.on) { fc = Fc.finish({ remaining: before + left, learning, pace: p, known: lag }); before += left; }
    return { lv, total: ws.length, known, learning, left, fc, inCourse: inCourse.has(lv) };
  }).concat([{ pace: p, lag }]);
}
const fcText = fc => !fc ? '<span class="muted">no forecast yet: start some words first</span>' : fc.done ? '✓ done'
  : `${fc.started ? `all started ${Fc.when(fc.started)}` : 'all started'}, known ${Fc.when(fc.known)} <span class="muted small">(likely ${Fc.span(fc.low, fc.high)})</span>`;

function page() {
  const v = S.vocab(), rows = levels(), meta = rows.pop(), next = v.on ? S.vocabNext().slice(0, 16) : [];
  const test = S.state.settings.vocabTest, total = rows.reduce((a, r) => a + r.total, 0), knownAll = rows.reduce((a, r) => a + r.known, 0);
  const q = S.queue(), course = rows.filter(r => r.inCourse), cfc = v.on ? course.at(-1)?.fc : null;
  app.innerHTML = `<h1>Vocabulary course</h1>
  <div class="card"><p>Learn the JLPT words level by level, most common first, as flashcards with example sentences. Each word gets a reading card; once it graduates, cloze, production and listening cards follow (each can be turned off in Settings → Flashcards).</p>
    <p class="small muted">Without the course, words come only once you know their kanji, taking turns with new kanji. With it on, they come on their own schedule and daily limit instead, kanji or not.</p>
    <div class="field"><label for="vc-on">Vocabulary course</label><select id="vc-on"><option value="1"${v.on ? ' selected' : ''}>On</option><option value=""${v.on ? '' : ' selected'}>Off</option></select></div>
    <div class="field"><span>Levels<br><span class="small muted">Studied in this order, finishing one before the next</span></span><span class="navpick">${S.ORDER.map(lv => `<label><input type="checkbox" data-vl="${lv}"${v.levels.includes(lv) ? ' checked' : ''}> ${lv} <span class="muted small">${num(wordsOf(lv).length)}</span></label>`).join('')}</span></div>
    <div class="field"><label for="vc-n">New words a day<br><span class="small muted">On top of new kanji. Each new word brings 5 to 10 reviews in its first month</span></label><span class="count"><input type="number" id="vc-n" min="0" max="200" value="${v.perDay}" inputmode="numeric"><span class="muted small">0 to 200</span></span></div>
    <div class="field"><label for="vc-g">Wait for kanji<br><span class="small muted">Only start words whose kanji you're already learning</span></label><select id="vc-g"><option value=""${v.gate ? '' : ' selected'}>No</option><option value="1"${v.gate ? ' selected' : ''}>Yes</option></select></div>
    <p class="msg" id="vc-msg" aria-live="polite">${v.on ? `Today: ${q.vocabLeft ?? 0} new words left to start${(S.today().vn || 0) ? `, ${S.today().vn} started` : ''}. <a href="#/study">Study now</a>` : ''}</p></div>
  <div class="card"><h2>Words by level</h2><p class="small muted">Known: an interval of 3 weeks or more, or marked as known. Forecasts use your pace of new words over the last 28 days (and last 7, for the range)${meta.lag ? ` and the ${Math.round(meta.lag.days)} days your words take to reach 3 weeks (median of ${meta.lag.n})` : ', plus about 35 days to reach 3 weeks, the usual time with the default steps, until your own cards show how long it takes you'}.</p>
    <table class="hist vc-lv"><thead><tr><th>Level</th><th>Words</th><th>Known</th><th>Learning</th><th></th><th>Forecast</th></tr></thead><tbody>
    ${rows.map(r => `<tr${r.inCourse ? ' class="on"' : ''}><td><b>${r.lv}</b></td><td>${num(r.total)}</td><td>${num(r.known)}</td><td>${num(r.learning)}</td>
      <td><div class="bar"><i class="a" style="width:${r.known / r.total * 100}%"></i><i class="b" style="width:${r.learning / r.total * 100}%"></i></div></td>
      <td class="small">${!v.on ? (r.inCourse ? '<span class="muted">in the course (off)</span>' : '') : r.inCourse ? fcText(r.fc) : '<span class="muted">not in the course</span>'}</td></tr>`).join('')}</tbody></table>
    <p>${num(knownAll)} of ${num(total)} JLPT words known (${pct(knownAll, total)}). ${v.on ? `Pace: ${meta.pace[0].toFixed(1)} new words a day over 28 days, ${meta.pace[1].toFixed(1)} over 7.` : ''}</p>
    ${cfc && !cfc.done ? `<p><b>The whole course (${v.levels.join(', ')}):</b> ${fcText(cfc)}.</p>` : ''}
    ${v.on && v.perDay && !meta.pace[0] ? `<p class="small muted">At ${v.perDay} words a day, the course would take about ${Math.round(course.reduce((a, r) => a + r.left, 0) / v.perDay)} days to start; the forecast appears once you've started some.</p>` : ''}</div>
  ${v.on ? `<div class="card"><h2>Coming next</h2>${next.length ? `<div class="read-need">${next.map(w => `<span class="chip" lang="ja" title="${esc(w.r + ' · ' + w.g.slice(0, 2).join('; '))}">${esc(w.w)}</span>`).join('')}</div>` : '<p class="muted">Every word of these levels is started or known.</p>'}</div>` : ''}
  <div class="card"><h2>Placement test</h2><p>${test ? `Last test, ${new Date(test.at).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' })}: about <b>${num(test.size)}</b> words known (likely ${num(test.low)} to ${num(test.high)}).` : 'Already know some Japanese? A short test estimates how many of these words you know, and can mark the ones you clearly know so the course skips them.'}</p>
    <p class="small muted">About 15 words a level, from common to less common. Say whether you know each; every "yes" is checked with a meaning question. It stops at the first level where you know under half.</p>
    <a class="btn primary" href="#/words/test">${test ? 'Take it again' : 'Take the test'}</a></div>`;
  const $ = q => app.querySelector(q), msg = t => { $('#vc-msg').textContent = t; };
  const set = async (x, t) => { await S.setVocab(x); page(); msg(t); };
  $('#vc-on').onchange = e => set({ on: !!e.target.value }, e.target.value ? 'Vocabulary course on: new words come with your flashcards.' : 'Vocabulary course off: words follow your kanji again.');
  $('#vc-g').onchange = e => set({ gate: !!e.target.value }, e.target.value ? 'Words now wait for their kanji.' : "Words no longer wait for their kanji.");
  $('#vc-n').onchange = e => { const n = Math.min(200, Math.max(0, Math.round(+e.target.value) || 0)); set({ perDay: n }, `${n} new words a day.`); };
  app.querySelectorAll('[data-vl]').forEach(b => b.onchange = () => {
    const lv = S.ORDER.filter(l => app.querySelector(`[data-vl="${l}"]`).checked);
    if (!lv.length) { b.checked = true; return msg('Keep at least one level.'); }
    set({ levels: lv }, `Levels: ${lv.join(', ')}.`);
  });
}

/* ---------- The placement test ---------- */
const PER_BAND = 5, BANDS = 3;
const shuffle = a => S.shuffle(a);
function sample(lv) {
  const ws = testWords(lv), n = ws.length, qs = [];
  for (let b = 0; b < BANDS; b++) {
    const band = ws.slice(Math.floor(b * n / BANDS), Math.floor((b + 1) * n / BANDS));
    for (const w of shuffle(band).slice(0, PER_BAND)) qs.push({ w, band: b, size: band.length, from: Math.floor(b * n / BANDS) });
  }
  return shuffle(qs);
}
/** Four meanings: the word's and three of other words of the level that don't share a gloss with it. */
function choices(w, lv) {
  const mine = new Set(w.g), pool = shuffle(testWords(lv).filter(x => x !== w && !x.g.some(g => mine.has(g))));
  const out = [w.g.slice(0, 2).join('; ')];
  for (const x of pool) { const t = x.g.slice(0, 2).join('; '); if (!out.includes(t)) out.push(t); if (out.length === 4) break; }
  return { right: out[0], opts: shuffle(out) };
}

function test() {
  const me = ctx.token, levels = S.ORDER, results = []; // per level: { lv, bands: [[asked, known]], said, missed }
  let li = 0, qs = [], qi = 0, cur;
  const start = () => { qs = sample(levels[li]); qi = 0; cur = { lv: levels[li], bands: Array.from({ length: BANDS }, () => [0, 0]), said: 0, missed: 0, qs }; results.push(cur); ask(); };
  const record = (q, known, info) => {
    cur.bands[q.band][0]++; if (known) cur.bands[q.band][1]++;
    Log.add({ id: 'word:' + q.w.i, kind: 'vocabtest', score: known ? 1 : 0, ms: performance.now() - shown, given: info.given, want: info.want, extra: { lv: cur.lv, band: q.band, said: info.said } });
    q.known = known;
    if (++qi < qs.length) return ask();
    const k = cur.bands.reduce((a, b) => a + b[1], 0), n = cur.bands.reduce((a, b) => a + b[0], 0);
    if (k / n >= 0.5 && ++li < levels.length) return start();
    result();
  };
  let shown = 0;
  const ask = () => {
    if (me !== ctx.token) return;
    const q = qs[qi]; shown = performance.now();
    app.innerHTML = `<h1>Vocabulary test</h1><div class="card pl-q"><p class="small muted">${cur.lv} · word ${qi + 1} of ${qs.length}</p><p>Do you know this word?</p>
      <div class="pl-k pl-w" lang="ja">${esc(q.w.w)}</div>
      <div class="row" style="justify-content:center"><button class="btn primary" id="vt-y"><kbd class="key">1</kbd> Yes</button><button class="btn" id="vt-n"><kbd class="key">2</kbd> No</button></div>
      <p class="small muted">Yes means you know what it means, not just its reading. A "yes" is checked next.</p></div>`;
    const yes = () => check(q), no = () => record(q, false, { given: '?', want: q.w.g[0], said: 'no' });
    app.querySelector('#vt-y').onclick = yes; app.querySelector('#vt-n').onclick = no;
    ctx.keys = e => { if (e.key === '1') yes(); else if (e.key === '2') no(); else return false; return true; };
  };
  const check = q => {
    const { right, opts } = choices(q.w, cur.lv);
    app.innerHTML = `<h1>Vocabulary test</h1><div class="card pl-q"><p class="small muted">${cur.lv} · word ${qi + 1} of ${qs.length}</p><p>Which meaning?</p>
      <div class="pl-k pl-w" lang="ja">${esc(q.w.w)}</div>
      <div class="pl-opts">${opts.map((m, i) => `<button class="btn" data-i="${i}"><span class="muted small">${i + 1}</span> ${esc(m)}</button>`).join('')}</div></div>`;
    const pick = i => { const ok = opts[i] === right; cur.said++; if (!ok) cur.missed++; record(q, ok, { given: opts[i], want: right, said: 'yes' }); };
    app.querySelectorAll('[data-i]').forEach(b => b.onclick = () => pick(+b.dataset.i));
    ctx.keys = e => { const n = '1234'.indexOf(e.key); if (n < 0) return false; pick(n); return true; };
  };
  const result = () => {
    ctx.keys = null;
    // Each band: its share known (the sample's), times its size. The range adds up each band's Wilson interval
    // (a cautious range: band errors aren't all in the same direction). Levels not reached count as unknown.
    let size = 0, low = 0, high = 0;
    const rows = results.map(r => {
      const ws = testWords(r.lv), n = ws.length;
      let est = 0, lo = 0, hi = 0;
      r.bands.forEach(([a, k], b) => { const bandN = Math.floor((b + 1) * n / BANDS) - Math.floor(b * n / BANDS), [l, h] = Fc.wilson(k, a); est += bandN * k / a; lo += bandN * l; hi += bandN * h; });
      size += est; low += lo; high += hi;
      return { ...r, est, lo, hi, n };
    });
    const said = results.reduce((a, r) => a + r.said, 0), missed = results.reduce((a, r) => a + r.missed, 0);
    // Bands where every sampled word was known: the course can skip them.
    const sure = []; for (const r of results) r.bands.forEach(([a, k], b) => { if (a && k === a) sure.push([r.lv, b]); });
    const sureWords = sure.flatMap(([lv, b]) => { const ws = testWords(lv), n = ws.length; return ws.slice(Math.floor(b * n / BANDS), Math.floor((b + 1) * n / BANDS)); })
      .filter(w => S.itemStatus('word:' + w.i) === 'new');
    const startAt = rows.find(r => r.est / r.n < 0.8)?.lv || levels.at(-1);
    S.state.settings.vocabTest = { at: Date.now(), size: Math.round(size), low: Math.round(low), high: Math.round(high), by: rows.map(r => [r.lv, Math.round(r.est)]) }; S.save();
    const band = ['most common third', 'middle third', 'least common third'];
    app.innerHTML = `<h1>Vocabulary test</h1><div class="card"><h2>About ${num(Math.round(size))} words</h2>
      <p>Of the JLPT words tested, you likely know between ${num(Math.round(low))} and ${num(Math.round(high))}. ${results.length < levels.length ? `It stopped at ${results.at(-1).lv}, where you knew under half; harder levels count as unknown.` : 'You reached every level.'}</p>
      <div class="pl-res-wrap"><table class="pl-res"><tr><th>Level</th><th>Estimate</th>${band.map(b => `<th>${b}</th>`).join('')}</tr>
        ${rows.map(r => `<tr><td>${r.lv}</td><td><b>${num(Math.round(r.est))}</b> of ${num(r.n)}</td>${r.bands.map(([a, k]) => `<td>${k} of ${a}</td>`).join('')}</tr>`).join('')}</table></div>
      <p class="small muted">Each level's section uses only that level's kanji: a word listed at a lower level than its kanji (会社 is an N5 word with N4 kanji) is tested, and counted, with the harder level.</p>
      ${said ? `<p class="small muted">You said yes to ${said} words and picked the right meaning for ${said - missed}${missed ? `; the other ${missed} count as not known` : ''}.</p>` : ''}
      <div class="row">${sureWords.length ? `<button class="btn primary" id="vt-know">Mark ${num(sureWords.length)} words as known</button>` : ''}
        <button class="btn" id="vt-course">Start the course at ${startAt}</button><a class="btn" href="#/words">Back to the course</a></div>
      ${sureWords.length ? `<p class="small muted">Those are the words in the bands where you knew every word tested (${sure.map(([lv, b]) => `${lv} ${band[b]}`).join(', ')}). Known words are skipped by the course; you can undo it word by word.</p>` : ''}
      <p class="msg" id="vt-msg" aria-live="polite"></p></div>`;
    const msg = t => { app.querySelector('#vt-msg').textContent = t; };
    app.querySelector('#vt-know')?.addEventListener('click', e => { const t = Date.now(); for (const w of sureWords) S.state.learned['word:' + w.i] ??= t; S.save(); e.target.disabled = true; msg(`Marked ${num(sureWords.length)} words as known.`); });
    app.querySelector('#vt-course').onclick = async () => { const from = levels.indexOf(startAt); await S.setVocab({ on: true, levels: levels.slice(from, from + 2) }); msg(`The vocabulary course is on, with ${levels.slice(from, from + 2).join(' and ')}.`); };
  };
  start();
}

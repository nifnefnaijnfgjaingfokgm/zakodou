// The weekly report (#/report): the last 7 days next to the 7 before, true retention, finish forecasts, reading and
// listening, the week's mistakes, and how much of a text you chose you can read (measured again whenever you like).
// Everything comes from your cards' review lists, the day totals and the answer log, on this device.
import * as S from '../engine/store.js?v=20261210175746';
import * as Log from '../engine/log.js?v=20261210175746';
import * as Fc from '../engine/forecast.js?v=20261210175746';
import { app, ctx, esc, num } from './ui.js?v=20261210175746';

const DAY = Fc.DAY, pc = v => v == null ? '–' : Math.round(v * 100) + '%';
const mins = ms => ms >= 36e5 ? `${(ms / 36e5).toFixed(1)} h` : `${Math.round(ms / 6e4)} min`;
/** Totals over study days offset a..b (0 = today, -6 = six days ago). */
function days(a, b) {
  const t = { r: 0, n: 0, vn: 0, rv: 0, rm: 0, lm: 0, rc: 0, tf: 0, studied: 0 };
  for (let i = a; i >= b; i--) { const d = S.state.days[S.dayKeyAt(i)]; if (!d) continue; for (const k in t) if (k !== 'studied') t[k] += +d[k] || 0; if (d.r || d.rm) t.studied++; }
  return t;
}
const change = (now, before, unit = '') => {
  if (!before && !now) return '';
  if (!before) return '<span class="up">new this week</span>';
  const d = (now - before) / before; if (Math.abs(d) < 0.05) return '<span class="muted">about the same</span>';
  return `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.round(Math.abs(d) * 100)}%${unit}</span>`;
};

export async function reportPage() {
  const me = ctx.token, now = Date.now(), cards = S.state.cards;
  app.innerHTML = '<h1>Weekly report</h1><div class="card"><p class="muted">Adding up your week…</p></div>';
  const [log] = await Promise.all([Log.all(), S.allWords()]); if (me !== ctx.token) return;
  const w = days(0, -6), p = days(-7, -13);
  const actW = Fc.activity(cards, now - 7 * DAY, now), actP = Fc.activity(cards, now - 14 * DAY, now - 7 * DAY);
  const retW = Fc.retention(cards, { days: 7, now }), retP = Fc.retention(cards, { days: 7, now: now - 7 * DAY }), ret30 = Fc.retention(cards, { days: 30, now });
  const target = +S.state.settings.retention || 0.9;

  // The week's mistakes, by item: the answer log's wrong answers (not lookups), most first.
  const from = now - 7 * DAY, wrong = new Map();
  for (const e of log) if (e[0] >= from && e[2] !== 'lookup' && Log.wrong(e)) { const x = wrong.get(e[1]) || { id: e[1], n: 0, kinds: new Set(), given: null, want: null }; x.n++; x.kinds.add(e[2]); if (e[5] && e[5] !== '?') { x.given = e[5]; x.want = e[6]; } wrong.set(e[1], x); }
  const top = [...wrong.values()].sort((a, b) => b.n - a.n).slice(0, 12);
  const label = id => { if (S.data.by.has(id)) return id; if (id.startsWith('word:')) return S.data.word.get(id)?.w || id; if (id.startsWith('kana:')) return id.slice(5); if (id.startsWith('text:')) return 'text ' + id.slice(5); return id.replace(/^grammar:/, ''); };
  const href = id => S.data.by.has(id) ? `#/k/${encodeURIComponent(id)}` : id.startsWith('word:') ? `#/search?q=${encodeURIComponent(label(id))}` : id.startsWith('grammar:') ? `#/grammar/${id.slice(8)}` : id.startsWith('text:') ? `#/read/${id.slice(5)}` : null;

  // Forecasts: your study sets' kanji, the vocabulary course, and every JLPT kanji.
  const kanjiIds = Object.keys(cards).filter(id => id[0] === 'r' && S.data.by.has(id.slice(2)));
  const kp = [Fc.pace(cards, kanjiIds, 28, now), Fc.pace(cards, kanjiIds, 7, now)], klag = Fc.daysToKnown(cards, kanjiIds);
  const study = S.studyKanji(), sp = S.progressOf(study), allK = S.progressOf(S.data.kanji);
  const fcSets = Fc.finish({ remaining: sp.total - sp.known - sp.learning, learning: sp.learning, pace: kp, known: klag });
  const fcAll = Fc.finish({ remaining: allK.total - allK.known - allK.learning, learning: allK.learning, pace: kp, known: klag });
  let fcVocab = null;
  if (S.vocabOn()) {
    const lv = new Set(S.vocab().levels), ids = S.data.words.filter(x => lv.has(x.l)).map(x => 'r:word:' + x.i);
    const learning = S.data.words.filter(x => lv.has(x.l) && S.itemStatus('word:' + x.i) === 'learning').length;
    fcVocab = Fc.finish({ remaining: S.vocabNext().length, learning, pace: [Fc.pace(cards, ids, 28, now), Fc.pace(cards, ids, 7, now)], known: Fc.daysToKnown(cards, ids) });
  }
  const fcRow = (name, fc) => `<tr><th scope="row">${name}</th><td>${!fc ? '<span class="muted">no pace yet: start some new cards</span>' : fc.done ? '✓ all known'
    : `${fc.started ? `all started ${Fc.when(fc.started, now)}` : 'all started'}; known ${Fc.when(fc.known, now)}<br><span class="muted small">likely ${Fc.span(fc.low, fc.high, now)}${fc.assumed ? ', assuming 35 days to reach 3 weeks until your cards show your own' : ''}</span>`}</td></tr>`;

  const stat = (b, label, ch) => `<div><b>${b}</b><span class="muted small">${label}</span>${ch ? `<span class="small">${ch}</span>` : ''}</div>`;
  app.innerHTML = `<h1>Weekly report</h1><p class="muted">The last 7 days next to the 7 before. On this device; nothing is sent anywhere.</p>
  <div class="card"><h2>This week</h2><div class="rd-grid rp-grid">
    ${stat(num(actW.reviews), 'flashcard reviews', change(actW.reviews, actP.reviews))}
    ${stat(mins(actW.ms), 'answering flashcards', change(actW.ms, actP.ms))}
    ${stat(num(w.n), 'new kanji and other cards', change(w.n, p.n))}
    ${S.vocabOn() || w.vn ? stat(num(w.vn), 'new words (vocab course)', change(w.vn, p.vn)) : ''}
    ${stat(`${w.studied} of 7`, 'days studied', '')}
    ${stat(num(S.streak()), 'day streak', '')}
    ${stat(mins(w.rm), 'reading', change(w.rm, p.rm))}
    ${stat(mins(w.lm), 'listening', change(w.lm, p.lm))}
    ${stat(num(w.rc), 'characters read', change(w.rc, p.rc))}
    ${stat(num(w.tf), 'texts finished', '')}</div></div>
  <div class="card"><h2>What you remember</h2>
    <p>Of your reviews of cards past the learning steps, you remembered <b>${pc(retW.rate)}</b> this week (${num(retW.n)} reviews)${retP.n ? `, against ${pc(retP.rate)} the week before` : ''}. Over 30 days: <b>${pc(ret30.rate)}</b>${ret30.n ? ` of ${num(ret30.n)}, likely between ${pc(ret30.ci[0])} and ${pc(ret30.ci[1])}` : ''}. Your target is ${pc(target)}.</p>
    ${ret30.n >= 50 ? `<p class="small">${ret30.ci[1] < target - 0.02 ? 'That is below your target even allowing for chance: cards come back a little too late for you. Fitting FSRS to your reviews (Settings → Flashcards → FSRS) usually fixes this.' : ret30.ci[0] > target + 0.02 ? 'That is above your target: you could review a little less often. Fitting FSRS to your reviews (Settings → Flashcards → FSRS) would space them out.' : 'That is in line with your target.'}</p>` : '<p class="small muted">With fewer than 50 reviews it is too early to compare with your target.</p>'}
    <table class="hist"><thead><tr><th>Time since the last review</th><th>Reviews (30 days)</th><th>Remembered</th></tr></thead><tbody>
      ${ret30.byIvl.map(([l, n, k]) => `<tr><td>${l}</td><td>${num(n)}</td><td>${n ? pc(k / n) : '–'}</td></tr>`).join('')}</tbody></table></div>
  <div class="card"><h2>When you'll finish</h2><p class="small muted">From your pace of new cards (last 28 days; the range also uses the last 7) and how long your cards take to reach an interval of 3 weeks${klag ? ` (median ${Math.round(klag.days)} days, from ${klag.n} cards)` : ''}.</p>
    <table class="fit fc-tab"><tbody>${fcRow(`Your study sets <span class="muted small">${esc(S.setsLabel())}</span>`, fcSets)}${S.vocabOn() ? fcRow(`Vocabulary course <span class="muted small">${esc(S.vocab().levels.join(', '))}</span>`, fcVocab) : ''}${fcRow('All JLPT kanji', fcAll)}</tbody></table>
    <p class="small muted">Pace: ${kp[0].toFixed(1)} new kanji a day over 28 days, ${kp[1].toFixed(1)} over 7. Per level: <a href="#/words">Vocabulary</a>, <a href="#/progress">Progress</a>.</p></div>
  <div class="card" id="rp-bench"></div>
  <div class="card"><h2>This week's mistakes</h2>${top.length ? `<p class="small muted">Items you got wrong most often in the last 7 days, in flashcards (Again), the quiz, games and tests. <a href="#/insights">Insights</a> looks for what they have in common.</p>
    <table class="hist"><thead><tr><th>Item</th><th>Times wrong</th><th>Where</th><th>Last wrong answer</th></tr></thead><tbody>
    ${top.map(x => `<tr><td>${href(x.id) ? `<a href="${href(x.id)}" lang="ja">${esc(label(x.id))}</a>` : `<span lang="ja">${esc(label(x.id))}</span>`}</td><td>${x.n}</td><td class="small">${[...x.kinds].map(k => KIND[k] || k).join(', ')}</td>
      <td class="small" lang="ja">${x.given ? `${esc(x.given)} <span class="muted">(right: ${esc(x.want || '')})</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No mistakes logged this week.</p>'}</div>`;
  bench();
}
export const KIND = { r: 'reading cards', w: 'writing cards', l: 'listening cards', c: 'cloze cards', p: 'production cards', a: 'audio cards', quiz: 'quiz', match: 'matching', memory: 'memory', placement: 'placement test',
  vocabtest: 'vocabulary test', readq: 'reader questions', pitch: 'pitch', flash: 'practice', write: 'practice writing', draw: 'writing', challenge: 'challenge', swim: 'swim', fishing: 'fishing', chase: 'chase', crossword: 'crossword', wordsearch: 'word search' };

/** The benchmark text: pick one, measure the share of its words you know, and see it change over time. */
async function bench() {
  const box = app.querySelector('#rp-bench'), me = ctx.token; if (!box) return;
  const R = await import('./read.js?v=20261210175746'), list = await R.textList(); if (me !== ctx.token) return;
  const id = S.state.settings.benchText, snaps = Object.entries(S.state.bench || {}).filter(([, v]) => v.id === id).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const t = list.find(x => x.id === id);
  box.innerHTML = `<h2>A text you want to read</h2><p class="small muted">Pick something you'd like to be able to read: a graded text, or one of your own (add it in the <a href="#/read">reader</a>). Measuring it now and then shows how much more of it you can read, counted the reader's way (words you know, not counting particles).</p>
    <div class="row"><label>Text <select id="bn-t"><option value="">Choose a text…</option>${['', ...S.ORDER].map(lv => { const xs = list.filter(x => (x.level || '') === lv); return xs.length ? `<optgroup label="${lv || 'Your texts'}">${xs.map(x => `<option value="${esc(x.id)}"${x.id === id ? ' selected' : ''}>${esc(x.title)}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>
      ${t ? '<button class="btn small primary" id="bn-go">Measure now</button>' : ''}</div>
    ${t && snaps.length ? `<div class="bn-hist">${snaps.map(([d, v]) => `<div title="${d}"><i style="height:${Math.max(2, v.p * 100)}%"></i><span class="small muted">${d.slice(5)}</span><b class="small">${pc(v.p)}</b></div>`).join('')}</div>
      <p>${snaps.length > 1 ? `From ${pc(snaps[0][1].p)} on ${snaps[0][0]} to <b>${pc(snaps.at(-1)[1].p)}</b> on ${snaps.at(-1)[0]}.` : `${pc(snaps[0][1].p)} on ${snaps[0][0]}.`} 95% is where reading starts to feel easy.</p>` : t ? '<p class="muted">Not measured yet.</p>' : ''}
    <p class="msg" id="bn-msg" aria-live="polite"></p>`;
  box.querySelector('#bn-t').onchange = e => { S.state.settings.benchText = e.target.value || undefined; S.save(); bench(); };
  box.querySelector('#bn-go')?.addEventListener('click', async ev => {
    ev.target.disabled = true; box.querySelector('#bn-msg').textContent = 'Loading the dictionary…';
    const r = await R.textScore(id); if (me !== ctx.token) return;
    if (!r) { box.querySelector('#bn-msg').textContent = "That text isn't on this device any more."; return; }
    S.state.bench[S.dayKey()] = { id, p: Math.round(r.pct * 1000) / 1000 }; S.save(); bench();
  });
}

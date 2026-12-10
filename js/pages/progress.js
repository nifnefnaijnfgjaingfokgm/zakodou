// Moved from app.js. The progress page.
import * as S from '../engine/store.js?v=20261210080226';
import * as D from '../engine/draw.js?v=20261210080226';
import * as G from '../engine/games.js?v=20261210080226';
import * as M from '../engine/match.js?v=20261210080226';
import * as P from '../engine/puzzles.js?v=20261210080226';
import * as H from '../engine/handwrite.js?v=20261210080226';
import * as C from '../engine/challenge.js?v=20261210080226';
import * as R from '../engine/srs.js?v=20261210080226';
import * as Acc from '../engine/account.js?v=20261210080226';
import * as F from '../engine/fish.js?v=20261210080226';
import * as FG from '../engine/fishgames.js?v=20261210080226';
import * as Sim from '../engine/similar.js?v=20261210080226';
import * as Pf from '../engine/prefs.js?v=20261210080226';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261210080226';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261210080226';
import { historyCard, kanjiPage } from './kanji.js?v=20261210080226';
import { browse, searchPage, search } from './browse.js?v=20261210080226';
import { drawPage } from './writing.js?v=20261210080226';
import { quiz, makeQuestion } from './quiz.js?v=20261210080226';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261210080226';
import { sets, pickMode, myListCard } from './sets.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261210080226';
import { C as Co } from '../engine/course.js?v=20261210080226';
const { KANA } = Co;
const { GRAMMAR } = Co;
/* ---------- Overall progress ---------- */
/** The honest-measures card, filled in once the forecast code has loaded (it's loaded only for pages that use it). */
function fillHonest() {
  import('../engine/forecast.js?v=20261210080226').then(Fc => { const el = app.querySelector('#pg-honest'); if (el) el.outerHTML = honest(Fc); }).catch(e => console.error(e));
}
export function progress() {
  queueMicrotask(fillHonest);
  const all = data.kanji, hs = all.map(k => [k, S.historyOf(k.c)]).filter(([, h]) => h?.seen);
  const tot = S.progressOf(all), answers = hs.reduce((a, [, h]) => a + h.seen, 0), right = hs.reduce((a, [, h]) => a + h.right, 0);
  const modes = Object.entries(S.MODES).map(([m, name]) => { let n = 0, r = 0, ks = 0; for (const [, h] of hs) if (h.x[m]) { n += h.x[m][0]; r += h.x[m][1]; ks++; } return { name, n, r, ks }; });
  const hard = hs.filter(([, h]) => h.seen >= 3 && h.right < h.seen).sort((a, b) => a[1].right / a[1].seen - b[1].right / b[1].seen || b[1].seen - a[1].seen).slice(0, 16);
  const activeDays = Object.values(S.state.days).filter(d => d.r).length;
  const cells = [], d = new Date(); d.setDate(d.getDate() - 7 * 25 - d.getDay());
  for (let i = 0; i < 7 * 26; i++, d.setDate(d.getDate() + 1)) {
    const n = S.state.days[S.dayKey(d)]?.r || 0; // keys are study days (they start at the rollover hour)
    cells.push(`<i class="${d > new Date() ? 'future' : n ? n < 15 ? 'l1' : n < 50 ? 'l2' : 'l3' : ''}" title="${S.dayKey(d)}: ${n} reviews"></i>`);
  }
  const week = S.forecast(7).map((n, i) => [new Date(S.dayKeyAt(i + 1) + 'T12:00').toLocaleDateString('en', { weekday: 'short' }), n]), T = all.length;
  app.innerHTML = `<h1>Progress</h1>
    <div class="card"><div class="bar" role="img" aria-label="${tot.known} known, ${tot.learning} learning, of ${T}"><i class="a" style="width:${tot.known / T * 100}%"></i><i class="b" style="width:${tot.learning / T * 100}%"></i></div>
      <p class="small muted">All ${num(T)} kanji: ${tot.known} known (interval of 3+ weeks, or marked as learned) · ${tot.learning} learning · ${T - tot.known - tot.learning} not started</p><p>${coverageText()}</p></div>
    <div class="stats"><div class="stat"><b>${tot.known}</b>kanji known</div><div class="stat"><b>${tot.learning}</b>learning</div><div class="stat"><b>${hs.length}</b>kanji practiced</div>
      <div class="stat"><b>${answers}</b>answers</div><div class="stat"><b>${pct(right, answers)}</b>success rate</div><div class="stat"><b>${activeDays}</b>days studied</div></div>
    <div class="grid2"><div class="card"><h2>Last 26 weeks</h2><div class="heat">${cells.join('')}</div></div>
      <div class="card"><h2>Coming up</h2>${week.map(([n, c]) => `<div class="row" style="justify-content:space-between"><span>${n}</span><span class="muted">${c} review${c === 1 ? '' : 's'}</span></div>`).join('')}</div></div>
    <div id="pg-honest"></div>
    ${beyondKanji()}
    <div class="card"><h2>Every kanji, by level</h2><p class="small muted">Each square is one kanji: <span class="sw known"></span> known, <span class="sw learning"></span> learning, <span class="sw"></span> not started. Select one to open it.</p>
      ${S.setLevels().map(lv => { const ks = all.filter(k => k.lv === lv), p = S.progressOf(ks);
        return `<div class="lvrow"><div class="row" style="justify-content:space-between"><b>${lv} <span class="muted small">${S.LEVEL_NAMES[lv]}</span></b><span class="small muted">${p.known} known · ${p.learning} learning · ${p.total} kanji · ${pct(p.known + p.learning, p.total)} started</span></div>
          <div class="bar"><i class="a" style="width:${p.known / p.total * 100}%"></i><i class="b" style="width:${p.learning / p.total * 100}%"></i></div>
          <div class="kmap">${ks.map(k => `<a class="${S.status(k.c)}" href="${link(k.c)}" title="${esc(k.c + ' ' + k.m[0])}" aria-label="${esc(k.c)}"></a>`).join('')}</div></div>`; }).join('')}</div>
    <div class="grid2"><div class="card"><h2>By exercise</h2><table class="hist"><thead><tr><th>Exercise</th><th>Answers</th><th>Kanji</th><th>Success</th></tr></thead><tbody>
      ${modes.map(x => `<tr><td>${x.name}</td><td>${x.n}</td><td>${x.ks}</td><td>${x.n ? `${rateBar(x.r, x.n)} ${pct(x.r, x.n)}` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h2>Hardest for you</h2>${hard.length ? `<p class="small muted">Lowest success rate, among kanji practiced at least 3 times.</p><div class="tiles hardtiles">${hard.map(([k, h]) =>
        `<a class="tile sm" lang="ja" href="${link(k.c)}" title="${esc(k.m[0])}">${esc(k.c)}<small>${pct(h.right, h.seen)}</small></a>`).join('')}</div>` : '<p class="muted">Nothing yet. Kanji you often miss will show up here.</p>'}</div></div>
    <div class="card"><h2>Kanji history</h2>
      <div class="row histctl"><label>Sort <select id="hs"><option value="last">Last practiced</option><option value="most">Most practiced</option><option value="low">Lowest success</option><option value="high">Highest success</option><option value="first">First practiced</option></select></label>
        <label>Level <select id="hl"><option value="">All</option>${S.setLevels().map(l => `<option>${l}</option>`).join('')}</select></label><span class="muted small" id="hn"></span></div>
      <div id="hlist"></div></div>
    <div class="card fishcard" id="fishcard">${fishCard(true)}</div>`;
  wireFishCard(app.querySelector('#fishcard'));
  let limit = 50;
  const draw = () => {
    const sort = app.querySelector('#hs').value, lv = app.querySelector('#hl').value, rate = h => h.right / h.seen;
    const list = hs.filter(([k]) => !lv || k.lv === lv).sort(([, a], [, b]) => sort === 'most' ? b.seen - a.seen : sort === 'low' ? rate(a) - rate(b) || b.seen - a.seen
      : sort === 'high' ? rate(b) - rate(a) || b.seen - a.seen : sort === 'first' ? a.f - b.f : b.t - a.t);
    app.querySelector('#hn').textContent = `${num(list.length)} kanji`;
    app.querySelector('#hlist').innerHTML = list.length ? `<table class="hist wide"><thead><tr><th>Kanji</th><th>Level</th><th>Flashcards</th><th>Practiced</th><th>Success</th><th>Exercises</th><th>Last</th></tr></thead><tbody>
      ${list.slice(0, limit).map(([k, h]) => `<tr><td><a class="hk" lang="ja" href="${link(k.c)}">${esc(k.c)}</a> <span class="muted small">${esc(k.m[0])}</span></td><td>${k.lv}</td><td>${S.status(k.c) === 'new' ? '<span class="muted">not added</span>' : S.status(k.c)}</td>
        <td>${h.seen}</td><td>${rateBar(h.right, h.seen)} ${pct(h.right, h.seen)}</td><td class="small">${Object.keys(h.x).map(m => S.MODES[m].replace('Flashcards: ', 'Cards: ')).join(', ')}</td><td class="small muted">${ago(h.t)}</td></tr>`).join('')}</tbody></table>
      ${list.length > limit ? '<p><button class="btn" id="more">Show more</button></p>' : ''}` : '<p class="muted">No kanji practiced yet. Flashcards, the quiz and every game add to this history.</p>';
    app.querySelector('#more')?.addEventListener('click', () => { limit += 100; draw(); });
  };
  app.querySelector('#hs').onchange = app.querySelector('#hl').onchange = () => { limit = 50; draw(); };
  draw();
}


/** Measures that don't flatter: what you still remember, time spent reading and listening, how much of a text you
 *  chose you can read, and when you'll finish at this pace. Details on the weekly report and Insights pages. */
function honest(Fc) {
  const cards = S.state.cards, ret = Fc.retention(cards, { days: 30 }), d = Object.values(S.state.days);
  const rm = d.reduce((a, x) => a + (x.rm || 0), 0), lm = d.reduce((a, x) => a + (x.lm || 0), 0), rc = d.reduce((a, x) => a + (x.rc || 0), 0);
  const h = ms => ms >= 36e5 ? (ms / 36e5).toFixed(1) + ' h' : Math.round(ms / 6e4) + ' min', p = v => Math.round(v * 100) + '%';
  const id = S.state.settings.benchText, snaps = Object.entries(S.state.bench || {}).filter(([, v]) => v.id === id).sort((a, b) => a[0] < b[0] ? -1 : 1);
  const ids = Object.keys(cards).filter(k => k[0] === 'r' && data.by.has(k.slice(2))), sp = S.progressOf(S.studyKanji());
  const fc = Fc.finish({ remaining: sp.total - sp.known - sp.learning, learning: sp.learning, pace: [Fc.pace(cards, ids, 28), Fc.pace(cards, ids, 7)], known: Fc.daysToKnown(cards, ids) });
  return `<div class="card"><h2>Honest measures</h2><div class="rd-grid">
    <div><b>${ret.n ? p(ret.rate) : '–'}</b><span class="muted small">${ret.n ? `remembered in the last 30 days (${num(ret.n)} reviews; likely ${p(ret.ci[0])}–${p(ret.ci[1])})` : 'remembered in the last 30 days: no reviews yet'}</span></div>
    <div><b>${h(rm)}</b><span class="muted small">reading in the reader${rc ? `, ${num(rc)} characters` : ''}</span></div>
    <div><b>${h(lm)}</b><span class="muted small">listening (read-aloud, listening and audio cards)</span></div>
    <div><b>${snaps.length ? p(snaps.at(-1)[1].p) : '–'}</b><span class="muted small">${snaps.length ? `of your chosen text readable (${snaps.at(-1)[0]}${snaps.length > 1 ? `; ${p(snaps[0][1].p)} on ${snaps[0][0]}` : ''})` : 'of a text you choose: pick one on the weekly report'}</span></div>
    <div><b>${!fc ? '–' : fc.done ? '✓' : Fc.when(fc.known).replace(/^(by|around|in) /, '')}</b><span class="muted small">${!fc ? 'study sets finished: no pace yet' : fc.done ? 'study sets known' : 'study sets known, at your pace'}</span></div></div>
    <p class="row"><a class="btn small" href="#/report">Weekly report</a><a class="btn small" href="#/insights">Insights</a><a class="btn small" href="#/words">Vocabulary course</a></p></div>`;
}

/** Kana, words and grammar, and two honest measures: cards still remembered a month or more after learning, and time spent. */
function beyondKanji() {
  const count = items => { const n = { known: 0, learning: 0 }; for (const it of items) { const st = S.itemStatus(it); if (st !== 'new') n[st]++; } return n; };
  const words = [...new Set([...data.words.map(w => 'word:' + w.i), ...Object.keys(S.state.saved || {})])];
  const rows = [['Kana', count(KANA.map(k => 'kana:' + k.c)), KANA.length, '#/kana'], ['Words', count(words), words.length, '#/read'], ['Grammar', count(GRAMMAR.map(g => 'grammar:' + g.id)), GRAMMAR.length, '#/grammar']];
  let month = 0, ms = 0;
  for (const c of Object.values(S.state.cards)) {
    if (c.type === 2 && c.ivl >= 30 && c.log?.at(-1)?.[1] > 1) month++;
    for (const x of c.log || []) ms += x[4] || 0;
  }
  const hours = ms / 3600e3;
  return `<div class="card"><h2>Beyond kanji</h2>
    ${rows.map(([name, n, total, href]) => `<div class="lvrow"><div class="row" style="justify-content:space-between"><b><a href="${href}">${name}</a></b><span class="small muted">${n.known} known · ${n.learning} learning · ${total - n.known - n.learning} not started</span></div>
      <div class="bar"><i class="a" style="width:${n.known / total * 100}%"></i><i class="b" style="width:${n.learning / total * 100}%"></i></div></div>`).join('')}
    <p class="small"><b>${month}</b> card${month === 1 ? '' : 's'} still remembered a month or more after you learned ${month === 1 ? 'it' : 'them'} · <b>${hours >= 1 ? hours.toFixed(1) + ' h' : Math.round(hours * 60) + ' min'}</b> spent answering flashcards (from the last 40 answers on each card)</p></div>`;
}

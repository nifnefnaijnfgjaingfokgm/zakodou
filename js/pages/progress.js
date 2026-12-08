// Moved from app.js. The progress page.
import * as S from '../store.js?v=20261208101934';
import * as D from '../draw.js?v=20261208101934';
import * as G from '../games.js?v=20261208101934';
import * as M from '../match.js?v=20261208101934';
import * as P from '../puzzles.js?v=20261208101934';
import * as H from '../handwrite.js?v=20261208101934';
import * as C from '../challenge.js?v=20261208101934';
import * as R from '../srs.js?v=20261208101934';
import * as Acc from '../account.js?v=20261208101934';
import * as F from '../fish.js?v=20261208101934';
import * as FG from '../fishgames.js?v=20261208101934';
import * as Sim from '../similar.js?v=20261208101934';
import * as Pf from '../prefs.js?v=20261208101934';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261208101934';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261208101934';
import { historyCard, kanjiPage } from './kanji.js?v=20261208101934';
import { browse, searchPage, search } from './browse.js?v=20261208101934';
import { drawPage } from './writing.js?v=20261208101934';
import { quiz, makeQuestion } from './quiz.js?v=20261208101934';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261208101934';
import { sets, pickMode, myListCard } from './sets.js?v=20261208101934';
import { GAMES, gamesHub } from './hub.js?v=20261208101934';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261208101934';
import { KANA } from '../kana.js?v=20261208101934';
import { GRAMMAR } from '../grammar.js?v=20261208101934';
/* ---------- Overall progress ---------- */
export function progress() {
  const all = data.kanji, hs = all.map(k => [k, S.historyOf(k.c)]).filter(([, h]) => h?.seen);
  const tot = S.progressOf(all), answers = hs.reduce((a, [, h]) => a + h.seen, 0), right = hs.reduce((a, [, h]) => a + h.right, 0);
  const modes = Object.entries(S.MODES).map(([m, name]) => { let n = 0, r = 0, ks = 0; for (const [, h] of hs) if (h.x[m]) { n += h.x[m][0]; r += h.x[m][1]; ks++; } return { name, n, r, ks }; });
  const hard = hs.filter(([, h]) => h.seen >= 3 && h.right < h.seen).sort((a, b) => a[1].right / a[1].seen - b[1].right / b[1].seen || b[1].seen - a[1].seen).slice(0, 16);
  const activeDays = Object.values(S.state.days).filter(d => d.r).length;
  app.innerHTML = `<h1>Progress</h1>
    <div class="card"><p>${coverageText()}</p></div>
    <div class="stats"><div class="stat"><b>${tot.known}</b>kanji known</div><div class="stat"><b>${tot.learning}</b>learning</div><div class="stat"><b>${hs.length}</b>kanji practised</div>
      <div class="stat"><b>${answers}</b>answers</div><div class="stat"><b>${pct(right, answers)}</b>success rate</div><div class="stat"><b>${activeDays}</b>days studied</div></div>
    ${beyondKanji()}
    <div class="card"><h2>Every kanji, by level</h2><p class="small muted">Each square is one kanji: <span class="sw known"></span> known, <span class="sw learning"></span> learning, <span class="sw"></span> not started. Select one to open it.</p>
      ${S.setLevels().map(lv => { const ks = all.filter(k => k.lv === lv), p = S.progressOf(ks);
        return `<div class="lvrow"><div class="row" style="justify-content:space-between"><b>${lv} <span class="muted small">${S.LEVEL_NAMES[lv]}</span></b><span class="small muted">${p.known} known · ${p.learning} learning · ${p.total} kanji · ${pct(p.known + p.learning, p.total)} started</span></div>
          <div class="bar"><i class="a" style="width:${p.known / p.total * 100}%"></i><i class="b" style="width:${p.learning / p.total * 100}%"></i></div>
          <div class="kmap">${ks.map(k => `<a class="${S.status(k.c)}" href="${link(k.c)}" title="${esc(k.c + ' ' + k.m[0])}" aria-label="${esc(k.c)}"></a>`).join('')}</div></div>`; }).join('')}</div>
    <div class="grid2"><div class="card"><h2>By exercise</h2><table class="hist"><thead><tr><th>Exercise</th><th>Answers</th><th>Kanji</th><th>Success</th></tr></thead><tbody>
      ${modes.map(x => `<tr><td>${x.name}</td><td>${x.n}</td><td>${x.ks}</td><td>${x.n ? `${rateBar(x.r, x.n)} ${pct(x.r, x.n)}` : '<span class="muted">—</span>'}</td></tr>`).join('')}</tbody></table></div>
      <div class="card"><h2>Hardest for you</h2>${hard.length ? `<p class="small muted">Lowest success rate, among kanji practised at least 3 times.</p><div class="tiles hardtiles">${hard.map(([k, h]) =>
        `<a class="tile sm" lang="ja" href="${link(k.c)}" title="${esc(k.m[0])}">${esc(k.c)}<small>${pct(h.right, h.seen)}</small></a>`).join('')}</div>` : '<p class="muted">Nothing yet. Kanji you often miss will show up here.</p>'}</div></div>
    <div class="card"><h2>Kanji history</h2>
      <div class="row histctl"><label>Sort <select id="hs"><option value="last">Last practised</option><option value="most">Most practised</option><option value="low">Lowest success</option><option value="high">Highest success</option><option value="first">First practised</option></select></label>
        <label>Level <select id="hl"><option value="">All</option>${S.setLevels().map(l => `<option>${l}</option>`).join('')}</select></label><span class="muted small" id="hn"></span></div>
      <div id="hlist"></div></div>`;
  let limit = 50;
  const draw = () => {
    const sort = app.querySelector('#hs').value, lv = app.querySelector('#hl').value, rate = h => h.right / h.seen;
    const list = hs.filter(([k]) => !lv || k.lv === lv).sort(([, a], [, b]) => sort === 'most' ? b.seen - a.seen : sort === 'low' ? rate(a) - rate(b) || b.seen - a.seen
      : sort === 'high' ? rate(b) - rate(a) || b.seen - a.seen : sort === 'first' ? a.f - b.f : b.t - a.t);
    app.querySelector('#hn').textContent = `${num(list.length)} kanji`;
    app.querySelector('#hlist').innerHTML = list.length ? `<table class="hist wide"><thead><tr><th>Kanji</th><th>Level</th><th>Flashcards</th><th>Practised</th><th>Success</th><th>Exercises</th><th>Last</th></tr></thead><tbody>
      ${list.slice(0, limit).map(([k, h]) => `<tr><td><a class="hk" lang="ja" href="${link(k.c)}">${esc(k.c)}</a> <span class="muted small">${esc(k.m[0])}</span></td><td>${k.lv}</td><td>${S.status(k.c) === 'new' ? '<span class="muted">not added</span>' : S.status(k.c)}</td>
        <td>${h.seen}</td><td>${rateBar(h.right, h.seen)} ${pct(h.right, h.seen)}</td><td class="small">${Object.keys(h.x).map(m => S.MODES[m].replace('Flashcards: ', 'Cards: ')).join(', ')}</td><td class="small muted">${ago(h.t)}</td></tr>`).join('')}</tbody></table>
      ${list.length > limit ? '<p><button class="btn" id="more">Show more</button></p>' : ''}` : '<p class="muted">No kanji practised yet. Flashcards, the quiz and every game add to this history.</p>';
    app.querySelector('#more')?.addEventListener('click', () => { limit += 100; draw(); });
  };
  app.querySelector('#hs').onchange = app.querySelector('#hl').onchange = () => { limit = 50; draw(); };
  draw();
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

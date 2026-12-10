// Moved from app.js. Browse and search.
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
import { drawPage } from './writing.js?v=20261210080226';
import { quiz, makeQuestion } from './quiz.js?v=20261210080226';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261210080226';
import { sets, pickMode, myListCard } from './sets.js?v=20261210080226';
import { progress } from './progress.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261210080226';
/* ---------- Browse and search ---------- */
export function browse() {
  const parts = [...new Set(data.kanji.flatMap(k => k.k))], count = p => data.kanji.filter(k => k.k.includes(p)).length;
  parts.sort((a, b) => count(b) - count(a));
  const sel = new Set(); let show = 'all', sort = 'freq';
  app.innerHTML = `<h1>All kanji</h1><div class="card"><h2>Find by parts</h2><div class="tiles parts" id="parts"></div></div>
   <div class="card"><div class="row" style="margin-bottom:.9rem"><label>Show <select id="show" style="width:auto"><option value="all">all</option><option value="new">not started</option><option value="learning">learning</option><option value="known">known</option></select></label>
   <label>Sort by <select id="sort" style="width:auto"><option value="freq">most used</option><option value="s">stroke count</option></select></label><span class="muted" id="n"></span></div><div class="tiles" id="list"></div></div>`;
  const paint = () => {
    let l = data.kanji.filter(k => [...sel].every(p => k.k.includes(p)) && (show === 'all' || S.status(k.c) === show));
    const live = new Set(l.flatMap(k => k.k));
    if (sort === 's') l = [...l].sort((a, b) => a.s - b.s);
    app.querySelector('#list').innerHTML = l.map(k => tile(k.c)).join('') || '<p class="muted" style="grid-column:1/-1">Nothing matches.</p>';
    app.querySelector('#n').textContent = `${num(l.length)} kanji`;
    app.querySelector('#parts').innerHTML = parts.map(p => `<button class="tile sm ${sel.has(p) ? 'sel' : ''}" lang="ja" data-p="${esc(p)}" aria-pressed="${sel.has(p)}" ${live.has(p) || sel.has(p) ? '' : 'disabled'}>${esc(p)}</button>`).join('');
  };
  app.querySelector('#parts').onclick = e => { const p = e.target.dataset.p; if (!p) return; sel.has(p) ? sel.delete(p) : sel.add(p); paint(); app.querySelector(`[data-p="${CSS.escape(p)}"]`)?.focus(); };
  app.querySelector('#show').onchange = e => { show = e.target.value; paint(); };
  app.querySelector('#sort').onchange = e => { sort = e.target.value; paint(); };
  paint();
}

export async function search(q) {
  q = q.trim(); const det = await S.load('details'), low = q.toLowerCase();
  const romaji = /^[a-z\-' ]+$/i.test(q), toH = s => wanakana.toHiragana(s.replace(/[.\-]/g, ''), { passRomaji: false });
  const kana = romaji ? S.typedKana(low) : toH(q), isKana = wanakana.isHiragana(kana);
  const word = new RegExp(`\\b${low.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'i'), kanjiHits = [], words = new Map();
  for (const k of data.kanji) {
    let s = 0;
    if (q.includes(k.c)) s = 100;
    if (romaji) { if (k.m.some(m => m.toLowerCase() === low)) s = Math.max(s, 80); else if (k.m.some(m => word.test(m))) s = Math.max(s, 40); }
    if (isKana) { const rs = [...k.on, ...k.kun];
      if (rs.some(r => toH(r) === kana || toH(r.split('.')[0]) === kana)) s = Math.max(s, 70); }
    if (s) kanjiHits.push([s, k]);
    for (const w of det[k.c].w) {
      if (words.has(w.w)) continue;
      let t = 0;
      if (w.w === q) t = 100; else if (!romaji && !wanakana.isKana(q) && w.w.includes(q)) t = 60;
      if (isKana && toH(w.r) === kana) t = Math.max(t, 90); else if (isKana && kana.length > 1 && toH(w.r).startsWith(kana)) t = Math.max(t, 45);
      if (romaji && low.length > 1 && w.g.some(g => word.test(g))) t = Math.max(t, 50);
      if (t) words.set(w.w, [t + w.c * 5, w]);
    }
  }
  const order = l => l.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  return { kanji: order(kanjiHits).slice(0, 60), words: order([...words.values()]).slice(0, 40) };
}
export async function searchPage(q) {
  qInput.value = q; const me = ctx.token, r = await search(q); if (me !== ctx.token) return;
  app.innerHTML = `<h1>Results for “${esc(q)}”</h1>
   <div class="card"><h2>Kanji (${r.kanji.length})</h2>${r.kanji.length ? `<div class="chips">${r.kanji.map(k => chip(k.c)).join('')}</div>` : `<p class="muted">No kanji match.</p>`}</div>
   <div class="card"><h2>Words (${r.words.length})</h2>${r.words.length ? wordList(r.words) : '<p class="muted">No words match.</p>'}</div>`;
}


// Moved from app.js. Browse and search.
import * as S from '../engine/store.js?v=20261231132801';
import * as D from '../engine/draw.js?v=20261231132801';
import * as G from '../engine/games.js?v=20261231132801';
import * as M from '../engine/match.js?v=20261231132801';
import * as H from '../engine/handwrite.js?v=20261231132801';
import * as R from '../engine/srs.js?v=20261231132801';
import * as Acc from '../engine/account.js?v=20261231132801';
import * as F from '../engine/fish.js?v=20261231132801';
import * as Sim from '../engine/similar.js?v=20261231132801';
import * as Pf from '../engine/prefs.js?v=20261231132801';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261231132801';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261231132801';
import { historyCard, kanjiPage } from './kanji.js?v=20261231132801';
import { drawPage } from './writing.js?v=20261231132801';
import { quiz, makeQuestion } from './quiz.js?v=20261231132801';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261231132801';
import { sets, pickMode, myListCard } from './sets.js?v=20261231132801';
import { progress } from './progress.js?v=20261231132801';
import { GAMES, gamesHub } from './hub.js?v=20261231132801';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261231132801';
/* ---------- Browse and search ---------- */
export async function browse(){
  const stamp=ctx.token,chart=await import('./chart.js?v=20261231132801');
  if(stamp===ctx.token)chart.browse();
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


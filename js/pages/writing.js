// Moved from app.js. Writing practice.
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
import { quiz, makeQuestion } from './quiz.js?v=20261210080226';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261210080226';
import { sets, pickMode, myListCard } from './sets.js?v=20261210080226';
import { progress } from './progress.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261210080226';
/* ---------- Drawing ---------- */
export async function drawPage(c) {
  const me = ctx.token, strokes = await S.load('strokes'); if (me !== ctx.token) return;
  // "Next kanji" picks from your study sets.
  const pool = G.poolFor('study');
  const pick = () => pool[Math.random() * pool.length | 0].c;
  if (!data.by.has(c)) c = pick();
  const k = data.by.get(c); let guide = true;
  app.innerHTML = `<div class="stage"><h1>Writing practice</h1><p class="meanings">${esc(k.m.slice(0, 3).join(', '))}</p><p class="muted" lang="ja">${esc([...k.on.map(S.kana), ...k.kun.map(S.kunText)].slice(0, 5).join('、'))}</p>
    <div id="box"></div><p class="msg" id="msg" aria-live="polite"></p>
    <div class="row" style="justify-content:center"><button class="btn" id="guide" aria-pressed="true">Show outline</button><button class="btn" id="hint">Hint: next stroke</button>
    <button class="btn" id="watch">Watch</button><button class="btn" id="again">Start over</button><button class="btn main" id="next">Next kanji</button></div>
    <p class="small"><a href="${link(c)}">Open the page for <span lang="ja">${esc(c)}</span></a></p></div>`;
  const svg = D.makeBox('Drawing area'); app.querySelector('#box').append(svg);
  const msg = app.querySelector('#msg'), begin = () => D.practice(svg, strokes[c], { guide, onMessage: (t, ok) => S.tell(msg, t, ok), onDone: r => S.record(c, 'draw', !r.mistakes && !r.hints) });
  let p = begin();
  app.querySelector('#guide').onclick = e => { guide = !guide; e.target.setAttribute('aria-pressed', guide); p = begin(); };
  app.querySelector('#hint').onclick = () => p.hint();
  app.querySelector('#again').onclick = () => p = begin();
  app.querySelector('#watch').onclick = async () => { await D.animate(svg, strokes[c]); if (svg.isConnected) p = begin(); };
  app.querySelector('#next').onclick = () => { let n; do n = pick(); while (n === c && pool.length > 1); location.hash = `#/draw/${encodeURIComponent(n)}`; };
}


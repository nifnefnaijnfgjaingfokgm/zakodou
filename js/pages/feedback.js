// Moved from app.js. Feedback and suggestions.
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
import { progress } from './progress.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
/* ---------- Feedback and suggestions ---------- */
export const FB_TYPES = [['suggestion', 'Suggestion or idea'], ['bug', 'Something isn\'t working'], ['data', 'A kanji, word, reading, meaning or grammar lesson looks wrong'], ['other', 'Something else']];
export function feedbackPage(type) {
  const from = ctx.lastPage.startsWith('#/feedback') ? '#/' : ctx.lastPage;
  app.innerHTML = `<h1>Feedback and suggestions</h1>
    <p class="muted">Ideas for new games, things that don't work, mistakes in a kanji's data: all of it helps Zakodou grow. Thank you!</p>
    <form class="card fbform" id="fbf" novalidate>
      <div class="field"><label for="fbt">What is it about?</label><select id="fbt">${FB_TYPES.map(([v, t]) => `<option value="${v}"${v === type ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <label for="fbx"><b>Your message</b> <span class="small muted">(5 to 2000 characters)</span></label>
      <textarea id="fbx" rows="7" maxlength="2000" placeholder="For example: a game where…, or: on the 衛 page, the reading … is wrong" required></textarea>
      <p class="small muted right" id="fbn">0 / 2000</p>
      <div class="field"><label for="fbe">Your email <span class="small muted">(optional, only if you'd like a reply)</span></label><input id="fbe" type="email" autocomplete="email" maxlength="200"></div>
      <label class="fb-hp" aria-hidden="true">Leave this empty <input id="fbh" tabindex="-1" autocomplete="off"></label>
      <p class="small muted">Sent with it: the page you came from (<code>${esc(from)}</code>) and the site version. Nothing else about you, and nobody but the site's owner can read it.</p>
      <p class="row"><button class="btn main" type="submit">Send</button><a class="btn" href="${esc(from)}">Back</a></p>
      <p class="msg" id="fbm" aria-live="polite"></p></form>`;
  const $ = q => app.querySelector(q), say = (t, ok) => { const m = $('#fbm'); m.textContent = t; m.className = 'msg' + (ok === true ? ' ok' : ok === false ? ' no' : ''); };
  $('#fbx').oninput = e => $('#fbn').textContent = `${e.target.value.length} / 2000`;
  $('#fbf').onsubmit = async e => {
    e.preventDefault(); const btn = e.target.querySelector('[type=submit]'), text = $('#fbx').value.trim(), email = $('#fbe').value.trim();
    if ($('#fbh').value) return say('Thanks!', true); // a bot filled the hidden box
    if (text.length < 5) return say('Write a little more, please (at least 5 characters).', false);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say('That email address doesn\'t look right. You can also leave it empty.', false);
    const wait = 60 - Math.round((Date.now() - (+sessionStorage.getItem('zk.fbAt') || 0)) / 1000);
    if (wait > 0) return say(`Thanks for all the feedback! Please wait ${wait} seconds before sending more.`, false);
    btn.disabled = true; say('Sending…');
    try {
      const version = document.querySelector('script[src*="app.js"]')?.src.split('v=')[1] || '';
      await Acc.sendFeedback({ type: $('#fbt').value, text, email, page: from, version });
      sessionStorage.setItem('zk.fbAt', Date.now());
      app.querySelector('#fbf').innerHTML = `<div class="center"><div class="endfish">${F.fishSVG(F.levelInfo().rank, { label: 'Your fish says thanks' })}</div>
        <h2>Thank you!</h2><p>Your message was sent.${email ? ' If a reply is needed, it will go to ' + esc(email) + '.' : ''}</p>
        <p class="row" style="justify-content:center"><a class="btn main" href="${esc(from)}">Back to where I was</a><button class="btn" type="button" id="fbmore">Send another</button></p></div>`;
      app.querySelector('#fbmore').onclick = () => feedbackPage();
    } catch (err) { console.error(err); btn.disabled = false; say(err?.code === 'permission-denied' ? 'The message couldn\'t be saved. Try a shorter message.' : 'It couldn\'t be sent. Check your internet connection and try again.', false); }
  };
}


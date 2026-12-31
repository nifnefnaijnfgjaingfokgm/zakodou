// Zakodou: the router and start-up. Each page lives in js/pages/.
import * as S from './engine/store.js?v=20261231121501';
import * as D from './engine/draw.js?v=20261231121501';
import * as G from './engine/games.js?v=20261231121501';
import * as M from './engine/match.js?v=20261231121501';
import * as H from './engine/handwrite.js?v=20261231121501';
import * as R from './engine/srs.js?v=20261231121501';
import * as Acc from './engine/account.js?v=20261231121501';
import * as F from './engine/fish.js?v=20261231121501';
import * as Sim from './engine/similar.js?v=20261231121501';
import * as Pf from './engine/prefs.js?v=20261231121501';
import { manifest } from './engine/course.js?v=20261231121501';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './pages/ui.js?v=20261231121501';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './pages/flashcards.js?v=20261231121501';
import { historyCard, kanjiPage } from './pages/kanji.js?v=20261231121501';
import { browse, searchPage, search } from './pages/browse.js?v=20261231121501';
import { drawPage } from './pages/writing.js?v=20261231121501';
import { quiz, makeQuestion } from './pages/quiz.js?v=20261231121501';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, accountPage, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './pages/settings.js?v=20261231121501';
import { sets, pickMode, myListCard } from './pages/sets.js?v=20261231121501';
import { progress } from './pages/progress.js?v=20261231121501';
import { GAMES, gamesHub, learnHub, practiceHub, sectionOf, sectionTabs } from './pages/hub.js?v=20261231121501';
import { FB_TYPES, feedbackPage } from './pages/feedback.js?v=20261231121501';
import { kanaPage } from './pages/kanapage.js?v=20261231121501';

import { picturePage } from './pages/studio.js?v=20261231121501';
import { journeyPage, resources } from './pages/journey.js?v=20261231121501';
/* ---------- Router ---------- */
// The bigger games (challenge, fish games, puzzles) load only when one opens, to keep the first visit small.
const GAME_MODS = { challenge: () => import('./engine/challenge.js?v=20261231121501'), puzzles: () => import('./engine/puzzles.js?v=20261231121501'), fishgames: () => import('./engine/fishgames.js?v=20261231121501') };
const game = (mod, fn) => GAME_MODS[mod]().then(m => m[fn]({ app, link }));
let currentPage = '#/';
function route() {
  ctx.token++; ctx.keys = null; document.body.classList.remove('rd-focus','zfocus'); app.onfullscreenchange=null; app.onkeydown=null; if(document.fullscreenElement===app) document.exitFullscreen().catch(()=>{}); window.speechSynthesis?.cancel?.(); app._game = null;
  if (location.hash !== currentPage) { ctx.lastPage = currentPage; currentPage = location.hash || '#/'; }
  checkLevel();
  const [path, query] = location.hash.slice(2).split('?'), [page, arg] = path.split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });
  const pages = { journey: () => journeyPage(arg), resources, pictures: () => picturePage(arg), exam: () => import('./pages/exam.js?v=20261231121501').then(m=>{if(me===ctx.token)m.examPage()}), '': () => home(), k: () => kanjiPage(arg), browse, study: () => home(true), quiz, match: () => M.match({ app, link }), crossword: () => G.crossword({ app, link }), games: () => location.replace('#/practice'), practice: practiceHub, learn: learnHub, sets: () => sets(arg), progress, challenge: () => game('challenge', 'challenge'), wordsearch: () => game('puzzles', 'wordsearch'), swim: () => game('fishgames', 'swim'), fishing: () => game('fishgames', 'fishing'), chase: () => game('fishgames', 'chase'), memory: () => game('puzzles', 'memory'), draw: () => drawPage(arg), feedback: () => feedbackPage(new URLSearchParams(query).get('t')), kana: kanaPage, read: () => import('./pages/read.js?v=20261231121501').then(m => m.readPage(arg)), grammar: () => import('./pages/grammar.js?v=20261231121501').then(m => m.grammarPage(arg, new URLSearchParams(query).get('tag'))), words: () => import('./pages/words.js?v=20261231121501').then(m => m.wordsPage(arg)), report: () => import('./pages/report.js?v=20261231121501').then(m => m.reportPage()), insights: () => import('./pages/insights.js?v=20261231121501').then(m => m.insightsPage(arg)), placement: () => import('./pages/placement.js?v=20261231121501').then(m => m.placementPage()), shadow: () => import('./pages/shadow.js?v=20261231121501').then(m => m.shadowPage()), settings: () => { const sp = new URLSearchParams(query), sec = sp.get('s'); if (sec === 'account' || sec === 'backup') return location.replace(`#/account${sp.get('t') ? '/' + sp.get('t') : ''}`); return settings(sec); }, account: () => accountPage(arg), about, search: () => searchPage(new URLSearchParams(query).get('q') || '') };
  const navPage = sectionOf(page);
  document.getElementById('acctlink')?.classList.toggle('on', page === 'account');
  document.querySelectorAll('header nav a').forEach(a => { const on = a.hash === '#/' + navPage; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  const nav = document.querySelector("header nav"), selected = nav?.querySelector("[aria-current]");
  if(selected) nav.scrollLeft = selected.offsetLeft - nav.offsetLeft - 95;
  if (page !== 'search') qInput.value = '';
  scrollTo(0, 0);
  const me = ctx.token;
  Promise.resolve().then(pages[page] || home).then(() => { if (me === ctx.token) { jpTitle(pages[page] ? page : ''); sectionTabs(page); } }).catch(fail);
}
// A small name in the course's language after each page title (course.json pageTitles).
const JP = manifest.pageTitles || {};
function jpTitle(page) { const h = app.querySelector(':scope > h1, :scope > .stage > h1:first-child'); if (h && JP[page] && !h.querySelector('.jp-sub')) h.insertAdjacentHTML('beforeend', ` <span class="jp-sub" lang="ja">${JP[page]}</span>`); }
const fail = e => { console.error(e); app.innerHTML = `<div class="card"><h1>Something went wrong</h1><p>${esc(e.message || e)}</p><p class="muted">Try reloading the page. If you opened index.html straight from a folder, start the site with start.bat instead.</p></div>`; };
H.setupPad({ button: document.getElementById('pad-btn'), link });
document.getElementById('search').onsubmit = e => { e.preventDefault(); const q = qInput.value.trim(); if (q) location.hash = '#/search?' + new URLSearchParams({ q }); };
document.addEventListener('click', e => { const b = e.target.closest('[data-say]'); if (b) S.speak(b.dataset.say, +b.dataset.rate || 0); });
document.addEventListener('keydown', e => {
  if (!ctx.keys || ((e.ctrlKey || e.metaKey || e.altKey) && !ctx.keys.mods) || e.repeat || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.target.closest?.('a') && e.key === 'Enter') return;
  if (ctx.keys(e)) e.preventDefault();
});
addEventListener('hashchange', route);
// Progress downloaded from the account: redraw with it.
addEventListener('fude:remote', () => { Pf.apply(); route(); });
S.init().then(() => {
  Pf.apply();
  Acc.onChange(paintAccountLink); paintAccountLink(); Acc.boot(); paintSeal();
  // Open on the chosen start page (only when the address has no page in it).
  const start = Pf.general().start; if (start !== 'home' && Pf.PAGES[start] && ['', '#', '#/'].includes(location.hash)) history.replaceState(null, '', '#/' + start);
  route();
}).catch(fail);
// Offline use and installing as an app (sw.js). The version stamp tells it which kept files are out of date.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost'))
  navigator.serviceWorker.register('sw.js').then(r => (r.active || r.installing || r.waiting)?.postMessage({ prune: new URL(import.meta.url).searchParams.get('v') })).catch(() => {});


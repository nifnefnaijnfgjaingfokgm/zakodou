// Moved from app.js. The games hub.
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
import { browse, searchPage, search } from './browse.js?v=20261231132801';
import { drawPage } from './writing.js?v=20261231132801';
import { quiz, makeQuestion } from './quiz.js?v=20261231132801';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261231132801';
import { sets, pickMode, myListCard } from './sets.js?v=20261231132801';
import { progress } from './progress.js?v=20261231132801';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261231132801';
/* ---------- Games hub ---------- */
export const GAMES = [['challenge', '挑', 'Challenge', 'One kanji through random tests and games. Choose which ones, and how many stages.'], ['swim', '泳', 'Swim & Eat', 'Swim as a fish with a kanji on it and eat the food with its reading.'], ['fishing', '釣', 'Fishing', 'Hook the fish carrying the kanji that matches the clue.'], ['chase', '逃', 'Shark Chase', 'A shark is after you: eat the right readings to stay ahead. It speeds up!'], ['match', '合', 'Matching', 'Drag bouncing kanji onto their readings.'], ['memory', '記', 'Memory', 'Turn over cards two at a time to find pairs.'],
  ['wordsearch', '探', 'Word search', 'Drag a line across the grid to circle hidden words.'], ['crossword', '縦', 'Crossword', 'Type the readings of kanji words into the grid.']];
/* ---------- Site sections: the menu has five, each with tabs for its pages ---------- */
export const SECTIONS = {
  learn: [['learn', 'Overview'], ['journey','Journey'], ['pictures','Pictures'], ['browse', 'Kanji'], ['sets', 'Study sets'], ['words', 'Vocabulary'], ['kana', 'Kana'], ['grammar', 'Grammar'], ['placement', 'Placement test'], ['resources','Resources']],
  progress: [['progress', 'Overview'], ['report', 'Weekly report'], ['insights', 'Insights']],
  read: [['read', 'Texts'], ['shadow', 'Shadowing']],
  practice: [['practice', 'Overview'], ['exam','Practice papers'], ['quiz', 'Quiz'], ['challenge', 'Challenge'], ['draw', 'Writing']],
};
const GAME_IDS = GAMES.map(g => g[0]);
/** The menu section a page belongs to ('' is Study, the home page). */
export function sectionOf(page) {
  if (page === '' || page === 'study') return '';
  if (page === 'games' || GAME_IDS.includes(page)) return 'practice';
  if (page === 'k' || page === 'search') return 'learn';
  if (page === 'about' || page === 'feedback') return 'settings';
  for (const [sec, tabs] of Object.entries(SECTIONS)) if (tabs.some(t => t[0] === page)) return sec;
  return page;
}
/** Tabs above a section's pages (not on single kanji, games or while a game runs). */
export function sectionTabs(page) {
  const sec = sectionOf(page), tabs = SECTIONS[sec]; if (!tabs || !tabs.some(t => t[0] === page)) return;
  if (app.querySelector(':scope > .sectabs')) return;
  app.insertAdjacentHTML('afterbegin', `<nav class="sectabs" aria-label="${sec[0].toUpperCase() + sec.slice(1)}">${tabs.map(([id, t]) => `<a href="#/${id}"${id === page ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`);
  const active = app.querySelector(".sectabs [aria-current]");
  if (active) active.parentNode.scrollLeft = active.offsetLeft - active.parentNode.offsetLeft - 70;
}

const hubCard = ([href, g, t, d]) => `<a class="card" href="#/${href}"><span class="glyph" lang="ja" aria-hidden="true">${g}</span><span><b>${t}</b><span class="muted small">${d}</span></span></a>`;

export function learnHub() {
  const p = S.progressOf(S.studyKanji());
  app.innerHTML = `<h1>Learn</h1><p class="muted">Look things up, choose what to study, and learn the building blocks.</p>
  <div class="hubgrid">${[
    ['journey','旅','River journey','Travel from a mountain inn to the ocean in 16 short Japanese lessons.'],
    ['pictures','絵','Picture studio','Learn 216 illustrated words. Listen, choose pictures and type readings.'],
    ['resources','本','Videos & books','Study with the Japan Foundation, then return to practice.'],
    ['browse', '漢', 'Kanji', `All ${num(data.kanji.length)} JLPT kanji by level, with search by meaning, reading or parts.`],
    ['sets', '組', 'Study sets', `What your flashcards come from. Now: <b>${esc(S.setsLabel())}</b> (${p.known} of ${p.total} known).`],
    ['words', '語', 'Vocabulary course', `The JLPT words level by level, most common first, with a placement test${S.vocabOn() ? `. On: <b>${esc(S.vocab().levels.join(', '))}</b>` : ''}.`],
    ['kana', 'か', 'Kana', 'Hiragana and katakana, with a starter course if you are new to Japanese.'],
    ['grammar', '文', 'Grammar', 'Short lessons from N5 to N1, with examples and tags for politeness and tone.'],
    ['placement', '測', 'Placement test', 'A few minutes of questions to find the level to start at.'],
  ].map(hubCard).join('')}</div>`;
}

export function practiceHub() {
  app.innerHTML = `<h1>Practice</h1><p class="muted">Practice a skill, check your progress or play a game.</p>
  <div class="hubgrid">${[
    ['exam','試','Practice papers','Study with explanations or take a timed paper, N5 through N1.'],
    ['pictures','絵','Picture studio','Recall words by sight and sound.'],
    ['journey','旅','Everyday Japanese','Read signs, interpret speech and choose your reply.'],
    ['quiz', '問', 'Quiz', 'Multiple choice on meanings and readings, from your study set or any level.'],
    ['challenge', '挑', 'Challenge', 'One kanji through random tests and games. Choose which ones, and how many stages.'],
    ['draw', '書', 'Writing', 'Draw kanji stroke by stroke, with hints and an outline when you need it.'],
  ].map(hubCard).join('')}</div>
  <h2>Games</h2><div class="gamegrid">${GAMES.filter(g => g[0] !== 'challenge').map(([h, g, t, d]) => `<a class="card game" href="#/${h}"><span class="glyph" lang="ja" aria-hidden="true">${g}</span><span><b>${t}</b><span class="muted small">${d}</span></span></a>`).join('')}</div>`;
}
export const gamesHub = practiceHub;


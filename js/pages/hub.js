// Moved from app.js. The games hub.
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
import { progress } from './progress.js?v=20261208101934';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261208101934';
/* ---------- Games hub ---------- */
export const GAMES = [['challenge', '挑', 'Challenge', 'One kanji through random tests and games. Choose which ones, and how many stages.'], ['swim', '泳', 'Swim & Eat', 'Swim as a fish with a kanji on it and eat the food with its reading.'], ['fishing', '釣', 'Fishing', 'Hook the fish carrying the kanji that matches the clue.'], ['chase', '逃', 'Shark Chase', 'A shark is after you: eat the right readings to stay ahead. It speeds up!'], ['match', '合', 'Matching', 'Drag bouncing kanji onto their readings.'], ['memory', '記', 'Memory', 'Turn over cards two at a time to find pairs.'],
  ['wordsearch', '探', 'Word search', 'Drag a line across the grid to circle hidden words.'], ['crossword', '縦', 'Crossword', 'Type the readings of kanji words into the grid.']];
export function gamesHub() {
  app.innerHTML = `<h1>Games</h1><div class="gamegrid">${GAMES.map(([h, g, t, d]) => `<a class="card game" href="#/${h}"><span class="glyph" lang="ja" aria-hidden="true">${g}</span><span><b>${t}</b><span class="muted small">${d}</span></span></a>`).join('')}</div>`;
}


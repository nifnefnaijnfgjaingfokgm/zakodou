// Moved from app.js. Settings, about and the account box.
import * as S from '../engine/store.js?v=20261211203536';
import * as D from '../engine/draw.js?v=20261211203536';
import * as G from '../engine/games.js?v=20261211203536';
import * as M from '../engine/match.js?v=20261211203536';
import * as H from '../engine/handwrite.js?v=20261211203536';
import * as R from '../engine/srs.js?v=20261211203536';
import * as Acc from '../engine/account.js?v=20261211203536';
import * as F from '../engine/fish.js?v=20261211203536';
import * as Sim from '../engine/similar.js?v=20261211203536';
import * as Pf from '../engine/prefs.js?v=20261211203536';
import * as Log from '../engine/log.js?v=20261211203536';
import { manifest } from '../engine/course.js?v=20261211203536';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261211203536';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261211203536';
import { historyCard, kanjiPage } from './kanji.js?v=20261211203536';
import { browse, searchPage, search } from './browse.js?v=20261211203536';
import { drawPage } from './writing.js?v=20261211203536';
import { quiz, makeQuestion } from './quiz.js?v=20261211203536';
import { sets, pickMode, myListCard } from './sets.js?v=20261211203536';
import { progress } from './progress.js?v=20261211203536';
import { GAMES, gamesHub } from './hub.js?v=20261211203536';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261211203536';
/* ---------- Settings and about ---------- */
/* ---------- Flashcard options: the same groups and options as Anki's deck options ---------- */
export const ONOFF = [['on', 'On'], ['off', 'Off']];
// FSRS's forgetting curve: the interval for retention r grows with r^(-2) - 1, so reviews per day shrink with it.
export const workload = r => (0.9 ** -2 - 1) / (r ** -2 - 1);
export const workText = r => r === 0.9 ? 'the usual number of reviews' : `about ${workload(r) < 1 ? Math.round((1 - workload(r)) * 100) + '% fewer' : Math.round((workload(r) - 1) * 100) + '% more'} reviews than 90%`;
/** Reviews a day for the cards you have now, at retention r. Starts from today's intervals, assumed to be at 90%. */
export function retEstimate(r) {
  let perDay = 0;
  for (const id in S.state.cards) { const c = S.state.cards[id]; if (c?.type === 2 && !c.susp) perDay += 1 / Math.max(1, c.ivl || 1); }
  if (perDay < 1) return 'Once you have review cards, this shows how many reviews a day each choice would mean for you.';
  return `For your cards now: about ${Math.round(perDay * workload(r))} reviews a day at ${Math.round(r * 100)}% (an estimate; new cards add more).`;
}
const FIT_MIN = 400;
const pc = v => (v * 100).toFixed(1) + '%';
/** What the FSRS weights are now, in words. */
function fitText(f) {
  if (!f) return '<p class="muted">Using the default FSRS weights.</p>';
  return `<p>Using weights fitted to you on ${dateText(f.at)}, from ${num(f.reviews)} reviews of ${num(f.cards)} cards. Tested on cards held out of each fit (${num(f.test)} predictions), it predicts what you remember with
    log loss ${f.before.toFixed(3)} → ${f.after.toFixed(3)} and RMSE ${pc(f.rmseBefore)} → ${pc(f.rmseAfter)} (lower is better).</p>`;
}
export function cardsSection() {
  const F = S.srs(), s = S.state.settings, sel = (id, opts, cur, attr = '') => `<select id="${id}" ${attr}>${opts.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const field = (label, hint, ctl, id) => `<div class="field"><label ${id ? `for="${id}"` : ''}>${label}${hint ? `<br><span class="small muted">${hint}</span>` : ''}</label>${ctl}</div>`;
  const num = (key, label, hint, min, max, step = 1) => field(label, hint, `<span class="count"><input type="number" id="o-${key}" data-srs="${key}" min="${min}" max="${max}" step="${step}" value="${F[key]}" inputmode="decimal"><span class="muted small">${min} to ${max}</span></span>`, 'o-' + key);
  const pick = (key, label, hint, opts) => field(label, hint, sel('o-' + key, opts, F[key], `data-srs="${key}"`), 'o-' + key);
  const steps = (key, label, hint) => field(label, hint, `<input type="text" id="o-${key}" data-srs="${key}" data-steps value="${esc(F[key])}" autocomplete="off" spellcheck="false" style="max-width:12rem">`, 'o-' + key);
  const group = (title, body, help) => `<h3>${title}</h3>${help ? `<p class="small muted">${help}</p>` : ''}${body}`;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return `<section class="card opts" id="s-cards"><h2>Flashcards</h2><p class="muted small">The same options as Anki's deck options, with Anki's defaults, except that FSRS is on (research shows it schedules better) and two extras marked “not in Anki”.</p>
    ${group('Daily limits', `
      ${field('Daily study time', 'Not in Anki. Minutes a day for kanji, words and kana together: reviews come first, and new cards fill the rest, worked out from how long your answers take. 0 = use the new-card limit below', `<span class="count"><input type="number" id="mpd" min="0" max="600" value="${+s.minutes || 0}" inputmode="numeric"><span class="muted small" id="mpd-r">${S.paceText()}</span></span>`, 'mpd')}
      ${field('New cards/day', 'New cards (kanji, words and kana) started each day, when no study time is set', `<span class="count"><input type="number" id="npd" min="0" max="9999" value="${+s.newPerDay}" inputmode="numeric"><span class="muted small">0 to 9999</span></span>`, 'npd')}
      ${num('maxReviews', 'Maximum reviews/day', 'Review cards shown each day at most', 0, 9999)}
      ${pick('newIgnoresLimit', 'New cards ignore review limit', 'When off, new cards stop once the review limit is reached', ONOFF)}
      ${pick('newThrottle', 'Slow down new cards when reviews pile up', 'Not in Anki. When reviews due (today, or a day on average over the next week) pass 5 times your new cards/day, fewer new cards come, and none at 10 times', ONOFF)}`)}
    ${group('New cards', `
      ${steps('learnSteps', 'Learning steps', 'Delays before a new card graduates, like 1m 10m (s, m, h, d)')}
      ${num('graduating', 'Graduating interval', 'Days until the next review after the last learning step', 1, 365)}
      ${num('easyIvl', 'Easy interval', 'Days until the next review when a new card is answered Easy', 1, 365)}
      ${pick('newOrder', 'Insertion order', 'Which new kanji come first', [['set', 'Sequential (study set order, most common first)'], ['random', 'Random']])}
      ${field('Writing cards', 'Write-it-from-memory cards, added once you can read a kanji', sel('wr', [['1', 'On'], ['', 'Off']], s.writing ? '1' : ''), 'wr')}
      ${field('Word cards', `Not in Anki. About 8,000 JLPT words, N5 to N1, each with an example sentence. A word comes once you've learned its kanji and are studying its level, taking turns with new kanji`, sel('wds', [['1', 'On'], ['', 'Off']], S.wordsOn() ? '1' : ''), 'wds')}
      ${field('Listening cards', 'Not in Anki. Once the card for a word has graduated, a second card plays the word aloud for you to recognize by ear, with a slower button', sel('lis', [['1', 'On'], ['', 'Off']], S.listeningOn() ? '1' : ''), 'lis')}
      ${Object.entries(S.CARD_TYPES).map(([k, [name, what]]) => field(name + ' cards', `Not in Anki. For words: ${what}. Added a day or two after the word's first card graduates${k === 'a' ? ', when listening cards are on' : ''}${k === 'c' ? '. Sentences you mine in the reader always get one' : ''}`, sel('ct-' + k, [['1', 'On'], ['', 'Off']], S.cardTypeOn(k) ? '1' : '', `data-ct="${k}"`), 'ct-' + k)).join('')}`)}
    ${group('Lapses', `
      ${steps('relearnSteps', 'Relearning steps', 'Delays after you forget a review card, like 10m')}
      ${num('minIvl', 'Minimum interval', 'Smallest interval, in days, after a forgotten card is relearned', 1, 365)}
      ${num('leechThreshold', 'Leech threshold', 'Times forgotten before a card counts as a leech', 1, 99)}
      ${pick('leechAction', 'Leech action', '', [['tag', 'Tag only'], ['suspend', 'Suspend card']])}`)}
    ${group('Display order', `
      ${pick('newReviewOrder', 'New/review order', '', [['mix', 'Mix with reviews'], ['after', 'Show after reviews'], ['before', 'Show before reviews']])}
      ${pick('reviewOrder', 'Review sort order', '', [['due', 'Due date, then random'], ['random', 'Random'], ['asc', 'Ascending intervals'], ['desc', 'Descending intervals'], ['overdue', 'Relative overdueness']])}
      ${pick('cardWord', 'Word on reading cards', 'Not in Anki. Shows a common word with the kanji (without its reading), a different one each review, so you learn readings through words', ONOFF)}`)}
    ${group('FSRS', `
      ${pick('algo', 'FSRS', 'On (recommended) predicts when you would forget each kanji, so you reach your target with fewer reviews. Off uses Anki\'s older default scheduler (SM-2)', ONOFF.map(([v, t]) => [v === 'on' ? 'fsrs' : 'sm2', t]))}
      ${field('Desired retention', 'How much you want to remember when a card comes back. 85–90% is the most efficient range; higher costs many more reviews', sel('ret', [.8, .85, .9, .95].map(v => [v, `${v * 100}% · ${workText(v)}`]), s.retention), 'ret')}
      <p class="small muted" id="ret-est">${retEstimate(+s.retention || 0.9)}</p>
      ${field('Fit FSRS to your reviews', `Not in Anki's deck options (Anki calls it Optimize). FSRS starts with weights fitted to millions of other learners. With ${FIT_MIN}+ reviews of cards you started here, it can fit them to how you remember instead, and checks by cross-validation that it predicts cards it wasn't fitted on better. Takes up to half a minute; it runs in this tab`,
        `<span class="row"><button class="btn small" id="fit-go">Fit now</button><button class="btn small" id="fit-off" ${s.fsrsW ? '' : 'hidden'}>Use the defaults</button></span>`, 'fit-go')}
      <div class="small" id="fit-out" aria-live="polite">${fitText(s.fsrsW)}</div>`)}
    ${group('Burying', pick('burySiblings', 'Bury siblings', 'After you answer a kanji\'s reading card, its writing card waits until tomorrow (and the other way round)', ONOFF))}
    ${group('Audio', pick('autoAudio', 'Read the answer aloud automatically', 'Says the kanji\'s first word when the answer is shown. R replays it', ONOFF))}
    ${group('Timers', `
      ${num('maxAnswerSecs', 'Maximum answer seconds', 'Longer answers are counted as this long in card info', 1, 600)}
      ${pick('showTimer', 'Show on-screen timer', '', ONOFF)}
      ${pick('stopTimer', 'Stop on-screen timer on answer', '', ONOFF)}`)}
    ${group('Auto advance', `
      ${num('autoQ', 'Seconds to show question for', '0 means it waits for you', 0, 600, 0.5)}
      ${num('autoA', 'Seconds to show answer for', '0 means it waits for you', 0, 600, 0.5)}
      ${pick('autoAAction', 'Answer action', '', [['bury', 'Bury card'], ['again', 'Answer Again'], ['hard', 'Answer Hard'], ['good', 'Answer Good']])}`,
      'Start or stop it while reviewing with Shift+A, or More → Auto advance.')}
    ${group('Load balancer', pick('loadBalancer', 'Load balancer', 'Spreads reviews evenly: each card goes to the least busy day within its normal range (intervals up to 90 days). Needed for easy days, as in Anki', ONOFF))}
    ${group('Easy days', `<div class="easydays">${[1, 2, 3, 4, 5, 6, 0].map(i => field(DAYS[i], '', sel('o-ed' + i, [[1, 'Normal'], [0.5, 'Reduced'], [0, 'Minimum']], F.easyDays[i], `data-ed="${i}"`), 'o-ed' + i)).join('')}</div>`,
      'Days with fewer reviews. Works through the load balancer (turn it on above), as in Anki.')}
    ${group('Advanced', `
      ${num('maxIvl', 'Maximum interval', 'Longest interval, in days', 1, 36500)}
      ${num('startEase', 'Starting ease', 'Ease of a card when it graduates', 1.31, 5, 0.01)}
      ${num('easyBonus', 'Easy bonus', 'Extra multiplier when a review card is answered Easy', 1, 5, 0.01)}
      ${num('ivlMod', 'Interval modifier', 'Multiplies every review interval', 0.5, 2, 0.01)}
      ${num('hardIvl', 'Hard interval', 'Multiplier when a review card is answered Hard', 0.5, 2, 0.01)}
      ${num('newIvl', 'New interval', 'Multiplier for the interval of a forgotten card (0 = start over)', 0, 1, 0.01)}
      ${num('rollover', 'Next day starts at', 'Hour (0 to 23) when a new day of reviews begins', 0, 23)}`)}
    <p class="row"><button class="btn small" id="o-reset">Reset flashcard options</button></p><p class="msg" id="omsg" aria-live="polite"></p></section>`;
}
export function wireCards(app, settings) {
  const s = S.state.settings, $ = q => app.querySelector(q), msg = (t, ok = true) => S.tell($('#omsg'), t, ok);
  $('#npd').onchange = e => { s.newPerDay = Math.min(9999, Math.max(0, Math.round(+e.target.value) || 0)); e.target.value = s.newPerDay; S.save(); };
  $('#mpd').onchange = e => { const m = Math.min(600, Math.max(0, Math.round(+e.target.value) || 0)); e.target.value = m; m ? s.minutes = m : delete s.minutes; S.save();
    msg(m ? `About ${m} minutes a day. Today that leaves room for ${S.queue().byTime ?? 0} new cards.` : 'No study time set: the new-card limit is used.'); };
  $('#lis').onchange = e => { s.listening = !!e.target.value; S.save(); msg(s.listening ? 'Listening cards on.' : 'Listening cards off.'); };
  $('#wds').onchange = e => { s.words = !!e.target.value; S.save(); msg(s.words ? 'Word cards on.' : 'Word cards off. Words you started stay in your reviews only while this is on.'); };
  $('#ret').onchange = async e => { s.retention = +e.target.value; S.save(); $('#ret-est').textContent = retEstimate(s.retention); await S.makeScheduler(); };
  $('#wr').onchange = e => { s.writing = !!e.target.value; S.save(); };
  app.querySelectorAll('#s-cards [data-ct]').forEach(el => el.onchange = () => { const k = el.dataset.ct; S.setCardType(k, !!el.value);
    msg(`${S.CARD_TYPES[k][0]} cards ${el.value ? 'on: new ones come as your words graduate' : 'off. Ones you have stay, but stop coming up'}.`); });
  const out = $('#fit-out');
  $('#fit-off').onclick = async () => { delete s.fsrsW; S.save(); await S.makeScheduler(); $('#fit-off').hidden = true; out.innerHTML = fitText(null); msg('Back to the default FSRS weights.'); };
  // The fit itself, and its results, load only when asked for (pages/fitui.js).
  $('#fit-go').onclick = async () => (await import('./fitui.js?v=20261211203536')).runFit({ $, s, out, msg, fitText });
  app.querySelectorAll('#s-cards [data-srs]').forEach(el => el.onchange = () => {
    const key = el.dataset.srs, label = el.closest('.field').querySelector('label').childNodes[0].textContent.trim();
    if ('steps' in el.dataset) {
      const parts = el.value.trim().split(/[\s,]+/).filter(Boolean), mins = R.parseSteps(el.value);
      if (parts.length !== mins.length) { el.value = S.srs()[key]; return msg(`${label}: use numbers with s, m, h or d, like 1m 10m 1d.`, false); }
      el.value = R.stepsText(mins); S.setSrs(key, el.value); return msg(`${label} saved.`);
    }
    if (el.type === 'number') {
      const v = Math.min(+el.max, Math.max(+el.min, +el.value)), ok = !isNaN(+el.value) && el.value !== '' && v === +el.value;
      const n = isNaN(v) ? S.SRS_DEFAULTS[key] : +(+v).toFixed(2); el.value = n; S.setSrs(key, n);
      return msg(ok ? `${label} saved.` : `${label} must be ${el.min} to ${el.max}, so it's set to ${n}.`, ok);
    }
    S.setSrs(key, el.value); msg(`${label} saved.`);
  });
  app.querySelectorAll('#s-cards [data-ed]').forEach(el => el.onchange = () => { const d = [...S.srs().easyDays]; d[+el.dataset.ed] = +el.value; S.setSrs('easyDays', d); msg('Easy days saved.'); });
  $('#o-reset').onclick = () => { S.resetSrs(); s.newPerDay = 20; s.writing = true; delete s.minutes; delete s.words; delete s.listening; delete s.cardTypes; delete s.fsrsW; s.retention = 0.9; S.save(); S.makeScheduler(); settings('cards'); S.tell(app.querySelector('#omsg'), 'Flashcard options are back to their defaults.', true); };
}

// The challenge's options come from its module, loaded the first time Settings opens (it isn't needed at start).
let C = null;
export function settings(jump, tab) {
  if (!C) return import('../engine/challenge.js?v=20261211203536').then(m => { C = m; return settings(jump, tab); });
  const s = S.state.settings, sel = (id, opts, cur) => `<select id="${id}">${opts.map(([v, t]) => `<option value="${v}" ${v === cur ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
  const added = S.addedKanji().length, removed = S.removedKanji().length, learned = S.learnedKanji().length;
  const SECTIONS = [['general', 'General'], ['layout', 'Layout'], ['look', 'Appearance'], ['study', 'Study'], ['cards', 'Flashcards'], ['display', 'Readings'], ['games', 'Games'], ['challenge', 'Challenge'], ['advanced', 'Advanced'], ['reset', 'Reset']];
  const L = Pf.look(), G = Pf.general(), opts = o => Object.entries(o).map(([v, t]) => [v, Array.isArray(t) ? t[0] : t]);
  app.innerHTML = `<h1>Settings</h1><p class="muted">Changes save straight away, in this browser. Signing in, backups and erasing progress are on the <a href="#/account">Account</a> page.</p>
   <div class="subnav" role="navigation" aria-label="Settings sections">${SECTIONS.map(([id, t]) => `<button class="btn small" data-jump="${id}">${t}</button>`).join('')}</div>
   <section class="card" id="s-general"><h2>General</h2><p class="muted small">How the site opens and behaves.</p>
    <div class="field"><label for="g-start">Start page<br><span class="small muted">What opens when you visit the site</span></label>${sel('g-start', opts(Pf.PAGES), G.start)}</div>
    <div class="field"><label for="g-strokes">Stroke numbers<br><span class="small muted">On the stroke diagram of kanji pages</span></label>${sel('g-strokes', [['on', 'Show'], ['off', 'Hide']], G.strokeNums)}</div>
    <p class="row"><button class="btn small" id="g-reset">Reset general settings</button></p><p class="msg" id="gmsg" aria-live="polite"></p></section>
   <section class="card" id="s-layout"><h2>Layout</h2><p class="muted small">What the menu holds, in what order, and which parts of the site show.</p>
    <div class="field"><span>Menu<br><span class="small muted">Tick to show, arrows to reorder. Settings always stays last; Account is in the header.</span></span><div class="navorder">${G.navOrder.map((id, i) => `<div><label><input type="checkbox" data-nav="${id}" ${G.nav.includes(id) ? 'checked' : ''}> ${Pf.PAGES[id]}</label><button class="icon" data-mv="${i},-1" aria-label="Move ${Pf.PAGES[id]} up" ${i ? '' : 'disabled'}>↑</button><button class="icon" data-mv="${i},1" aria-label="Move ${Pf.PAGES[id]} down" ${i < G.navOrder.length - 1 ? '' : 'disabled'}>↓</button></div>`).join('')}</div></div>
    <div class="field"><span>Show these parts<br><span class="small muted">Untick to hide</span></span><span class="navpick">${Object.entries(Pf.PARTS).map(([id, t]) => `<label><input type="checkbox" data-part="${id}" ${G.hide.includes(id) ? '' : 'checked'}> ${t}</label>`).join('')}</span></div>
    <p class="msg" id="lymsg" aria-live="polite"></p></section>
   <section class="card" id="s-look"><h2>Appearance</h2><p class="muted small">Changes show straight away.</p>
    <div class="field themefield"><span>Theme<br><span class="small muted">Most themes come with a matching accent color, which you can still change below</span></span><div>${Pf.THEME_GROUPS.map(([g, ids]) => `<p class="small muted themegroup">${g}</p><div class="themes" role="radiogroup" aria-label="${g} themes">${ids.map(id => { const [name, dk, acc, page, hdr, card] = Pf.THEME_INFO[id], ac = Pf.ACCENTS[acc || L.accent] || Pf.ACCENTS.ocean;
      return `<button class="themepick" role="radio" aria-checked="${L.theme === id}" data-theme-pick="${id}" title="${esc(name)}"><span class="tp-prev" style="background:${page}"><i style="background:${hdr}"></i><b style="background:${card}"></b><u style="background:${dk ? ac[2] : ac[1]}"></u></span><span class="tp-name">${esc(name.replace(/ \(.*\)$/, ''))}</span></button>`; }).join('')}</div>`).join('')}</div></div>
    <div class="field"><span>Accent color<br><span class="small muted">Buttons, links and highlights</span></span><span class="swatches" role="radiogroup" aria-label="Accent color">${Object.entries(Pf.ACCENTS).map(([id, [name, c]]) => `<button class="swatch" role="radio" aria-checked="${L.accent === id}" data-accent="${id}" style="--c:${c}" title="${name}" aria-label="${name}"></button>`).join('')}<label class="small" title="Your own color"><input type="color" id="l-custom" value="${esc(L.accentCustom)}" aria-label="Your own accent color"> Your own</label></span></div>
    <div class="field"><label for="l-text">Text size</label><span class="range"><input type="range" id="l-text" min="80" max="140" step="5" value="${L.text}"><output id="l-text-v">${L.text}%</output></span></div>
    <div class="field"><label for="l-kfont">Kanji font<br><span class="small muted">Big kanji on cards and pages</span></label><span>${sel('l-kfont', opts(Pf.FONTS), L.kanjiFont)}<span class="fontdemo" lang="ja" style="font-family:var(--jp-serif)">書道</span></span></div>
    <div class="field"><label for="l-jfont">Japanese text font<br><span class="small muted">Words, readings and sentences</span></label><span>${sel('l-jfont', opts(Pf.FONTS), L.jpFont)}<span class="fontdemo" lang="ja">日本語</span></span></div>
    <div class="field"><label for="l-ufont">Interface font<br><span class="small muted">English text, buttons and menus</span></label>${sel('l-ufont', opts(Pf.UI_FONTS), L.uiFont)}</div>
    <div class="field"><label for="l-ksize">Big kanji size<br><span class="small muted">On flashcards and kanji pages</span></label><span class="range"><input type="range" id="l-ksize" min="60" max="150" step="10" value="${L.kanjiSize}"><output id="l-ksize-v">${L.kanjiSize}%</output></span></div>
    <div class="field"><label for="l-lh">Line spacing</label>${sel('l-lh', opts(Pf.LINE_HEIGHTS), L.lineHeight)}</div>
    <div class="field"><label for="l-waves">Wave decoration<br><span class="small muted">The wave edges and bubbles in the header and footer</span></label>${sel('l-waves', [['on', 'Show'], ['off', 'Hide']], L.waves)}</div>
    <div class="field"><label for="l-width">Page width</label>${sel('l-width', [['normal', 'Normal'], ['wide', 'Wide'], ['full', 'Full width']], L.width)}</div>
    <div class="field"><label for="l-density">Spacing</label>${sel('l-density', [['compact', 'Compact'], ['comfy', 'Comfortable'], ['roomy', 'Roomy']], L.density)}</div>
    <div class="field"><label for="l-corners">Corners</label>${sel('l-corners', [['round', 'Rounded'], ['square', 'Square']], L.corners)}</div>
    <div class="field"><label for="l-motion">Motion<br><span class="small muted">Card flips and other animations</span></label>${sel('l-motion', [['system', 'Match my device'], ['full', 'Always animate'], ['reduce', 'Reduce motion']], L.motion)}</div>
    <div class="field"><label for="l-keys">Keyboard hints<br><span class="small muted">The 1–4 and Space badges on buttons</span></label>${sel('l-keys', [['on', 'Show'], ['off', 'Hide']], L.keys)}</div>
    <p class="row"><button class="btn small" id="l-reset">Reset appearance</button></p><p class="msg" id="lmsg" aria-live="polite"></p></section>
   <section class="card" id="s-study"><h2>Study</h2><p class="muted small">What you study.</p>
    <div class="field"><span>Study sets</span><span><b>${esc(S.setsLabel())}</b> · <a href="#/sets">Change</a></span></div>
    <div class="field"><span>My study list<br><span class="small muted">Your sets plus single kanji you added</span></span><span><b>${S.studyKanji().length} kanji</b>${added ? ` · ${added} added` : ''}${removed ? ` · ${removed} taken out` : ''}${learned ? ` · ${learned} learned` : ''} · <a href="#/sets">Manage</a></span></div>
    <p class="small"><a href="#/settings?s=cards">Flashcard options</a> (new cards per day, learning steps, intervals and more) are in their own section.</p></section>
   ${cardsSection()}
   <section class="card" id="s-display"><h2>Readings</h2><p class="muted small">How readings and sentences are shown and spoken.</p>
    <div class="field"><label for="hon">On'yomi readings<br><span class="small muted">Chinese-derived readings, like ニチ in 日</span></label>${sel('hon', [['', 'Katakana (ニチ)'], ['1', 'Hiragana (にち)']], s.hiraganaOn ? '1' : '')}</div>
    <div class="field"><label for="fur">Furigana in example sentences<br><span class="small muted">Small readings under the kanji. Over kanji you know (3+ week interval, or learned) they can be left off, so you practice reading them</span></label>${sel('fur', FURI, furiMode())}</div>
    <div class="field"><label for="g-speech">Pronunciation buttons<br><span class="small muted">The 🔊 buttons that read Japanese aloud</span></label>${sel('g-speech', [['on', 'On'], ['off', 'Off']], G.speech)}</div>
    <div class="field"><label for="g-rate">Speaking speed</label><span class="range"><input type="range" id="g-rate" min="0.5" max="1.5" step="0.1" value="${G.rate}"><output id="g-rate-v">${(+G.rate).toFixed(1)}×</output><button class="btn small" id="g-test" type="button">Try it</button></span></div>
    <div class="field"><label for="g-voice">Voice<br><span class="small muted">Japanese voices installed on this device</span></label><select id="g-voice"></select></div>
    <p class="row"><button class="btn small" id="r-reset">Reset reading settings</button></p><p class="msg" id="rmsg" aria-live="polite"></p></section>
   <section class="card" id="s-games"><h2>Games</h2>
    <div class="field"><label for="d-diff">Difficulty of multiple choice</label><select id="d-diff" aria-describedby="d-diff-h">${Sim.LEVELS.map(([v, n, d]) => `<option value="${v}" ${v === Sim.defaultLevel() ? 'selected' : ''}>${n}: ${d}</option>`).join('')}</select>
      <span class="muted small" id="d-diff-h">How alike the wrong answers are in the quiz, Fishing, Swim &amp; Eat and Shark Chase. Each game can still change it before you start. Challenges have their own setting below.</span></div>
    <h3>Game sizes</h3><p class="muted small">How many questions, pairs or words each mode starts with. You can still change the number before each game.</p>
    ${Object.entries(S.COUNTS).filter(([m]) => m !== 'challenge').map(([m, c]) => `<div class="field"><label for="d-${m}">${c.label} <span class="muted small">(${c.unit})</span></label>
      <span class="count"><input type="number" id="d-${m}" data-mode="${m}" min="${c.min}" max="${c.max}" step="1" inputmode="numeric" value="${S.countDefault(m)}" aria-describedby="d-${m}-r"><span class="muted small" id="d-${m}-r">${c.min} to ${c.max}</span></span></div>`).join('')}
    <p class="row"><button class="btn small" id="dreset">Reset game settings</button></p><p class="msg" id="dmsg" aria-live="polite"></p></section>
   <section id="s-challenge">${C.optionsCard()}</section>
   <section class="card" id="s-advanced"><h2>Advanced</h2>
    <h3>Flashcard keys</h3><p class="small muted">Extra single keys for flashcards, on top of Space/Enter and 1–4 (which always work). Leave a box empty for none.</p>
    <div class="row">${Object.entries(Pf.CARD_KEYS).map(([k, t]) => `<label class="small">${t} <input class="keyin" data-ck="${k}" maxlength="1" value="${esc(G.cardKeys[k] || '')}" autocomplete="off"></label>`).join('')}</div>
    <h3>Your own CSS</h3><p class="small muted">Styles applied on top of the site, in this browser only. For example <code>.reader { letter-spacing: .05em }</code>. If something breaks, empty the box.</p>
    <textarea id="u-css" rows="6" spellcheck="false">${esc(L.css)}</textarea><p class="row"><button class="btn small" id="u-css-save">Apply CSS</button></p>
    <h3>Offline</h3><p class="small muted">Keep every lesson, word list, text and the reader's dictionary on this device, so the site works with no connection. Pages you've opened already work offline. To install Zakodou as an app, use your browser's Install or Add to Home Screen.</p>
    <p class="row"><button class="btn small" id="offl">Make available offline</button><span class="small" id="offmsg" aria-live="polite"></span></p>
    <h3>Settings file</h3><p class="small muted">Every preference on this page, without your progress: move your setup to another browser, or share it.</p>
    <p class="row"><button class="btn small" id="sx">Save settings to a file</button><label class="btn small">Load settings from a file<input type="file" id="si" accept=".json,application/json" hidden></label></p>
    <p class="msg" id="advmsg" aria-live="polite"></p></section>
   <section class="card" id="s-reset"><h2>Reset</h2>
    <p class="row"><button class="btn" id="rset">Reset all settings</button><span class="small muted">Every option on this page goes back to its default. Progress, study sets and your study list stay.</span></p>
    <p class="msg" id="msg" aria-live="polite"></p></section>`;
  app.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => app.querySelector('#s-' + b.dataset.jump).scrollIntoView({ block: 'start' }));
  if (jump && app.querySelector('#s-' + jump)) requestAnimationFrame(() => app.querySelector('#s-' + jump).scrollIntoView({ block: 'start' }));
  C.wireOptions(app);
  // General
  const $$ = id => app.querySelector(id);
  $$('#g-start').onchange = e => Pf.setGeneral('start', e.target.value);
  // Layout
  app.querySelectorAll('[data-nav]').forEach(b => b.onchange = () => Pf.setGeneral('nav', [...app.querySelectorAll('[data-nav]')].filter(x => x.checked).map(x => x.dataset.nav)));
  app.querySelectorAll('[data-mv]').forEach(b => b.onclick = () => { const [i, d] = b.dataset.mv.split(',').map(Number), o = [...Pf.general().navOrder]; [o[i], o[i + d]] = [o[i + d], o[i]];
    Pf.setGeneral('navOrder', o); Pf.setGeneral('nav', Pf.general().nav); settings('layout'); });
  app.querySelectorAll('[data-part]').forEach(b => b.onchange = () => { Pf.setGeneral('hide', [...app.querySelectorAll('[data-part]')].filter(x => !x.checked).map(x => x.dataset.part)); S.tell($$('#lymsg'), b.checked ? 'Shown again.' : 'Hidden. Tick it to bring it back.', true); });
  // Advanced
  app.querySelectorAll('[data-ck]').forEach(i => i.onchange = () => { const v = i.value.trim().toLowerCase(), reserved = 'eiorv-=!@*';
    if (v && (/[1-4]/.test(v) || reserved.includes(v))) { i.value = Pf.cardKeys()[i.dataset.ck] || ''; return S.tell($$('#advmsg'), `“${v}” already does something on flashcards. Choose another key.`, false); }
    const k = { ...Pf.cardKeys() }; for (const x in k) if (k[x] === v && x !== i.dataset.ck) { delete k[x]; app.querySelector(`[data-ck="${x}"]`).value = ''; }
    v ? k[i.dataset.ck] = v : delete k[i.dataset.ck]; i.value = v; Pf.setGeneral('cardKeys', k); S.tell($$('#advmsg'), v ? `${Pf.CARD_KEYS[i.dataset.ck]}: ${v.toUpperCase()}.` : 'Key removed.', true); });
  $$('#u-css-save').onclick = () => { Pf.setLook('css', $$('#u-css').value); S.tell($$('#advmsg'), $$('#u-css').value.trim() ? 'Your CSS is applied.' : 'Your CSS is removed.', true); };
  $$('#offl').onclick = async e => {
    const b = e.target, m = app.querySelector('#offmsg');
    if (!window.caches) { m.textContent = 'This browser can’t keep files for offline use.'; return; }
    b.disabled = true;
    try {
      const list = await fetch('offline.json', { cache: 'no-store' }).then(r => r.json()), c = await caches.open(manifest.storage.cache);
      let n = 0, bad = 0;
      m.textContent = `Saving 0 of ${list.files.length} files (${(list.bytes / 1e6).toFixed(0)} MB)…`;
      for (let i = 0; i < list.files.length; i += 6) await Promise.all(list.files.slice(i, i + 6).map(async f => {
        try { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw 0; await c.put(new URL(f, location.href).href, r); } catch { bad++; }
        m.textContent = `Saving ${++n} of ${list.files.length} files…`;
      }));
      m.textContent = bad ? `Saved, except ${bad} files that didn’t download. Try again later.` : 'Done: Zakodou now works offline on this device.';
    } catch { m.textContent = 'Couldn’t download the file list. Check the connection and try again.'; }
    b.disabled = false;
  };
  $$('#sx').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([Pf.exportSettings()], { type: 'application/json' })); a.download = 'zakodou-settings.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $$('#si').onchange = async e => { try { Pf.importSettings(await e.target.files[0].text()); await S.makeScheduler(); settings('advanced'); S.tell(app.querySelector('#advmsg'), 'Settings loaded.', true); } catch (err) { S.tell($$('#advmsg'), err.message.startsWith('That') ? err.message : 'That file is not a Zakodou settings file.', false); } e.target.value = ''; };
  $$('#g-strokes').onchange = e => Pf.setGeneral('strokeNums', e.target.value);
  $$('#g-reset').onclick = () => { Pf.resetGeneral(); settings('general'); S.tell(app.querySelector('#gmsg'), 'General settings are back to their defaults.', true); };
  $$('#r-reset').onclick = () => { delete s.hiraganaOn; s.furigana = 'auto'; Pf.resetSpeech(); S.save(); settings('display'); S.tell(app.querySelector('#rmsg'), 'Reading settings are back to their defaults.', true); };
  // Appearance: each control applies at once
  for (const [id, key] of [['l-ufont', 'uiFont'], ['l-lh', 'lineHeight'], ['l-waves', 'waves'], ['l-kfont', 'kanjiFont'], ['l-jfont', 'jpFont'], ['l-width', 'width'], ['l-density', 'density'], ['l-corners', 'corners'], ['l-motion', 'motion'], ['l-keys', 'keys']])
    $$('#' + id).onchange = e => Pf.setLook(key, e.target.value);
  app.querySelectorAll('[data-accent]').forEach(b => b.onclick = () => { Pf.setLook('accent', b.dataset.accent); app.querySelectorAll('[data-accent]').forEach(x => x.setAttribute('aria-checked', x === b)); });
  app.querySelectorAll('[data-theme-pick]').forEach(b => b.onclick = () => { const id = b.dataset.themePick, acc = Pf.THEME_INFO[id][2];
    Pf.setLook('theme', id); if (acc) Pf.setLook('accent', acc); settings('look'); S.tell(app.querySelector('#lmsg'), `Theme: ${Pf.THEMES[id]}.`, true); });
  $$('#l-custom').oninput = e => { Pf.setLook('accentCustom', e.target.value); Pf.setLook('accent', 'custom'); app.querySelectorAll('[data-accent]').forEach(x => x.setAttribute('aria-checked', 'false')); };
  $$('#l-ksize').oninput = e => { $$('#l-ksize-v').textContent = e.target.value + '%'; Pf.setLook('kanjiSize', +e.target.value); };
  $$('#l-text').oninput = e => { $$('#l-text-v').textContent = e.target.value + '%'; Pf.setLook('text', +e.target.value); };
  $$('#l-reset').onclick = () => { Pf.resetLook(); settings('look'); S.tell(app.querySelector('#lmsg'), 'Appearance is back to its defaults.', true); };
  // Readings: pronunciation
  $$('#g-speech').onchange = e => Pf.setGeneral('speech', e.target.value);
  $$('#g-rate').oninput = e => { $$('#g-rate-v').textContent = (+e.target.value).toFixed(1) + '×'; Pf.setGeneral('rate', +e.target.value); };
  $$('#g-test').onclick = () => { if (Pf.general().speech === 'off') return S.tell($$('#rmsg'), 'Turn pronunciation buttons on first.', false); S.speak('漢字を勉強しましょう'); };
  const voices = () => {
    const ja = 'speechSynthesis' in window ? speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith(manifest.lang)) : [], vs = $$('#g-voice'); if (!vs) return;
    vs.innerHTML = ja.length ? `<option value="">Default</option>${ja.map(v => `<option ${v.name === Pf.general().voice ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}` : '<option value="">No Japanese voice on this device</option>';
    vs.disabled = !ja.length;
  };
  voices(); if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = voices;
  $$('#g-voice').onchange = e => Pf.setGeneral('voice', e.target.value);
  confirmTwice($$('#rset'), 'Yes, reset all settings', t => S.tell(app.querySelector('#msg'), t), 'Every setting goes back to its default. Your progress, study sets and study list are kept. Press again to confirm.', () => {
    const keep = ['studySets', 'studySet', 'level', 'set', 'added', 'removed', 'v'];
    for (const k of Object.keys(s)) if (!keep.includes(k)) delete s[k];
    Object.assign(s, { newPerDay: 20, retention: 0.9, writing: true, furigana: 'auto', v: 2 });
    S.save(); S.makeScheduler(); Pf.apply(); settings('reset'); S.tell(app.querySelector('#msg'), 'All settings are back to their defaults.', true);
  });
  app.querySelector('#fur').onchange = e => setFuri(e.target.value);
  const $ = id => app.querySelector(id), msg = t => $('#msg').textContent = t;
  wireCards(app, settings);
  $('#hon').onchange = e => { s.hiraganaOn = !!e.target.value; S.save(); };
  const dIn = [...app.querySelectorAll('[data-mode]')], dmsg = $('#dmsg');
  dIn.forEach(i => i.onchange = () => { const m = i.dataset.mode, c = S.COUNTS[m], n = S.setCountDefault(m, i.value); const fixed = String(n) !== i.value.trim(); i.value = n;
    S.tell(dmsg, fixed ? `${c.label} must be ${c.min} to ${c.max}, so it's set to ${n}.` : `${c.label} now starts with ${n} ${c.unit}.`, !fixed); });
  // A challenge without its own difficulty follows this default, so its select follows along.
  const follow = () => { if (!s.challenge?.diff && $('#cdiff')) $('#cdiff').value = Sim.defaultLevel(); };
  $('#d-diff').onchange = e => { s.difficulty = e.target.value; S.save(); follow(); S.tell(dmsg, `Multiple choice now starts on ${Sim.name(e.target.value)}.`, true); };
  $('#dreset').onclick = () => { s.counts = { challenge: s.counts?.challenge }; delete s.difficulty; S.save(); dIn.forEach(i => i.value = S.countDefault(i.dataset.mode)); $('#d-diff').value = Sim.defaultLevel(); follow();
    S.tell(dmsg, 'Game sizes and difficulty are back to their starting values (difficulty: Easy).', true); };
}
/* ---------- Account: sign-in and sync, and your data (backup, export, erase) ---------- */
export function accountPage(tab) {
  const s = S.state.settings;
  app.innerHTML = `<h1>Account</h1>
   <section class="card" id="s-account"><h2>Sign in and sync</h2><div id="acctbox"></div></section>
   <section class="card" id="s-data"><h2>Your data</h2><p>Progress is saved in this browser. Clearing browsing data erases it, so sign in to keep a copy in your account, or save a backup now and then. A backup can be restored here or in another browser.</p>
    <p class="small muted">The answer log behind the <a href="#/insights">Insights</a> page (every answer, how long it took, what you typed) stays on this device and isn't synced; a backup file includes it.</p>
    <p class="row"><button class="btn" id="ex">Save a backup file</button><label class="btn">Restore from a file<input type="file" id="im" accept=".json,application/json" hidden></label></p>
    <h3>Anki and spreadsheets</h3><p class="small muted">Export everything you have started or marked as known. For Anki, choose File → Import and pick the .txt file; the fields are front, back and tags. To bring a list in, use an Anki deck exported as <i>Notes in Plain Text</i>, or any CSV or TSV: the first field of each line is read (a kanji, or a word in kanji or kana).</p>
    <p class="row"><button class="btn" id="ax-anki">Export for Anki</button><button class="btn" id="ax-csv">Export as CSV</button><label class="btn">Import a word list<input type="file" id="ax-im" accept=".txt,.csv,.tsv,text/plain,text/csv" hidden></label></p>
    <div id="ax-res" aria-live="polite"></div>
    <p class="row"><button class="btn danger" id="rs">Erase all progress</button><span class="small muted">Flashcards, history, the answer log, challenges and learned kanji. Your settings and study list stay. If you're signed in, it asks for your password.</span></p><div id="rs-box" hidden></div>
    <div id="undo-up" hidden></div>
    <p class="msg" id="msg" aria-live="polite"></p></section>`;
  accountBox(app.querySelector('#acctbox'), tab);
  const $ = id => app.querySelector(id), msg = t => $('#msg').textContent = t;
  // The backup holds your progress and, as answerLog, the answer log (which stays on this device otherwise).
  $('#ex').onclick = async () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...S.state, answerLog: await Log.exportAll() })], { type: 'application/json' })); a.download = `${manifest.storage.cache}-backup-${S.dayKey()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#im').onchange = async e => {
    try { const raw = JSON.parse(await e.target.files[0].text()); if (!raw.cards || !raw.settings) throw 0;
      // Ask inside the page before replacing anything.
      $('#msg').innerHTML = 'Replace the progress in this browser with this backup? <button class="btn small danger" id="imyes">Yes, replace it</button> <button class="btn small" id="imno">Cancel</button>';
      $('#imyes').onclick = async () => { const log = raw.answerLog; delete raw.answerLog; S.replaceState(raw); if (log) await Log.importAll(log); await S.whenSaved(); location.reload(); };
      $('#imno').onclick = () => { $('#msg').textContent = ''; e.target.value = ''; };
    } catch { msg('That file is not a Zakodou backup.'); } };
  // Anki / CSV export and import.
  const A = () => import('../engine/anki.js?v=20261211203536'), down = (text, name, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const axRes = $('#ax-res'), axSay = t => { axRes.innerHTML = `<p class="msg">${t}</p>`; };
  $('#ax-anki').onclick = async () => { const m = await A(), r = await m.rows(); if (!r.length) return axSay('Nothing to export yet: start some flashcards or mark kanji as known first.'); down(m.toAnki(r), `zakodou-anki-${S.dayKey()}.txt`, 'text/plain'); axSay(`Exported ${r.length} notes.`); };
  $('#ax-csv').onclick = async () => { const m = await A(), r = await m.rows(); if (!r.length) return axSay('Nothing to export yet: start some flashcards or mark kanji as known first.'); down(m.toCSV(r), `zakodou-${S.dayKey()}.csv`, 'text/csv'); axSay(`Exported ${r.length} rows.`); };
  $('#ax-im').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const m = await A(); await S.allWords();
    const { kanji, words, unknown } = m.match(m.fronts(await f.text()), S.data.by, S.data.words);
    e.target.value = '';
    if (!kanji.length && !words.length) return axSay(`No kanji or words from this site were found in that file${unknown.length ? ` (${unknown.length} lines not recognized)` : ''}.`);
    axRes.innerHTML = `<p>Found <b>${kanji.length}</b> kanji and <b>${words.length}</b> words${unknown.length ? `; ${unknown.length} lines were not recognized (for example <span lang="ja">${esc(unknown.slice(0, 5).join('、'))}</span>)` : ''}.</p>
      <p class="row"><button class="btn primary" id="ax-know">Mark them all as known</button>${kanji.length ? '<button class="btn" id="ax-add">Add the kanji to my study list</button>' : ''}<button class="btn" id="ax-no">Cancel</button></p>
      <p class="small muted">Known items are skipped in flashcards and count as known in the reader. This can be undone kanji by kanji from each kanji's page.</p>`;
    $('#ax-no').onclick = () => { axRes.innerHTML = ''; };
    $('#ax-know').onclick = () => { const t = Date.now(); for (const c of kanji) S.state.learned[c] ??= t; for (const w of words) S.state.learned['word:' + w.i] ??= t; S.save(); axSay(`Marked ${kanji.length} kanji and ${words.length} words as known.`); };
    const add = $('#ax-add'); if (add) add.onclick = () => { for (const c of kanji) if (!S.isLearned(c)) S.addKanji(c); axSay(`Added ${kanji.length} kanji to your study list (kanji already marked as known were left as they are).`); };
  };
  // For 30 days after progress is upgraded to a new format, the copy from before can be put back.
  S.upgradeBackup().then(b => {
    const box = $('#undo-up'); if (!b || !box) return;
    box.hidden = false;
    box.innerHTML = `<p class="row"><button class="btn" id="undoup">Undo the upgrade</button><span class="small muted">On ${dateText(b.at)} your progress was moved to a new format. If anything looks wrong since, this puts it back exactly as it was then; anything studied after that is lost. Possible until ${dateText(b.at + 30 * 864e5)}.</span></p>`;
    confirmTwice($('#undoup'), 'Yes, put it back', t => S.tell($('#msg'), t), 'Your progress goes back to how it was before the upgrade. Press again to confirm.', async () => {
      await S.undoUpgrade(); location.reload();
    });
  });
  // Erasing progress: signed in, it needs the account password; a guest (no password) presses twice instead.
  const eraseGuest = () => confirmTwice($('#rs'), 'Yes, erase all progress', t => S.tell($('#msg'), t), 'This erases flashcards, history, challenges and learned kanji, and cannot be undone. Press again to confirm.', () => { S.resetState(); msg('Progress erased.'); });
  if (!(Acc.signedIn() || Acc.wasSignedIn())) eraseGuest();
  else $('#rs').onclick = () => {
    const box = $('#rs-box'); box.hidden = false;
    box.innerHTML = `<form class="row" id="rs-form" autocomplete="on"><label>Your account password <input type="password" id="rs-pw" autocomplete="current-password" required></label>
      <button class="btn danger" id="rs-go">Erase all progress</button><button class="btn" type="button" id="rs-no">Cancel</button></form>
      <p class="small muted">This erases flashcards, history, challenges and learned kanji here, and in your account the next time it syncs. It cannot be undone; a backup file can still be restored.</p>`;
    $('#rs-pw').focus();
    $('#rs-no').onclick = () => { box.hidden = true; box.innerHTML = ''; };
    $('#rs-form').onsubmit = async e => {
      e.preventDefault(); const go = $('#rs-go'); go.disabled = true; S.tell($('#msg'), 'Checking your password…');
      try { await Acc.confirmPassword($('#rs-pw').value); S.resetState(); box.hidden = true; box.innerHTML = ''; S.tell($('#msg'), 'Progress erased.', true); }
      catch (err) { go.disabled = false; S.tell($('#msg'), Acc.message(err), false); $('#rs-pw').select(); }
    };
  };
}
export function about() {
  const a = (u, t) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`;
  app.innerHTML = `<h1>Data sources and licenses</h1><p class="muted">Zakodou (雑魚道, "the way of the small fry") is a free kanji study site: start as a tiny zako and grow into a bigger fish as you learn.</p><div class="card"><ul>
   <li>Kanji, vocabulary and component data come from KANJIDIC2, JMdict and KRADFILE, the property of the ${a('https://www.edrdg.org/', 'Electronic Dictionary Research and Development Group')}, used under the Group's ${a('https://www.edrdg.org/edrdg/licence.html', 'license')} (CC BY-SA 4.0).</li>
   <li>Stroke data comes from ${a('https://kanjivg.tagaini.net/', 'KanjiVG')} © Ulrich Apel, ${a('https://creativecommons.org/licenses/by-sa/3.0/', 'CC BY-SA 3.0')}.</li>
   <li>Example sentences and their English translations come from the ${a('https://tatoeba.org/', 'Tatoeba')} project, including the Tanaka Corpus it maintains, ${a('https://creativecommons.org/licenses/by/2.0/fr/', 'CC BY 2.0 FR')}.</li>
   <li>Word levels come from Jonathan Waller's JLPT vocabulary lists (${a('https://web.archive.org/web/2019/http://www.tanos.co.uk/jlpt/', 'tanos.co.uk')}), ${a('https://creativecommons.org/licenses/by/4.0/', 'CC BY')}, as collected in ${a('https://github.com/elzup/jlpt-word-list', 'jlpt-word-list')}. Like the kanji levels, they are an estimate: there is no official list.</li>
   <li>Pitch accent: "The pitch accent notation, verb particle data, phonetics, homonyms and other additions or modifications to EDICT, KANJIDIC or KRADFILE were provided by Uros O. through his free database." From ${a('https://github.com/mifunetoshiro/kanjium', 'Kanjium')}, ${a('https://creativecommons.org/licenses/by-sa/4.0/', 'CC BY-SA 4.0')}.</li>
   <li>The textbook font, where the device has none of its own, is ${a('https://github.com/fontworks-fonts/Klee', 'Klee One')} © The Klee Project Authors (Fontworks), ${a('fonts/OFL.txt', 'SIL Open Font License 1.1')}.</li>
   <li>JLPT levels come from ${a('https://github.com/davidluzgouveia/kanji-data', 'kanji-data')} (MIT). There is no official JLPT kanji list, so levels are a community estimate. The site has exactly the 2,136 kanji of the official jōyō list (2010, the current one), no more and no fewer. The 172 jōyō kanji that list leaves out were given their old-JLPT level (4 → N5, 2 → N3) or N1.</li>
   <li>Flashcards are scheduled like Anki, with FSRS on by default (Anki's SM-2 is an option); FSRS uses ${a('https://github.com/open-spaced-repetition/ts-fsrs', 'ts-fsrs')} (MIT). Kana conversion uses ${a('https://wanakana.com/', 'WanaKana')} (MIT).</li>
   <li>Optional accounts use ${a('https://firebase.google.com/', 'Firebase')} Authentication and Cloud Firestore. Signed-in users' email address and progress are stored there; guests' progress stays on their device.</li>
   <li>Visits are counted anonymously with ${a('https://www.goatcounter.com/', 'GoatCounter')}: no cookies, and nothing that identifies you or what you type.</li></ul>
   <p class="muted">The data was filtered and reformatted for this site. The adapted CC BY-SA data in <code>site/data</code> stays under the same licenses.</p></div>`;
}

/* ---------- Account: sign in, register, verify email, forgot password ---------- */
export let acctTab = 'signin', acctOff = null;
/** Account messages: one at a time (no "in a row" counts, since each can be a different problem). */
export const acctSay = (t, ok) => { const el = document.querySelector('#s-account #amsg'); if (el) { el.textContent = t; el.className = 'msg' + (ok === true ? ' ok' : ok === false ? ' no' : ''); } };
export const ago2 = ms => { const s = (Date.now() - ms) / 1000; return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : `${Math.round(s / 3600)} h ago`; };
/** The Account section of Settings. Guests only load the account service once they choose to sign in or register. */
export async function accountBox(box, tab) {
  if (tab === 'register' || tab === 'forgot' || tab === 'signin') acctTab = tab;
  const me = ctx.token;
  if (!tab && !Acc.wasSignedIn() && !Acc.acct.user) {
    box.innerHTML = `<p class="muted">An account is optional. It keeps your flashcards, settings and history safe online and syncs them between your devices. Without one, progress stays in this browser.</p>
      <p class="row"><button class="btn main" data-open="signin">Sign in</button><button class="btn" data-open="register">Create account</button></p>`;
    box.querySelectorAll('[data-open]').forEach(b => b.onclick = () => accountBox(box, b.dataset.open));
    return;
  }
  box.innerHTML = `<p class="muted">Connecting to the account service…</p>`;
  try { await Acc.load(); } catch (e) {
    if (me === ctx.token) box.innerHTML = `<div><p>The account service couldn't be reached. Check your internet connection and reload the page.</p><p class="muted small">You can keep studying: progress is saved in this browser.</p></div>`;
    return;
  }
  if (me !== ctx.token) return;
  acctOff?.(); acctOff = Acc.onChange(() => { if (me === ctx.token && box.isConnected) draw(); else { acctOff?.(); acctOff = null; } });
  const field = (id, label, type, auto, extra = '') => `<div class="field"><label for="${id}">${label}</label><input id="${id}" type="${type}" autocomplete="${auto}" ${extra} required></div>`;
  const pw = (id, label, auto) => field(id, label, 'password', auto, 'minlength="8"');
  function draw() {
    const u = Acc.acct.user;
    if (!u) {
      const tabs = [['signin', 'Sign in'], ['register', 'Create account'], ['forgot', 'Forgot password']];
      box.innerHTML = `
        <p class="muted">An account is optional. It keeps your flashcards, settings and history safe online and syncs them between your devices. Without one, progress stays in this browser.</p>
        <div class="acct">
          <div class="subnav" role="tablist">${tabs.map(([id, t]) => `<button class="btn small ${acctTab === id ? 'main' : ''}" role="tab" aria-selected="${acctTab === id}" data-tab="${id}">${t}</button>`).join('')}</div>
          <form id="af" novalidate>
          ${acctTab === 'register' ? `${field('an', 'Name <span class="muted small">(optional)</span>', 'text', 'nickname', 'maxlength="40"').replace(' required', '')}${field('ae', 'Email', 'email', 'email')}${pw('ap', 'Password <span class="muted small">(8 or more characters)</span>', 'new-password')}${pw('ap2', 'Password again', 'new-password')}`
            : acctTab === 'forgot' ? `<p class="small muted">Type your account's email. We'll send a link to choose a new password.</p>${field('ae', 'Email', 'email', 'email')}`
            : `${field('ae', 'Email', 'email', 'email')}${pw('ap', 'Password', 'current-password').replace('minlength="8"', '')}`}
          ${acctTab !== 'forgot' ? '<label class="small"><input type="checkbox" id="ashow"> Show password</label>' : ''}
          <p class="row"><button class="btn main" type="submit">${{ signin: 'Sign in', register: 'Create account', forgot: 'Send reset link' }[acctTab]}</button>
            ${acctTab === 'signin' ? '<button class="linkbtn small" type="button" data-tab="forgot">Forgot your password?</button>' : ''}</p>
          <p class="msg" id="amsg" aria-live="polite"></p></form>
          ${acctTab === 'register' ? '<p class="small muted">We\'ll email you a link to verify your address. Syncing starts once it\'s verified. Your email is only used for signing in, verification and password resets.</p>' : ''}
        </div>`;
      box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { acctTab = b.dataset.tab; draw(); box.querySelector('#ae')?.focus(); });
      box.querySelector('#ashow')?.addEventListener('change', e => box.querySelectorAll('input[autocomplete$=password]').forEach(i => i.type = e.target.checked ? 'text' : 'password'));
      const msg = (t, ok) => acctSay(t, ok), val = id => box.querySelector('#' + id)?.value || '';
      box.querySelector('#af').onsubmit = async e => {
        e.preventDefault(); const btn = e.target.querySelector('[type=submit]'), email = val('ae').trim();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return msg('Type a valid email address.', false);
        if (acctTab === 'register') {
          if (val('ap').length < 8) return msg('Choose a password of at least 8 characters.', false);
          if (val('ap') !== val('ap2')) return msg('The two passwords are different.', false);
        } else if (acctTab === 'signin' && !val('ap')) return msg('Type your password.', false);
        btn.disabled = true; msg('One moment…');
        try {
          if (acctTab === 'register') { await Acc.register(email, val('ap'), val('an')); }
          else if (acctTab === 'signin') { await Acc.signIn(email, val('ap')); }
          else { await Acc.resetPassword(email); msg(`If there's an account for ${email}, a reset link is on its way. Check your spam folder too.`, true); btn.disabled = false; }
        } catch (err) { msg(Acc.message(err), false); btn.disabled = false; }
      };
      return;
    }
    if (!u.emailVerified) {
      box.innerHTML = `<div class="acct"><h2>Verify your email</h2>
        <p>We sent a link to <b>${esc(u.email)}</b>. Open it to verify your address, then come back here.</p>
        <p class="small muted">No email? Check your spam folder, or send it again. Your progress syncs once the address is verified.</p>
        <p class="row"><button class="btn main" id="vdone">I've verified it</button><button class="btn" id="vsend">Send the email again</button><button class="btn" id="vout">Sign out</button></p>
        <p class="msg" id="amsg" aria-live="polite"></p></div>`;
      const msg = (t, ok) => acctSay(t, ok);
      box.querySelector('#vdone').onclick = async () => { try { if (!await Acc.checkVerified()) msg('Not verified yet. Open the link in the email first.', false); } catch (e) { msg(Acc.message(e), false); } };
      box.querySelector('#vsend').onclick = async e => { e.target.disabled = true; try { await Acc.resendVerification(); msg('Sent. It can take a minute to arrive.', true); } catch (err) { msg(Acc.message(err), false); } setTimeout(() => e.target.isConnected && (e.target.disabled = false), 30000); };
      box.querySelector('#vout').onclick = () => Acc.signOut();
      return;
    }
    const a = Acc.acct, since = u.metadata?.creationTime ? dateText(u.metadata.creationTime) : '';
    const syncText = { syncing: 'Syncing…', synced: `Synced ${a.syncedAt ? ago2(a.syncedAt) : ''}`, error: 'Not synced', off: 'Starting…' }[a.sync] || '';
    box.innerHTML = `
      <div class="acct"><h2>${esc(u.displayName || u.email)}</h2>
        <p class="small muted">${esc(u.email)} <span class="tag green">✓ Verified</span>${since ? ` · member since ${esc(since)}` : ''}</p>
        <div class="field"><span>Sync<br><span class="small muted">Flashcards, settings and history, between your devices</span></span>
          <span><b class="${a.sync === 'error' ? 'no' : ''}">${syncText}</b> <button class="btn small" id="snow">Sync now</button></span></div>
        ${a.error ? `<p class="msg no">${esc(a.error)}</p>` : ''}
        <p class="row"><button class="btn" id="sout">Sign out</button></p>
        <p class="small muted">Signing out keeps a copy of your progress in this browser.</p></div>
      <div class="acct"><h2>Account settings</h2>
        <details><summary>Change name</summary><form class="row" id="fname"><input id="nn" type="text" maxlength="40" value="${esc(u.displayName || '')}" autocomplete="nickname"><button class="btn small">Save</button></form></details>
        <details><summary>Change email</summary><form id="femail">${field('ne', 'New email', 'email', 'email')}${pw('np1', 'Current password', 'current-password').replace('minlength="8"', '')}<p><button class="btn small">Send a verification link to the new email</button></p></form></details>
        <details><summary>Change password</summary><form id="fpass">${pw('cp', 'Current password', 'current-password').replace('minlength="8"', '')}${pw('np', 'New password <span class="muted small">(8 or more characters)</span>', 'new-password')}<p><button class="btn small">Change password</button></p></form></details>
        <details><summary>Delete account</summary><form id="fdel"><p class="small">This deletes your account and the copy of your progress stored online. Progress in this browser stays.</p>${pw('dp', 'Password', 'current-password').replace('minlength="8"', '')}<p><button class="btn danger small">Delete my account</button></p></form></details>
        <p class="msg" id="amsg" aria-live="polite"></p></div>`;
    const msg = (t, ok) => acctSay(t, ok), val = id => box.querySelector('#' + id).value;
    const run = (form, fn, done) => box.querySelector(form).onsubmit = async e => { e.preventDefault(); const b = e.target.querySelector('button'); b.disabled = true;
      try { await fn(); if (done) msg(done, true); } catch (err) { msg(Acc.message(err), false); } b.disabled = false; };
    box.querySelector('#snow').onclick = () => Acc.syncNow().catch(() => {});
    box.querySelector('#sout').onclick = () => Acc.signOut();
    run('#fname', () => Acc.setName(val('nn')), 'Name saved.');
    run('#femail', () => Acc.changeEmail(val('np1'), val('ne')), 'Check the new address for a link. The change happens when you open it.');
    run('#fpass', () => { if (val('np').length < 8) throw { message: 'Choose a new password of at least 8 characters.' }; return Acc.changePassword(val('cp'), val('np')); }, 'Password changed.');
    let sureDelete = false;
    run('#fdel', async () => {
      if (!sureDelete) { sureDelete = true; box.querySelector('#fdel button').textContent = 'Yes, delete my account'; throw { message: 'This deletes your account and its online copy of your progress, and cannot be undone. Press the button again to confirm.' }; }
      await Acc.deleteAccount(val('dp'));
    }, 'Account deleted.');
  }
  draw();
}
/** The menu's Settings link notes the account state (the Account section lives in Settings). */
export function paintAccountLink() {
  const a = document.getElementById('acctlink'); if (!a) return;
  const u = Acc.acct.user;
  a.textContent = u ? (u.displayName || 'Account') : 'Sign in';
  a.title = u ? `Signed in as ${u.email}${u.emailVerified ? '' : ' (email not verified yet)'}` : 'Sign in to sync your progress, or back it up';
  a.classList.toggle('warn', !!u && !u.emailVerified);
}


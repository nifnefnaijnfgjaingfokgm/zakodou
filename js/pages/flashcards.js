// Moved from app.js. The flashcards page, reviews and custom study.
import * as S from '../engine/store.js?v=20261231121501';
import * as D from '../engine/draw.js?v=20261231121501';
import * as G from '../engine/games.js?v=20261231121501';
import * as M from '../engine/match.js?v=20261231121501';
import * as H from '../engine/handwrite.js?v=20261231121501';
import * as R from '../engine/srs.js?v=20261231121501';
import * as Acc from '../engine/account.js?v=20261231121501';
import * as F from '../engine/fish.js?v=20261231121501';
import * as Sim from '../engine/similar.js?v=20261231121501';
import * as Pf from '../engine/prefs.js?v=20261231121501';
import * as I from '../engine/items.js?v=20261231121501';
import { kanaPrompt } from './kanapage.js?v=20261231121501';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote, markWord, pitch } from './ui.js?v=20261231121501';
import { historyCard, kanjiPage } from './kanji.js?v=20261231121501';
import { browse, searchPage, search } from './browse.js?v=20261231121501';
import { drawPage } from './writing.js?v=20261231121501';
import { quiz, makeQuestion } from './quiz.js?v=20261231121501';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261231121501';
import { sets, pickMode, myListCard } from './sets.js?v=20261231121501';
import { progress } from './progress.js?v=20261231121501';
import { GAMES, gamesHub } from './hub.js?v=20261231121501';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261231121501';
import { C as Co } from '../engine/course.js?v=20261231121501';
const { GROUP_NAMES } = Co;
const { grammarBy, blankOf, marked, plain, withRuby } = Co;
/* ---------- Flashcards (home page) ---------- */
import { welcome } from './journey.js?v=20261231121501';
export function home(jump) {
  const due = S.dueCards().length, fresh = S.newCards().filter(id => id[0] === 'r').length, t = S.state.days[S.dayKey()] || { r: 0 };
  const q = S.state.quiz;
  app.innerHTML = `${welcome()}<h1>Study</h1>
  <div class="card fishcard" id="fishcard">${fishCard()}</div>
  <div class="stats home-stats">
    <div class="stat"><b id="st-due">${due}</b>reviews due</div><div class="stat"><b id="st-new">${fresh}</b>new cards ready</div>
    <div class="stat" title="Days in a row you've reviewed. One rest day a week doesn't break it."><b id="st-streak">${S.streak()}</b>day streak</div><div class="stat"><b id="st-done">${t.r}</b>reviews today</div>
    <div class="stat"><b>${q.total ? Math.round(q.right / q.total * 100) + '%' : '—'}</b>quiz accuracy</div>
  </div>
  <div class="row fc-tools"><button class="btn small" id="cstudy">Custom study</button><a class="btn small" href="#/settings?s=cards">Options</a><span class="small muted fc-legend"><span class="cnt-n">New</span> + <span class="cnt-l">Learning</span> + <span class="cnt-r">To review</span></span></div>
  ${S.hasProgress() || !S.state.settings.skipWelcome ? '' : '<div class="card row pl-prompt"><span>Know some kanji already? A 1–5 minute <b>placement test</b> finds where to start.</span><a class="btn" href="#/placement">Take the test</a></div>'}
  ${slowNote()}${kanaPrompt()}
  <section id="fc" aria-label="Flashcards"></section>
  <div class="card home-set"><h2>Study set${S.studySets().length > 1 ? 's' : ''}: ${esc(S.setsLabel())} <a class="small" href="#/sets" style="font-weight:400;margin-left:.5rem">Change</a><a class="small" href="#/placement" style="font-weight:400;margin-left:.5rem">Placement test</a></h2>
    ${(() => { const ks = S.studyKanji(), p = S.progressOf(ks), shown = ks.filter(k => S.status(k.c) !== 'known').slice(0, 46); return `<div class="tiles setkanji">${shown.map(k => `<a class="tile sm ${S.status(k.c) === 'new' ? '' : S.status(k.c)}" lang="ja" href="${link(k.c)}">${esc(k.c)}</a>`).join('')}</div>
      <p class="small muted">${ks.length > shown.length ? `Showing ${shown.length} of ${ks.length} kanji not yet known. ` : ''}${p.known} known · ${p.learning} learning · ${p.fresh} not started. New flashcards come from here.</p>`; })()}</div>`;
  // Flashcards run inside the page; the numbers at the top follow along.
  const stats = () => {
    const set = (id, v) => { const e = app.querySelector(id); if (e) e.textContent = v; };
    const fc = app.querySelector('#fishcard'); if (fc) { fc.innerHTML = fishCard(); wireFishCard(fc); } checkLevel();
    set('#st-due', S.dueCards().length); set('#st-new', S.newCards().filter(id => id[0] === 'r').length); set('#st-streak', S.streak()); set('#st-done', (S.state.days[S.dayKey()] || { r: 0 }).r);
  };
  app.querySelector('#zskip')?.addEventListener('click',()=>{ S.state.settings.skipWelcome=true; S.save(); home(true) });
  wireFishCard(app.querySelector('#fishcard'));
  app.querySelector('#cstudy').onclick = () => { customStudy(app.querySelector('#fc'), stats); app.querySelector('#fc').scrollIntoView({ block: 'nearest' }); };
  study(app.querySelector('#fc'), stats).then(() => { if (jump) app.querySelector('#fc')?.scrollIntoView({ block: 'start' }); });
}

/* ---------- Flashcards ---------- */
// Works like Anki's review screen: Edit on the left, More on the right, the same shortcuts.
export let prevCard = null;
export const TYPES = ['New', 'Learning', 'Review', 'Relearning'];
export const daysText = d => S.span(d * 864e5);
export const when = t => dateText(t);
export function cardInfo(id) {
  const c = S.cardOf(id), p = I.parseCard(id), k = data.by.get(p.item), wd = S.wordOf(p.item), kn = S.kanaOf(p.item);
  if (!c || !c.type) return `<p class="muted">This card hasn't been studied yet.</p>`;
  const what = p.type === 'word' && wd ? ['Word', `<span lang="ja">${esc(wd.w)}</span> (${esc(wd.r)}) ${esc(wd.g[0] || '')}`]
    : p.type === 'kana' && kn ? ['Kana', `<span lang="ja">${esc(kn.c)}</span> ${esc(kn.r)}`]
    : p.type === 'grammar' && grammarBy.has(p.key) ? ['Grammar', `<span lang="ja">${esc(grammarBy.get(p.key).t)}</span> ${esc(grammarBy.get(p.key).m)}`] : ['Kanji', k ? `<span lang="ja">${esc(k.c)}</span> ${esc(k.m[0])}` : esc(p.item)];
  const log = c.log || [], time = log.reduce((s, x) => s + (x[4] || 0), 0), first = log[0]?.[0];
  const rows = [what, ['Card', id[0] === 'l' ? 'Hear it (listening)' : id[0] === 'c' ? 'Cloze (type the missing word)' : id[0] === 'p' ? 'Production (say it in Japanese, pick the spelling)' : id[0] === 'a' ? 'Audio only (hear a sentence)' : p.type === 'kana' ? 'Read it' : id[0] === 'r' ? 'Read it (meaning and reading)' : 'Write it from memory'],
    ['Added', c.addedAt ? when(c.addedAt) : '—'], ['First review', first ? when(first) : '—'], ['Latest review', c.lastAt ? when(c.lastAt) : '—'],
    ['Due', c.susp ? 'Suspended' : S.dueOf(c) <= Date.now() ? 'Now' : when(S.dueOf(c))], ['Interval', c.type === 2 ? daysText(c.ivl) : 'In learning steps'],
    ['Ease', `${Math.round((c.ease || 2.5) * 100)}%`], ['Reviews', c.reps || 0], ['Lapses', c.lapses || 0],
    ['Average time', log.length ? `${(time / log.length / 1000).toFixed(1)} s` : '—'], ['Total time', `${Math.round(time / 1000)} s`],
    ['Card type', TYPES[c.type]], ...(c.flag ? [['Flag', S.FLAGS[c.flag][0]]] : []), ...(c.leech ? [['Leech', 'Yes']] : [])];
  return `<table class="info"><tbody>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</tbody></table>
    ${log.length ? `<h3>Review history</h3><table class="info log"><thead><tr><th>Date</th><th>Type</th><th>Rating</th><th>Interval</th><th>Time</th></tr></thead><tbody>
    ${log.slice().reverse().map(([t, g, ivl, ty, ms]) => `<tr><td>${when(t)}</td><td>${['Learn', 'Learn', 'Review', 'Relearn'][ty] || ''}</td><td class="g${g}">${['', 'Again', 'Hard', 'Good', 'Easy'][g]}</td>
      <td>${ivl > 0 ? daysText(ivl) : S.span(-ivl * 60e3)}</td><td>${ms ? (ms / 1000).toFixed(1) + ' s' : '—'}</td></tr>`).join('')}</tbody></table>` : ''}`;
}
/** Up to four ways to write a word: the right one and look-alikes, made by swapping one kanji for a kanji that looks
 *  like it (from the stroke shapes), so picking the spelling checks that you know which kanji it uses. Shuffled. */
export function spellings(w) {
  const out = new Set([w.w]), chars = [...w.w];
  for (let round = 0; round < 3 && out.size < 4; round++)
    chars.forEach((ch, i) => { const alt = data.by.get(ch)?.v?.[round]; if (alt && out.size < 4 && data.by.has(alt)) out.add(chars.map((x, j) => j === i ? alt : x).join('')); });
  return S.shuffle([...out]);
}
/** practice: { ids, label } runs a custom study session that doesn't change any due dates. */
export async function study(root, onChange = () => {}, practice = null) {
  const me = ctx.token, [det, strokes] = await Promise.all([S.load('details'), S.load('strokes')]); if (me !== ctx.token) return;
  let done = 0, auto = false, timers = [], voice = null, recorder = null;
  const list = practice ? [...practice.ids] : null;
  const stop = () => { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; };
  const show = (forceId, flash, reflip) => {
    if (me !== ctx.token || !root.isConnected) return stop();
    stop(); ctx.keys = null;
    const id = forceId || (practice ? list[0] : S.nextCardId());
    if (!id) {
      onChange();
      root.innerHTML = practice
        ? `<div class="stage card"><h2>Practice done</h2><p>${done} card${done === 1 ? '' : 's'} practiced. Due dates weren't changed.</p><button class="btn main" id="back">Back to flashcards</button></div>`
        : `<div class="stage card"><h2>${done ? 'All done for now' : 'Nothing due right now'}</h2>${done ? `<p>${done} card${done === 1 ? '' : 's'} this session.</p>` : '<p class="muted">Reviews come back when they\'re due.</p>'}${S.unstarted().length
          ? '<p class="muted">Want more? Use Custom study to raise today\'s limits or practice ahead, or add a kanji from its page.</p>'
          : `<p class="muted">You've started every kanji in your study sets (${esc(S.setsLabel())}). Add more sets to get new kanji.</p>`}
          <p class="row" style="justify-content:center"><button class="btn" data-cs>Custom study</button>${S.unstarted().length ? '<a class="btn" href="#/settings?s=cards">Options</a>' : '<a class="btn" href="#/sets">Choose study sets</a>'}</p>
          ${S.undoLabel() ? `<p class="small"><button class="linkbtn" id="undo">↶ Undo ${esc(S.undoLabel().toLowerCase())} <kbd>Ctrl+Z</kbd></button></p>` : ''}</div>`;
      root.querySelector('#back')?.addEventListener('click', () => study(root, onChange));
      root.querySelector('[data-cs]')?.addEventListener('click', () => customStudy(root, onChange));
      root.querySelector('#undo')?.addEventListener('click', doUndo);
      ctx.keys = e => (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !practice ? (doUndo(), true) : false; ctx.keys.mods = true;
      return;
    }
    // A card is for a kanji, a word or a kana (see items.js); c is its item id ("日", "word:1234", "kana:あ").
    const P = I.parseCard(id), kind = P.type, c = P.item, k = kind === 'kanji' ? data.by.get(c) : null, wd = kind === 'word' ? S.wordOf(c) : null, kn = kind === 'kana' ? S.kanaOf(c) : null;
    // A grammar card shows one of its examples with the grammar blanked out, a different one each review.
    const gr = kind === 'grammar' ? grammarBy.get(P.key) : null, gx = gr ? gr.x[(S.cardOf(id)?.reps || 0) % gr.x.length] : null;
    const write = id[0] === 'w', listen = id[0] === 'l', card = S.cardOf(id), type = card?.type || 0, cfg = S.srs();
    // Word cards beyond reading: cloze (type the missing word), production (type it from the meaning, then pick its
    // spelling) and audio only (a sentence you hear but don't see). typed: what you typed and whether it was right.
    const cloze = id[0] === 'c', prod = id[0] === 'p', audio = id[0] === 'a', cz = cloze ? S.clozeOf(wd) : null, sent = audio ? S.sentenceOf(wd) : '';
    let typed = null;
    // A common word with this kanji, rotating through the five most common, so readings are learned through words.
    const cues = write || kind !== 'kanji' || cfg.cardWord === 'off' ? [] : S.gameWords(c, det).filter(w => w.w.length > 1 && w.w.includes(c)).slice(0, 5), cue = cues.length ? cues[(card?.reps || 0) % cues.length] : null;
    const q = practice ? null : S.queue(), fl = card?.flag ? S.FLAGS[card.flag] : null, note = S.noteOf(c);
    const counts = practice ? `<span>${esc(practice.label)} · ${list.length} left</span>`
      : `<span class="cnt-n ${!type ? 'cur' : ''}" title="New">${q.neu.length}</span> + <span class="cnt-l ${type === 1 || type === 3 ? 'cur' : ''}" title="Learning">${q.learnToday}</span> + <span class="cnt-r ${type === 2 ? 'cur' : ''}" title="To review">${q.review.length}</span>`;
    const started = Date.now();
    function typeBox() { return `<form class="row fc-type" id="tf" autocomplete="off"><input type="text" id="ti" aria-label="Your answer" autocapitalize="off" spellcheck="false">
      <button class="btn main">Check <kbd>Enter</kbd></button><button class="btn" type="button" id="tskip">I don't know</button></form>`; }
    root.innerHTML = `<div class="stage card fc" data-flag="${card?.flag || 0}" style="${fl ? `--flag:${fl[1]}` : ''}">
      <div class="fc-top"><span class="row" style="gap:.35rem"><span class="tag ${!type ? 'red' : ''}">${practice ? 'Practice' : TYPES[type]} · ${write ? 'write it' : listen ? 'listen' : cloze ? 'cloze' : prod ? 'say it in Japanese' : audio ? 'audio only' : kind === 'word' ? 'word' : kind === 'kana' ? 'kana' : kind === 'grammar' ? 'grammar' : 'read it'}</span>
        ${fl ? `<span class="tag" style="background:color-mix(in srgb, ${fl[1]} 18%, var(--card));color:${fl[1]}">⚑ ${fl[0]}</span>` : ''}${S.isMarked(c) ? '<span class="tag" title="Marked">★ Marked</span>' : ''}${card?.leech ? '<span class="tag red">Leech</span>' : ''}${card?.susp ? '<span class="tag">Suspended</span>' : ''}</span>
        <span class="row" style="gap:.5rem">${auto ? '<span class="tag green">Auto advance</span>' : ''}<span class="muted small fc-timer" id="timer" ${cfg.showTimer === 'on' ? '' : 'hidden'}>0:00</span></span></div>
      ${write ? `<p class="big en">${esc(k.m.slice(0, 3).join(', '))}</p><p lang="ja" class="muted">${esc([...k.on.map(S.kana), ...k.kun.map(S.kunText)].slice(0, 4).join('、'))}</p><div id="box"></div><p class="msg" id="msg" aria-live="polite"></p>
        <p class="row" style="justify-content:center" id="wtools"><button class="btn small" id="whint">Hint: next stroke</button><button class="btn small" id="wagain">Start over</button></p>`
        : listen ? `<p class="fc-listen"><button class="btn main" data-say="${esc(wd.r)}">🔊 Play</button> <button class="btn" data-say="${esc(wd.r)}" data-rate="0.55">🐢 Slower</button></p><p class="muted">What word did you hear, and what does it mean?</p>`
        : cloze && cz ? `<p class="fc-sent fc-cloze" lang="ja">${esc(cz.before)}<span class="fc-blank" aria-label="blank">＿＿</span>${esc(cz.after)}</p>${cz.en ? `<p class="muted small">${esc(cz.en)}</p>` : ''}
          <p class="muted">The missing word means <b>${esc(wd.g[0] || '')}</b>. Type it (romaji turns into kana).</p>${typeBox()}`
        : prod ? `<p class="big en fc-prod">${esc(wd.g[0] || '')}</p>${wd.g[1] ? `<p class="muted small">also: ${esc(wd.g[1])}</p>` : ''}<p class="small muted">${esc(wd.p || '')}${wd.l ? ` · JLPT ${wd.l}` : ''}</p>
          <p class="muted">How do you say it in Japanese? Type the word (romaji turns into kana).</p>${typeBox()}<div id="spell"></div>`
        : audio ? `<p class="fc-listen"><button class="btn main" data-say="${esc(sent)}">🔊 Play the sentence</button> <button class="btn" data-say="${esc(sent)}" data-rate="0.6">🐢 Slower</button></p><p class="muted">Listen without reading: what does the sentence say?</p>`
        : kind === 'word' ? `<p class="big fc-word" lang="ja">${esc(wd.w)}</p><p class="muted">What does it mean${wd.k ? ', and how is it read' : ''}?</p>`
        : kind === 'kana' ? `<p class="big" lang="ja">${esc(kn.c)}</p><p class="muted">How is it read?</p>`
        : kind === 'grammar' ? `<p class="fc-gram" lang="ja">${withRuby(blankOf(gx[0]).q, esc)}</p><p class="muted">${esc(gx[1])}</p><p class="small muted">Fill in the blank (${esc(gr.m)}).</p>`
        : `<p class="big" lang="ja">${esc(c)}</p>${cue ? `<p class="fc-cue">as in <b lang="ja">${esc(cue.w)}</b></p>` : ''}<p class="muted">What does it mean, and how is it read${cue ? ' (here and in the word)' : ''}?</p>`}
      <div id="back"></div>
      <div class="fc-bar">
        <button class="btn small" id="edit" title="Your own note for this kanji (E)">Edit</button>
        <div class="fc-mid"><div id="ans"><button class="btn main" id="flip">Show answer <kbd>Space</kbd></button></div>
          <div class="fc-counts small" aria-label="Cards left: new, learning, to review">${counts}</div></div>
        <div class="fc-more"><button class="btn small" id="more" aria-haspopup="true" aria-expanded="false">More ▾</button><div class="fc-menu" id="menu" hidden></div></div>
      </div>
      <div id="panel"></div><p class="msg" id="fcmsg" aria-live="polite"></p>
      ${!practice && S.undoLabel() ? `<p class="small"><button class="linkbtn" id="undo">↶ Undo ${esc(S.undoLabel().toLowerCase())} <kbd>Ctrl+Z</kbd></button></p>` : ''}
    </div>`;
    const $ = s => root.querySelector(s), panel = $('#panel');
    if (flash) S.tell($('#fcmsg'), flash, true);
    // Timer
    const tick = () => { const s = Math.min(+cfg.maxAnswerSecs || 60, Math.floor((Date.now() - started) / 1000)); $('#timer') && ($('#timer').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); };
    if (cfg.showTimer === 'on') timers.push(setInterval(tick, 1000));
    let flipped = false, answeredAt = 0;
    if (write) {
      const msg = $('#msg'), svg = D.makeBox('Drawing area');
      $('#box').append(svg);
      const wp = D.practice(svg, strokes[c], { guide: false, onMessage: (t, ok) => S.tell(msg, t, ok), onDone: () => flip() });
      $('#whint').onclick = () => wp.hint();
      $('#wagain').onclick = () => {
        if (!flipped) return wp.restart(true);
        // Recreate the interactive side without grading or advancing the queue.
        show(id);
        $('#box').scrollIntoView({ block: 'center' });
        $('#whint').focus({ preventScroll: true });
      };
    }
    // Typed answers: check, then (production) pick the spelling among look-alikes, then show the answer.
    const ti = $('#ti');
    if (ti) {
      S.kanaInput(ti); ti.placeholder = 'romaji or kana'; setTimeout(() => ti.focus(), 30);
      const want = cloze ? [cz.word, cz.reading] : [wd.w, wd.r];
      $('#tf').onsubmit = e => { e.preventDefault(); const v = ti.value.trim(); if (!v) return; typed = { given: v, ok: S.typedRight(v, ...want) }; afterTyping(); };
      $('#tskip').onclick = () => { typed = { given: '', ok: false }; afterTyping(); };
    }
    function afterTyping() {
      $('#tf')?.remove();
      const forms = prod && wd.k ? spellings(wd) : [];
      if (forms.length < 2) return flip();
      const box = $('#spell');
      box.innerHTML = `<p class="${typed.ok ? 'ok' : 'no'} msg">${typed.ok ? '✓ Right.' : `✗ It's <span lang="ja">${esc(wd.r)}</span>.`} Now, which is the right way to write it?</p>
        <div class="choices jp">${forms.map((f, n) => `<button class="btn" data-sp="${n}"><kbd class="key" aria-hidden="true">${n + 1}</kbd><span lang="ja">${esc(f)}</span></button>`).join('')}</div>`;
      const pick = n => { typed.spell = forms[n]; typed.spellOk = forms[n] === wd.w; flip(); };
      box.querySelectorAll('[data-sp]').forEach(b => b.onclick = () => pick(+b.dataset.sp));
      box.querySelector('[data-sp]').focus();
      spellKeys = n => n >= 0 && n < forms.length ? (pick(n), true) : false;
    }
    let spellKeys = null;
    const word = () => cloze && cz ? cz.before + cz.word + cz.after : audio ? sent : kind === 'word' ? wd.r : kind === 'kana' ? kn.c : kind === 'grammar' ? plain(gx[0]) : cue?.w || det[c]?.w?.[0]?.w || c;
    // After a menu action: the same card again (keeping the answer shown) or the next card.
    const after = (text, again) => show(again ? id : undefined, text, again && flipped);
    const grade = g => {
      if (!flipped) return;
      const ms = (answeredAt || Date.now()) - started; prevCard = id; done++;
      if (practice) { list.shift(); if (g === 1) list.push(id); S.record(c, write ? 'write' : 'flash', g > 1); }
      else S.review(id, g, ms, typed ? { given: typed.ok ? undefined : typed.given, want: cloze ? cz?.word : wd?.w, extra: { ok: typed.ok ? 1 : 0, ...(typed.spell != null ? { sp: typed.spellOk ? 1 : 0, spg: typed.spellOk ? undefined : typed.spell } : {}) } } : {});
      if (listen || audio) S.listeningTime(ms);
      onChange(); show();
    };
    function flip() {
      if (flipped) return;
      if ((cloze && cz) || prod) { if (!typed) typed = { given: '', ok: false }; $('#tf')?.remove(); $('#spell') && ($('#spell').innerHTML = ''); }
      flipped = true; answeredAt = Date.now();
      if (cfg.stopTimer === 'on') stop();
      const labels = practice ? null : S.previewLabels(id);
      const noteHtml = note ? `<div class="fc-note"><b>Your note</b><p>${esc(note).replace(/\n/g, '<br>')}</p></div>` : '';
      const result = typed ? `<p class="fc-result ${typed.ok ? 'ok' : 'no'}">${typed.ok ? '✓ Right' : typed.given ? `✗ You typed <span lang="ja">${esc(typed.given)}</span>` : '✗ Skipped'}${typed.spell != null ? (typed.spellOk ? ' · ✓ spelling' : ` · ✗ you picked <span lang="ja">${esc(typed.spell)}</span>`) : ''}</p>` : '';
      const lead = cloze && cz ? `<p class="fc-sent" lang="ja">${esc(cz.before)}<b>${esc(cz.word)}</b>${esc(cz.after)} ${say(cz.before + cz.word + cz.after)}</p>${cz.en ? `<p class="small muted">${esc(cz.en)}</p>` : ''}`
        : audio ? `<p class="fc-sent" lang="ja">${markWord(sent, wd.w)} ${say(sent)}</p>${!wd.s && wd.x?.[1] ? `<p class="small muted">${esc(wd.x[1])}</p>` : ''}` : '';
      $('#back').innerHTML = result + lead + (kind === 'word' ? `<p class="fc-word-ans" lang="ja">${ruby(wd.u)} ${say(wd.r)}</p>
        <p class="meanings">${esc(wd.g[0] || '')}</p>${wd.g[1] ? `<p class="muted small">Also: ${esc(wd.g[1])}</p>` : ''}
        <p class="small muted">${wd.a != null ? pitch(wd.r, wd.a) : `<span lang="ja">${esc(wd.r)}</span>`}${wd.p ? ` · ${esc(wd.p)}` : ''}${wd.l ? ` · JLPT ${wd.l}` : wd.n ? '' : ' · from your reading'}</p>
        ${lead ? '' : wd.s ? `<p class="fc-sent" lang="ja">${esc(wd.s).replace(esc(wd.f || wd.w), `<b>${esc(wd.f || wd.w)}</b>`)}</p>`
          : wd.x ? `<p class="fc-sent" lang="ja">${markWord(wd.x[0], wd.w)} ${say(wd.x[0])}</p><p class="small muted">${esc(wd.x[1])}</p>` : ''}
        ${wd.k ? `<p class="row" style="justify-content:center;gap:.3rem">${[...wd.k].map(x => `<a class="tile sm" lang="ja" href="${link(x)}" title="${esc(data.by.get(x)?.m[0] || '')}">${esc(x)}</a>`).join('')}</p>` : ''}${noteHtml}`
        : kind === 'grammar' ? `<p class="fc-gram" lang="ja">${marked(gx[0], esc)} ${say(plain(gx[0]))}</p>
          <p class="meanings"><span lang="ja">${esc(gr.t)}</span>: ${esc(gr.m)}</p><p class="small" style="text-align:left">${esc(gr.e)}</p>${noteHtml}
          <p class="small"><a href="#/grammar/${gr.id}">Lesson</a></p>`
        : kind === 'kana' ? `<p class="big en">${esc(kn.r)} ${say(kn.c)}</p><p class="muted small">${kn.script === 'hiragana' ? 'Hiragana' : 'Katakana'} · ${GROUP_NAMES[kn.group]}</p>${noteHtml}`
        : `<p class="meanings">${esc(k.m.join(', '))}</p>
        <div style="text-align:left">${readings(k)}${wordList(cue ? [cue, ...det[c].w.filter(w => w.w !== cue.w)].slice(0, 3) : det[c].w.slice(0, 3))}</div>
        ${noteHtml}
        <p class="small"><a href="${link(c)}">Full page</a></p>`);
      // On typed cards the button for what you typed is suggested: Space or Enter picks it.
      const sug = typed ? (typed.ok ? (typed.spellOk === false ? 2 : 3) : 1) : 3;
      $('#ans').innerHTML = `<div class="grades">${['Again', 'Hard', 'Good', 'Easy'].map((n, i) => `<button class="btn g${i + 1}${typed && sug === i + 1 ? ' suggest' : ''}" data-g="${i + 1}"><small>${labels ? labels[i + 1] : practice ? (i ? 'done' : 'again') : ''}</small>${n} <kbd>${i + 1}</kbd></button>`).join('')}</div>`;
      if (write) {
        const answer = D.makeBox('Stroke order for ' + c);
        answer.style.width = '11rem';
        $('#box').replaceChildren(answer);
        D.drawStatic(answer, strokes[c], true);
        $('#msg').hidden = true;
        $('#whint').hidden = true;
        $('#wagain').textContent = 'Draw again';
        $('#back').append($('#wtools'));
      }
      $('.grades').scrollIntoView({ block: 'nearest' });
      root.querySelectorAll('[data-g]').forEach(b => b.onclick = () => grade(+b.dataset.g));
      if (cfg.autoAudio === 'on') S.speak(word());
      if (auto && +cfg.autoA > 0) timers.push(setTimeout(() => {
        if (cfg.autoAAction === 'bury' && !practice) { S.buryCard(id); after('Buried until tomorrow (auto advance).'); } else grade({ again: 1, hard: 2, good: 3 }[cfg.autoAAction] || 3);
      }, +cfg.autoA * 1000));
    }
    if (auto && +cfg.autoQ > 0) timers.push(setTimeout(flip, +cfg.autoQ * 1000));
    if (listen) setTimeout(() => S.speak(wd.r), 250); // a listening card plays itself
    // Panels: edit note, card info, set due date, confirm
    const open = html => { panel.innerHTML = `<div class="fc-panel">${html}</div>`; return panel.firstChild; };
    const edit = () => { const p = open(`<label for="nt"><b>Your note</b> <span class="muted small">shown on the answer side and on the kanji's page</span></label><textarea id="nt" rows="3" maxlength="2000">${esc(S.noteOf(c))}</textarea>
      <p class="row"><button class="btn main small" id="nsave">Save</button><button class="btn small" id="ncancel">Cancel</button></p>`);
      const t = p.querySelector('textarea'); t.focus();
      p.querySelector('#nsave').onclick = () => { S.setNote(c, t.value); after('Note saved.', true); };
      p.querySelector('#ncancel').onclick = () => panel.innerHTML = '';
      t.onkeydown = e => { if (e.key === 'Escape') panel.innerHTML = ''; if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) p.querySelector('#nsave').click(); }; };
    const info = which => { if (!which) return S.tell($('#fcmsg'), 'No previous card in this session yet.', false);
      open(`<div class="row" style="justify-content:space-between"><b>${which === id ? 'Card info' : 'Previous card info'}</b><button class="btn small" id="iclose">Close</button></div>${cardInfo(which)}`).querySelector('#iclose').onclick = () => panel.innerHTML = ''; };
    const due = () => { const p = open(`<label for="dd"><b>Set due date</b></label><p class="small muted">0 = today, 1 = tomorrow, 3-7 = a random day 3 to 7 days away. Add ! to also set the interval (for example 30!).</p>
      <p class="row"><input id="dd" type="text" value="1" style="max-width:8rem" autocomplete="off"><button class="btn main small" id="dok">Set</button><button class="btn small" id="dcancel">Cancel</button></p><p class="msg" id="dmsg"></p>`);
      const i = p.querySelector('#dd'); i.select();
      const ok = () => { if (S.setDue(id, i.value)) after('Due date set.'); else S.tell(p.querySelector('#dmsg'), 'Type a number of days, like 0, 3, 3-7 or 30!', false); };
      p.querySelector('#dok').onclick = ok; p.querySelector('#dcancel').onclick = () => panel.innerHTML = '';
      i.onkeydown = e => { if (e.key === 'Enter') ok(); if (e.key === 'Escape') panel.innerHTML = ''; }; };
    const confirmIt = (text, yes) => { const p = open(`<p>${text}</p><p class="row"><button class="btn danger small" id="yes">Yes</button><button class="btn small" id="no">Cancel</button></p>`);
      p.querySelector('#yes').onclick = yes; p.querySelector('#no').onclick = () => panel.innerHTML = ''; p.querySelector('#yes').focus(); };
    // Own voice, like Anki's Record Own Voice
    const record = async () => {
      if (recorder) { recorder.stop(); return; }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), chunks = [];
        recorder = new MediaRecorder(stream); recorder.ondataavailable = e => chunks.push(e.data);
        recorder.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (voice) URL.revokeObjectURL(voice); voice = URL.createObjectURL(new Blob(chunks)); recorder = null; panel.innerHTML = ''; S.tell($('#fcmsg'), 'Recorded. Press V to hear it.', true); };
        recorder.start();
        open('<p><b>● Recording…</b> say the reading, then stop.</p><p class="row"><button class="btn main small" id="rstop">Stop <kbd>Shift+V</kbd></button></p>').querySelector('#rstop').onclick = () => recorder?.stop();
      } catch { S.tell($('#fcmsg'), 'The microphone could not be used. Check the browser\'s permission for it.', false); }
    };
    const replay = () => voice ? new Audio(voice).play() : S.tell($('#fcmsg'), 'Nothing recorded yet. Press Shift+V to record your voice.', false);
    const toggleAuto = () => { auto = !auto;
      if (auto && !(+cfg.autoQ > 0) && !(+cfg.autoA > 0)) { auto = false; return S.tell($('#fcmsg'), 'Set how many seconds to show the question and answer first (Options → Auto advance).', false); }
      after(auto ? 'Auto advance on.' : 'Auto advance off.', true); };
    const learned = () => confirmIt('Mark this kanji as learned? It won\'t come up in any exercise or review until you re-add it.', () => { S.learn(c); onChange(); after('Marked as learned.'); });
    // More menu (Anki's items, in the same order)
    const ITEMS = [
      ['flags'],
      ['Bury card', '-', () => { S.buryCard(id); after('Card buried until tomorrow.'); }],
      ['Bury note', '=', () => { S.buryNote(id); after(kind === 'kanji' ? 'Both cards of this kanji are buried until tomorrow.' : 'Buried until tomorrow.'); }],
      ['Reset card…', 'Ctrl+Alt+N', () => confirmIt('Reset this card to a new card? Its interval and ease are cleared (you can undo).', () => { S.resetCard(id); after('Card reset to new.'); })],
      ['Set due date…', 'Ctrl+Shift+D', due],
      [card?.susp ? 'Unsuspend card' : 'Suspend card', '@', () => { S.suspendCard(id); after(card?.susp ? 'Card unsuspended.' : 'Card suspended. It won\'t come up until you unsuspend it (from its kanji page).'); }],
      ['Options', 'O', () => { location.hash = '#/settings?s=cards'; }],
      ['Card info', 'I', () => info(id)],
      ['Previous card info', 'Ctrl+Alt+I', () => info(prevCard)],
      ['-'],
      [S.isMarked(c) ? 'Unmark note' : 'Mark note', '*', () => { S.toggleMark(id); after(S.isMarked(c) ? 'Marked.' : 'Unmarked.', true); }],
      ['Bury note', null],
      [card?.susp ? 'Unsuspend note' : 'Suspend note', '!', () => { S.suspendNote(id); after(card?.susp ? 'Both cards unsuspended.' : 'Both cards of this kanji are suspended.'); }],
      ['Mark as learned…', kind === 'kanji' ? 'Ctrl+Delete' : null, learned],
      ['-'],
      ['Replay audio', 'R', () => S.speak(word())],
      ['Record own voice', 'Shift+V', record],
      ['Replay own voice', 'V', replay],
      [auto ? 'Stop auto advance' : 'Auto advance', 'Shift+A', toggleAuto],
      ['-'],
      [S.undoLabel() && !practice ? `Undo ${S.undoLabel().toLowerCase()}` : 'Undo', 'Ctrl+Z', doUndo],
    ].filter(x => x[1] !== null);
    const menu = $('#menu'), moreBtn = $('#more');
    const closeMenu = () => { menu.hidden = true; moreBtn.setAttribute('aria-expanded', 'false'); };
    menu.innerHTML = ITEMS.map((x, i) => x[0] === 'flags'
      ? `<div class="fc-flags" role="group" aria-label="Flag card"><span class="small muted">Flag</span>${S.FLAGS.slice(1).map(([n, col], f) => `<button class="fc-flag ${card?.flag === f + 1 ? 'on' : ''}" data-flag="${f + 1}" style="--c:${col}" title="${n} (Ctrl+${f + 1})" aria-label="${n} flag"></button>`).join('')}</div>`
      : x[0] === '-' ? '<hr>' : `<button data-i="${i}" ${x[0].startsWith('Undo') && (practice || !S.undoLabel()) ? 'disabled' : ''}><span>${x[0]}</span><kbd>${x[1]}</kbd></button>`).join('');
    moreBtn.onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; moreBtn.setAttribute('aria-expanded', String(!menu.hidden)); if (!menu.hidden) menu.querySelector('button:not([disabled])')?.focus(); };
    menu.onclick = e => { const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); closeMenu();
      if (b.dataset.flag) { const f = +b.dataset.flag; S.flag(id, f); after(S.cardOf(id).flag ? `${S.FLAGS[f][0]} flag.` : 'Flag removed.', true); } else ITEMS[+b.dataset.i][2](); };
    menu.onkeydown = e => { if (e.key === 'Escape') { closeMenu(); moreBtn.focus(); } };
    root.onclick = e => { if (!e.target.closest('.fc-more')) closeMenu(); };
    $('#flip').onclick = flip; $('#edit').onclick = edit; $('#undo')?.addEventListener('click', doUndo);
    // Shortcuts, the same as Anki's
    ctx.keys = e => {
      // Enter and Space activate the focused writing control, never a grade.
      if ((e.key === 'Enter' || e.key === ' ') && e.target.closest?.('#wtools')) return false;
      // Shift+1, Shift+2 and Shift+8 are !, @ and * (some keyboards report the digit instead).
      const key = e.shiftKey && /^\d$/.test(e.key) && { Digit1: '!', Digit2: '@', Digit8: '*' }[e.code] || e.key, low = key.length === 1 ? key.toLowerCase() : key, ctrl = e.ctrlKey || e.metaKey, alt = e.altKey;
      if (ctrl && !alt && low === 'z') return doUndo(), true;
      if (ctrl && !alt && !e.shiftKey && /^[0-7]$/.test(key)) { const f = +key || card?.flag || 0; if (f) { S.flag(id, f); after(S.cardOf(id).flag ? `${S.FLAGS[f][0]} flag.` : 'Flag removed.', true); } return true; }
      if (ctrl && alt && low === 'n') return ITEMS.find(x => x[1] === 'Ctrl+Alt+N')[2](), true;
      if (ctrl && e.shiftKey && low === 'd') return due(), true;
      if (ctrl && alt && low === 'i') return info(prevCard), true;
      if (ctrl && key === 'Delete' && kind === 'kanji') return learned(), true;
      if (ctrl || alt) return false;
      if (spellKeys && !flipped && /^[1-4]$/.test(key)) return spellKeys(+key - 1);
      const byKey = { '-': 0, '=': 0, '@': 0, '!': 0, '*': 0 };
      if (key in byKey) { ITEMS.find(x => x[1] === key)[2](); return true; }
      if (e.shiftKey && low === 'v') return record(), true;
      if (e.shiftKey && low === 'a') return toggleAuto(), true;
      if (e.shiftKey) return false;
      // Your own keys (Settings → Advanced) come before the built-in letters.
      const ck = Pf.cardKeys(), g = ['again', 'hard', 'good', 'easy'].findIndex(k => ck[k] && ck[k] === low);
      if (!flipped && ck.flip && ck.flip === low) return flip(), true;
      if (flipped && g >= 0) return grade(g + 1), true;
      if (low === 'r') return S.speak(word()), true;
      if (low === 'v') return replay(), true;
      if (low === 'i') return info(id), true;
      if (low === 'o') return location.hash = '#/settings?s=cards', true;
      if (low === 'e') return edit(), true;
      if (key === 'Escape') { closeMenu(); panel.innerHTML = ''; return true; }
      if (!flipped) { if (key === ' ' || key === 'Enter') return flip(), true; return false; }
      if (/^[1-4]$/.test(key)) return grade(+key), true;
      if (key === ' ' || key === 'Enter') return grade(typed ? (typed.ok ? (typed.spellOk === false ? 2 : 3) : 1) : 3), true;
      return false;
    };
    ctx.keys.mods = true;
    if (reflip) flip();
  };
  function doUndo() {
    if (practice) return;
    const u = S.undo(); if (!u) return;
    if (u.what === 'Review') done = Math.max(0, done - 1);
    onChange(); show(u.id, `Undone: ${u.what.toLowerCase()}.`);
  }
  show();
}

/* ---------- Custom study (like Anki's) ---------- */
export function customStudy(root, onChange) {
  const left = S.unstarted().length, today = S.today();
  const OPTS = [['new', 'Increase today\'s new card limit'], ['rev', 'Increase today\'s review card limit'], ['forgotten', 'Review forgotten cards'], ['ahead', 'Review ahead'], ['preview', 'Preview new cards'], ['state', 'Study by card state or tag']];
  root.innerHTML = `<div class="stage card cs"><h2>Custom study</h2>
    <div class="cs-opts" role="radiogroup">${OPTS.map(([v, t], i) => `<label><input type="radio" name="cs" value="${v}" ${i ? '' : 'checked'}> ${t}</label>`).join('')}</div>
    <div class="cs-box" id="csbox"></div>
    <p class="small muted" id="csnote"></p>
    <p class="row" style="justify-content:center"><button class="btn main" id="csok">OK</button><button class="btn" id="cscancel">Cancel</button></p><p class="msg" id="csmsg" aria-live="polite"></p></div>`;
  const $ = s => root.querySelector(s), FL = S.FLAGS.slice(1).map(([n], i) => [String(i + 1), `${n} flag`]);
  const STATES = [['any', 'Flagged cards (any flag)'], ...FL, ['marked', 'Marked notes'], ['leech', 'Leeches'], ['suspended', 'Suspended cards'], ['learning', 'Cards in learning'], ['review', 'Review cards, random order'], ['all', 'All started cards, random order']];
  const paint = () => {
    const v = root.querySelector('[name=cs]:checked').value, num = (label, val, unit) => `<label>${label} <input type="number" id="csn" min="1" max="9999" value="${val}" inputmode="numeric" style="width:6rem"> ${unit}</label>`;
    $('#csbox').innerHTML = {
      new: `<p class="small muted">Not started in your study list: ${left}. Added today: ${today.xn || 0}.</p>${num('Increase today\'s new card limit by', 10, 'cards')}`,
      rev: `<p class="small muted">Added today: ${today.xr || 0}.</p>${num('Increase today\'s review limit by', 50, 'cards')}`,
      forgotten: num('Review cards forgotten in the last', 1, 'days'),
      ahead: num('Review ahead by', 1, 'days'),
      preview: num('Preview', 10, 'new cards'),
      state: `${num('Select', 100, 'cards')}<label>from <select id="css">${STATES.map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select></label>`,
    }[v];
    $('#csnote').textContent = v === 'new' || v === 'rev' ? 'The extra cards are added to today\'s normal flashcards.' : 'This is practice: your answers don\'t change when cards are due.';
  };
  root.querySelectorAll('[name=cs]').forEach(r => r.onchange = paint); paint();
  $('#cscancel').onclick = () => study(root, onChange);
  $('#csok').onclick = () => {
    const v = root.querySelector('[name=cs]:checked').value, n = Math.max(1, Math.min(9999, Math.round(+$('#csn').value) || 1));
    if (v === 'new' || v === 'rev') { S.extendLimit(v === 'new' ? 'new' : 'rev', n); onChange(); return study(root, onChange); }
    const kind = v === 'state' ? (/^\d$|^any$/.test($('#css').value) ? 'flag' : $('#css').value) : v, ids = S.customCards(kind, n, $('#css')?.value);
    if (!ids.length) return S.tell($('#csmsg'), 'No cards match that.', false);
    const label = { forgotten: 'Forgotten cards', ahead: 'Review ahead', preview: 'Preview new' }[v] || STATES.find(x => x[0] === $('#css').value)[1];
    study(root, onChange, { ids, label });
  };
}


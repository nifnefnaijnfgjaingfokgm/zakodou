// Moved from app.js. Study sets.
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
import { progress } from './progress.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261210080226';
/* ---------- Study sets: a wheel of every level, each ring cut into small sets ---------- */
export function sets(arg) {
  const levels = S.setLevels(), mine = S.studySets(), has = set => mine.includes(set);
  let view = S.getSet(arg) || mine[0];
  const R0 = 13, R1 = 98, ringW = (R1 - R0) / levels.length, GAP = 1.4;
  const pt = (r, a) => `${(r * Math.cos(a)).toFixed(2)},${(r * Math.sin(a)).toFixed(2)}`;
  const sector = (r0, r1, a0, a1) => `M${pt(r1, a0)}A${r1},${r1} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${pt(r1, a1)}L${pt(r0, a1)}A${r0},${r0} 0 ${a1 - a0 > Math.PI ? 1 : 0} 0 ${pt(r0, a0)}Z`;
  // Learned kanji count as known on the wheel.
  const share = set => { const p = S.progressOf(set.kanji); return (p.known + p.learning * 0.4) / p.total; };
  // Alternate shades so neighboring sets stay distinct before any progress shows.
  const fill = set => has(set) ? 'var(--shu)' : `color-mix(in srgb, var(--ok) ${Math.round(10 + (set.n % 2) * 9 + share(set) * 76)}%, var(--ok-soft))`;
  const paths = levels.map((lv, ring) => {
    const list = data.sets.filter(x => x.lv === lv), r0 = R0 + ring * ringW + GAP / 2, r1 = r0 + ringW - GAP, step = 2 * Math.PI / list.length;
    return list.map((set, i) => {
      const a0 = -Math.PI / 2 + i * step, a1 = a0 + step, p = S.progressOf(set.kanji);
      const label = `${S.setLabel(set)}, ${set.kanji.length} kanji, ${p.known} known, ${p.learning} learning${has(set) ? ', in your study sets' : ''}`;
      return `<path class="sec" d="${sector(r0, r1, a0, a1)}" data-id="${set.id}" style="fill:${fill(set)}" tabindex="0" role="button" aria-label="${esc(label)}"><title>${esc(label)}</title></path>`;
    }).join('');
  }).join('');
  const total = S.progressOf(data.kanji);
  app.innerHTML = `<h1>Study sets</h1>
    <p class="muted">Every JLPT kanji is on this wheel: N5 in the middle, N1 on the outside. Each ring is cut into sets of ${Math.min(...data.sets.map(x => x.kanji.length))} to ${Math.max(...data.sets.map(x => x.kanji.length))} kanji,
      most common first. You can study one set or several; new flashcards come from them (and from single kanji you add).
      <b class="small">Click a sector to add it to your study sets; click it again to take it out.</b></p>
    <div class="wheelwrap">
      <div class="wheelcol"><svg class="wheel" viewBox="-100 -100 200 200" role="group" aria-label="Study set wheel">${paths}
        <circle r="${R0 - 2}" class="hub"/><text class="hubtext" y="1.5">漢</text>
        <path class="outline" id="viewline"/><path class="outline kbdline" id="focusline"/></svg>
        <div class="legend small"><span><i style="background:color-mix(in srgb, var(--ok) 12%, var(--ok-soft))"></i>Not started</span><span><i style="background:color-mix(in srgb, var(--ok) 50%, var(--ok-soft))"></i>Partly learned</span>
          <span><i style="background:var(--ok)"></i>Known</span><span><i style="background:var(--shu)"></i>Your study sets</span></div>
        <p class="small muted" style="margin:.2rem 0">Add or remove a whole level:</p>
        <div class="row ringpick">${levels.map(lv => { const l = data.sets.filter(x => x.lv === lv), all = l.every(has);
          return `<button class="btn" data-lv="${lv}" aria-pressed="${all}" title="${all ? 'Remove' : 'Add'} all ${l.length} ${lv} sets">${all ? '✓ ' : ''}${lv}</button>`; }).join('')}</div><p class="msg small" id="ringmsg" aria-live="polite"></p>
        <p class="small muted">Overall: ${total.known} known · ${total.learning} learning · ${total.fresh} not started, of ${total.total} kanji.</p></div>
      <div class="setcol"><div class="card curset"><div class="row" style="justify-content:space-between;width:100%"><span class="muted small">Your study sets · ${S.studyKanji().length} kanji</span>
          ${mine.length > 1 ? `<button class="btn linkish" id="only1">Keep only ${esc(S.setLabel(mine[0]))}</button>` : ''}</div>
        <div class="chips setchips">${mine.map(x => `<span class="setchip"><button class="go" data-view="${x.id}">${esc(S.setLabel(x))}</button>${mine.length > 1 ? `<button class="x" data-drop="${x.id}" aria-label="Remove ${esc(S.setLabel(x))}">×</button>` : ''}</span>`).join('')}</div></div>
        <div class="card" id="detail" aria-live="polite"></div>
        <div class="card" id="mylist">${myListCard()}</div></div></div>`;
  const svg = app.querySelector('.wheel'), detail = app.querySelector('#detail');
  const show = set => {
    view = set;
    // The outline is its own shape drawn last, so neighboring sectors can't cover parts of it.
    svg.querySelector('#viewline').setAttribute('d', svg.querySelector(`.sec[data-id="${set.id}"]`).getAttribute('d'));
    const lvSets = data.sets.filter(x => x.lv === set.lv), lvCount = lvSets.reduce((a, x) => a + x.kanji.length, 0), p = S.progressOf(set.kanji);
    const i = data.sets.indexOf(set), prev = data.sets[i - 1], next = data.sets[i + 1];
    const toLearn = set.kanji.find(k => S.status(k.c) !== 'known') || set.kanji[0];
    detail.innerHTML = `<p class="muted small" style="margin:0">${esc(set.lv)} · ${esc(S.LEVEL_NAMES[set.lv] || '')}</p>
      <p class="small">${esc(set.lv)} has ${lvCount} kanji in ${lvSets.length} sets.</p>
      <h2>Set ${set.n} <span class="muted small">· ${set.kanji.length} kanji</span></h2>
      <div class="row" style="justify-content:space-between"><span class="small muted">${pickMode ? 'Click a kanji to add it to your study list or take it out. Learned kanji are put back.' : ''}</span>
        <button class="btn small" id="pick" aria-pressed="${pickMode}">${pickMode ? 'Done picking' : 'Pick single kanji'}</button></div>
      <div class="tiles setkanji">${set.kanji.map(k => { const tip = esc(k.m.slice(0, 2).join(', ')), learned = S.isLearned(k.c), inn = S.inStudy(k.c);
        return pickMode
          ? `<button class="tile sm pick ${learned ? 'learned' : inn ? 'in' : ''}" lang="ja" data-k="${esc(k.c)}" aria-pressed="${inn}" title="${tip}${learned ? ' (learned)' : inn ? ' (in your study list)' : ''}">${esc(k.c)}</button>`
          : `<a class="tile sm ${S.status(k.c) === 'new' ? '' : S.status(k.c)} ${learned ? 'learned' : has(set) && !inn ? 'out' : ''}" lang="ja" href="${link(k.c)}" title="${tip}${learned ? ' (learned)' : has(set) && !inn ? ' (taken out of your study list)' : ''}">${esc(k.c)}</a>`; }).join('')}</div>
      <div class="bar" role="img" aria-label="${p.known} known, ${p.learning} learning, of ${p.total}"><i class="a" style="width:${p.known / p.total * 100}%"></i><i class="b" style="width:${p.learning / p.total * 100}%"></i></div>
      <p class="small muted">${p.known} known · ${p.learning} learning · ${p.fresh} not started · ${Math.round((p.known + p.learning) / p.total * 100)}% started${(n => n ? ` · ${n} marked as learned` : '')(set.kanji.filter(k => S.isLearned(k.c)).length)}</p>
      <p class="row">${has(set)
        ? `<span class="inset">✓ In your study sets</span><button class="btn" id="flip">Remove</button>${mine.length > 1 ? '<button class="btn" id="only">Study only this set</button>' : ''}`
        : '<span class="muted">Not in your study sets</span><button class="btn main" id="flip">Add to my study sets</button><button class="btn" id="only">Study only this set</button>'}</p>
      <div class="row setlearn">${(() => { const n = set.kanji.filter(k => S.isLearned(k.c)).length, all = n === set.kanji.length;
        return all ? `<span class="inset">✓ Set marked as learned</span><button class="btn" id="unlearnset">Unmark set</button>`
          : `<button class="btn" id="learnset">Mark set as learned</button>${n ? `<span class="small muted">${n} of ${set.kanji.length} already learned</span><button class="btn small" id="unlearnset">Unmark those</button>` : ''}`; })()}</div>
      <p class="msg small" id="setmsg" aria-live="polite"></p>
      <div class="row setacts"><a class="btn" href="#/quiz?set=${set.id}">Quiz</a><a class="btn" href="#/match?set=${set.id}">Match</a><a class="btn" href="#/memory?set=${set.id}">Memory</a>
        <a class="btn" href="#/wordsearch?set=${set.id}">Word search</a><a class="btn" href="#/draw/${encodeURIComponent(toLearn.c)}">Draw</a></div>
      <div class="row setnav">${prev ? `<button class="btn" data-go="${prev.id}">‹ ${esc(S.setLabel(prev))}</button>` : ''}<span style="flex:1"></span>${next ? `<button class="btn" data-go="${next.id}">${esc(S.setLabel(next))} ›</button>` : ''}</div>`;
    const ids = mine.map(x => x.id);
    detail.querySelector('#flip')?.addEventListener('click', () => toggle(set));
    detail.querySelector('#pick').onclick = () => { pickMode = !pickMode; show(set); };
    // Mark a whole set as learned (asks once first), or put it back.
    const ks = set.kanji.map(k => k.c), lb = detail.querySelector('#learnset');
    lb?.addEventListener('click', () => {
      if (!lb.dataset.sure) { lb.dataset.sure = 1; lb.textContent = `Yes, mark all ${ks.length} as learned`; lb.classList.add('main');
        return S.tell(detail.querySelector('#setmsg'), `Learned kanji are left out of flashcards, quizzes and games until you put them back. Press again to confirm.`); }
      S.learnMany(ks); redraw(set); S.tell(app.querySelector('#setmsg'), `${S.setLabel(set)} marked as learned.`, true);
    });
    detail.querySelector('#unlearnset')?.addEventListener('click', () => { S.unlearnMany(ks); redraw(set); S.tell(app.querySelector('#setmsg'), `${S.setLabel(set)}'s kanji are back in play.`, true); });
    detail.querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const c = b.dataset.k; S.inStudy(c) ? S.removeKanji(c) : S.addKanji(c); redraw(set); });
    detail.querySelector('#only')?.addEventListener('click', () => change([set.id], set));
    detail.querySelectorAll('[data-go]').forEach(b => b.onclick = () => show(S.getSet(b.dataset.go)));
  };
  // Redraw the page (wheel counts, your list), keeping the same set in view.
  const redraw = keep => { sets(keep.id); history.replaceState(null, '', `#/sets/${keep.id}`); };
  app.querySelector('#mylist').addEventListener('click', e => {
    const out = e.target.closest('[data-unadd]'), back = e.target.closest('[data-readd]');
    if (out) S.removeKanji(out.dataset.unadd); else if (back) S.addKanji(back.dataset.readd); else return;
    redraw(view);
  });
  // Save the new list and redraw the page, keeping the same set in view.
  const change = (ids, keep) => { if (!ids.length) return; S.setStudySets(ids); sets(keep.id); history.replaceState(null, '', `#/sets/${keep.id}`); };
  // One click adds a set or takes it out again, the same as the level buttons.
  const toggle = set => {
    const ids = mine.map(x => x.id), next = has(set) ? ids.filter(id => id !== set.id) : [...ids, set.id];
    if (!next.length) { show(set); return S.tell(app.querySelector('#ringmsg'), 'You need at least one study set. Add another set first.', false); }
    change(next, set);
  };
  svg.addEventListener('pointerdown', () => svg.classList.remove('kbd'));
  svg.addEventListener('click', e => { const p = e.target.closest('.sec'); if (!p) return; toggle(S.getSet(p.dataset.id)); });
  app.querySelector('.setchips').addEventListener('click', e => {
    const v = e.target.closest('[data-view]'), d = e.target.closest('[data-drop]');
    if (v) show(S.getSet(v.dataset.view)); else if (d) change(mine.map(x => x.id).filter(id => id !== d.dataset.drop), view);
  });
  app.querySelector('#only1')?.addEventListener('click', () => change([mine[0].id], view));
  svg.addEventListener('keydown', e => { svg.classList.add('kbd'); const p = e.target.closest('.sec'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); toggle(S.getSet(p.dataset.id)); } });
  // A level button adds that whole ring to your study sets, or takes it out again.
  app.querySelectorAll('[data-lv]').forEach(b => b.onclick = () => {
    const ring = data.sets.filter(x => x.lv === b.dataset.lv), ids = mine.map(x => x.id), all = ring.every(has);
    const next = all ? ids.filter(id => !ring.some(x => x.id === id)) : [...ids, ...ring.map(x => x.id)];
    if (!next.length) return S.tell(app.querySelector('#ringmsg'), 'You need at least one study set. Add another set first.', false);
    change(next, all ? (S.getSet(next[0])) : (ring.find(x => S.progressOf(x.kanji).known < x.kanji.length) || ring[0]));
  });
  svg.addEventListener('focusin', e => { const p = e.target.closest('.sec'); if (p) svg.querySelector('#focusline').setAttribute('d', p.getAttribute('d')); });
  show(view);
}

export let pickMode = false;
/** Single kanji you added or took out, and kanji you marked as learned. */
export function myListCard() {
  const added = S.addedKanji(), removed = S.removedKanji(), learned = S.learnedKanji();
  const chips = (list, attr, sym, label) => `<div class="chips setchips">${list.map(k => `<span class="setchip"><a class="go" lang="ja" href="${link(k.c)}" title="${esc(k.m.slice(0, 2).join(', '))}">${esc(k.c)}</a><button class="x" ${attr}="${esc(k.c)}" aria-label="${label} ${esc(k.c)}" title="${label}">${sym}</button></span>`).join('')}</div>`;
  return `<h2>My study list</h2>
    <p class="small muted">${S.studyKanji().length} kanji: your study sets${added.length ? `, plus ${added.length} added` : ''}${removed.length ? `, minus ${removed.length} taken out` : ''}${learned.length ? `, minus ${learned.length} learned` : ''}.
      Use <b>Pick single kanji</b> above, or the buttons on a kanji's page.</p>
    ${added.length ? `<h3 class="small">Added one by one (${added.length})</h3>${chips(added, 'data-unadd', '×', 'Take out')}` : ''}
    ${removed.length ? `<h3 class="small">Taken out (${removed.length})</h3>${chips(removed, 'data-readd', '↺', 'Put back')}` : ''}
    <h3 class="small">Learned (${learned.length})</h3>
    ${learned.length ? `<p class="small muted">These don't come up in any exercise or review. ↺ puts one back in your study list.</p>${chips(learned, 'data-readd', '↺', 'Re-add')}`
      : '<p class="small muted">None yet. Use "Mark as learned" on a kanji\'s page or on a flashcard to hide a kanji you already know.</p>'}`;
}


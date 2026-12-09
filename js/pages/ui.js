// Shared page helpers and the state pages share (moved from app.js).
import * as S from '../store.js?v=20261209153212';
import * as D from '../draw.js?v=20261209153212';
import * as G from '../games.js?v=20261209153212';
import * as M from '../match.js?v=20261209153212';
import * as P from '../puzzles.js?v=20261209153212';
import * as H from '../handwrite.js?v=20261209153212';
import * as C from '../challenge.js?v=20261209153212';
import * as R from '../srs.js?v=20261209153212';
import * as Acc from '../account.js?v=20261209153212';
import * as F from '../fish.js?v=20261209153212';
import * as FG from '../fishgames.js?v=20261209153212';
import * as Sim from '../similar.js?v=20261209153212';
import * as Pf from '../prefs.js?v=20261209153212';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261209153212';
import { historyCard, kanjiPage } from './kanji.js?v=20261209153212';
import { browse, searchPage, search } from './browse.js?v=20261209153212';
import { drawPage } from './writing.js?v=20261209153212';
import { quiz, makeQuestion } from './quiz.js?v=20261209153212';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261209153212';
import { sets, pickMode, myListCard } from './sets.js?v=20261209153212';
import { progress } from './progress.js?v=20261209153212';
import { GAMES, gamesHub } from './hub.js?v=20261209153212';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261209153212';
export const { data, esc } = S;
export const app = document.getElementById('app'), qInput = document.getElementById('q');
// keys: the current page's keyboard handler. token: bumped on every page change, so slow loads for an old page stop.
// lastPage: where Feedback was opened from.
export const ctx = { keys: null, token: 0, lastPage: '#/' };

export const num = n => Number(n).toLocaleString('en');
export const dateText = t => new Date(t).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
/** Ask once, inside the page: the first press turns the button into "yes", the second does it (or it resets after 6 s). */
export function confirmTwice(btn, yesText, say, warning, action) {
  const label = btn.innerHTML;
  btn.onclick = e => {
    e?.preventDefault?.();
    if (btn.dataset.sure) { delete btn.dataset.sure; btn.innerHTML = label; btn.classList.remove('danger'); clearTimeout(btn._t); return action(); }
    btn.dataset.sure = '1'; btn.textContent = yesText; btn.classList.add('danger'); say(warning);
    clearTimeout(btn._t); btn._t = setTimeout(() => { delete btn.dataset.sure; btn.innerHTML = label; btn.classList.remove('danger'); }, 6000);
  };
}
export const KANJI_RE = /[\u3400-\u9fff\uf900-\ufaff\u{20000}-\u{2ffff}々]/u;
export const knownText = t => [...t].every(ch => !KANJI_RE.test(ch) || ch === '々' || S.status(ch) === 'known');
export const ruby = parts => parts.map(([t, r]) => r ? `<ruby${knownText(t) ? ' class="kf"' : ''}>${esc(t)}<rt>${esc(r)}</rt></ruby>` : esc(t)).join('');
/** Furigana setting: 'auto' (only over kanji you don't know yet), true (all), false (none). */
export const furiMode = () => S.state.settings.furigana === 'auto' ? 'auto' : S.state.settings.furigana ? 'all' : 'none';
export const FURI = [['auto', 'Only over kanji I don\'t know yet'], ['all', 'Over every kanji'], ['none', 'Hidden']];
export const setFuri = v => { S.state.settings.furigana = v === 'auto' ? 'auto' : v === 'all'; S.save(); };
export const link = c => `#/k/${encodeURIComponent(c)}`;
export const tile = (c, cls = '') => { const st = S.status(c), word = st === 'learning' || st === 'known' ? st : '';
  return `<a class="tile ${st} ${cls}" lang="ja" href="${link(c)}" title="${esc(data.by.get(c)?.m[0] || '')}${word ? ' · ' + word : ''}">${esc(c)}${word ? `<span class="vh" lang="en"> (${word})</span>` : ''}</a>`; };
/** A sentence with its word in bold (a verb or adjective may be bent, so its stem is enough: 書いた has 書). */
export function markWord(sent, w) {
  const at = [w, w.slice(0, -1)].filter(Boolean).map(x => [x, sent.indexOf(x)]).find(([, i]) => i >= 0);
  if (!at) return esc(sent);
  const [x, i] = at;
  return esc(sent.slice(0, i)) + `<b>${esc(x)}</b>` + esc(sent.slice(i + x.length));
}
/**
 * A reading with its pitch drawn over it (Tokyo pitch accent): a line over the high morae and a drop after the
 * accented one. a = 0: low then high, with no drop (heiban); 1: high then low; n: low, high up to mora n, then low.
 */
export function pitch(reading, a) {
  const m = reading.match(/.[ゃゅょぁぃぅぇぉャュョァィゥェォヮゎ]?/g) || [];
  const high = i => a === 0 ? i > 0 : a === 1 ? i === 0 : i > 0 && i < a;
  const parts = m.map((x, i) => `<span class="${high(i) ? 'h' : 'l'}${high(i) && !high(i - 1) && i ? ' up' : ''}${a && i === a - 1 ? ' dn' : ''}">${esc(x)}</span>`);
  const name = a === 0 ? 'flat (heiban)' : a === 1 ? 'high first, then falls (atamadaka)' : a >= m.length ? 'falls after the word (odaka)' : `falls after mora ${a} (nakadaka)`;
  return `<span class="pitch" lang="ja" title="Pitch: ${name}" aria-label="${esc(reading)}, pitch ${name}">${parts.join('')}</span>`;
}
export const say = t => `<button class="icon" data-say="${esc(t)}" aria-label="Listen to ${esc(t)}">🔊</button>`;
export const readings = k => `<dl class="read"><dt>On</dt><dd lang="ja">${k.on.map(r => `<span>${esc(S.kana(r))}</span>`).join('') || '—'}</dd>
  <dt>Kun</dt><dd lang="ja">${k.kun.map(r => `<span>${esc(S.kunText(r))}</span>`).join('') || '—'}</dd></dl>`;
// Pitch for words in lists: the word's own, or the same word in the JLPT word lists loaded so far.
let accIdx = null, accN = -1;
export function accentOf(w) {
  if (w.a != null) return w.a;
  if (accN !== S.data.word.size) { accIdx = new Map([...S.data.word.values()].filter(x => x.a != null).map(x => [x.w + '|' + x.r, x.a])); accN = S.data.word.size; }
  return accIdx.get(w.w + '|' + w.r);
}
export const wordList = ws => `<ul class="words">${ws.map(w => { const a = accentOf(w); return `<li><span class="w" lang="ja">${a != null ? `${esc(w.w)}<span class="wpitch muted">${pitch(w.r, a)}</span>` : ruby(w.u)}</span>
  <span>${esc(w.g.join(' / '))} <span class="muted small">${esc(w.p)}</span></span>${say(w.r)}</li>`; }).join('')}</ul>`;
export const chip = c => {
  const inLevel = data.by.has(c), [m, lv] = data.aux[c] || [data.by.get(c)?.m[0] || '', ''];
  const body = `<b lang="ja">${esc(c)}</b><small>${esc(m)}${lv && !inLevel ? ` · ${lv}` : ''}</small>`;
  return inLevel ? `<a class="chip" href="${link(c)}">${body}</a>` : `<span class="chip">${body}</span>`;
};

/* ---------- Your fish: level, rank and the mascot ---------- */
// Whether the list of every fish is open on the Study page (Progress always opens it).
let ranksOpen = false;
export function fishCard(open = ranksOpen) {
  const L = F.levelInfo(), shown = open;
  return `<div class="mascot">${F.fishSVG(L.rank, { label: `Your fish: ${L.fish.name}, level ${L.level}` })}</div>
    <div class="fishinfo"><p class="muted small" style="margin:0">Your fish</p>
      <h2>Lv ${L.level} · <span lang="ja">${L.fish.jp}</span> ${L.fish.name} <span class="muted small">(${L.fish.en})</span></h2>
      <div class="xpbar" role="img" aria-label="${L.next ? `${L.xp - L.from} of ${L.next - L.from} XP to level ${L.level + 1}` : 'Top level'}"><i style="width:${Math.round(L.pct * 100)}%"></i></div>
      <p class="small muted">${L.xp} XP${L.next ? ` · ${L.next - L.xp} XP to Lv ${L.level + 1}` : ''} · ${L.nextFish ? `grow into a <b>${L.nextFish.name}</b> (<span lang="ja">${L.nextFish.jp}</span>) at Lv ${L.nextRankLevel}` : 'you\'re the biggest fish in the sea!'}</p>
      <p class="small muted">Learning a kanji grows your fish: +1 XP when you start it, +3 once it's known or marked as learned. <button class="linkbtn" id="ranksbtn" aria-expanded="${shown}">${shown ? 'Hide' : 'See'} all fish</button></p></div>
    <div class="fishranks" id="fishranks" ${shown ? '' : 'hidden'}>${F.RANKS.map((r, i) => { const from = i === F.RANKS.length - 1 ? F.MAX_LEVEL : i * 10 + 1, to = i === F.RANKS.length - 1 ? '' : `–${i === F.RANKS.length - 2 ? 99 : i * 10 + 10}`;
      return `<div class="${i > L.rank ? 'locked' : i === L.rank ? 'now' : ''}">${F.fishSVG(i, { label: r.name })}<b lang="ja">${r.jp}</b><span class="small">${r.name}</span><span class="small muted">Lv ${from}${to}</span></div>`; }).join('')}</div>`;
}
export function wireFishCard(el) {
  el?.querySelector('#ranksbtn')?.addEventListener('click', () => { const r = el.querySelector('#fishranks'); r.hidden = !r.hidden; if (document.querySelector('#app .home-stats')) ranksOpen = !r.hidden; el.querySelector('#ranksbtn').textContent = r.hidden ? 'See all fish' : 'Hide all fish'; el.querySelector('#ranksbtn').setAttribute('aria-expanded', !r.hidden); });
}
/** The header shows your current fish. */
export function paintSeal() { const el = document.getElementById('seal'); if (el && S.data.kanji.length) el.innerHTML = F.fishSVG(F.levelInfo().rank, { label: '' }); }
/** Celebrate a new level (and a new fish every 10 levels). The level reached is remembered, so it only shows once. */
export function checkLevel() {
  if (!S.data.kanji.length) return;
  const L = F.levelInfo(), g = S.state.games, was = +g.fishLevel || 0;
  if (!was) { g.fishLevel = L.level; S.save(); return paintSeal(); }
  if (L.level <= was) return;
  const grew = F.rankOf(L.level) > F.rankOf(was);
  g.fishLevel = L.level; S.save(); paintSeal();
  if (Pf.general().hide.includes('fish')) return;
  document.querySelector('.lvtoast')?.remove();
  const t = document.createElement('div'); t.className = 'lvtoast' + (grew ? ' grew' : ''); t.setAttribute('role', 'status');
  t.innerHTML = `${F.fishSVG(L.rank, { label: L.fish.name })}<div><b>Level up! Lv ${L.level}</b><span>${grew ? `You grew into a ${L.fish.name} (<span lang="ja">${L.fish.jp}</span>, ${L.fish.en})!` : `Keep going: ${L.nextFish ? `a ${L.nextFish.name} at Lv ${L.nextRankLevel}` : 'top of the sea'}.`}</span></div><button class="x" aria-label="Close">×</button>`;
  document.body.append(t); t.querySelector('.x').onclick = () => t.remove(); setTimeout(() => t.isConnected && t.classList.add('out'), grew ? 6000 : 3500); setTimeout(() => t.remove(), grew ? 6600 : 4100);
}

/* ---------- Kanji page ---------- */
/* ---------- Kanji history ---------- */
export const ago = ts => {
  const h = (Date.now() - ts) / 36e5;
  return h < 1 ? 'just now' : h < 24 ? `${Math.round(h)} h ago` : h < 48 ? 'yesterday' : h < 24 * 60 ? `${Math.round(h / 24)} days ago` : dateText(ts);
};
export const pct = (r, n) => n ? `${Math.round(r / n * 100)}%` : '—';
export const rateBar = (r, n) => `<span class="rate" role="img" aria-label="${pct(r, n)} correct"><i style="width:${n ? r / n * 100 : 0}%"></i></span>`;
/** How much everyday text your kanji cover: the honest measure of progress. */
export function coverageText() {
  const known = S.coverage(k => S.status(k.c) === 'known'), started = S.coverage(k => S.status(k.c) !== 'new'), p = x => Math.round(x * 100) + '%';
  return `The kanji you know cover <b>about ${p(known)}</b> of the kanji in everyday newspaper text${started > known + 0.005 ? ` (${p(started)} with the ones you're learning)` : ''}.
    <span class="small muted">An estimate from how often each kanji appears in newspapers.</span>`;
}
/** Shown when new cards are slowed down because reviews are piling up. */
export function slowNote() {
  const s = S.queue().slowed;
  return s ? `<p class="card small" id="slow">Fewer new kanji today: <b>${s.to}</b> instead of ${s.from}, because about ${s.load} reviews a day are due. Clearing reviews brings new kanji back. <a href="#/settings?s=cards">Change this</a></p>` : '';
}


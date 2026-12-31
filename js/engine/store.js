// Data loading, saved progress (see storage.js and items.js) and flashcard scheduling (see srs.js).
import * as R from './srs.js?v=20261231132801';
import * as Disk from './storage.js?v=20261231132801';
import * as Log from './log.js?v=20261231132801';
import * as I from './items.js?v=20261231132801';
import { C, manifest } from './course.js?v=20261231132801';
const { grammarBy, loadGrammar, KANA, kanaBy } = C;
const DEFAULTS = { newPerDay: 20, retention: 0.9, writing: true, level: manifest.levels[0], set: null, studySet: null, studySets: null, furigana: 'auto', v: 2 };
/** The course's levels, easiest first (course.json). */
export const ORDER = manifest.levels;
/** The format of saved progress. Bump it, and add a step to MIGRATIONS, whenever the format changes. */
export const SCHEMA = 3;
const fresh = () => ({ v: SCHEMA, cards: {}, days: {}, quiz: { right: 0, total: 0 }, games: {}, hist: {}, challenge: { cur: null, log: [] }, learned: {}, notes: {}, marks: {}, saved: {}, read: {}, bench: {}, settings: { ...DEFAULTS } });

export let state = fresh();
export const data = { levels: [], kanji: [], by: new Map(), aux: {}, sets: [], setOf: new Map(), words: [], word: new Map() };
const cache = {};

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// Today's key starts at the rollover hour (4 am by default, like Anki); explicit dates use the calendar day.
export const dayKey = (d = new Date(Date.now() - (+state?.settings?.srs?.rollover >= 0 ? +state.settings.srs.rollover : 4) * 3600e3)) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ---------- Upgrading saved progress ----------
   Each step takes saved progress from the version before it to its own version. Steps only add or convert:
   they never drop anything. The copy from before an upgrade is kept for 30 days (see storage.js). */
/** The format version of saved progress (1 = the first; saves before version 3 kept it in settings.v). */
export const versionOf = raw => !raw || typeof raw !== 'object' ? SCHEMA : +raw.v >= 3 ? +raw.v : raw.settings?.v >= 2 ? 2 : 1;
const MIGRATIONS = {
  // Version 2: furigana that was on now hides over kanji you know, and anyone who already has reviews keeps
  // the scheduler they were using (FSRS is the default only for new learners).
  2: raw => {
    const st = raw.settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    if (st.furigana === true) st.furigana = 'auto';
    const reviewed = Object.values(raw.cards || {}).some(c => c && (c.type || c.reps));
    if (reviewed && !st.srs?.algo) st.srs = { ...st.srs, algo: 'sm2' };
    st.v = 2;
  },
  // Version 3: the item model (items.js). Kanji cards keep their ids ("r:日", "w:日"), which are already
  // "skill:item" ids, so nothing is renamed; the version moves to the top level, next to the cards.
  3: raw => { raw.v = 3; },
};
/** Bring saved progress up to the current format (changes raw). */
export function upgrade(raw) {
  if (!raw || typeof raw !== 'object') return raw;
  for (let v = versionOf(raw); v < SCHEMA; v++) MIGRATIONS[v + 1](raw);
  return raw;
}
function merge(raw) {
  const s = fresh();
  if (raw && typeof raw === 'object') {
    upgrade(raw);
    if (raw.cards && typeof raw.cards === 'object') s.cards = raw.cards;
    if (raw.days && typeof raw.days === 'object') s.days = raw.days;
    if (raw.hist && typeof raw.hist === 'object') s.hist = raw.hist;
    if (raw.learned && typeof raw.learned === 'object') s.learned = raw.learned;
    if (raw.notes && typeof raw.notes === 'object') s.notes = raw.notes;
    if (raw.marks && typeof raw.marks === 'object') s.marks = raw.marks;
    if (raw.saved && typeof raw.saved === 'object') s.saved = raw.saved;
    if (raw.read && typeof raw.read === 'object') s.read = raw.read;
    if (raw.bench && typeof raw.bench === 'object') s.bench = raw.bench;
    if (raw.challenge && typeof raw.challenge === 'object') s.challenge = { cur: raw.challenge.cur || null, log: Array.isArray(raw.challenge.log) ? raw.challenge.log : [] };
    Object.assign(s.quiz, raw.quiz);
    Object.assign(s.games, raw.games);
    Object.assign(s.settings, raw.settings);
    s.v = Math.max(SCHEMA, +raw.v || 0);
    // Anything this version doesn't know (saved by a newer one) is kept as it is.
    for (const k of Object.keys(raw)) if (!(k in s)) s[k] = raw[k];
    // Older picture decks saved a translation preference alongside study progress.
    if (s.voyage && Object.hasOwn(s.voyage, 'lang')) {
      s.voyage = { ...s.voyage };
      delete s.voyage.lang;
    }
  }
  return s;
}
const saveHooks = new Set();
/** Run fn after every save (account sync uses this). Returns a function that removes it. */
export const onSave = fn => { saveHooks.add(fn); return () => saveHooks.delete(fn); };
let warned = false;
const cantSave = () => { if (!warned) { warned = true; alert('Your progress could not be saved: browser storage is full or turned off.'); } };
Disk.onFail(cantSave);
export function save() {
  saves++;
  if (!Disk.writeProgress(JSON.stringify(state))) { cantSave(); return false; }
  saveHooks.forEach(f => { try { f(); } catch (e) { console.error(e); } });
  return true;
}
/** Wait until saving has finished (before reloading the page). */
export const whenSaved = Disk.whenSaved;
/** The copy kept from before the last upgrade, while it's under 30 days old: { at, from } or null. */
export async function upgradeBackup() { const b = await Disk.getBackup(); return b && { at: b.at, from: b.from }; }
/** Put back the progress exactly as it was before the last upgrade (anything studied since is lost). */
export async function undoUpgrade() {
  const b = await Disk.getBackup(); if (!b) return false;
  replaceState(b.raw); await Disk.whenSaved(); return true;
}
export function replaceState(raw) { state = merge(raw); for (const id in state.cards) state.cards[id] = R.migrate(state.cards[id]); return save(); }
/** Progress that came from the account: replace this browser's copy, then let the page redraw. */
export let loadingRemote = false;
export function loadRemote(raw) {
  loadingRemote = true;
  try { replaceState(raw); } finally { loadingRemote = false; }
  dispatchEvent(new Event('fude:remote'));
}
export const hasProgress = (s = state) => !!s.voyage?.paper || Object.keys(s.kanaWriting||{}).length>0 || ['stops','exams','pictures'].some(k=>Object.keys(s.voyage?.[k]||{}).length) || Object.keys(s.cards || {}).length > 0 || Object.keys(s.hist || {}).length > 0 || Object.keys(s.learned || {}).length > 0;
/** Combine two copies of the progress (this browser's and the account's) when both changed. Settings: this browser's. */
export function mergeStates(local, remote) {
  const copy = v => JSON.parse(JSON.stringify(v)), a = merge(copy(local)), b = merge(copy(remote));
  const t = c => new Date(c?.lastAt || 0).getTime();
  for (const [id, c] of Object.entries(b.cards)) { const m = a.cards[id]; if (!m || t(c) > t(m) || (t(c) === t(m) && (c.reps || 0) > (m.reps || 0))) a.cards[id] = c; }
  for (const [d, v] of Object.entries(b.days)) { const m = a.days[d] || {}; a.days[d] = Object.fromEntries([...new Set([...Object.keys(m), ...Object.keys(v)])].map(k => [k, Math.max(+m[k] || 0, +v[k] || 0)])); }
  for (const [c, h] of Object.entries(b.hist)) { const m = a.hist[c]; if (!m || (h.t || h.lv || 0) > (m.t || m.lv || 0)) a.hist[c] = h; }
  for (const [c, at] of Object.entries(b.learned)) a.learned[c] = Math.max(a.learned[c] || 0, at);
  for (const [c, at] of Object.entries(b.marks)) a.marks[c] ??= at;
  for (const [c, n] of Object.entries(b.notes)) a.notes[c] ??= n;
  for (const [w, x] of Object.entries(b.saved)) a.saved[w] ??= x;
  for (const [id, r] of Object.entries(b.read)) { const m = a.read[id]; a.read[id] = !m ? r : { n: Math.max(m.n || 0, r.n || 0), ms: Math.max(m.ms || 0, r.ms || 0), c: m.c || r.c, lv: m.lv || r.lv, at: Math.max(m.at || 0, r.at || 0) }; }
  for (const [d, v] of Object.entries(b.bench)) a.bench[d] ??= v;
  a.quiz = { right: Math.max(a.quiz.right || 0, b.quiz.right || 0), total: Math.max(a.quiz.total || 0, b.quiz.total || 0) };
  for (const [k, v] of Object.entries(b.games)) if (typeof v === 'number') a.games[k] = Math.max(+a.games[k] || 0, v); else a.games[k] ??= v;
  const ids = new Set(a.challenge.log.map(x => x.id)); a.challenge.log.push(...b.challenge.log.filter(x => !ids.has(x.id)));
  a.challenge.cur ||= b.challenge.cur;
  // Do not sum histories that may share a common synced ancestor.
  if(b.voyage){
    const v=a.voyage??={pictures:{},stops:{},exams:{}};
    for(const field of ['stops','exams','pictures']){
      for(const [id,r] of Object.entries(b.voyage[field]||{})){
        const old=v[field][id];
        if(!old){v[field][id]=r;continue}
        const newer=field==='exams'?r.started>old.started:r.tries>old.tries;
        const chosen=newer?r:old;
        if(field!=='pictures')chosen.best=Math.max(old.best||0,r.best||0);
        v[field][id]=chosen;
      }
    }
    const candidate=b.voyage.paper;
    if(candidate && !v.paper && !(v.exams[candidate.level+candidate.form]?.started>=candidate.started))v.paper=candidate;
    if(v.paper && v.exams[v.paper.level+v.paper.form]?.started>=v.paper.started)delete v.paper;
  }
  for(const [c,stats] of Object.entries(b.kanaWriting||{})){
    a.kanaWriting??={};
    if(!a.kanaWriting[c]||stats.tries>a.kanaWriting[c].tries)a.kanaWriting[c]=stats;
  }
  return a;
}
export function resetState() { const keep = state.settings; state = fresh(); state.settings = keep; save(); Log.clear(); }

async function get(path) {
  const r = await fetch(manifest.data + path);
  if (!r.ok) throw new Error(`Could not load ${path} (${r.status})`);
  return r.json();
}
/* ---------- Study set: one or more JLPT levels, studied together ---------- */
// Every level is loaded, like a dictionary; the study set (below) decides what you learn next.
export const setLevels = () => ORDER.filter(l => data.levels.some(x => x.level === l));
/** "N1", "N5–N3", "N5 + N2", or "All levels". */
export function setName(levels = setLevels()) {
  const at = levels.map(l => ORDER.indexOf(l)).sort((a, b) => a - b);
  if (at.length === ORDER.length) return 'All levels';
  if (at.length > 1 && at.at(-1) - at[0] === at.length - 1) return `${ORDER[at[0]]}–${ORDER[at.at(-1)]}`;
  return at.map(i => ORDER[i]).join(' + ');
}
export const getLevel = (level, name) => get(`${level}/${name}.json`);
// Each file is fetched per level and merged. Easier levels come first, so new cards start with them.
async function loadSet(name) {
  const levels = setLevels(), parts = await Promise.all(levels.map(l => getLevel(l, name)));
  if (name === 'index') return { kanji: parts.flatMap((p, i) => p.kanji.map(k => ({ ...k, lv: levels[i] }))), aux: Object.assign({}, ...parts.map(p => p.aux)) };
  return Object.assign({}, ...parts);
}
export const ready = {};
export const load = name => (cache[name] ??= loadSet(name).then(d => (ready[name] = d)).catch(e => { delete cache[name]; throw e; }));

export async function makeScheduler() { await R.fsrsScheduler(+state.settings.retention || 0.9, state.settings.fsrsW?.w); }
export async function init() {
  const raw = await Disk.readProgress(), from = versionOf(raw);
  Log.load();
  // Keep the old copy before upgrading it, so the upgrade can be undone.
  if (raw && from < SCHEMA) await Disk.keepBackup(raw, from).catch(e => console.error(e));
  state = merge(raw);
  if (raw && from < SCHEMA) save();
  Disk.tidy().catch(() => {});
  data.levels = await get('levels.json');
  const have = data.levels.map(l => l.level);
  if (!have.includes(state.settings.level)) state.settings.level = have.at(-1);
  if (state.settings.set) state.settings.set = ORDER.filter(l => have.includes(l) && state.settings.set.includes(l));
  document.title = manifest.title;
  const idx = await load('index');
  data.kanji = idx.kanji; data.aux = idx.aux; data.by = new Map(idx.kanji.map(k => [k.c, k]));
  buildSets();
  if (!data.sets.some(x => x.id === state.settings.studySet)) state.settings.studySet = `${state.settings.level || ORDER[0]}-1`;
  if (!data.sets.some(x => x.id === state.settings.studySet)) state.settings.studySet = data.sets[0].id;
  // Several study sets can be chosen at once; older saves had just one.
  const ids = (state.settings.studySets || [state.settings.studySet]).filter(id => getSet(id));
  state.settings.studySets = ids.length ? ids : [state.settings.studySet];
  // Cards saved by the older FSRS-only version get Anki-style fields (their FSRS data is kept).
  for (const id in state.cards) state.cards[id] = R.migrate(state.cards[id]);
  // Words up to your hardest study level before the first page; the other levels just after it.
  // Grammar from N3 up is in data files: wait for it only if you have cards for it.
  const needGrammar = Object.keys(state.cards).some(id => id.startsWith('r:grammar:') && !grammarBy.has(id.slice(10)));
  await Promise.all([makeScheduler(), ...ORDER.slice(0, studyMax() + 1).map(wordsFile), ...(vocabOn() ? vocab().levels.map(wordsFile) : []), needGrammar && loadGrammar().catch(e => console.error(e))]);
  setTimeout(() => { allWords(); loadGrammar().catch(e => console.error(e)); }, 1500);
}

/* ---------- Words: one file per JLPT level (data/words/N5.json …), N5 first, most common first in each ---------- */
// Item id "word:<JMdict number>". Each word: { i, w, r, g, p, u, k, l: level, n: order, x: [sentence, English], a: pitch }.
const wordFiles = {};
const wordsFile = lv => wordFiles[lv] ??= get(`words/${lv}.json`).then(ws => {
  for (const w of ws) data.word.set(I.itemId('word', w.i), w);
  data.words = [...data.word.values()].sort((a, b) => a.n - b.n);
}).catch(e => { delete wordFiles[lv]; console.error(e); });
/** Every level's words (the reader uses them all). */
export const allWords = () => Promise.all(ORDER.map(wordsFile)).then(() => data.words);
/** The hardest JLPT level in your study sets, as an index into ORDER (0 = N5). */
const studyMax = () => Math.max(0, ...studySets().map(x => ORDER.indexOf(x.lv)));

// Card ids: "r:衛" = read it (meaning + reading), "w:衛" = write it from memory.
/* ---------- Study sets: each level cut into small sets, most common kanji first ---------- */
export const SET_SIZE = 23;
export const LEVEL_NAMES = manifest.levelNames;
function buildSets() {
  data.sets = []; data.setOf = new Map();
  for (const lv of setLevels()) {
    // Spread evenly, so sizes differ by at most one (no small leftover set at the end).
    const ks = data.kanji.filter(k => k.lv === lv), count = Math.max(1, Math.round(ks.length / SET_SIZE)), cut = i => Math.round(i * ks.length / count);
    for (let i = 0; i < count; i++) {
      const set = { id: `${lv}-${i + 1}`, lv, n: i + 1, of: count, kanji: ks.slice(cut(i), cut(i + 1)) };
      data.sets.push(set); set.kanji.forEach(k => data.setOf.set(k.c, set));
    }
  }
}
/** Words for games: the common ones, topped up with less common ones for rare kanji (mostly name kanji) that have few. */
export function gameWords(c, det, min = 3) {
  const all = det[c]?.w || [], common = all.filter(w => w.c);
  return common.length >= min ? common : [...common, ...all.filter(w => !w.c).slice(0, min - common.length)];
}
/** How many questions, pairs, words or stages each mode starts with. Users can change these in Settings. */
export const COUNTS = {
  quiz: { label: 'Quiz', unit: 'questions', def: 10, min: 1, max: 200 },
  match: { label: 'Matching', unit: 'pairs', def: 8, min: 2, max: 50 },
  memory: { label: 'Memory', unit: 'pairs', def: 8, min: 2, max: 50 },
  wordsearch: { label: 'Word search', unit: 'words', def: 8, min: 2, max: 40 },
  crossword: { label: 'Crossword', unit: 'words', def: 10, min: 3, max: 30 },
  challenge: { label: 'Challenge', unit: 'stages', def: 5, min: 1, max: 12 },
  swim: { label: 'Swim & Eat', unit: 'kanji', def: 10, min: 3, max: 50 },
  fishing: { label: 'Fishing', unit: 'fish', def: 10, min: 3, max: 50 },
};
export function countDefault(mode) {
  const c = COUNTS[mode], v = Math.round(+state.settings.counts?.[mode]);
  return v >= c.min && v <= c.max ? v : c.def;
}
export function setCountDefault(mode, v) {
  const c = COUNTS[mode], n = Math.min(c.max, Math.max(c.min, Math.round(+v) || c.def));
  state.settings.counts = { ...state.settings.counts, [mode]: n }; save(); return n;
}
export const getSet = id => data.sets.find(x => x.id === id);
/** Your study sets, in wheel order (N5 first). */
export const studySets = () => { const ids = state.settings.studySets || [state.settings.studySet]; const l = data.sets.filter(x => ids.includes(x.id)); return l.length ? l : [data.sets[0]]; };
export const studySet = () => studySets()[0];
/* ---------- Your own study list: single kanji added or taken out, and kanji marked as learned ---------- */
const list = name => (Array.isArray(state.settings[name]) ? state.settings[name] : (state.settings[name] = []));
export const addedKanji = () => list('added').map(c => data.by.get(c)).filter(Boolean);
export const removedKanji = () => list('removed').map(c => data.by.get(c)).filter(Boolean);
export const isLearned = c => !!state.learned?.[c];
/** Learned kanji, most recently learned first. */
export const learnedKanji = () => Object.entries(state.learned || {}).sort((a, b) => b[1] - a[1]).map(([c]) => data.by.get(c)).filter(Boolean);
const inSets = c => studySets().some(s => s.kanji.some(k => k.c === c));
/** Your study list: the kanji in your study sets, minus ones you took out, plus ones you added. Learned kanji are left out. */
export function studyKanji() {
  const removed = new Set(list('removed')), out = studySets().flatMap(x => x.kanji).filter(k => !removed.has(k.c)), have = new Set(out.map(k => k.c));
  for (const k of addedKanji()) if (!have.has(k.c)) { out.push(k); have.add(k.c); }
  return out.filter(k => !isLearned(k.c));
}
export const inStudy = c => !isLearned(c) && !list('removed').includes(c) && (inSets(c) || list('added').includes(c));
/** Put one kanji in your study list (and take it off the learned list). */
export function addKanji(c) { addMany([c]); }
export function addMany(cs) {
 for (const c of cs) {
  if (!data.by.has(c)) continue;
  state.settings.removed = list('removed').filter(x => x !== c);
  if (!inSets(c) && !list('added').includes(c)) list('added').push(c);
  delete state.learned[c];
 }
 if(cs.length) save();
}
/** Take one kanji out of your study list. */
export function removeKanji(c) {
  state.settings.added = list('added').filter(x => x !== c);
  if (inSets(c) && !list('removed').includes(c)) list('removed').push(c);
  save();
}
/** Learned kanji don't show up in any exercise or review until they're re-added. */
export function learn(c) { if (!data.by.has(c)) return; state.learned[c] = Date.now(); save(); }
/** A whole set at once: mark every kanji as learned, or put them all back. */
export function learnMany(cs) { const t = Date.now(); for (const c of cs) if (data.by.has(c)) state.learned[c] ??= t; save(); }
export function unlearnMany(cs) { for (const c of cs) delete state.learned[c]; save(); }
/** Hide learned kanji from a list of kanji. */
export const notLearned = ks => ks.filter(k => !isLearned(k.c));
/* Text helpers come from the course (course/ja/text.js): typing kana, kun'yomi brackets. */
export const { kanaInput, typedKana, kunText } = C;
/** On'yomi are written in katakana; the "hiragana readings" setting shows them in hiragana instead. */
export const kana = r => state.settings.hiraganaOn ? C.hira(r) : r;
export function setStudySets(ids) {
  const l = data.sets.filter(x => ids.includes(x.id)); if (!l.length) return;
  state.settings.studySets = l.map(x => x.id); state.settings.studySet = l[0].id; state.settings.level = l[0].lv; save();
}
/** "N1 · Set 37", or for several: "N1 · Sets 37–39, N2 · Set 5". */
export function setsLabel(list = studySets()) {
  if (list.length === 1) return setLabel(list[0]);
  return ORDER.map(lv => {
    const ns = list.filter(x => x.lv === lv).map(x => x.n); if (!ns.length) return '';
    const runs = []; for (const n of ns) { const r = runs.at(-1); r && n === r[1] + 1 ? r[1] = n : runs.push([n, n]); }
    return `${lv} · Set${ns.length > 1 ? 's' : ''} ${runs.map(([a, b]) => a === b ? a : `${a}–${b}`).join(', ')}`;
  }).filter(Boolean).join('; ');
}
export const setLabel = set => `${set.lv} · Set ${set.n}`;
/** Known, learning and not-started counts for a list of kanji. */
export function progressOf(kanji) {
  let known = 0, learning = 0;
  for (const k of kanji) { const st = status(k.c); if (st === 'known') known++; else if (st === 'learning') learning++; }
  return { known, learning, fresh: kanji.length - known - learning, total: kanji.length };
}

/* ---------- Kanji history: what happened to each kanji in each exercise ---------- */
export const MODES = { atlas: 'Atlas drill', picture: 'Picture recall', build: 'Component practice', voyage: 'Journey', exam: 'Practice paper', flash: 'Flashcards: reading', write: 'Flashcards: writing', quiz: 'Quiz', match: 'Matching', memory: 'Memory',
  wordsearch: 'Word search', crossword: 'Crossword', draw: 'Writing practice', challenge: 'Challenge', swim: 'Swim & Eat', fishing: 'Fishing', chase: 'Shark Chase' };
let saveTimer;
const saveSoon = () => { clearTimeout(saveTimer); saveTimer = setTimeout(save, 400); };
const histOf = c => (state.hist[c] ??= { x: {}, e: [] });
/** One answer for kanji c in an exercise. ok: got it right without help. info: { given, want, ms, extra } for the
 *  answer log (your answer when it was wrong, the right one, and how long it took). */
export function record(c, mode, ok, info = {}) {
  if (!data.by.has(c) || !MODES[mode]) return;
  Log.add({ id: c, kind: mode, score: ok ? 1 : 0, ms: info.ms, given: info.given, want: info.want, extra: info.extra });
  hist(c, mode, ok);
}
function hist(c, mode, ok) {
  const h = histOf(c), m = (h.x[mode] ??= [0, 0]), now = Date.now();
  m[0]++; if (ok) m[1]++;
  h.e.push([now, mode, ok ? 1 : 0]); if (h.e.length > 20) h.e.splice(0, h.e.length - 20); // keep the 20 most recent
  h.f ??= now; h.t = now;
  saveSoon();
}
export function viewed(c) { if (!data.by.has(c)) return; const h = histOf(c); h.v = (h.v || 0) + 1; h.lv = Date.now(); saveSoon(); }
/** Totals for one kanji: seen, right, and per exercise. */
export function historyOf(c) {
  const h = state.hist[c]; if (!h) return null;
  let seen = 0, right = 0; for (const [n, r] of Object.values(h.x)) { seen += n; right += r; }
  return { ...h, seen, right };
}

export const dueOf = c => new Date(c.dueAt).getTime();
export const today = () => (state.days[dayKey()] ??= { n: 0, r: 0 });

/* ---------- Flashcard options (Anki's deck options) ---------- */
export const SRS_DEFAULTS = R.SRS_DEFAULTS;
export const srs = () => ({ ...R.SRS_DEFAULTS, ...state.settings.srs });
export function setSrs(key, v) { state.settings.srs = { ...state.settings.srs, [key]: v }; save(); }
export function resetSrs() { delete state.settings.srs; save(); }
const roll = () => +srs().rollover || 0;
const dayOf = ms => R.dayNum(ms, roll());

/* ---------- Words and kana ----------
   Words come in just after their kanji: a word is ready once each of its kanji is past its first learning steps
   (or marked as learned). Kana (the kana starter) come before everything else while the starter is on. */
export const wordsOn = () => state.settings.words !== false;
/* ---------- The vocab course ----------
   Words of the levels you choose, most common first, with their own daily limit. Unlike the word cards that follow
   your kanji, they don't wait for their kanji (unless you ask them to). While it's on, it replaces those word cards.
   settings.vocab: { on, levels: ['N5', …], perDay, gate (wait for kanji) } */
export const VOCAB_DEFAULTS = { on: false, levels: ['N5'], perDay: 10, gate: false };
export const vocab = () => ({ ...VOCAB_DEFAULTS, ...state.settings.vocab });
export const vocabOn = () => !!state.settings.vocab?.on;
export function setVocab(v) { state.settings.vocab = { ...vocab(), ...v }; save(); return Promise.all(vocab().levels.map(wordsFile)); }
/** Words the vocab course would start next, in order (all of them; the queue takes today's share). */
export function vocabNext() {
  const v = vocab(), lv = new Set(v.levels);
  return data.words.filter(w => lv.has(w.l) && isFresh(state.cards['r:word:' + w.i]) && !isLearned('word:' + w.i) && (!v.gate || wordReady(w)))
    .sort((a, b) => ORDER.indexOf(a.l) - ORDER.indexOf(b.l) || a.n - b.n);
}
export const kanaOn = () => !!state.settings.kana;
export const listeningOn = () => state.settings.listening !== false;
/** A word's data: from the common-word list, or saved from the reader ({ i, w, r, g, p, k, u, s: the sentence it was met in }). */
export function wordOf(item) {
  const w = data.word.get(item), x = state.saved?.[item];
  if (!x) return w;
  return { ...(w || { i: +I.parseItem(item).key, w: x.w, r: x.r, g: x.g, p: x.p, k: [...new Set(x.w.match(KANJI_G) || [])].join(''), u: x.u || [[x.w, x.r]] }), s: x.s };
}
const KANJI_G = /[㐀-鿿豈-﫿]/g;
export const kanaOf = item => kanaBy.get(I.parseItem(item).key);
const kanjiReady = c => isLearned(c) || state.cards['r:' + c]?.type === 2;
export const wordReady = w => [...w.k].every(kanjiReady);
/**
 * The level a word belongs to in the placement tests: the harder of its own level and its hardest kanji's level.
 * The word and kanji lists are separate estimates, so many words are listed below their kanji (会社 is an N5 word, but
 * 会 and 社 are N4 kanji; 講義 is N4, its kanji N2 and N1). A test section for a level must only show that level's
 * kanji, so such a word is tested with the harder level instead. null for a word with a kanji outside the lists.
 * Both placement tests (kanji, #/placement, and vocabulary, #/words/test) use this, so they can't drift apart.
 */
export function placeLevel(w) {
  let i = ORDER.indexOf(w.l); if (i < 0) return null;
  for (const c of w.k || '') { const k = data.by.get(c), j = ORDER.indexOf(k?.lv); if (j < 0) return null; if (j > i) i = j; }
  return ORDER[i];
}
/** 'new', 'learning' or 'known' (an interval of 3 weeks or more), for any item's reading card. */
export function itemStatus(item) {
  const p = I.parseItem(item); if (p.type === 'kanji') return status(item);
  if (isLearned(item)) return 'known';
  const k = state.cards['r:' + item];
  return isFresh(k) ? 'new' : k.type === 2 && k.ivl >= 21 ? 'known' : 'learning';
}
/** Words not started yet whose kanji you're ready for, by level and then most common first. */
// A word also waits for its JLPT level: only words at or below the hardest level you're studying come.
export const readyWords = () => {
  const max = studyMax();
  return data.words.filter(w => (!w.l || ORDER.indexOf(w.l) <= max) && isFresh(state.cards['r:word:' + w.i]) && !isLearned('word:' + w.i) && wordReady(w));
};

/* ---------- Words from the reader ---------- */
/** Save a word met in a text as a flashcard, with the sentence; it's shown next, outside the new-card limit. */
export function saveWord({ i, w, r, g, p }, sentence = '', u = null) {
  const item = 'word:' + i;
  state.saved[item] = { w, r, g: Array.isArray(g) ? g : [g], p, s: sentence, at: Date.now(), ...(u ? { u } : {}) };
  delete state.learned[item];
  const id = 'r:' + item; if (isFresh(state.cards[id])) { const x = ensure(id); x.pri = true; x.dueAt = new Date().toISOString(); }
  save();
}
/** Start studying a grammar point: its card comes next, outside the new-card limit. */
export function studyGrammar(id) {
  const c = 'r:grammar:' + id; if (!grammarBy.has(id) || !isFresh(state.cards[c])) return;
  const x = ensure(c); x.pri = true; x.dueAt = new Date().toISOString(); save();
}
/** "I know this word": counts as known, and no card is made for it. */
export function knowWord(item, yes = true) { if (yes) state.learned[item] = Date.now(); else delete state.learned[item]; save(); }
/** A known word whose meaning you looked up: if its card is waiting for a later day, it's brought forward to today. */
export function lookedUp(item) {
  const c = state.cards['r:' + item];
  if (!c || c.type !== 2 || c.susp || dayOf(dueOf(c)) <= dayOf(Date.now())) return false;
  c.dueAt = new Date().toISOString(); c.looked = (c.looked || 0) + 1; save(); return true;
}
/** Do you know a word, for the reader's score: marked as known, its card is past its first steps, or (for a one-kanji word) you know the kanji. */
export function knowsWord(e) {
  const item = 'word:' + e.i;
  if (isLearned(item) || state.cards['r:' + item]?.type === 2) return true;
  return [...e.w].length === 1 && data.by.has(e.w) && status(e.w) === 'known';
}
export const kanaLeft = () => KANA.filter(k => isFresh(state.cards['r:kana:' + k.c]));

/* ---------- Queues ---------- */
function usable(id) {
  const p = I.parseCard(id); if (!p) return false; p.id0 = id[0];
  if (p.type === 'kanji') return data.by.has(p.key) && !isLearned(p.key) && (state.settings.writing || p.skill === 'reading');
  if (p.type === 'word' && p.skill === 'listening') return listeningOn() && (!!state.saved?.[p.item] || data.word.has(p.item));
  // Cloze cards made from the reader (sentence mining) always count; the others follow their setting.
  if (p.type === 'word' && (p.skill === 'cloze' || p.skill === 'production' || p.skill === 'audio'))
    return (!!state.saved?.[p.item] || data.word.has(p.item)) && (cardTypeOn(p.id0) || (p.skill === 'cloze' && !!state.saved?.[p.item]?.mined));
  if (p.skill !== 'reading') return false;
  if (p.type === 'word') return !!state.saved?.[p.item] || ((wordsOn() || vocabOn()) && data.word.has(p.item) && !isLearned(p.item));
  if (p.type === 'kana') return kanaBy.has(p.key);
  if (p.type === 'grammar') return grammarBy.has(p.key);
  return false;
}

/* ---------- Daily time budget ----------
   With a budget in minutes, the number of new cards comes from how long your answers take: the reviews due
   today are counted first, and new cards fill the rest. Times are your own (from each card's review log) once
   there are enough answers; until then, 10 s a review and 40 s a new card (all its learning steps). */
const DEFAULT_SECS = { review: 10, fresh: 40 };
let pace = null, paceAt = -1, saves = 0;
export function answerTimes() {
  if (pace && paceAt === saves) return pace;
  const rev = [], fresh = [];
  for (const id in state.cards) {
    const log = state.cards[id].log; if (!log?.length) continue;
    let first = 0, firstN = 0;
    for (const [, , , ty, ms] of log) { if (!ms) continue; if (ty === 2 || ty === 3) rev.push(ms); else { first += ms; firstN++; } }
    if (firstN && log[0][3] === 0) fresh.push(first);
  }
  const avg = (l, d) => l.length >= 10 ? Math.round(l.reduce((a, b) => a + b, 0) / l.length / 1000) : d;
  pace = { review: avg(rev, DEFAULT_SECS.review), fresh: avg(fresh, DEFAULT_SECS.fresh), samples: rev.length + fresh.length };
  paceAt = saves; return pace;
}
/** New cards that fit in today's time budget (null without a budget). */
function newByTime(reviews) {
  const min = +state.settings.minutes; if (!(min > 0)) return null;
  const p = answerTimes(), t = today();
  return Math.max(0, Math.floor((min * 60 - (reviews + (t.rv || 0)) * p.review) / p.fresh));
}
/** "About 9 s a review and 35 s a new card" (from your answers, or the starting guess). */
export function paceText() { const p = answerTimes(); return `${p.samples >= 10 ? 'Your pace' : 'Until there are enough answers'}: ${p.review} s a review, ${p.fresh} s a new card`; }
/** Minutes today's cards take, about: reviews left now, plus new cards. */
export function minutesToday(q = queue()) { const p = answerTimes(); return Math.round(((q.review.length + q.learn.length) * p.review + q.neu.length * p.fresh) / 60); }
const active = id => { const c = state.cards[id]; return !c || (!c.susp && c.bury !== dayKey()); };
const isFresh = c => !c || (!c.type && !c.pri);
/** What's left today: learning cards due now, reviews due today (within the daily limit), and new cards. */
export function queue(now = Date.now()) {
  const cfg = srs(), t = today(), dn = dayOf(now), end = R.dayStart(dn + 1, roll()), learn = [], review = [], extra = [];
  let learnToday = 0, week = 0;
  for (const id in state.cards) {
    if (!usable(id) || !active(id)) continue;
    const c = state.cards[id], due = dueOf(c);
    if ((c.type === 2 || c.dayLearn) && dayOf(due) > dn && dayOf(due) <= dn + 7) week++;
    if ((c.type === 1 || c.type === 3) && c.dayLearn) { if (dayOf(due) <= dn) review.push(id); }
    else if (c.type === 1 || c.type === 3) { if (due <= now) learn.push(id); if (due < end) learnToday++; }
    else if (c.type === 2) { if (dayOf(due) <= dn) review.push(id); }
    else if ((FOLLOW.includes(id[0]) || c.pri) && due <= now) extra.push(id); // writing, listening, cloze, production and audio cards, and cards added by hand, skip the new-card limit
  }
  learn.sort((a, b) => dueOf(state.cards[a]) - dueOf(state.cards[b]));
  const C = id => state.cards[id], rnd = id => R.seeded(id + dayKey()), over = id => (dn - dayOf(dueOf(C(id))) + 1) / Math.max(1, C(id).ivl);
  const sorts = { due: (a, b) => dayOf(dueOf(C(a))) - dayOf(dueOf(C(b))) || rnd(a) - rnd(b), random: (a, b) => rnd(a) - rnd(b),
    asc: (a, b) => C(a).ivl - C(b).ivl || rnd(a) - rnd(b), desc: (a, b) => C(b).ivl - C(a).ivl || rnd(a) - rnd(b), overdue: (a, b) => over(b) - over(a) || rnd(a) - rnd(b) };
  review.sort(sorts[cfg.reviewOrder] || sorts.due);
  const revLeft = Math.max(0, (+cfg.maxReviews || 0) + (t.xr || 0) - (t.rv || 0));
  review.splice(revLeft);
  // Each new card brings 5 to 10 reviews in its first month, so when the reviews due today or the daily
  // average for the coming week pass 5 times the new-card limit, fewer new cards come (none at 10 times).
  const byTime = newByTime(review.length), perDay = byTime ?? (+state.settings.newPerDay || 0), load = Math.max(review.length, Math.round(week / 7));
  const slowed = cfg.newThrottle !== 'off' && perDay > 0 && load > perDay * 5 ? Math.max(0, Math.round(perDay * (2 - load / (perDay * 5)))) : perDay;
  let newLeft = Math.max(0, slowed + (t.xn || 0) - (t.n || 0));
  if (cfg.newIgnoresLimit !== 'on') newLeft = Math.min(newLeft, Math.max(0, revLeft - review.length));
  const fresh = studyKanji().map(k => 'r:' + k.c).filter(id => isFresh(state.cards[id]) && active(id));
  if (cfg.newOrder === 'random') fresh.sort((a, b) => R.seeded(a) - R.seeded(b));
  // Kana first while the kana starter is on; then kanji and words take turns (a word only once its kanji are ready).
  const kanaNew = kanaOn() ? kanaLeft().map(k => 'r:kana:' + k.c).filter(active) : [];
  const words = wordsOn() && !vocabOn() ? readyWords().map(w => 'r:word:' + w.i).filter(active) : [], mixed = [];
  // Which goes first follows the new cards started today, so the turns carry on from one card to the next.
  const [one, two] = (t.n || 0) % 2 ? [words, fresh] : [fresh, words];
  for (let i = 0; i < Math.max(one.length, two.length); i++) { if (one[i]) mixed.push(one[i]); if (two[i]) mixed.push(two[i]); }
  // The vocab course: its own limit, counted in t.vn, and slowed down by the same rule as other new cards.
  const vPer = vocabOn() ? +vocab().perDay || 0 : 0, vLoad = (perDay + vPer) * 5;
  const vSlowed = cfg.newThrottle !== 'off' && vPer > 0 && load > vLoad ? Math.max(0, Math.round(vPer * (2 - load / vLoad))) : vPer;
  const vocabNew = vSlowed > (t.vn || 0) ? vocabNext().slice(0, vSlowed - (t.vn || 0)).map(w => 'r:word:' + w.i).filter(active) : [];
  const first = [...kanaNew, ...mixed].slice(0, newLeft), neu = [];
  for (let i = 0; i < Math.max(first.length, vocabNew.length); i++) { if (first[i]) neu.push(first[i]); if (vocabNew[i]) neu.push(vocabNew[i]); }
  return { learn, review, neu: [...extra, ...neu], vocabLeft: vocabNew.length, learnToday: Math.max(learnToday, learn.length), slowed: slowed < perDay ? { to: slowed, from: perDay, load } : null, byTime };
}
export const dueCards = () => { const q = queue(); return [...q.learn, ...q.review]; };
export const newCards = () => queue().neu;
/** The next card to show, in the order chosen in the display order options. */
export function nextCardId() {
  const q = queue(), cfg = srs();
  if (q.learn.length) return q.learn[0];
  if (!q.review.length || !q.neu.length) return q.review[0] || q.neu[0] || nextLearningDue();
  if (cfg.newReviewOrder === 'before') return q.neu[0];
  if (cfg.newReviewOrder === 'after') return q.review[0];
  // Spread new cards evenly between reviews, in proportion to how many of each are left.
  const share = q.neu.length / (q.neu.length + q.review.length), r = today().r;
  return Math.floor((r + 1) * share) > Math.floor(r * share) ? q.neu[0] : q.review[0];
}
/** Learning cards due in the next 20 minutes, shown early when nothing else is left (like Anki's learn ahead). */
export function nextLearningDue() {
  const end = Date.now() + 20 * 60e3;
  return Object.keys(state.cards).filter(id => usable(id) && active(id) && (state.cards[id].type === 1 || state.cards[id].type === 3) && !state.cards[id].dayLearn && dueOf(state.cards[id]) <= end)
    .sort((a, b) => dueOf(state.cards[a]) - dueOf(state.cards[b]))[0];
}
/** Kanji in your study sets that you haven't started yet. */
export const unstarted = () => studyKanji().filter(k => isFresh(state.cards['r:' + k.c]));
// A writing card unlocks once its reading card has graduated to day-long intervals.
// A listening card (hear it, say what it means) unlocks once a word's reading card graduates, like writing for kanji.
export function unlockListening(item) {
  if (I.parseItem(item).type !== 'word' || !listeningOn() || state.cards['l:' + item]) return;
  if (state.cards['r:' + item]?.type === 2) state.cards['l:' + item] = R.newCard(Date.now() + 20 * 3600e3);
}
/* ---------- More card types for words ----------
   Once a word's reading card graduates, it can get a cloze card (the word missing from a sentence), a production
   card (from the meaning, type the word, then pick how it's written) and an audio-only card (hear a sentence with
   the word, no text). They come one day apart, and each can be turned off in Settings → Flashcards. */
export const CARD_TYPES = { c: ['Cloze', 'the word missing from a sentence: type it'], p: ['Production', 'from the meaning, type the word, then pick how it is written'],
  a: ['Audio only', 'hear a sentence with the word, with no text: what does it say?'] };
const FOLLOW = ['w', 'l', 'c', 'p', 'a'];
export const cardTypeOn = k => (state.settings.cardTypes?.[k] ?? 'on') !== 'off';
export function setCardType(k, on) { state.settings.cardTypes = { ...state.settings.cardTypes, [k]: on ? 'on' : 'off' }; save(); }
/** The sentence a word's cloze and audio cards use: the one you mined or met it in, else its example. */
export const sentenceOf = w => w?.s || w?.x?.[0] || '';
/** Where the word sits in its sentence: { before, word, after } with the exact written form, or null. A mined
 *  sentence keeps the form you tapped (食べた); an example sentence must contain the dictionary form itself. */
export function clozeOf(w) {
  const s = sentenceOf(w), f = w?.f && s.includes(w.f) ? w.f : w?.w;
  if (!s || !f) return null;
  const i = s.indexOf(f); if (i < 0) return null;
  return { before: s.slice(0, i), word: f, reading: f === w.f && w.fr ? w.fr : w.r, after: s.slice(i + f.length), en: w.s ? '' : w.x?.[1] || '' };
}
export function unlockMore(item) {
  if (I.parseItem(item).type !== 'word' || state.cards['r:' + item]?.type !== 2) return;
  const w = wordOf(item); if (!w) return;
  const at = Date.now() + 20 * 3600e3;
  if (cardTypeOn('c') && clozeOf(w) && !state.cards['c:' + item]) state.cards['c:' + item] = R.newCard(at);
  if (cardTypeOn('p') && !state.cards['p:' + item]) state.cards['p:' + item] = R.newCard(at + 864e5);
  if (cardTypeOn('a') && listeningOn() && sentenceOf(w) && !state.cards['a:' + item]) state.cards['a:' + item] = R.newCard(at + 2 * 864e5);
}
/** Sentence mining: one tap in the reader makes a cloze card from the sentence, with the word as you met it
 *  (form: the text as written, formReading: its reading). It comes next, outside the new-card limit. */
export function mineSentence({ i, w, r, g, p }, sentence, form = w, formReading = r, u = null) {
  const item = 'word:' + i, old = state.saved[item];
  state.saved[item] = { ...old, w, r, g: Array.isArray(g) ? g : [g], p, s: sentence, f: form, fr: formReading, mined: Date.now(), at: old?.at || Date.now(), ...(u ? { u } : {}) };
  const id = 'c:' + item;
  if (isFresh(state.cards[id])) { const x = ensure(id); x.pri = true; x.dueAt = new Date().toISOString(); }
  save(); return id;
}
/** Is a typed answer right for a word: its written form, or its reading typed in romaji or kana. */
export function typedRight(input, written, reading) {
  const s = String(input || '').trim(); if (!s) return false;
  if (s === written) return true;
  const k = typedKana(s), r = C.hira(reading || '');
  return !!r && (k === r || C.hira(s) === r);
}
export function unlockWriting(c) {
  if (data.by.has(c) && state.settings.writing && !state.cards['w:' + c] && status(c) !== 'new') {
    const r = state.cards['r:' + c];
    if (r && r.type === 2) state.cards['w:' + c] = R.newCard(Date.now() + 20 * 3600e3); // first asked the next day
  }
}

/* ---------- Answering ---------- */
const cardFor = id => state.cards[id] || R.newCard(Date.now());
/** What the load balancer needs: how many cards are due on each day, and the days this kanji's other card is due. */
function balanceCtx(id) {
  const counts = new Map(), sib = (id[0] === 'r' ? 'w:' : 'r:') + id.slice(2), siblings = [];
  for (const k in state.cards) {
    const c = state.cards[k]; if (k === id || !usable(k) || c.susp || !(c.type === 2 || c.dayLearn)) continue;
    const d = dayOf(dueOf(c)); counts.set(d, (counts.get(d) || 0) + 1); if (k === sib) siblings.push(d);
  }
  const t = dayOf(Date.now()); let anyDue = false; for (const [d] of counts) if (d >= t && d <= t + 99) { anyDue = true; break; }
  return { load: d => counts.get(d) || 0, anyDue, siblings: srs().burySiblings === 'on' ? siblings : [] };
}
const step = (c, g, now, id) => {
  const cfg = srs(), seed = id + ':' + (c.reps || 0);
  if (cfg.algo === 'fsrs') return R.fsrsNext(c, g, now, cfg, R.seeded(seed), balanceCtx(id));
  return R.sm2(c, g, now, cfg, R.seeded(seed), { ...balanceCtx(id), rand2: R.seeded(seed + ':learn') });
};
/** Labels for the four answer buttons, exactly as Anki writes them: "<1m", "<6m", "<10m", "4d", "1.2mo". */
export function previewLabels(id) {
  const now = Date.now(), c = cardFor(id), out = {};
  for (const g of [1, 2, 3, 4]) { const n = step(c, g, now, id); out[g] = n._kind ? R.buttonLabel(n._kind, now, roll()) : R.buttonLabel([Math.max(0, Math.round((dueOf(n) - now) / 1000))], now, roll()); }
  return out;
}
/** How long until each answer would bring the card back, in ms. */
export function preview(id) {
  const now = Date.now(), c = cardFor(id), out = {};
  for (const g of [1, 2, 3, 4]) out[g] = dueOf(step(c, g, now, id)) - now;
  return out;
}
const undos = [], clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
/** Remember a card (and its sibling) before a change, so Undo can put it back. */
function snapshot(id, what) {
  const c = id.slice(2), sib = (id[0] === 'r' ? 'w:' : 'r:') + c;
  undos.push({ id, what, day: dayKey(), cards: { [id]: clone(state.cards[id]), [sib]: clone(state.cards[sib]) }, t: clone(today()), hist: clone(state.hist[c]), mark: state.marks[c] });
  if (undos.length > 50) undos.shift();
}
export const undoLabel = () => undos.at(-1)?.what || '';
export function undo() {
  const u = undos.pop(); if (!u) return null;
  for (const [id, v] of Object.entries(u.cards)) v === undefined ? delete state.cards[id] : state.cards[id] = v;
  state.days[u.day] = u.t; const c = u.id.slice(2);
  u.hist === undefined ? delete state.hist[c] : state.hist[c] = u.hist;
  u.mark ? state.marks[c] = u.mark : delete state.marks[c];
  if (u.log) Log.drop(u.log);
  save(); return u;
}
/** Answer a flashcard. info: { given, want, extra } for the answer log (a typed answer, the right one). */
export function review(id, grade, ms = 0, info = {}) {
  if (![1, 2, 3, 4].includes(grade)) return null;
  const now = Date.now(), cfg = srs(), before = cardFor(id), t = today(), c = id.slice(2), sib = (id[0] === 'r' ? 'w:' : 'r:') + c;
  snapshot(id, 'Review');
  const n = step(before, grade, now, id);
  n.log = [...(before.log || []), [now, grade, n.type === 2 ? n.ivl : -Math.max(1, Math.round((dueOf(n) - now) / 60e3)), before.type || 0, Math.round(Math.min(ms, (+cfg.maxAnswerSecs || 60) * 1000))]].slice(-40);
  delete n.pri; delete n.bury;
  state.cards[id] = n;
  const vocabCard = vocabOn() && id.startsWith('r:word:') && !before.pri;
  t.r++; if (!before.type && id[0] === 'r') { if (vocabCard) t.vn = (t.vn || 0) + 1; else t.n++; } if (before.type === 2) t.rv = (t.rv || 0) + 1;
  if (cfg.burySiblings === 'on' && state.cards[sib] && (!state.cards[sib].type || state.cards[sib].type === 2)) state.cards[sib].bury = dayKey();
  if (data.by.has(c) && (id[0] === 'r' || id[0] === 'w')) hist(c, id[0] === 'r' ? 'flash' : 'write', grade > 1);
  const last = before.lastAt ? new Date(before.lastAt).getTime() : 0;
  const entry = Log.add({ id: c, kind: id[0], score: grade, ms: Math.min(ms, (+cfg.maxAnswerSecs || 60) * 1000), given: info.given, want: info.want,
    extra: { st: before.type || 0, ...(last ? { el: Math.round((now - last) / 864e4) / 10 } : {}), ...info.extra } });
  if (undos.at(-1)?.id === id && !undos.at(-1).log) undos.at(-1).log = entry; // Undo takes the answer out of the log too
  if (id[0] === 'r') { unlockWriting(c); unlockListening(c); unlockMore(c); }
  save();
  return n;
}

/* ---------- Card actions (Anki's More menu) ---------- */
const ensure = id => (state.cards[id] ??= R.newCard(Date.now()));
const act = (id, what, fn) => { snapshot(id, what); fn(ensure(id)); save(); };
export const FLAGS = [null, ['Red', '#e0443e'], ['Orange', '#f08a24'], ['Green', '#2f9e44'], ['Blue', '#2f74d0'], ['Pink', '#e0559e'], ['Turquoise', '#16a3a3'], ['Purple', '#8a4fd8']];
export const flag = (id, n) => act(id, 'Flag', c => { c.flag = c.flag === n ? 0 : n; });
export const buryCard = id => act(id, 'Bury card', c => { c.bury = dayKey(); });
const both = (id, fn) => { for (const x of ['r:', 'w:']) { const k = x + id.slice(2); if (state.cards[k] || k === id) fn(ensure(k)); } };
export const buryNote = id => { snapshot(id, 'Bury note'); both(id, c => { c.bury = dayKey(); }); save(); };
export const suspendCard = id => act(id, 'Suspend card', c => { c.susp = !c.susp; });
export const suspendNote = id => { snapshot(id, 'Suspend note'); const on = !state.cards[id]?.susp; both(id, c => { c.susp = on; }); save(); };
export const resetCard = id => act(id, 'Reset card', c => { const keep = { flag: c.flag }; for (const k in c) delete c[k]; Object.assign(c, R.newCard(Date.now()), keep); });
/** Set due date like Anki: "0" today, "1" tomorrow, "3-7" a random day in that range. A "!" also sets the interval. */
export function setDue(id, spec) {
  const m = String(spec).trim().match(/^(\d+)(?:\s*-\s*(\d+))?\s*(!)?$/); if (!m) return false;
  const lo = +m[1], hi = m[2] ? Math.max(lo, +m[2]) : lo, days = lo + Math.floor(Math.random() * (hi - lo + 1));
  act(id, 'Set due date', c => {
    if (c.type !== 2) { c.type = 2; c.step = 0; c.ease ||= +srs().startEase || 2.5; c.ivl = Math.max(1, days); }
    if (m[3]) c.ivl = Math.max(1, days);
    c.dueAt = new Date(days ? R.dayStart(dayOf(Date.now()) + days, roll()) : Date.now()).toISOString(); delete c.bury; delete c.pri; });
  return true;
}
export const isMarked = c => !!state.marks[c];
export const toggleMark = id => { snapshot(id, 'Mark note'); const c = id.slice(2); state.marks[c] ? delete state.marks[c] : state.marks[c] = Date.now(); save(); };
export const noteOf = c => state.notes[c] || '';
export const setNote = (c, text) => { text = String(text).trim(); text ? state.notes[c] = text.slice(0, 2000) : delete state.notes[c]; save(); };
export const cardOf = id => state.cards[id];

/* ---------- Custom study (like Anki's Custom Study) ---------- */
export function extendLimit(kind, n) { const t = today(); n = Math.max(0, Math.round(+n) || 0); if (kind === 'new') t.xn = (t.xn || 0) + n; else t.xr = (t.xr || 0) + n; save(); }
/** Cards for a practice session. These answers don't change when cards are due. */
export function customCards(kind, n, opt) {
  const now = Date.now(), dn = dayOf(now), C = id => state.cards[id], all = Object.keys(state.cards).filter(id => usable(id) && C(id).type);
  const pick = {
    forgotten: () => all.filter(id => (C(id).log || []).some(([t, g]) => g === 1 && now - t <= n * 864e5)),
    ahead: () => all.filter(id => C(id).type === 2 && dayOf(dueOf(C(id))) > dn && dayOf(dueOf(C(id))) <= dn + n).sort((a, b) => dueOf(C(a)) - dueOf(C(b))),
    preview: () => unstarted().map(k => 'r:' + k.c),
    flag: () => Object.keys(state.cards).filter(id => usable(id) && (opt === 'any' ? C(id).flag : C(id).flag === +opt)),
    marked: () => Object.keys(state.marks).filter(c => data.by.has(c)).map(c => 'r:' + c),
    leech: () => all.filter(id => C(id).leech),
    suspended: () => Object.keys(state.cards).filter(id => usable(id) && C(id).susp),
    learning: () => all.filter(id => C(id).type === 1 || C(id).type === 3),
    review: () => shuffle(all.filter(id => C(id).type === 2)),
    all: () => shuffle(all),
  }[kind];
  const limit = kind === 'forgotten' || kind === 'ahead' ? 9999 : Math.max(1, Math.round(+n) || 9999);
  return pick ? pick().slice(0, limit) : [];
}

export function addToStudy(c) {
  const id = 'r:' + c; if (!isFresh(state.cards[id])) return;
  const x = ensure(id); x.pri = true; x.dueAt = new Date().toISOString(); save();
}
export function status(c) {
  if (isLearned(c)) return 'known'; // marked as learned: counts as known everywhere
  const k = state.cards['r:' + c];
  if (isFresh(k)) return 'new';
  return k.type === 2 && k.ivl >= 21 ? 'known' : 'learning';
}
/* ---------- Reading and listening: time, characters read, texts finished (Progress and the weekly report) ----------
   Each study day keeps rm (ms spent reading), lm (ms spent listening), rc (characters of text finished) and tf (texts
   finished); state.read keeps each text's total: { n: times finished, ms: reading time, c: characters, lv, at }. */
export function readingTime(id, ms) {
  if (!(ms > 0)) return; const t = today(); t.rm = (t.rm || 0) + Math.round(ms);
  if (id) { const r = (state.read[id] ??= {}); r.ms = (r.ms || 0) + Math.round(ms); }
  saveSoon();
}
export function listeningTime(ms) { if (!(ms > 0)) return; const t = today(); t.lm = (t.lm || 0) + Math.round(ms); saveSoon(); }
/** A text read to the end: count its characters (kana and kanji only) once per day. */
export function finishText(text) {
  const r = (state.read[text.id] ??= {}), day = dayKey(), chars = (text.text.match(/[぀-ヿ㐀-鿿豈-﫿々ー]/g) || []).length;
  if (r.day === day) return false;
  Object.assign(r, { n: (r.n || 0) + 1, c: chars, lv: text.level || '', at: Date.now(), day });
  const t = today(); t.rc = (t.rc || 0) + chars; t.tf = (t.tf || 0) + 1; save(); return true;
}
/** The key of a study day (a day starts at the rollover hour), counted from today: 0 today, -1 yesterday, 1 tomorrow. */
export const dayKeyAt = offset => dayKey(new Date(R.dayStart(dayOf(Date.now()) + offset, roll()) + 3600e3));
/**
 * Study days in a row, ending today (or yesterday, if nothing yet today). Forgiving: one rest day a week
 * doesn't break it, but two missed days in a row, or two within a week, do. studied(key) says if a day counts.
 */
export function runOf(studied) {
  let i = studied(dayKeyAt(0)) ? 0 : -1, n = 0, rest = null;
  for (; i > -36500; i--) {
    if (studied(dayKeyAt(i))) { n++; continue; }
    if (!n || (rest !== null && rest - i < 7) || !studied(dayKeyAt(i - 1))) break;
    rest = i;
  }
  return n;
}
export const streak = () => runOf(k => state.days[k]?.r);
// Share of newspaper kanji covered by the most common N kanji (widely cited counts: the top 500 cover
// about 80%, the top 1,000 about 94%, the top 2,000 over 99%).
const CURVE = [[0, 0], [10, 0.11], [100, 0.40], [200, 0.55], [500, 0.80], [1000, 0.94], [1500, 0.98], [2000, 0.995], [2500, 0.999]];
const curveAt = r => { for (let i = 1; i < CURVE.length; i++) { const [r1, c1] = CURVE[i], [r0, c0] = CURVE[i - 1]; if (r <= r1) return c0 + (c1 - c0) * (r - r0) / (r1 - r0); } return CURVE.at(-1)[1]; };
/** About how much of the kanji in everyday newspaper text the kanji passing pred cover, from each kanji's
 *  newspaper frequency rank. Kanji without a rank share what's left (well under 1%). */
export function coverage(pred) {
  const unranked = data.kanji.filter(k => !k.f).length, rest = Math.max(0, 1 - curveAt(2500));
  let mine = 0;
  for (const k of data.kanji) if (pred(k)) mine += k.f ? curveAt(k.f) - curveAt(k.f - 1) : rest / Math.max(1, unranked);
  return Math.min(1, mine);
}
/** Reviews due on each of the next days (study days), as the queue would show them: suspended, learned
 *  and turned-off cards are left out. */
export function forecast(days = 7) {
  const out = Array(days).fill(0), t = dayOf(Date.now());
  for (const id in state.cards) {
    const c = state.cards[id]; if (!usable(id) || c.susp || !(c.type === 2 || c.dayLearn)) continue;
    const i = dayOf(dueOf(c)) - t - 1; if (i >= 0 && i < days) out[i]++;
  }
  return out;
}
/** A time in Anki's short style ("10m", "4d", "1.1mo"), the same as on the answer buttons. */
export const span = ms => R.shortSpan(Math.max(0, ms) / 1000);
export function speak(text, rate = 0) {
  if (!('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const g = state.settings.general || {}; if (g.speech === 'off') return;
  const u = new SpeechSynthesisUtterance(text); u.lang = manifest.voice; u.rate = +rate || +g.rate || 0.9;
  const ja = speechSynthesis.getVoices().filter(v => v.lang.replace('_', '-').startsWith(manifest.lang)), v = ja.find(v => v.name === g.voice) || ja[0]; if (v) u.voice = v;
  speechSynthesis.speak(u);
}
export const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Show feedback in a .msg element. ok: true, false or null.
 *  Mistakes in a row get a count and a short flash, so a repeat never looks like the old message. */
export function tell(el, text, ok = null) {
  if (!el) return;
  const n = ok === false ? (+el.dataset.misses || 0) + 1 : 0;
  el.dataset.misses = n;
  el.textContent = n > 1 && text ? `${text} (${n} in a row)` : text;
  el.className = 'msg' + (ok === null ? '' : ok ? ' ok' : ' no');
  clearTimeout(el._flash);
  if (ok === false && text) { el.classList.add('again'); el._flash = setTimeout(() => el.classList.remove('again'), 500); }
}

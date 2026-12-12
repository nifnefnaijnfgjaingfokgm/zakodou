// The answer log: every answer you give, on this device only (not synced to the account), for the Insights page.
// Flashcards, the quiz, games, the placement tests, reader questions, typed cards and pitch scores all add to it.
//
// Each entry is a short array, so tens of thousands fit:
//   [time (ms), item id, kind, score, answer time (ms), your answer, the right answer, extra]
//   item id   "日", "word:1193180", "grammar:te-iru", "kana:あ", "text:n5-1" (see items.js)
//   kind      a flashcard skill letter (r reading, w writing, l listening, c cloze, p production, a audio sentence),
//             or an exercise: quiz, match, memory, placement, vocabtest, readq, pitch …
//   score     flashcards: the grade, 1 (Again) to 4 (Easy); exercises: 1 right, 0 wrong; pitch: 0–100
//   extra     an object: st = card state before (0 new, 1 learning, 2 review, 3 relearning), el = days since the
//             last review, q = question type, and so on
// The log keeps the most recent MAX entries (older ones are dropped, 10% at a time); a backup file includes it.
import * as Disk from './storage.js?v=20261211203536';

export const MAX = 30000, MAX_LOCAL = 8000;
const KEY = 'log', clip = (s, n = 60) => s == null ? undefined : String(s).slice(0, n);
let entries = null, loading = null, timer = null, dirty = false;
const listeners = new Set();
/** Run fn after each new entry (the Insights page redraws). */
export const onAdd = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const cap = () => Disk.backend() === 'local' ? MAX_LOCAL : MAX;

/** Load the log (once). Entries added before it finishes loading are kept and go after the saved ones. */
export function load() {
  return loading ??= Disk.readExtra(KEY).then(saved => {
    const old = Array.isArray(saved?.e) ? saved.e.filter(valid) : [];
    entries = entries ? [...old, ...entries] : old;
    trim(); return entries;
  }).catch(e => { console.error(e); entries ??= []; return entries; });
}
const valid = e => Array.isArray(e) && typeof e[0] === 'number' && typeof e[1] === 'string' && typeof e[2] === 'string';
function trim() { const n = cap(); if (entries.length > n) entries.splice(0, entries.length - Math.floor(n * 0.9)); }
function saveSoon() {
  dirty = true; clearTimeout(timer);
  timer = setTimeout(flush, 2500);
}
/** Write the log now (the page also does this when it's hidden or closed). */
export async function flush() {
  clearTimeout(timer); if (!dirty || !entries) return;
  dirty = false;
  if (!await Disk.writeExtra(KEY, { v: 1, e: entries })) { // no room: drop the older half and try once more
    entries.splice(0, entries.length >> 1);
    await Disk.writeExtra(KEY, { v: 1, e: entries });
  }
}
if (typeof addEventListener === 'function') {
  addEventListener('pagehide', () => { flush(); });
  addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}

/**
 * Add one answer. { id, kind, score, ms, given, want, extra }; time is now unless given as t.
 * Returns the entry.
 */
export function add({ id, kind, score, ms = 0, given, want, extra, t = Date.now() }) {
  if (!id || !kind) return null;
  const e = [t, String(id), String(kind), +score || 0, Math.max(0, Math.round(+ms || 0))];
  const g = clip(given), w = clip(want), x = extra && Object.keys(extra).length ? extra : undefined;
  if (g !== undefined || w !== undefined || x) e.push(g ?? null, w ?? null);
  if (x) e.push(x);
  (entries ??= []).push(e);
  if (!loading && Disk.backend()) load(); else if (entries.length > cap()) trim();
  saveSoon();
  listeners.forEach(f => { try { f(e); } catch (err) { console.error(err); } });
  return e;
}
/** Take one entry back out (when an answer is undone). */
export function drop(e) { const i = entries ? entries.lastIndexOf(e) : -1; if (i >= 0) { entries.splice(i, 1); saveSoon(); } }
/** All entries, oldest first (loads them if needed). */
export const all = () => load().then(() => entries);
/** The entries loaded so far, without waiting. */
export const now = () => entries || [];
/** As objects, for reading code: { t, id, kind, score, ms, given, want, extra }. */
export const read = e => ({ t: e[0], id: e[1], kind: e[2], score: e[3], ms: e[4], given: e[5] ?? null, want: e[6] ?? null, extra: e[7] || {} });
/** Whether an entry counts as a mistake: Again on a flashcard, 0 in an exercise, under 50 for a pitch score. */
export const wrong = e => e[2] === 'pitch' ? e[3] < 50 : e[2].length === 1 ? e[3] === 1 : !e[3];

/** For the backup file. */
export const exportAll = async () => ({ v: 1, e: await all() });
/** From a backup file: entries not already here are added, in time order. Returns how many were added. */
export async function importAll(x) {
  const list = Array.isArray(x?.e) ? x.e.filter(valid) : [];
  await load();
  const key = e => e[0] + '|' + e[1] + '|' + e[2], have = new Set(entries.map(key));
  const add = list.filter(e => !have.has(key(e)));
  entries.push(...add); entries.sort((a, b) => a[0] - b[0]); trim();
  dirty = true; await flush();
  return add.length;
}
/** Erase the log (with "erase everything"). */
export async function clear() { entries = []; dirty = true; await flush(); }

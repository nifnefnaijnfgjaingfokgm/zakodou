// Saved progress cut into documents for account sync, so a change uploads only the documents it touched.
//   "m"            everything small: settings, days, quiz and game scores, challenges
//   "c0" … "cN-1"  the per-item records (cards, history, notes, marks, learned), spread by item over N chunks
//                  of a few hundred each. Both cards of a kanji, and its history and note, share a chunk.
// N is a power of two, picked from how much there is; every document stays well under Firestore's 1 MiB.
// Each document is stored as JSON text, with a short hash so unchanged ones can be skipped.
import { parseCard } from './items.js?v=20261207232006';

export const PER_CHUNK = 300;         // records per chunk, about
export const MAX_BYTES = 900000;      // per document (Firestore's limit is 1 MiB)
const BIG = ['cards', 'hist', 'notes', 'marks', 'learned'];
const itemOf = (field, key) => (field === 'cards' ? parseCard(key)?.item ?? key : key);

/** FNV-1a: a short, fast hash of a string (not for security). */
function fnv(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}
export const hash = s => fnv(s).toString(36) + s.length.toString(36);
const bytes = s => (typeof TextEncoder === 'function' ? new TextEncoder().encode(s).length : s.length * 3);

/** How many chunks this much progress needs. */
export function chunksFor(state) {
  const n = BIG.reduce((a, f) => a + Object.keys(state?.[f] || {}).length, 0);
  let b = 1; while (b * PER_CHUNK < n) b *= 2;
  return b;
}
export const docIds = b => ['m', ...Array.from({ length: b }, (_, i) => 'c' + i)];

/** { b, docs: { id: JSON text } } for a copy of the progress. */
export function split(state, b = chunksFor(state)) {
  for (;;) {
    const docs = { m: {} };
    for (const k of Object.keys(state)) if (!BIG.includes(k)) docs.m[k] = state[k];
    for (let i = 0; i < b; i++) docs['c' + i] = {};
    for (const f of BIG) for (const [k, v] of Object.entries(state[f] || {})) (docs['c' + (fnv(itemOf(f, k)) % b)][f] ??= {})[k] = v;
    const text = Object.fromEntries(Object.entries(docs).map(([id, d]) => [id, JSON.stringify(d)]));
    if (b >= 1024 || Object.values(text).every(t => bytes(t) <= MAX_BYTES)) return { b, docs: text };
    b *= 2;
  }
}
/** The progress back from its documents ({ id: JSON text }). */
export function join(docs) {
  const out = { ...(docs.m ? JSON.parse(docs.m) : {}) };
  for (const f of BIG) out[f] = { ...(out[f] || {}) };
  for (const [id, text] of Object.entries(docs)) {
    if (id === 'm' || !text) continue;
    const d = JSON.parse(text);
    for (const f of BIG) Object.assign(out[f], d[f]);
  }
  return out;
}
/** Hashes of each document. */
export const hashes = docs => Object.fromEntries(Object.entries(docs).map(([id, t]) => [id, hash(t)]));

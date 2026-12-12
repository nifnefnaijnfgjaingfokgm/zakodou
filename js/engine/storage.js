// Where saved progress lives: IndexedDB (room for far more than localStorage's ~5 MB), or localStorage
// when IndexedDB can't be used (some private-browsing modes). Saves made before IndexedDB was used are read
// once from localStorage and copied over; that old copy stays, as a backup, for 30 days.
//
// Before progress is upgraded to a newer format, the old copy is kept here too, so Settings can offer
// "Undo the upgrade" for 30 days.
import { manifest } from './course.js?v=20261211203536';
export const LEGACY_KEY = manifest.storage.legacyKey;
export const KEEP_DAYS = 30;
const DB = manifest.storage.db, STORE = 'kv';
let name = DB, dbp = null, where = null;

/** Use another database (tests). */
export function useDatabase(n) { dbp?.then(db => db.close(), () => {}); name = n; dbp = null; where = null; }
/** Keep progress in memory only, so tests never touch real saved progress. */
let memory = null;
export function useMemory() { where = 'memory'; memory = { progress: null }; }

function open() {
  if (dbp) return dbp;
  const mine = dbp = new Promise((ok, fail) => {
    if (typeof indexedDB === 'undefined') return fail(new Error('No IndexedDB'));
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    // Let go when the database is being deleted or upgraded elsewhere (another tab, or a test wiping it).
    r.onsuccess = () => { const db = r.result; db.onversionchange = () => { db.close(); if (dbp === mine) dbp = null; }; ok(db); };
    r.onerror = () => fail(r.error);
    r.onblocked = () => fail(new Error('IndexedDB is blocked'));
  }).catch(e => { if (dbp === mine) dbp = null; throw e; });
  return mine;
}
function tx(mode, fn) {
  return open().then(db => new Promise((ok, fail) => {
    const t = db.transaction(STORE, mode), s = t.objectStore(STORE), out = fn(s);
    t.oncomplete = () => ok(out?.result);
    t.onerror = t.onabort = () => fail(t.error || new Error('IndexedDB write failed'));
  }));
}
const idbGet = key => tx('readonly', s => s.get(key));
const idbPut = (key, v) => tx('readwrite', s => s.put(v, key));
const idbDel = key => tx('readwrite', s => s.delete(key));
const lsGet = key => { try { return localStorage.getItem(key); } catch { return null; } };
const parse = text => { try { return text ? JSON.parse(text) : null; } catch { return null; } };

/** 'idb' or 'local': where progress is kept in this browser. */
export const backend = () => where;

/** The saved progress (as stored, before any upgrade), or null for a new learner. */
export async function readProgress() {
  if (where === 'memory') return parse(memory.progress);
  try {
    const text = await idbGet('progress');
    where = 'idb';
    if (text != null) return parse(text);
    // First visit since the move to IndexedDB: copy the old save over (the old copy is left in place).
    const old = lsGet(LEGACY_KEY);
    if (old != null) { await idbPut('progress', old); await idbPut('movedAt', Date.now()); }
    return parse(old);
  } catch {
    where = 'local';
    return parse(lsGet(LEGACY_KEY));
  }
}

// Saves are written in order; a save that comes in while one is being written replaces any that is waiting.
let writing = null, waiting = null, failed = null;
/** Save progress (JSON text). Returns at once; whenSaved() waits for the write to finish. */
export function writeProgress(text) {
  if (where === 'memory') { memory.progress = text; return true; }
  if (where !== 'idb') {
    try { localStorage.setItem(LEGACY_KEY, text); return true; } catch { return false; }
  }
  waiting = text;
  writing ??= (async () => {
    while (waiting != null) {
      const t = waiting; waiting = null;
      try { await idbPut('progress', t); } catch (e) { failed?.(e); }
    }
    writing = null;
  })();
  return true;
}
/** Wait for saves in progress (before a reload, in tests). */
export const whenSaved = () => writing || Promise.resolve();
/** Called with the error when a save fails. */
export const onFail = fn => { failed = fn; };

/* ---------- The copy kept from before an upgrade ---------- */
const lsBackupKey = manifest.storage.prefix + 'backup';
/** Keep raw (progress in its old format) before upgrading it from version `from`. An older backup is kept, not replaced. */
export async function keepBackup(raw, from) {
  if (await getBackup()) return;
  const b = JSON.stringify({ at: Date.now(), from, raw });
  if (where === 'memory') memory.backup = b;
  else if (where === 'idb') await idbPut('backup', b);
  else try { localStorage.setItem(lsBackupKey, b); } catch { /* no room: carry on without a backup */ }
}
/** { at, from, raw } while it's less than 30 days old, otherwise null. */
export async function getBackup() {
  const b = parse(where === 'memory' ? memory.backup : where === 'idb' ? await idbGet('backup').catch(() => null) : lsGet(lsBackupKey));
  return b && Date.now() - b.at < KEEP_DAYS * 864e5 ? b : null;
}
export async function dropBackup() {
  if (where === 'memory') { delete memory.backup; return; }
  if (where === 'idb') await idbDel('backup').catch(() => {});
  try { localStorage.removeItem(lsBackupKey); } catch { /* ignore */ }
}
/** Remove copies older than 30 days: the upgrade backup, and the pre-IndexedDB save in localStorage. */
export async function tidy() {
  if (where !== 'idb') return;
  const b = parse(await idbGet('backup').catch(() => null));
  if (b && Date.now() - b.at >= KEEP_DAYS * 864e5) await idbDel('backup').catch(() => {});
  const moved = await idbGet('movedAt').catch(() => null);
  if (moved && Date.now() - moved >= KEEP_DAYS * 864e5) { try { localStorage.removeItem(LEGACY_KEY); } catch { /* ignore */ } await idbDel('movedAt').catch(() => {}); }
}
/* ---------- Other things kept on this device only (not synced): the reader's texts ---------- */
const lsExtra = key => manifest.storage.prefix + key;
/** A value kept under a name (JSON-able), or null. */
export async function readExtra(key) {
  if (where === 'memory') return parse(memory['x:' + key]);
  if (where === 'idb') return parse(await idbGet('x:' + key).catch(() => null));
  return parse(lsGet(lsExtra(key)));
}
/** Keep a value under a name. Returns false if there was no room. */
export async function writeExtra(key, value) {
  const text = JSON.stringify(value);
  if (where === 'memory') { memory['x:' + key] = text; return true; }
  if (where === 'idb') return idbPut('x:' + key, text).then(() => true, () => false);
  try { localStorage.setItem(lsExtra(key), text); return true; } catch { return false; }
}
const EXTRAS = ['texts', 'log'];
/** Erase everything this file keeps (tests, and "erase everything"). */
export async function eraseAll() {
  if (where === 'memory') { memory = { progress: null }; return; }
  try { localStorage.removeItem(LEGACY_KEY); localStorage.removeItem(lsBackupKey); EXTRAS.forEach(k => localStorage.removeItem(lsExtra(k))); } catch { /* ignore */ }
  if (where === 'idb') { await whenSaved(); for (const k of ['progress', 'backup', 'movedAt', ...EXTRAS.map(k => 'x:' + k)]) await idbDel(k).catch(() => {}); }
}

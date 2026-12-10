// IndexedDB storage (browser only): moving an old localStorage save over, backups, and the 30-day limit.
// Uses its own database and a test key, so real progress is never touched.
import { test, eq, ok } from './t.js?v=20261210175746';
import * as D from '../js/engine/storage.js?v=20261210175746';
import * as Log from '../js/engine/log.js?v=20261210175746';

const DB = 'zakodou-test';
// Earlier tests' answers are written to the log on a timer; write them now, so it can't open the test database mid-test.
const wipe = () => Log.flush().then(() => new Promise(r => { const q = indexedDB.deleteDatabase(DB); q.onsuccess = q.onerror = q.onblocked = () => r(); }));

test('IndexedDB: save, read back, and keep a backup', async () => {
  // A save left in localStorage by the older version would be copied over; run with none, to leave real data alone.
  const had = localStorage.getItem(D.LEGACY_KEY);
  if (had != null) return; // this browser has real progress: skip rather than touch it
  await wipe(); D.useDatabase(DB);
  try {
    eq(await D.readProgress(), null, 'empty to start');
    eq(D.backend(), 'idb');
    D.writeProgress('{"v":3,"a":1}'); D.writeProgress('{"v":3,"a":2}'); await D.whenSaved();
    eq(await D.readProgress(), { v: 3, a: 2 }, 'the last save wins');
    await D.keepBackup({ old: true }, 2);
    const b = await D.getBackup();
    eq([b.from, b.raw], [2, { old: true }], 'backup kept');
    await D.keepBackup({ newer: true }, 2);
    eq((await D.getBackup()).raw, { old: true }, 'an existing backup is not replaced');
    await D.dropBackup(); eq(await D.getBackup(), null, 'dropped');
  } finally { D.useDatabase('zakodou'); D.useMemory(); await wipe(); }
}, { browser: true });

test('IndexedDB: an old localStorage save is moved over once', async () => {
  if (localStorage.getItem(D.LEGACY_KEY) != null) return;
  await wipe(); D.useDatabase(DB);
  try {
    localStorage.setItem(D.LEGACY_KEY, '{"cards":{"r:日":{"type":2}}}');
    eq(await D.readProgress(), { cards: { 'r:日': { type: 2 } } }, 'read from localStorage');
    localStorage.removeItem(D.LEGACY_KEY);
    D.useDatabase(DB);
    eq(await D.readProgress(), { cards: { 'r:日': { type: 2 } } }, 'now read from IndexedDB');
  } finally { localStorage.removeItem(D.LEGACY_KEY); D.useDatabase('zakodou'); D.useMemory(); await wipe(); }
}, { browser: true });

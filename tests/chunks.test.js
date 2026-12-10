// Account sync: progress cut into documents must come back exactly, stay under Firestore's size limit,
// and a small change must touch only one document.
import { test, eq, ok } from './t.js?v=20261210175746';
import * as Ch from '../js/engine/chunks.js?v=20261210175746';
import { V2 } from './fixtures.js?v=20261210175746';

const KANJI = [...'一二三四五六七八九十百千万円日月火水木金土曜年時分半午前後今何先生学校大小中高長山川田']
  .concat(Array.from({ length: 3000 }, (_, i) => String.fromCharCode(0x4e00 + 200 + i)));
function big(n) {
  const s = JSON.parse(JSON.stringify(V2));
  for (const c of KANJI.slice(0, n)) {
    s.cards['r:' + c] = { type: 2, step: 0, ivl: 40, ease: 2.5, reps: 7, lapses: 1, dueAt: '2027-01-15T19:00:00.000Z', lastAt: '2026-12-01T10:00:00.000Z', fs: { stability: 41.2, difficulty: 5.1, reps: 7, state: 2 } };
    s.cards['w:' + c] = { type: 1, step: 0, ivl: 0, ease: 2.5, reps: 1, lapses: 0, dueAt: '2026-12-08T10:00:00.000Z' };
    s.hist[c] = { t: 4, lv: 2 };
  }
  return s;
}

test('split and join give back the same progress', () => {
  for (const n of [0, 5, 2136]) {
    const s = big(n), { b, docs } = Ch.split(s), back = Ch.join(docs);
    eq(Object.keys(docs).length, b + 1, `${n}: documents`);
    for (const k of Object.keys(s)) eq(back[k], s[k], `${n}: ${k}`);
  }
});

test('chunks hold a few hundred records and stay under 1 MiB', () => {
  const s = big(2136), { b, docs } = Ch.split(s);
  ok(b >= 16 && b <= 32, 'chunks: ' + b);
  for (const [id, t] of Object.entries(docs)) ok(new TextEncoder().encode(t).length < Ch.MAX_BYTES, `${id} is ${t.length} characters`);
  // Both cards of a kanji and its history are in the same chunk.
  const where = Object.entries(docs).find(([id, t]) => id !== 'm' && JSON.parse(t).cards?.['r:日'])[0];
  const d = JSON.parse(docs[where]);
  ok(d.cards['w:日'] && d.hist['日'], 'kanji kept together');
});

test('one review changes one chunk (and nothing else)', () => {
  const s = big(2136), a = Ch.hashes(Ch.split(s).docs);
  s.cards['r:日'] = { ...s.cards['r:日'], reps: 8 };
  const b = Ch.hashes(Ch.split(s).docs), changed = Object.keys(a).filter(id => a[id] !== b[id]);
  eq(changed.length, 1, 'changed documents: ' + changed);
  ok(changed[0] !== 'm');
  s.settings.newPerDay = 30;
  const c = Ch.hashes(Ch.split(s).docs);
  eq(Object.keys(b).filter(id => b[id] !== c[id]), ['m'], 'a setting changes only "m"');
});

test('a document that would be too big is cut finer', () => {
  const s = big(40);
  for (const c of KANJI.slice(0, 40)) s.notes[c] = 'x'.repeat(60000);
  const { b, docs } = Ch.split(s);
  ok(b > 1, 'more chunks: ' + b);
  for (const t of Object.values(docs)) ok(t.length < Ch.MAX_BYTES, 'size ' + t.length);
  eq(Ch.join(docs).notes, s.notes);
});

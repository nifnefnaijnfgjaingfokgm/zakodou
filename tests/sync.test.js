// Account sync against a stand-in for Firestore (browser only; no real account is used):
// the first format is read and replaced, a review uploads one chunk, and a change from another device
// downloads only the chunk that changed.
import { test, eq, ok } from './t.js?v=20261230043001';
import * as S from '../js/engine/store.js?v=20261230043001';
import * as A from '../js/engine/account.js?v=20261230043001';
import * as Ch from '../js/engine/chunks.js?v=20261230043001';
import { V2 } from './fixtures.js?v=20261230043001';

function fakeFirestore() {
  const docs = new Map(), log = { reads: [], writes: [] }, put = (p, d) => { log.writes.push(p); docs.set(p, JSON.parse(JSON.stringify(d))); };
  const F = {
    doc: (db, ...p) => ({ path: p.join('/'), id: p.at(-1) }),
    collection: (db, ...p) => ({ path: p.join('/') }),
    getDoc: async r => { log.reads.push(r.path); const d = docs.get(r.path); return { exists: () => !!d, data: () => d, id: r.id }; },
    getDocs: async c => {
      const out = [...docs].filter(([k]) => k.startsWith(c.path + '/') && !k.slice(c.path.length + 1).includes('/')).map(([k, v]) => ({ id: k.split('/').pop(), data: () => v, ref: { path: k } }));
      out.forEach(d => log.reads.push(d.ref.path)); return { forEach: f => out.forEach(f) };
    },
    setDoc: async (r, d) => put(r.path, d),
    writeBatch: () => { const ops = []; return { set: (r, d) => ops.push(() => put(r.path, d)), delete: r => ops.push(() => { log.writes.push('-' + r.path); docs.delete(r.path); }), commit: async () => ops.forEach(f => f()) }; },
  };
  return { fb: { db: {}, F }, docs, log };
}
const card = reps => ({ type: 2, step: 0, ivl: 10, ease: 2.5, reps, lapses: 0, dueAt: '2027-01-01T19:00:00.000Z', lastAt: new Date(Date.UTC(2026, 11, 1) + reps * 1000).toISOString() });
const many = n => Object.fromEntries(Array.from({ length: n }, (_, i) => ['r:' + String.fromCharCode(0x4e00 + 300 + i), card(3)]));

test('sync: old format is read, merged, and replaced by chunks; then only changes move', async () => {
  const uid = 'test-user', metaKey = 'fude.sync.' + uid, { fb, docs, log } = fakeFirestore();
  const saved = localStorage.getItem(metaKey);
  try {
    localStorage.removeItem(metaKey);
    A.useBackend(fb); A.acct.user = { uid, emailVerified: true };
    // This browser: 600 cards. The account, in the first format: one other card.
    S.replaceState({ ...JSON.parse(JSON.stringify(V2)), cards: many(600) });
    const remote = { ...JSON.parse(JSON.stringify(V2)), cards: { 'r:雲': card(5) } }, text = JSON.stringify(remote);
    docs.set(`users/${uid}`, { n: 2, at: 111, size: text.length });
    docs.set(`users/${uid}/parts/0`, { d: text.slice(0, 500) }); docs.set(`users/${uid}/parts/1`, { d: text.slice(500) });

    await A.syncNow();
    ok(S.state.cards['r:雲'] && Object.keys(S.state.cards).length === 601, 'merged: ' + Object.keys(S.state.cards).length);
    const head = docs.get(`users/${uid}`);
    eq([head.v, head.b], [2, 4], 'new format, 4 chunks');
    ok(!docs.has(`users/${uid}/parts/0`) && !docs.has(`users/${uid}/parts/1`), 'old pieces deleted');
    eq(Ch.join(Object.fromEntries(Ch.docIds(head.b).map(id => [id, docs.get(`users/${uid}/parts/${id}`).d]))).cards, S.state.cards, 'cloud copy matches');

    // One review here: one chunk and the head are written.
    log.writes.length = 0;
    S.state.cards['r:雲'] = card(6); S.save();
    localStorage.setItem(metaKey, JSON.stringify({ ...JSON.parse(localStorage.getItem(metaKey)), dirty: true }));
    await A.syncNow();
    eq(log.writes.length, 2, 'writes: ' + log.writes);
    ok(log.writes.includes(`users/${uid}`), 'head written');

    // Another device changes one card: only that chunk is read here.
    const h = docs.get(`users/${uid}`), id = Object.keys(h.h).find(k => k !== 'm' && JSON.parse(docs.get(`users/${uid}/parts/${k}`).d).cards?.['r:雲']);
    const d = JSON.parse(docs.get(`users/${uid}/parts/${id}`).d); d.cards['r:雲'] = card(9);
    const t = JSON.stringify(d); docs.set(`users/${uid}/parts/${id}`, { d: t });
    docs.set(`users/${uid}`, { ...h, at: h.at + 1, h: { ...h.h, [id]: Ch.hash(t) } });
    log.reads.length = 0;
    await A.syncNow();
    eq(log.reads, [`users/${uid}`, `users/${uid}/parts/${id}`], 'reads');
    eq(S.state.cards['r:雲'].reps, 9, 'the other device\'s review arrived');
    eq(Object.keys(S.state.cards).length, 601, 'nothing else changed');
  } finally {
    A.acct.user = null; saved == null ? localStorage.removeItem(metaKey) : localStorage.setItem(metaKey, saved);
  }
}, { browser: true });

test('voyage sync merges completed stops, scores, picture attempts and kana practice', () => {
 const local={voyage:{lang:'tr',stops:{gate:{tries:3,best:2}},exams:{N50:{best:24,started:10}},pictures:{0:{tries:2,streak:1}}}};
 const remote={voyage:{lang:'hi',stops:{gate:{tries:2,best:3},rail:{tries:1,best:1}},exams:{N50:{best:21,started:12}},pictures:{0:{tries:4,streak:2}}},kanaWriting:{あ:{tries:3,right:2}}};
 const joined=S.mergeStates(local,remote);
 eq(joined.voyage.stops.gate.best,3);eq(joined.voyage.stops.rail.best,1);
 eq(joined.voyage.exams.N50.best,24);eq(joined.voyage.exams.N50.started,12);
 eq(joined.voyage.pictures[0].streak,2);eq(joined.kanaWriting.あ.right,2);
 ok(!('lang' in joined.voyage));eq(local.voyage.lang,'tr');eq(remote.voyage.lang,'hi');
 eq(local.voyage.stops.gate.best,2);
 ok(S.hasProgress(remote));
});

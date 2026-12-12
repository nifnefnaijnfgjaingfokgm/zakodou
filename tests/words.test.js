// Phase 1: word cards come after their kanji, kana come first while the starter is on, and a daily time
// budget sets how many new cards there are. Uses a tiny made-up word list, so no data files are needed.
import { test, eq, ok } from './t.js?v=20261211203536';
import * as S from '../js/engine/store.js?v=20261211203536';

const K = [{ c: '日', m: ['day'] }, { c: '本', m: ['book'] }, { c: '人', m: ['person'] }];
const W = [{ i: 1, w: '日本', r: 'にほん', g: ['Japan'], k: '日本', n: 1 }, { i: 2, w: 'これ', r: 'これ', g: ['this'], k: '', n: 2 }, { i: 3, w: '人', r: 'ひと', g: ['person'], k: '人', n: 3 }];
const saved = {};
function setup(settings = {}, cards = {}) {
  for (const k of ['kanji', 'by', 'words', 'word', 'sets']) if (!(k in saved)) saved[k] = S.data[k];
  S.data.kanji = K; S.data.by = new Map(K.map(k => [k.c, k]));
  S.data.sets = [{ id: 'test', kanji: K }]; S.data.words = W; S.data.word = new Map(W.map(w => ['word:' + w.i, w]));
  S.replaceState({ v: S.SCHEMA, cards, settings: { studySets: ['test'], newPerDay: 20, ...settings } });
}
function restore() { Object.assign(S.data, saved); }
const learnt = { type: 2, step: 0, ivl: 30, ease: 2.5, reps: 5, lapses: 0, dueAt: '2099-01-01T00:00:00.000Z' };

test('a word waits until all its kanji are past their first steps', () => {
  setup();
  eq(S.readyWords().map(w => w.i), [2], 'only the kana word is ready at first');
  setup({}, { 'r:日': { ...learnt } });
  eq(S.readyWords().map(w => w.i), [2], '日本 still waits for 本');
  setup({}, { 'r:日': { ...learnt }, 'r:本': { ...learnt } });
  eq(S.readyWords().map(w => w.i), [1, 2], '日本 is ready once both kanji are');
  setup({ }, {}); S.state.learned = { 人: Date.now() };
  ok(S.readyWords().some(w => w.i === 3), 'a kanji marked as learned counts as ready');
  restore();
});

test('new cards: kanji and words take turns', () => {
  setup();
  const neu = S.queue().neu;
  eq(neu.slice(0, 3), ['r:日', 'r:word:2', 'r:本'], 'kanji, word, kanji');
  setup({ words: false });
  ok(!S.queue().neu.some(id => id.includes('word:')), 'no words when word cards are off');
  restore();
});

test('kana come first while the kana starter is on', () => {
  setup({ kana: true });
  const neu = S.queue().neu;
  eq(neu[0], 'r:kana:あ', 'first new card'); ok(neu.slice(0, 20).every(id => id.startsWith('r:kana:')), 'the first 20 are kana');
  eq(S.itemStatus('kana:あ'), 'new');
  restore();
});

test('a daily time budget sets the number of new cards', () => {
  setup({ minutes: 10, newPerDay: 0 });
  // No answers yet: 40 s a new card, so 10 minutes = 15 new cards (only 5 exist here).
  eq(S.queue().byTime, 15, 'from the starting guess');
  eq(S.queue().neu.length, 4, 'every new card fits (3 kanji + the kana word)');
  setup({ minutes: 0, newPerDay: 2 });
  eq(S.queue().byTime, null, 'no budget: the new-card limit is used'); eq(S.queue().neu.length, 2);
  restore();
});

test('answer times come from the review log once there are enough', () => {
  const log = [];
  for (let i = 0; i < 12; i++) log.push(['2026-12-01T10:00:00.000Z', 3, 5, 2, 6000]);
  setup({ minutes: 5 }, { 'r:日': { ...learnt, log } });
  eq(S.answerTimes().review, 6, '6 s a review');
  ok(/Your pace/.test(S.paceText()), 'the settings text says it is your pace');
  restore();
});

test('a word also waits for its JLPT level: only levels up to your hardest study set', () => {
  setup();
  const saveSets = S.data.sets;
  const W2 = [{ i: 10, w: 'これ', r: 'これ', g: ['this'], k: '', n: 1, l: 'N5' }, { i: 11, w: 'あやふや', r: 'あやふや', g: ['vague'], k: '', n: 2, l: 'N1' }];
  S.data.words = W2; S.data.word = new Map(W2.map(w => ['word:' + w.i, w]));
  S.data.sets = [{ id: 'N5-1', lv: 'N5', kanji: K }, { id: 'N1-1', lv: 'N1', kanji: [] }];
  S.replaceState({ v: S.SCHEMA, cards: {}, settings: { studySets: ['N5-1'], newPerDay: 20 } });
  eq(S.readyWords().map(w => w.i), [10], 'studying N5: the N1 word waits');
  S.state.settings.studySets = ['N5-1', 'N1-1'];
  eq(S.readyWords().map(w => w.i), [10, 11], 'with an N1 set, it comes');
  S.data.sets = saveSets; restore();
});

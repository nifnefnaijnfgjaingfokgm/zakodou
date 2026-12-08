// Phase 2: the reader's word splitting, scoring and furigana, and words saved from it. Uses a tiny made-up
// dictionary (the real one is data/dict.json), so it runs anywhere.
import { test, eq, ok } from './t.js?v=20261208000706';
import * as R from '../js/reader.js?v=20261208000706';
import * as S from '../js/store.js?v=20261208000706';

const D = R.makeDict([
  [1, '私|わたし', 'わたし', 'I; me', 'pronoun', ''],
  [2, 'は', 'は', 'topic', 'particle', ''],
  [3, '食べる|たべる', 'たべる', 'to eat', 'verb', 'v1'],
  [4, '行く|いく', 'いく', 'to go', 'verb', 'v5k-s'],
  [5, '行う|おこなう', 'おこなう', 'to carry out', 'verb', 'v5u'],
  [6, '日本', 'にほん', 'Japan', 'noun', ''],
  [7, '日本語', 'にほんご', 'Japanese', 'noun', ''],
  [8, 'を', 'を', 'object', 'particle', ''],
  [9, '綿|わた', 'わた', 'cotton', 'noun', ''],
  [10, 'し', 'し', 'and', 'particle', ''],
  [11, '高い|たかい', 'たかい', 'high', 'い-adjective', 'adj-i'],
  [12, 'です', 'です', 'is', 'auxiliary', ''],
  [13, '本', 'ほん', 'book', 'noun', ''],
]);
const words = text => R.tokenize(D, text).map(t => t.entry ? `${t.t}=${t.entry.i}` : t.t).join(' ');

test('reader: endings are undone (食べられなかった → 食べる)', () => {
  const forms = R.deinflect('食べられなかった').map(c => c.s);
  ok(forms.includes('食べる'), forms.join(', '));
  eq(R.lookup(D, '食べました').entry.i, 3, 'polite past');
  eq(R.lookup(D, '高かった').entry.i, 11, 'adjective past');
  eq(R.lookup(D, '行って').entry.i, 4, '行って is 行く, not 行う');
  eq(R.lookup(D, '行きます').entry.i, 4);
});

test('reader: text splits into words, longest and likeliest first', () => {
  eq(words('私は日本語を食べた。'), '私=1 は=2 日本語=7 を=8 食べた=3 。');
  eq(words('わたしは本'), 'わたし=1 は=2 本=13', 'わたし is 私, not わた + し');
  eq(R.tokenize(D, 'abc 日本').map(t => t.t), ['abc ', '日本'], 'other text is kept as it is');
});

test('reader: score counts words you know, not particles', () => {
  const tokens = R.tokenize(D, '私は日本語を食べた。日本語を食べた。');
  const sc = R.score(tokens, e => e.i === 1);
  eq([sc.known, sc.total], [1, 5], '私 known; 日本語 ×2 and 食べる ×2 not');
  eq(sc.toLearn.map(x => [x.entry.i, x.n]), [[7, 2], [3, 2]], 'most frequent first');
  eq(sc.reach, 2, 'both needed for 95%');
});

test('reader: furigana sits over the kanji only', () => {
  eq(R.rubyParts('食べた', '食べる', 'たべる'), [['食', 'た'], ['べた', '']]);
  eq(R.rubyParts('日本語', '日本語', 'にほんご'), [['日本語', 'にほんご']]);
  eq(R.rubyParts('わたし', 'わたし', 'わたし'), [['わたし', '']]);
  eq(R.sentenceAt('一つ目。二つ目の文です。三', 6), '二つ目の文です。');
});

test('reader: a saved word becomes a card with its sentence; "I know this" and look-ups', () => {
  const saved = { words: S.data.words, word: S.data.word, sets: S.data.sets };
  S.data.words = []; S.data.word = new Map(); S.data.sets = [{ id: 'none', kanji: [] }];
  S.replaceState({ v: S.SCHEMA, cards: {}, settings: {} });
  S.saveWord({ i: 6, w: '日本', r: 'にほん', g: 'Japan', p: 'noun' }, '日本へ行く。');
  const w = S.wordOf('word:6');
  eq([w.w, w.r, w.g, w.s, w.k], ['日本', 'にほん', ['Japan'], '日本へ行く。', '日本']);
  ok(S.cardOf('r:word:6').pri, 'marked to come next'); eq(S.queue().neu[0], 'r:word:6', 'first of the new cards');
  S.knowWord('word:7'); ok(S.knowsWord({ i: 7, w: '日本語' }), 'marked as known'); eq(S.itemStatus('word:7'), 'known');
  // A word in review, due in 10 days: looking it up brings it back today.
  S.state.cards['r:word:13'] = { type: 2, step: 0, ivl: 20, ease: 2.5, reps: 4, lapses: 0, dueAt: new Date(Date.now() + 10 * 864e5).toISOString() };
  ok(S.lookedUp('word:13'), 'brought forward'); ok(new Date(S.cardOf('r:word:13').dueAt) <= new Date(), 'due now');
  ok(!S.lookedUp('word:13'), 'only once'); ok(!S.lookedUp('word:99'), 'no card: nothing happens');
  const m = S.mergeStates({ saved: { 'word:1': { w: 'a' } } }, { saved: { 'word:2': { w: 'b' } } });
  eq(Object.keys(m.saved).sort(), ['word:1', 'word:2'], 'saved words merge across devices');
  Object.assign(S.data, saved);
});

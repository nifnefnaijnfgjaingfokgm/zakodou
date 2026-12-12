// Phase 2: the reader's word splitting, scoring and furigana, and words saved from it. Uses a tiny made-up
// dictionary (the real one is data/dict.json), so it runs anywhere.
import { test, eq, ok } from './t.js?v=20261211203536';
import * as R from '../course/ja/reader.js?v=20261211203536';
import * as S from '../js/engine/store.js?v=20261211203536';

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
  // The written negative ず (食べずに, 行かず, せず)
  ok(R.deinflect('食べず').some(c => c.s === '食べる'), 'ichidan ず');
  ok(R.deinflect('行かず').some(c => c.s === '行く'), 'godan ず');
  ok(R.deinflect('せず').some(c => c.s === 'する'), 'せず');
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
  eq(R.rubyParts('雨が降って', '雨が降る', 'あめがふる'), [['雨', 'あめ'], ['が', ''], ['降', 'ふ'], ['って', '']], 'kana inside a word');
  eq(R.rubyParts('乗り場', '乗り場', 'のりば'), [['乗', 'の'], ['り', ''], ['場', 'ば']]);
  // 来る: the kanji's reading changes with the form
  const ku = t => R.rubyParts(t, '来る', 'くる')[0][1];
  eq(['来る', '来れば', '来た', '来て', '来ます', '来たい', '来よう', '来ない', '来い', '来られる', '来なさい'].map(ku), ['く', 'く', 'き', 'き', 'き', 'き', 'こ', 'こ', 'こ', 'こ', 'き']);
  eq(R.rubyParts('出来ない', '出来る', 'できる'), [['出来', 'でき'], ['ない', '']], '出来る is not 来る');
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

test('reader: numbers and counters are read together, with the sound changes', () => {
  const cases = {
    一分: 'いっぷん', 三分: 'さんぷん', 四分: 'よんぷん', 十分: 'じゅっぷん', 十五分: 'じゅうごふん', 二十分: 'にじゅっぷん', 何分: 'なんぷん',
    一本: 'いっぽん', 三本: 'さんぼん', 六本: 'ろっぽん', 何本: 'なんぼん', 十個: 'じゅっこ', 八個: 'はっこ', 三階: 'さんがい', 一階: 'いっかい',
    四時: 'よじ', 七時: 'しちじ', 九時: 'くじ', 十一時: 'じゅういちじ', 四時間: 'よじかん', 一人: 'ひとり', 二人: 'ふたり', 四人: 'よにん', 十人: 'じゅうにん',
    一日: 'いちにち', 三日: 'みっか', 十四日: 'じゅうよっか', 二十日: 'はつか', 四月: 'しがつ', 九月: 'くがつ', 十二月: 'じゅうにがつ', 四年: 'よねん',
    六時: 'ろくじ', 一年: 'いちねん', 八月: 'はちがつ', 一歳: 'いっさい', 二十歳: 'はたち', 三百円: 'さんびゃくえん', 千円: 'せんえん', 一万円: 'いちまんえん', 一週間: 'いっしゅうかん', 六ヶ月: 'ろっかげつ',
  };
  const got = Object.fromEntries(Object.keys(cases).map(k => { const m = k.match(/^([一二三四五六七八九十百千万]+|何)(.+)$/); return [k, R.counterReading(m[1], m[2])]; }));
  eq(got, cases);
  eq(R.counterReading('十三', '月'), null, 'no 13th month');
});

// Anki and CSV: reading the first field of each note, matching it to kanji and words, and writing CSV safely.
import { test, eq } from './t.js?v=20261210175746';
import { fronts, match, toCSV, toAnki } from '../js/engine/anki.js?v=20261210175746';

test('anki: first fields of a plain-text export, with headers, HTML and bracket furigana removed', () => {
  const text = '#separator:tab\n#html:true\n日本[にほん]\tJapan\ttag\n<b>人</b>\tperson\n\nこれ\tthis\n';
  eq(fronts(text), ['日本', '人', 'これ']);
  eq(fronts('Front,Back\n"本",book\n"Hello, ""x""",y\n'), ['本', 'Hello,"x"']);
});
test('anki: a single kanji is a kanji, a known word is a word, and the rest is unknown', () => {
  const by = new Map([['人', {}], ['日', {}]]), words = [{ i: 1, w: '日本', r: 'にほん' }, { i: 3, w: '人', r: 'ひと' }];
  const m = match(['人', '日本', 'にほん', 'xyz', '人'], by, words);
  eq(m.kanji, ['人']); eq(m.words.map(w => w.i), [1]); eq(m.unknown, ['xyz']);
});
test('anki: CSV quotes commas and quotes; the Anki file has its headers and no stray tabs', () => {
  eq(toCSV([['a,b', 'say "hi"', 'word', 'N5', 'new']]).split('\r\n')[1], '"a,b","say ""hi""",word,N5,new');
  eq(toAnki([['日', 'day\tsun', 'kanji', 'N5', 'known']]).split('\n').slice(2, 4), ['#tags column:3', '日\tday sun\tzakodou kanji N5 known']);
});

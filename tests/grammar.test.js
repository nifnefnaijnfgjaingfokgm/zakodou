// Phase 3: grammar lessons and their cards.
import { test, eq, ok } from './t.js?v=20261210080226';
import { GRAMMAR, GRAMMAR_FILES, grammarBy, blankOf, plain, marked, findGrammar, addGrammar, loadGrammar } from '../course/ja/grammar.js?v=20261210080226';

// The data-file lessons are JSON files: fetched in a browser, read from disk in Node.
const loadAll = async () => {
  if (typeof window !== 'undefined') return loadGrammar();
  const { readFileSync } = await import('node:fs');
  for (const lv of GRAMMAR_FILES) addGrammar(JSON.parse(readFileSync(new URL(`../data/grammar/${lv}.json`, import.meta.url), 'utf8')));
};
import * as S from '../js/engine/store.js?v=20261210080226';

test('grammar: every point is complete, with a blank in each example', async () => {
  await loadAll();
  ok(grammarBy.has('dake') && grammarBy.get('dake').lv === 'N5', 'N5 file lessons loaded');
  ok(grammarBy.has('sonkeigo') && grammarBy.get('sonkeigo').lv === 'N4', 'N4 file lessons loaded');
  ok(GRAMMAR.some(g => g.lv === 'N3'), 'N3 lessons loaded');
  ok(GRAMMAR.some(g => g.lv === 'N2'), 'N2 lessons loaded');
  ok(GRAMMAR.some(g => g.lv === 'N1'), 'N1 lessons loaded');
  eq(grammarBy.size, GRAMMAR.length, 'ids are unique');
  for (const g of GRAMMAR) {
    ok(g.t && g.m && g.e && ['N5', 'N4', 'N3', 'N2', 'N1'].includes(g.lv), g.id + ': fields');
    ok(g.x.length >= 1, g.id + ': an example');
    for (const [ja, en] of g.x) { ok(/【[^】]+】/.test(ja), `${g.id}: blank in ${ja}`); ok(en, g.id + ': English'); }
  }
});

test('grammar: the reader finds each point in its own examples', async () => {
  await loadAll();
  const missed = [];
  for (const g of GRAMMAR) if (g.re) { new RegExp(g.re); if (!g.x.some(([ja]) => new RegExp(g.re, 'm').test(plain(ja)))) missed.push(g.id); }
  eq(missed, [], 'patterns that miss their own examples');
  const found = findGrammar('雨が降っても、行きます。食べてしまいました。').map(x => x.g.id);
  ok(found.includes('temo') && found.includes('te-shimau'), found.join(', '));
});

test('grammar: blanks, and a card for a point you study', () => {
  eq(blankOf('雨が降っ【ても】行きます。'), { q: '雨が降っ＿＿行きます。', a: ['ても'] });
  // Furigana (｜漢字《かんじ》) shows as ruby, and is left out of the plain text and the answers.
  const f = '｜彼《かれ》は【｜決《けっ》して】来ない。';
  eq(plain(f), '彼は決して来ない。');
  eq(blankOf(f).a, ['決して']);
  eq(marked(f, s => s), '<ruby>彼<rt>かれ</rt></ruby>は<b><ruby>決<rt>けっ</rt></ruby>して</b>来ない。');
  const sets = S.data.sets; S.data.sets = [{ id: 'none', kanji: [] }];
  S.replaceState({ v: S.SCHEMA, cards: {}, settings: {} });
  S.studyGrammar('temo');
  eq(S.queue().neu[0], 'r:grammar:temo', 'comes next');
  eq(S.itemStatus('grammar:temo'), 'learning');
  S.studyGrammar('no-such-point'); ok(!S.cardOf('r:grammar:no-such-point'), 'unknown ids are ignored');
  S.data.sets = sets;
});

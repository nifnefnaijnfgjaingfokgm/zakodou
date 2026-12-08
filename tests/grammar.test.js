// Phase 3: grammar lessons and their cards.
import { test, eq, ok } from './t.js?v=20261208000404';
import { GRAMMAR, grammarBy, blankOf, plain, findGrammar } from '../js/grammar.js?v=20261208000404';
import * as S from '../js/store.js?v=20261208000404';

test('grammar: every point is complete, with a blank in each example', () => {
  eq(grammarBy.size, GRAMMAR.length, 'ids are unique');
  for (const g of GRAMMAR) {
    ok(g.t && g.m && g.e && ['N5', 'N4'].includes(g.lv), g.id + ': fields');
    ok(g.x.length >= 1, g.id + ': an example');
    for (const [ja, en] of g.x) { ok(/【[^】]+】/.test(ja), `${g.id}: blank in ${ja}`); ok(en, g.id + ': English'); }
  }
});

test('grammar: the reader finds each point in its own examples', () => {
  const missed = [];
  for (const g of GRAMMAR) if (g.re) { new RegExp(g.re); if (!g.x.some(([ja]) => new RegExp(g.re, 'm').test(plain(ja)))) missed.push(g.id); }
  eq(missed, [], 'patterns that miss their own examples');
  const found = findGrammar('雨が降っても、行きます。食べてしまいました。').map(x => x.g.id);
  ok(found.includes('temo') && found.includes('te-shimau'), found.join(', '));
});

test('grammar: blanks, and a card for a point you study', () => {
  eq(blankOf('雨が降っ【ても】行きます。'), { q: '雨が降っ＿＿行きます。', a: ['ても'] });
  const sets = S.data.sets; S.data.sets = [{ id: 'none', kanji: [] }];
  S.replaceState({ v: S.SCHEMA, cards: {}, settings: {} });
  S.studyGrammar('temo');
  eq(S.queue().neu[0], 'r:grammar:temo', 'comes next');
  eq(S.itemStatus('grammar:temo'), 'learning');
  S.studyGrammar('no-such-point'); ok(!S.cardOf('r:grammar:no-such-point'), 'unknown ids are ignored');
  S.data.sets = sets;
});

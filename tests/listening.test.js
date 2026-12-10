// Phase 4: listening cards unlock once a word's reading card graduates.
import { test, eq, ok } from './t.js?v=20261210080226';
import * as S from '../js/engine/store.js?v=20261210080226';

test('listening: a word gets a listening card when its reading card graduates', () => {
  const keep = { words: S.data.words, word: S.data.word, sets: S.data.sets };
  const W = [{ i: 5, w: 'これ', r: 'これ', g: ['this'], k: '', n: 1 }];
  S.data.words = W; S.data.word = new Map(W.map(w => ['word:' + w.i, w])); S.data.sets = [{ id: 'none', kanji: [] }];
  S.replaceState({ v: S.SCHEMA, cards: {}, settings: {} });
  S.unlockListening('word:5'); ok(!S.cardOf('l:word:5'), 'not before the reading card graduates');
  S.state.cards['r:word:5'] = { type: 2, step: 0, ivl: 3, ease: 2.5, reps: 3, lapses: 0, dueAt: new Date(Date.now() + 3 * 864e5).toISOString() };
  S.unlockListening('word:5'); ok(S.cardOf('l:word:5'), 'unlocked');
  ok(new Date(S.cardOf('l:word:5').dueAt) > new Date(), 'first asked later, not straight away');
  S.unlockListening('日'); ok(!S.cardOf('l:日'), 'kanji get writing cards, not listening ones');
  S.state.settings.listening = false;
  delete S.state.cards['l:word:5']; S.unlockListening('word:5'); ok(!S.cardOf('l:word:5'), 'off in settings: none');
  Object.assign(S.data, keep);
});

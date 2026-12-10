// Upgrading saved progress: saves from every earlier version (tests/fixtures) must come through with nothing lost.
import { test, eq, ok } from './t.js?v=20261210175746';
import * as S from '../js/engine/store.js?v=20261210175746';
import * as I from '../js/engine/items.js?v=20261210175746';
import { V1, V2 } from './fixtures.js?v=20261210175746';

const copy = v => JSON.parse(JSON.stringify(v));

test('versions are read from old and new saves', () => {
  eq(S.versionOf(copy(V1)), 1, 'version 1');
  eq(S.versionOf(copy(V2)), 2, 'version 2');
  eq(S.versionOf(S.upgrade(copy(V1))), S.SCHEMA, 'upgraded');
  eq(S.versionOf(null), S.SCHEMA, 'new learner');
});

for (const [name, raw] of [['version 1', V1], ['version 2', V2]]) {
  test(`a ${name} save upgrades with nothing lost`, () => {
    const before = copy(raw);
    S.replaceState(copy(raw));
    const s = S.state;
    eq(s.v, S.SCHEMA, 'format version');
    eq(Object.keys(s.cards).sort(), Object.keys(before.cards).sort(), 'every card is kept');
    for (const [id, c] of Object.entries(before.cards)) for (const k of ['type', 'ivl', 'reps', 'lapses', 'dueAt']) if (k in c) eq(s.cards[id][k], c[k], `${id}.${k}`);
    for (const f of ['days', 'hist', 'learned', 'notes', 'marks']) eq(s[f], before[f] || {}, f);
    eq(s.quiz, before.quiz, 'quiz score');
    eq(s.challenge.log.length, before.challenge.log.length, 'challenge log');
    eq(s.settings.newPerDay, before.settings.newPerDay, 'own setting kept');
    eq(s.settings.added, before.settings.added, 'study list kept');
  });
}

test('version 1 → 2 rules: furigana becomes adaptive, reviewers keep SM-2', () => {
  S.replaceState(copy(V1));
  eq(S.state.settings.furigana, 'auto', 'furigana');
  eq(S.state.settings.srs.algo, 'sm2', 'scheduler');
  S.replaceState(copy({ ...V1, cards: {} }));
  eq(S.state.settings.srs?.algo, undefined, 'a learner with no reviews gets the default (FSRS)');
});

test('upgrading twice changes nothing more', () => {
  S.replaceState(copy(V1)); const once = JSON.stringify(S.state);
  S.replaceState(JSON.parse(once)); eq(JSON.stringify(S.state), once);
});

test('fields from a newer version are kept', () => {
  S.replaceState({ ...copy(V2), v: S.SCHEMA + 1, future: { a: 1 } });
  eq(S.state.future, { a: 1 }); eq(S.state.v, S.SCHEMA + 1);
});

test('merging two copies keeps the newest of each card', () => {
  const a = S.upgrade(copy(V2)), b = S.upgrade(copy(V2));
  b.cards['r:日'] = { ...b.cards['r:日'], reps: 9, lastAt: '2026-12-01T10:00:00.000Z' };
  b.cards['r:新'] = { type: 0, step: 0, ivl: 0, ease: 0, reps: 0, lapses: 0, dueAt: '2026-12-01T10:00:00.000Z' };
  const m = S.mergeStates(a, b);
  eq(m.cards['r:日'].reps, 9, 'newer card wins'); ok(m.cards['r:新'], 'card only in one copy is kept');
  eq(Object.keys(m.cards).length, Object.keys(a.cards).length + 1);
});

test('item and card ids', () => {
  eq(I.parseCard('r:日'), { skill: 'reading', item: '日', type: 'kanji', key: '日' });
  eq(I.parseCard('l:word:食べる'), { skill: 'listening', item: 'word:食べる', type: 'word', key: '食べる' });
  eq(I.cardId(I.itemId('grammar', 'ても'), 'speaking'), 's:grammar:ても');
  eq(I.cardId('日', 'w'), 'w:日');
  eq(I.sibling('r:日', 'writing'), 'w:日');
  eq(I.parseCard('x:日'), null); eq(I.parseCard('日'), null);
  // Every card id in old saves is a valid kanji card id.
  for (const id of Object.keys(V1.cards)) eq(I.parseCard(id).type, 'kanji', id);
});

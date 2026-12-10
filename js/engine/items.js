// The item model. Everything you can study is an item: a kana, a kanji, a word or a grammar point.
// Each item has one memory card per skill you practice it in, scheduled on its own.
//
// Item ids:  "日" for a kanji (a bare kanji, as the site has always used), otherwise "type:key",
//            e.g. "word:食べる", "kana:あ", "grammar:ても".
// Card ids:  "<skill letter>:<item id>", e.g. "r:日" (read 日), "w:日" (write 日), "l:word:食べる".
// Words also have cloze cards (c: the word missing from a sentence), production cards (p: from the meaning, type the
// word, then pick its spelling) and audio-only cards (a: hear a sentence with the word, with no text).
// Kanji cards keep the ids they always had, so saved progress needs no renaming.
export const TYPES = ['kana', 'kanji', 'word', 'grammar'];
export const SKILLS = { r: 'reading', w: 'writing', l: 'listening', s: 'speaking', c: 'cloze', p: 'production', a: 'audio' };
const LETTER = Object.fromEntries(Object.entries(SKILLS).map(([k, v]) => [v, k]));

/** The id of an item. */
export const itemId = (type, key) => (type === 'kanji' ? key : `${type}:${key}`);
/** { type, key } of an item id. */
export function parseItem(id) {
  const i = id.indexOf(':');
  if (i > 0 && TYPES.includes(id.slice(0, i))) return { type: id.slice(0, i), key: id.slice(i + 1) };
  return { type: 'kanji', key: id };
}
/** The id of an item's card for one skill ('reading' or 'r'). */
export const cardId = (item, skill) => `${LETTER[skill] || skill}:${item}`;
/** { skill, item, type, key } of a card id, or null if it isn't one. */
export function parseCard(id) {
  const m = /^([a-z]):(.+)$/.exec(id || '');
  if (!m || !SKILLS[m[1]]) return null;
  return { skill: SKILLS[m[1]], item: m[2], ...parseItem(m[2]) };
}
/** The same item's card for another skill. */
export const sibling = (id, skill) => cardId(parseCard(id).item, skill);

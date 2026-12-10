// Japanese text helpers the engine asks the course for: typing kana, showing readings, pitch accent, and the
// near-miss readings that make good wrong answers. Nothing here keeps state; WanaKana is a global (lib/).
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

/** Turn a text box into a kana box, like WaniKani: romaji becomes kana as you type (nn → ん, a lone n waits
 *  for the next letter). Typing with a Japanese keyboard still works as usual. */
export function kanaInput(el) {
  if (!el || el.dataset.kana) return el;
  try { wanakana.bind(el, { IMEMode: true }); el.dataset.kana = '1'; el.setAttribute('lang', 'ja'); el.placeholder = 'Type the reading: romaji turns into kana'; } catch (e) { console.error(e); }
  return el;
}
/** Typed romaji to hiragana, the way a Japanese keyboard does it: nn or n' for ん (kinnnenn = きんねん),
 *  doubled consonants for っ, x or l for small kana (xtu = っ), - for ー. A lone n at the end becomes ん,
 *  like pressing Enter. Kana typed with a Japanese keyboard pass straight through. */
export function typedKana(s) {
  const t = s.toLowerCase().replace(/\s/g, '').replace(/-/g, 'ー').replace(/tch/g, 'cch').replace(/m(?=[bp])/g, 'n');
  return wanakana.toHiragana(t, { IMEMode: true }).replace(/n$/, 'ん').replace(/[ァ-ヶ]/g, ch => wanakana.toHiragana(ch));
}
/** Kun'yomi as shown everywhere: okurigana in brackets (ひと.つ → ひと(つ)), and a dash for prefix/suffix readings. */
export const kunText = r => { const s = String(r); const i = s.indexOf('.'); return i < 0 ? s : `${s.slice(0, i)}(${s.slice(i + 1).replace(/-$/, '')})${s.endsWith('-') ? '-' : ''}`; };
/** Katakana to hiragana (on'yomi are written in katakana). */
export const hira = r => String(r).replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
/** Kanji (and 々) in a piece of text. */
export const CHAR_RE = /[㐀-鿿豈-﫿\u{20000}-\u{2ffff}々]/u;
/** The morae of a kana reading: small ゃゅょ etc. join the sound before them. */
export const morae = r => String(r).match(/.[ゃゅょぁぃぅぇぉャュョァィゥェォヮゎ]?/g) || [];
/** Is mora i high in a word with accent a (Tokyo): 0 flat (heiban), 1 high first, n falls after mora n. */
export const isHigh = (a, i) => a === 0 ? i > 0 : a === 1 ? i === 0 : i > 0 && i < a;
/** The name of an accent pattern. */
export const accentName = (a, n) => a === 0 ? 'flat (heiban)' : a === 1 ? 'high first, then falls (atamadaka)' : a >= n ? 'falls after the word (odaka)' : `falls after mora ${a} (nakadaka)`;
/**
 * A reading with its pitch drawn over it (Tokyo pitch accent): a line over the high morae and a drop after the
 * accented one. a = 0: low then high, with no drop (heiban); 1: high then low; n: low, high up to mora n, then low.
 */
export function pitch(reading, a) {
  const m = morae(reading), high = i => isHigh(a, i);
  const parts = m.map((x, i) => `<span class="${high(i) ? 'h' : 'l'}${high(i) && !high(i - 1) && i ? ' up' : ''}${a && i === a - 1 ? ' dn' : ''}">${esc(x)}</span>`);
  const name = accentName(a, m.length);
  return `<span class="pitch" lang="ja" title="Pitch: ${name}" aria-label="${esc(reading)}, pitch ${name}">${parts.join('')}</span>`;
}

export const VOICE = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
const UNVOICE = Object.fromEntries(Object.entries(VOICE).map(([a, b]) => [b, a]));
/** Readings that are easy to mistake for r: a long vowel or small っ added or dropped, a sound voiced or not. */
export function nearMisses(r) {
  const out = new Set(), at = (i, s) => out.add(r.slice(0, i) + s + r.slice(i + 1));
  for (let i = 0; i < r.length; i++) {
    const ch = r[i], next = r[i + 1];
    if (ch === 'う' && i > 0 && /[おこそとのほもよろごぞどぼぽょ]/.test(r[i - 1])) at(i, '');
    if (ch === 'い' && i > 0 && /[えけせてねへめれげぜでべぺ]/.test(r[i - 1])) at(i, '');
    if (/[おこそとのほもよろごぞどぼぽょ]/.test(ch) && next !== 'う') at(i, ch + 'う');
    if (ch === 'っ') at(i, '');
    if (i > 0 && /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(ch) && r[i - 1] !== 'っ' && r[i - 1] !== 'ん') at(i, 'っ' + ch);
    if (VOICE[ch]) at(i, VOICE[ch]);
    if (UNVOICE[ch]) at(i, UNVOICE[ch]);
    if (/[ゃゅょ]/.test(ch)) at(i, { ゃ: 'や', ゅ: 'ゆ', ょ: 'よ' }[ch]);
  }
  out.delete(r);
  return [...out];
}
/**
 * What kind of slip a wrong reading is, compared with the right one, for the Insights page:
 * 'long vowel', 'small っ', 'voicing' (か/が), 'small ゃゅょ', 'ん', or null when it's a different reading altogether.
 */
export function slipKind(right, wrong) {
  right = hira(right); wrong = hira(wrong);
  if (!right || !wrong || right === wrong) return null;
  const strip = (s, re) => s.replace(re, '');
  const LONG = /(?<=[おこそとのほもよろごぞどぼぽょ])う|(?<=[えけせてねへめれげぜでべぺ])い|ー/g;
  if (strip(right, LONG) === strip(wrong, LONG)) return 'long vowel';
  if (strip(right, /っ/g) === strip(wrong, /っ/g)) return 'small っ';
  const unv = s => [...s].map(c => UNVOICE[c] || ({ ぱ: 'は', ぴ: 'ひ', ぷ: 'ふ', ぺ: 'へ', ぽ: 'ほ' })[c] || c).join('');
  if (unv(right) === unv(wrong)) return 'voicing';
  const big = s => s.replace(/[ゃゅょ]/g, c => ({ ゃ: 'や', ゅ: 'ゆ', ょ: 'よ' })[c]);
  if (big(right) === big(wrong)) return 'small ゃゅょ';
  if (strip(right, /ん/g) === strip(wrong, /ん/g)) return 'ん';
  return null;
}

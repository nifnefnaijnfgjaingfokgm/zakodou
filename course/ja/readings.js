// What a word's reading is made of, for Insights (loaded only by that page, through the manifest's "insights").
import { hira, CHAR_RE, VOICE } from './text.js?v=20261210181840';

const HALF = { は: 'ぱ', ひ: 'ぴ', ふ: 'ぷ', へ: 'ぺ', ほ: 'ぽ' };
/** The ways a kanji's reading can sound inside a word: as listed, voiced (rendaku: かみ → がみ, ほう → ぽう), and with
 *  its last kana doubled into っ (がく → がっ, いち → いっ). Kun readings drop their okurigana (た.べる → た). */
function forms(k) {
  const out = [];
  const add = (r, type) => {
    if (!r) return;
    const v = new Set([r]);
    if (VOICE[r[0]]) v.add(VOICE[r[0]] + r.slice(1));
    if (HALF[r[0]]) v.add(HALF[r[0]] + r.slice(1));
    if (r.length > 1 && 'つちくき'.includes(r.at(-1))) v.add(r.slice(0, -1) + 'っ');
    for (const x of [...v]) if (VOICE[x[0]] || HALF[x[0]]) { /* both changes at once (はつ → ぱっ) */ if (x.length > 1 && 'つちくき'.includes(x.at(-1))) v.add(x.slice(0, -1) + 'っ'); }
    for (const x of v) out.push([x, type, r]);
  };
  for (const r of k.on || []) add(hira(r), 'on');
  for (const r of k.kun || []) { const s = r.replace(/-/g, ''), stem = s.split('.')[0]; add(stem, 'kun'); if (s.includes('.')) add(s.replace('.', ''), 'kun'); }
  return out.sort((a, b) => b[0].length - a[0].length);
}
/**
 * How each kanji in a word is read: [{ c, r (as it sounds here), base (as listed), type: 'on' | 'kun' | 'special' }].
 * u is the word's furigana: [[written, reading], …]; by maps a kanji to its entry (with on and kun).
 * A run of kanji whose reading can't be split among them (今日 きょう, 大人 おとな) is 'special' (jukujikun).
 */
export function readingParts(u, by) {
  const out = [];
  for (const [w, r] of u || []) {
    const ks = [...w].filter(ch => CHAR_RE.test(ch) && ch !== '々');
    if (!ks.length || !r) continue;
    const chars = [...w], reading = hira(r);
    // Split the reading across the written characters: kanji take one of their forms, kana match themselves, 々 repeats.
    const go = (i, j, acc) => {
      if (i === chars.length) return j === reading.length ? acc : null;
      const ch = chars[i];
      if (!CHAR_RE.test(ch)) return reading.startsWith(hira(ch), j) ? go(i + 1, j + hira(ch).length, acc) : null;
      const k = ch === '々' ? by.get(chars[i - 1]) : by.get(ch);
      for (const [f, type, base] of k ? forms(k) : []) if (reading.startsWith(f, j)) { const got = go(i + 1, j + f.length, [...acc, { c: ch === '々' ? chars[i - 1] : ch, r: f, base, type }]); if (got) return got; }
      return null;
    };
    const parts = go(0, 0, []);
    if (parts) out.push(...parts); else for (const c of ks) out.push({ c, r: '', base: '', type: 'special' });
  }
  return out;
}
/** Sound features of a reading that often trip learners up. */
export function soundFeatures(r) {
  const h = hira(r), f = [];
  if (/[ぁ-ゖ][うい]|ー|(.)\1/.test(h) && /(?:[おこそとのほもよろごぞどぼぽょ]う|[えけせてねへめれげぜでべぺ]い|ー|([あいうえお])\1)/.test(h)) f.push(['long', 'long vowels (おう, えい, ー)']);
  if (h.includes('っ')) f.push(['tsu', 'a small っ']);
  if (/[ゃゅょ]/.test(h)) f.push(['yoon', 'small ゃ ゅ ょ']);
  if (/[がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽ]/.test(h)) f.push(['voiced', 'voiced sounds (゛ ゜)']);
  if (h.includes('ん')) f.push(['n', 'ん']);
  return f;
}

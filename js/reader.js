// The reader's text tools: split Japanese text into dictionary words (longest match first, undoing verb and
// adjective endings), and score a text by how many of its words you know. No page code here, so it can be tested.
// The dictionary is data/dict.json (built by tools/build_dict.py), loaded only when the reader opens.

/* ---------- De-inflection ----------
   Each rule turns an ending back into a dictionary ending: [ending, replacement, types it applies to, type of the result].
   Types: v1 (食べる), v5 (書く), v5ks (行く), vk (来る), vs (する), adj (高い), and "any" for the text as written.
   Rules chain, so 食べられなかった → 食べられない → 食べられる → 食べる. */
const V5 = [['く', 'き', 'か', 'け', 'こ'], ['ぐ', 'ぎ', 'が', 'げ', 'ご'], ['す', 'し', 'さ', 'せ', 'そ'], ['つ', 'ち', 'た', 'て', 'と'], ['ぬ', 'に', 'な', 'ね', 'の'],
  ['ぶ', 'び', 'ば', 'べ', 'ぼ'], ['む', 'み', 'ま', 'め', 'も'], ['る', 'り', 'ら', 'れ', 'ろ'], ['う', 'い', 'わ', 'え', 'お']];
const PAST5 = { く: ['いた', 'いて'], ぐ: ['いだ', 'いで'], す: ['した', 'して'], つ: ['った', 'って'], る: ['った', 'って'], う: ['った', 'って'], ぬ: ['んだ', 'んで'], ぶ: ['んだ', 'んで'], む: ['んだ', 'んで'] };
const POLITE = ['ます', 'ました', 'ません', 'ませんでした', 'ましょう', 'まして'];
const ANY = ['any'], VERB_IN = ['any', 'v1'];
export const RULES = [
  // 行く: 行った, 行って (before the godan rules, which would make them 行う)
  ['った', 'く', ANY, 'v5ks'], ['って', 'く', ANY, 'v5ks'],
  // です and だ
  ['でした', 'です', ANY, 'cop'], ['でしょう', 'です', ANY, 'cop'], ['だった', 'だ', ANY, 'cop'], ['だろう', 'だ', ANY, 'cop'], ['ではない', 'だ', ANY, 'cop'], ['じゃない', 'だ', ANY, 'cop'],
  // い-adjectives (and the ない / たい forms, which end like them)
  ['かった', 'い', ['any', 'adj'], 'adj'], ['くて', 'い', ['any', 'adj'], 'adj'], ['く', 'い', ['any', 'adj'], 'adj'], ['ければ', 'い', ['any', 'adj'], 'adj'],
  ['さ', 'い', ANY, 'adj'], ['そう', 'い', ANY, 'adj'], ['くない', 'い', ['any', 'adj'], 'adj'],
  // ichidan verbs
  ['た', 'る', ANY, 'v1'], ['て', 'る', ANY, 'v1'], ['ない', 'る', ['any', 'adj'], 'v1'], ['たい', 'る', ['any', 'adj'], 'v1'], ['よう', 'る', ANY, 'v1'],
  ['れば', 'る', ANY, 'v1'], ['られる', 'る', VERB_IN, 'v1'], ['させる', 'る', VERB_IN, 'v1'], ['ろ', 'る', ANY, 'v1'],
  ...POLITE.map(p => [p, 'る', ANY, 'v1']),
  // godan verbs
  ...V5.flatMap(([u, i, a, e, o]) => [
    [a + 'ない', u, ['any', 'adj'], 'v5'], [i + 'たい', u, ['any', 'adj'], 'v5'], [o + 'う', u, ANY, 'v5'], [e + 'ば', u, ANY, 'v5'],
    [a + 'れる', u, VERB_IN, 'v5'], [a + 'せる', u, VERB_IN, 'v5'], [e + 'る', u, VERB_IN, 'v5'], [e, u, ANY, 'v5'],
    ...POLITE.map(p => [i + p, u, ANY, 'v5']), ...(PAST5[u] || []).map(x => [x, u, ANY, 'v5'])]),
  // くる and する
  ['きた', 'くる', ANY, 'vk'], ['きて', 'くる', ANY, 'vk'], ['こない', 'くる', ['any', 'adj'], 'vk'], ['こよう', 'くる', ANY, 'vk'], ['これる', 'くる', VERB_IN, 'vk'], ['こられる', 'くる', VERB_IN, 'vk'],
  ...POLITE.map(p => ['き' + p, 'くる', ANY, 'vk']),
  ['来た', '来る', ANY, 'vk'], ['来て', '来る', ANY, 'vk'], ['来よう', '来る', ANY, 'vk'], ['来ない', '来る', ['any', 'adj'], 'vk'], ...POLITE.map(p => ['来' + p, '来る', ANY, 'vk']),
  ['した', 'する', ANY, 'vs'], ['して', 'する', ANY, 'vs'], ['しない', 'する', ['any', 'adj'], 'vs'], ['しよう', 'する', ANY, 'vs'], ['される', 'する', VERB_IN, 'vs'],
  ['させる', 'する', VERB_IN, 'vs'], ['できる', 'する', VERB_IN, 'vs'], ['すれば', 'する', ANY, 'vs'], ...POLITE.map(p => ['し' + p, 'する', ANY, 'vs']),
];
const byEnd = new Map();
for (const r of RULES) { const k = r[0].slice(-1); byEnd.has(k) ? byEnd.get(k).push(r) : byEnd.set(k, [r]); }

/** Every dictionary form a piece of text could come from: [{ s, type }], the text itself first. */
export function deinflect(text) {
  const out = [{ s: text, type: 'any' }], seen = new Set([text + '|any']);
  for (let i = 0; i < out.length && out.length < 60; i++) {
    const { s, type } = out[i];
    for (const [from, to, ins, res] of byEnd.get(s.at(-1)) || []) {
      if (!s.endsWith(from) || !ins.includes(type)) continue;
      const base = s.slice(0, s.length - from.length) + to;
      if (base.length < 2) continue;
      const key = base + '|' + res;
      if (!seen.has(key)) { seen.add(key); out.push({ s: base, type: res }); }
    }
  }
  // A bare verb stem (見 in 見に行く, 書き in 書き方): the masu form without ます.
  if (out.length < 60) {
    out.push({ s: text + 'る', type: 'v1' });
    for (const [u, i] of V5) if (text.endsWith(i) && text.length > 1) out.push({ s: text.slice(0, -1) + u, type: 'v5' });
  }
  return out;
}
/** The types a dictionary entry's inflection class allows. */
const TYPES = cls => cls.startsWith('v1') ? ['v1'] : cls === 'v5k-s' ? ['v5', 'v5ks'] : cls.startsWith('v5') ? ['v5'] : cls === 'vk' ? ['vk'] : cls.startsWith('vs') ? ['vs'] : cls.startsWith('adj-i') ? ['adj'] : [];

/* ---------- The dictionary ---------- */
/**
 * A dictionary from data/dict.json's entries ([id, forms, reading, gloss, pos, cls], most common first).
 * prefer: ids of words to choose when several are written the same way (the site's common-word list).
 */
export function makeDict(entries, prefer = new Set()) {
  const by = new Map(), items = entries.map(([i, forms, r, g, p, cls], n) => ({ i, forms: forms.split('|'), w: forms.split('|')[0], r, g, p, cls, rank: GRAMMAR.includes(p) ? 0 : n / entries.length, fav: prefer.has(i),
    types: ['です', 'だ'].includes(forms.split('|')[0]) ? ['cop'] : TYPES(cls) }));
  for (const e of items) for (const f of e.forms) by.has(f) ? by.get(f).push(e) : by.set(f, [e]);
  return { items, by, byId: new Map(items.map(e => [e.i, e])) };
}
// Where two common words are written the same way in kana, the one meant more often (いる "to be", not 要る).
const PREFER = new Set([1577980, 1375610, 2137720, 1579260, 1580640, 1245290]); // 居る 成る そう 昨日 人(ひと) 空(そら)
/**
 * The best entry for a piece of text, or null: words usually written this way come first, then the most common.
 * { entry, base, strong }: strong is false when the text only matches a kanji word's reading written in kana
 * (してい is 指定's reading, but in しています it's して + います), so the tokenizer tries other splits first.
 */
export function lookup(dict, text) {
  let weak = null;
  for (const c of deinflect(text)) {
    const list = (dict.by.get(c.s) || []).filter(e => c.type === 'any' || e.types.includes(c.type));
    if (!list.length) continue;
    // Entries usually written this way first (本 is "book", not 元's other spelling), then the most common.
    const main = list.filter(e => e.forms[0] === c.s), usual = main.length ? main : list.filter(() => KANJI.test(c.s));
    if (usual.length) return { entry: usual.find(e => PREFER.has(e.i)) || usual.find(e => e.fav) || usual[0], base: c.s, strong: true, alts: list };
    weak ??= { entry: list.find(e => PREFER.has(e.i)) || list.find(e => e.fav) || list[0], base: c.s, strong: false, alts: list };
  }
  return weak;
}

/* ---------- Splitting text into words ---------- */
const JA = /[぀-ヿ㐀-鿿豈-﫿々ー〆ヶ]/;
export const KANJI = /[㐀-鿿豈-﫿々]/;
const MAX = 12;
/**
 * Tokens for a text: { t: text as written, entry, base } for dictionary words, { t } for anything else
 * (punctuation, spaces, letters, and kana that match no word). Longest match first.
 */
export function tokenize(dict, text) {
  // The split with the lowest cost: each word costs 1, a little more the rarer it is, and more again if it only
  // matches a kanji word's reading written in kana (most for rare words); each character that matches nothing
  // costs 1.5. So 日本語 beats 日本 + 語, わたし (私) beats わた + し, and に + なって beats になって (担う).
  const n = text.length, best = new Array(n + 1).fill(Infinity), from = new Array(n + 1);
  best[0] = 0;
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    if (!JA.test(text[i])) { let j = i; while (j < n && !JA.test(text[j])) j++; if (best[i] < best[j]) { best[j] = best[i]; from[j] = { i, t: text.slice(i, j) }; } continue; }
    if (best[i] + 1.5 < best[i + 1]) { best[i + 1] = best[i] + 1.5; from[i + 1] = { i, t: text[i] }; }
    for (let len = 1; len <= MAX && i + len <= n && JA.test(text[i + len - 1]); len++) {
      const m = lookup(dict, text.slice(i, i + len)); if (!m) continue;
      const r = m.entry.rank, c = best[i] + 1 + r * 0.1 + (m.strong ? 0 : 0.6 + r * 1.2);
      if (c < best[i + len]) { best[i + len] = c; from[i + len] = { i, t: text.slice(i, i + len), entry: m.entry, base: m.base, alts: m.alts }; }
    }
  }
  const out = [];
  for (let j = n; j > 0; j = from[j].i) out.push(from[j]);
  out.reverse();
  // Join runs of plain text, and read a word after a number as a counter (六時: "six o'clock", not "time").
  const merged = [];
  for (const tk of out) {
    const prev = merged.at(-1);
    if (!tk.entry && prev && !prev.entry) { prev.t += tk.t; continue; }
    if (tk.entry && prev && /[0-9０-９一二三四五六七八九十百千万何]$/.test(prev.t)) {
      const ctr = tk.alts?.find(e => e.p === 'counter') || tk.alts?.find(e => e.p === 'suffix'); if (ctr) tk.entry = ctr;
    }
    merged.push({ t: tk.t, ...(tk.entry ? { entry: tk.entry, base: tk.base } : {}) });
  }
  return merged;
}

/** Grammar words (particles and the like) aren't counted in the known-words score. */
const GRAMMAR = ['particle', 'auxiliary', 'copula', 'conjunction', 'suffix', 'prefix'];
export const isGrammar = e => GRAMMAR.includes(e.p);

/**
 * How much of a text you know: { known, total, pct, toLearn: [{ entry, n }] (most frequent unknown words first),
 * reach: how many of them to learn to reach 95% }. known(entry) says whether you know a word.
 */
export function score(tokens, known) {
  const counts = new Map(); let total = 0, have = 0;
  for (const tk of tokens) {
    if (!tk.entry || isGrammar(tk.entry)) continue;
    total++;
    if (known(tk.entry)) { have++; continue; }
    const c = counts.get(tk.entry.i) || { entry: tk.entry, n: 0 }; c.n++; counts.set(tk.entry.i, c);
  }
  const toLearn = [...counts.values()].sort((a, b) => b.n - a.n);
  let reach = 0, got = have;
  while (total && got / total < 0.95 && reach < toLearn.length) got += toLearn[reach++].n;
  return { known: have, total, pct: total ? have / total : 1, toLearn, reach };
}

/** Ruby for a word as written: [[text, reading]] parts, with kana outside the kanji left bare (食べた → 食[た]べた). */
export function rubyParts(t, base, reading) {
  if (!KANJI.test(t)) return [[t, '']];
  // The part of the written text that matches the dictionary form; its reading is the entry's, minus the same ending.
  let p = 0; while (p < t.length && p < base.length && t[p] === base[p]) p++;
  let stem = t.slice(0, p), rd = reading;
  const tailB = base.slice(p);
  if (tailB && rd.endsWith(hira(tailB))) rd = rd.slice(0, rd.length - tailB.length);
  else if (tailB) return [[t, '']]; // can't line the reading up: leave it bare
  const rest = t.slice(p);
  // Kana at the ends of the stem are written as they are.
  let a = 0; while (a < stem.length && !KANJI.test(stem[a]) && hira(stem[a]) === rd[a]) a++;
  let b = 0; while (b < stem.length - a && !KANJI.test(stem.at(-1 - b)) && hira(stem.at(-1 - b)) === rd.at(-1 - b)) b++;
  const mid = stem.slice(a, stem.length - b), midR = rd.slice(a, rd.length - b);
  return [[stem.slice(0, a), ''], [mid, midR], [stem.slice(stem.length - b) + rest, '']].filter(([x]) => x);
}
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** The sentence around a position in a text (for saving a word with where you met it). */
export function sentenceAt(text, at) {
  const stop = /[。！？!?\n]/;
  let a = at; while (a > 0 && !stop.test(text[a - 1])) a--;
  let b = at; while (b < text.length && !stop.test(text[b])) b++;
  return text.slice(a, Math.min(text.length, b + 1)).trim().slice(0, 200);
}

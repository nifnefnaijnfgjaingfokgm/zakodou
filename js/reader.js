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
  // Conditional and listing forms, and spoken contractions, go back to the past or て form, then on from there:
  // 行ったら → 行った, 遊んだり → 遊んだ, 飼っちゃ → 飼って (飼ってはいけない), 読んじゃ → 読んで
  ['たら', 'た', ANY, 'any'], ['だら', 'だ', ANY, 'any'], ['たり', 'た', ANY, 'any'], ['だり', 'だ', ANY, 'any'], ['ちゃ', 'て', ANY, 'any'], ['じゃ', 'で', ANY, 'any'],
  // です and だ
  ['でした', 'です', ANY, 'cop'], ['でしょう', 'です', ANY, 'cop'], ['だった', 'だ', ANY, 'cop'], ['だろう', 'だ', ANY, 'cop'], ['ではない', 'だ', ANY, 'cop'], ['じゃない', 'だ', ANY, 'cop'],
  // い-adjectives (and the ない / たい forms, which end like them)
  ['かった', 'い', ['any', 'adj'], 'adj'], ['くて', 'い', ['any', 'adj'], 'adj'], ['く', 'い', ['any', 'adj'], 'adj'], ['ければ', 'い', ['any', 'adj'], 'adj'],
  ['さ', 'い', ANY, 'adj'], ['そう', 'い', ANY, 'adj'], ['くない', 'い', ['any', 'adj'], 'adj'],
  // ichidan verbs
  ['た', 'る', ANY, 'v1'], ['て', 'る', ANY, 'v1'], ['ない', 'る', ['any', 'adj'], 'v1'], ['たい', 'る', ['any', 'adj'], 'v1'], ['よう', 'る', ANY, 'v1'],
  ['れば', 'る', ANY, 'v1'], ['ず', 'る', ANY, 'v1'], ['られる', 'る', VERB_IN, 'v1'], ['させる', 'る', VERB_IN, 'v1'], ['ろ', 'る', ANY, 'v1'],
  ...POLITE.map(p => [p, 'る', ANY, 'v1']),
  // godan verbs
  ...V5.flatMap(([u, i, a, e, o]) => [
    [a + 'ない', u, ['any', 'adj'], 'v5'], [a + 'ず', u, ANY, 'v5'], [i + 'たい', u, ['any', 'adj'], 'v5'], [o + 'う', u, ANY, 'v5'], [e + 'ば', u, ANY, 'v5'],
    [a + 'れる', u, VERB_IN, 'v5'], [a + 'せる', u, VERB_IN, 'v5'], [e + 'る', u, VERB_IN, 'v5'], [e, u, ANY, 'v5'],
    ...POLITE.map(p => [i + p, u, ANY, 'v5']), ...(PAST5[u] || []).map(x => [x, u, ANY, 'v5'])]),
  // Adjective stems with すぎる and そう (難しすぎる, 高そう)
  ['すぎる', 'い', VERB_IN, 'adj'], ['そう', 'い', ANY, 'adj'],
  // くる and する
  ['きた', 'くる', ANY, 'vk'], ['きて', 'くる', ANY, 'vk'], ['こない', 'くる', ['any', 'adj'], 'vk'], ['こよう', 'くる', ANY, 'vk'], ['これる', 'くる', VERB_IN, 'vk'], ['こられる', 'くる', VERB_IN, 'vk'],
  ...POLITE.map(p => ['き' + p, 'くる', ANY, 'vk']),
  ['来た', '来る', ANY, 'vk'], ['来て', '来る', ANY, 'vk'], ['来よう', '来る', ANY, 'vk'], ['来ない', '来る', ['any', 'adj'], 'vk'], ...POLITE.map(p => ['来' + p, '来る', ANY, 'vk']),
  ['した', 'する', ANY, 'vs'], ['して', 'する', ANY, 'vs'], ['しない', 'する', ['any', 'adj'], 'vs'], ['しよう', 'する', ANY, 'vs'], ['される', 'する', VERB_IN, 'vs'],
  ['させる', 'する', VERB_IN, 'vs'], ['できる', 'する', VERB_IN, 'vs'], ['すれば', 'する', ANY, 'vs'], ['せず', 'する', ANY, 'vs'], ...POLITE.map(p => ['し' + p, 'する', ANY, 'vs']),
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
const SKIP_FORMS = new Set(['今日は', '今晩は']);
export function makeDict(entries, prefer = new Set()) {
  const by = new Map(), items = entries.map(([i, forms, r, g, p, cls], n) => ({ i, forms: forms.split('|'), w: forms.split('|')[0], r, g, p, cls, rank: GRAMMAR.includes(p) ? 0 : n / entries.length, fav: prefer.has(i),
    types: ['です', 'だ'].includes(forms.split('|')[0]) ? ['cop'] : TYPES(cls) }));
  // 今日は and 今晩は are also spellings of the greetings, but in a text they're nearly always 今日 + は.
  for (const e of items) for (const f of e.forms) if (!SKIP_FORMS.has(f)) by.has(f) ? by.get(f).push(e) : by.set(f, [e]);
  return { items, by, byId: new Map(items.map(e => [e.i, e])) };
}
// Where two common words are written the same way in kana, the one meant more often (いる "to be", not 要る).
const PREFER = new Set([1577980, 1375610, 2137720, 1579260, 1580640, 1245290, // 居る 成る そう 昨日 人(ひと) 空(そら)
  // Kanji on their own, read the everyday way (the dictionary lists a rarer reading first): 前 まえ, 字 じ, 頭 あたま, 下 した,
  // 風 かぜ, 石 いし, 他 ほか, 床 ゆか, 羽 はね, 文 ぶん, 帯 おび, 象 ぞう, 市 し, 度 ど, 仏 ほとけ, 分 ぶん, 背 せ, 実 み, 面 めん, 旬 しゅん
  1392580, 1315130, 1582310, 1184140, 1499720, 1382440, 1203260, 1349380, 1171680, 1505090, 1410410, 1351830, 1308090, 1445160,
  1501760, 1502860, 2147990, 1320810, 1584695, 1341350]);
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

/* ---------- Numbers with counters ---------- */
// A number in kanji (or 何) and a counter are read together, with the sound changes: 一分 いっぷん, 三本 さんぼん,
// 十個 じゅっこ, 何分 なんぷん. h3: what は-row counters become after 三 and 何 (b: さんぼん, p: さんぷん).
// o: readings of the last digit and counter together; whole: readings of the whole number and counter.
const COUNTERS = {
  分: { r: 'ふん', h3: 'p', o: { 4: 'よんぷん' } }, 本: { r: 'ほん', h3: 'b' }, 杯: { r: 'はい', h3: 'b' }, 匹: { r: 'ひき', h3: 'b' },
  個: { r: 'こ' }, 回: { r: 'かい' }, 階: { r: 'かい', o: { 3: 'さんがい', 何: 'なんがい' } }, 冊: { r: 'さつ' }, 枚: { r: 'まい' },
  台: { r: 'だい' }, 度: { r: 'ど' }, 番: { r: 'ばん' }, 秒: { r: 'びょう' }, 歳: { r: 'さい', whole: { 20: 'はたち' } },
  才: { r: 'さい', whole: { 20: 'はたち' } }, 円: { r: 'えん', o: { 4: 'よえん' } }, 年: { r: 'ねん', o: { 4: 'よねん' } },
  週間: { r: 'しゅうかん' }, ヶ月: { r: 'かげつ' }, か月: { r: 'かげつ' }, カ月: { r: 'かげつ' }, 箇月: { r: 'かげつ' },
  時: { r: 'じ', o: { 4: 'よじ', 7: 'しちじ', 9: 'くじ' } }, 時間: { r: 'じかん', o: { 4: 'よじかん', 7: 'しちじかん', 9: 'くじかん' } },
  人: { r: 'にん', o: { 4: 'よにん', 7: 'しちにん' }, whole: { 1: 'ひとり', 2: 'ふたり' } },
  月: { r: 'がつ', o: { 4: 'しがつ', 7: 'しちがつ', 9: 'くがつ' }, max: 12 },
  日: { r: 'にち', o: { 4: 'よっか', 7: 'しちにち', 9: 'くにち' }, whole: { 1: 'いちにち', 2: 'ふつか', 3: 'みっか', 4: 'よっか', 5: 'いつか', 6: 'むいか', 7: 'なのか', 8: 'ようか', 9: 'ここのか', 10: 'とおか', 20: 'はつか' }, max: 31 },
};
const DIGIT = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }, UNIT = { 十: 10, 百: 100, 千: 1000 };
const ONES = ['', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];
const UNIT_R = { 10: ['じゅう'], 100: ['ひゃく', 'さんびゃく', 'ろっぴゃく', 'はっぴゃく'], 1000: ['せん', 'さんぜん', 'はっせん'] };
// The short forms before k/s/t/h counters (いっ, ろっ, はっ, じゅっ, ひゃっ) and which rows they come before.
const SHORT = { 1: ['いっ', 'ksth'], 6: ['ろっ', 'kh'], 8: ['はっ', 'ksth'], 10: ['じゅっ', 'ksth'], 100: ['ひゃっ', 'kh'] };
const ROW = c => 'かきくけこ'.includes(c) ? 'k' : 'さしすせそ'.includes(c) ? 's' : 'たちつてと'.includes(c) ? 't' : 'はひふへほ'.includes(c) ? 'h' : '';
const SHIFT = (c, to) => String.fromCharCode(c.charCodeAt(0) + (to === 'p' ? 2 : 1)); // は → ぱ (p) or ば (b)

/** The reading of a kanji number and a counter (十五分 → じゅうごふん), or null if it isn't one. */
export function counterReading(num, ctr) {
  const C = COUNTERS[ctr]; if (!C) return null;
  const row = ROW(C.r[0]);
  const join = (head, last, lastR) => {
    if (C.o?.[last]) return head + C.o[last];
    let r = C.r;
    const sh = SHORT[last];
    if (sh && row && sh[1].includes(row)) { lastR = sh[0]; if (row === 'h') r = SHIFT(r[0], 'p') + r.slice(1); }
    else if ((last === 3 || last === '何' || last === 1000) && row === 'h' && C.h3) r = SHIFT(r[0], last === 1000 ? 'b' : C.h3) + r.slice(1);
    return head + lastR + r;
  };
  if (num === '何') return join('', '何', 'なん');
  // Parse up to 9999 (and 万 in front), keeping the pieces so the last one can change with the counter.
  let value = 0, pieces = [], d = 0, man = 0;
  for (const ch of num) {
    if (ch in DIGIT) { if (d) return null; d = DIGIT[ch]; }
    else if (ch in UNIT) {
      const u = UNIT[ch], k = d || 1;
      const r = u === 100 ? (k === 3 ? 'さんびゃく' : k === 6 ? 'ろっぴゃく' : k === 8 ? 'はっぴゃく' : (k > 1 ? ONES[k] : '') + 'ひゃく')
        : u === 1000 ? (k === 3 ? 'さんぜん' : k === 8 ? 'はっせん' : (k > 1 ? ONES[k] : '') + 'せん') : (k > 1 ? ONES[k] : '') + 'じゅう';
      pieces.push({ r, last: k > 1 && u !== 10 ? null : u, head: k > 1 && u === 10 ? ONES[k] : '' }); value += k * u; d = 0;
    } else if (ch === '万') { const k = value + d; if (!k) return null; man = k; pieces = [{ r: (k === 1 ? 'いち' : '') + 'まん', last: null }]; value = 0; d = 0; }
    else return null;
  }
  if (d) { pieces.push({ r: ONES[d], last: d }); value += d; }
  const total = man * 10000 + value;
  if (!total || (C.max && total > C.max)) return null;
  if (C.whole?.[total]) return C.whole[total];
  const end = pieces.pop(), head = pieces.map(p => p.r).join('');
  if (end.last == null) return head + end.r + C.r; // 二百, 三千, 一万: no change before the counter
  return join(head + (end.head || ''), end.last, end.last >= 10 ? UNIT_R[end.last][0] : end.r);
}
const NUM_CTR = new RegExp(`([一二三四五六七八九十百千万]+|何)(${Object.keys(COUNTERS).sort((a, b) => b.length - a.length).join('|')})`, 'g');
// 十分 on its own is usually じゅうぶん ("enough"); it's ten minutes before ぐらい, 前, 後, 間 and the like.
const TEN_MIN = /^(ぐらい|くらい|ほど|前|後|間|かか|待|遅|早)/;
/** Numbers with counters in a text: Map from start position to { len, read, ctr }. */
function countersIn(text) {
  const out = new Map();
  for (const m of text.matchAll(NUM_CTR)) {
    const [all, num, ctr] = m, at = m.index;
    if (/[一二三四五六七八九十百千万何]/.test(text[at - 1] || '')) continue; // not the start of the number
    if (all === '十分' && !TEN_MIN.test(text.slice(at + 2))) continue;
    const read = counterReading(num, ctr); if (read) out.set(at, { len: all.length, read, ctr });
  }
  return out;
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
  const ctrs = countersIn(text);
  for (let i = 0; i < n; i++) {
    if (best[i] === Infinity) continue;
    const nc = ctrs.get(i);
    if (nc && best[i] + 0.5 < best[i + nc.len]) {
      // A number and its counter: one word, read together; the entry shown is the counter's.
      const m = lookup(dict, nc.ctr) || (/^[かカ箇]月$/.test(nc.ctr) ? lookup(dict, 'ヶ月') : null), entry = m && (m.alts.find(e => e.r === COUNTERS[nc.ctr].r) || m.alts.find(e => e.p === 'counter') || m.entry);
      if (entry) { best[i + nc.len] = best[i] + 0.5; from[i + nc.len] = { i, t: text.slice(i, i + nc.len), entry, base: nc.ctr, read: nc.read }; }
    }
    if (!JA.test(text[i])) { let j = i; while (j < n && !JA.test(text[j])) j++; if (best[i] < best[j]) { best[j] = best[i]; from[j] = { i, t: text.slice(i, j) }; } continue; }
    if (best[i] + 1.5 < best[i + 1]) { best[i + 1] = best[i] + 1.5; from[i + 1] = { i, t: text[i] }; }
    const found = [];
    for (let len = 1; len <= MAX && i + len <= n && JA.test(text[i + len - 1]); len++) { const m = lookup(dict, text.slice(i, i + len)); if (m) found.push([len, m]); }
    // A word as written (not a verb or adjective form) that stops at a kanji right before kana costs a little more
    // if a longer word goes on into those kana
    // (少なくなる is 少なく + なる, not 少 + なくなる), unless a particle follows (何ですか stays 何 + ですか).
    const longest = Math.max(0, ...found.filter(([, m]) => m.strong).map(([len]) => len));
    for (const [len, m] of found) {
      const cut = len < longest && m.base === text.slice(i, i + len) && KANJI.test(text[i + len - 1]) && /[ぁ-ゖ]/.test(text[i + len] || '') && !/[はがをにでとものへやか]/.test(text[i + len]);
      const r = m.entry.rank, c = best[i] + 1 + r * 0.1 + (m.strong ? 0 : 0.6 + r * 1.2) + (cut ? 0.3 : 0);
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
      const ctr = tk.alts?.find(e => e.r === COUNTERS[tk.t]?.r) || tk.alts?.find(e => e.p === 'counter') || tk.alts?.find(e => e.p === 'suffix'); if (ctr) tk.entry = ctr;
    }
    // 方 after a verb stem is かた, "way of" (使い方, 働き方); after an adjective or a たい form it stays ほう.
    if (tk.t === '方' && prev?.entry && /[いきぎしちにびみりえけげせてねべめれ]$/.test(prev.t) && KANJI.test(prev.t) && !prev.entry.cls?.startsWith('adj') && !/たい$/.test(prev.t)) tk.read = 'かた';
    // おく, おいて, おいた... after a て form is 置く, "do in advance" (書いておく), not 奥 "the inside";
    // the tokenizer can also split it as お + いた.
    const before = merged.at(-2);
    if (prev?.t === 'お' && before?.entry && /[てで]$/.test(before.t) && /^[かきくけこい]/.test(tk.t)) {
      const put = lookup(dict, '置' + tk.t)?.entry;
      if (put?.w === '置く') { merged.pop(); merged.push({ t: 'お' + tk.t, entry: put, base: '置く' }); continue; }
    }
    if (prev?.entry && /[てで]$/.test(prev.t) && /^お[かきくけこい]/.test(tk.t) && tk.entry?.w !== '置く') {
      const put = lookup(dict, '置' + tk.t.slice(1))?.entry; if (put?.w === '置く') { tk.entry = put; tk.base = '置く'; }
    }
    // 降り is 降る (fall) after rain or snow (雪が降りました), not 降りる (get off).
    if (tk.base === '降りる' && /[雨雪]が?$/.test(merged.slice(-2).map(x => x.t).join(''))) {
      const fall = lookup(dict, '降る')?.entry; if (fall) { tk.entry = fall; tk.base = '降る'; }
    }
    merged.push({ t: tk.t, ...(tk.entry ? { entry: tk.entry, base: tk.base } : {}), ...(tk.read ? { read: tk.read } : {}) });
  }
  return merged;
}

/** Pitch accent from data/pitch.json (one character per dict.json entry, base 36, "-" unknown) onto the entries as a. */
export function addPitch(dict, str) {
  if (typeof str !== 'string') return dict;
  dict.items.forEach((e, n) => { const c = str[n]; if (c && c !== '-') e.a = parseInt(c, 36); });
  return dict;
}
const pitchFile = () => fetch('data/pitch.json').then(r => r.ok ? r.json() : '').catch(() => '');
/** The dictionary with pitch: dict.json and pitch.json loaded together. prefer: as for makeDict. */
export const loadDict = prefer => Promise.all([fetch('data/dict.json').then(r => { if (!r.ok) throw new Error(`Could not load the dictionary (${r.status})`); return r.json(); }), pitchFile()])
  .then(([e, p]) => addPitch(makeDict(e, prefer), p));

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
  // 来る changes its kanji's reading as it bends: 来る・来れば く, 来た・来ます・来て・来なさい き, 来ない・来よう・来い こ.
  if (base.endsWith('来る') && reading.endsWith('くる') && stem.endsWith('来')) {
    const after = t.slice(stem.length);
    rd = rd.slice(0, -1) + (/^(る|れば)/.test(after) ? 'く' : /^([たてまちすそ]|なさ)/.test(after) ? 'き' : 'こ');
  }
  // Kana at the ends of the stem are written as they are.
  let a = 0; while (a < stem.length && !KANJI.test(stem[a]) && hira(stem[a]) === rd[a]) a++;
  let b = 0; while (b < stem.length - a && !KANJI.test(stem.at(-1 - b)) && hira(stem.at(-1 - b)) === rd.at(-1 - b)) b++;
  const mid = stem.slice(a, stem.length - b), midR = rd.slice(a, rd.length - b);
  return [[stem.slice(0, a), ''], ...inner(mid, midR), [stem.slice(stem.length - b) + rest, '']].filter(([x]) => x);
}
// Kana inside a word (雨が降, 乗り場): give each run of kanji its own reading, if the kana line up with the reading.
function inner(mid, midR) {
  const runs = mid.match(/[㐀-鿿豈-﫿々]+|[^㐀-鿿豈-﫿々]+/g) || [];
  if (runs.length < 2) return [[mid, midR]];
  const re = new RegExp('^' + runs.map(r => KANJI.test(r[0]) ? '(.+?)' : '(' + hira(r) + ')').join('') + '$');
  const m = midR.match(re); if (!m) return [[mid, midR]];
  return runs.map((r, n) => [r, KANJI.test(r[0]) ? m[n + 1] : '']);
}
const hira = s => s.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** The sentence around a position in a text (for saving a word with where you met it). */
export function sentenceAt(text, at) {
  const stop = /[。！？!?\n]/;
  let a = at; while (a > 0 && !stop.test(text[a - 1])) a--;
  let b = at; while (b < text.length && !stop.test(text[b])) b++;
  return text.slice(a, Math.min(text.length, b + 1)).trim().slice(0, 200);
}

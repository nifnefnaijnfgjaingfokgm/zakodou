// Wrong answers for multiple-choice questions, at three difficulties:
//   easy   – random kanji from the same level (how the site always worked),
//   medium – kanji that are somewhat alike (a shared part, a near reading or a related meaning),
//   hard   – the most alike: look-alike kanji, near-identical readings (が/か, こう/こ, っ) and close meanings.
// A wrong answer is never also right: callers pass a filter that rules out shared meanings or readings.
import * as S from './store.js?v=20261207182331';
const { data, shuffle } = S;

export const LEVELS = [['easy', 'Easy', 'random kanji from the same level'], ['medium', 'Medium', 'somewhat alike, room for confusion'], ['hard', 'Hard', 'look-alike kanji, near readings and meanings']];
const valid = d => LEVELS.some(l => l[0] === d);
/** The default from Settings (Easy unless changed). */
export const defaultLevel = () => valid(S.state.settings.difficulty) ? S.state.settings.difficulty : 'easy';
export const name = d => LEVELS.find(l => l[0] === d)?.[1] || 'Easy';
let current = null;
/** Set the difficulty for the game that's starting ('' = the default from Settings). */
export function use(d) { current = valid(d) ? d : null; return level(); }
export const level = () => current || defaultLevel();

/* ---------- Kana ---------- */
const SMALL = { ぁ: 'あ', ぃ: 'い', ぅ: 'う', ぇ: 'え', ぉ: 'お', っ: 'つ', ゃ: 'や', ゅ: 'ゆ', ょ: 'よ', ゎ: 'わ' };
export const hira = r => String(r).replace(/[.\-]/g, '').replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60));
const memo = f => { const m = new Map(); return s => { let v = m.get(s); if (v === undefined) m.set(s, v = f(s)); return v; }; };
const plain = memo(s => s.normalize('NFD').replace(/[゙゚]/g, '').normalize('NFC').replace(/[ぁぃぅぇぉっゃゅょゎ]/g, c => SMALL[c]));
// Long vowels collapsed, so こう ≈ こ and せい ≈ せ.
const shape = memo(s => plain(s).replace(/ー/g, '').replace(/([おこそとのほもよろ])[うお]/g, '$1').replace(/([えけせてねへめれ])い/g, '$1').replace(/(.)\1/g, '$1'));
const chars = memo(s => [...s]), plainChars = memo(s => [...s].map(plain));
/** How alike two readings sound, 0 to 1. Same letters but for dakuten, small kana or a long vowel count as very close. */
export function soundSim(a, b) {
  if (a === b) return 1;
  if (!a || !b) return 0;
  if (plain(a) === plain(b)) return 0.95;
  if (shape(a) === shape(b)) return 0.9;
  const x = chars(a), y = chars(b), px = plainChars(a), py = plainChars(b);
  let prev = Array.from({ length: y.length + 1 }, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const row = [i];
    for (let j = 1; j <= y.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : px[i - 1] === py[j - 1] ? 0.3 : 1));
    prev = row;
  }
  return Math.max(0, 1 - prev[y.length] / Math.max(x.length, y.length)) * 0.85;
}

/* ---------- Kanji features ---------- */
const STOP = new Set('the and for with one something someone counter radical used kanji make thing person things are not into'.split(' '));
const feats = new Map();
function F(k) {
  let f = feats.get(k.c);
  if (!f) {
    f = { parts: new Set([k.c, ...(k.k || [])]),
      words: new Set(k.m.flatMap(m => m.toLowerCase().replace(/\(.*?\)/g, ' ').split(/[^a-z]+/)).filter(w => w.length > 2 && !STOP.has(w))),
      // Suffix forms (-か, -び) are left out: they only appear inside compounds.
      reads: [...new Set([...k.on, ...k.kun].filter(r => !/^-/.test(r)).map(hira).filter(Boolean))],
      // Look-alikes from the stroke shapes, closest first (worked out when the data is built).
      near: new Map((k.v || []).map((c, i) => [c, 1 - i * 0.04])) };
    feats.set(k.c, f);
  }
  return f;
}
const jaccard = (a, b) => { let n = 0; for (const x of a) if (b.has(x)) n++; return n ? n / (a.size + b.size - n) : 0; };
/** How alike two kanji look: close stroke shapes first, then shared parts and stroke counts. */
export function lookSim(k, o) {
  const shapes = Math.max(F(k).near.get(o.c) || 0, F(o).near.get(k.c) || 0);
  const j = jaccard(F(k).parts, F(o).parts), ds = Math.min(Math.abs((k.s || 0) - (o.s || 0)), 8) / 8;
  return Math.max(shapes, j ? Math.min(1, j * 1.4) * 0.6 + (1 - ds) * 0.1 : (1 - ds) * 0.08);
}
export const meaningSim = (k, o) => Math.min(1, jaccard(F(k).words, F(o).words) * 2);
export function readSim(k, o) {
  let best = 0;
  // One-kana readings match too easily to count for much.
  for (const a of F(k).reads) for (const b of F(o).reads) { const s = soundSim(a, b) * (a.length < 2 || b.length < 2 ? 0.6 : 1); if (s > best) best = s; }
  return best;
}
const WEIGHTS = { look: [1, 0.35, 0.35], sound: [0.35, 1, 0.35], meaning: [0.35, 0.35, 1], any: [1, 1, 1] };
/** One number for how confusable o is with k, leaning on what the question shows (look, sound, meaning or any). */
export function score(k, o, focus = 'any') {
  const [wl, wr, wm] = WEIGHTS[focus] || WEIGHTS.any, l = lookSim(k, o) * wl, r = readSim(k, o) * wr, m = meaningSim(k, o) * wm;
  return Math.max(l, r, m) * 0.75 + (l + r + m) / 3 * 0.25 + (o.lv === k.lv ? 0.04 : 0);
}

/** Take n from a list ranked most alike first: hard from the very top, medium from further down, easy at random. */
function fromRanked(ranked, n, d, randomPool) {
  if (d === 'hard') return shuffle(ranked.slice(0, Math.max(n + 2, Math.ceil(n * 1.7)))).slice(0, n);
  if (d === 'medium') { const lo = Math.max(n + 2, 6), mid = ranked.slice(lo, lo + 30); return shuffle(mid.length >= n ? mid : ranked.slice(0, lo + 30)).slice(0, n); }
  return shuffle(randomPool).slice(0, n);
}

/**
 * n wrong-answer kanji for k. ok(o) must rule out any kanji that would also be a right answer.
 * Easy keeps to k's level (filling up from other levels only if needed); medium and hard search every level.
 */
const ranks = new Map();
export function kanji(k, n, { focus = 'any', ok = () => true, d = level() } = {}) {
  const cands = data.kanji.filter(o => o !== k && o.c !== k.c && ok(o));
  if (d === 'easy') {
    const same = shuffle(cands.filter(o => o.lv === k.lv));
    return same.length >= n ? same.slice(0, n) : [...same, ...shuffle(cands.filter(o => o.lv !== k.lv))].slice(0, n);
  }
  const key = k.c + focus;
  if (!ranks.has(key)) { ranks.set(key, data.kanji.filter(o => o.c !== k.c).map(o => [o, score(k, o, focus)]).sort((a, b) => b[1] - a[1]).map(x => x[0])); if (ranks.size > 300) ranks.delete(ranks.keys().next().value); }
  return fromRanked(ranks.get(key).filter(ok), n, d, cands);
}

/**
 * Near misses of a reading: dakuten on or off, a long vowel added or dropped, く or つ written as っ (and back), っ dropped, ゃゅょ written large.
 * For a kanji's own reading (not a whole word), the first kana keeps its dakuten as is: 川 really is read がわ in 小川.
 */
export function variants(r, kanjiReading = false) {
  const out = new Set(), x = [...r];
  const DAK = 'かきくけこさしすせそたちつてとはひふへほ', HAN = 'はひふへほ';
  x.forEach((c, i) => {
    const set = v => out.add([...x.slice(0, i), v, ...x.slice(i + 1)].join(''));
    const p = plain(c);
    if (kanjiReading && i === 0) return;
    if (DAK.includes(p)) { set(String.fromCharCode(p.charCodeAt(0) + 1)); set(p); }
    if (HAN.includes(p)) set(String.fromCharCode(p.charCodeAt(0) + 2));
    if ('ゃゅょ'.includes(c)) { set(SMALL[c]); set('ゃゅょ'.replace(c, '')[0]); }
    if (c === 'っ') { out.add([...x.slice(0, i), ...x.slice(i + 1)].join('')); set('く'); set('つ'); }
    if (c === 'う' && i && /[おこそとのほもよろょごぞどぼぽ]/.test(x[i - 1])) out.add([...x.slice(0, i), ...x.slice(i + 1)].join(''));
    if ('くつちき'.includes(c) && i < x.length - 1 && /[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(x[i + 1])) set('っ');
    if (/[おこそとのほもよろょごぞどぼぽ]/.test(c) && x[i + 1] !== 'う' && i === x.length - 1) out.add(r + 'う');
  });
  out.delete(r);
  return [...out].filter(v => v && !/^[ゃゅょっ]/.test(v) && !/[ゃゅょ]{2}|っ$/.test(v));
}

/**
 * n wrong readings for a right one (or several right ones). cands are real readings from other kanji or words;
 * bad(r) rules out any that would also be right. Hard mixes in near misses of the right reading.
 */
export function readings(right, cands, n, { bad = () => false, d = level(), kanjiReading = false } = {}) {
  const rights = [].concat(right), no = r => !r || rights.includes(r) || bad(r);
  const pool = [...new Set(cands)].filter(r => !no(r));
  if (d === 'easy') return shuffle(pool).slice(0, n);
  const sim = r => Math.max(...rights.map(a => soundSim(a, r)));
  const ranked = pool.map(r => [r, sim(r)]).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  if (d === 'hard') {
    const near = shuffle([...new Set(rights.flatMap(r => variants(r, kanjiReading)))].filter(r => !no(r)));
    // About half near misses, half real readings that sound alike.
    const take = Math.min(near.length, Math.ceil(n / 2)), picked = near.slice(0, take);
    for (const r of fromRanked(ranked, n * 2, 'hard', pool)) if (picked.length < n && !picked.includes(r)) picked.push(r);
    return shuffle(picked).slice(0, n);
  }
  return fromRanked(ranked, n, 'medium', pool);
}

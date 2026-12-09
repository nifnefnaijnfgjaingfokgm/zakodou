// Export what you study as an Anki deck (tab-separated notes) or a CSV spreadsheet, and read a list of words or
// kanji from Anki (Notes in Plain Text) or any CSV/TSV, to add them to your flashcards or mark them as known.
import * as S from './store.js?v=20261209002044';
import * as I from './items.js?v=20261209002044';
import { grammarBy, loadGrammar, plain } from './grammar.js?v=20261209002044';
import { kanaBy } from './kana.js?v=20261209002044';

/** Every item you have started, saved or marked as known, as rows: [front, back, type, level, status]. */
export async function rows() {
  await Promise.all([S.allWords(), loadGrammar()]);
  const st = S.state, items = new Set();
  for (const id in st.cards) { const p = I.parseCard(id); if (p && S.itemStatus(p.item) !== 'new') items.add(p.item); }
  for (const it in st.learned || {}) items.add(it);
  for (const it in st.saved || {}) items.add(it);
  const out = [];
  for (const it of items) {
    const { type, key } = I.parseItem(it), status = S.itemStatus(it);
    if (type === 'kanji') {
      const k = S.data.by.get(key); if (!k) continue;
      out.push([k.c, [k.m.join(', '), k.on.length ? 'On: ' + k.on.join('、') : '', k.kun.length ? 'Kun: ' + k.kun.join('、') : ''].filter(Boolean).join(' · '), 'kanji', k.lv || '', status]);
    } else if (type === 'word') {
      const w = S.wordOf(it); if (!w) continue;
      out.push([w.w, `${w.r} · ${(w.g || []).join('; ')}`, 'word', w.l || '', status]);
    } else if (type === 'grammar') {
      const g = grammarBy.get(key); if (!g) continue;
      out.push([g.t, g.m + (g.x?.[0] ? ` · ${plain(g.x[0][0])} (${g.x[0][1]})` : ''), 'grammar', g.lv, status]);
    } else if (type === 'kana') {
      const k = kanaBy.get(key); if (k) out.push([k.c, k.r, 'kana', '', status]);
    }
  }
  const order = { kana: 0, kanji: 1, word: 2, grammar: 3 };
  return out.sort((a, b) => order[a[2]] - order[b[2]] || S.ORDER.indexOf(a[3]) - S.ORDER.indexOf(b[3]));
}

const flat = s => String(s).replace(/[\t\r\n]+/g, ' ').trim();
/** Anki's plain-text note format: tab-separated, with header lines that set the separator and the tags column. */
export const toAnki = rs => '#separator:tab\n#html:false\n#tags column:3\n'
  + rs.map(([f, b, type, lv, st]) => [flat(f), flat(b), ['zakodou', type, lv, st].filter(Boolean).join(' ')].join('\t')).join('\n') + '\n';
const q = s => /[",\r\n]/.test(s) ? `"${String(s).replace(/"/g, '""')}"` : String(s);
export const toCSV = rs => '﻿Front,Back,Type,Level,Status\r\n' + rs.map(r => r.map(q).join(',')).join('\r\n') + '\r\n';

/** Split one CSV line, honouring quotes. */
function csvLine(line) {
  const out = []; let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQ) { if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') inQ = false; else cur += ch; }
    else if (ch === '"') inQ = true; else if (ch === ',') { out.push(cur); cur = ''; } else cur += ch;
  }
  out.push(cur); return out;
}
/**
 * The first field of each note in an Anki plain-text export, or the first column of a CSV/TSV: HTML, furigana in
 * brackets (漢字[かんじ]) and spaces removed. Lines starting with # (Anki's headers) are skipped.
 */
export function fronts(text) {
  const lines = String(text).replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  const tab = lines.some(l => l.includes('\t'));
  return lines.map(l => (tab ? l.split('\t') : csvLine(l))[0] || '')
    .map(f => f.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/\[[^\]]*\]/g, '').replace(/[\s　]+/g, '').trim())
    .filter(f => f && !/^(front|expression|word|kanji|vocab|表面)$/i.test(f));
}
const KANJI = /^[㐀-鿿豈-﫿々]$/u;
/** Sort fronts into kanji and words this site has, and the rest. words: the word list, most common first. */
export function match(fs, by, words) {
  const kanji = [], found = [], unknown = [], seen = new Set(), byW = new Map();
  for (const w of words) if (!byW.has(w.w)) byW.set(w.w, w);
  for (const r of words) if (!byW.has(r.r)) byW.set(r.r, r);   // a kana-only front matches a word by its reading
  for (const f of fs) {
    if (seen.has(f)) continue; seen.add(f);
    if (KANJI.test(f) && by.has(f)) kanji.push(f);   // a single kanji is studied as a kanji, even if it is also a word
    else if (byW.has(f)) { const w = byW.get(f); if (!found.includes(w)) found.push(w); }
    else unknown.push(f);
  }
  return { kanji, words: found, unknown };
}

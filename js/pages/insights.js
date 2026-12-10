// Insights (#/insights): what your mistakes have in common, worked out from the answer log once there is enough of
// it. The statistics are in engine/insights.js; this page says what each item is (for Japanese: its kanji, their
// parts, how they're read, the sounds and the word class) and shows the results.
import * as S from '../engine/store.js?v=20261210175746';
import * as Log from '../engine/log.js?v=20261210175746';
import * as I from '../engine/insights.js?v=20261210175746';
import { C as Co, insightsHelpers } from '../engine/course.js?v=20261210175746';
import { app, ctx, esc, num, link } from './ui.js?v=20261210175746';
import { KIND } from './report.js?v=20261210175746';

const pc = v => Math.round(v * 100) + '%';
const FAMILY = { part: 'Kanji parts', kanji: 'Kanji in words', reading: 'Kinds of reading', kread: 'Particular readings', sound: 'Sounds', pos: 'Word classes', level: 'Levels', kana: 'Kana', time: 'Time of day', session: 'Long sessions' };

/** An item's name and page. */
export function label(id) {
  if (S.data.by.has(id)) return id;
  if (id.startsWith('word:')) return S.data.word.get(id)?.w || S.state.saved?.[id]?.w || id;
  if (id.startsWith('kana:')) return id.slice(5);
  if (id.startsWith('grammar:')) return Co.GRAMMAR?.find(g => g.id === id.slice(8))?.t || id.slice(8);
  if (id.startsWith('text:')) return 'text ' + id.slice(5);
  if (id.startsWith('pitch:')) return id.slice(6);
  return id;
}
export function href(id) {
  if (S.data.by.has(id)) return link(id);
  if (id.startsWith('word:')) return '#/search?' + new URLSearchParams({ q: label(id) });
  if (id.startsWith('grammar:')) return '#/grammar/' + id.slice(8);
  if (id.startsWith('text:')) return '#/read/' + id.slice(5);
  if (id.startsWith('kana:')) return '#/kana';
  return null;
}
let Rh = {}; // the course's reading helpers (readingParts, soundFeatures), loaded with the page
const partName = p => { const k = S.data.by.get(p); return k ? `${p} (${k.m[0]})` : p; };

/** The features of an item, for engine/insights.js. */
export function describe(id) {
  const f = [], by = S.data.by;
  const kanjiFeats = (c, inWord) => { const k = by.get(c); if (!k) return;
    for (const p of new Set(k.k || [])) f.push(['part ' + p, `${inWord ? 'words whose kanji have' : 'kanji with'} the part ${partName(p)}`, 'part']); };
  if (by.has(id)) {
    const k = by.get(id); kanjiFeats(id, false); f.push(['lv ' + k.lv, `${k.lv} kanji`, 'level']);
  } else if (id.startsWith('word:')) {
    const w = S.data.word.get(id) || S.state.saved?.[id]; if (!w) return { features: [] };
    const ks = [...new Set([...(w.w || '')].filter(c => by.has(c)))];
    for (const c of ks) { f.push(['kanji ' + c, `words with ${c} (${by.get(c).m[0]})`, 'kanji']); kanjiFeats(c, true); }
    const parts = Rh.readingParts ? Rh.readingParts(w.u || [[w.w, w.r]], by) : [];
    if (parts.length) {
      const types = new Set(parts.map(p => p.type));
      if (types.has('special')) f.push(['special', 'words with special readings (熟字訓, like 今日 きょう)', 'reading']);
      else if (types.size === 2) f.push(['mixed', 'words mixing on and kun readings (重箱読み, 湯桶読み)', 'reading']);
      else if (types.has('on')) f.push(['on', parts.length > 1 ? 'compounds read with on readings (音読み)' : 'words read with an on reading (音読み)', 'reading']);
      else f.push(['kun', 'words read with kun readings (訓読み)', 'reading']);
      for (const p of parts) if (p.type !== 'special') f.push([`kr ${p.c} ${p.base}`, `words where ${p.c} is read ${p.base}`, 'kread']);
      if (parts.some(p => p.type !== 'special' && p.r !== p.base)) f.push(['changed', 'words where a reading changes sound (rendaku, っ: 学校 がっこう)', 'reading']);
    }
    for (const [k, l] of Rh.soundFeatures ? Rh.soundFeatures(w.r) : []) f.push(['snd ' + k, `words with ${l}`, 'sound']);
    const pos = String(w.p || '').split(/[;,(]/)[0].trim();
    if (pos) f.push(['pos ' + pos, pos + (pos.endsWith('s') ? '' : 's'), 'pos']);
    if (w.l) f.push(['lv ' + w.l, `${w.l} words`, 'level']);
  } else if (id.startsWith('kana:')) {
    const c = id.slice(5);
    f.push([/[ァ-ヶ]/.test(c) ? 'kata' : 'hira', /[ァ-ヶ]/.test(c) ? 'katakana' : 'hiragana', 'kana']);
    if (/[゛゜がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽガギグゲゴザジズゼゾダヂヅデドバビブベボパピプペポ]/.test(c)) f.push(['kvoiced', 'kana with ゛ or ゜', 'kana']);
    if (c.length > 1) f.push(['kyoon', 'kana combinations (きゃ, しゅ…)', 'kana']);
  } else if (id.startsWith('grammar:')) {
    const g = Co.GRAMMAR?.find(x => x.id === id.slice(8)); if (g?.lv) f.push(['lv ' + g.lv, `${g.lv} grammar`, 'level']);
  }
  return { features: f };
}

const chance = p => p < 0.001 ? 'less than 1 time in 1,000' : `about 1 time in ${num(Math.round(1 / p / (p < 0.01 ? 10 : 1)) * (p < 0.01 ? 10 : 1))}`;
const chip = ([id, w, n]) => { const h = href(id); return `<${h ? `a href="${h}"` : 'span'} class="chip" lang="ja" title="missed ${w} of ${n}">${esc(label(id))} <span class="muted small">${w}/${n}</span></${h ? 'a' : 'span'}>`; };

export async function insightsPage() {
  const me = ctx.token;
  app.innerHTML = '<h1>Insights</h1><div class="card"><p class="muted">Reading your answer log…</p></div>';
  const [entries, helpers] = await Promise.all([Log.all(), insightsHelpers().catch(() => ({})), S.allWords(), Co.loadGrammar?.().catch(() => {})]); Rh = helpers; if (me !== ctx.token) return;
  const answers = I.prepare(entries, Log.wrong), ready = I.readiness(answers);
  const since = entries.length ? new Date(entries[0][0]).toLocaleDateString('en', { month: 'long', day: 'numeric', year: 'numeric' }) : null;
  const head = `<h1>Insights</h1><p class="muted">What your mistakes have in common: kanji parts, readings, sounds, time of day and more, from every answer you give (flashcards, the quiz, games, tests and the reader). Worked out on this device; the answer log never leaves it except in a backup file you save.</p>`;
  if (!ready.ready) {
    app.innerHTML = `${head}<div class="card"><h2>Not enough answers yet</h2>
      <p>Insights needs ${I.MIN_ANSWERS} answers on at least ${I.MIN_DAYS} different days, so a pattern reflects you rather than one bad session. So far: <b>${num(ready.n)}</b> answers on <b>${ready.days}</b> day${ready.days === 1 ? '' : 's'}${since ? `, since ${since}` : ''}.</p>
      <div class="bar" role="img" aria-label="${pc(Math.min(1, ready.n / I.MIN_ANSWERS))} of the answers needed"><i class="a" style="width:${Math.min(100, ready.n / I.MIN_ANSWERS * 100)}%"></i></div>
      <p class="small muted">Then it shows: groups you miss more often than your mix of exercises predicts (like kanji sharing a part, words read with kun readings, or words with a small っ), pairs you mix up, the kinds of slips in typed answers, items you know but answer slowly, and words you look up again and again. A flashcard's first showing isn't counted, since nobody knows a card the first time.</p></div>`;
    return;
  }
  const pats = I.patterns(answers, describe), sig = pats.filter(t => t.sig && t.ratio > 1), watch = pats.filter(t => !t.sig && t.ratio >= 1.4 && t.p < 0.1).slice(0, 5);
  // Strengths: the same tests the other way (fewer misses than expected), with their own false discovery control.
  const strong = I.bh(pats.filter(t => t.ratio < 1).map(t => ({ ...t, p: 1 - t.p }))).filter(t => t.sig).sort((a, b) => a.p - b.p);
  const kinds = I.byKind(answers), common = I.commonMistakes(answers), mixed = I.confusions(answers, s => S.data.by.has(s) || [...s].length <= 8);
  const slips = I.slips(answers.filter(a => a.kind === 'c' || a.kind === 'p' || (a.kind === 'placement' && a.x.q === 'typed')), Co.slipKind || (() => null));
  const sp = I.speed(answers), looked = I.lookups(entries), total = answers.length, wrongAll = answers.filter(a => a.wrong).length;
  const pattern = t => `<div class="ins-pat"><p><b>${esc(t.label[0].toUpperCase() + t.label.slice(1))}</b> <span class="tag">${FAMILY[t.family] || t.family}</span></p>
    <p>Missed ${t.wrong} of ${t.n} answers (${pc(t.wrong / t.n)}), <b>${t.ratio.toFixed(1)}×</b> what your mix of exercises predicts (${t.expected.toFixed(1)})${t.family === 'time' || t.family === 'session' ? '' : `, across ${t.items} items`}. Chance alone would give a gap this big ${chance(t.p)}.</p>
    ${t.examples.length ? `<div class="read-need">${t.examples.map(chip).join('')}</div>` : ''}</div>`;
  app.innerHTML = `${head}
  <div class="card"><h2>Patterns in your mistakes</h2>
    <p class="small muted">From ${num(total)} answers on ${ready.days} days${since ? ` since ${since}` : ''}; ${pc(wrongAll / total)} missed overall. Each group is compared with what you'd miss given its mix of exercises, and only differences unlikely to be chance are shown (false discovery rate ${pc(I.FDR)} across the ${pats.length} groups tested).</p>
    ${sig.length ? sig.map(pattern).join('') : '<p>No group stands out yet: your mistakes look spread out, with nothing in common beyond chance. That changes as answers add up.</p>'}
    ${watch.length ? `<h3>Too early to say</h3><p class="small muted">Higher than expected, but not yet clear of chance. Keep an eye on them.</p><ul>${watch.map(t => `<li>${esc(t.label)}: ${t.wrong} of ${t.n} missed, ${t.ratio.toFixed(1)}× expected</li>`).join('')}</ul>` : ''}
    ${strong.length ? `<h3>Your strengths</h3><ul>${strong.slice(0, 4).map(t => `<li>${esc(t.label)}: ${t.wrong} of ${t.n} missed, ${pc(1 - t.ratio)} fewer than expected</li>`).join('')}</ul>` : ''}</div>
  <div class="grid2">
    <div class="card"><h2>Mixed up</h2>${mixed.length ? `<p class="small muted">Pairs where you gave one for the other at least twice (either way round).</p><table class="hist"><tbody>${mixed.slice(0, 12).map(m => `<tr><td lang="ja">${m.pair.map(x => S.data.by.has(x) ? `<a href="${link(x)}">${esc(x)}</a>` : esc(x)).join(' ↔ ')}</td><td>${m.n}×</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No pair mixed up twice yet. The quiz and typed cards show these.</p>'}</div>
    <div class="card"><h2>Slips in typed answers</h2>${slips.total ? `<p class="small muted">Of ${slips.total} wrong typed answers (cloze, production, placement), these were near misses of one kind:</p>
      <table class="hist"><tbody>${slips.kinds.map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td><td>${pc(n / slips.total)}</td></tr>`).join('') || '<tr><td class="muted">none: the misses were different words, not slips</td></tr>'}</tbody></table>` : '<p class="muted">No wrong typed answers yet.</p>'}</div></div>
  <div class="card"><h2>Speed</h2><p>Answers slower than twice your usual time for that exercise were missed ${pc(sp.slow.rate)} of the time (${sp.slow.wrong} of ${sp.slow.n}), against ${pc(sp.fast.rate)} for the rest${sp.slow.n >= 20 ? sp.slow.p < 0.01 ? ': slow answers are a warning sign for you, so it pays to press Again when you had to dig for it' : ': no clear difference' : ' (too few slow answers to say)'}.</p>
    ${sp.hesitant.length ? `<p class="small muted">Right, but slow: items you answer correctly at more than twice your usual time (median of 3+ right answers). The memory is there, but shaky.</p><div class="read-need">${sp.hesitant.map(([id, r]) => { const h = href(id); return `<${h ? `a href="${h}"` : 'span'} class="chip" lang="ja">${esc(label(id))} <span class="muted small">${r.toFixed(1)}×</span></${h ? 'a' : 'span'}>`; }).join('')}</div>` : ''}</div>
  <div class="grid2">
    <div class="card"><h2>Missed most</h2>${common.length ? `<table class="hist"><thead><tr><th>Item</th><th>Missed</th><th>Last wrong answer</th></tr></thead><tbody>${common.map(c => `<tr><td>${href(c.id) ? `<a href="${href(c.id)}" lang="ja">${esc(label(c.id))}</a>` : `<span lang="ja">${esc(label(c.id))}</span>`}</td><td>${c.wrong} of ${c.n}</td><td class="small" lang="ja">${c.last ? `${esc(c.last[0])} <span class="muted">for ${esc(c.last[1])}</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Nothing missed twice yet.</p>'}</div>
    <div class="card"><h2>By exercise</h2><table class="hist"><thead><tr><th>Exercise</th><th>Answers</th><th>Missed</th></tr></thead><tbody>${kinds.map(k => `<tr><td>${KIND[k.kind] || esc(k.kind)}</td><td>${num(k.n)}</td><td>${pc(k.rate)}</td></tr>`).join('')}</tbody></table>
      <p class="small muted">Flashcards count Again as missed; pitch scores under 50 count as missed.</p></div></div>
  ${looked.length ? `<div class="card"><h2>Looked up again and again</h2><p class="small muted">Words you tapped in the reader three times or more. Adding them as flashcards (or mining a sentence) usually settles them.</p><div class="read-need">${looked.map(([id, n]) => `<span class="chip" lang="ja">${esc(label(id))} <span class="muted small">×${n}</span></span>`).join('')}</div></div>` : ''}`;
}

// Insights (#/insights, #/insights/90, #/insights/30): what your mistakes have in common, worked out from the answer
// log once there is enough of it. The statistics are in engine/insights.js; this page says what each item is (for
// Japanese: its kanji, their parts, how they're read, the sounds and the word class), shows the results, and turns each
// finding into practice: every group, pair and list can be practiced as flashcards without changing due dates.
import * as S from '../engine/store.js?v=20261210175746';
import * as Log from '../engine/log.js?v=20261210175746';
import * as I from '../engine/insights.js?v=20261210175746';
import { parseCard } from '../engine/items.js?v=20261210175746';
import { C as Co, insightsHelpers } from '../engine/course.js?v=20261210175746';
import { app, ctx, esc, num, link, dateText } from './ui.js?v=20261210175746';
import { study } from './flashcards.js?v=20261210175746';
import { KIND } from './report.js?v=20261210175746';

const pc = v => Math.round(v * 100) + '%';
const FAMILY = { part: 'Kanji parts', kanji: 'Kanji in words', reading: 'Kinds of reading', kread: 'Particular readings', sound: 'Sounds', pos: 'Word classes', level: 'Levels', kana: 'Kana', time: 'Time of day', session: 'Long sessions' };
const PERIODS = [['', 'All time', 0], ['90', 'Last 90 days', 90], ['30', 'Last 30 days', 30]];
const CSS = `.ins-pat{border-top:1px solid var(--line);padding:.7rem 0}.ins-pat:first-of-type{border-top:0}.ins-pat p{margin:.25rem 0}
.ins-fold{margin:.3rem 0 0;font-size:.9em}.ins-prof td{padding:.3rem .4rem;vertical-align:middle}.ins-prof .lbl{white-space:nowrap}
.ins-scale{position:relative;height:1.1rem;min-width:6rem;background:var(--line);border-radius:.3rem}
.ins-scale .one{position:absolute;top:-.15rem;bottom:-.15rem;width:2px;background:var(--ink);opacity:.55}
.ins-scale .rng{position:absolute;top:.3rem;height:.5rem;border-radius:.25rem;background:color-mix(in srgb,var(--shu) 40%,transparent)}
.ins-scale .pt{position:absolute;top:.15rem;width:.8rem;height:.8rem;margin-left:-.4rem;border-radius:50%;background:var(--shu)}
.ins-cmp{display:grid;grid-template-columns:1fr 1fr;gap:.8rem;margin:.5rem 0 .2rem}.ins-cmp>div{border:1px solid var(--line);border-radius:.5rem;padding:.6rem}
.ins-cmp .big{font-size:2.2rem;line-height:1.1}.ins-cmp .same{background:color-mix(in srgb,var(--shu) 28%,transparent);border-radius:.25rem;padding:0 .15rem}
.ins-period{display:flex;gap:.4rem;flex-wrap:wrap;margin:.2rem 0 .6rem}.ins-period a[aria-current]{font-weight:600;text-decoration:none}
#ins-prac:not(:empty){margin-bottom:1rem}`;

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
  // One group per part for kanji and words alike (a word counts once even if two of its kanji share the part).
  const kanjiFeats = c => { const k = by.get(c); if (!k) return;
    for (const p of new Set(k.k || [])) f.push(['part ' + p, `kanji and words with the part ${partName(p)}`, 'part']); };
  if (by.has(id)) {
    const k = by.get(id); kanjiFeats(id); f.push(['lv ' + k.lv, `${k.lv} kanji`, 'level']);
  } else if (id.startsWith('word:')) {
    const w = S.data.word.get(id) || S.state.saved?.[id]; if (!w) return { features: [] };
    const ks = [...new Set([...(w.w || '')].filter(c => by.has(c)))];
    for (const c of ks) { f.push(['kanji ' + c, `words with ${c} (${by.get(c).m[0]})`, 'kanji']); kanjiFeats(c); }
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

/** Flashcards you can practice for these items (started, not suspended), by item. */
export function cardsFor(items) {
  const want = new Set(items), out = [];
  for (const [id, c] of Object.entries(S.state.cards)) { const p = parseCard(id); if (p && want.has(p.item) && c.type && !c.susp) out.push(id); }
  return out;
}
/** A kanji or word, given as text (a confused pair is stored as what was shown or typed), as an item id. */
const itemOfText = x => S.data.by.has(x) ? x : (S.data.words.find(w => w.w === x || w.k === x) ? 'word:' + S.data.words.find(w => w.w === x || w.k === x).i : null);

const chance = p => p < 0.001 ? 'less than 1 time in 1,000' : `about 1 time in ${num(Math.round(1 / p / (p < 0.01 ? 10 : 1)) * (p < 0.01 ? 10 : 1))}`;
const chipOf = (id, extra, title = '') => { const h = href(id); return `<${h ? `a href="${h}"` : 'span'} class="chip" lang="ja"${title ? ` title="${esc(title)}"` : ''}>${esc(label(id))}${extra ? ` <span class="muted small">${extra}</span>` : ''}</${h ? 'a' : 'span'}>`; };
const pracBtn = (items, what) => items.length ? `<button class="btn small" data-prac="${esc(JSON.stringify(items.slice(0, 200)))}" data-what="${esc(what)}">Practice these</button>` : '';

/** A ratio against 1× on a 0–3× scale, with its 90% range. */
function scale(r) {
  if (r.ratio == null) return '<span class="muted small">no answers</span>';
  const x = v => Math.min(100, v / 3 * 100);
  return `<div class="ins-scale" role="img" aria-label="${r.ratio.toFixed(1)} times what your mix of exercises predicts, likely between ${r.lo.toFixed(1)} and ${r.hi.toFixed(1)}">
    <span class="rng" style="left:${x(r.lo)}%;width:${Math.max(1, x(r.hi) - x(r.lo))}%"></span><span class="one" style="left:${x(1)}%"></span><span class="pt" style="left:${x(r.ratio)}%"></span></div>`;
}
const row = r => `<tr><td class="lbl">${r.label}${r.n ? `<br><span class="small muted">${num(r.n)} answers</span>` : ''}</td><td style="width:100%">${scale(r)}</td></tr>`;
const profileText = rows => {
  const clear = rows.filter(r => r.n >= 40 && (r.lo > 1 || r.hi < 1));
  if (!clear.length) return 'No clear difference yet: the ranges all cross 1× (what your mix of exercises predicts).';
  return clear.map(r => `${r.label.replace(/ \(.*/, '')}: ${r.lo > 1 ? `${pc(r.ratio - 1)} more misses than expected` : `${pc(1 - r.ratio)} fewer misses than expected`}`).join('; ') + '.';
};

/** Two kanji (or words) mixed up, side by side; parts they share are highlighted. */
function compare(a, b) {
  const side = (x, other) => {
    const k = S.data.by.get(x);
    if (k) { const op = new Set(S.data.by.get(other)?.k || []);
      return `<div><a class="big" lang="ja" href="${link(x)}">${esc(x)}</a><p>${esc(k.m.slice(0, 3).join(', '))}</p>
        <p class="small" lang="ja">${esc([...k.on.map(S.kana), ...k.kun.map(S.kunText)].slice(0, 5).join('、') || '–')}</p>
        ${k.k?.length ? `<p class="small">Parts: <span lang="ja">${k.k.map(p => op.has(p) ? `<span class="same" title="in both">${esc(p)}</span>` : esc(p)).join(' ')}</span></p>` : ''}</div>`; }
    const w = S.data.words.find(w => w.w === x || w.k === x);
    return `<div><span class="big" lang="ja">${esc(x)}</span>${w ? `<p lang="ja">${esc(w.r)}</p><p class="small">${esc((w.g || []).slice(0, 2).join('; '))}</p>` : ''}</div>`;
  };
  return `<div class="ins-cmp">${side(a, b)}${side(b, a)}</div>`;
}

export async function insightsPage(arg = '') {
  const me = ctx.token, period = PERIODS.find(p => p[0] === String(arg || '')) || PERIODS[0];
  app.innerHTML = '<h1>Insights</h1><div class="card"><p class="muted">Reading your answer log…</p></div>';
  const [entries, helpers] = await Promise.all([Log.all(), insightsHelpers().catch(() => ({})), S.allWords(), Co.loadGrammar?.().catch(() => {})]); Rh = helpers; if (me !== ctx.token) return;
  const from = period[2] ? Date.now() - period[2] * 864e5 : 0, allAnswers = I.prepare(entries, Log.wrong), answers = I.since(allAnswers, from);
  const ready = I.readiness(answers), readyAll = I.readiness(allAnswers), shown = entries.filter(e => e[0] >= from);
  const first = answers.length ? dateText(Math.min(...answers.map(a => a.t))) : null;
  if (!document.getElementById('ins-css')) document.head.insertAdjacentHTML('beforeend', `<style id="ins-css">${CSS}</style>`);
  const periods = `<nav class="ins-period" aria-label="Period">${PERIODS.map(([k, l]) => `<a class="btn small" href="#/insights${k ? '/' + k : ''}"${k === period[0] ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav>`;
  const head = `<h1>Insights</h1><p class="muted">What your mistakes have in common: kanji parts, readings, sounds, time of day and more, from every answer you give (flashcards, the quiz, games, tests and the reader). Worked out on this device; the answer log never leaves it except in a backup file you save.</p>${readyAll.ready ? periods : ''}`;
  if (!ready.ready) {
    app.innerHTML = `${head}<div class="card"><h2>Not enough answers ${period[2] ? 'in this period' : 'yet'}</h2>
      <p>Insights needs ${I.MIN_ANSWERS} answers on at least ${I.MIN_DAYS} different days, so a pattern reflects you rather than one bad session. ${period[2] ? `In the ${period[1].toLowerCase()}` : 'So far'}: <b>${num(ready.n)}</b> answers on <b>${ready.days}</b> day${ready.days === 1 ? '' : 's'}${first ? `, since ${first}` : ''}.${period[2] && readyAll.ready ? ' <a href="#/insights">See all time</a>.' : ''}</p>
      <div class="bar" role="img" aria-label="${pc(Math.min(1, ready.n / I.MIN_ANSWERS))} of the answers needed"><i class="a" style="width:${Math.min(100, ready.n / I.MIN_ANSWERS * 100)}%"></i></div>
      <p class="small muted">Then it shows: groups you miss more often than your mix of exercises predicts (like kanji sharing a part, words read with kun readings, or words with a small っ), pairs you mix up, mistakes you've overcome, the kinds of slips in typed answers, how time of day and long sessions affect you, items you know but answer slowly, and words you look up again and again. Each can be practiced from here. A flashcard's first showing isn't counted, since nobody knows a card the first time.</p></div>`;
    return;
  }
  const pats = I.patterns(answers, describe), lead = pats.filter(t => t.sig && t.z > 0 && !t.overlap), folded = pats.filter(t => t.sig && t.z > 0 && t.overlap);
  const watch = pats.filter(t => !t.sig && t.ratio >= 1.4 && t.p < 0.1).slice(0, 5);
  // Strengths: the same tests the other way (fewer misses than expected), with their own false discovery control.
  const strong = I.bh(pats.filter(t => t.z < 0).map(t => ({ ...t, p: 1 - t.p }))).filter(t => t.sig).sort((a, b) => a.p - b.p);
  const kinds = I.byKind(answers), common = I.commonMistakes(answers), mixed = I.confusions(answers, s => S.data.by.has(s) || [...s].length <= 8), beaten = I.overcome(answers);
  const slips = I.slips(answers.filter(a => a.kind === 'c' || a.kind === 'p' || (a.kind === 'placement' && a.x.q === 'typed')), Co.slipKind || (() => null));
  const sp = I.speed(answers), looked = I.lookups(shown), total = answers.length, wrongAll = answers.filter(a => a.wrong).length;
  const tod = I.profile(answers, 'time'), pos = I.profile(answers, 'session');
  const byItem = f => f !== 'time' && f !== 'session';
  const pattern = t => `<div class="ins-pat"><p><b>${esc(t.label[0].toUpperCase() + t.label.slice(1))}</b> <span class="tag">${FAMILY[t.family] || t.family}</span></p>
    <p>Missed ${t.wrong} of ${t.n} answers (${pc(t.wrong / t.n)}), <b>${t.ratio.toFixed(1)}×</b> what your mix of exercises predicts (${t.expected.toFixed(1)}; likely between ${t.lo.toFixed(1)}× and ${t.hi.toFixed(1)}×)${byItem(t.family) ? `, across ${t.items} items` : ''}. Chance alone would give a gap this big ${chance(t.p)}.</p>
    ${t.examples.length && byItem(t.family) ? `<div class="read-need">${t.examples.map(([id, w, n]) => chipOf(id, `${w}/${n}`, `missed ${w} of ${n}`)).join('')}</div>` : ''}
    ${folded.filter(f => f.overlap === t.key).length ? `<p class="ins-fold muted">Explained by this: ${folded.filter(f => f.overlap === t.key).map(f => esc(f.label)).join('; ')}. Their extra misses come from the same items.</p>` : ''}
    ${byItem(t.family) ? `<p class="row">${pracBtn(t.missed, t.label)}</p>` : ''}</div>`;
  const allMissed = common.map(c => c.id), hesitantIds = sp.hesitant.map(([id]) => id);
  app.innerHTML = `${head}<div id="ins-prac"></div>
  <div class="card"><h2>Patterns in your mistakes</h2>
    <p class="small muted">From ${num(total)} answers on ${ready.days} days${first ? ` since ${first}` : ''}; ${pc(wrongAll / total)} missed overall. Each group is compared with what you'd miss given its mix of exercises, allowing for some items being harder than others and some days going worse, and only differences unlikely to be chance are shown (false discovery rate ${pc(I.FDR)} across the ${pats.length} groups tested).</p>
    ${lead.length ? lead.map(pattern).join('') : '<p>No group stands out yet: your mistakes look spread out, with nothing in common beyond chance. That changes as answers add up.</p>'}
    ${watch.length ? `<h3>Too early to say</h3><p class="small muted">Higher than expected, but not yet clear of chance. Keep an eye on them.</p><ul>${watch.map(t => `<li>${esc(t.label)}: ${t.wrong} of ${t.n} missed, ${t.ratio.toFixed(1)}× expected</li>`).join('')}</ul>` : ''}
    ${strong.length ? `<h3>Your strengths</h3><ul>${strong.slice(0, 4).map(t => `<li>${esc(t.label)}: ${t.wrong} of ${t.n} missed, ${pc(1 - t.ratio)} fewer than expected</li>`).join('')}</ul>` : ''}</div>
  <div class="grid2">
    <div class="card"><h2>Mixed up</h2>${mixed.length ? `<p class="small muted">Pairs where you gave one for the other at least twice (either way round). Open one to compare them.</p>
      ${mixed.slice(0, 10).map((m, i) => { const ids = m.pair.map(itemOfText).filter(Boolean); return `<details${i ? '' : ' open'}><summary><span lang="ja">${m.pair.map(esc).join(' ↔ ')}</span> <span class="muted small">${m.n}×</span></summary>${compare(...m.pair)}<p class="row">${pracBtn(ids, m.pair.join(' and '))}</p></details>`; }).join('')}` : '<p class="muted">No pair mixed up twice yet. The quiz and typed cards show these.</p>'}</div>
    <div class="card"><h2>Overcome</h2>${beaten.length ? `<p class="small muted">Items you missed at least twice and have answered right every time since: 3 times or more, on more than one day.</p><div class="read-need">${beaten.map(b => chipOf(b.id, `${b.missed}✗ → ${b.streak}✓`, `missed ${b.missed} times, then right ${b.streak} times in a row over ${b.days} days`)).join('')}</div>`
      : '<p class="muted">Nothing yet: an item counts once you\'ve missed it at least twice and then got it right 3 times running, on 2 or more days.</p>'}</div></div>
  <div class="grid2">
    <div class="card"><h2>Time of day</h2><p class="small muted">Your misses against what your mix of exercises predicts (the line is 1×; the band is the likely range).</p>
      <table class="ins-prof"><tbody>${tod.map(r => row(r)).join('')}</tbody></table><p class="small">${profileText(tod)}</p></div>
    <div class="card"><h2>Long sessions</h2><p class="small muted">The same, by how far into a session (a run of answers without a 30-minute break) the answer came.</p>
      <table class="ins-prof"><tbody>${pos.map(r => row(r)).join('')}</tbody></table><p class="small">${profileText(pos)}</p></div></div>
  <div class="card"><h2>Speed</h2>${sp.slowPass.n >= 15 ? `<p>When you got a flashcard right but slowly (over twice your usual time), you missed it the next time ${pc(sp.slowPass.rate)} of the time (${sp.slowPass.nextWrong} of ${sp.slowPass.n}), against ${pc(sp.slowPass.usual)} after a pass at your usual speed${sp.slowPass.p < 0.05 && sp.slowPass.rate > sp.slowPass.usual ? ': for you, a slow answer is a warning sign, so grading it Hard brings the card back sooner' : ': no clear difference, so your grades already match how well you know a card'}.</p>`
      : '<p class="muted">Not enough slow passes yet to see whether they are forgotten more often.</p>'}
    ${sp.hesitant.length ? `<p class="small muted">Right, but slow: items you answer correctly at more than twice your usual time (median of 3+ right answers). The memory is there, but shaky.</p><div class="read-need">${sp.hesitant.map(([id, r]) => chipOf(id, `${r.toFixed(1)}×`)).join('')}</div><p class="row">${pracBtn(hesitantIds, 'Right but slow')}</p>` : ''}</div>
  <div class="grid2">
    <div class="card"><h2>Missed most</h2>${common.length ? `<table class="hist"><thead><tr><th>Item</th><th>Missed</th><th>Last wrong answer</th></tr></thead><tbody>${common.map(c => `<tr><td>${href(c.id) ? `<a href="${href(c.id)}" lang="ja">${esc(label(c.id))}</a>` : `<span lang="ja">${esc(label(c.id))}</span>`}</td><td>${c.wrong} of ${c.n}</td><td class="small" lang="ja">${c.last ? `${esc(c.last[0])} <span class="muted">for ${esc(c.last[1])}</span>` : '<span class="muted">–</span>'}</td></tr>`).join('')}</tbody></table><p class="row">${pracBtn(allMissed, 'Missed most')}</p>` : '<p class="muted">Nothing missed twice yet.</p>'}</div>
    <div class="card"><h2>By exercise</h2><table class="hist"><thead><tr><th>Exercise</th><th>Answers</th><th>Missed</th></tr></thead><tbody>${kinds.map(k => `<tr><td>${KIND[k.kind] || esc(k.kind)}</td><td>${num(k.n)}</td><td>${pc(k.rate)}</td></tr>`).join('')}</tbody></table>
      <p class="small muted">Flashcards count Again as missed; pitch scores under 50 count as missed.</p></div></div>
  <div class="card"><h2>Slips in typed answers</h2>${slips.total ? `<p class="small muted">Of ${slips.total} wrong typed answers (cloze, production, placement), these were near misses of one kind:</p>
    <table class="hist"><tbody>${slips.kinds.map(([k, n]) => `<tr><td>${esc(k)}</td><td>${n}</td><td>${pc(n / slips.total)}</td></tr>`).join('') || '<tr><td class="muted">none: the misses were different words, not slips</td></tr>'}</tbody></table>` : '<p class="muted">No wrong typed answers yet.</p>'}</div>
  ${looked.length ? `<div class="card"><h2>Looked up again and again</h2><p class="small muted">Words you tapped in the reader three times or more. Adding them as flashcards (or mining a sentence) usually settles them.</p><div class="read-need">${looked.map(([id, n]) => chipOf(id, `×${n}`)).join('')}</div></div>` : ''}`;
  // Practice: the items' flashcards in a practice session at the top of the page (due dates don't change).
  const box = app.querySelector('#ins-prac');
  app.querySelectorAll('[data-prac]').forEach(b => b.onclick = async () => {
    const items = JSON.parse(b.dataset.prac), ids = cardsFor(items);
    b.parentElement.querySelector('.ins-msg')?.remove();
    if (!ids.length) { b.insertAdjacentHTML('afterend', `<span class="ins-msg small muted">None of these ${items.length === 1 ? 'is' : 'are'} in your flashcards yet. Open ${items.length === 1 ? 'it' : 'one'} to add ${items.length === 1 ? 'it' : 'them'}.</span>`); return; }
    box.innerHTML = '<p class="row" style="justify-content:flex-end;margin:0 0 .3rem"><button class="btn small" id="ins-close">Close practice</button></p><div></div>';
    box.querySelector('#ins-close').onclick = () => { box.innerHTML = ''; b.focus(); };
    await study(box.lastElementChild, () => {}, { ids: ids.sort(() => Math.random() - 0.5).slice(0, 60), label: b.dataset.what.length > 40 ? 'Insights practice' : b.dataset.what });
    box.scrollIntoView({ block: 'start' });
  });
}

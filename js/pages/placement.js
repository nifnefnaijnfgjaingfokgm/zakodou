// Placement test: 12 questions per level, starting at N5. Each level mixes three kinds, so guessing a meaning from
// four choices isn't enough: 4 kanji meanings (choose), 4 word readings (choose, with near-miss readings such as a
// missing long vowel or small っ) and 4 word readings typed in. A level counts as passed at 9 of 12; the test stops
// at the first level that isn't. The result suggests where to start, and can mark the passed levels' kanji as known.
import * as S from '../store.js?v=20261209012459';
import { app, ctx, esc } from './ui.js?v=20261209012459';

const PER = 12, PASS = 9;
const pick = (a, n) => S.shuffle(a).slice(0, n);

export async function placementPage() {
  ctx.keys = null;
  app.innerHTML = `<h1>Placement test</h1><div class="card">
    <p>Already know some Japanese? This test starts at N5 and moves up a level each time you pass. Each level has ${PER} questions:
      the meaning of a kanji, the reading of a word from four choices, and the reading of a word typed in (romaji turns into kana).</p>
    <p>Choose <b>I don't know</b> rather than guess, so the result is right.</p>
    <p class="small muted">A level is passed at ${PASS} of ${PER}. The test stops at the first level you don't pass, so it takes 2 to 10 minutes. Nothing changes until you choose what to do with the result.</p>
    <p class="row"><button class="btn primary" id="pl-go">Start</button><a class="btn" href="#/sets">Choose study sets myself</a></p></div>`;
  const go = app.querySelector('#pl-go'), me = ctx.token;
  go.onclick = async () => {
    go.disabled = true; go.textContent = 'Loading words…';
    await S.allWords(); if (me !== ctx.token) return;
    run(S.ORDER.filter(lv => S.data.kanji.some(k => k.lv === lv)));
  };
}

const VOICE = { か: 'が', き: 'ぎ', く: 'ぐ', け: 'げ', こ: 'ご', さ: 'ざ', し: 'じ', す: 'ず', せ: 'ぜ', そ: 'ぞ', た: 'だ', ち: 'ぢ', つ: 'づ', て: 'で', と: 'ど', は: 'ば', ひ: 'び', ふ: 'ぶ', へ: 'べ', ほ: 'ぼ' };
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

/** Words to test at a level: written with kanji, read in hiragana, among the more common two thirds of the level.
 *  The word and kanji lists are separate estimates, so many words are listed below their kanji (講義 is an N4 word,
 *  but its kanji are N2 and N1): only words whose kanji are all at or below the level are used. */
const kanjiAtMost = (w, lv) => [...w.k].every(c => S.ORDER.indexOf(S.data.by.get(c)?.lv) <= S.ORDER.indexOf(lv) && S.data.by.has(c));
function levelWords(lv) {
  const ws = S.data.words.filter(w => w.l === lv && w.k && /^[ぁ-ゖー]+$/.test(w.r) && w.w !== w.r && kanjiAtMost(w, lv));
  return ws.slice(0, Math.max(12, Math.ceil(ws.length * 2 / 3)));
}

/** Every listed reading of each spelling, so a word with two readings (方: かた, ほう) accepts both. */
let readingsOf = null;
const readings = w => (readingsOf ??= S.data.words.reduce((m, x) => m.set(x.w, (m.get(x.w) || new Set()).add(x.r)), new Map())).get(w.w) || new Set([w.r]);

function questions(lv) {
  const ks = S.data.kanji.filter(k => k.lv === lv), ws = levelWords(lv), qs = [];
  for (const k of pick(ks, 4)) {
    const pool = ks.filter(x => x.c !== k.c && x.m[0] !== k.m[0]);
    qs.push({ kind: 'meaning', show: k.c, a: k.m[0], opts: S.shuffle([k.m[0], ...[...new Set(pick(pool, 6).map(x => x.m[0]))].slice(0, 3)]) });
  }
  const chosen = pick(ws, 8);
  for (const w of chosen.slice(0, 4)) {
    const same = ws.filter(x => x !== w && x.r !== w.r && Math.abs(x.r.length - w.r.length) <= 1).map(x => x.r);
    const ok = readings(w), wrong = [...new Set([...pick(nearMisses(w.r), 2), ...pick(same, 3)])].filter(r => !ok.has(r)).slice(0, 3);
    qs.push({ kind: 'reading', show: w.w, a: w.r, opts: S.shuffle([w.r, ...wrong]) });
  }
  for (const w of chosen.slice(4, 8)) qs.push({ kind: 'typed', show: w.w, ok: readings(w) });
  return S.shuffle(qs);
}

function run(levels) {
  const me = ctx.token, scores = [];
  let li = 0, qs = [], qi = 0, tally = {};
  const startLevel = () => { qs = questions(levels[li]); qi = 0; tally = { meaning: 0, reading: 0, typed: 0 }; ask(); };
  const answer = ok => {
    if (ok) tally[qs[qi].kind]++;
    if (++qi < qs.length) return ask();
    const right = tally.meaning + tally.reading + tally.typed;
    scores.push({ lv: levels[li], right, of: qs.length, tally });
    if (right >= PASS && ++li < levels.length) return startLevel();
    result(levels, scores);
  };
  const ask = () => {
    if (me !== ctx.token) return;
    const q = qs[qi], head = `<p class="small muted">${levels[li]} · question ${qi + 1} of ${qs.length}</p>`;
    if (q.kind === 'typed') {
      ctx.keys = null;
      app.innerHTML = `<h1>Placement test</h1><div class="card pl-q">${head}<p>Type the reading</p>
        <div class="pl-k pl-w" lang="ja">${esc(q.show)}</div>
        <form class="pl-type row" autocomplete="off"><input type="text" id="pl-in" aria-label="Reading of ${esc(q.show)}" autocapitalize="off" spellcheck="false">
          <button class="btn primary">Check</button><button class="btn" type="button" id="pl-skip">I don't know</button></form></div>`;
      const inp = S.kanaInput(app.querySelector('#pl-in')); inp.placeholder = 'romaji or kana';
      inp.focus();
      app.querySelector('form').onsubmit = e => { e.preventDefault(); if (inp.value.trim()) answer(q.ok.has(S.typedKana(inp.value.trim()))); };
      app.querySelector('#pl-skip').onclick = () => answer(false);
      return;
    }
    app.innerHTML = `<h1>Placement test</h1><div class="card pl-q">${head}<p>${q.kind === 'meaning' ? 'What does this kanji mean?' : 'How is this word read?'}</p>
      <div class="pl-k${q.kind === 'reading' ? ' pl-w' : ''}" lang="ja">${esc(q.show)}</div>
      <div class="pl-opts">${q.opts.map((m, i) => `<button class="btn" data-i="${i}"><span class="muted small">${i + 1}</span> <span${q.kind === 'reading' ? ' lang="ja"' : ''}>${esc(m)}</span></button>`).join('')}
        <button class="btn" data-i="-1"><span class="muted small">0</span> I don't know</button></div></div>`;
    const choose = i => answer(i >= 0 && q.opts[i] === q.a);
    app.querySelectorAll('.pl-opts button').forEach(b => b.onclick = () => choose(+b.dataset.i));
    ctx.keys = e => { const n = '01234'.indexOf(e.key); if (n < 0 || n > q.opts.length) return false; choose(n - 1); return true; };
  };
  startLevel();
}

function result(levels, scores) {
  ctx.keys = null;
  const passed = scores.filter(s => s.right >= PASS).map(s => s.lv), last = scores.at(-1);
  const next = levels.find(lv => !passed.includes(lv)), partway = next && last.right >= PER / 2;
  const known = S.data.kanji.filter(k => passed.includes(k.lv)), set = next && S.data.sets.find(x => x.lv === next);
  const prev = passed.at(-1);
  const head = !next ? 'You passed every level' : partway && prev ? `Between ${prev} and ${next}: start at ${next}` : `Start at ${next}`;
  app.innerHTML = `<h1>Placement test</h1><div class="card">
    <h2>${head}</h2>
    <div class="pl-res-wrap"><table class="pl-res"><tr><th>Level</th><th>Score</th><th>Meanings</th><th>Readings (choice)</th><th>Readings (typed)</th></tr>
      ${scores.map(s => `<tr><td>${s.lv}</td><td><b>${s.right} of ${s.of}</b>${s.right >= PASS ? ' ✓' : ''}</td><td>${s.tally.meaning} of 4</td><td>${s.tally.reading} of 4</td><td>${s.tally.typed} of 4</td></tr>`).join('')}</table></div>
    <p>${passed.length ? `You know most of ${passed.join(', ')}.` : 'N5 is the place to start.'}${partway ? ` You know some of ${next} too.` : ''}${set ? ` New flashcards can start at ${esc(S.setLabel(set))}.` : ''}</p>
    <div class="row">${set ? `<button class="btn primary" id="pl-set">Study ${next} from the start</button>` : ''}
      ${known.length ? `<button class="btn" id="pl-know">Also mark the ${known.length} kanji of ${passed.join(', ')} as known</button>` : ''}
      <button class="btn" id="pl-again">Take it again</button></div>
    <p class="small muted">Marking a level as known skips its kanji in new flashcards; any you get wrong later can be added back from the kanji's page. A short test is only an estimate: if a set feels too easy or too hard, change it under <a href="#/sets">Study sets</a>.</p>
    <p class="msg" id="pl-msg" aria-live="polite"></p></div>`;
  const msg = t => { app.querySelector('#pl-msg').textContent = t; };
  const b1 = app.querySelector('#pl-set'); if (b1) b1.onclick = () => { S.setStudySets([set.id]); msg(`Your study set is now ${S.setLabel(set)}. New flashcards come from there.`); };
  const b2 = app.querySelector('#pl-know'); if (b2) b2.onclick = () => { S.learnMany(known.map(k => k.c)); b2.disabled = true; msg(`Marked ${known.length} kanji as known.`); };
  app.querySelector('#pl-again').onclick = () => { scrollTo(0, 0); placementPage(); };
}

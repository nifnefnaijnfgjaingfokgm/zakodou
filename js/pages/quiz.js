// Moved from app.js. The quiz.
import * as S from '../engine/store.js?v=20261210080226';
import * as D from '../engine/draw.js?v=20261210080226';
import * as G from '../engine/games.js?v=20261210080226';
import * as M from '../engine/match.js?v=20261210080226';
import * as P from '../engine/puzzles.js?v=20261210080226';
import * as H from '../engine/handwrite.js?v=20261210080226';
import * as C from '../engine/challenge.js?v=20261210080226';
import * as R from '../engine/srs.js?v=20261210080226';
import * as Acc from '../engine/account.js?v=20261210080226';
import * as F from '../engine/fish.js?v=20261210080226';
import * as FG from '../engine/fishgames.js?v=20261210080226';
import * as Sim from '../engine/similar.js?v=20261210080226';
import * as Pf from '../engine/prefs.js?v=20261210080226';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261210080226';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261210080226';
import { historyCard, kanjiPage } from './kanji.js?v=20261210080226';
import { browse, searchPage, search } from './browse.js?v=20261210080226';
import { drawPage } from './writing.js?v=20261210080226';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261210080226';
import { sets, pickMode, myListCard } from './sets.js?v=20261210080226';
import { progress } from './progress.js?v=20261210080226';
import { GAMES, gamesHub } from './hub.js?v=20261210080226';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261210080226';
/* ---------- Quiz ---------- */
export function makeQuestion(type, k, det) {
  // Wrong answers come from the same level, so an N1 quiz only shows N1 kanji and words.
  const others = S.shuffle(data.kanji.filter(o => o !== k && o.lv === k.lv));
  const uniq = (answer, list) => { const out = []; for (const x of list) if (x && x !== answer && !out.includes(x)) { out.push(x); if (out.length === 3) break; } return S.shuffle([answer, ...out]); };
  const overlap = o => o.k.filter(p => k.k.includes(p)).length;
  const meaning = o => o.m.slice(0, 2).join(', '), clash = o => o.m.some(m => k.m.includes(m));
  // Easy: other kanji of the same level. Medium and Hard: kanji that look, sound or mean alike (never sharing a meaning).
  const d = Sim.level(), alike = focus => Sim.kanji(k, 8, { focus, ok: o => !clash(o) && !o.m.some(m => meaning(k).includes(m)), d });
  if (type === 'meaning') return { q: 'meaning', prompt: k.c, cls: 'big', ask: 'What does this kanji mean?', answer: meaning(k), choices: uniq(meaning(k), (d === 'easy' ? others.filter(o => !clash(o)) : alike('any')).map(meaning)) };
  if (type === 'kanji') return { q: 'kanji', prompt: k.m.slice(0, 3).join(', '), cls: 'big en', ask: 'Which kanji is it?', answer: k.c, jp: true,
    choices: uniq(k.c, d === 'easy' ? others.filter(o => !clash(o)).sort((a, b) => overlap(b) - overlap(a)).slice(0, 6).sort(() => Math.random() - .5).map(o => o.c) : alike('look').map(o => o.c)) };
  const ws = S.gameWords(k.c, det); if (!ws.length) return makeQuestion('meaning', k, det);
  const w = ws[Math.random() * Math.min(5, ws.length) | 0];
  const all = others.slice(0, 250).flatMap(o => det[o.c].w).filter(x => x.w !== w.w && x.w.length === w.w.length).map(x => x.r);
  const near = r => (r[0] === w.r[0]) + (r.slice(-2) === w.r.slice(-2)) * 2 - Math.abs(r.length - w.r.length) * 0.5;
  if (d === 'easy') return { q: 'reading', word: w.w, prompt: w.w, cls: 'big word', jpPrompt: true, ask: `How is this read? (${w.g[0]})`, answer: w.r, jp: true, choices: uniq(w.r, all.sort((a, b) => near(b) - near(a))) };
  // Medium: real readings that sound somewhat alike. Hard: near misses too (が/か, こう/こ, っ). Never another reading of the same word.
  const same = new Set(Object.values(det).flatMap(x => x.w || []).filter(x => x.w === w.w).map(x => x.r));
  const cands = Object.values(det).flatMap(x => x.w || []).map(x => x.r).filter(r => Math.abs([...r].length - [...w.r].length) <= 1);
  return { q: 'reading', word: w.w, prompt: w.w, cls: 'big word', jpPrompt: true, ask: `How is this read? (${w.g[0]})`, answer: w.r, jp: true,
    choices: uniq(w.r, Sim.readings(w.r, cands, 3, { bad: r => same.has(r), d })) };
}
export async function quiz() {
  const me = ctx.token, det = await S.load('details'); if (me !== ctx.token) return;
  const studying = data.kanji.filter(k => S.status(k.c) !== 'new');
  app.innerHTML = `<div class="stage card" style="text-align:left"><h1>Quiz</h1>
    <div class="field"><label for="qt">Question type</label><select id="qt"><option value="mix">Mixed</option><option value="meaning">Meaning</option><option value="reading">Word reading</option><option value="kanji">Pick the kanji</option></select></div>
    ${G.poolSelect(4, 'qp')}
    ${G.countField('Questions', S.countDefault('quiz'), 200, 1)}
    ${G.difficultyField()}
    <p><button class="btn main" id="go">Start</button></p></div>`;
  app.querySelector('#go').onclick = () => {
    const v = id => app.querySelector(id).value, type = v('#qt'), p = v('#qp');
    const pool = G.poolFor(p);
    const n = G.readCount(app, S.countDefault('quiz'), 200, 1);
    Sim.use(v('#gdf'));
    // A set smaller than the question count goes round again, never asking the same kanji twice in a row.
    let list = [];
    while (list.length < n) { let round = S.shuffle(pool); if (round.length > 1 && round[0] === list.at(-1)) round.push(round.shift()); list.push(...round); }
    list.length = n;
    // From a kanji's page: that kanji every third question (starting with it), related kanji in between.
    if (pool.focus) { const f = pool[0], rest = list.filter(k => k !== f); for (let j = 0; j < n; j++) list[j] = j % 3 === 0 || !rest.length ? f : rest.shift(); }
    // qs: the questions asked, so "Redo" asks exactly the same ones again (answers in a new order). wrongQ: the ones answered wrong.
    let missed = [], i = 0, right = 0, qs = [], wrongQ = [];
    const again = (L, Q) => { list = L; qs = Q.map(q => ({ ...q, choices: S.shuffle(q.choices) })); missed = []; wrongQ = []; i = right = 0; ask(); };
    const ask = () => {
      if (me !== ctx.token) return;
      if (i === list.length) { ctx.keys = null; app.innerHTML = `<div class="stage card"><h1>${right} of ${list.length} correct</h1>${missed.length ? `<p>Worth another look:</p><div class="tiles">${missed.map(c => tile(c)).join('')}</div>` : '<p>No mistakes.</p>'}
        <p class="row" style="justify-content:center"><button class="btn" id="redo" title="The same questions again">Same again</button>${wrongQ.length ? `<button class="btn" id="redomiss">Only the ${wrongQ.length} I got wrong</button>` : ''}<a class="btn main" href="#/quiz" id="more">New quiz</a></p></div>`;
        app.querySelector('#more').onclick = e => { e.preventDefault(); route(); };
        const same = [list.slice(), qs.slice()], wrong = S.shuffle(wrongQ.map(j => [list[j], qs[j]]));
        app.querySelector('#redo').onclick = () => again(...same);
        app.querySelector('#redomiss')?.addEventListener('click', () => again(wrong.map(x => x[0]), wrong.map(x => x[1])));
        return; }
      const k = list[i], q = qs[i] ??= makeQuestion(type === 'mix' ? ['meaning', 'reading', 'kanji'][Math.random() * 3 | 0] : type, k, det); let answered = false;
      app.innerHTML = `<div class="stage card"><p class="muted small">${i + 1} of ${list.length} · ${right} correct</p><p class="${q.cls}" ${q.cls === 'big en' ? '' : 'lang="ja"'}>${esc(q.prompt)}</p><p>${esc(q.ask)}</p>
        <div class="choices ${q.jp ? 'jp' : ''}">${q.choices.map((c, n) => `<button class="btn" data-n="${n}"><kbd class="key" aria-hidden="true">${n + 1}</kbd><span ${q.jp ? 'lang="ja"' : ''}>${esc(c)}</span></button>`).join('')}</div>
        <p class="small muted keys-tip">Press <kbd>1</kbd>–<kbd>${q.choices.length}</kbd> to pick an answer.</p><div id="after" aria-live="polite"></div></div>`;
      const btns = [...app.querySelectorAll('[data-n]')], shown = performance.now();
      const answer = n => {
        if (answered || !btns[n]) return; answered = true;
        const ok = q.choices[n] === q.answer;
        S.record(k.c, 'quiz', ok, { ms: performance.now() - shown, given: q.choices[n], want: q.answer, extra: { q: q.q, ...(q.word ? { w: q.word } : {}), d: Sim.level() } });
        S.state.quiz.total++; if (ok) { right++; S.state.quiz.right++; } else { wrongQ.push(i); if (!missed.includes(k.c)) missed.push(k.c); } S.save();
        btns.forEach((b, j) => { b.disabled = true; if (q.choices[j] === q.answer) b.classList.add('right'); else if (j === n) b.classList.add('wrong'); });
        app.querySelector('#after').innerHTML = `<p class="msg ${ok ? 'ok' : 'no'}">${ok ? 'Correct' : 'Not quite'}: <span lang="ja">${esc(k.c)}</span> ${esc(k.m.slice(0, 3).join(', '))}</p><button class="btn main" id="nx">Next <kbd>Space</kbd></button>`;
        app.querySelector('#nx').onclick = () => { i++; ask(); };
      };
      btns.forEach((b, n) => b.onclick = () => answer(n));
      ctx.keys = e => { if (!answered && '1234'.includes(e.key)) answer(+e.key - 1); else if (answered && (e.key === ' ' || e.key === 'Enter')) { i++; ask(); } else return false; return true; };
    };
    ask();
  };
}


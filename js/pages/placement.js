// Placement test: 8 kanji per level, starting at N5, each with four meanings to choose from (or "I don't know").
// A level counts as passed at 6 of 8; the test stops at the first level that isn't. The result suggests where to
// start, and can mark the kanji of the passed levels as known so they never come up as new cards.
import * as S from '../store.js?v=20261209002044';
import { app, ctx, esc } from './ui.js?v=20261209002044';

const PER = 8, PASS = 6;
const pick = (a, n) => S.shuffle(a).slice(0, n);

export function placementPage() {
  const levels = S.ORDER.filter(lv => S.data.kanji.some(k => k.lv === lv));
  app.innerHTML = `<h1>Placement test</h1><div class="card">
    <p>Already know some kanji? Answer ${PER} quick questions per level, starting at N5: pick the meaning of each kanji. Choose <b>I don't know</b> rather than guess, so the result is right.</p>
    <p class="small muted">A level is passed at ${PASS} of ${PER}. The test stops at the first level you don't pass, so it takes 1 to 5 minutes. Nothing changes until you choose what to do with the result.</p>
    <p class="row"><button class="btn primary" id="pl-go">Start</button><a class="btn" href="#/sets">Choose study sets myself</a></p></div>`;
  app.querySelector('#pl-go').onclick = () => run(levels);
}

function run(levels) {
  const me = ctx.token, scores = [];
  let li = 0, qs = [], qi = 0, right = 0;
  const startLevel = () => { const lv = levels[li]; qs = pick(S.data.kanji.filter(k => k.lv === lv), PER); qi = 0; right = 0; ask(); };
  const ask = () => {
    if (me !== ctx.token) return;
    const lv = levels[li], k = qs[qi], pool = S.data.kanji.filter(x => x.lv === lv && x.c !== k.c && x.m[0] !== k.m[0]);
    const opts = S.shuffle([k.m[0], ...[...new Set(pick(pool, 6).map(x => x.m[0]))].slice(0, 3)]);
    app.innerHTML = `<h1>Placement test</h1><div class="card pl-q">
      <p class="small muted">${lv} · question ${qi + 1} of ${PER}</p>
      <div class="pl-k" lang="ja">${esc(k.c)}</div>
      <div class="pl-opts">${opts.map((m, i) => `<button class="btn" data-m="${esc(m)}"><span class="muted small">${i + 1}</span> ${esc(m)}</button>`).join('')}
        <button class="btn" data-m=""><span class="muted small">0</span> I don't know</button></div></div>`;
    const answer = m => {
      if (m === k.m[0]) right++;
      if (++qi < PER) return ask();
      scores.push([lv, right]);
      if (right >= PASS && ++li < levels.length) return startLevel();
      result(levels, scores);
    };
    app.querySelectorAll('.pl-opts button').forEach(b => b.onclick = () => answer(b.dataset.m));
    ctx.keys = e => { const n = '01234'.indexOf(e.key); if (n < 0 || n > opts.length) return; e.preventDefault(); answer(n ? opts[n - 1] : ''); };
  };
  startLevel();
}

function result(levels, scores) {
  ctx.keys = null;
  const passed = scores.filter(([, r]) => r >= PASS).map(([lv]) => lv), next = levels.find(lv => !passed.includes(lv));
  const known = S.data.kanji.filter(k => passed.includes(k.lv)), set = next && S.data.sets.find(x => x.lv === next);
  app.innerHTML = `<h1>Placement test</h1><div class="card">
    <h2>${next ? `Start at ${next}` : 'You know kanji at every level'}</h2>
    <ul>${scores.map(([lv, r]) => `<li>${lv}: ${r} of ${PER}${r >= PASS ? ' (passed)' : ''}</li>`).join('')}</ul>
    <p>${passed.length ? `You seem to know most of the ${passed.join(', ')} kanji.` : 'N5 is the place to start.'}${set ? ` New flashcards can start at ${esc(S.setLabel(set))}.` : ''}</p>
    <div class="row">${set ? `<button class="btn primary" id="pl-set">Study ${next} from the start</button>` : ''}
      ${known.length ? `<button class="btn" id="pl-know">Also mark the ${known.length} kanji of ${passed.join(', ')} as known</button>` : ''}
      <a class="btn" href="#/placement">Take it again</a></div>
    <p class="small muted">Marking a level as known skips its kanji in new flashcards; any you get wrong later can be added back from the kanji's page. A short test is only a guess: if a set feels too easy or too hard, change it under <a href="#/sets">Study sets</a>.</p>
    <p class="msg" id="pl-msg" aria-live="polite"></p></div>`;
  const msg = t => { app.querySelector('#pl-msg').textContent = t; };
  const b1 = app.querySelector('#pl-set'); if (b1) b1.onclick = () => { S.setStudySets([set.id]); msg(`Your study set is now ${S.setLabel(set)}. New flashcards come from there.`); };
  const b2 = app.querySelector('#pl-know'); if (b2) b2.onclick = () => { S.learnMany(known.map(k => k.c)); b2.disabled = true; msg(`Marked ${known.length} kanji as known.`); };
}

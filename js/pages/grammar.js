// Grammar lessons: a list by level, and one page per point with examples and a "Study this" button that adds
// a fill-in-the-blank flashcard (see flashcards.js).
import * as S from '../store.js?v=20261208082041';
import { GRAMMAR, grammarBy, marked, plain } from '../grammar.js?v=20261208082041';
import { app, esc, say } from './ui.js?v=20261208082041';

const LABEL = { new: 'not started', learning: 'learning', known: 'known' };
const statusOf = g => S.itemStatus('grammar:' + g.id);

export function grammarPage(arg) {
  if (arg) return lesson(arg);
  const levels = [...new Set(GRAMMAR.map(g => g.lv))];
  const n = s => GRAMMAR.filter(g => statusOf(g) === s).length;
  app.innerHTML = `<h1>Grammar <span class="tag">beta</span></h1>
  <div class="card"><p>Short lessons for N5 and N4. Open one, read the examples, then press <b>Study this</b> to get a
    fill-in-the-blank flashcard for it, with a different example each time it comes up.</p>
    <p class="small muted">${n('known')} known · ${n('learning')} learning · ${n('new')} not started. Grammar you meet in the reader is listed under each text.</p></div>
  ${levels.map(lv => `<div class="card"><h2>${lv}</h2><div class="gram-list">${GRAMMAR.filter(g => g.lv === lv).map(g => {
    const s = statusOf(g);
    return `<a class="gram-item ${s}" href="#/grammar/${g.id}"><b lang="ja">${esc(g.t)}</b><span class="muted small">${esc(g.m)}</span>${s !== 'new' ? `<span class="small gram-st">${LABEL[s]}</span>` : ''}</a>`;
  }).join('')}</div></div>`).join('')}`;
}

function lesson(id) {
  const g = grammarBy.get(id);
  if (!g) { location.replace('#/grammar'); return; }
  const at = GRAMMAR.indexOf(g), prev = GRAMMAR[at - 1], next = GRAMMAR[at + 1], s = statusOf(g);
  app.innerHTML = `<p class="small"><a href="#/grammar">← All grammar</a></p>
  <h1 lang="ja">${esc(g.t)}</h1>
  <div class="card"><p class="meanings">${esc(g.m)}</p><p>${esc(g.e)}</p><p class="small muted">${g.lv}</p></div>
  <div class="card"><h2>Examples <a class="small" href="#/shadow" style="font-weight:400;margin-left:.5rem">Practise saying them</a></h2>${g.x.map(([ja, en]) => `<div class="gram-ex"><p lang="ja" class="gram-ja">${marked(ja, esc)} ${say(plain(ja))}</p><p class="muted small">${esc(en)}</p></div>`).join('')}</div>
  <div class="card row">${s === 'new' ? '<button class="btn primary" id="g-study">Study this</button><span class="small muted">Adds a fill-in-the-blank flashcard, shown next.</span>'
    : `<span>In your flashcards (${LABEL[s]}).</span><a class="btn" href="#/">Flashcards</a>`}</div>
  <div class="row" style="justify-content:space-between">${prev ? `<a class="btn small" href="#/grammar/${prev.id}">← <span lang="ja">${esc(prev.t)}</span></a>` : '<span></span>'}${next ? `<a class="btn small" href="#/grammar/${next.id}"><span lang="ja">${esc(next.t)}</span> →</a>` : ''}</div>`;
  const b = app.querySelector('#g-study');
  if (b) b.onclick = () => { S.studyGrammar(g.id); lesson(id); };
}

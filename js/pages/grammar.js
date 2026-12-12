// Grammar lessons: a list by level, and one page per point with examples and a "Study this" button that adds
// a fill-in-the-blank flashcard (see flashcards.js).
import * as S from '../engine/store.js?v=20261211203536';
import { app, esc, say } from './ui.js?v=20261211203536';
import { C as Co } from '../engine/course.js?v=20261211203536';
const { GRAMMAR, GRAMMAR_TAGS, grammarBy, marked, plain, loadGrammar } = Co;

const LABEL = { new: 'not started', learning: 'learning', known: 'known' };
const statusOf = g => S.itemStatus('grammar:' + g.id);
// Register and usage tags (data-src/grammar/tags.json). A tag links to the list filtered by it.
const tagChip = (t, on) => `<a class="gtag gtag-${t}${on ? ' on' : ''}" href="#/grammar${on ? '' : '?tag=' + t}" title="${esc(GRAMMAR_TAGS[t][1])}"${on ? ' aria-current="true"' : ''}>${esc(GRAMMAR_TAGS[t][0])}</a>`;

export async function grammarPage(arg, tag) {
  await loadGrammar();
  if (arg) return lesson(arg);
  if (!GRAMMAR_TAGS[tag]) tag = null;
  const shown = g => !tag || (g.tg || []).includes(tag);
  const levels = S.ORDER.filter(lv => GRAMMAR.some(g => g.lv === lv));
  const n = s => GRAMMAR.filter(g => statusOf(g) === s).length;
  app.innerHTML = `<h1>Grammar <span class="tag">beta</span></h1>
  <div class="card"><p>Short lessons for N5 to N1. Open one, read the examples, then press <b>Study this</b> to get a
    fill-in-the-blank flashcard for it, with a different example each time it comes up.</p>
    <p class="small muted">${n('known')} known · ${n('learning')} learning · ${n('new')} not started. Grammar you meet in the reader is listed under each text. Each lesson is tagged with where it is used (casual, formal, written and so on). The N3, N2 and N1 lessons, and the newer N5 and N4 ones, are new: most were compared with well-known grammar guides (each lesson says so), and all examples were written for Zakodou. If something looks wrong, please tell us from the lesson page.</p></div>
  <div class="card"><h2 class="small" style="margin:0 0 .4rem">Show only</h2><div class="gtags">${Object.keys(GRAMMAR_TAGS).map(t => tagChip(t, t === tag)).join('')}</div>
    ${tag ? `<p class="small" style="margin:.5rem 0 0"><b>${esc(GRAMMAR_TAGS[tag][0])}:</b> ${esc(GRAMMAR_TAGS[tag][1])} ${GRAMMAR.filter(shown).length} lessons. <a href="#/grammar">Show all</a></p>` : ''}</div>
  ${levels.filter(lv => GRAMMAR.some(g => g.lv === lv && shown(g))).map(lv => `<div class="card"><h2>${lv}</h2><div class="gram-list">${GRAMMAR.filter(g => g.lv === lv && shown(g)).map(g => {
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
  <div class="card"><p class="meanings">${esc(g.m)}</p>${g.f ? `<p class="gram-form"><b>Form</b> <span lang="ja">${esc(g.f)}</span></p>` : ''}<p>${esc(g.e)}</p>
    ${g.c ? `<p class="small"><b>Not to be confused with</b> ${esc(g.c)}</p>` : ''}<p class="gtags" aria-label="Where it is used">${(g.tg || []).map(t => tagChip(t)).join('')}</p>
    <ul class="small muted gtag-why">${(g.tg || []).map(t => `<li><b>${esc(GRAMMAR_TAGS[t][0])}</b>: ${esc(GRAMMAR_TAGS[t][1])}</li>`).join('')}</ul><p class="small muted">${g.lv}</p></div>
  <div class="card"><h2>Examples <a class="small" href="#/shadow" style="font-weight:400;margin-left:.5rem">Practice saying them</a></h2>${g.x.map(([ja, en]) => `<div class="gram-ex"><p lang="ja" class="gram-ja">${marked(ja, esc)} ${say(plain(ja))}</p><p class="muted small">${esc(en)}</p></div>`).join('')}</div>
  <div class="card row">${s === 'new' ? '<button class="btn primary" id="g-study">Study this</button><span class="small muted">Adds a fill-in-the-blank flashcard, shown next.</span>'
    : `<span>In your flashcards (${LABEL[s]}).</span><a class="btn" href="#/">Flashcards</a>`}</div>
  <p class="small muted">${g.chk ? `Checked against ${g.chk.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join(' and ')}; explanation and examples written for Zakodou. ` : ''}Something wrong or unclear? <a href="#/feedback?t=data">Tell us</a> (this lesson is sent with it).</p>
  <div class="row" style="justify-content:space-between">${prev ? `<a class="btn small" href="#/grammar/${prev.id}">← <span lang="ja">${esc(prev.t)}</span></a>` : '<span></span>'}${next ? `<a class="btn small" href="#/grammar/${next.id}"><span lang="ja">${esc(next.t)}</span> →</a>` : ''}</div>`;
  const b = app.querySelector('#g-study');
  if (b) b.onclick = () => { S.studyGrammar(g.id); lesson(id); };
}

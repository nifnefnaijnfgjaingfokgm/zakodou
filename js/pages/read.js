// The reader: graded texts and your own, split into words you can tap for their meaning. Each text shows how
// many of its words you know and which few to learn to reach 95%. A tapped word can become a flashcard that
// keeps the sentence you met it in; looking up a word you're reviewing brings its card back today.
import * as S from '../store.js?v=20261209002044';
import * as Disk from '../storage.js?v=20261209002044';
import * as Rd from '../reader.js?v=20261209002044';
import { LIBRARY, loadLibrary } from '../library.js?v=20261209002044';
import { findGrammar, loadGrammar } from '../grammar.js?v=20261209002044';
import { app, ctx, esc, num, say, knownText, furiMode, FURI, setFuri, link, confirmTwice } from './ui.js?v=20261209002044';

let dictP = null;
/** The reader's dictionary, loaded once (about 600 KB). */
const dict = () => dictP ??= Promise.all([fetch('data/dict.json').then(r => { if (!r.ok) throw new Error(`Could not load the dictionary (${r.status})`); return r.json(); }), S.allWords()])
  .then(([e, words]) => Rd.makeDict(e, new Set(words.map(w => w.i)))).catch(e => { dictP = null; throw e; });
const myTexts = async () => (await Disk.readExtra('texts')) || [];
const saveTexts = list => Disk.writeExtra('texts', list);
const pctText = p => Math.floor(p * 100) + '%';

export async function readPage(arg) {
  await Promise.all([loadGrammar(), loadLibrary()].map(p => p.catch(e => console.error(e))));
  const me = ctx.token;
  app.innerHTML = `<h1>Reader</h1><div class="card"><p class="muted">Loading the dictionary…</p></div>`;
  const [d, mine] = await Promise.all([dict(), myTexts()]);
  if (me !== ctx.token) return;
  if (!arg) return library(d, mine);
  if (arg === 'new') return editor(mine);
  const t = LIBRARY.find(x => x.id === arg) || mine.find(x => x.id === arg);
  if (!t) { app.innerHTML = `<h1>Reader</h1><div class="card"><p>That text isn't here. It may have been deleted, or saved on another device (your texts stay on the device you added them on).</p><a class="btn" href="#/read">All texts</a></div>`; return; }
  reader(d, t, mine);
}

function library(d, mine) {
  const row = t => {
    const sc = Rd.score(Rd.tokenize(d, t.text), S.knowsWord);
    return `<a class="card row read-item" href="#/read/${t.id}"><span><b lang="ja">${esc(t.title)}</b>${t.en ? ` <span class="muted small">${esc(t.en)}</span>` : ''}
      <span class="muted small" style="display:block">${t.level ? t.level + ' · ' : ''}${num(sc.total)} words · you know ${pctText(sc.pct)}</span></span>
      <span class="read-pct ${sc.pct >= 0.95 ? 'ok' : ''}">${pctText(sc.pct)}</span></a>`;
  };
  app.innerHTML = `<h1>Reader <span class="tag">beta</span></h1>
  <div class="card"><p>Read real Japanese and tap any word for its meaning. Each text shows how many of its words you know,
    and the few to learn to reach 95%, where reading starts to feel easy. The grammar in each text links to its <a href="#/grammar">lesson</a>.</p>
    <p class="small muted">Furigana shows only over words you don't know yet (change it inside a text). Words you add become flashcards that keep the sentence you met them in.</p></div>
  <h2>Your texts</h2>
  <div class="card row"><span class="muted small">Paste something you want to read: a news story, song lyrics, a page from a manga. It stays on this device.</span><a class="btn primary" href="#/read/new">Add a text</a></div>
  ${mine.map(row).join('')}
  <h2>Graded texts</h2>
  ${LIBRARY.map(row).join('')}`;
}

function editor(mine) {
  app.innerHTML = `<h1>Add a text</h1>
  <div class="card"><label class="field"><span>Title</span><input id="rt-title" maxlength="80" placeholder="For example: NHK news, 12 March"></label>
    <label class="field"><span>Japanese text</span><textarea id="rt-text" rows="12" lang="ja" placeholder="Paste Japanese text here"></textarea></label>
    <p class="small muted">Kept on this device only, not in your account. Up to 20,000 characters.</p>
    <div class="row"><button class="btn primary" id="rt-save">Save and read</button><a class="btn" href="#/read">Cancel</a><span id="rt-msg" class="small"></span></div></div>`;
  const $ = q => app.querySelector(q);
  $('#rt-save').onclick = async () => {
    const text = $('#rt-text').value.trim().slice(0, 20000), title = $('#rt-title').value.trim() || text.slice(0, 20);
    if (!/[぀-ヿ㐀-鿿]/.test(text)) { $('#rt-msg').textContent = 'Paste some Japanese text first.'; return; }
    const t = { id: 'my' + Date.now().toString(36), title, text, at: Date.now() };
    if (!await saveTexts([t, ...mine])) { $('#rt-msg').textContent = 'There was no room to save it on this device.'; return; }
    location.hash = '#/read/' + t.id;
  };
}

function reader(d, t, mine) {
  const tokens = Rd.tokenize(d, t.text), own = !LIBRARY.includes(t), gram = findGrammar(t.text);
  // Where each token starts in the text, for the sentence around it.
  let at = 0; for (const tk of tokens) { tk.at = at; at += tk.t.length; }
  let open = null; // the token whose meaning is showing
  const item = e => 'word:' + e.i;
  const wordHtml = (tk, n) => {
    if (!tk.entry) return esc(tk.t).replace(/\n/g, '<br>');
    const e = tk.entry, known = S.knowsWord(e), grammar = Rd.isGrammar(e);
    const parts = tk.read ? [[tk.t, tk.read]] : Rd.rubyParts(tk.t, tk.base, e.r);
    const html = parts.map(([x, r]) => r ? `<ruby${known || knownText(x) ? ' class="kf"' : ''}>${esc(x)}<rt>${esc(r)}</rt></ruby>` : esc(x)).join('');
    return `<span class="rw${known || grammar ? '' : ' new'}${n === open ? ' on' : ''}" data-n="${n}" role="button" tabindex="0">${html}</span>`;
  };
  const paint = () => {
    const sc = Rd.score(tokens, S.knowsWord), need = sc.toLearn.slice(0, sc.reach);
    const started = e => { const c = S.cardOf('r:' + item(e)); return !!(c && (c.type || c.pri)); }, toAdd = need.filter(x => !started(x.entry));
    const y = scrollY;
    app.innerHTML = `<p class="small"><a href="#/read">← All texts</a></p>
    <h1 lang="ja">${esc(t.title)}</h1>
    <div class="card"><div class="row" style="justify-content:space-between"><b>You know ${pctText(sc.pct)} of the words</b><span class="muted small">${num(sc.known)} of ${num(sc.total)}, not counting particles</span></div>
      <div class="bar" role="img" aria-label="${pctText(sc.pct)} known"><i class="a" style="width:${sc.pct * 100}%"></i></div>
      ${need.length ? `<p class="small">Learn ${need.length === 1 ? 'this word' : `these ${need.length} words`} to reach 95%:</p>
        <div class="read-need">${need.slice(0, 40).map(({ entry: e, n }) => `<span class="chip${started(e) ? ' on' : ''}" lang="ja" title="${esc(e.g)}">${esc(e.w)} <span class="muted small">${n > 1 ? '×' + n : ''}</span></span>`).join('')}${need.length > 40 ? ` <span class="muted small">and ${need.length - 40} more</span>` : ''}</div>
        <div class="row">${toAdd.length ? `<button class="btn small" id="rd-addall">Add ${toAdd.length === 1 ? 'it' : `${toAdd.length === need.length ? 'all ' : ''}${toAdd.length}${toAdd.length < need.length ? ' not yet added' : ''}`} as flashcards</button>` : '<span class="small muted">All of them are in your flashcards.</span>'}<span class="small muted" id="rd-msg"></span></div>`
        : `<p class="small muted">That's 95% or more: this text should read comfortably.</p>`}</div>
    ${gram.length ? `<div class="card"><p class="small"><b>Grammar in this text</b> <span class="muted">(tap one for its lesson)</span></p><div class="read-need">${gram.map(({ g, n }) =>
      `<a class="chip${S.itemStatus('grammar:' + g.id) !== 'new' ? ' on' : ''}" href="#/grammar/${g.id}" title="${esc(g.m)}"><span lang="ja">${esc(g.t)}</span>${n > 1 ? ` <span class="muted small">×${n}</span>` : ''}</a>`).join('')}</div></div>` : ''}
    <div class="row small"><label>Furigana <select id="rd-furi">${FURI.map(([v, l]) => `<option value="${v}"${furiMode() === v ? ' selected' : ''}>${l.replace("kanji I don't know yet", "words I don't know yet")}</option>`).join('')}</select></label>
      <label><input type="checkbox" id="rd-vert"${S.state.settings.readVertical ? ' checked' : ''}> Vertical text (縦書き)</label>
      ${own ? '<button class="btn small" id="rd-del">Delete this text</button><span class="small" id="rd-dmsg"></span>' : ''}</div>
    <div class="card reader${S.state.settings.readVertical ? ' vert' : ''}" lang="ja" data-furi="${furiMode()}">${tokens.map(wordHtml).join('')}</div>
    <div id="rd-pop" class="card rd-pop" hidden></div>`;
    scrollTo(0, y);
    wire(toAdd);
    if (open != null) show(open, false);
  };
  const show = (n, looked = true) => {
    const tk = tokens[n], e = tk?.entry, pop = app.querySelector('#rd-pop'); if (!e) return;
    open = n;
    app.querySelectorAll('.rw.on').forEach(x => x.classList.remove('on')); app.querySelector(`.rw[data-n="${n}"]`)?.classList.add('on');
    const it = item(e), card = S.cardOf('r:' + it), started = card && (card.type || card.pri), known = S.knowsWord(e);
    const brought = looked && S.lookedUp(it);
    const kanji = [...new Set(e.w.match(/[㐀-鿿豈-﫿]/g) || [])].filter(c => S.data.by.has(c));
    pop.hidden = false;
    pop.innerHTML = `<button class="icon rd-x" aria-label="Close">✕</button>
      <p class="rd-w"><span lang="ja">${esc(e.w)}</span> <span class="muted" lang="ja">${esc(e.r)}</span> ${say(e.r)}</p>
      ${tk.read ? `<p class="small muted"><span lang="ja">${esc(tk.t)}</span> is read <span lang="ja">${esc(tk.read)}</span> ${say(tk.read)}</p>`
        : tk.t !== e.w ? `<p class="small muted">Written here as <span lang="ja">${esc(tk.t)}</span> (from <span lang="ja">${esc(tk.base)}</span>)</p>` : ''}
      <p>${esc(e.g)}</p><p class="small muted">${esc(e.p || '')}${known ? ' · you know this' : started ? ' · in your flashcards' : ''}</p>
      ${brought ? '<p class="small">You looked it up, so its flashcard comes back today.</p>' : ''}
      ${kanji.length ? `<p class="row" style="gap:.3rem">${kanji.map(c => `<a class="tile sm ${S.status(c)}" lang="ja" href="${link(c)}" title="${esc(S.data.by.get(c).m[0])}">${esc(c)}</a>`).join('')}</p>` : ''}
      <div class="row">${started ? '' : `<button class="btn small primary" id="rd-add">Add as a flashcard</button>`}
        <button class="btn small" id="rd-know">${S.isLearned(it) ? "I don't know it yet" : 'I know this'}</button></div>`;
    pop.querySelector('.rd-x').onclick = () => { open = null; pop.hidden = true; app.querySelectorAll('.rw.on').forEach(x => x.classList.remove('on')); };
    const add = pop.querySelector('#rd-add');
    if (add) add.onclick = () => { S.saveWord(e, Rd.sentenceAt(t.text, tk.at), Rd.rubyParts(e.w, e.w, e.r)); paint(); };
    pop.querySelector('#rd-know').onclick = () => { S.knowWord(it, !S.isLearned(it)); paint(); };
  };
  const wire = need => {
    const box = app.querySelector('.reader');
    box.onclick = ev => { const w = ev.target.closest('.rw'); if (w) show(+w.dataset.n); };
    box.onkeydown = ev => { const w = ev.target.closest('.rw'); if (w && (ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); show(+w.dataset.n); } };
    app.querySelector('#rd-furi').onchange = ev => { setFuri(ev.target.value); box.dataset.furi = furiMode(); };
    app.querySelector('#rd-vert').onchange = ev => { S.state.settings.readVertical = ev.target.checked; S.save(); box.classList.toggle('vert', ev.target.checked); };
    const all = app.querySelector('#rd-addall');
    if (all) all.onclick = () => {
      for (const { entry: e } of need) { const tk = tokens.find(x => x.entry === e); S.saveWord(e, Rd.sentenceAt(t.text, tk.at), Rd.rubyParts(e.w, e.w, e.r)); }
      paint(); app.querySelector('#rd-msg') && (app.querySelector('#rd-msg').textContent = 'Added. They come first in your flashcards.');
    };
    const del = app.querySelector('#rd-del');
    if (del) confirmTwice(del, 'Yes, delete it', m => { app.querySelector('#rd-dmsg').textContent = m; }, 'Press again to delete this text from this device.', async () => {
      await saveTexts(mine.filter(x => x.id !== t.id)); location.hash = '#/read';
    });
  };
  paint();
}

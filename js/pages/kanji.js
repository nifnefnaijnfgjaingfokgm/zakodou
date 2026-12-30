import { picture, speeds, drawRate, artWord, hintOf, construct, compare, btn, routeLink, paper, readOf } from './studio.js?v=20261230043001';
import { illustrated, builds } from '../../course/ja/pictures.js?v=20261230043001';
// Moved from app.js. A kanji's page.
import * as S from '../engine/store.js?v=20261230043001';
import * as D from '../engine/draw.js?v=20261230043001';
import * as G from '../engine/games.js?v=20261230043001';
import * as M from '../engine/match.js?v=20261230043001';
import * as H from '../engine/handwrite.js?v=20261230043001';
import * as R from '../engine/srs.js?v=20261230043001';
import * as Acc from '../engine/account.js?v=20261230043001';
import * as F from '../engine/fish.js?v=20261230043001';
import * as Sim from '../engine/similar.js?v=20261230043001';
import * as Pf from '../engine/prefs.js?v=20261230043001';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261230043001';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261230043001';
import { browse, searchPage, search } from './browse.js?v=20261230043001';
import { drawPage } from './writing.js?v=20261230043001';
import { quiz, makeQuestion } from './quiz.js?v=20261230043001';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261230043001';
import { sets, pickMode, myListCard } from './sets.js?v=20261230043001';
import { progress } from './progress.js?v=20261230043001';
import { GAMES, gamesHub } from './hub.js?v=20261230043001';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261230043001';
export function historyCard(c) {
  const h = S.historyOf(c), rc = S.state.cards['r:' + c], wc = S.state.cards['w:' + c];
  const cardLine = (card, what) => !card ? '' : card.susp ? `<li>${what}: <b>suspended</b></li>` : !card.type ? (card.flag ? `<li>${what}: not started, ${S.FLAGS[card.flag][0].toLowerCase()} flag</li>` : '')
    : `<li>${what}: next review ${S.dueOf(card) <= Date.now() ? '<b>due now</b>' : 'in ' + S.span(S.dueOf(card) - Date.now())}${card.type === 2 ? `, interval ${daysText(card.ivl)}, ease ${Math.round((card.ease || 2.5) * 100)}%` : ', in learning steps'}${card.lapses ? `, forgotten ${card.lapses} time${card.lapses === 1 ? '' : 's'}` : ''}${card.flag ? `, ${S.FLAGS[card.flag][0].toLowerCase()} flag` : ''}${card.leech ? ', leech' : ''}</li>`;
  const susp = rc?.susp || wc?.susp;
  const cards = (rc?.type || wc?.type || susp || rc?.flag) ? `<ul class="small plain">${cardLine(rc, 'Reading card')}${cardLine(wc, 'Writing card')}</ul>${susp ? '<p><button class="btn small" id="unsusp">Unsuspend</button></p>' : ''}` : '<p class="small muted">Not in your flashcards yet.</p>';
  if (!h || !h.seen) return `<div class="card"><h2>Your history</h2><p class="muted">You haven't practiced this kanji in any exercise yet.${h?.v ? ` You've opened this page ${h.v} time${h.v === 1 ? '' : 's'}.` : ''}</p>${cards}</div>`;
  const rows = Object.entries(S.MODES).filter(([m]) => h.x[m]).map(([m, name]) => { const [n, r] = h.x[m];
    return `<tr><td>${name}</td><td>${n}</td><td>${r}</td><td>${n - r}</td><td>${rateBar(r, n)} ${pct(r, n)}</td></tr>`; }).join('');
  return `<div class="card"><h2>Your history</h2>
    <div class="stats mini"><div class="stat"><b>${h.seen}</b>times practiced</div><div class="stat"><b>${pct(h.right, h.seen)}</b>success rate</div>
      <div class="stat"><b>${ago(h.f)}</b>first practiced</div><div class="stat"><b>${ago(h.t)}</b>last practiced</div>${h.v ? `<div class="stat"><b>${h.v}</b>page views</div>` : ''}</div>
    <table class="hist"><thead><tr><th>Exercise</th><th>Seen</th><th>Right</th><th>Wrong</th><th>Success</th></tr></thead><tbody>${rows}</tbody></table>
    ${cards}
    <h3>Recent activity</h3><ol class="recent">${h.e.slice().reverse().slice(0, 10).map(([t, m, ok]) => `<li class="${ok ? 'ok' : 'no'}"><span aria-hidden="true">${ok ? '✓' : '✗'}</span> ${S.MODES[m]} <span class="muted small">${ago(t)}</span><span class="sr">${ok ? ', right' : ', wrong or with help'}</span></li>`).join('')}</ol>
    <p class="small muted">"Right" means answered without mistakes or help, such as hints or reveals.</p></div>`;
}

export async function kanjiPage(c) {
  const k = data.by.get(c);
  if (!k) { app.innerHTML = `<h1 lang="ja">${esc(c)}</h1><p>This kanji isn't one of the JLPT kanji on this site.</p>`; return; }
  const me = ctx.token, [det, strokes, sents] = await Promise.all([S.load('details'), S.load('strokes'), S.load('sentences')]);
  if (me !== ctx.token) return;
  const d = det[c], i = data.kanji.indexOf(k), prev = data.kanji[i - 1], next = data.kanji[i + 1], st = S.status(c);
  S.viewed(c);
  // Easy to confuse with: the closest stroke shapes first, then kanji that share most of their parts.
  const parts = data.kanji.filter(o => o !== k).map(o => [o.c, o.k.filter(p => k.k.includes(p)).length / new Set([...o.k, ...k.k]).size || 0])
    .filter(x => x[1] >= 0.5).sort((a, b) => b[1] - a[1]).map(x => x[0]);
  const look = [...new Set([...(k.v || []).slice(0, 8), ...parts])].filter(x => data.by.has(x)).slice(0, 10);
  const hi = html => html.replaceAll(c, `<mark>${c}</mark>`);
  const pic=illustrated.get(c), example=pic||d.w[0], family=data.kanji.filter(o=>o.c!==c && o.k.includes(c));
  const unlocks=data.words.filter(w=>w.w.includes(c) && [...w.w].every(x=>x===c||!data.by.has(x)||S.status(x)==='known'));
  app.innerHTML = `<div class="zbar zkanav"><a href="#/browse">← Kanji atlas</a><span>${k.lv} · ${k.s} strokes · ${st==='new'?'New':st}</span><div class="row">
    ${prev?routeLink('k/'+prev.c,'← '+prev.c):''}${next?routeLink('k/'+next.c,next.c+' →'):''}</div></div>
  <div class="card zhero"><div class="zpair"><div id="box"></div>${pic?picture(pic):''}</div><div>
    <div class="zcap">01　Understand</div><h1><span class="sr" lang="ja">${c}</span>${esc(k.m.slice(0,3).join(', '))}</h1>
    <p>${example?artWord(pic||{...example,en:example.g[0]}):esc(readOf(k))+say(readOf(k))}</p>
    <p>${esc(hintOf(k))}</p>
    <div class="row">${pic?routeLink('pictures/'+pic.id,'Picture recall',true):''}${builds[c]?btn('build','Build '+c,!pic):''}<button class="btn" id="anim">▶ Stroke order</button>
    ${routeLink('draw/'+c,'Write',!pic&&!builds[c])}</div>
    ${speeds(true)}
  </div></div>
  <div class="card"><div class="zcap">02　Learn</div>${readings(k)}
  <div class="row">${st==='new'&&!S.isLearned(c)?'<button class="btn main" id="add">Start learning now</button>':''}
    <a class="btn" href="#/quiz?k=${c}">Quiz</a>${look.length?btn('contrast','Compare similar'):''}${btn('print','Worksheet')}
    <a target="_blank" rel="noopener" href="https://jisho.org/search/${encodeURIComponent(c)}%20%23kanji">Dictionary ↗</a></div>
  ${unlocks.length?`<p>With ${c} and your known kanji, you can recognize the characters in <b>${unlocks.length}</b> words from the loaded lists. Try <span lang="ja">${unlocks.slice(0,5).map(w=>esc(w.w)).join(' · ')}</span>.</p>`:''}
  <details class="zdetails"><summary>Study list, meanings &amp; reference</summary><p>${esc(k.m.join(', '))}</p>
      <p class="row"><span class="tag">${esc(k.lv || '')}</span>${data.setOf.get(k.c) ? `<a class="tag" href="#/sets/${data.setOf.get(k.c).id}">Set ${data.setOf.get(k.c).n}</a>` : ''}<span class="tag">${k.s} strokes</span>
        ${k.g ? `<span class="tag">${k.g <= 6 ? 'School grade ' + k.g : k.g === 8 ? 'Jōyō (secondary)' : 'Name kanji'}</span>` : ''}
        ${k.f ? `<span class="tag">Newspaper rank ${k.f}</span>` : ''}
        <span class="tag ${st === 'known' ? 'green' : st === 'learning' ? '' : 'red'}">${st === 'new' ? 'not started' : st}</span>
        ${S.isLearned(c) ? '<span class="tag green">✓ Learned</span>' : S.inStudy(c) ? '<span class="tag">In your study list</span>' : ''}</p>
      <p class="row">${S.isLearned(c)
        ? '<span class="muted small">Learned kanji are left out of every exercise and review.</span><button class="btn main" id="relearn">Re-add to my study list</button>'
        : `<button class="btn" id="instudy">${S.inStudy(c) ? 'Remove from my study list' : 'Add to my study list'}</button><button class="btn" id="learn" title="Hide it from every exercise and review until you re-add it">Mark as learned</button>`}</p>
      </details><p class="msg" id="kmsg" aria-live="polite"></p></div>
  <div class="zcap zexplore">03　Explore</div>
  <details class="card zdetails"><summary>Challenges and games</summary>
  <div class="card"><h2>Practice this kanji</h2><p class="row">${[['challenge', 'Challenge'], ['quiz', 'Quiz'], ['swim', 'Swim & Eat'], ['fishing', 'Fishing'], ['chase', 'Shark Chase'], ['match', 'Matching'], ['memory', 'Memory'], ['wordsearch', 'Word search'], ['crossword', 'Crossword']]
      .map(([p, t], i) => `<a class="btn ${i ? '' : 'main'}" href="#/${p}?k=${encodeURIComponent(c)}${p === 'challenge' ? '&go=1' : ''}">${t}</a>`).join('')}<a class="btn" href="#/draw/${encodeURIComponent(c)}">Practice writing</a></p>
    <p class="small muted">A challenge takes <span lang="ja">${esc(c)}</span> through random tests and games. The games use <span lang="ja">${esc(c)}</span> and kanji related to it (from its words, look-alikes and its study set).</p></div></details>
  ${d.p.length ? `<div class="card"><h2>Built from</h2><div class="chips">${d.p.map(chip).join('')}</div></div>` : ''}
  <div class="card" id="notecard">${S.noteOf(c) ? `<h2>Your note</h2><p id="notetext">${esc(S.noteOf(c)).replace(/\n/g, '<br>')}</p>` : '<h2>Your note</h2><p class="small muted" id="notetext">No note yet. Notes show on this page and on the answer side of its flashcard.</p>'}
    <p class="row"><button class="btn small" id="noteedit">${S.noteOf(c) ? 'Edit note' : 'Add a note'}</button></p></div>
  <details class="card zdetails"><summary>Practice history</summary>${historyCard(c)}</details>
  ${family.length?`<div class="card"><h2>Find ${c} inside other kanji</h2><div class="chips">${family.slice(0,8).map(o=>chip(o.c)).join('')}</div></div>`:''}
  ${d.fam ? `<div class="card"><h2>Sound family: <span lang="ja">${esc(d.fam[0])} → ${esc(d.fam[1])}</span></h2>
     <p class="small muted">These share a part with this kanji and can also be read <span lang="ja">${esc(d.fam[1])}</span>.</p><div class="chips">${d.fam[2].map(chip).join('')}</div></div>` : ''}
  ${look.length ? `<div class="card"><h2>Easy to confuse with</h2><div class="chips">${look.map(chip).join('')}</div></div>` : ''}
  <div class="card"><h2>Words</h2>${d.w.length ? wordList(d.w) : '<p class="muted">No common words. This kanji is mostly used in names.</p>'}</div>
  <div class="card" id="sents"><div class="row" style="justify-content:space-between"><h2>Sentences</h2><label class="small">Furigana <select id="furi">${FURI.map(([v, t]) => `<option value="${v}" ${v === furiMode() ? 'selected' : ''}>${t}</option>`).join('')}</select></label></div>
    ${d.x.length ? '<p class="small muted">Select an underlined word for its meaning. Furigana is generated automatically and can be wrong.</p>' : '<p class="muted">No example sentences for this kanji.</p>'}
    ${d.x.map(id => { const s = sents[id], plain = s.j.map(t => typeof t === 'string' ? t : t[0].map(p => p[0]).join('')).join('');
      return `<div class="sent"><div class="jp" lang="ja">${s.j.map(t => typeof t === 'string' ? hi(esc(t)) : `<button data-gloss="${esc(`${t[1]}（${t[2]}）: ${t[3]}`)}">${hi(ruby(t[0]))}</button>`).join('')}${say(plain)}</div>
      <div>${esc(s.e)}</div><div class="gloss" aria-live="polite"></div></div>`; }).join('')}</div>
  <div class="row" style="justify-content:space-between">${prev ? `<a class="btn" lang="ja" href="${link(prev.c)}">← ${esc(prev.c)}</a>` : '<span></span>'}${next ? `<a class="btn" lang="ja" href="${link(next.c)}">${esc(next.c)} →</a>` : ''}</div>`;
  const svg = D.makeBox(`Stroke order for ${c}`); app.querySelector('#box').append(svg); D.drawStatic(svg, strokes[c], Pf.general().strokeNums !== 'off');
  app.querySelector('#anim').onclick = async () => {
    const pair=svg.closest('.zpair');pair.classList.add('zdrawing');
    await D.animate(svg, strokes[c],drawRate());pair.classList.remove('zdrawing');
  };
  app.querySelector('[data-do=build]')?.addEventListener('click',()=>construct(c));
  app.querySelector('[data-do=contrast]')?.addEventListener('click',()=>compare([c,...look.slice(0,3)]));
  app.querySelector('[data-do=print]').onclick=()=>paper([c]);
  for(const id of ['sents','notecard']){
    const node=app.querySelector('#'+id);node.parentNode.insertBefore(node,app.querySelector('.zexplore'));
  }
  app.querySelector('#add')?.addEventListener('click', () => { S.addToStudy(c); kanjiPage(c); });
  app.querySelector('#unsusp')?.addEventListener('click', () => { for (const x of ['r:', 'w:']) if (S.cardOf(x + c)?.susp) S.suspendCard(x + c); kanjiPage(c); });
  const after = t => { kanjiPage(c).then(() => S.tell(app.querySelector('#kmsg'), t, true)); };
  app.querySelector('#noteedit').onclick = () => {
    const nc = app.querySelector('#notecard');
    nc.innerHTML = `<label for="nt2"><b>Your note</b> <span class="small muted">shown here and on the answer side of its flashcard</span></label><textarea id="nt2" rows="3" maxlength="2000">${esc(S.noteOf(c))}</textarea>
      <p class="row"><button class="btn main small" id="nsave2">Save</button><button class="btn small" id="ncancel2">Cancel</button>${S.noteOf(c) ? '<button class="btn small danger" id="ndel2">Delete note</button>' : ''}</p>`;
    const t = nc.querySelector('textarea'); t.focus();
    nc.querySelector('#nsave2').onclick = () => { S.setNote(c, t.value); after(t.value.trim() ? 'Note saved.' : 'Note removed.'); };
    nc.querySelector('#ncancel2').onclick = () => kanjiPage(c);
    nc.querySelector('#ndel2')?.addEventListener('click', () => { S.setNote(c, ''); after('Note removed.'); });
  };
  app.querySelector('#instudy')?.addEventListener('click', () => { const was = S.inStudy(c); was ? S.removeKanji(c) : S.addKanji(c); after(was ? 'Taken out of your study list.' : 'Added to your study list.'); });
  const learnBtn = app.querySelector('#learn');
  if (learnBtn) confirmTwice(learnBtn, 'Yes, mark as learned', t => S.tell(app.querySelector('#kmsg'), t), 'Learned kanji are left out of every exercise and review until you re-add them. Press again to confirm.', () => { S.learn(c); after('Marked as learned. It won\'t come up again until you re-add it.'); });
  app.querySelector('#relearn')?.addEventListener('click', () => { S.addKanji(c); after('Back in your study list.'); });
  const box = app.querySelector('#sents'), furi = app.querySelector('#furi');
  const paint = () => { box.dataset.furi = furiMode(); };
  furi.onchange = () => { setFuri(furi.value); paint(); }; paint();
  box.onclick = e => { const b = e.target.closest('[data-gloss]'); if (!b) return;
    const s = b.closest('.sent'); s.querySelectorAll('.on').forEach(x => x.classList.remove('on')); b.classList.add('on'); s.querySelector('.gloss').textContent = b.dataset.gloss; };
}


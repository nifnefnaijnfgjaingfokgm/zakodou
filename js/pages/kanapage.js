// The kana starter: a chart of hiragana and katakana with how far each one has got, and a switch that puts
// kana flashcards first in the daily new cards (see store.js queue()).
import * as S from '../engine/store.js?v=20261231121501';
import { app, esc } from './ui.js?v=20261231121501';
import { C as Co } from '../engine/course.js?v=20261231121501';
const { KANA, GROUP_NAMES } = Co;

const SCRIPTS = [['hiragana', 'Hiragana', 'ひらがな', 'The everyday script: word endings, small words, and words without kanji.'],
  ['katakana', 'Katakana', 'カタカナ', 'For words from other languages (コーヒー, coffee), names, and emphasis.']];

/** How many kana have been started, learned (past their first steps) and known, for a list of kana. */
function counts(list) {
  const n = { started: 0, known: 0 };
  for (const k of list) { const s = S.itemStatus('kana:' + k.c); if (s !== 'new') n.started++; if (s === 'known') n.known++; }
  return n;
}

export function kanaPage() {
  const on = S.kanaOn(), left = S.kanaLeft().length, all = counts(KANA);
  app.innerHTML = `<div class="zbar"><h1>Kana starter</h1><div class="row"><a class="btn" href="#/browse">Kanji atlas</a><a class="btn" href="#/journey/0">First lessons</a><button class="btn" id="zprintkana">Print kana</button></div></div>
  <div class="card"><p>Japanese is written with two sets of kana (each sound written one way) and kanji. Learn the kana first:
    every reading on this site is written in kana. There are ${KANA.length} cards, hiragana first.</p>
    <p class="small muted">${all.started} started · ${all.known} known${left ? ` · ${left} not started` : ''}.
      ${on ? 'Kana come first in your new cards, before kanji and words.' : 'The kana starter is off: your new cards are kanji and words.'}</p>
    <div class="row"><button class="btn ${on ? '' : 'primary'}" id="kana-go">${on ? 'Stop the kana starter' : 'Start the kana starter'}</button>
      ${on ? '<a class="btn primary" href="#/">Study now</a>' : ''}</div></div>
  <div class="row"><label>Tap a character to <select id="kana-mode"><option value="hear">Hear it</option><option value="write">Practice writing</option></select></label>
  <a class="btn" href="#/draw/あ">Write hiragana</a><a class="btn" href="#/draw/ア">Write katakana</a></div>
  <p class="small">Write the basic and voiced kana in five stages. Combined sounds play as a pair.</p>
  ${SCRIPTS.map(([script, name, jp, about]) => {
    const list = KANA.filter(k => k.script === script), n = counts(list);
    return `<div class="card"><h2>${name} <span class="jp-sub" lang="ja">${jp}</span></h2><p class="small muted">${about} ${n.known} of ${list.length} known.</p>
      ${Object.keys(GROUP_NAMES).map(g => `<h3 class="small">${GROUP_NAMES[g]}</h3><div class="tiles kana-chart">${list.filter(k => k.group === g).map(k => {
        const s = S.itemStatus('kana:' + k.c);
        return `<button class="tile sm ${s === 'new' ? '' : s}" lang="ja" data-say="${esc(k.c)}" title="${esc(k.r)}${s === 'new' ? '' : ' · ' + s}"><span>${esc(k.c)}</span><small class="en">${esc(k.r)}</small></button>`;
      }).join('')}</div>`).join('')}</div>`;
  }).join('')}
  <p class="small muted">Tap a kana to hear it. Green tiles are known (an interval of 3+ weeks); pink ones are being learned.</p>`;
  app.querySelector('#kana-mode').onchange=e=>{
    for(const tile of app.querySelectorAll('.kana-chart button')){
      const ch=tile.querySelector('span').textContent;
      if(ch.length!==1)continue;
      if(e.target.value==='write'){delete tile.dataset.say;tile.onclick=()=>location.hash='#/draw/'+ch}
      else{tile.dataset.say=ch;tile.onclick=null}
    }
  };
  app.querySelector('#zprintkana').onclick=()=>{
    const sheet=document.createElement('div');sheet.id='zpaper';sheet.className='zchartprint';
    sheet.innerHTML='<h1>Zakodou · Hiragana and katakana</h1>'+KANA.map(k=>`<div class="zcell"><b lang="ja">${k.c}</b> ${k.r}</div>`).join('');
    document.body.append(sheet);try{window.print()}finally{sheet.remove()}
  };
  app.querySelector('#kana-go').onclick = () => { S.state.settings.kana = !on; S.save(); kanaPage(); };
}

/** A note on the flashcards page for someone who hasn't studied anything yet. */
export function kanaPrompt() {
  if (S.kanaOn() || Object.keys(S.state.cards).length) return '';
  return `<div class="card row" id="kana-hint"><span><b>New to Japanese?</b> <span class="muted">Start with the kana: the ${KANA.length} hiragana and katakana every reading is written in.</span></span><a class="btn primary" href="#/kana">Kana starter</a></div>`;
}

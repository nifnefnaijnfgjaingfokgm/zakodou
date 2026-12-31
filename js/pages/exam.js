import * as S from '../engine/store.js?v=20261231132801';
import { app, ctx, data, esc } from './ui.js?v=20261231132801';
import { marked, loadGrammar } from '../../course/ja/grammar.js?v=20261231132801';
import { assemble } from '../../course/ja/papers.js?v=20261231132801';
import { btn, field, bind, frame, routeLink, logbook, remember, speeds } from './studio.js?v=20261231132801';

const labels=['Vocabulary','Grammar','Reading','Listening'];
export function examPage(){
 const me=ctx.token,v=logbook();
 let lv=v.paper?.level||'N5',style='learn',timer;
 if(!S.ORDER.includes(lv))lv='N5';
 app.innerHTML=frame('Practice papers','Original mixed practice for N5 through N1. Each 62-question paper uses raw scores. These are unofficial exercises with a custom time limit, not a JLPT score prediction.',
 `<div id="zexam"></div>`);
 const root=app.querySelector('#zexam');
 function menu(){
  const pending=v.paper;
  root.innerHTML=`<div class="card"><div class="row">${field('level','Level',S.ORDER,lv)}
    ${field('style','Feedback',[['learn','Study · immediate feedback'],['timed','Timed · 60 minutes']],style)}</div>
    <p>25 vocabulary · 13 grammar · 9 reading · 15 listening</p>
    <p class="small">Listening uses your device’s Japanese voice. A transcript is available and marks the item as assisted. Some material recurs between papers. A timed session keeps running when you leave.</p>
    ${pending?`<div class="row">${btn('resume',`Resume ${esc(pending.level)} · Paper ${Number(pending.form)+1}`,true)}${btn('discard','Discard attempt')}</div>`:''}</div>
    <div class="zresources">${Array.from({length:6},(_,i)=>{
      const result=v.exams[lv+i];
      return `<section class="card"><div class="zcap">${lv}　/　0${i+1}</div><h2>Paper ${i+1}</h2>
      <p>${result?`Best ${+result.best}/62 · Last ${+result.score}/62`:'No attempts yet'}</p><div class="row">
      ${pending?'':btn('new'+i,'Begin',true)} ${result?btn('review'+i,'Review'):''}</div></section>`;
    }).join('')}</div>`;
  root.querySelector('[name=style]').onchange=e=>{style=e.target.value};
  root.querySelector('[name=level]').onchange=e=>{lv=e.target.value;menu()};
  bind(root,(a,b)=>{
   if(a==='discard'){
    if(!b.dataset.again){b.dataset.again='yes';b.textContent='Confirm discard';return}
    delete v.paper;S.save();menu();return;
   }
   const form=+a.slice(-1),review=a.startsWith('review');
   const run=a==='resume'?pending:review?v.exams[lv+form]:{level:lv,form,answers:[],help:[],at:0,timed:style==='timed'};
   open(run,review).catch(e=>{if(me===ctx.token){root.innerHTML=`<p>Could not load this paper. ${esc(e.message)}</p>${btn('menu','Return')}`;bind(root,menu)}});
  });
 }
 async function open(run,review){
  if(!S.ORDER.includes(run.level)||!Number.isInteger(run.form)||run.form<0||run.form>5||!Array.isArray(run.answers)||!Array.isArray(run.help)||!Number.isInteger(run.at)||run.at<0||run.at>=62)throw Error('Invalid saved attempt.');
  root.innerHTML='<p role="status">Preparing your paper…</p>';
  const [words,res]=await Promise.all([S.allWords(),fetch('data/texts/'+run.level+'.json'),loadGrammar()]);
  const questions=assemble(run.level,+run.form,words,await res.json());
  if(ctx.token!==me)return;
  const key=run.level+run.form;
  if(!review){run.started??=Date.now();v.paper=run;S.save()}
  const grade=i=>questions[i].answer===run.answers[i]&&!run.help[i];
  const explain=(q,i)=>`<div class="zexplain"><b>${grade(i)?'Correct':run.help[i]?'Assisted':'Review'} · ${esc(q.answer)}</b><p>${esc(q.why)}</p>
     ${q.href?routeLink(q.href,'Open lesson'):''}</div>`;
  function finish(){
   clearInterval(timer);window.speechSynthesis?.cancel();
   const missed=questions.flatMap((q,i)=>grade(i)?[]:[i]),score=questions.length-missed.length;
   if(!review){
    run.score=score;run.best=Math.max(score,v.exams[key]?.best||0);
    v.exams[key]=run;delete v.paper;S.save();review=true;
   }
   const cs=[...new Set(missed.flatMap(i=>[...(questions[i].kanji||'')].filter(c=>data.by.has(c))))];
   root.innerHTML=`<div class="card"><div class="zcap">${esc(run.level)} · Paper ${+run.form+1} · ${run.timed?'Timed':'Study'}</div><h2>${score} / 62 independently</h2>
    <p>${run.help.filter(Boolean).length} with transcript · ${questions.filter((_,i)=>!run.answers[i]).length} unanswered</p>
    ${labels.map((l,s)=>{const total=questions.filter(q=>q.section===s).length,ok=total-missed.filter(i=>questions[i].section===s).length;return `<div class="zbar">${l}<span><progress aria-label="${l} correct" value="${ok}" max="${total}"></progress> ${ok} / ${total}</span></div>`}).join('')}
    <div class="row">${btn('menu','All papers',true)}${cs.length?btn('add','Add missed kanji ('+cs.length+')'):''}${missed.length?btn('redo','Retry misses'):''}</div></div>
    <h2>Answer review</h2>${questions.map((q,i)=>`<details class="card zdetails"><summary>${i+1}. ${grade(i)?'✓':'○'} ${esc(q.word||q.prompt)}</summary>${questionText(q,true)}<p>Your answer · ${esc(run.answers[i]||'—')}</p>${explain(q,i)}</details>`).join('')}`;
   bind(root,(a,b)=>{if(a==='menu')menu();if(a==='add')b.textContent=remember(cs);if(a==='redo'){redo=missed.slice();draw()};if(a.startsWith('play'))S.speak(questions[+a.slice(4)].audio)});
   root.scrollIntoView({block:'start'});
  }
  let redo=[];
  function questionText(q,show){
   return `<p>${esc(q.prompt)}</p>
    ${q.word?`<div class="zprompt" lang="ja">${esc(q.word)}</div>`:''}
    ${q.example?`<div class="zline" lang="ja">${marked(q.example,esc)}</div>`:''}
    ${q.audio?`<div class="row">${btn('play'+questions.indexOf(q),'▶ Play')}${show?'':btn('transcript','Use transcript')}${speeds()}</div>`:''}
    ${q.passage||q.audio&&show?`<p class="zpassage" lang="ja">${esc(q.passage||q.audio)}</p>`:''}`;
  }
  function tick(){
   if(!root.isConnected||me!==ctx.token){clearInterval(timer);return}
   const sec=Math.max(0,3600-Math.floor((Date.now()-run.started)/1000));
   if(!sec)return finish();
   const clock=root.querySelector('time');if(clock)clock.textContent=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  }
  function draw(){
   const i=redo.length?redo[0]:run.at,q=questions[i],revising=!!redo.length;
   let locked=!revising&&!run.timed&&!!run.answers[i];
   root.innerHTML=`<article class="card"><div class="zbar"><b>${labels[q.section]} · ${revising?'Retry '+redo.length+' left':(i+1)+' / 62'}</b><time></time>${btn('leave',revising?'Results':'Save & exit')}</div>
    <progress aria-label="Question" value="${i+1}" max="62"></progress>${questionText(q,!revising&&(locked||run.help[i]))}
    <div class="zanswers">${q.choices.map((o,j)=>btn(j,esc(o))).join('')}</div><div class="zanswer" role="status"></div>
    <div class="row">${!revising&&run.timed&&i?btn('back','Back'):''}${btn('next',revising?'Continue':i===61?'Finish paper':'Next',true)}</div></article>`;
   const opts=[...root.querySelectorAll('.zanswers button')],next=root.querySelector('[data-do=next]'),answer=root.querySelector('.zanswer');
   function reveal(pick){
    locked=true;
    opts.forEach((b,j)=>{b.disabled=true;b.classList.toggle('zright',q.choices[j]===q.answer)});
    answer.innerHTML=revising?`<p>${pick===q.answer?'Correct':'Review'} · ${esc(q.answer)}</p><p>${esc(q.why)}</p>`:explain(q,i);
    next.disabled=false;
   }
   next.disabled=revising||(!run.timed&&!locked);
   if(locked)reveal();
   if(!revising)opts.forEach((b,j)=>b.setAttribute('aria-pressed',run.answers[i]===q.choices[j]));
   bind(root,(a,b)=>{
    if(a==='leave'){clearInterval(timer);window.speechSynthesis?.cancel();return revising?finish():menu()}
    if(a.startsWith('play'))return S.speak(q.audio);
    if(a==='transcript'){
     if(!locked&&!revising){run.help[i]=true;S.save()}
     b.closest('.row').insertAdjacentHTML('afterend',`<p class="zpassage" lang="ja">${esc(q.audio)}</p>`);b.remove();return;
    }
    if(a==='next'||a==='back'){
     window.speechSynthesis?.cancel();
     if(revising){redo.shift();if(!redo.length)return finish()}
     else if(a==='next'&&i===61){
      if(!b.dataset.confirm&&run.timed){b.dataset.confirm='1';b.textContent='Submit · '+questions.filter((_,j)=>!run.answers[j]).length+' unanswered';return}
      return finish();
     }else{run.at+=a==='next'?1:-1;S.save()}
     draw();root.scrollIntoView({block:'start'});return;
    }
    if(locked)return;
    const pick=q.choices[+a];
    if(!revising){run.answers[i]=pick;S.save()}
    if(!run.timed||revising)reveal(pick);
    opts.forEach(x=>x.setAttribute('aria-pressed',x===b));
   });
   if(run.timed&&!review)tick();
  }
  if(review)return finish();
  if(run.timed)timer=setInterval(tick,1000);
  draw();
 }
 menu();
}

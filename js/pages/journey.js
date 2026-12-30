import * as S from '../engine/store.js?v=20261230043001';
import * as F from '../engine/fish.js?v=20261230043001';
import { app, data, esc, say, tile } from './ui.js?v=20261230043001';
import { btn, routeLink, bind, logbook, popup, picture, speeds, drill, remember, frame } from './studio.js?v=20261230043001';
import { pictures } from '../../course/ja/pictures.js?v=20261230043001';
import { ports, lessons } from '../../course/ja/voyage.js?v=20261230043001';

const completed=l=>logbook().stops[l.key]?.best===3;
const nextLesson=()=>lessons.find(l=>!completed(l))||lessons[0];
export function welcome(){
 const l=nextLesson(),n=lessons.filter(completed).length;
 if(S.hasProgress()||n||S.state.settings.skipWelcome)return `<div class="zbar zcontinue"><a href="#/journey">River journey · ${n}/16</a><a href="#/pictures">Picture studio</a><a href="#/exam">Practice papers</a></div>`;
 return `<section class="zwelcome card"><div><div class="zcap">雑魚道　·　01 / 08　Mountain spring</div>
 <h1>Start with a greeting.</h1><p>Meet your host at a mountain inn. Read your first word, listen, then answer in Japanese.</p>
 <div class="row">${routeLink('journey/'+l.key,'Begin lesson →',true)}${routeLink('journey','Explore the map')}</div>
 <p class="small"><a href="#/placement">Find my level</a>　<button id="zskip">Skip to flashcards</button></p></div>
 <a href="#/journey" aria-label="Explore the river journey"><img src="art/spring.webp" width="2061" height="763" alt="A winding river from Mount Fuji to the open sea" loading="lazy" fetchpriority="low"></a></section>`;
}
export function journeyPage(arg){
 const l=lessons.find(x=>x.key===arg);
 if(l)return session(l);
 let current=ports[+arg]&&Number.isInteger(+arg)?+arg:nextLesson().port;
 const n=lessons.filter(completed).length;
 app.innerHTML=frame('River journey','From the first greeting to a debate at sea. Choose any stop. Earn a stamp by answering all three questions independently.',
 `<div class="zbar"><div class="row"><progress aria-label="Stamps earned" value="${n}" max="16"></progress><b>${n} / 16 stamps</b></div>${routeLink('journey/'+nextLesson().key,n===16?'Revisit the spring':'Continue · '+nextLesson().title,true)}</div>
 <div class="zscroll"><div class="zmap"><img src="art/river.webp" alt="River valley leading from Mount Fuji to the Pacific">
 ${ports.map(([name,level,g,x,y],i)=>`<button data-do="${i}" style="left:${x}%;top:${y}%" title="${level} · ${name}"><b>${lessons.slice(2*i,2*i+2).every(completed)?'✓':i+1}</b><span>${level}</span><small class="sr"> · ${name}</small></button>`).join('')}
 <div id="zfish">${F.fishSVG(F.levelInfo().rank)}</div></div></div>
 <div id="zport" class="card"></div>
 <nav class="zbar">${routeLink('browse','Kanji atlas')}${routeLink('pictures','Picture studio')}${routeLink('exam','Practice papers')}${routeLink('resources','Videos & books')}</nav>`);
 const root=app.querySelector('.zroom'),panel=root.querySelector('#zport');
 function paint(){
  const [name,level,g,x,y,path,read,ks]=ports[current];
  const scroll=root.querySelector('.zscroll'),fish=root.querySelector('#zfish');
  fish.style.left=Math.min(x,93)+'%';fish.style.top=Math.min(90,y+20)+'%';
  scroll.scrollLeft=scroll.scrollWidth*x/100-scroll.clientWidth/2;
  root.querySelectorAll('.zmap button').forEach((b,i)=>b.setAttribute('aria-pressed',i===current));
  panel.innerHTML=`<div class="zbar"><div><div class="zcap">Stop 0${current+1}　/　${level}</div><h2>${name}</h2></div>
  <div class="row">${btn('prev','← Earlier')}${btn('next','Further →')}</div></div>
  <div class="zlessons">${lessons.filter(l=>l.port===current).map(l=>`<a href="#/journey/${l.key}">${picture(pictures[l.pic])}<div><small>${completed(l)?'✓ Stamped':logbook().stops[l.key]?'Retry · best '+logbook().stops[l.key].best+'/3':'3 questions'}</small><b>${l.title} →</b><span lang="ja">${l.sign}</span></div></a>`).join('')}</div>
  <div class="zbar"><div class="row">${current<2?[...ks].map(c=>`<button class="btn" lang="ja" data-say="${c}">${c}</button>`).join(''):[...ks].map(c=>tile(c,'sm')).join('')}</div>
  <div class="row">${current>=2?btn('drill','Drill this set'):routeLink('draw/'+ks[0],'Write '+level)}${routeLink(path,read)}</div></div>`;
  panel.querySelector('[data-do=prev]').disabled=!current;
  panel.querySelector('[data-do=next]').disabled=current===7;
 }
 bind(root,a=>{
  if(a==='drill')return drill([...ports[current][7]],'cards');
  current=a==='prev'?current-1:a==='next'?current+1:+a;paint();
 });
 paint();
}
function session(l){
 const v=logbook(),i=lessons.indexOf(l),next=lessons[i+1],ks=[...new Set([...l.sign].filter(c=>data.by.has(c)))];
 let step=-1,score=0,listen=false;
 app.innerHTML=`<section class="zscene"><div class="zbar"><a href="#/journey/${l.port}">← ${ports[l.port][0]}</a>${speeds()}</div><div class="card" id="zscene"></div></section>`;
 const root=app.querySelector('#zscene');
 function render(){
  const go=fn=>{root.onclick=null;bind(root,fn);root.querySelector('[data-do]')?.focus({preventScroll:true})};
  if(step<0){
   root.innerHTML=`<div class="zcap">${ports[l.port][1]}　/　Field lesson ${i+1}</div><h1>${l.title}</h1>
   <div class="zpair">${picture(pictures[l.pic])}<div><b class="zprompt" lang="ja">${l.sign}</b> ${say(l.sign)}<p>${l.meaning}</p></div></div>
   <p>${l.why}</p>
   ${l.port<2?`<div class="row">${[...l.sign].map(c=>`<button class="btn" data-say="${c}"><span lang="ja">${c}</span> <small>${wanakana.toRomaji(c)}</small></button>`).join('')}</div>
    <p class="small">Hear each sound, then try the whole word.</p>`:''}
   <div class="row">${btn('read','Read & listen',true)} ${btn('listen','Listen first')}</div>
   <p class="small">Listen first hides the spoken line. Use a transcript if Japanese speech is unavailable.</p>`;
   go(a=>{listen=a==='listen';step++;render()});return;
  }
  if(step===3){
   const old=v.stops[l.key];
   v.stops[l.key]={best:Math.max(score,old?.best||0),tries:(old?.tries||0)+1,last:score};
   for(const c of ks)S.record(c,'voyage',score===3);
   S.save();
   root.innerHTML=`<div class="zcap">${score===3?'✓ Stamp earned':'Lesson review'}</div><h1>${score} / 3 independently</h1>
   <p>${l.why}</p><p lang="ja" class="zline">${l.audio} ${say(l.audio)}</p>
   <p>${l.steps[2][0]}</p><p lang="ja" class="zline">${l.steps[2][1]} ${say(l.steps[2][1])}</p>
   <div class="row">${ks.map(c=>tile(c,'sm')).join('')}${ks.length?btn('add','Add kanji to study list'):routeLink('kana','Practice kana')}</div>
   <hr><div class="row">${btn('retry','Try again',score<3)}${routeLink('journey'+(next?'/'+next.key:''),next?'Next · '+next.title:'View map',score===3)}${routeLink('shadow','Practice pronunciation')}</div>`;
   go((a,b)=>{if(a==='retry'){score=0;step=-1;render()}else b.textContent=remember(ks)});return;
  }
  let assisted=false,done=false;
  const [prompt,correct,...wrong]=l.steps[step],options=S.shuffle([correct,...wrong]);
  root.innerHTML=`<div class="zcap">${['Read','Listen','Reply'][step]}　/　${step+1} of 3</div><h1>${prompt}</h1>
    ${step===1?`<div class="row">${btn('audio','▶ Play line')}${listen?btn('reveal','Transcript'):''}<span lang="ja" class="zline" ${listen?'hidden':''}>${l.audio}</span></div>`:''}
    <div class="zanswers">${options.map((o,j)=>btn(j,`<span lang="${step===1?'en':'ja'}">${o}${l.port<2&&step===2&&!listen?`<small class="zroman">${wanakana.toRomaji(o).replace(/ha。$/,'wa。')}</small>`:''}</span>`)).join('')}</div>
    <div class="zanswer" role="status"></div>`;
  go((a,b)=>{
   if(a==='audio')return S.speak(l.audio);
   if(a==='reveal'){root.querySelector('.zline').hidden=false;b.remove();assisted=true;return}
   if(a==='next'){step++;render();return}
   if(done)return;done=true;
   const hit=options[a]===correct;
   if(hit&&!assisted)score++;
   root.querySelectorAll('.zanswers button').forEach((x,j)=>{x.disabled=true;if(options[j]===correct)x.classList.add('zright')});
   root.querySelector('.zanswer').innerHTML=`<p><b>${hit?assisted?'With help':'Correct':'Compare your choice'} · ${correct}</b> ${say(step===1?l.audio:correct)}</p>
   <p>${step===0?l.meaning:step===1?l.audio:l.why}</p>${btn('next',step===2?'See results':'Continue',true)}`;
   root.querySelector('[data-do=next]').focus();
  });
 }
 render();
}

export function resources(){
 const items=[
 ['Watch','First meetings','Classroom introductions with Erin’s Challenge. Listen once without subtitles, then shadow the greeting.','https://www.erin.jpf.go.jp/en/lesson/01/','journey/hello','Practice greetings'],
 ['Watch','Everyday skits','Choose a scene in the Japan Foundation video library. Pause before a reply and say your own answer.','https://www.erin.jpf.go.jp/en/section/basic/','shadow','Record a reply'],
 ['Read & listen','Irodori · Starter','Download a lesson and its audio. Pick out three words you hear twice.','https://www.irodori.jpf.go.jp/en/starter/pdf.html','pictures','Find familiar words'],
 ['हिन्दी','Irodori · Hindi','हिंदी में पाठ पढ़ें और जापानी ऑडियो सुनें। फिर अभिवादन का अभ्यास करें।','https://nd.jpf.go.jp/three-fields/japanese-language/irodori-japanese-for-life-in-japan-in-hindi/starter-hindi/','journey/hello','अभ्यास करें'],
 ['Read & listen','Irodori · Elementary 1','Choose a daily task, listen twice and write down the key request.','https://www.irodori.jpf.go.jp/en/elementary01/pdf.html','journey/shop','Go shopping'],
 ['Download','Marugoto · Study materials','Choose a level and a word list. Look up unfamiliar words and try writing them.','https://marugoto.jpf.go.jp/en/download/','browse','Make a worksheet'],
 ['Exam','JLPT · Official N5 sample','Inspect the official question format. Compare it with the original practice sets here.','https://www.jlpt.jp/e/samples/pdf/N5-mondai.pdf','exam','Start practice']
 ];
 app.innerHTML=frame('Videos & books','Open the publisher’s material in a new tab, then practice here. External materials require internet access.',
 `<div class="zresources">${items.map(([type,title,task,url,path,action])=>`<article class="card"><div class="zcap">${type}</div><h2><a href="${url}" target="_blank" rel="noopener noreferrer">${title} ↗</a></h2><p>${task}</p>${routeLink(path,action)}</article>`).join('')}</div>`);
}

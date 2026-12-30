import * as S from '../engine/store.js?v=20261230043001';
import * as Pf from '../engine/prefs.js?v=20261230043001';
import { ctx } from './ui.js?v=20261230043001';
import { app, data, esc, link, say, readings } from './ui.js?v=20261230043001';
import { pictures, illustrated, topics, cues, builds } from '../../course/ja/pictures.js?v=20261230043001';

export const logbook = () => S.state.voyage ??= { pictures:{}, stops:{}, exams:{} };
export const btn = (act,label,main=false)=>`<button type="button" class="btn ${main?'main':''}" data-do="${esc(act)}">${label}</button>`;
export const routeLink = (path,text,main=false)=>`<a class="btn ${main?'main':''}" href="#/${esc(path)}">${text}</a>`;
export const field = (name,label,list,value='')=>`<label class="zfield">${label}<select name="${name}">${list.map(entry=>{
 const [key,title]=Array.isArray(entry)?entry:[entry,entry];
 return `<option value="${esc(String(key))}" ${String(key)===String(value)?'selected':''}>${esc(String(title))}</option>`;
}).join('')}</select></label>`;
export const bind = (root,fn)=>root.onclick=e=>{
 const b=e.target.closest('[data-do]');
 if(b && root.contains(b))fn(b.dataset.do,b,e);
};
export const frame = (title,intro,body)=>`<section class="zroom"><h1>${title}</h1><p class="zintro">${intro}</p>${body}</section>`;
export function popup(label){
 const box=document.createElement('dialog');
 box.className='zpop';box.setAttribute('aria-label',label);
 box.innerHTML=`<div class="zbar"><strong>${esc(label)}</strong>${btn('close','Close ×')}</div><div class="zinner"></div>`;
 app.append(box);box.querySelector('button').onclick=()=>box.close();
 box.onclose=()=>{window.speechSynthesis?.cancel();box.remove()};
 box.showModal();
 return box.querySelector('.zinner');
}
export function picture(p,alt=p.en){
 const x=p.id%6,y=Math.floor(p.id/6)%6;
 return `<span class="zpic" role="img" aria-label="${esc(alt)}" style="background-image:url('art/${Math.floor(p.id/36)}.webp');background-position:${x*20}% ${y*20}%"></span>`;
}
export function speeds(draw=false){
 const options=[.5,.6,.7,.8,.9,1,1.1,1.2,1.3,1.4,1.5].map(x=>[x,x+'×']);
 const g=Pf.general();
 return `<div class="row zspeeds">${field('voiceSpeed','Voice',options,g.rate)}${draw?field('drawSpeed','Strokes',options,g.drawRate||1):''}${g.speech==='off'?'<a href="#/settings?s=speech">Enable voice in settings</a>':''}</div>`;
}
export const drawRate=()=>Math.min(1.5,Math.max(.5,+Pf.general().drawRate||1));
document.addEventListener('change',e=>{
 const n=e.target.name;
 if((n==='voiceSpeed'||n==='drawSpeed') && e.target.closest('.zspeeds')){
  Pf.setGeneral(n==='voiceSpeed'?'rate':'drawRate',+e.target.value);
  document.querySelectorAll(`.zspeeds [name="${n}"]`).forEach(s=>s.value=e.target.value);
 }
});
export function remember(cs){
 const fresh=[...new Set(cs)].filter(c=>data.by.has(c)&&!S.isLearned(c)&&!S.inStudy(c));
 S.addMany(fresh);
 return fresh.length?`Added ${fresh.length} to your study list.`:'Already listed or marked learned.';
}
export function paper(cs,chart=false){
 const sheet=document.createElement('div');sheet.id='zpaper';
 sheet.innerHTML=`<h1>Zakodou · ${chart?'Kanji chart':'Writing practice'}</h1><p>Name ______________________　 Date __________</p>`;
 for(const c of cs){
  const k=data.by.get(c);
  const el=document.createElement('div');el.className=chart?'zcell':'zsheet';
  el.innerHTML=`<div><strong lang="ja">${c}</strong>${esc(k.m[0])}<small lang="ja">${esc([...k.kun,...k.on].slice(0,2).join('・'))}</small></div>${chart?'':Array.from({length:8},(_,i)=>`<i lang="ja">${i<2?c:''}</i>`).join('')}`;
  sheet.append(el);
 }
 sheet.className=chart?'zchartprint':'';
 document.body.append(sheet);
 try{window.print()}finally{sheet.remove()}
}
export const readOf=k=>(k.kun[0]||k.on[0]||'').replace(/[.-]/g,'');
export const artWord=p=>`<span lang="ja" class="zword">${p.w} <small>${p.r}</small></span> ${say(p.r)} <span>${esc(p.en)}</span>`;
export function hintOf(k){
 if(cues[k.c])return cues[k.c];
 const parts=builds[k.c]?.[0]||k.k.join('');
 if(parts)return `Find ${[...parts].slice(0,4).join(' · ')} in ${k.c}. Picture those shapes together as “${k.m[0]}”.`;
 return `Follow the first stroke, then try writing all ${k.s} from memory. Say “${k.m[0]}” as you finish.`;
}

export function preview(list,start=0){
 const root=popup('Quick look');
 root.closest('dialog').onkeydown=e=>{
  if(e.target.closest('select,input'))return;
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();root.querySelector(e.key==='ArrowRight'?'[data-do=next]':'[data-do=prev]').click()}
 };
 function show(i){
  const k=list[i],c=k.c,p=illustrated.get(c);
  root.innerHTML=`<div class="zbar">${btn('prev','← Previous')}<span>${i+1} / ${list.length}</span>${btn('next','Next →')}</div>
    <div class="zpair"><b class="zbig" lang="ja">${c}</b>${p?picture(p):''}</div>
    <h2>${esc(k.m.slice(0,3).join(', '))} ${say(p?.r||readOf(k))}</h2>
    ${p?artWord(p):''}${readings(k)}<p>${esc(hintOf(k))}</p>
    <div class="row">${routeLink('k/'+c,'Full lesson',true)}${routeLink('draw/'+c,'Write')}${p?routeLink('pictures/'+p.id,'Picture recall'):''}${btn('list','Add to study list')}</div>${speeds()}`;
  bind(root,(a,b)=>{if(a==='list') b.textContent=remember([c]);else show((i+(a==='next'?1:-1)+list.length)%list.length)});
 }
 show(start);
}
export function compare(cs){
 const root=popup('Compare kanji');
 const common=data.by.get(cs[0]).k.filter(part=>cs.every(c=>data.by.get(c).k.includes(part)||c===part));
 root.innerHTML=`<p>${common.length?'Shared parts · '+esc(common.join(' ')):'Compare each shape, meaning and reading.'}</p><div class="zcompare">${cs.map(c=>{
 const k=data.by.get(c),p=illustrated.get(c);
 return `<section><a href="${link(c)}" lang="ja">${c}</a>${p?picture(p):''}<b>${esc(k.m.slice(0,2).join(', '))}</b>${say(p?.r||readOf(k))}<div>${k.lv} · ${k.s} strokes</div>${readings(k)}<p class="small">${esc(hintOf(k))}</p></section>`;
 }).join('')}</div>${btn('drill','Practice these',true)}`;
 bind(root,()=>{root.closest('dialog').close();drill(cs,'quiz')});
}
export function construct(c){
 const [parts,order]=builds[c],root=popup('Build a kanji'),k=data.by.get(c);
 const choices=S.shuffle([...parts,...S.shuffle([...'木日月氵田口心糸'].filter(p=>!parts.includes(p))).slice(0,3)]);
 const used=[];let mistakes=0;
 function show(){
  const done=used.length===parts.length;
  root.innerHTML=`<h2>${esc(k.m.slice(0,2).join(', '))}</h2><p>Choose the parts in order, ${order}.</p>
   <div class="zpair">${done?`<b lang="ja" class="zbig">${c}</b>`:[...parts].map((p,i)=>`<b class="zslot" lang="ja">${i<used.length?p:'·'}</b>`).join('')}</div>
   ${done?`<p>${esc(hintOf(k))}</p>${routeLink('draw/'+c,'Write it',true)}`:`<div class="row">${choices.map((p,i)=>used.includes(i)?'':btn(i,`<span lang="ja">${p}</span>`)).join('')}</div>`}
   <p role="status">${done?`Built in ${used.length+mistakes} tries.`:''}</p>`;
  bind(root,(a,b)=>{
    if(choices[a]!==parts[used.length]){mistakes++;b.disabled=true;root.querySelector('[role=status]').textContent='Try a different part. Look for '+parts[used.length]+' here.';return}
    used.push(+a);if(used.length===parts.length) S.record(c,'build',mistakes===0);
    show();
  });
 }
 show();
}
export function drill(cs,mode){
 const root=popup(mode==='match'?'Match the pairs':mode==='quiz'?'Meaning quiz':'Flashcards');
 const cards=S.shuffle(cs.map(c=>data.by.get(c)));
 let at=0,errors=new Set(),ok=0;
 function finish(){
  root.innerHTML=`<h2>${ok} / ${cards.length} on the first try</h2><p>${errors.size?'Review · '+[...errors].join(' '):'Every item recalled.'}</p><div class="row">${errors.size?btn('retry','Retry misses',true)+btn('add','Add misses to study list'):''}${btn('again','Shuffle again')}</div>`;
  bind(root,(a,b)=>{if(a==='add')b.textContent=remember([...errors]);else{root.closest('dialog').close();drill(a==='retry'?[...errors]:cs,mode)}});
 }
 function record(k,pass){if(pass)ok++;else errors.add(k.c);S.record(k.c,'atlas',pass)}
 function show(){
  if(at>=cards.length)return finish();
  const k=cards[at],p=illustrated.get(k.c),test=mode==='quiz';
  const alternatives=S.shuffle([...cards.filter(o=>o.c!==k.c)]);
  const options=[k];
  for(const o of [...alternatives,...S.shuffle(data.kanji)]){
   if(!options.some(x=>x.m.some(m=>o.m.includes(m))))options.push(o);
   if(options.length===4)break;
  }
  root.innerHTML=`<p>${at+1} / ${cards.length}</p><div class="zpair"><strong class="zbig" lang="ja">${k.c}</strong></div>
   ${test?`<div class="choices">${S.shuffle(options).map(o=>btn(o.c,esc(o.m[0]))).join('')}</div>`:btn('show','Reveal answer',true)}<div class="zanswer" aria-live="polite"></div>`;
  bind(root,(a,b)=>{
    if(['next','good','again'].includes(a)){if(a!=='next')record(k,a==='good');at++;show();return}
    if(test)record(k,a===k.c);
    root.querySelectorAll('[data-do]').forEach(x=>{x.disabled=true;if(x.dataset.do===k.c)x.classList.add('zright')});
    root.querySelector('.zanswer').innerHTML=`<h2>${test?(a===k.c?'Correct · ':'Review · '):''}${esc(k.m.slice(0,3).join(', '))}</h2>
     ${p?`<div class="zpair">${picture(p)} ${artWord(p)}</div>`:''}${readings(k)}<p>${esc(hintOf(k))}</p>
     <div class="row">${test?btn('next','Continue',true):btn('again','Missed it')+btn('good','Got it',true)}</div>`;
    root.querySelector('.zanswer [data-do]').focus();
  });
 }
 function pairs(){
  if(at>=cards.length)return finish();
  const group=cards.slice(at,at+6);let top=null,matched=0;
  root.innerHTML=`<p>Match a character to its meaning. ${at} / ${cards.length}</p><div class="zmatch">${[group,S.shuffle(group)].map((col,i)=>`<div>${col.map(k=>btn(i+k.c,i?esc(k.m.slice(0,2).join(', ')):`<span lang="ja">${k.c}</span>`)).join('')}</div>`).join('')}</div><p role="status"></p>`;
  bind(root,(a,b)=>{
    const msg=root.querySelector('[role=status]');
    if(!top||top.dataset.do[0]===a[0]){top?.setAttribute('aria-pressed',false);top=b;b.setAttribute('aria-pressed',true);return}
    const left=a[0]==='0'?a[1]:top.dataset.do[1],right=a[0]==='1'?a[1]:top.dataset.do[1];
    if(left===right||data.by.get(left).m.slice(0,2).join()===data.by.get(right).m.slice(0,2).join()){
      b.disabled=top.disabled=true;record(data.by.get(left),!errors.has(left));matched++;msg.textContent='Correct · '+left;
    }else{msg.textContent='Look again. '+left+' means '+data.by.get(left).m[0]+'.';errors.add(left)}
    top.setAttribute('aria-pressed',false);top=null;
    if(matched===group.length){at+=matched;pairs()}
  });
 }
 mode==='match'?pairs():show();
}


export async function picturePage(arg){
 const token=ctx.token;
 const {scenes,ids}=await import('../../course/ja/scenes.js?v=20261230043001');
 if(ctx.token!==token)return;
 function savePicture(p,b){
   const id=ids[p.id],key='word:'+id,entry=S.state.saved[key];
   if(S.isLearned(key)){b.textContent='Already marked learned';return}
   if(!entry)S.saveWord({i:id,w:p.w,r:p.r,g:p.en,p:''},scenes[Math.floor(p.id/6)][0]);
   b.textContent=entry?'Already saved':'Saved for review';b.disabled=true;
 }

 const v=logbook(),first=pictures.find(p=>String(p.id)===arg);
 const state=p=>v.pictures[p.id]||{hits:0,tries:0,streak:0};
 let lang=['en','tr','hi'].includes(v.lang)?v.lang:'en',topic=first?.topic||'',mode='mix',filter='';
 app.innerHTML=frame('Picture studio','Learn Japanese through 36 illustrated collections. Choose a topic or practice the pictures you missed.',
 `<div class="card"><div class="row">${field('topic','Collection',[['','All 216'],...topics],topic)}
 ${field('type','Deck',[['','All words'],['kanji','Kanji links'],['miss','Needs work'],['new','Unseen']])}
 ${field('language','Meanings',[['en','English'],['tr','Türkçe'],['hi','हिन्दी']],lang)}
 ${field('mode','Practice',[['mix','Adaptive'],['picture','Picture → Japanese'],['reverse','Japanese → picture'],['listen','Listen → picture'],['type','Type the reading']])}
 ${btn('go','Start',true)} ${btn('print','Print cards')}</div><div class="zstats"></div></div><div id="zdeck"></div>`);
 const root=app.querySelector('.zroom'),deck=root.querySelector('#zdeck');
 let list;
 function render(){
  list=pictures.filter(p=>(!topic||p.topic===topic)&&(!filter||(filter==='kanji'?p.c:filter==='new'?!state(p).tries:state(p).tries&&!state(p).streak)));
  const hits=pictures.filter(p=>state(p).streak>=2).length;
  root.querySelector('.zstats').textContent=`${list.length} cards · ${hits} of 216 recalled twice in a row`;
  root.querySelectorAll('[data-do="go"],[data-do="print"]').forEach(b=>b.disabled=!list.length);
  deck.innerHTML=list.length?topics.map(t=>{
   const items=list.filter(p=>p.topic===t);
   return !items.length?'':`<div class="card zcollection"><div class="zbar"><h2>${t}</h2>${btn('topic'+topics.indexOf(t),'Practice '+items.length)}</div><div class="zgallery">${items.map(p=>`<button data-do="${p.id}">${picture(p)}<b lang="ja">${p.w}</b><small>${p[lang]} ${state(p).streak>=2?'✓':''}</small></button>`).join('')}</div></div>`;
  }).join(''):'<p>No cards in this group. Try All words.</p>';
 }
 root.onchange=e=>{
  const n=e.target.name,val=e.target.value;
  if(n==='language'){v.lang=lang=val;S.save()}
  if(n==='topic')topic=val;
  if(n==='mode')mode=val;
  if(n==='type')filter=val;
  render();
 };
 bind(root,a=>{
  if(a==='print'){
   const sheet=document.createElement('div');sheet.id='zpaper';sheet.className='zpicprint';
   sheet.innerHTML=list.map(p=>`<div>${picture(p)}<b lang="ja">${p.w}</b><small>${p.r} · ${p[lang]}</small></div>`).join('');
   document.body.append(sheet);try{window.print()}finally{sheet.remove()}return;
  }
  if(a==='go'){
   const pool=S.shuffle(list);
   if(mode==='mix')pool.sort((a,b)=>state(a).streak-state(b).streak||(state(b).tries>0)-(state(a).tries>0));
   return play(pool.slice(0,12));
  }
  if(a.startsWith('topic'))return play(list.filter(p=>p.topic===topics[+a.slice(5)]));
  play([pictures[+a]],true);
 });
 function play(queue,inspect=false){
  const area=popup(inspect?'Word card':'Picture recall'),miss=[];
  area.closest('dialog').addEventListener('close',render);
  let i=0;
  function show(){
   if(i>=queue.length){
    area.innerHTML=`<h2>${queue.length-miss.length} of ${queue.length} unassisted</h2>
      <p>${miss.map(p=>p.w).join(' · ')||'You recalled the whole set.'}</p>
      ${miss.length?btn('retry','Retry misses',true):btn('fresh','Another round',true)}`;
    bind(area,()=>{area.closest('dialog').close();play(miss.length?miss:S.shuffle(list.length?list:queue).slice(0,12))});return;
   }
   const p=queue[i],stat=state(p),m=mode==='mix'?['picture','reverse','type'][Math.min(2,stat.streak)]:mode;
   const opts=S.shuffle([p,...S.shuffle(pictures.filter(o=>o.topic===p.topic&&o!==p)).slice(0,3)]);
   let used=false,answered=false;
   const [jp,en]=scenes[Math.floor(p.id/6)];
   const answer=()=>`<div class="zpair">${picture(p)}<div>${artWord(p)}<div lang="${lang}">${lang==='en'?'':p[lang]}</div></div></div>
    ${p.c?`<p>${p.c} · ${esc(data.by.get(p.c).m.slice(0,3).join(', '))}</p><p>${esc(hintOf(data.by.get(p.c)))}</p>`:''}
    <details class="zdetails"><summary>Read in context</summary><p lang="ja">${esc(jp).replace(esc(p.w),'<mark>'+esc(p.w)+'</mark>')} ${say(jp)}</p><p>${esc(en)}</p></details>
    <div class="row">${btn('save','Save word')}${[...p.w].filter(c=>data.by.has(c)).map(c=>routeLink('k/'+c,'Learn '+c)).join('')}${p.c?routeLink('draw/'+p.c,'Write '+p.c):''}<a target="_blank" rel="noopener" href="https://jisho.org/search/${encodeURIComponent(p.w)}">Dictionary ↗</a></div>`;
   if(inspect){
    area.innerHTML=answer()+speeds()+btn('practice','Practice this word',true);
    bind(area,(a,b)=>{if(a==='save')return savePicture(p,b);inspect=false;show()});return;
   }
   area.innerHTML=`<div class="zbar">${p.topic} · ${i+1} / ${queue.length} ${speeds()}</div>
    <div class="zpair">${m==='picture'?picture(p):m==='listen'?btn('play','▶ Play Japanese',true)+btn('transcript','Show Japanese'):`<b lang="ja" class="zprompt">${p.w}</b>`}</div>
    ${m==='type'?`<form class="row"><input aria-label="Reading" autocomplete="off" placeholder="Hiragana or romaji" required><button class="btn main">Check</button></form>`:
    `<div class="choices">${opts.map(o=>btn(o.id,m==='picture'?`<span lang="ja">${o.w}</span>`:picture(o))).join('')}</div>`}
    <p>${btn('hint','Meaning hint')} ${btn('skip','Reveal')}</p><div class="zanswer" aria-live="polite"></div>`;
   const submit=right=>{
    if(answered)return;answered=true;
    const pass=right&&!used;
    v.pictures[p.id]={tries:stat.tries+1,hits:stat.hits+Number(pass),streak:pass?stat.streak+1:0};
    if(!pass)miss.push(p);
    if(p.c)S.record(p.c,'picture',pass);
    S.save();
    area.innerHTML=`<h2>${pass?'Correct':right?'With a hint':'Review this word'}</h2>${answer()}<p>${btn('next',i+1===queue.length?'Results':'Next',true)}</p>`;
    area.querySelector('[data-do=next]').focus();
   };
   const form=area.querySelector('form');
   if(form){form.onsubmit=e=>{e.preventDefault();submit([p.r,wanakana.toHiragana(p.r)].includes(wanakana.toHiragana(form.querySelector('input').value.trim().toLowerCase(),{convertLongVowelMark:false})))};form.querySelector('input').focus()}
   bind(area,(a,b)=>{
    if(a==='save')return savePicture(p,b);
    if(a==='next'){i++;show()}
    else if(a==='play')S.speak(p.r);
    else if(a==='transcript'){used=true;b.textContent=p.w}
    else if(a==='hint'){used=true;b.textContent=p[lang]}
    else submit(a===String(p.id));
   });
  }
  show();
 }
 render();if(first)play([first]);
}

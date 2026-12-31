// A focused lesson on a personal selection. Draw only the selected grades' files.
import * as S from '../engine/store.js?v=20261231132801';
import * as D from '../engine/draw.js?v=20261231132801';
import { illustrated } from '../../course/ja/pictures.js?v=20261231132801';
import { esc, data, say, readings } from './ui.js?v=20261231132801';
import { picture, hintOf, btn, bind, drawRate, remember, speeds, routeLink } from './studio.js?v=20261231132801';

const reading=s=>wanakana.toHiragana(s.toLowerCase().trim().replace(/[.\-]/g,''),{convertLongVowelMark:false});
export async function selectionLesson(cs,root){
 const batch=cs.map(c=>data.by.get(c)).filter(Boolean);
 const levels=[...new Set(batch.map(k=>k.lv))];
 root.textContent='Getting examples and stroke diagrams…';
 const [details,strokes]=await Promise.all(['details','strokes'].map(async name=>
   Object.assign({},...await Promise.all(levels.map(level=>S.ready[name]||S.getLevel(level,name))))));
 if(!root.isConnected)return;
 const mistakes=new Set();
 // Look-alikes from the selected deck come first. Use a related character from the course for a single item.
 function neighbors(k){
   const related=c=>(k.v||[]).includes(c)||data.by.get(c).k.some(p=>k.k.includes(p)||p===k.c);
   const others=batch.filter(x=>x!==k).sort((a,b)=>Number(related(b.c))-Number(related(a.c)));
   const seen=new Set([k.c]),choices=[k];
   for(const o of [...others,...(k.v||[]).map(c=>data.by.get(c)),...data.kanji]){
     if(!o||seen.has(o.c)||o.m.some(m=>k.m.includes(m)))continue;
     choices.push(o);seen.add(o.c);if(choices.length===4)break;
   }
   return S.shuffle(choices);
 }
 let at=0,phase=0,assisted=false;
 function paint(){
   if(at===batch.length){
    const redo=[...mistakes];
    root.innerHTML=`<h2>${batch.length-redo.length} / ${batch.length} without help</h2>
      <p>${redo.length?'Practice again · '+redo.join(' '):'You recognized every character and recalled its reading.'}</p>
      <div class="row">${redo.length?btn('retry','Review mistakes',true)+btn('save','Add misses to study list'):''}
      ${routeLink('draw/'+cs[0]+'?deck='+encodeURIComponent(cs.join(''))+'&step=3','Write from memory',!redo.length)}</div>`;
    bind(root,(a,b)=>{if(a==='retry')selectionLesson(redo,root);else b.textContent=remember(redo)});
    return;
   }
   const k=batch[at],p=illustrated.get(k.c),example=p||details[k.c]?.w[0],meaning=k.m[0];
   const bar=`<div class="zbar">${['Discover','Recognize','Recall'][phase]} · ${at+1} / ${batch.length} ${speeds(true)}</div>`;
   if(!phase){
    root.innerHTML=bar+`<div class="zpair"><div class="zmodel"></div>${p?picture(p):''}</div>
      <h2>${esc(k.m.slice(0,3).join(', '))}</h2><p>${esc(hintOf(k))}</p>
      ${example?`<p class="zline" lang="ja">${esc(example.w)}　${esc(example.r)} ${say(example.r)}</p><p>${esc(p?.en||example.g[0])}</p>`:readings(k)}
      <div class="row">${btn('watch','Play strokes')}${btn('next','Test me',true)}</div>`;
    const svg=D.makeBox('Stroke model for '+k.c);root.querySelector('.zmodel').append(svg);
    D.drawStatic(svg,strokes[k.c],true);
    bind(root,(a,b)=>{
     if(a==='watch'){b.disabled=true;D.animate(svg,strokes[k.c],drawRate()).then(()=>b.disabled=false);return}
     phase++;paint();
    });
   }else if(phase===1){
    const options=neighbors(k);
    root.innerHTML=bar+`<p>Which kanji means <b>${esc(meaning)}</b>?</p>
      <div class="choices">${options.map(o=>btn(o.c,`<span lang="ja">${o.c}</span>`)).join('')}</div>
      <div class="zanswer" role="status"></div>`;
    bind(root,(a,b)=>{
     if(a==='next'){phase++;paint();return}
     const other=data.by.get(a);
     if(a!==k.c)assisted=true;
     root.querySelectorAll('.choices button').forEach(x=>{x.disabled=true;if(x.dataset.do===k.c)x.classList.add('zright')});
     root.querySelector('.zanswer').innerHTML=`<p>${a===k.c?'Correct.':a+' means '+esc(other.m[0])+'.'} ${k.c} · ${esc(meaning)}</p>${btn('next','Recall reading',true)}`;
    });
   }else{
    const targets=example?[example.r]:[...k.kun,...k.on];
    root.innerHTML=bar+`<p>Type ${example?'the word’s':'one'} reading in kana or romaji.</p>
     <b class="zprompt" lang="ja">${esc(example?.w||k.c)}</b>
     <form class="row"><input aria-label="Type the reading" autocomplete="off" required><button class="btn main">Check</button></form>
     <p>${btn('hear','Hear it')} ${btn('skip','Reveal reading')}</p><div class="zanswer" role="status"></div>`;
    const form=root.querySelector('form'),input=form.querySelector('input');input.focus();
    let done=false;
    const grade=match=>{
      if(done)return;done=true;
      const ok=match&&!assisted;
      S.record(k.c,'atlas',ok);if(!ok)mistakes.add(k.c);
      form.remove();root.querySelector('[data-do=skip]').remove();
      root.querySelector('.zanswer').innerHTML=`<p>${ok?'Correct':match?'With help':'Target reading'} · ${esc(targets.join(' / '))} ${say(targets[0])}</p>
        ${btn('next',at+1===batch.length?'Results':'Next character',true)}`;
      root.querySelector('[data-do=next]').focus();
    };
    form.onsubmit=e=>{e.preventDefault();grade(targets.some(t=>reading(t)===reading(input.value)))};
    bind(root,a=>{
      if(a==='hear'){assisted=true;S.speak(targets[0]);return}
      if(a==='skip'){grade(false);return}
      at++;phase=0;assisted=false;paint();
    });
   }
   root.closest('dialog').scrollTop=0;
 }
 paint();
}

import * as S from '../engine/store.js?v=20261230043001';
import { app, data, esc, tile } from './ui.js?v=20261230043001';
import { btn, popup, field, bind, paper, preview, compare, drill, remember, routeLink } from './studio.js?v=20261230043001';
import { illustrated, topics } from '../../course/ja/pictures.js?v=20261230043001';

const picks=new Set(),parts=new Set();
let page=0,mode='peek',size='100',density='Normal';
const search={q:'',level:'',grade:'',status:'',theme:'',sort:'Frequency'};
export function browse(){
 const freq=new Map();
 for(const k of data.kanji)for(const p of k.k)freq.set(p,(freq.get(p)||0)+1);
 const keys=[...freq.keys()].sort((a,b)=>freq.get(b)-freq.get(a));
 const sets=[['level','JLPT',[['','All levels'],...S.ORDER]],['grade','Grade',[['','All grades'],1,2,3,4,5,6,[8,'Secondary']]],['status','Mastery',[['','All'],['new','New'],['learning','Learning'],['known','Known'],['missed','Recent misses'],['list','Study list']]],
 ['theme','Theme',[['','Any theme'],['art','Illustrated'],...topics.filter(t=>[...illustrated.values()].some(p=>p.topic===t))]],['sort','Sort',['Frequency','Strokes','Least accurate','Grade']]];
 app.innerHTML=`<div id="zchart"><div class="zbar"><h1>Kanji atlas <small lang="ja">漢字一覧</small></h1><div class="row">${routeLink('kana','Kana charts')}${btn('full','Focus view')}${btn('print','Print chart')}</div></div>
  <div class="card ztools"><div class="row"><label class="zfield">Search<input name="q" type="search" value="${esc(search.q)}" placeholder="木林森, tree, き, ki"></label><button class="btn ztoggle" aria-expanded="false" data-do="filters">Filters</button>
  ${sets.map(([id,n,ops])=>field(id,n,ops,search[id])).join('')}${btn('reset','Reset')}</div>
  <details ${parts.size?'open':''}><summary>Find by parts <span id="zparts"></span></summary><div class="tiles parts" id="parts"></div></details></div>
  <div class="zbar zviewbar"><div class="row">${field('tap','Tap',[['peek','Preview'],['select','Select'],['open','Full lesson']],mode)}${field('density','Tiles',['Compact','Normal','Large'],density)}${field('size','Per page',['50','100','200','All'],size)}
  ${btn('all','Select page')}</div><div class="row">${btn('prev','←')}<span id="zn" role="status"></span>${btn('next','→')}</div></div>
  <p class="small">○ New　<span class="ztlearn">◐ Learning</span>　<span class="ztknown">● Known</span>　✓ Selected</p>
  <div class="tiles" id="list"></div><div class="zfloat" hidden></div></div>`;
 const root=app.querySelector('#zchart'),$=q=>root.querySelector(q),bar=$('.zfloat');
 let results,shown,total;
 function tools(){
  bar.hidden=!picks.size;
  if(!picks.size)return;
  bar.innerHTML=`<div class="row"><b>${picks.size} selected</b>${btn('lesson','Lesson',true)}${btn('cards','Flashcards')}${btn('quiz','Quiz')}${btn('match','Match')}${btn('compare','Compare')}${btn('draw','Write')}${btn('list','Add to list')}${btn('sheet','Worksheet')}${btn('clear','Clear')}</div><small role="status"></small>`;
 }
 function render(){
  const q=search.q.trim().toLowerCase(),kana=wanakana.toHiragana(q),acc=c=>{const h=S.historyOf(c);return h?.seen?h.right/h.seen:2};
  results=data.kanji.filter(k=>{
   const c=k.c,p=illustrated.get(c);
   return (!q||q.includes(c)||k.m.some(m=>m.toLowerCase().includes(q))||!!kana&&[...k.kun,...k.on].some(r=>wanakana.toHiragana(r.replace(/[.-]/g,'')).startsWith(kana)))&&
   (!search.level||k.lv===search.level)&&(!search.grade||k.g===+search.grade)&&
   (!search.theme||(search.theme==='art'?p:p?.topic===search.theme))&&
   (!search.status||(search.status==='missed'?S.state.hist[c]?.e?.at(-1)?.[2]===0:search.status==='list'?S.inStudy(c):S.status(c)===search.status))&&[...parts].every(p=>k.k.includes(p));
  });
  const val=k=>({'Strokes':k.s,'Frequency':k.f||9999,'Grade':k.g||10}[search.sort]??acc(k.c));
  results.sort((a,b)=>val(a)-val(b));
  const n=+size||Math.max(1,results.length);
  total=Math.ceil(results.length/n)||1;page=Math.max(0,Math.min(page,total-1));
  shown=results.slice(page*n,page*n+n);
  $('#zn').textContent=`${results.length.toLocaleString()} kanji · ${page+1} / ${total}`;
  $('[data-do=prev]').disabled=!page;$('[data-do=next]').disabled=page===total-1;
  $('[data-do=all]').disabled=!shown.length;$('[data-do=print]').disabled=!results.length;
  const live=new Set(results.flatMap(k=>k.k));
  $('#zparts').textContent=[...parts].join(' ');
  $('#parts').innerHTML=keys.map(p=>`<button class="tile sm" data-part="${esc(p)}" lang="ja" aria-pressed="${parts.has(p)}" ${live.has(p)||parts.has(p)?'':'disabled'}>${esc(p)}</button>`).join('');
  $('#list').dataset.size=density;
  $('#list').innerHTML=shown.map(({c},i)=>mode==='open'?tile(c):`<button lang="ja" class="tile ${S.status(c)}" title="${esc(data.by.get(c).m[0])}" data-idx="${i}" aria-pressed="${picks.has(c)}">${c}</button>`).join('')||'<p>No results. Reset the filters.</p>';
  const nfilters=sets.filter(([name])=>search[name]&&search[name]!=='Frequency').length+parts.size;
  $('.ztoggle').textContent='Filters'+(nfilters?' · '+nfilters:'');
  tools();
 }
 root.onchange=e=>{
  const {name,value}=e.target;
  if(name==='tap')mode=value;else if(name==='density')density=value;else if(name==='size'){size=value;page=0}
  else if(name!=='q'&&Object.hasOwn(search,name)){search[name]=value;page=0}else return;
  render();
 };
 $('[name=q]').oninput=e=>{search.q=e.target.value;page=0;render()};
 const focusOff=()=>{document.body.classList.remove('zfocus');if(document.fullscreenElement===app)document.exitFullscreen().catch(()=>{});$('[data-do=full]').textContent='Focus view'};
 app.onfullscreenchange=()=>{if(!document.fullscreenElement)focusOff()};
 app.onkeydown=e=>{if(e.key==='Escape'&&!root.querySelector('dialog'))focusOff()};
 root.addEventListener('click',e=>{
  if(e.target.closest('dialog'))return;
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.part){const p=b.dataset.part;parts.has(p)?parts.delete(p):parts.add(p);page=0;render();$(`[data-part="${CSS.escape(p)}"]`)?.focus();return}
  if(b.dataset.idx===undefined)return;
  const k=shown[+b.dataset.idx];
  if(mode==='peek')return preview(results,results.indexOf(k));
  picks.has(k.c)?picks.delete(k.c):picks.add(k.c);b.setAttribute('aria-pressed',picks.has(k.c));tools();
 });
 bind(root,(a,b)=>{
  if(b.closest('dialog'))return;
  const cs=[...picks];
  if(a==='lesson'){
   const inner=popup('Your lesson');
   import('./lesson.js?v=20261230043001').then(m=>m.selectionLesson(cs,inner)).catch(()=>inner.textContent='Examples could not load. Check your connection and try again.');
   return;
  }
  if(['cards','match','quiz'].includes(a))return drill(cs,a);
  if(a==='filters'){
   const expanded=$('.ztools').classList.toggle('zexpanded');
   b.setAttribute('aria-expanded',expanded);return;
  }
  if(a==='compare'){
   if(cs.length<2||cs.length>12){bar.querySelector('small').textContent='Select 2–12 kanji to compare side by side.';return}
   return compare(cs);
  }
  if(a==='sheet')return paper(cs);
  if(a==='print')return paper(results.map(k=>k.c),true);
  if(a==='list'){bar.querySelector('small').textContent=remember(cs);return}
  if(a==='draw'){location.hash='#/draw/'+cs[0]+'?deck='+encodeURIComponent(cs.join(''));return}
  if(a==='full'){
   if(document.body.classList.contains('zfocus'))return focusOff();
   document.body.classList.add('zfocus');b.textContent='Exit focus';
   app.requestFullscreen?.().catch(()=>{});return;
  }
  if(a==='reset'){for(const k in search)search[k]=k==='sort'?'Frequency':'';parts.clear();page=0;focusOff();return browse()}
  if(a==='clear')picks.clear();
  if(a==='all'){shown.forEach(k=>picks.add(k.c));mode='select';$('[name=tap]').value=mode}
  if(a==='next')page++;if(a==='prev')page--;
  render();
 });
 render();
}

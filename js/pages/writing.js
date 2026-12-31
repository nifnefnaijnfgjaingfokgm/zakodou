// Moved from app.js. Writing practice.
import * as S from '../engine/store.js?v=20261231121501';
import * as D from '../engine/draw.js?v=20261231121501';
import * as G from '../engine/games.js?v=20261231121501';
import * as M from '../engine/match.js?v=20261231121501';
import * as H from '../engine/handwrite.js?v=20261231121501';
import * as R from '../engine/srs.js?v=20261231121501';
import * as Acc from '../engine/account.js?v=20261231121501';
import * as F from '../engine/fish.js?v=20261231121501';
import * as Sim from '../engine/similar.js?v=20261231121501';
import * as Pf from '../engine/prefs.js?v=20261231121501';
import { app, qInput, ctx, data, esc, num, dateText, confirmTwice, KANJI_RE, knownText, ruby, furiMode, FURI, setFuri, link, tile, say, readings, wordList, chip, fishCard, wireFishCard, paintSeal, checkLevel, ago, pct, rateBar, coverageText, slowNote } from './ui.js?v=20261231121501';
import { home, prevCard, TYPES, daysText, when, cardInfo, study, customStudy } from './flashcards.js?v=20261231121501';
import { historyCard, kanjiPage } from './kanji.js?v=20261231121501';
import { browse, searchPage, search } from './browse.js?v=20261231121501';
import { quiz, makeQuestion } from './quiz.js?v=20261231121501';
import { ONOFF, workload, workText, retEstimate, cardsSection, wireCards, settings, about, acctTab, acctOff, acctSay, ago2, accountBox, paintAccountLink } from './settings.js?v=20261231121501';
import { sets, pickMode, myListCard } from './sets.js?v=20261231121501';
import { progress } from './progress.js?v=20261231121501';
import { GAMES, gamesHub } from './hub.js?v=20261231121501';
import { FB_TYPES, feedbackPage } from './feedback.js?v=20261231121501';
/* ---------- Drawing ---------- */
import { btn, field, bind, paper, speeds, drawRate, readOf, picture, routeLink } from './studio.js?v=20261231121501';
import { illustrated } from '../../course/ja/pictures.js?v=20261231121501';
export async function drawPage(c) {
 const me=ctx.token,kana=S.kanaOf('kana:'+c);
 const single=kana&&c.length===1;
 const strokes=single?(await (await fetch('data/kana-strokes.json')).json()).paths:await S.load('strokes');if(me!==ctx.token)return;
 const q=new URLSearchParams(location.hash.split('?')[1]||'');
 const deck=single?[]:[...new Set([...(q.get('deck')||'')].filter(k=>data.by.has(k)))];
 let pool=single?Object.keys(strokes).filter(x=>S.kanaOf('kana:'+x)?.script===kana.script):G.poolFor('study').map(k=>k.c);
 if(!pool.length)pool=data.kanji.map(k=>k.c);
 if(!single&&!data.by.has(c))c=S.shuffle(pool)[0];
 const k=single?{m:[kana.script+' · '+kana.r],on:[],kun:[c]}:data.by.get(c),pic=illustrated.get(c);
 const modes=['Observe','Trace','Guided','Memory','Produce'];
 const tips=['Watch how each stroke starts and ends.','Trace the full outline in order.','Start at the red dot and follow the short blue line.','Write without an outline. Ask for a hint if needed.','Listen or use the meaning alone. Write the missing kanji.'];
 let step=Math.max(0,Math.min(4,Number.parseInt(q.get('step'))||0)),round=0;
 app.innerHTML=`<div class="stage"><h1>Writing studio</h1><div id="zwriting"></div></div>`;
 const root=app.querySelector('#zwriting');
 function paint(){
  const stamp=++round;
  const last=deck.length&&deck.indexOf(c)===deck.length-1;
  root.innerHTML=`<div class="row zmodes">${modes.map((m,i)=>`<button class="btn small" aria-pressed="${step===i}" data-do="${i}">${i+1} ${m}</button>`).join('')}</div>
    <p>${tips[step]}</p><h2>${esc(k.m.slice(0,3).join(', '))} ${say(pic?.r||readOf(k))}</h2>
    ${step===4?'':`<div lang="ja">${esc([...k.on.map(S.kana),...k.kun.map(S.kunText)].slice(0,5).join('、'))}</div>`}
    <div id="box"></div><p class="msg" role="status"></p>
    <div class="row">${!step?btn('watch','▶ Watch',true)+btn('back','− Stroke')+btn('forward','+ Stroke'):btn('undo','Undo')+btn('again','Restart')+btn('hint','Show next stroke')}
    ${step<4?btn('advance','Next · '+modes[step+1],step!==0):''}
    ${btn('next',single?'Next kana':last?'Finish set':'Next kanji',step===4)}</div>
    ${speeds(true)}
    ${single?`<div id="kcounts">Independent writes · ${+S.state.kanaWriting?.[c]?.right||0} / ${+S.state.kanaWriting?.[c]?.tries||0}</div>`:''}
    ${single?'<small>Stroke paths adapted from <a href="https://kanjivg.tagaini.net/">KanjiVG</a> © Ulrich Apel · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a></small>':''}<div class="row">${single?routeLink('kana','Kana charts'):btn('print','Print worksheet')+routeLink('k/'+c,'Open lesson')}${deck.length?`<span>${deck.indexOf(c)+1} / ${deck.length}</span>`:''}</div>`;
  const svg=D.makeBox('Writing grid'),msg=root.querySelector('.msg'),paths=strokes[c];
  root.querySelector('#box').append(svg);
  let p,at=paths.length;
  const preview=()=>{D.drawStatic(svg,paths.slice(0,at),true);msg.textContent=`Stroke ${at} / ${paths.length}`};
  const begin=()=>{
   p=D.practice(svg,paths,{guide:step===1,startPoint:step===2,autoHint:step<3,
    onMessage:(t,ok)=>S.tell(msg,t,ok),
    onDone:r=>{
     const independent=step>=3&&!r.hints&&!r.mistakes;
     if(step>=3){
       if(single){
        const recap=S.state.kanaWriting??={};
        const stats=recap[c]??={tries:0,right:0};stats.tries++;if(independent)stats.right++;S.save();
        root.querySelector('#kcounts').textContent='Independent writes · '+stats.right+' / '+stats.tries;
       }else S.record(c,'draw',independent);
     }
     msg.textContent=step<3?'Complete. Try the next stage.':independent?'Written independently.':`${r.mistakes} retries · ${r.hints} hints. Try again without help.`;
    }});
  };
  if(step)begin();else preview();
  bind(root,async(a,b)=>{
   if(/^\d$/.test(a)||a==='advance'){step=a==='advance'?step+1:+a;paint();return}
   if(a==='watch'){
    const controls=root.querySelectorAll('[data-do=back],[data-do=forward],[data-do=watch]');
    controls.forEach(x=>x.disabled=true);msg.textContent='Follow the strokes…';
    await D.animate(svg,paths,drawRate());
    if(round!==stamp||!svg.isConnected)return;
    controls.forEach(x=>x.disabled=false);at=paths.length;preview();
   }
   if(a==='forward'||a==='back'){at=Math.max(0,Math.min(paths.length,at+(a==='back'?-1:1)));preview()}
   if(a==='again')p.restart();
   if(a==='hint')p.hint();
   if(a==='undo'&&!p.undo())msg.textContent='No stroke to undo. Use Restart to begin again.';
   if(a==='print')paper(deck.length?deck:[c]);
   if(a==='next'){
    if(last){location.hash='#/browse';return}
    const next=single?pool[(pool.indexOf(c)+1)%pool.length]:deck.length?deck[deck.indexOf(c)+1]:S.shuffle(pool.filter(x=>x!==c))[0]||c;
    if(next===c){paint();return}
    q.set('step',step);location.hash='#/draw/'+next+'?'+q;
   }
  });
 }
 paint();
}

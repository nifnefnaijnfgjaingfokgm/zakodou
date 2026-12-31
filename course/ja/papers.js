// Stable seeds keep resuming a paper deterministic. All scores are raw practice scores.
import { GRAMMAR, plain } from './grammar.js?v=20261231132801';
const shortItems=`
駅まで歩いて十分です。|How long does it take to walk to the station?|Ten minutes|Twenty minutes|One hour|十分 here is read じゅっぷん or じっぷん, ten minutes.
パンを二つと牛乳を一本ください。|What does the customer want?|Two rolls and a bottle of milk|One roll and two bottles of milk|Two rolls and tea|二つ counts two items and 一本 counts one bottle.
昨日は雨でしたが、今日は晴れです。|What is the weather today?|Sunny|Rainy|Snowy|The clause after が switches to 今日, today.
土曜日は休みです。日曜日は九時からです。|When can you visit?|Sunday from nine|Saturday from nine|Sunday until nine|から marks the starting time.
赤いかばんは姉のです。私のは青いです。|Which bag belongs to the speaker?|Blue|Red|Black|私の means mine. The red one belongs to the older sister.
バスではなく、電車で行きます。|How is the speaker going?|By train|By bus|On foot|ではなく rules out the first option.
朝ご飯を食べてから、学校に行きました。|What happened first?|Breakfast|Going to school|Going home|てから places breakfast before the next action.
この部屋で写真を撮らないでください。|What is prohibited?|Taking photos|Eating|Talking|ないでください asks someone to refrain.
映画は七時半に始まります。|When does the movie start?|7:30|7:00|8:30|半 adds half an hour.
本は机の上にあります。|Where is the book?|On the desk|Under the desk|In the bag|上 means above or on top.
父はコーヒーを飲みます。母はお茶を飲みます。|Who drinks tea?|Mother|Father|Both|The second topic is 母, mother.
すみません、もう少しゆっくり話してください。|What is being requested?|Speak more slowly|Write it down|Speak louder|ゆっくり asks for a slower pace.
来週の月曜日に会いましょう。|When is the proposed meeting?|Next Monday|This Sunday|Last Monday|来週 is next week and 月曜日 is Monday.
三百円のりんごを二つ買いました。|How much did the apples cost in total?|600 yen|300 yen|200 yen|Two at 三百円 each cost 六百円.
窓を開けてもいいですか。|What does the speaker want to do?|Open a window|Close a window|Open a door|てもいいですか asks permission and 開ける means open.
犬は一匹いますが、猫はいません。|What pet is there?|One dog|A dog and a cat|One cat|いません negates the presence of the cat.
駅の前で八時に待っています。|Where will the speaker wait?|In front of the station|On the train|Behind the station|前 means in front, and で marks the location of waiting.
昨日、友達に本を借りました。|What did the speaker do yesterday?|Borrowed a book|Bought a book|Lent a book|借りる means to borrow.
白いシャツは大きすぎます。|What is wrong with the shirt?|Too big|Too small|Too expensive|すぎる after 大き signals excessive size.
きょうはどこにも行きません。|Where will the speaker go?|Nowhere|School|A shop|どこにも with a negative verb means nowhere.
妹はピアノが好きです。|What does the younger sister like?|Piano|Guitar|Swimming|妹 means younger sister and 好き expresses liking.
まっすぐ行って、二つ目の角を左に曲がってください。|Which turn should you take?|Second left|First left|Second right|二つ目 is second and 左 is left.
この店は夜九時までです。|When does the shop close?|9 pm|9 am|7 pm|夜 signals evening. まで gives the end time.
水曜日と金曜日に日本語を勉強します。|Which days are study days?|Wednesday and Friday|Monday and Friday|Tuesday and Thursday|水曜日 is Wednesday. 金曜日 is Friday.
`.trim().split('\n').map(s=>s.split('|'));
export function assemble(level,form,words,texts){
 let seed=100*Number(level[1])+form;
 const shuffle=items=>{
  const out=[...items];
  for(let i=out.length-1;i>0;i--){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   // Scale the full value. The low bits alone cycle every 2 or 4 draws.
   const j=Math.floor((seed/0x100000000)*(i+1));
   [out[i],out[j]]=[out[j],out[i]];
  }
  return out;
 };
 const items=[];
 function add(section,prompt,answer,options,why,extra={}){
  const choices=shuffle([answer,...new Set(options.filter(x=>x&&x!==answer))].slice(0,4));
  items.push({section,prompt,answer,choices,why,...extra});
 }
 const pool=words.filter(w=>w.l===level&&w.w&&w.r&&w.g[0]&&/[一-龯]/.test(w.w)).sort((a,b)=>a.n-b.n);
 // Exclude alternative readings of the same spelling from standalone reading questions.
 const readings=new Map();
 for(const w of pool){if(!readings.has(w.w))readings.set(w.w,w);else if(readings.get(w.w)?.r!==w.r)readings.set(w.w,null)}
 const unique=[...readings.values()].filter(Boolean);
 const gloss=w=>w.g[0].split(';')[0];
 for(let i=0;i<37;i++){
  const w=unique[(37*form+i)%unique.length],audio=i>=25,reading=!audio&&i%2===0;
  const key=reading?o=>o.r:gloss;
  const others=shuffle(unique.filter(o=>o.r!==w.r&&!o.g.some(g=>w.g.includes(g))));
  if(audio&&(level==='N5'&&i<29)){
   const [line,q,a,b,c,why]=shortItems[form*4+i-25];
   add(3,q,a,[b,c],why,{audio:line});continue;
  }
  if(audio&&unique.some(o=>o.r===w.r&&o!==w)){
   add(3,'Which reading did you hear?',w.r,others.map(o=>o.r),w.r+' · '+w.w+' ('+gloss(w)+')',{audio:w.r});continue;
  }
  add(audio?3:0,audio?'Choose the meaning of the spoken word.':(reading?'Choose the reading.':'Choose the meaning.'),key(w),others.map(key),
    w.w+' · '+w.r+' · '+w.g.join(' / '),{word:audio?'':w.w,audio:audio?w.r:'',kanji:w.w});
 }
 const rules=GRAMMAR.filter(g=>g.lv===level&&g.x.length);
 for(let i=0;i<13;i++){
  const idx=13*form+i,g=rules[idx%rules.length],x=g.x[Math.floor(idx/rules.length)%g.x.length];
  add(1,'What does the highlighted grammar express?',g.m,shuffle(rules).map(o=>o.m),plain(x[0])+' — '+x[1]+' '+g.e,{example:x[0],href:'grammar/'+g.id});
 }
 for(let j=0;j<4;j++){
  const t=texts[form*4+j],audio=j===3;
  for(const q of t.qs)add(audio?3:2,q.q,q.o[q.a],q.o,'Review “'+t.en+'” and find the line that gives this answer.',{audio:audio?t.text:'',passage:audio?'':t.text,href:'read/'+t.id});
 }
 return items.sort((a,b)=>a.section-b.section);
}

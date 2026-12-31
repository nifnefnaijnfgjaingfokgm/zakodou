import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pictures, illustrated, topics, builds } from '../course/ja/pictures.js?v=20261231132801';
import { lessons, ports } from '../course/ja/voyage.js?v=20261231132801';
import { addGrammar } from '../course/ja/grammar.js?v=20261231132801';
import { assemble } from '../course/ja/papers.js?v=20261231132801';
const read=file=>JSON.parse(readFileSync(new URL('../data/'+file+'.json',import.meta.url)));
const ks=new Set();
for(const level of ['N5','N4','N3','N2','N1']){
 const {kanji}=read(level+'/index');
 kanji.forEach(k=>ks.add(k.c));
 const words=read('words/'+level),texts=read('texts/'+level);
 addGrammar(read('grammar/'+level));
 for(let n=0;n<6;n++){
  const exam=assemble(level,n,words,texts);
  assert.deepEqual(exam,assemble(level,n,words,texts));
  assert.deepEqual([0,1,2,3].map(i=>exam.filter(q=>q.section===i).length),[25,13,9,15]);
  // A fixed response position should never solve half a paper.
  const places=[0,0,0,0];
  const prompts=new Set();
  for(const q of exam){
   assert.ok(q.prompt&&q.answer&&q.why);
   assert.ok(q.choices.includes(q.answer)&&q.choices.length>=3,JSON.stringify(q));
   assert.equal(q.choices.length,new Set(q.choices).size);
   if(q.section===3)assert.ok(q.audio);
   places[q.choices.indexOf(q.answer)]++;
   prompts.add(JSON.stringify([q.prompt,q.word,q.example,q.audio,q.passage]));
  }
  assert.equal(prompts.size,exam.length,level+' repeated a prompt in paper '+(n+1));
  assert.ok(places.every(k=>k>0&&k<exam.length/2),level+' paper '+(n+1)+' answer counts '+places);
 }
}
assert.equal(ks.size,2136);
assert.equal(pictures.length,216);
assert.equal(illustrated.size,138);
assert.equal(topics.length,36);
for(const p of pictures){
 assert.ok(p.en.trim()&&p.r&&p.w&&p.topic);
 assert.ok(!('tr' in p)&&!('hi' in p));
 if(p.c)assert.ok(ks.has(p.c)&&p.w.includes(p.c),p.c);
}
for(const c of Object.keys(builds))assert.ok(ks.has(c),c);
for(const port of ports.slice(2))for(const c of port[7])assert.ok(ks.has(c),c);
assert.equal(lessons.length,16);
assert.equal(new Set(lessons.map(l=>l.key)).size,16);
for(const l of lessons){
 assert.ok(l.audio&&l.why&&pictures[l.pic]);
 for(const step of l.steps)assert.ok(step.every(Boolean)&&new Set(step).size===4,l.key);
}
console.log('Passed 30 papers, 1,860 question slots, 216 illustrations, 16 lessons and all map targets.');
import { scenes, ids } from '../course/ja/scenes.js?v=20261231132801';
import { KANA } from '../course/ja/kana.js?v=20261231132801';
const strokes=read('kana-strokes').paths;
for(const k of KANA.filter(k=>k.c.length===1))assert.ok(strokes[k.c]?.every(d=>d.startsWith('M')),k.c);
assert.equal(Object.keys(strokes).length,142);
assert.equal(ids.length,pictures.length);
assert.equal(new Set(ids).size,pictures.length);
const dictionary=new Map(read('dict').map(row=>[row[0],row]));
for(const p of pictures){
 const id=ids[p.id];
 assert.ok(Number.isInteger(id)&&id!==0);
 if(id>0){
  const entry=dictionary.get(id);
  assert.ok(entry?.[1].split('|').includes(p.w),p.w);
  assert.equal(entry[2],p.r,p.w);
 }
 const [jp,en]=scenes[Math.floor(p.id/6)];
 assert.ok(jp.includes(p.w)&&en.trim(),p.w);
}
for(const l of lessons){
 const exact=pictures.find(p=>p.w===l.sign||p.r===l.sign);
 if(exact)assert.equal(l.pic,exact.id,l.key);
}
console.log('Verified kana stroke coverage, context passages and word IDs.');

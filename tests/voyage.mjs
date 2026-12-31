import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { pictures, illustrated, topics, builds } from '../course/ja/pictures.js?v=20261230043001';
import { lessons, ports } from '../course/ja/voyage.js?v=20261230043001';
import { addGrammar } from '../course/ja/grammar.js?v=20261230043001';
import { assemble } from '../course/ja/papers.js?v=20261230043001';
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
  for(const q of exam){
   assert.ok(q.prompt&&q.answer&&q.why);
   assert.ok(q.choices.includes(q.answer)&&q.choices.length>=3,JSON.stringify(q));
   assert.equal(q.choices.length,new Set(q.choices).size);
   if(q.section===3)assert.ok(q.audio);
  }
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
import { scenes, ids } from '../course/ja/scenes.js?v=20261230043001';
import { KANA } from '../course/ja/kana.js?v=20261230043001';
const strokes=read('kana-strokes').paths;
for(const k of KANA.filter(k=>k.c.length===1))assert.ok(strokes[k.c]?.every(d=>d.startsWith('M')),k.c);
assert.equal(Object.keys(strokes).length,142);
assert.equal(new Set(ids).size,pictures.length);
for(const p of pictures)assert.ok(scenes[Math.floor(p.id/6)][0].includes(p.w),p.w);
console.log('Verified kana stroke coverage, context passages and word IDs.');

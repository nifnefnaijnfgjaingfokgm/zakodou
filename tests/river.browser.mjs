import assert from 'node:assert/strict';
import { lessons } from '../course/ja/voyage.js?v=20261231132801';
export async function riverChecks(page,base){
 page.setDefaultTimeout(7500);
 const goto=async(path,ready)=>{
  await page.evaluate(h=>location.hash='#/'+h,path);
  await page.waitForSelector(ready);
 };
 const click=a=>page.locator('[data-do="'+a+'"]:visible').last().click();
 const close=()=>page.locator('dialog[open] [data-do=close]').click();
 const text=async s=>page.locator(s).innerText();
 await page.goto(base);
 await page.waitForSelector('.zwelcome');
 await goto('journey','.zmap');
 assert.equal(await page.locator('.zmap button').count(),8);
 await click(2);
 await page.locator('#zport a[href="#/journey/exit"]').click();
 await page.waitForSelector('#zscene');
 await click('read');
 const exit=lessons.find(l=>l.key==='exit');
 for(const [,correct] of exit.steps){
  await page.locator('.zanswers').getByText(correct,{exact:true}).click();
  await click('next');
 }
 assert.match(await text('#zscene'),/3 \/ 3 independently/);
 await page.reload();await goto('journey','.zmap');
 assert.match(await text('.zroom'),/1 \/ 16 stamps/);
 await goto('browse','#zchart');
 const input=page.locator('#zchart [name=q]');
 await input.fill('木林森');
 assert.equal(await page.locator('#list .tile').count(),3);
 await page.locator('#list .tile').first().click();await click('next');await close();
 await page.selectOption('[name=tap]','select');
 for(const c of '木林森')await page.locator('#list').getByText(c,{exact:true}).click();
 assert.match(await text('.zfloat'),/3 selected/);
 await click('lesson');await page.waitForSelector('.zmodel');await click('next');
 await page.locator('.zpop .choices button').first().click();await click('next');await click('skip');await close();
 await click('compare');assert.equal(await page.locator('.zcompare section').count(),3);await close();
 await click('cards');
 for(let i=0;i<3;i++){await click('show');await click(i===0?'again':'good')}
 assert.match(await text('.zinner'),/2 \/ 3/);
 await click('retry');await click('show');await click('good');await close();
 await click('quiz');await page.locator('.zpop .choices button').first().click();await click('next');await close();
 await click('match');await page.locator('.zmatch button').first().click();await close();
 await click('draw');await page.waitForSelector('#zwriting');
 await click(2);
 assert.equal(await page.locator('#box circle.zstart').count(),1);
 await click(3);
 assert.equal(await page.locator('#box .ghost').count(),0);
 await click('hint');await page.waitForSelector('#box path.hint');
 await click(4);await click('next');
 await page.waitForFunction(()=>document.querySelector('#zwriting button[aria-pressed=true]')?.textContent.includes('Produce'));
 await goto('k/森','.zhero');
 await click('build');
 for(let n=0;n<3;n++)await page.locator('.zinner button').getByText('木',{exact:true}).first().click();
 assert.match(await text('.zinner'),/Built in 3/);await close();
 await goto('pictures','#zdeck');
 assert.equal(await page.locator('.zgallery button').count(),216);
 assert.equal(await page.locator('[name=language]').count(),0);
 await page.selectOption('[name=topic]','Trees & light');
 assert.match(await text('.zgallery'),/tree/);
 const sheet=await page.evaluate(()=>{
  const print=window.print;
  let content;
  window.print=()=>{content=document.querySelector('#zpaper').innerText};
  try{document.querySelector('[data-do=print]').click()}finally{window.print=print}
  return content;
 });
 assert.match(sheet,/き · tree/);
 await click('go');await click('hint');
 assert.match(await text('dialog [data-do=hint]'),/^(tree|grove|forest|rest|book|bright)$/);
 await click('skip');await click('next');await close();
 await page.selectOption('[name=mode]','type');
 await click('0');await click('practice');
 await page.fill('dialog input','ki');await page.press('dialog input','Enter');
 assert.match(await text('.zinner'),/Correct/);await click('save');assert.match(await text('.zinner'),/Saved for review/);
 await click('next');await close();
 await goto('kana','#kana-mode');
 await page.selectOption('#kana-mode','write');
 await page.locator('.kana-chart button').first().click();
 await page.waitForSelector('#zwriting');
 assert.equal(await page.locator('#box path.s').count(),3);
 await click('next');await page.waitForFunction(()=>decodeURIComponent(location.hash).includes('draw/い'));
 await goto('exam','#zexam');
 await click('new0');
 await page.waitForSelector('#zexam .zanswers');
 await page.locator('.zanswers button').first().click();
 await click('next');await click('leave');await page.reload();
 await page.waitForSelector('[data-do=resume]');await click('resume');
 await page.waitForSelector('#zexam .zanswers');
 assert.match(await text('#zexam'),/2 \/ 62/);
 for(let i=1;i<62;i++){await page.locator('.zanswers button').first().click();await click('next')}
 assert.equal(await page.locator('#zexam details').count(),62);
 await click('redo');await page.locator('.zanswers button').first().click();await click('leave');await click('menu');
 await page.selectOption('[name=style]','timed');
 await page.selectOption('[name=level]','N4');
 assert.equal(await page.inputValue('[name=style]'),'timed');
 await click('new1');await page.waitForSelector('time');
 await page.locator('.zanswers button').first().click();
 assert.equal(await text('.zanswer'),'');
 await click('next');await click('back');await click('leave');await click('discard');await click('discard');
 await page.setViewportSize({width:360,height:800});
 for(const [path,sel] of [['journey','.zmap'],['pictures','.zgallery'],['browse','#list'],['k/明','.zhero'],['draw/木','#zwriting'],['exam','#zexam'],['resources','.zresources']]){
  await goto(path,sel);
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),path+' overflows');
 }
 console.log('ok    river lessons, atlas, writing, recall, paper completion, resume, timed feedback, mobile layouts');
}

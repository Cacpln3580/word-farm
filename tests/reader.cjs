const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs'),path=require('node:path');
const html=fs.readFileSync('index.html','utf8');
const prefix='word-farm.words.v1.local.';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 for(const width of [390,320,1366]){
  const p=await b.newPage({hasTouch:true,isMobile:width<700,viewport:{width,height:width===320?568:850},serviceWorkers:'block'});
  p.setDefaultTimeout(4000);
  let fail=false;
  p.on('pageerror',e=>{throw e});
  const seen=[];
  await p.route('**/*',r=>{
   const u=new URL(r.request().url());assert.equal(u.origin,'http://localhost:3314');seen.push(u.pathname);
   if(u.pathname==='/')return r.fulfill({body:html,contentType:'text/html;charset=utf-8'});
   if(fail&&u.pathname.includes('/dict/'))return r.abort();
   if(u.pathname.startsWith('/reader/'))return r.fulfill({path:path.resolve('.'+u.pathname)});
   return r.fulfill({status:204});
  });
  await p.addInitScript(prefix=>{
   window.setInterval=()=>0;
   localStorage[prefix+'prefs']??=JSON.stringify({enabled:true,source:'starter',strategy:'wrong'});
  },prefix);
  const tap=s=>p.tap(s),data=()=>p.evaluate(k=>JSON.parse(localStorage[k+'books']||'null'),prefix);
  const status=()=>p.evaluate(k=>{
   const s=JSON.parse(localStorage['word-farm.save.v1']);return [s.study,s.energy,s.gold,s.challenge,s.rewards,s.newWords,s.reviewWords,localStorage[k+'progress']];
  },prefix);
  await p.goto('http://localhost:3314/');
  assert(!seen.some(x=>/dict|pdf|reader.js/.test(x)));
  await tap('#wordTab');await tap('[data-study-pane=reader]');await tap('#rdSample');
  const before=await status();
  const click=async w=>{
   const a=await p.evaluate(w=>{
    const n=document.querySelector('#rdPage span').firstChild,i=n.data.indexOf(w);
    if(i<0)throw Error(w);
    const r=new Range();r.setStart(n,i);r.setEnd(n,i+w.length);
    const q=r.getBoundingClientRect();window.scrollBy(0,q.top-85);
    const b=r.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2];
   },w);
   if(width>700)await p.mouse.click(...a);else await p.touchscreen.tap(...a);
   await p.waitForFunction(w=>document.querySelector('#rdOriginal').textContent===w&&!document.querySelector('#rdTip').textContent.includes('查询中'),w);
  };
  for(const w of ['measured','evaporator','scale','measured','scale','evaporator','measured','scale','measured','scale']){
   await click(w);assert(await p.inputValue('#rdZh'));if(w==='measured')assert.equal(await p.inputValue('#rdEn'),'measure');
  }
  assert.equal(await data(),null);
  assert.equal(await p.inputValue('#rdZh'),'水垢');await tap('#rdAdd');
  assert(await p.isDisabled('#rdAdd'));
  await click('measured');await tap('#rdAdd');
  assert.equal((await data()).books[0].entries.length,2);
  await click('scale');
  p.once('dialog',d=>d.accept('六级阅读'));await p.selectOption('#rdTo','+');
  await p.selectOption('#rdSense','规模');await tap('#rdAdd');
  assert.equal((await data()).books[1].entries[0].zh,'规模');assert.equal((await data()).books[0].entries[0].zh,'水垢');
  assert.deepEqual(await status(),before);
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/reader-'+width+'.png'});
  await tap('#rdHide');await p.selectOption('#rdBook',(await data()).books[0].id);
  await tap('#rdReview');
  for(let i=0;i<5;i++){
   assert(['scale','measure'].includes(await p.innerText('#quizWord')));
   assert.equal(new Set(await p.locator('#quizOptions button').allTextContents()).size,4);
   await tap('#quizNext');await tap('#quizNext');
  }
  await tap('#quizExit');assert(await p.isVisible('#rdPage'));
  assert.equal(await p.inputValue('#challengeStrategy'),'wrong');
  assert.equal(await p.inputValue('#challengeSource'),'starter');
  await tap('[data-study-pane=wrong]');await tap('#wrongSaved');await p.waitForFunction(()=>document.querySelector('#rdEntries').textContent.length);assert.match(await p.innerText('#rdEntries'),/水垢/);
  await tap('[data-study-pane=reader]');await tap('#rdChange');await tap('#rdPaste');
  const article='Study Title\n\nThey meas-\nured two-phase flow.\n\n- Results\n\n<em>safe</em>';
  await p.fill('#rdInput',article);await tap('#rdClean');assert.match(await p.inputValue('#rdInput'),/meas-ured/);await tap('#rdClean');assert.equal(await p.inputValue('#rdInput'),article);
  await tap('#rdUse');assert.equal(await p.locator('#rdPage em').count(),0);
  await p.setInputFiles('#rdFile',{name:'test.txt',mimeType:'text/plain',buffer:Buffer.from('went studies found')});
  await p.waitForFunction(()=>document.querySelector('#rdPage').textContent==='went studies found');
  await click('went');assert.equal(await p.inputValue('#rdEn'),'go');await click('studies');assert.equal(await p.inputValue('#rdEn'),'study');
  await click('found');assert.match(await p.innerText('#rdForms'),/find/);await p.keyboard.press('Escape');
  fail=true;await p.reload();await tap('#wordTab');await tap('[data-study-pane=reader]');await tap('#rdSample');await click('scale');
  assert.equal(await p.inputValue('#rdZh'),'水垢');assert(await p.isDisabled('#rdAdd'));
  if(width===1366){
   await tap('#rdHide');
   const query=async()=>{await p.fill('#rdTerm','stellar');await p.press('#rdTerm','Enter');await p.waitForFunction(()=>!document.querySelector('#rdTip').textContent.includes('查询中'));await p.fill('#rdZh','星的')};
   await query();
   const saved=await data();
   const set=books=>p.evaluate(([k,d])=>localStorage.setItem(k+'books',JSON.stringify(d)),[prefix,books]);
   await set({books:[],wrong:[]});await tap('#rdAdd');assert.match(await p.innerText('#rdTip'),/删除/);
   const full=structuredClone(saved);
   full.books[0].entries=Array.from({length:4999},(_,i)=>({en:'word'+i,zh:'词'}));
   await set(full);await tap('#rdAdd');assert.match(await p.innerText('#rdTip'),/容量/);
   await set(saved);
   await p.evaluate(()=>{window.write=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error()}});
   await tap('#rdAdd');assert.match(await p.innerText('#rdTip'),/存储不足/);assert.deepEqual(await data(),saved);
   await p.evaluate(()=>Storage.prototype.setItem=window.write);
   await tap('#rdAdd');assert(await p.isDisabled('#rdAdd'));
  }
  if(width===390){
   await p.evaluate(k=>{
    localStorage[k+'books']=JSON.stringify({books:[],wrong:[{en:'scale',zh:'规模',streak:1}]});
    localStorage[k+'progress']=JSON.stringify([['scale',-2,123,'规模'],['measure',2,123]]);
    localStorage.removeItem(k+'readerTarget');
   },prefix);
   fail=false;await p.reload();await tap('#wordTab');await tap('[data-study-pane=reader]');await tap('#rdSample');
   const old=await status();
   for(const w of ['evaporator','measured','scale']){await click(w);await tap('#rdSpeak');await tap('#rdAdd')}
   await tap('#rdHide');assert.deepEqual(await status(),old);
   assert.equal((await data()).books[0].entries.length,3);
   p.once('dialog',d=>d.accept('练习'));await p.selectOption('#rdBook','+');
   await click('evaporator');await tap('#rdAdd');await tap('#rdHide');await tap('#rdReview');
   const value=()=>p.evaluate(k=>JSON.parse(localStorage[k+'progress']).find(x=>x[0]==='evaporator')[1],prefix);
   await tap('#quizNext');assert.equal(await value(),-1);
   for(const v of [-2,2]){
    await tap('#quizNext');await p.locator('#quizOptions button').filter({hasText:'蒸发器'}).first().tap();
    assert.equal(await value(),v);
   }
   await tap('#quizExit');
   const after=await data();assert(!after.wrong.some(x=>x.en==='evaporator'));assert.equal(after.books[1].entries.length,1);
  }
  console.log('PASS reader',width);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Chromium, local synthetic account. Exercise a full 105-word sitting and a short follow-up.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
  for(const width of [320,390,1366]){
   const p=await browser.newPage({viewport:{width,height:width===320?568:844},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
   p.setDefaultTimeout(6000);
   p.on('pageerror',e=>{throw e});
   await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}));
   await p.addInitScript(()=>{
    window.setInterval=()=>0;
    const k='word-farm.words.v1.local.';
    localStorage[k+'prefs']=JSON.stringify({enabled:true,source:'starter',strategy:'smart'});
    localStorage[k+'adventure.v3.state']??=JSON.stringify({visual:false,state:{v:3,mode:'endless',round:1,paused:true,words:200}});
   });
   await p.goto('http://localhost:3333/');
   const state=()=>p.evaluate(()=>JSON.parse(localStorage['word-farm.save.v1']));
   const initial=await state();
   await p.tap('#homeChallengeStart');
   const answer=n=>p.evaluate(n=>{
    for(let i=1;i<=n;i++){
     const b=document.querySelector('#quizNext');
     b.click();
     if(i%10===0&&!document.querySelector('#quizFeedback').textContent.includes('本次累计 '+i+' 词'))throw Error('Missing checkpoint '+i);
     b.click();
    }
   },n);
   await answer(105);await p.tap('#quizExit');
   assert.match(await p.innerText('#receiptTitle'),/105 词/);
   assert.match(await p.innerText('#receiptLoot'),/金币 \+210/);
   assert.match(await p.innerText('#receiptLoot'),/木材 \+20|植物精华 \+10/);
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   const s=await state();
   assert.equal(s.gold,initial.gold+210);
   assert.equal(s.payout.drops,10);assert.equal(s.payout.words,105);
   await p.tap('#receiptDismiss');assert(!await p.isVisible('#studyReceipt'));
   await p.reload();assert.equal((await state()).gold,s.gold);
   await p.tap('#homeChallengeStart');await answer(5);await p.tap('#quizExit');
   assert.match(await p.innerText('#receiptTitle'),/收获 · 5 词/);
   assert.match(await p.innerText('#receiptLoot'),/金币 \+10/);
   assert.equal((await state()).payout.drops,11);
   await p.tap('#homeChallengeStart');await p.tap('#advLink');await answer(1);await p.tap('#quizExit');
   assert.equal((await state()).payout.words,110);
   assert.equal(await p.innerText('#receiptLoot'),'');
   await p.close();console.log('PASS',width,'105 words, 10 checkpoints, partial carry, reload, link off');
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

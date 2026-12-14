const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
 for(const [width,height] of [[320,568],[360,640],[390,844],[1366,900]]){
 const p=await browser.newPage({viewport:{width,height},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
 p.setDefaultTimeout(3500);
 p.on('pageerror',e=>{throw e});
 await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:fs.readFileSync('index.html','utf8')}):r.fulfill({status:204}));
 await p.addInitScript(()=>{const k='word-farm.words.v1.local.';localStorage.setItem(k+'prefs',JSON.stringify({enabled:true,source:'test',strategy:'smart',speech:'manual'}));
 localStorage.setItem(k+'books',JSON.stringify({books:[{name:'小词书',id:'test',entries:Array.from({length:10},(_,i)=>({en:'word'+i,zh:'词义'+i}))}],wrong:[]}))});
 await p.goto('http://localhost:3333/');
 await p.tap('#homeChallengeStart');
 const word=await p.innerText('#quizWord');
 const {edge,limit,overflow}=await p.evaluate(()=>({
  edge:document.querySelector('#quizOptions button:last-child').getBoundingClientRect().bottom,
  limit:document.querySelector('#quizBody').getBoundingClientRect().bottom,
  overflow:document.querySelector('#quizBody').scrollWidth-document.querySelector('#quizBody').clientWidth
 }));
 assert(edge<=limit&&overflow===0,'options clipped at '+width);
 console.log(width,height,'fourth choice ends at',edge,'scroll area ends at',limit);
 await p.tap('#advPause');await p.tap('#advView');await p.tap('#advLink');
 assert.equal(await p.textContent('#quizWord'),word);
 assert.equal(await p.isVisible('#advPanel'),false);
 await p.tap('#advLink');await p.tap('#advView');await p.tap('#advPause');
 await p.tap('#quizNext');await p.tap('#quizNext');
 await p.evaluate(()=>{for(const b of document.querySelectorAll('#quizOptions button'))b.textContent='超长内容'.repeat(42)});
 await p.tap('#quizOptions button:last-child');assert.match(await p.textContent('#quizFeedback'),/回答/);
 await p.tap('#advView');await p.tap('#quizExit');await p.reload();await p.tap('#homeChallengeStart');
 assert.equal(await p.isVisible('#advPanel'),false);
 await p.close();
 }
 }finally{await browser.close()}
})()

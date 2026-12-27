const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const html=fs.readFileSync('index.html','utf8').replace('wordInit();cloudUI();pendingUI();render();',
 'window.fishTest={status:()=>[adv.words,advOn,lakeMode,lakeTimer],correct:()=>quiz.items[quiz.index].options.indexOf(quiz.items[quiz.index].zh)};wordInit();cloudUI();pendingUI();render();');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 for(const width of [390,1366,320]){
  const p=await b.newPage({viewport:{width,height:width===320?568:width===390?844:900},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(4000);
  p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>r.request().url().endsWith('/')?r.fulfill({body:html,contentType:'text/html;charset=utf-8'}):r.fulfill({status:204}));
  await p.addInitScript(()=>localStorage.setItem('word-farm.words.v1.local.prefs',JSON.stringify({enabled:true,source:'starter',strategy:'smart'})));
  await p.goto('http://localhost:3135/');
  assert(await p.isDisabled('#lakeHome'));
  await p.tap('#homeChallengeStart');
  await p.evaluate(()=>{for(let i=0;i<10;i++){document.querySelector('#quizNext').click();document.querySelector('#quizNext').click()}});
  await p.tap('#quizExit');
  await p.reload();
  await p.tap('#lakeHome');
  const status=()=>p.evaluate(()=>fishTest.status());
  const clicks=n=>p.evaluate(n=>{
   for(let i=0;i<n;i++){document.querySelector('#quizNext').click();document.querySelector('#quizNext').click()}
  },n);
  const prior=(await status())[0];
  assert.deepEqual((await status()).slice(1,3),[false,true]);
  await p.tap('#rodAuto');await clicks(6);
  await p.tap('#lakeSwitch');assert.equal((await status())[2],false);
  await p.tap('#lakeSwitch');await clicks(4);
  await p.keyboard.press(String(1+await p.evaluate(()=>fishTest.correct())));
  await p.waitForFunction(()=>!document.querySelector('#rodPull').disabled);
  await p.tap('#rodPull');
  assert.match(await p.innerText('#lakeCount'),/1 尾/);
  assert.equal((await status())[0],prior);
  await p.tap('#quizNext');await p.tap('#rodAuto');
  await clicks(12);
  assert.match(await p.innerText('#lakeCount'),/2 尾/);
  assert(await p.evaluate(()=>document.querySelector('#challengeDialog').scrollWidth<=document.querySelector('#challengeDialog').clientWidth+1));
  assert(await p.evaluate(()=>document.querySelector('#quizOptions button:last-child').getBoundingClientRect().bottom <= document.querySelector('.quiz-bottom').getBoundingClientRect().top));
  await p.screenshot({path:'docs/screens/lake-'+width+'.png'});
  await p.tap('#rodGuide');await p.waitForSelector('#fishBook[open]');
  assert.equal((await status())[3],0);
  assert.equal(await p.locator('#fishGrid article').count(),12);
  if(width===1366)await p.screenshot({path:'docs/screens/lake-guide.png'});
  await p.keyboard.press('Escape');await p.waitForSelector('#fishBook',{state:'hidden'});
  await p.tap('#quizExit');
  assert.equal((await status())[3],0);
  await p.reload();await p.tap('#homeChallengeStart');
  assert.equal((await status())[2],true);
  await p.tap('#rodGuide');await p.waitForSelector('#fishBook[open]');
  assert.match(await p.textContent('#fishTitle'),/2 尾/);
  console.log(width,'PASS mixed input, switch, collect, guide, stop and reload');
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

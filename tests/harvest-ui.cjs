const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
const boot='wordInit();cloudUI();pendingUI();render();';
const html=fs.readFileSync('index.html','utf8').replace(boot,`
window.H={current:()=>[gardenView?.steps, lakeView?.points, advOn,lakeTimer,quiz?.answered],
 correct:()=>quiz.items[quiz.index].options.indexOf(quiz.items[quiz.index].zh),
 read:()=>s.garden,
 grant:()=>{for(let i=0;i<2000;i++)F.regionStep(s,{area:'forest',correct:true});F.settle(s,s.last+86400000*2);render()},
 testTerms:()=>{const b={id:'sample',name:'科研英语',entries:parseWordText('heat flux\\t壁面热流密度').entries};return makeQuiz({books:[b],wrong:[]},b.id,'random')[0].en}
};`+boot);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 for(const width of [390,320,1366]){
  const p=await b.newPage({viewport:{width,height:width===320?568:width===390?844:900},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(12000);p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({body:html,contentType:'text/html;charset=utf-8'}):r.fulfill({status:204}));
  await p.addInitScript(()=>localStorage.setItem('word-farm.words.v1.local.prefs',JSON.stringify({enabled:true,source:'starter',strategy:'smart'})));
  await p.goto('http://localhost:3135/');
  assert.equal(await p.evaluate(()=>H.testTerms()),'heat flux');
  assert(await p.isDisabled('#forestHome'));
  await p.tap('#homeChallengeStart');
  await p.evaluate(()=>{for(let i=0;i<10;i++){document.querySelector('#quizNext').click();document.querySelector('#quizNext').click()}});
  await p.tap('#quizExit');await p.tap('#forestHome');
  const state=()=>p.evaluate(()=>H.current());
  const answer=async ok=>{
   const ix=await p.evaluate(()=>H.correct());
   await p.keyboard.press(String((ix+Number(!ok))%4+1));await p.tap('#quizNext');
  };
  for(let i=0;i<6;i++)await answer(i<5);
  assert.equal((await state())[0],11);
  await p.keyboard.press('Enter');
  assert.equal((await state())[0],0);
  assert.match(await p.innerText('#lakeNotice'),/发现草莓种子，园艺田已开始种植/);
  await p.keyboard.press('Enter');
  assert.equal((await state())[0],0);
  await answer(true);
  assert.deepEqual((await state()).slice(0,3),[2,0,false]);
  assert(await p.evaluate(()=>document.querySelector('#challengeDialog').scrollWidth<=innerWidth));
  assert(await p.evaluate(()=>document.querySelector('#quizOptions button:last-child').getBoundingClientRect().bottom <= document.querySelector('.quiz-bottom').getBoundingClientRect().top));
  await p.screenshot({path:'docs/screens/forest-'+width+'.png'});
  await p.tap('#sceneToggle');assert.equal((await state())[3],0);
  assert.match(await p.innerText('#lakeNotice'),/草莓/);
  await p.tap('#sceneToggle');await p.tap('#rodGuide');
  await p.waitForSelector('#gardenBook[open]');assert.equal((await state())[3],0);
  await p.tap('#gardenPause');await p.waitForFunction(()=>H.read().paused);
  await p.tap('#gardenPause');await p.waitForFunction(()=>!H.read().paused);
  await p.keyboard.press('Escape');
  await p.tap('#lakeSwitch');await answer(true);await p.tap('#forestSwitch');
  assert.deepEqual((await state()).slice(0,3),[2,2,false]);
  await p.tap('#quizExit');assert.equal((await state())[3],0);
  assert.match(await p.innerText('#receiptRegions'),/静水湖畔.*已确认/s);
  assert.match(await p.innerText('#receiptRegions'),/草莓种子/);
  await p.reload();await p.tap('#homeChallengeStart');
  assert.equal((await state())[0],2);
  await p.tap('#quizExit');await p.evaluate(()=>H.grant());
  await p.tap('#forestHome');await p.tap('#rodGuide');await p.waitForSelector('#gardenBook[open]');
  assert.equal(await p.locator('#gardenGrid article').count(),8);
  await p.tap('[data-plant=mint]');await p.waitForFunction(()=>H.read().choice==='mint');
  await p.tap('#gardenAuto');await p.waitForFunction(()=>H.read().choice==='auto');
  await p.evaluate(()=>document.querySelector('#gardenBook').scrollTop=0);
  if(width!==320)await p.screenshot({path:'docs/screens/garden-'+width+'.png'});
  console.log(width,'PASS lock, 12 steps, Enter, scene, activity switch, garden, receipt, reload, TXT quiz');
  await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

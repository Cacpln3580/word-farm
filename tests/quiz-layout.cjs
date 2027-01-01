// Simulate safe insets and speech dispatch without sending words to a real voice service.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const boot='wordInit();cloudUI();pendingUI();render();';
const html=fs.readFileSync('index.html','utf8').replace(boot,`
 window.quizTest={
  snapshot:()=>({quiz,study:s.study,rewards:s.rewards,queue:continuousEntries(),words:adv.words,linked:advLinked,choices:adv.choices}),
  merchant:on=>{
   if(on){AE.switchMode(adv,'endless');s.gold=1500;Object.assign(AE.road(adv),{pending:{id:30,type:1,item:1},log:'神秘商人 · 等待选择'})}
   else{Object.assign(AE.road(adv),{pending:null,log:''});AE.switchMode(adv,'story')}
   advUI()
  },
  frame:()=>advFrame,
  choices:()=>{adv.autoSkill=false;adv.choices=['fire','ice','pet'];advUI()}
 };
 `+boot);
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
 for(const [width,height] of [[320,568],[360,640],[390,844],[1366,900]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(6000);
  p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}));
  await p.addInitScript(()=>{
   window.setInterval=()=>0;
   window.speechSynthesis.speak=u=>window.spoken=u.text;
   const k='word-farm.words.v1.local.';
   localStorage.setItem(k+'prefs',JSON.stringify({enabled:true,source:'test',strategy:'smart',speech:'manual',audioSource:'system'}));
   localStorage.setItem(k+'books',JSON.stringify({books:[{name:'小词书',id:'test',entries:Array.from({length:10},(_,i)=>({en:'word'+i,zh:'词义'+i}))}],wrong:[]}));
  });
  const snapshot=()=>p.evaluate(()=>quizTest.snapshot());
  const layout=()=>p.evaluate(()=>{
   const box=id=>document.querySelector(id).getBoundingClientRect();
   return {choice:box('#quizOptions button').height,next:box('#quizNext').height,
    top:box('#quizOptions button').top,bottom:box('#quizOptions button:last-child').bottom,
    start:box('#quizBody').top,end:box('#quizBody').bottom,bar:box('#quizNext').top,
    overflow:document.getElementById('quizBody').scrollWidth-document.getElementById('quizBody').clientWidth};
  });
  const changeView=async()=>{
   const before=await snapshot();
   await p.tap('#advView');
   assert.deepEqual(await snapshot(),before);
   if(!await p.isVisible('#advPanel'))assert.equal(await p.evaluate(()=>quizTest.frame()),0);
  };
  await p.goto('http://localhost:3333/');
  await p.tap('#homeChallengeStart');
  await p.tap('#advPause');
  await p.evaluate(()=>quizTest.merchant(true));
  const offer=await layout();
  assert(await p.isVisible('#roadAlt'));
  assert(offer.bottom<=offer.end&&!offer.overflow,JSON.stringify(offer));
  await p.evaluate(()=>quizTest.merchant(false));
  const compact=await layout();
  await changeView();
  const focus=await layout();
  console.log(width,height,'compact',compact.choice,compact.next,'focus',focus.choice,focus.next);
  for(const box of [compact,focus]){
   assert(box.top>=box.start&&box.bottom<=box.end&&box.end<=box.bar&&!box.overflow,JSON.stringify(box));
  }
  assert(focus.choice>compact.choice&&focus.next>compact.next);
  assert(focus.choice>=(height>=700?72:56)&&focus.next>=(height>=620?58:52));
  assert((await snapshot()).linked);
  await p.tap('#advLink');assert.equal((await layout()).choice,focus.choice);
  await p.tap('#advLink');await changeView();
  await p.tap('#advPause');
  for(const battle of [true,false]){
   assert.equal(await p.isVisible('#advPanel'),battle);
   await p.tap('#quizSpeak');
   assert.equal(await p.evaluate(()=>window.spoken),await p.innerText('#quizWord'));
   const before=await snapshot(),q=before.quiz.items[before.quiz.index];
   await p.keyboard.press(String(1+q.options.findIndex(x=>x!==q.zh)));
   assert.match(await p.innerText('#quizFeedback'),/回答错误/);
   const after=await snapshot();
   assert.equal(after.queue.length,before.queue.length+1);
   assert.equal(after.words,before.words+1);
   await changeView();await changeView();
   await p.keyboard.press('Enter');
   await p.evaluate(()=>{for(const b of document.querySelectorAll('#quizOptions button'))b.textContent='超长内容'.repeat(42)});
   await p.tap('#quizOptions button:last-child');assert.match(await p.textContent('#quizFeedback'),/回答/);
   await p.tap('#quizNext');
   if(battle)await changeView();
  }
  await p.evaluate(()=>quizTest.choices());
  await changeView();
  assert.equal(await p.locator('#advChoices button').count(),3);
  await p.tap('#advChoices button:first-child');
  assert.equal((await snapshot()).choices.length,0);
  await changeView();
  await p.addStyleTag({content:'#challengeDialog .quiz-top{padding-top:24px!important}#challengeDialog .quiz-bottom{padding-bottom:28px!important}html{font-size:21px}'});
  await p.tap('#quizOptions button:last-child');
  await p.tap('#quizNext');await p.tap('#quizNext');
  assert.match(await p.innerText('#quizFeedback'),/已查看答案/);
  await p.tap('#quizExit');await p.reload();await p.tap('#homeChallengeStart');
  assert.equal(await p.isVisible('#advPanel'),false);
  await p.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

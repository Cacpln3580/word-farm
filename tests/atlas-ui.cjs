const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const boot='wordInit();cloudUI();pendingUI();render();';
const html=fs.readFileSync('index.html','utf8').replace(boot,`
window.journey={open(){s.frontier.done=F.tech.map(x=>x.id);s.frontier.world.open=true;s.frontier.world.trips=12;s.frontier.pets.owned.fox=0;s.fishing.count=8;
 for(const x of F.species.slice(0,8))s.fishing.guide[x.id]={n:1,max:550};
 render();cache()},snap:()=>[s.atlas,s.wet,s.study,adv.words],flush:()=>flushContinuous(true)};`+boot);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{for(const width of [360,1366]){
 const p=await b.newPage({viewport:{width,height:width===360?740:880},hasTouch:true,isMobile:width<500,serviceWorkers:'block'});
 p.setDefaultTimeout(22000);p.on('pageerror',e=>{throw e});
 await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html;charset=utf-8',body:html}):r.fulfill({status:204}));
  await p.addInitScript(()=>{
   window.setInterval=()=>0;
   window.speechSynthesis.speak=u=>window.spoken=u.text;
   const k='word-farm.words.v1.local.';
   localStorage.setItem(k+'prefs',JSON.stringify({enabled:true,source:'test',strategy:'smart',speech:'manual',audioSource:'system'}));
   localStorage.setItem(k+'books',JSON.stringify({books:[{name:'小词书',id:'test',entries:Array.from({length:10},(_,i)=>({en:'word'+i,zh:'词义'+i}))}],wrong:[]}));
  });
 await p.goto('http://localhost/');await p.evaluate(()=>journey.open());
 const wet=!!process.env.WET,id=wet?'wet':'mine';
 await p.tap('#'+id+'Home');await p.waitForSelector('#trailUI');
 for(let j=0;j<12;j++){await p.tap('#quizNext');if(j<11)await p.tap('#quizNext')}
 await p.tap('#quizExit');await p.evaluate(()=>journey.flush());
 const [a,w,total,attacks]=await p.evaluate(()=>journey.snap());
 assert.equal(attacks,0);assert.equal(total,22);assert.equal(a.xp[1],12);
 assert.equal(wet?w.tiles[0]:a.minerals[2],1);
 await p.evaluate(()=>WF.load(JSON.parse(localStorage["word-farm.save.v1"])));
 await p.reload();assert.equal((await p.evaluate(()=>journey.snap()))[2],22);
 await p.click('[data-tab=collection]');await p.waitForSelector('#gallery30');
 assert.equal(await p.locator('.tank30 a').count(),6);
 if(width===1366){
 const c=await p.context().newCDPSession(p);
 const mem=async()=>{await c.send('HeapProfiler.collectGarbage');return (await c.send('Runtime.getHeapUsage')).usedSize};
 const start=await mem();await p.evaluate(()=>{for(let j=0;j<20;j++){document.querySelector('[data-tab=home]').click();document.querySelector('[data-tab=collection]').click()}});
 console.log('20 visits heap',start,await mem());
 }
 await p.click('[data-hall="2"]');
 if(wet){await p.click('[data-tab=home]');await p.click('#atlasHome [data-openwet]')}
 const target=wet?'#wetland':'#museum';await p.locator(target).scrollIntoViewIfNeeded();
 assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth));
 await p.locator(target).screenshot({path:'docs/screens/'+id+width+'.png'});
 await p.close();console.log('PASS',id,width);
 }}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

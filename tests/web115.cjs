const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const boot='wordInit();cloudUI();pendingUI();render();';
const html=fs.readFileSync('index.html','utf8').replace(boot,`
 window.demo=()=>{
  s.frontier.serial=5;s.frontier.loot=Array.from({length:5},(_,i)=>({state:'invite',id:'forest',serial:i+1}));
  s.challenge.randomPending=s.challenge.randomSerial=1;renderPendingEvents();
 };
 window.current=()=>[quiz?.mode,quiz?.serial];
 `+boot);
(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium'});
 try{
 for(const width of [320,390,430,768,1280,1920]){
  const p=await b.newPage({viewport:{width,height:width===320?568:850},serviceWorkers:'block'});
  p.setDefaultTimeout(4500);
  p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>{
   const key=new URL(r.request().url()).pathname;
   if(key==='/')return r.fulfill({body:html,contentType:'text/html;charset=utf-8'});
   if(key.startsWith('/reader/'))return r.fulfill({path:'.'+key});
   return r.fulfill({status:204});
  });
  await p.addInitScript(()=>{window.setInterval=()=>0;localStorage['word-farm.words.v1.local.prefs']=JSON.stringify({enabled:true,source:'starter'})});
  await p.goto('http://localhost:3433/');
  await p.evaluate(()=>demo());
  for(let i=1;i<=7;i++){
   await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Enter');
   assert.deepEqual(await p.evaluate(()=>current()),[i<6?'expedition':i===6?'random':'manual',i<6?i:i===6?1:null]);
   if(i===1){
    if(!await p.isVisible('#advPanel'))await p.click('#advView');
    const box=await p.locator('#advCanvas').boundingBox();assert(Math.abs(box.width/box.height-320/106)<.01);
    assert.equal(await p.locator('#quizOptions button').count(),4);
   }
   if(width!==390||i===7){p.once('dialog',d=>d.accept());await p.click('#quizExit');break}
   await p.evaluate(()=>{for(let k=0;k<20;k++)document.querySelector('#quizNext').click()});
   await p.waitForSelector('#quizNext:enabled');await p.click('#quizNext');
   assert.match(await p.innerText('#receiptLearning'),i<6?/林间小径奇遇/:/随机挑战/);
  }
  if(width<=430){
   await p.click('#wordTab');await p.click('[data-study-pane=reader]');
   await p.setInputFiles('#rdFile','../work/papers/research.pdf');
   const ready=()=>p.waitForSelector('#rdPage[data-ready="1"]');await ready();
   await p.click('#paperFlow');await ready();
   const t=await p.innerText('#rdPage');assert(t.indexOf('Pressure')>t.indexOf('Temperature')&&t.includes('Temperature'));
   assert(await p.locator('#rdPage').evaluate(e=>e.scrollWidth<=e.clientWidth));
   await p.click('#paperFlow');await ready();await p.waitForSelector('#rdPage canvas');
   await p.click('#paperNext');await p.waitForSelector('#rdPage[data-ready="2"]');
   await p.click('#paperFlow');await p.waitForSelector('#rdPage[data-ready="2"] canvas');
   await p.click('#rdClose');
   const c=await p.context().newCDPSession(p);
   const heap=async()=>{await c.send('HeapProfiler.collectGarbage');return Math.round((await c.send('Runtime.getHeapUsage')).usedSize/104857.6)/10};
   for(const size of [1,10]){
    const line='  Chapter 一\n　　They were reading, quietly.\n\n\tAgain.\n';
    const data=Buffer.from(line.repeat(Math.ceil(size*1048576/Buffer.byteLength(line))));
    const before=await heap(),start=Date.now();
    await p.setInputFiles('#rdFile',{name:'book.txt',mimeType:'text/plain',buffer:data});
    await p.waitForSelector('#rdNav');
    const elapsed=Date.now()-start;
    assert((await p.textContent('#rdPage')).startsWith(line));
    await p.click('#rdFormat');assert((await p.textContent('#rdPage')).startsWith(line));
    await p.fill('#rdPart','17');await p.click('#rdJump');await p.waitForFunction(()=>document.querySelector('#rdMsg').textContent.includes('17 段'));
    await p.click('#rdForward');await p.waitForFunction(()=>document.querySelector('#rdMsg').textContent.includes('18 段'));
    assert((await p.textContent('#rdPage')).length<25000);
    const during=await heap();await p.click('#rdClose');
    console.log(width,size,elapsed,before,during,await heap());
   }
  }
  console.log('PASS',width);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

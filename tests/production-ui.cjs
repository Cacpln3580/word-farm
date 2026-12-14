// Playwright with isolated local storage. No remote service or account.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const F=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const key='word-farm.save.v1';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
 for(const [width,height] of [[320,568],[390,844],[1366,900]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}));
  await p.goto('http://localhost:3333/');
  const industry=()=>p.tap('nav:first-of-type [data-tab="industry"]');
  await industry();
  assert(!await p.isVisible('#processingPanel'));
  assert.equal(await p.locator('.processor').count(),1);
  const s=F.fresh(Date.now()-F.STEP-1000);
  s.auto=false;s.tutorialSeen=true;s.daily[F.day()]={n:5000,r:0};
  for(const b of F.buildings)s.levels[b.id]=b.max;
  Object.assign(s.frontier.world,{open:true,fish:98.75,auto:false});
  s.inventory.wood=55;s.inventory.flour=60;s.inventory.eggs=20;
  await p.addInitScript(([k,v])=>{if(!sessionStorage.seeded){localStorage.setItem(k,JSON.stringify(v));sessionStorage.seeded='1'}},[key,s]);
  await p.reload();await industry();
  assert.equal(await p.locator('[data-process]').count(),4);
  assert(!/undefined|NaN/.test(await p.innerText('#industry')));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert(await p.evaluate(()=>[...document.querySelectorAll('.processor')].every(c=>c.scrollWidth<=c.clientWidth)));
  assert.match(await p.innerText('#inventory'),/鱼类/);
  await p.selectOption('#processingKeep','10');
  const jam='[data-process="jamShop"]';
  await p.tap(jam);
  assert.equal(await p.innerText(jam),'恢复');
  await p.reload();await industry();
  assert.equal(await p.inputValue('#processingKeep'),'10');
  assert.equal(await p.innerText(jam),'恢复');
  await p.tap(jam);assert.equal(await p.innerText(jam),'暂停');
  const future=JSON.stringify({version:999,gold:12345});
  await p.addInitScript(([k,v])=>{
   localStorage.setItem(k,v);
   localStorage.setItem('word-farm.words.v1.local.prefs',JSON.stringify({enabled:true,source:'starter',strategy:'smart'}));
  },[key,future]);
  await p.reload();await p.tap('#homeChallengeStart');await p.tap('#quizNext');await p.tap('#quizExit');
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),key),future);
  await p.close();
  console.log('PASS',width,'progressive reveal, warehouse, pause, resume, reserve, reload, unreadable save protected');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

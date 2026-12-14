// Older open tabs and continuous study must never replace a newer local save.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8'),key='word-farm.save.v1';
const future=JSON.stringify({version:999,gold:12345});
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
  const c=await browser.newContext({serviceWorkers:'block'});
  await c.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}));
  const old=await c.newPage(),other=await c.newPage();
  old.setDefaultTimeout(5000);
  await old.addInitScript(()=>localStorage.setItem('word-farm.words.v1.local.prefs',JSON.stringify({enabled:true,source:'starter',strategy:'smart'})));
  await old.goto('http://localhost:3333/');await other.goto(old.url());
  await other.evaluate(([k,v])=>localStorage.setItem(k,v),[key,future]);
  await old.waitForFunction(()=>document.querySelector('#saveStatus').textContent.includes('暂停保存'));
  for(let i=0;i<2;i++){
   await old.click('#homeChallengeStart');await old.click('#quizNext');await old.click('#quizExit');
   await old.reload();
   assert.equal(await old.evaluate(k=>localStorage.getItem(k),key),future);
  }
  console.log('PASS newer save protected across open tabs, reload and continuous study');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

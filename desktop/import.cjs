// Use the actual Go export, unmodified web importer and reader quiz.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 const p=await b.newPage({serviceWorkers:'block'});p.setDefaultTimeout(5000);
 p.on('pageerror',e=>{throw e});
 const boot='wordInit();cloudUI();pendingUI();render();';
 const html=fs.readFileSync('../index.html','utf8').replace(boot,boot+'window.importTest=()=>createBook("科研英语");');
 await p.route('**/*',r=>{
  const key=new URL(r.request().url()).pathname;
  if(key==='/')return r.fulfill({body:html,contentType:'text/html;charset=utf-8'});
  if(key.startsWith('/reader/'))return r.fulfill({path:'..'+key});
  return r.fulfill({status:204});
 });
 await p.addInitScript(()=>{localStorage['word-farm.words.v1.local.prefs']=JSON.stringify({enabled:true,source:'starter'})});
 await p.goto('http://localhost:3443/');
 await p.click('#wordTab');
 const id=await p.evaluate(()=>window.importTest());
 await p.evaluate(id=>{const opt=new Option('科研英语',id);document.querySelector('#bookTarget').replaceChildren(opt)},id);
 await p.setInputFiles('#wordFile',process.env.WF_EXPORT_FIXTURE);
 await p.evaluate(()=>document.querySelector('#importWords').click());
 await p.waitForFunction(()=>document.querySelector('#bookMsg').textContent.includes('已导入 3'));
 await p.click('[data-study-pane=reader]');await p.selectOption('#rdBook',id);
 assert.equal(await p.innerText('#rdReview'),'复习本书 · 3');
 await p.click('#rdReview');
 assert(['deposit','two-phase',"don't"].includes(await p.innerText('#quizWord')));
 console.log('PASS Windows TXT → new web book → quiz');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

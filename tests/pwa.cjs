const {chromium}=require('playwright');
const http=require('node:http'),fs=require('node:fs'),assert=require('node:assert/strict');
// Run at the repository root with the v0.11.6 commit available locally.
const {execFileSync}=require('node:child_process');
let legacy=true;
const srv=http.createServer((req,res)=>{
 const name=req.url.slice(1)||'index.html';
 if(!['index.html','sw.js','manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable.png','reader/reader.css','reader/reader.js','reader/lookup.js'].includes(name))return res.writeHead(404).end();
 res.writeHead(200,{'content-type':name.endsWith('.css')?'text/css':name.endsWith('.js')?'text/javascript':name.endsWith('html')?'text/html; charset=utf-8':name.endsWith('png')?'image/png':'application/manifest+json','cache-control':'no-cache'});res.end(legacy?execFileSync('git',['show',(process.env.WF_BASE||'3bccd45')+':'+name]):fs.readFileSync(name));
});
(async()=>{
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
 const page=await b.newPage({viewport:{width:375,height:667},isMobile:true,hasTouch:true});
 page.on('pageerror',e=>{throw e});
 page.setDefaultTimeout(6000);
 const url='http://127.0.0.1:'+srv.address().port+'/';
 await page.goto(url);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready;localStorage.setItem('word-farm.words.v1.local.prefs',JSON.stringify({enabled:true,source:'starter',strategy:'smart'}))});
 await page.waitForFunction(()=>navigator.serviceWorker.controller);
 await page.reload();
 await page.tap('#homeChallengeStart');await page.tap('#quizNext');
 const word=await page.textContent('#quizWord');
 const keys=()=>page.evaluate(()=>caches.keys());
 assert.deepEqual(await keys(),['word-farm-shell-v0116-1']);
 legacy=false;
 await page.evaluate(async()=>{let r=await navigator.serviceWorker.ready;await r.update()});
 await page.waitForFunction(async()=> (await caches.keys()).join()==='word-farm-shell-v0117-1');
 assert.equal(await page.textContent('#quizWord'),word);
 await page.tap('#quizExit');
 const old=await page.evaluate(()=>JSON.parse(localStorage['word-farm.save.v1']));
 assert.equal(old.newWords,1);
 await page.context().setOffline(true);
 await page.reload();
 assert.match(await page.textContent('header'),/v0\.11\.7/);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage['word-farm.save.v1']).newWords),1);
 await page.tap('#homeChallengeStart');await page.tap('#quizNext');await page.tap('#quizExit');
 const paths=await page.evaluate(async()=>Promise.all((await (await caches.open('word-farm-shell-v0117-1')).keys()).map(r=>new URL(r.url).pathname)));
 console.log('PASS v0.11.6→v0.11.7, active answer preserved, offline reopen & study, cache:',paths);
 assert.deepEqual(paths.sort(),['/','/icon-192.png','/icon-512.png','/icon-maskable.png','/manifest.webmanifest','/reader/lookup.js','/reader/reader.css','/reader/reader.js']);
 }finally{await b.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

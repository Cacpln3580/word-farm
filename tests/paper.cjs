const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const server=http.createServer((req,res)=>{
 const key=new URL(req.url,'http://localhost').pathname;
 if(!/^\/reader\/[\w.\/-]+$/.test(key)&&key!=='/')return res.writeHead(404).end();
 const mime={js:'text/javascript',mjs:'text/javascript',css:'text/css',wasm:'application/wasm'};
 fs.readFile('.'+(key==='/'?'/index.html':key),(err,data)=>{
  if(err)return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':(key==='/'?'text/html;charset=utf-8':mime[key.split('.').pop()])||'application/octet-stream'}).end(data);
 });
});
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/';
 console.log(b.version());
 const proc=await b.newBrowserCDPSession();
 for(const width of [1366,390]){
 const p=await b.newPage({viewport:{width,height:850},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
 p.setDefaultTimeout(6000);
 const c=await p.context().newCDPSession(p);
 p.on('pageerror',e=>console.error(e.message.slice(0,120)));
 p.on('console',m=>{if(/error|warning/.test(m.type()))console.log(m.text().slice(0,120))});
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 await p.addInitScript(()=>{localStorage['word-farm.words.v1.local.prefs']=JSON.stringify({enabled:true,source:'starter'})});
 await p.goto(url);
 const heap=async()=>Math.round((await c.send('Runtime.getHeapUsage')).usedSize/104857.6)/10;
 const rss=async()=>Math.round((await proc.send('SystemInfo.getProcessInfo')).processInfo.reduce((s,x)=>{
 try{return s+Number(fs.readFileSync('/proc/'+x.id+'/status','utf8').match(/VmRSS:\s*(\d+)/)[1])}catch{return s}
 },0)/1024);
 const snap=async label=>{
 await p.waitForTimeout(220);await c.send('HeapProfiler.collectGarbage');
 console.log(width,label,await heap(),await rss(),p.workers().length,await p.locator('#rdPage canvas').count(),await p.evaluate(()=>{const c=document.querySelector('#rdPage canvas');return [c?.width||0,c?.height||0,document.querySelectorAll('.paperText span').length]}));
 };
 const ready=async n=>{try{await p.waitForSelector('#rdPage[data-ready="'+n+'"]')}catch(e){console.log(await p.innerText('#rdMsg'));throw e}};
 const open=async(name='research')=>{await p.setInputFiles('#rdFile',path.join(process.env.PAPERS||'../work/papers',name+'.pdf'));if(name!=='password')await ready(1)};
 const close=async()=>{await p.click('#rdClose');await snap('closed');assert.equal(p.workers().length,0);assert.equal(await p.locator('#rdPage canvas').count(),0)};
 const click=async w=>{
 const a=await p.evaluate(w=>{
 const el=[...document.querySelectorAll('.paperText span')].find(e=>e.textContent.startsWith(w));
 el.scrollIntoView({block:'center',inline:'center'});
 const r=new Range();r.setStart(el.firstChild,0);r.setEnd(el.firstChild,w.length);
 const q=r.getBoundingClientRect();return [q.x+q.width/2,q.y+q.height/2,q.width];
 },w);
 console.log(w,a);
 if(width<700)await p.touchscreen.tap(a[0],a[1]);else await p.mouse.click(a[0],a[1]);
 await p.waitForFunction(w=>document.querySelector('#rdOriginal').textContent===w&&document.querySelector('#rdZh').value,w);
 };
 await snap('home');await p.click('#wordTab');await p.click('[data-study-pane=reader]');await p.waitForSelector('#rdTerm');
 await snap('start');await open();await snap('open');
 await click('Temperature');await p.click('#rdAdd');await p.click('#rdHide');
 await click('Pressure');
 if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/paper-'+width+'.png'});
 await p.click('#rdHide');await p.click('#paperPlus');await ready(1);await snap('zoom');await click('Pressure');await p.click('#rdHide');
 await p.click('#paperFit');await ready(1);
 let high=0,peak=0;
 for(let i=2;i<=31;i++){
 await p.evaluate(()=>document.querySelector('#paperNext').click());await ready(i);
 assert.equal(await p.locator('#rdPage canvas').count(),1);assert.equal(p.workers().length,1);
 if(i===2)assert.equal(await p.locator('.paperText').count(),0);
 high=Math.max(high,await heap());peak=Math.max(peak,await rss());
 }
 console.log('peak',high,peak);await snap('30 turns');
 await p.fill('#paperNum','9');await p.press('#paperNum','Enter');await ready(9);
 await p.click('#paperPlus');await ready(9);await p.evaluate(()=>document.querySelector('#rdPage').scrollTop=97);
 const y=()=>p.evaluate(()=>document.querySelector('#rdPage').scrollTop),before=await y();
 await p.click('#rdReview');await p.click('#quizExit');await ready(9);assert.equal(await y(),before);
 await close();
 for(let i=0;i<5;i++){await open();await close()}
 await open('locked');assert.match(await p.innerText('#rdMsg'),/限制/);await close();
 await open('scan');assert.equal(await p.locator('.paperText').count(),0);
 await p.fill('#rdTerm','apple');await p.press('#rdTerm','Enter');await p.waitForFunction(()=>document.querySelector('#rdZh').value.includes('苹果'));
 await p.click('#rdHide');await close();await open('password');await p.waitForFunction(()=>document.querySelector('#rdMsg').textContent.includes('密码'));
 console.log('PASS PDF',width);await p.close();
 }
 }finally{server.close();await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

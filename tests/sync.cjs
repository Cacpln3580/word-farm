// Run with Node and Playwright from repo root. No real accounts or network.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {readFileSync,existsSync}=require('node:fs');
const {execFileSync}=require('node:child_process');
const vm=require('node:vm');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const origin='http://localhost:3050/';
const prefix='word-farm.words.v1.demo.';
const baseline=process.argv[2];
const html=baseline?execFileSync('git',['show',baseline+':index.html'],{encoding:'utf8'}):readFileSync('index.html','utf8');
const engine=html.split('<script>')[1].split('</script>')[0];
const F=vm.runInNewContext(engine+'\nWF',{structuredClone});
function fixture(size){
 const entries=Array.from({length:size},(_,i)=>({en:'term'+i,zh:'释义'+i}));
 const books=[{id:'test',name:'测试',entries}];
 const progress=entries.map(e=>[e.en,2,Date.now()-5000]);
 const state=F.fresh();
 state.version=12;state.tutorialSeen=true;state.gold=1234;
 state.challenge.seenWords=Object.fromEntries(entries.map((_,i)=>[i.toString(16).padStart(16,'0'),1]));
 F.rewardsCheck(state);
 return {farm:{revision:3,state},words:{books,progress,wrong:[]},log:[],delay:40,conflicts:0};
}
async function mock(route,d){
 const req=route.request(),url=new URL(req.url()),q=url.searchParams,method=req.method();
 if(method==='OPTIONS')return route.fulfill({status:204});
 if(url.pathname==='/auth/v1/token'){
  d.refreshes=(d.refreshes||0)+1;
  await sleep(d.delay);
  if(d.invalid)return route.fulfill({status:400,json:{message:'Invalid Refresh Token: Already Used'}});
  return route.fulfill({json:{user:{id:'demo'},access_token:'fake',refresh_token:'fresh',expires_in:3600}})
 }
 const body=req.postDataJSON(),kind=q.get('kind')?.slice(3)||body?.kind;
 const farm=url.pathname.endsWith('/farm_saves');
 assert(farm||url.pathname.endsWith('/farm_word_data'));
 assert.equal(req.headers().authorization,'Bearer fake');
 const start=Date.now();
 await sleep(d.delay);
 if(d.offline)return route.abort('failed');
 const rows=farm?(d.farm?[d.farm]:[]):Object.entries(d.words).map(([k,data])=>({kind:k,data,revision:d[k]??1}))
  .filter(r=>q.get('kind')?.startsWith('in.')?q.get('kind').slice(4,-1).split(',').includes(r.kind):r.kind===kind);
 let result=rows;
 if(method==='POST'){
  if(farm){assert(!d.farm);d.farm=body}
  else{assert(!d.words[kind]);d.words[kind]=body.data;d[kind]=body.revision}
  result=[body];
 }else if(method==='PATCH'){
  if(q.get('revision')!=='eq.'+rows[0].revision){result=[];d.conflicts++}
  else if(farm)d.farm=body;
  else {d.words[kind]=body.data;d[kind]=body.revision}
  if(result.length)result=[body];
 }else assert.equal(method,'GET');
 if(q.has('select'))result=result.map(row=>Object.fromEntries(q.get('select').split(',').map(k=>[k,row[k]])));
 const json=JSON.stringify(result);
 d.log.push({target:farm?'farm':'words',method,select:q.get('select'),sent:Buffer.byteLength(req.postData()||''),received:Buffer.byteLength(json),ms:Date.now()-start});
 if(farm&&d.drop===method){d.drop=null;return route.abort('failed')}
 return route.fulfill({contentType:'application/json',body:json});
}
async function pageFor(browser,d,width=390,legacy=false){
 const p=await browser.newPage({viewport:{width,height:width===320?568:844},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
 p.setDefaultTimeout(6000);
 p.on('pageerror',e=>{throw e});
 // Expose only in this isolated test copy. Time the browser's JSON serialization.
 const instrumented=html.replace('wordInit();cloudUI();pendingUI();render();',`
 window.t={
  deal:()=>{AE.switchMode(adv,"endless");adv.round=10;adv.finished=false;adv.route=["town","forest","lake"];AE.road(adv).pending={id:30,type:1,item:1};AE.chooseRoad(adv,true);advSave();return advSync(true)},
  flags:(b,w)=>{wordPrefs.cloudBooks=b;wordPrefs.cloudWrong=w;wordConfigSave()},
  switchUser:id=>{session.user.id=id;wordAccountChanged()},
  sync,advSync,wordCloudSync,flushContinuous,advResolve,advSwitch,makeQuiz,loadWordData,
  scene:()=>{AE.switchMode(adv,'endless');adv.route=['forest','ridge','town'];adv.wave=4;adv.enemy=3;adv.hp=AE.maxHP(adv);advUI()},
  finish:()=>{adv.wave=4;adv.hp=1;advResult(AE.hit(adv,1),1)},expire:()=>{session.expires_at=0},status:()=>({authNeedsLogin,busy,advSyncBusy,wordCloudBusy,continuousFlushing,adv,advMeta,s,count:continuousEntries().length})};
 wordInit();cloudUI();pendingUI();render();`);
 await p.route('**/*',route=>{
  if(route.request().url()===origin)return route.fulfill({body:instrumented,contentType:'text/html; charset=UTF-8'});
  if(route.request().url().startsWith(origin+'reader/'))return route.fulfill({path:require('node:path').resolve('.'+new URL(route.request().url()).pathname)});
  if(route.request().url().startsWith(origin))return route.fulfill({status:204});
  return mock(route,d);
 });
 await p.addInitScript(({prefix,words,legacy})=>{
  window.setInterval=()=>0;
  const stringify=JSON.stringify;
  window.jsonMs=0;
  JSON.stringify=(...a)=>{const start=performance.now();const v=stringify(...a);window.jsonMs+=performance.now()-start;return v};
  if(localStorage.getItem('word-farm.auth.v2'))return;
  const save=(k,v)=>localStorage.setItem(k,JSON.stringify(v));
  save('word-farm.auth.v2',{user:{id:'demo',user_metadata:{wf_registered:true}},access_token:'fake',refresh_token:'dummy',expires_at:Date.now()/1000+3600});
  save(prefix+'prefs',{enabled:true,source:'test',strategy:'smart',cloudBooks:true,cloudWrong:true});
  save(prefix+'books',{books:words.books,wrong:[]});
  save(prefix+'progress',words.progress);
  if(legacy)save(prefix+'adventure.v1',{gear:8,xp:100,loot:90,words:5});
 },{prefix,words:d.words,legacy});
 await p.goto(origin);
 await idle(p);
 return p;
}
async function idle(p){
 await p.waitForFunction(()=>{const x=t.status();return !x.busy&&!x.advSyncBusy&&!x.wordCloudBusy&&!x.continuousFlushing});
}
async function answer(p,n=1){
 await p.evaluate(n=>{
  for(let i=0;i<n;i++){
   document.querySelector('#quizNext').click();
   if(!document.querySelector('#quizFeedback').textContent.includes('已查看答案'))throw Error('Missing feedback');
   document.querySelector('#quizNext').click();
  }
 },n);
}
async function benchmark(browser,size){
 const d=fixture(size),p=await pageFor(browser,d);
 await p.evaluate(()=>t.wordCloudSync(true));
 await p.tap('#homeChallengeStart');await idle(p);
 d.log=[];d.conflicts=0;await p.evaluate(()=>window.jsonMs=0);
 const start=Date.now();
 await answer(p,10);await idle(p);
 const elapsed=Date.now()-start;
 const stats={size,elapsed,jsonMs:await p.evaluate(()=>Math.round(window.jsonMs)),conflicts:d.conflicts};
 for(const key of ['farm','words']){
  const sub=d.log.filter(r=>r.target===key);
  stats[key]={requests:sub.length};
  for(const field of ['sent','received','ms'])stats[key][field]=sub.reduce((a,r)=>a+r[field],0);
 }
 console.log(JSON.stringify(stats));
 assert.equal(d.farm.state.reviewWords,10);
 assert.equal(d.farm.state.adventure.state.words,10);
 assert.equal(d.words.wrong.length,10);
 assert.equal(d.words.progress.length,size);
 if(!baseline){
  assert.equal(d.conflicts,0);assert.equal(stats.farm.requests,2);assert.equal(stats.words.requests,4);
  assert(d.log.every(r=>r.method!=='PATCH'||r.select==='revision'));
  d.log=[];
  await p.evaluate(()=>Promise.all([t.sync(),t.advSync(true),t.wordCloudSync(true)]));
  assert.deepEqual(d.log.map(r=>r.select).sort(),['kind,revision','revision']);
 }
 await p.close();
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
  if(process.env.WETSYNC){await wetSync(browser);return}
  if(process.env.GREEN){await greenSync(browser);await forgeSync(browser);return}
  if(process.env.ROLE){await forgeSync(browser);for(const width of [320,390,1366])await roleUI(browser,width);return}
  if(process.env.CHAIN){await chainEscape(browser);for(const width of [1366,320,390])await chain(browser,width);return}
  if(process.env.ONLY_FOREST){await forestSync(browser);await invitations(browser,'forest');return}
  if(process.env.ONLY_LAKE){await lakeSync(browser);await invitations(browser,true);return}
  if(!baseline)await reading(browser);
  if(process.env.ONLY_READER)return;
  for(const size of [12,5000])await benchmark(browser,size);
  if(!baseline){await regression(browser);await invitations(browser);await vocabulary(browser);await productionSync(browser);await careSync(browser);await linksSync(browser)}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

async function regression(browser){
 const d=fixture(12);
 const p=await pageFor(browser,d,320,true);
 const status=page=>page.evaluate(()=>t.status());
 const flush=async page=>{await page.evaluate(()=>t.flushContinuous(true));await idle(page)};
 assert.equal(d.farm.state.version,F.VERSION);
 assert.equal(d.farm.state.gold,1234);
 assert.equal(d.farm.state.adventure.state.gear,8);
 assert.equal(d.farm.state.adventure.state.words,5);
 assert(await p.evaluate(prefix=>!!localStorage.getItem(prefix+'adventure.v1'),prefix));
 await p.tap('#homeChallengeStart');await idle(p);
 const question=await p.textContent('#quizWord');
 await p.tap('#advView');assert.equal(await p.textContent('#quizWord'),question);
 await p.tap('#advView');
 await p.tap('#quizNext');await p.tap('#quizNext');
 assert.equal((await status(p)).adv.words,6);
 // Lose a successful response. The next attempt must confirm the same event.
 d.drop='PATCH';await flush(p);
 assert.equal((await status(p)).count,1);
 assert.equal(d.farm.state.reviewWords,1);
 await flush(p);
 assert.equal(d.farm.state.reviewWords,1);
 assert.equal((await status(p)).count,0);
 assert.equal(d.farm.state.adventure.state.words,6);
 assert.equal(d.farm.state.payout.words,1);
 assert.equal(d.farm.state.gold,1236);
 // Submit more answers and manual requests while a slow save is in flight.
 d.delay=180;await answer(p);
 await p.tap('#quizSyncNow');
 await p.waitForFunction(()=>t.status().busy);
 await answer(p,2);
 assert.equal((await status(p)).adv.words,9);
 assert((await status(p)).busy);
 await p.evaluate(()=>{void t.flushContinuous(true);void t.advSync(true);void t.wordCloudSync(true,true)});
 await idle(p);
 assert.equal(d.farm.state.adventure.state.words,9);
 assert.equal(d.farm.state.payout.words,4);
 assert.equal(d.farm.state.gold,1242);
 assert.equal(d.farm.state.reviewWords,4);
 assert.equal(d.words.wrong.length,4);
 assert.equal(d.conflicts,0);
 // A failed read leaves both queues durable across restart.
 d.delay=40;d.offline=true;await answer(p);await flush(p);d.offline=false;
 assert.equal((await status(p)).count,1);
 await p.reload();await idle(p);
 assert.equal(d.farm.state.reviewWords,5);
 assert.equal(d.farm.state.adventure.state.words,10);
 assert.equal((await status(p)).count,0);
 // Two clients write the same old revision. Both sets of study records must
 // survive. Diverging adventures require explicit resolution and backups.
 const xp=d.farm.state.adventure.state.xp;
 const desktop=await pageFor(browser,d,1366);
 assert.equal((await status(desktop)).adv.xp,xp,'no duplicate offline training');
 assert.equal((await status(desktop)).adv.words,10);
 const clients=[p,desktop];
 await Promise.all(clients.map(async page=>{await page.tap('#homeChallengeStart');await idle(page)}));
 await p.tap('#advPause');
 await answer(p);await desktop.keyboard.press('Enter');
 assert.equal((await status(desktop)).adv.words,11);
 d.delay=120;
 await Promise.all(clients.map(flush));
 assert(d.conflicts>=1);
 assert.equal(d.farm.state.reviewWords,7);
 const loser=(await status(p)).advMeta.conflict?p:desktop;
 assert((await status(loser)).advMeta.conflict);
 for(const key of ['local','cloud'])assert(await loser.evaluate(k=>!!localStorage.getItem(k),prefix+'adventure.v3.backup.'+key));
 await loser.bringToFront();
 loser.once('dialog',dialog=>dialog.accept());
 await loser.evaluate(()=>t.advResolve(false));await flush(loser);
 assert.equal((await status(loser)).advMeta.conflict,null);
 assert.equal((await status(loser)).adv.paused,d.farm.state.adventure.state.paused);
 assert.equal(d.farm.state.reviewWords,7);
 await Promise.all(clients.map(page=>page.close()));
 console.log('PASS migration, touch/keyboard, queued sync, slow network, retry, restart, concurrent clients, backups');
}

async function invitations(browser,lake=false){
 const d=fixture(12),s=d.farm.state;
 if(lake)s.frontier.world.open=true;
 s.frontier.serial=1;s.frontier.loot=[{id:'forest',serial:1,state:'invite'}];
 s.challenge.randomPending=s.challenge.randomSerial=1;
 const p=await pageFor(browser,d);
 const before=await p.evaluate(key=>localStorage.getItem(key),prefix+'prefs');
 const gems=d.farm.state.rewards.gems,chests=d.farm.state.rewards.chests;
 const samples=s.frontier.samples,material=s.frontier.stock.essence;
 for(const mode of ['expedition','random']){
  if(mode==='expedition'){
   await p.tap('#homePending [data-frontier=invite]');await p.tap('#expeditionAccept');
  }else await p.tap('#homeRandomStart');
  if(lake&&mode==='expedition')await p.tap(lake==='forest'?'#forestSwitch':'#lakeSwitch');
  const words=new Set();
  for(let i=0;i<10;i++){
   const en=await p.textContent('#quizWord');words.add(en);
   const options=await p.locator('#quizOptions button').allTextContents();
   assert.equal(options.length,4);
   const ix=options.findIndex(x=>x.slice(3)===en.replace('term','释义'));
   assert(ix>=0);
   await p.locator('#quizOptions button').nth(ix).tap();
   assert.match(await p.textContent('#quizFeedback'),/回答正确/);
   await p.tap('#quizNext');
  }
  assert.equal(words.size,10);
  await p.waitForSelector('#challengeDialog[data-phase=result]');
  await idle(p);
  await p.tap('#quizExit');await idle(p);
 }
 await p.reload();await idle(p);
 const state=d.farm.state;
 assert.equal(state.challenge.randomPending,0);assert.equal(state.frontier.loot.length,0);
 assert.equal(state.frontier.samples,samples+5);assert.equal(state.frontier.stock.essence,material+5);
 assert.equal(state.rewards.gems,gems+4);assert(state.rewards.chests>=chests+1);
 assert.equal(state.challenge.rounds,2);assert.equal(state.challenge.correct,20);
 assert.equal(state.reviewWords,20);assert.equal(state.newWords,0);
 if(lake){
  assert.equal(state.adventure?.state.words||0,0);
  if(lake==='forest'){assert.equal(state.garden.count,3);assert.equal(state.garden.steps,4);assert.equal(state.fishing.count,0)}
  else {assert.equal(state.fishing.count,3);assert.equal(state.fishing.points,4)}
 }else assert.equal(state.adventure.state.words,20);
 assert.equal(await p.evaluate(key=>localStorage.getItem(key),prefix+'prefs'),before);
 await p.close();
 console.log('PASS both invitations, smart fallback, 20 correct, rewards and preferences');
}

async function vocabulary(browser){
 const fresh=fixture(12);fresh.farm=null;
 const first=await pageFor(browser,fresh);
 assert.equal(fresh.farm.state.version,F.VERSION);
 assert.equal(fresh.farm.state.adventure.state.words,0);
 await first.close();
 const d=fixture(12);
 for(const item of d.words.progress.slice(0,2))item[2]-=4*86400000;
 const p=await pageFor(browser,d);
 const cases=await p.evaluate(()=>{
  const data=t.loadWordData();
  const select=(src,strategy)=>t.makeQuiz(data,src,strategy).map(x=>x.en);
  const all=select('test','smart');
  data.books.push({id:'empty',entries:[]},{id:'tiny',entries:data.books[0].entries.slice(0,3)});
  return [all,select('empty','smart').length,select('tiny','smart').length,select('wrong','smart').length];
 });
 assert.equal(new Set(cases[0]).size,10);
 assert(cases[0].includes('term0')&&cases[0].includes('term1'));
 assert.deepEqual(cases.slice(1),[10,3,10]);
 await p.tap('#homeChallengeStart');await idle(p);await answer(p);
 const wrong=await p.evaluate(()=>t.makeQuiz(t.loadWordData(),'test','wrong'));
 assert.equal(wrong.length,1);
 // A missing word row must be inserted, concurrent refreshes share one token.
 delete d.words.wrong;
 await p.evaluate(()=>{t.expire();return t.flushContinuous(true)});await idle(p);
 assert.equal(d.refreshes,1);assert.equal(d.words.wrong.length,1);
 // Rejected token stops retries without dropping local answers.
 d.invalid=true;
 await answer(p);
 await p.evaluate(()=>{t.expire();return t.flushContinuous(true)});await idle(p);
 await p.evaluate(()=>t.flushContinuous(true));await idle(p);
 assert.equal(d.refreshes,2);
 assert(await p.evaluate(()=>t.status().authNeedsLogin&&t.status().count===1));
 await p.evaluate(()=>{
  const key='word-farm.auth.v2',auth=JSON.parse(localStorage.getItem(key));
  auth.refresh_token='updated';localStorage.setItem(key,JSON.stringify(auth));
  return t.sync();
 });
 await idle(p);assert.equal(d.farm.state.reviewWords,2);
 await p.close();
 console.log('PASS smart pool, wrong-only strategy, initial vocabulary upload, refresh coalescing and recovery');
}

async function productionSync(browser){
 const d=fixture(12),s=d.farm.state;
 s.version=13;s.auto=false;s.daily[F.day()]={n:5000,r:0};
 for(const b of F.buildings)s.levels[b.id]=b.max;
 Object.assign(s.frontier.world,{open:true,camp:5,fish:80,auto:false});
 s.inventory.wood=55;s.inventory.flour=60;s.inventory.eggs=20;
 // Two clients have the same farm before a tick. Lose the acknowledgement for the first write.
 const a=await pageFor(browser,d,320),b=await pageFor(browser,d,1366);
 assert.equal(d.farm.state.version,F.VERSION);
 d.farm.revision++;
 d.farm.state.last=Date.now()-F.STEP-1000;
 d.farm.state.created=d.farm.state.last;
 const expected=F.load(d.farm.state);
 F.settle(expected);
 assert(expected.xp.fishery>0&&expected.xp.patisserie>0);
 d.drop='PATCH';
 const sync=async p=>{await p.evaluate(()=>t.sync());await idle(p)};
 await Promise.all([sync(a),sync(b)]);
 assert.equal(d.drop,null);
 await sync(a);await sync(b);
 const check=state=>{
  assert.equal(state.last,expected.last);
  assert.equal(state.totalSales,expected.totalSales);
  assert.equal(state.frontier.world.fish,expected.frontier.world.fish);
  assert.equal(state.xp.patisserie,expected.xp.patisserie);
 };
 check(d.farm.state);
 await a.tap('nav:first-of-type [data-tab="industry"]');
 d.drop='PATCH';await a.tap('[data-process="fishery"]');await idle(a);
 assert.equal(d.drop,null);
 await sync(a);await sync(b);
 const restored=await b.evaluate(()=>t.status().s);
 assert.deepEqual(restored.processing.paused,['fishery']);
 check(restored);
 await a.close();await b.close();
 console.log('PASS production shared tick, lost replies, deduplicated sales, fish and pause across two clients');
}

async function careSync(browser){
 const d=fixture(12),s=d.farm.state,f=s.frontier;
 s.version=14;delete f.care;
 s.inventory.wheat=8;f.done=['survey','hatchery'];f.pets.owned.rabbit=0;
 f.stock.essence=32;f.samples=100;f.mode='smart';
 f.training.configured=true;f.training.auto=false;
 f.commissions.configured=true;f.commissions.auto=true;
 const phone=await pageFor(browser,d,320),desktop=await pageFor(browser,d,1366);
 const sync=async p=>{await p.evaluate(()=>t.sync());await idle(p)};
 assert.equal(d.farm.state.version,F.VERSION);
 // Both clients observe the same elapsed 15-minute batch. One acknowledgement is lost.
 d.farm.revision++;
 d.farm.state.created=d.farm.state.last=Date.now()-F.STEP-1000;
 d.drop='PATCH';
 await Promise.all([sync(phone),sync(desktop)]);
 assert.equal(d.drop,null);
 await sync(phone);await sync(desktop);
 const check=x=>{
  assert.equal(x.pets.owned.rabbit,2);
  assert.equal(x.pets.xp,4);
  assert.equal(x.samples,56);
  assert.equal(x.stock.essence,28);
  assert.equal(x.commissions.count,1);
  assert.equal(x.training.auto,false);
 };
 check(d.farm.state.frontier);
 await phone.tap('#steward summary');
 const field=name=>'#stewardForm [name="'+name+'"]';
 assert(await phone.isChecked(field('feedAuto')));
 assert(!await phone.isChecked(field('trainingAuto')));
 assert.match(await phone.innerText('#careBudget'),/当前样本 56/);
 assert.match(await phone.innerText('#stewardDecision'),/距下次喂养/);
 assert(await phone.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 await phone.tap(field('feedAuto'));
 await phone.selectOption(field('trainingHours'),'6');
 await phone.fill(field('sampleReserve'),'8');
 await phone.selectOption(field('feedTarget'),'rabbit');
 d.drop='PATCH';
 await phone.tap('#stewardForm button[type=submit]');await idle(phone);
 assert.equal(d.drop,null);
 await sync(phone);await sync(desktop);
 const restored=await desktop.evaluate(()=>t.status().s.frontier);
 check(restored);
 assert.equal(restored.care.auto,false);
 assert.equal(restored.care.target,'rabbit');
 assert.equal(restored.care.reserve,8);
 assert.equal(restored.training.reserveHours,6);
 await desktop.reload();await idle(desktop);
 await desktop.tap('nav:first-of-type [data-tab="industry"]');
 await desktop.tap('#businessNav [data-tab="frontier"]');
 await desktop.tap('[data-area-link="pet"]');
 assert.match(await desktop.innerText('#petStatus'),/自动喂养已关闭/);
 await desktop.tap('#feedSettings');
 assert(!await desktop.isChecked(field('feedAuto')));
 assert.equal(await desktop.inputValue(field('sampleReserve')),'8');
 check(d.farm.state.frontier);
 await phone.close();await desktop.close();
 console.log('PASS two-device feeding and commission retry, mobile settings, explicit opt-out and desktop restore');
}

async function linksSync(browser){
 const d=fixture(12),s=d.farm.state;
 s.version=15;s.energy=77;s.auto=false;
 Object.assign(s.frontier.world,{open:true,auto:false,camp:5,fish:45});
 delete s.pond;delete s.energyAuto;delete s.payout;
 const a=await pageFor(browser,d,320),b=await pageFor(browser,d,1366);
 const sync=async p=>{await p.evaluate(()=>t.sync());await idle(p)};
 const state=p=>p.evaluate(()=>t.status().s);
 assert(!(await state(a)).energyAuto.enabled);
 await a.tap('nav:first-of-type [data-tab="industry"]');
 await a.tap('#businessNav [data-tab="rewards"]');
 d.drop='PATCH';await a.tap('#energyShop [data-item=harvest]');await idle(a);
 assert.equal(d.drop,null);
 await sync(a);await sync(b);
 assert.equal((await state(b)).energy,67);
 assert.equal((await state(b)).rewards.bag.harvest,1);
 await a.tap('#exchangePlan summary');
 await a.tap('#exchangeForm [name=enabled]');
 await a.fill('#exchangeForm [name=reserve]','68');
 await a.tap('#exchangeForm button');await idle(a);
 await a.tap('#businessNav [data-tab="frontier"]');
 for(const area of ['trip','tech','pet','train','order','trip']){
  await a.tap('[data-area-link='+area+']');
  assert(await a.isVisible('[data-area='+area+']'));
  assert(!await a.isVisible('[data-area]:not([data-area='+area+'])'));
  assert(await a.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 await a.tap('[data-link=pond]');
 await a.tap('[data-pond=keep][data-value="36"]');await idle(a);
 await a.tap('[data-pond=paused]');await idle(a);
 await sync(b);
 const updated=await state(b);
 assert.equal(updated.pond.keep,36);assert(updated.pond.paused);
 assert.equal(updated.energyAuto.reserve,68);assert(updated.energyAuto.enabled);
 // Both players clear the same stage. One acknowledgement is lost,
 // then the competing device explicitly selects its own conflicting snapshot.
 await a.evaluate(()=>t.finish());await b.evaluate(()=>t.finish());
 d.drop='PATCH';await sync(a);assert.equal(d.drop,null);
 await sync(a);await sync(b);
 assert(await b.evaluate(()=>!!t.status().advMeta.conflict));
 b.once('dialog',d=>d.accept());await b.evaluate(()=>t.advResolve(true));await idle(b);
 await sync(a);await sync(b);
 for(const x of [d.farm.state,await state(a),await state(b)]){
  assert.equal(x.gold,1264);assert.equal(x.inventory.wood,2);
  assert.equal(x.payout.story,1);assert.equal(x.adventure.state.storyProgress,1);
  assert.equal(x.rewards.bag.harvest,1);
 }
 await a.close();await b.close();
 console.log('PASS mobile navigation, shop and pond settings, lost receipts and conflicting first clear');
}

async function reading(browser){
 for(const [books,wrong] of [[true,true],[false,false],[true,false],[false,true]]){
  const d=fixture(12),p=await pageFor(browser,d);
  await p.evaluate(([b,w])=>t.flags(b,w),[books,wrong]);
  await p.tap('#wordTab');await p.tap('[data-study-pane=reader]');await p.tap('#rdSample');
  await p.selectOption('#rdBook','test');
  await p.fill('#rdTerm','measured');await p.press('#rdTerm','Enter');
  await p.waitForFunction(()=>document.querySelector('#rdEn').value==='measure');
  const progress=JSON.stringify(d.words.progress);
  d.offline=true;await p.tap('#rdAdd');await idle(p);
  const count=()=>p.evaluate(k=>JSON.parse(localStorage[k+'books']).books[0].entries.length,prefix);
  assert.equal(await count(),13);assert.equal(d.words.books[0].entries.length,12);
  await p.reload();await idle(p);assert.equal(await count(),13);
  d.offline=false;await p.evaluate(()=>t.wordCloudSync(true));await idle(p);
  assert.equal(d.words.books[0].entries.length,books?13:12);
  assert.equal(JSON.stringify(d.words.progress),progress);
  assert(!JSON.stringify(d.words).includes('Heat Transfer and Scale'));
  await p.tap('#wordTab');await p.tap('[data-study-pane=reader]');await p.tap('#rdSample');
  assert.equal(await p.inputValue('#rdBook'),'test');
  await p.evaluate(()=>t.switchUser('second'));
  assert.equal(await p.locator('#rdPage').count(),0);
  assert.equal(await p.evaluate(()=>t.loadWordData().books.length),0);
  await p.close();
  console.log('PASS reader offline/reconnect, account reset; books/wrong',books,wrong);
 }
}

async function lakeSync(browser){
 const d=fixture(12);d.farm.state.frontier.world.open=true;
 const a=await pageFor(browser,d,390);
 await a.tap('#lakeHome');
 await a.waitForSelector('#lakeArt',{state:'visible'});
 await idle(a);
 d.offline=true;
 await answer(a,12);
 await a.tap('#quizExit');await idle(a);
 assert.equal(d.farm.state.fishing.count,0);
 await a.reload();await idle(a);
 d.offline=false;
 const flush=async p=>{await p.evaluate(()=>t.flushContinuous(true));await idle(p)};
 await flush(a);
 assert.equal(d.farm.state.fishing.count,1);
 assert.equal(d.farm.state.reviewWords,12);
 const b=await pageFor(browser,d,1366);
 await b.click('#lakeHome');await idle(b);
 assert.match(await b.textContent('#lakeNotice'),/金币/);
 await answer(b,6);await answer(b,6);await flush(b);
 assert.equal(d.farm.state.fishing.count,2);
 await flush(a);assert.equal(d.farm.state.fishing.count,2);
 assert.equal(d.farm.state.reviewWords,24);
 await b.evaluate(()=>t.switchUser('second'));
 assert.equal(await b.locator('#challengeDialog[open]').count(),0);
 assert.equal(await b.locator('#lakeHome.active').count(),0);
 await a.close();await b.close();
 console.log('PASS offline fishing, recovery, second client, no replay, switch user');
}

async function forestSync(browser){
 const d=fixture(12);d.farm.state.frontier.visits.forest=1;
 const a=await pageFor(browser,d,390),b=await pageFor(browser,d,1366);
 for(const p of [a,b]){await p.tap('#forestHome');await idle(p)}
 d.offline=true;
 for(const p of [a,b]){await answer(p,6);await p.tap('#quizExit');await idle(p)}
 assert.equal(d.farm.state.garden.count,0);
 const flush=async p=>{await p.evaluate(()=>t.flushContinuous(true));await idle(p)};
 d.offline=false;
 await Promise.all([flush(a),flush(b)]);
 assert.equal(d.farm.state.garden.count,1);assert.equal(d.farm.state.reviewWords,12);
 await a.tap('#forestHome');await idle(a);d.drop='PATCH';
 await answer(a,12);await idle(a);await a.tap('#quizExit');await idle(a);
 await flush(a);await flush(b);
 assert.equal(d.drop,null);assert.equal(d.farm.state.reviewWords,24);
 assert.match(await a.textContent('#receiptRegions'),/已确认/);assert.doesNotMatch(await a.textContent('#receiptRegions'),/待核对/);
 assert.equal(d.farm.state.garden.count,2);assert.equal(d.farm.state.fishing.count,0);
 await a.evaluate(()=>t.switchUser('second'));
 assert.equal(await a.locator('#forestHome.active').count(),0);
 await a.close();await b.close();
 console.log('PASS forest retry, concurrent clients, lost ACK, switch user. Conflicts',d.conflicts);
}

async function chain(browser,width){
 const d=fixture(12),f=d.farm.state.frontier,pc=width===1366;
 f.serial=5;f.loot=(pc?[4,2,5,1,3]:width===320?[2,1]:[1]).map(serial=>({id:'forest',serial,state:'invite'}));
 if(pc)d.farm.state.challenge.randomSerial=d.farm.state.challenge.randomPending=1;
 const p=await pageFor(browser,d,width);
 const key=k=>p.keyboard.press(k);
 await key('Enter');
 const count=pc?6:width===320?2:1;
 for(let i=1;i<=count;i++){
  await p.waitForSelector('#challengeDialog[data-phase=question]',{timeout:6000});
  for(let j=0;j<10;j++){
   await key('1');if(i===1&&j===9&&width===320)d.offline=true;
   await key('Enter');
  }
  if(pc&&i===1){await key('Enter');await key('Enter')}
  else{
   await p.waitForSelector('#challengeDialog[data-phase=result] #quizNext:enabled');
   if(width===320&&i===1){
    assert.match(await p.textContent('#quizNext'),/重试/);d.offline=false;
    await p.tap('#quizNext');await idle(p);
   }
   if(i===count){
    assert.match(await p.textContent('#quizFeedback'),/本轮奖励已完成/);
    if(width===390)await key('Escape');else await key('Enter');
   }else if(pc)await key('Enter');else await p.tap('#quizNext');
  }
  await idle(p);
  assert.equal(d.farm.state.challenge.rounds,i);
  assert(!d.farm.state.frontier.loot.some(x=>x.serial<=i));
 }
 await p.waitForSelector('#studyReceipt');
 assert.equal(await p.locator('#segments details').count(),count);
 if(pc)await p.locator('#studyReceipt').screenshot({path:'docs/screens/chain-1366.png'});
 assert.match(await p.innerText('#receiptLearning'),new RegExp('已完成 '+count+' 段'));
 assert.equal(d.farm.state.reviewWords,count*10);
 await key('Enter');assert(await p.isVisible('#quizSyncRow'));
 await p.close();console.log('PASS chain',width,count);
}

function metalFixture(){
 const d=fixture(12),s=d.farm.state;
 s.version=19;s.auto=false;s.inventory.plank=4;s.frontier.done=['survey','camp','tools'];s.frontier.pets.owned={fox:24,owl:24};
 Object.assign(s.smith,{mine:1,forge:true,ore:8,target:'bow',auto:false,blue:['forest']});
 return d;
}
async function forgeSync(browser){
 const d=metalFixture(),a=await pageFor(browser,d,390),b=await pageFor(browser,d,1366);
 for(const p of [a,b])await p.tap('nav.tabs:first-of-type [data-tab="industry"]');
 d.drop='PATCH';await a.tap('#smithStart');await idle(a);
 assert.equal(d.drop,null);
 await b.tap('#smithStart');await idle(b);
 await a.evaluate(()=>t.sync());await idle(a);
 const v=d.farm.state.smith;
 assert.equal(v.planks,2);assert.equal(v.ore,0);assert.equal(v.job.id,'bow');
 d.farm.state.last-=4*3600000;d.farm.state.created-=4*3600000;d.farm.revision++;
 await Promise.all([a,b].map(p=>p.evaluate(()=>t.sync())));
 for(const p of [a,b]){await idle(p);await p.evaluate(()=>t.advSync(true));await idle(p)}
 assert.equal(d.farm.state.smith.made.bow,1);
 assert.equal(d.farm.state.adventure.state.kit.stacks.bow[0],1);
 await a.close();await b.close();
 console.log('PASS forge, lost PATCH, two clients, exactly one bow');
}
async function roleUI(browser,width){
 const d=metalFixture(),s=d.farm.state;
 s.smith.made.bow=1;
 const p=await pageFor(browser,d,width);
 await p.tap('#advHome');await idle(p);await p.tap('#role summary');
 await p.selectOption('#schoolChoice','3');await idle(p);
 await p.tap('[data-lock="0"]');await idle(p);
 assert.equal(d.farm.state.adventure.state.kit.lock[0],true);
 assert.equal(d.farm.state.adventure.state.kit.worn[0],'bow');
 const fits=()=>p.evaluate(()=>['advLobby','role','loadout','smithy'].every(id=>{
  const el=document.getElementById(id);return el.scrollWidth<=el.clientWidth+1;
 }));
 assert(await fits(),'role '+width);
 await p.locator('#role').evaluate(el=>el.scrollIntoView());
 await p.screenshot({path:'docs/screens/role-'+width+'.png'});
 await p.tap('#toForge');assert(await fits(),'forge '+width);
 await p.screenshot({path:'docs/screens/forge-'+width+'.png'});
 await p.tap('nav.tabs:first-of-type [data-tab="home"]');
 await p.tap('#homeChallengeStart');await idle(p);
 await answer(p,8);await p.evaluate(()=>t.scene());await p.waitForTimeout(700);
 await p.screenshot({path:'docs/screens/hero-'+width+'.png'});
 if(width===1366){
  const c=await p.context().newCDPSession(p);
  const heap=async()=>{await c.send('HeapProfiler.collectGarbage');return (await c.send('Runtime.getHeapUsage')).usedSize};
  const memory=[await heap()];
  if(process.env.IDLE){
   await p.waitForTimeout(60000);
   console.log('idle 60s JS bytes',memory[0],await heap());
  }
  for(let i=0;i<3;i++){
   await p.evaluate(()=>{for(let j=0;j<1200;j++)window.t.finish()});
   await idle(p);memory.push(await heap());
  }
  console.log('simulated battles JS bytes',memory);
 }
 await p.close();console.log('PASS role, forge, battle',width);
}

async function chainEscape(browser){
 const d=fixture(12),s=d.farm.state;
 s.frontier.serial=2;s.frontier.loot=[2,1].map(serial=>({id:'forest',serial,state:'invite'}));
 const p=await pageFor(browser,d,1366);
 await p.keyboard.press('Enter');await idle(p);
 await p.evaluate(()=>{
  for(const flags of [{repeat:true},{isComposing:true},{ctrlKey:true}]){
   document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true,...flags}));
  }
 });
 assert.equal(await p.textContent('#quizFeedback'),'');
 d.delay=140;
 await answer(p,10);await p.keyboard.press('Enter');await p.keyboard.press('Escape');
 await idle(p);
 assert.equal(await p.isVisible('#challengeDialog'),false);
 assert.equal(d.farm.state.challenge.rounds,1);
 await p.focus('#receiptDismiss');await p.keyboard.press('Enter');
 assert(!await p.isVisible('#studyReceipt'));assert(!await p.isVisible('#challengeDialog'));
 await p.close();console.log('PASS escape while saving, repeat/IME and dismiss');
}

async function greenSync(browser){
 const d=metalFixture(),s=d.farm.state;
 s.version=21;s.smith.forge=false;s.smith.ore=48;s.processing.keep=2;
 const v=s.village;v.done=[s.last,s.last,s.last];v.tasks={0:{town:2,bread:6}};v.track=0;
 v.submit=v.take=v.trade=false;
 const a=await pageFor(browser,d,390),b=await pageFor(browser,d,1366);
 for(const p of [a,b])await p.click('#panorama [data-jump29=greenTown]');
 d.drop='PATCH';await a.tap('[data-do29=swap]');await idle(a);assert.equal(d.drop,null);
 await b.tap('[data-do29=swap]');await idle(b);await a.evaluate(()=>t.sync());await idle(a);
 assert.equal(d.farm.state.smith.ore,40);assert.equal(d.farm.state.inventory.plank,6);
 const before=d.farm.state.gold;
 await Promise.all([a,b].map(p=>p.click('[data-do29=finish]')));
 await Promise.all([a,b].map(idle));
 assert.equal(d.farm.state.village.rep,1);assert.equal(d.farm.state.gold,before+100);
 await a.evaluate(()=>t.sync());await idle(a);
 await a.click('#back29');await a.click('#advHome');await idle(a);
 await a.click('#role summary');await a.selectOption('#wishId','bow');await a.click('[data-wish=target]');await idle(a);
 await b.evaluate(()=>t.sync());await idle(b);
 assert.equal(d.farm.state.village.hero.wish.id,'bow');
 assert.equal(d.farm.state.adventure.state.kit.path.wish.id,'bow');
 await a.close();await b.close();
 // A saved 79/80 bow with its sole missing copy payable in fragments.
 const remote=d.farm.state.adventure,k=remote.state.kit;
 k.stacks.bow=[1,1,3,4,0];k.path.shards=4;k.path.stage=3;
 remote.rev++;remote.commit='fixture79';d.farm.revision++;
 const c=await pageFor(browser,d,390);
 await c.click('#advHome');await idle(c);await c.click('#role summary');
 d.drop='PATCH';await c.click('[data-wish=fill]');await idle(c);
 assert.equal(d.drop,null);
 await c.evaluate(()=>t.advSync(true));await idle(c);
 await c.close();
 const other=await pageFor(browser,d,1366);
 await other.evaluate(()=>t.advSync(true));await idle(other);
 const saved=d.farm.state.adventure.state.kit;
 assert.deepEqual(saved.stacks.bow,[0,0,0,0,1]);assert.equal(saved.path.shards,0);
 assert.equal(saved.path.wish.complete,true);await other.close();
 console.log('PASS lost PATCH (market, 79/80), concurrent guild payout, wish mirror');
}

async function wetSync(browser){
 const d=fixture(12),s=d.farm.state;
 s.version=23;s.frontier.done=F.tech.map(x=>x.id);s.frontier.world.open=true;s.frontier.world.trips=12;s.frontier.pets.owned.fox=0;
 s.auto=false;s.gold=1500;
 const a=await pageFor(browser,d,390),b=await pageFor(browser,d,1366);
 for(const p of [a,b]){await p.tap('#wetHome');await idle(p)}
 d.offline=true;
 for(const p of [a,b]){await answer(p,6);await p.tap('#quizExit');await idle(p)}
 assert.equal(d.farm.state.wet.tiles[0],0);
 const flush=async p=>{await p.evaluate(()=>t.flushContinuous(true));await idle(p)};
 d.offline=false;
 await Promise.all([flush(a),flush(b)]);
 assert.equal(d.farm.state.reviewWords,12);assert.equal(d.farm.state.wet.tiles[0],1);
 await a.close();await b.close();
 const c=await pageFor(browser,d,390);const gold=d.farm.state.gold;
 d.drop='PATCH';await c.evaluate(()=>t.deal());await idle(c);assert.equal(d.drop,null);
 await c.evaluate(()=>t.advSync(true));await idle(c);
 assert.equal(d.farm.state.wet.purchases[1],1);assert.equal(d.farm.state.gold,gold-500);
 await c.close();
 const e=await pageFor(browser,d,1366);await e.evaluate(()=>t.advSync(true));await idle(e);
 assert.equal((await e.evaluate(()=>t.status())).adv.kit.path.road.bought[1],1);
 await e.close();console.log('PASS wet offline, parallel sync, lost merchant PATCH and device change');
}

const fs=require('fs'),assert=require('node:assert/strict'),{chromium}=require('playwright');
const boot='wordInit();cloudUI();pendingUI();render();';
const html=fs.readFileSync('index.html','utf8').replace(boot,`
window.mapTest={state:()=>[mapFrame,mapTimer,s.gold],stage(n){
 skyTime=()=>n;
 if(n){
  for(const b of F.buildings)s.levels[b.id]=b.max;
  Object.assign(s.smith,{mine:2,ore:n===1?48:24,forge:true,job:n===2?{id:'blade',left:3}:null});
  s.frontier.world.open=true;s.frontier.done=F.tech.map(x=>x.id);
  s.frontier.seeds.herb=s.frontier.seeds.tea=true;s.frontier.mode='smart';
  s.frontier.pets.owned.fox=2;
  for(let i=0;i<6;i++)F.regionStep(s,{area:'forest',correct:true});
  s.inventory.wheat=120;s.inventory.wood=180;
  const v=s.village;v.done=[1,1,n===2?1:0];v.works[2]={gold:450};v.rep=30;
 }
 render();
},follow(){
 const v=s.village;v.follow=true;v.take=v.submit=false;v.tasks={1:{tree:10,essence:5,seed:2}};v.track=1;
 const prev=lakeMode;followStep(); const ok=forestMode;
 s.garden.steps=10;F.regionStep(s,{area:'forest',correct:true});followStep();
 return [ok,v.tasks[1].seed,lakeMode===prev];
}};
`+boot);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
 try{
 for(const width of [320,390,1366]){
  const p=await b.newPage({viewport:{width,height:900},hasTouch:width<700,isMobile:width<700,serviceWorkers:'block'});
  const errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,350))});
  p.setDefaultTimeout(30000);
  await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({body:html,contentType:'text/html;charset=utf-8'}):r.fulfill({status:204}));
  await p.addInitScript(()=>{window.setInterval=()=>0;localStorage.setItem('wf-map29','still')});
  await p.goto('http://localhost/');
  const stage=n=>p.evaluate(n=>mapTest.stage(n),n);
  await stage(0);
  const shot=async name=>{
   const node=p.locator('#panorama');await node.scrollIntoViewIfNeeded();await p.waitForTimeout(130);
   await node.screenshot({path:'docs/screens/green-'+width+'-'+name+'.png'});
  };
  if(width===1366)await shot('day');
  await stage(1);
  if(width===1366)await shot('dusk');
  const mine=p.locator('#zones29 button').nth(2);
  if(width===1366)await mine.press('Enter');else await mine.tap();
  assert.match(await p.innerText('#mapInfo'),/矿仓已满/);
  await stage(2);assert.match(await p.innerText('#mapInfo'),/还需 3 小时/);
  assert.deepEqual(await p.evaluate(()=>mapTest.follow()),[true,3,true]);
  await shot('night');
  console.log(width,await p.evaluate(()=>[document.body.scrollWidth,document.querySelector('#zones29 button:last-child').offsetHeight]));
  await p.click('#mapInfo [data-jump29=smithy]');await p.click('#back29');
  await p.click('#panorama [data-jump29=greenTown]');
  await p.selectOption('[data-change29=plan]','2');
  await p.click('#back29');
  await p.click('#report29 summary');
  await p.click('#report29 summary');
  if(width===1366){
   const c=await p.context().newCDPSession(p);
   async function mem(){await c.send('HeapProfiler.collectGarbage');const h=await c.send('Runtime.getHeapUsage');console.log(h.usedSize,h.embedderHeapUsedSize,(await c.send('Memory.getDOMCounters')).nodes,await p.evaluate(()=>mapTest.state()))}
   await mem();await p.selectOption('#mapStyle','live');await p.waitForTimeout(2000);await mem();
   await p.evaluate(()=>{for(let i=0;i<50;i++){document.querySelector('[data-tab=industry]').click();document.querySelector('[data-tab=home]').click()}});
   await p.locator('#panorama').scrollIntoViewIfNeeded();await p.waitForTimeout(500);await mem();
   if(process.env.SOAK){await p.waitForTimeout(60000);await mem()}
   await p.click('[data-tab=industry]');const frame=await p.evaluate(()=>mapTest.state()[0]);await p.waitForTimeout(900);
   assert.equal(await p.evaluate(()=>mapTest.state()[0]),frame);
   await p.click('[data-tab=home]');await p.selectOption('#mapStyle','off');await mem();
  }
  assert.deepEqual(errors,[]);await p.close();
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

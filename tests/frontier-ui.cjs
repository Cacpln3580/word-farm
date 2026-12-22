const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
const F=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const key='word-farm.save.v1',advKey='word-farm.words.v1.local.adventure.v3.state';
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)});
 try{
 for(const [width,height] of [[320,568],[390,844],[1366,900]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:width<700,hasTouch:true,serviceWorkers:'block'});
  p.setDefaultTimeout(5000);
  p.on('pageerror',e=>{throw e});
  await p.route('**/*',r=>r.request().resourceType()==='document'?r.fulfill({contentType:'text/html; charset=utf-8',body:html}):r.fulfill({status:204}));
  const s=F.fresh();
  s.tutorialSeen=true;s.daily[F.day()]={n:2500,r:0};s.gold=4000;s.inventory.wood=55;
  s.energy=377.8;s.town.levels.library=5;
  const f=s.frontier;
  f.mode='smart';f.done=F.tech.map(t=>t.id);f.samples=72;f.pets.eggs=['rabbit'];
  f.training.auto=true;f.training.configured=true;
  Object.assign(f.world,{open:true,camp:5,fish:50,auto:false});
  await p.addInitScript(([k,v,ak])=>{
   if(!localStorage[k]){
    localStorage[k]=JSON.stringify(v);
    localStorage['word-farm.words.v1.local.prefs']=JSON.stringify({enabled:true,source:'starter'});
    localStorage[ak]=JSON.stringify({state:{v:3,storyProgress:1,stage:1,farm:{story:0,runs:1,paid:0}}});
   }
  },[key,s,advKey]);
  await p.goto('http://localhost:3333/');
  const saved=()=>p.evaluate(k=>JSON.parse(localStorage[k]),key);
  assert.equal((await saved()).gold,4034);
  await p.reload();assert.equal((await saved()).gold,4034);
  assert.match(await p.innerText('#boostTime'),/基础生产/);
  await p.tap('#homeTrainingLink');
  assert(await p.isVisible('#trainingPanel'));
  assert.match(await p.innerText('#frontierNext'),/积攒/);
  for(const area of ['trip','tech','pet','train','order','trip']){
   const b='[data-area-link='+area+']';
   if(width>700)await p.press(b,'Enter');else await p.tap(b);
   assert(await p.isVisible('[data-area='+area+']'));
   assert(!await p.isVisible('[data-area]:not([data-area='+area+'])'));
   assert(!/undefined|NaN/.test(await p.innerText('#frontier')));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   if(process.env.SNAPSHOT&&area==='trip')await p.locator('#frontierDesk').screenshot({path:process.env.SNAPSHOT+width+'.png'});
  }
  await p.tap('[data-link=pond]');
  await p.tap('[data-pond=upgrade]');
  assert.equal((await saved()).pond.level,2);
  await p.tap('[data-pond=choice][data-value=commonCarp]');
  await p.tap('[data-pond=paused]');
  await p.reload();await p.tap('#worldLink');
  assert(await p.isVisible('#worldMain'));
  await p.tap('[data-link=pond]');
  assert.equal((await saved()).pond.choice,'commonCarp');
  assert.equal(await p.innerText('[data-pond=paused]'),'继续养殖');
  await p.tap('#businessNav [data-tab=rewards]');
  await p.tap('#energyShop [data-item=harvest]');
  assert.equal((await saved()).rewards.bag.harvest,1);
  await p.close();
  console.log('PASS',width,'unified exploration, direct links, saved pond, local adventure journal and energy shop');
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

// Run from the repository root with node tests/production.cjs
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
const F=vm.runInNewContext(source+'\nWF',{structuredClone});
const start=Date.UTC(2026,0,1),day=86400000;
const ids=F.processors.map(b=>b.id);
const close=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
function mature(){
 const s=F.fresh(start);
 F.addStudy(s,F.day(start),5000,0,start);
 s.auto=false;s.town.auto=false;
 for(const b of F.buildings)s.levels[b.id]=b.max;
 Object.assign(s.inventory,{wood:55,flour:60,eggs:20});
 Object.assign(s.frontier.world,{open:true,auto:false,fish:50,camp:1});
 return s;
}
{
 // Historical eight-building format. New milestones must not gate old collections or town.
 const old=mature();old.version=13;delete old.processing;
 for(const b of F.processors){
  delete old.levels[b.id];delete old.xp[b.id];delete old.inventory[Object.keys(b.output)[0]];
 }
 const s=F.load(old,start);
 assert.equal(s.version,F.VERSION);
 for(const id of ids)assert.equal(s.levels[id],0);
 s.auto=s.town.auto=true;s.gold=3800;
 F.settle(s,start+F.STEP);
 assert(s.collections.includes('all')&&s.collections.includes('max'));
 assert(s.town.spent>0);assert.equal(s.levels.jamShop,0);
 assert.equal(F.load(s,s.last).study,10000);
 assert.throws(()=>F.load({...old,version:99},start));
}
{
 const s=mature();
 s.gemAuto.enabled=true;s.rewards.bag.energy=1;
 s.frontier.pets.owned.fox=0;s.inventory.apple=4;
 s.buffs.harvest={start,end:start+F.STEP};
 const before=JSON.stringify(s),preview=F.preview(s);
 assert.equal(JSON.stringify(s),before);
 const r=F.settle(s,start+F.STEP);
 assert.deepEqual(preview,r.produced);
 for(const k of ['jam','plank','dessert','driedFish'])assert(r.produced[k]>0);
 close(s.frontier.world.fish,50-r.produced.driedFish);
 close(s.inventory.apple,4);close(s.inventory.wood,55);
 close(s.inventory.eggs,20);close(s.inventory.flour,60);
 const next=F.load(JSON.parse(JSON.stringify(s)),s.last);
 close(next.frontier.world.fish,s.frontier.world.fish);
 close(next.inventory.dessert,s.inventory.dessert);
 assert.equal(F.settle(next,s.last).sold,0);
}
{
 const s=mature(),world=s.frontier.world;
 world.fish=F.lakeUpgradeCost(s).fish;
 s.levels.forest=0;
 F.rewardAction(s,{kind:'processing',facility:'jamShop',enabled:false},start);
 F.rewardAction(s,{kind:'processing',keep:10},start);
 let r=F.settle(s,start+F.STEP);
 assert(!r.produced.plank&&!r.produced.driedFish&&!r.produced.dessert&&r.produced.bread>0);
 const next=F.load(s,s.last);
 assert.equal(next.processing.keep,10);assert(next.processing.paused.includes('jamShop'));
 next.frontier.world.fish+=2;next.inventory.wood+=2;
 F.rewardAction(next,{kind:'processing',facility:'jamShop',enabled:true},next.last);
 r=F.settle(next,next.last+F.STEP);
 assert(r.produced.driedFish&&r.produced.plank&&r.produced.dessert);
 assert(next.frontier.world.fish>=24);
 assert.throws(()=>F.rewardAction(next,{kind:'processing',facility:'field',enabled:false}));
}
{
 const s=mature();s.processing.keep=0;
 const raw=structuredClone(s);
 raw.processing.paused=[...ids];
 const baseline=F.settle(raw,start+F.STEP);
 const r=F.settle(s,start+F.STEP);
 const {jam,plank,driedFish,dessert}=r.produced;
 // One sale per output, substituting the input's sale value. Some jam remains for dessert.
 const extra=2*jam+plank+4*driedFish+(17-3.2-2.5-3.5-5)*dessert-10*s.inventory.jam;
 close(r.sold-baseline.sold,extra);close(r.sold,s.totalSales);
 close(s.inventory.jam,jam-.5*dessert);
 close(s.gold,65+r.sold);
}
{
 const s=mature();s.frontier.world.open=false;s.frontier.done=['survey','camp','routes'];
 s.frontier.world.fish=0;s.levels.fishery=s.levels.sawmill=0;s.auto=true;
 assert(!F.priority(s).some(b=>b.id==='fishery'));
 const wood=F.processors.find(b=>b.id==='sawmill');
 assert.equal(F.buildTarget(s,wood).gold,wood.base+20);
 s.frontier.world.auto=true;s.frontier.visits.forest=18;
 const target=F.buildTarget(s,wood);
 assert(target.gold>=wood.base+1520&&target.wood>=wood.wood+30);
 s.gold=wood.base+20;F.settle(s,start+F.STEP);
 assert.equal(s.levels.sawmill,0);
 const t=mature();t.frontier.done=['survey'];t.frontier.queue=['camp'];t.levels.sawmill=0;
 assert(F.buildTarget(t,wood).wood>=wood.wood+15);
}
{
 const s=mature(),offline=structuredClone(s);
 F.settle(offline,start+30*day);
 for(let i=1;i<=30;i++)F.settle(s,start+i*day);
 assert.equal(JSON.stringify(s),JSON.stringify(offline));
 assert.equal(F.settle(s,start+400*day).hours,370*24);
 assert(Number.isFinite(s.gold)&&s.inventory.wood>=55);
}
console.log('PASS old collections, town, previews, protected inputs, pause, recovery, single sale and long offline settlement');
function simulate(words,enabled){
 const s=F.fresh(start),rows=[],totals={};
 F.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},start);
 if(!enabled)s.processing.paused=[...ids];
 for(let i=0;i<90;i++){
  const t=start+i*day;
  F.addStudy(s,F.day(t),words/2,words/2,t);
  const r=F.settle(s,t+day);
  for(const [k,v] of Object.entries(r.produced))totals[k]=(totals[k]||0)+v;
  for(const v of [s.gold,s.frontier.world.fish,...Object.values(s.inventory)])assert(Number.isFinite(v)&&v>=0);
  if([7,30,90].includes(i+1))rows.push({words,day:i+1,study:s.study,levels:ids.map(id=>s.levels[id]).join(''),town:Object.values(s.town.levels).reduce((a,b)=>a+b),camp:s.frontier.world.camp,tech:s.frontier.done.length,sales:Math.round(s.totalSales),output:['jam','plank','driedFish','dessert'].map(k=>Math.round(totals[k]||0)).join('/')});
 }
 return rows;
}
const rows=[];
for(const n of [20,100,300]){
 const base=simulate(n,false),expanded=simulate(n,true);
 assert.equal(expanded[2].levels,n===20?'1100':'3333');
 expanded.forEach((r,i)=>{
  assert(r.sales<=base[i].sales*1.10);
  assert(r.town>=base[i].town-1&&r.camp>=base[i].camp);
 });
 expanded.forEach((r,i)=>rows.push({...r,baseSales:base[i].sales,baseTown:base[i].town,baseCamp:base[i].camp}));
}
console.table(rows);

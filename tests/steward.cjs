// Run from the repository root with node tests/steward.cjs
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=require('node:fs').readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
const F=vm.runInNewContext(source+'\nWF',{structuredClone});
const start=Date.UTC(2026,0,1),hour=3600000;
{
 const s=F.fresh(start),f=s.frontier;
 f.done=['survey','crops'];f.training.priority='crop';
 s.energy=F.trainingReserve(s)+100;
 const d=F.trainingDecision(s);
 assert.equal(d.item.kind,'nature');assert(d.ready);
 F.rewardAction(s,{kind:'trainingAuto',enabled:true},start);
 assert.equal(f.training.kind,'nature');assert.equal(s.energy,F.trainingReserve(s));
}
{
 const s=F.fresh(start),f=s.frontier;
 f.mode='smart';f.done=['survey','hatchery'];f.pets.eggs=['rabbit','fox'];
 f.samples=24;s.inventory.wheat=8;
 assert(F.hatchEnabled(s)&&F.commissionEnabled(s));
 F.settle(s,start+F.STEP);
 assert.equal(f.pets.hatch.id,'rabbit');assert.equal(f.samples,12);
 F.settle(s,start+13*hour);
 assert.equal(f.samples,0);assert.equal(f.pets.hatch,null);
 assert.deepEqual(Object.keys(f.pets.owned),['rabbit','fox']);
 for(const kind of ['hatchAuto','commissionAuto'])F.rewardAction(s,{kind,enabled:false},s.last);
 const reloaded=F.load(s,s.last);
 assert(!F.hatchEnabled(reloaded)&&!F.commissionEnabled(reloaded));
}
{
 const s=F.fresh(start),f=s.frontier;
 f.done=['survey'];f.stock.essence=40;f.samples=100;
 F.rewardAction(s,{kind:'commissionAuto',enabled:true},start);
 assert.equal(f.commissions.count,1);assert.equal(f.samples,64);
 F.settle(s,start+hour);assert.equal(f.commissions.count,1);
 F.settle(s,start+24*hour);assert.equal(f.commissions.count,2);
 f.samples=56;f.queue=['camp'];
 assert(!F.commissionDecision(s,F.orders[0],start+48*hour).ready);
}
console.log('PASS training fallback, consecutive hatch, reserves, opt-out and daily commissions');

const day=24*hour;
const strategy={kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true};
function careFarm(){
 const s=F.fresh(start),f=s.frontier;
 s.auto=false;s.inventory.wheat=8;
 f.done=['survey','hatchery'];f.pets.owned.rabbit=0;
 f.care.auto=true;f.stock.essence=60;
 return s;
}
{
 const s=careFarm(),f=s.frontier;
 f.samples=27;
 assert.match(F.feedDecision(s,start).reason,/用 8 留 20，缺 1/);
 F.settle(s,start+F.STEP);assert.equal(f.pets.xp,0);
 f.samples=28;
 F.settle(s,start+2*F.STEP);
 assert.equal(f.samples,20);assert.equal(f.pets.xp,4);assert.equal(f.pets.owned.rabbit,2);
 f.samples=100;
 const next=F.load(s,s.last);
 F.settle(next,s.last+day-F.STEP);assert.equal(next.frontier.pets.xp,4);
 F.settle(next,s.last+day);assert.equal(next.frontier.pets.xp,8);
 assert.equal(next.frontier.samples,92);
 F.rewardAction(next,{kind:'petTrain',item:'rabbit'},next.last);
 assert.equal(next.frontier.samples,84);
}
{
 const s=careFarm(),f=s.frontier;
 f.samples=120;f.pets.owned.fox=2;f.pets.equipped='fox';
 assert.equal(F.feedDecision(s,start).pet.id,'rabbit','missing apples must not block another pet');
 f.care.target='fox';
 assert.match(F.feedDecision(s,start).reason,/苹果.*缺 2/);
 f.care.target='owl';assert.match(F.feedDecision(s,start).reason,/等待孵化/);
 f.care.target='rabbit';f.pets.owned.rabbit=24;f.pets.xp=64;
 assert.match(F.feedDecision(s,start).reason,/已满/);
 F.settle(s,start+F.STEP);assert.equal(f.samples,120);
 assert.throws(()=>F.rewardAction(s,{...strategy,sampleReserve:-1},s.last));
 assert.throws(()=>F.rewardAction(s,{...strategy,feedTarget:'invalid'},s.last));
}
{
 const s=careFarm(),f=s.frontier;
 f.commissions.auto=true;f.training.auto=true;
 f.samples=56;f.care.auto=false;
 // With 36 spendable, a 30-sample job and a 36-sample commission are both
 // eligible but cannot both run. Restore the save between rounds.
 let next=s;
 for(let i=0;i<6;i++){
  const now=start+F.STEP+i*day;
  next.frontier.samples=56;
  F.settle(next,now);
  assert.equal(next.frontier.commissions.count,Math.floor((i+1)/2));
  assert.equal(next.frontier.samples,i%2===0?26:20);
  assert.equal(F.settle(next,now).hours,0);
  next=F.load(next,now);
 }
 assert.equal(next.frontier.training.counts.pet,3);
}
{
 const s=careFarm(),f=s.frontier;
 f.commissions.auto=true;f.samples=56;
 F.settle(s,start+F.STEP);
 assert.equal(f.pets.xp,4);assert.equal(f.commissions.count,0);
 f.samples=56;F.settle(s,s.last+F.STEP);
 assert.equal(f.commissions.count,1);
 // No hold for locked hatchery or active/finished training, no charging the same order twice.
 f.done=['survey'];f.pets.eggs=['fox'];f.pets.auto=true;
 assert.equal(F.careBudget(s).samples,20);
 f.done.push('hatchery');assert.equal(F.careBudget(s).samples,32);
 f.queue=['camp'];assert.equal(F.careBudget(s).samples,44);
 f.done.push('camp','routes');f.queue=[];s.study=2000;
 assert.equal(F.careBudget(s).samples,32); // no map or automation
 f.visits.forest=18;f.world.auto=false;assert.equal(F.careBudget(s).samples,32);
 f.world.auto=true;
 assert.equal(F.careBudget(s).samples,32);
 s.gold=1600;s.inventory.wood=35;f.autoExplore=f.autoClaim=true;
 assert.equal(F.careBudget(s).samples,150);
 assert.match(F.commissionDecision(s,F.orders[0],s.last).reason,/今日已完成/);
 assert.match(F.commissionDecision(s,F.orders[2],s.last).reason,/精细加工/);
}
{
 const old=careFarm(),f=old.frontier;
 old.version=14;delete f.care;
 f.mode='smart';f.pets.auto=false;
 f.training.configured=f.commissions.configured=true;
 f.training.auto=f.commissions.auto=false;
 const s=F.load(old,start);
 assert(!s.frontier.training.auto&&!F.commissionEnabled(s)&&!F.hatchEnabled(s));
 assert(F.feedEnabled(s));assert.equal(s.frontier.care.reserve,20);
 F.rewardAction(s,{...strategy,feedAuto:false,feedTarget:'rabbit',sampleReserve:0,trainingHours:6},start);
 const next=F.load(s,start);
 assert(!F.feedEnabled(next)&&!next.frontier.training.auto&&!F.commissionEnabled(next));
 assert.equal(next.frontier.care.reserve,0);assert.equal(next.frontier.training.reserveHours,6);
 next.frontier.samples=30;
 assert(!F.slowReady(next,'pet','rabbit')); // smart research still protects 12 for camp
 next.frontier.samples+=12;
 assert(F.slowReady(next,'pet','rabbit'));
 F.rewardAction(next,{kind:'trainingStart',activity:'pet',target:'rabbit',slow:true},start);
 F.settle(next,start+day);assert.equal(next.frontier.pets.xp,4);
}
{
 const s=careFarm(),f=s.frontier;
 f.samples=5000;f.commissions.auto=true;f.training.auto=true;
 const copy=structuredClone(s);
 F.settle(s,start+60*day);
 for(let i=1;i<=60;i++)F.settle(copy,start+i*day);
 assert.equal(JSON.stringify(s),JSON.stringify(copy));
 assert.equal(f.pets.xp,64);assert.equal(f.pets.owned.rabbit,24);
 assert.equal(f.commissions.count,13); // essence 60 total, 8 kept, 4 per order
 const samples=f.samples;
 F.settle(s,s.last+day);assert.equal(f.samples,samples);
}
console.log('PASS budgets, shortages, rotation, manual actions, migration, cooldown, offline caps and one daily payment');

// A steady trickle used to disappear into production before the first nature job.
{
 const s=F.fresh(start),f=s.frontier;
 f.done=['survey'];f.training.auto=true;
 for(let i=0;i<22;i++){
  for(let n=1;n<=10;n++){
   const t=start+i*day+n*hour;
   F.addStudy(s,F.day(t),n,n,t);
  }
  F.settle(s,start+(i+1)*day);
 }
 assert(f.training.completed>0);assert(s.totalSales>0);
 f.training.auto=false;assert.equal(F.productionBudget(s),0);
}
{
 // Feeding can afford 8 sooner, but must not starve a pending 36-sample order.
 const s=careFarm(),f=s.frontier;
 f.samples=20;f.care.turn=2;f.commissions.auto=true;
 f.done.push('camp','routes','crops','craft','tools','ecology');
 f.mode='smart';f.stock.crystal=40;f.stock.essence=12;
 for(let i=0;i<12;i++){
  f.samples+=3;F.settle(s,s.last+F.STEP);
 }
 assert.equal(f.commissions.count,1);assert.equal(f.samples,20);
 assert.equal(f.stock.essence,8);assert.equal(f.pets.xp,0);
 f.samples+=8;F.settle(s,s.last+F.STEP);assert.equal(f.pets.xp,4);
 f.stock.essence=0;f.stock.crystal=0;
 assert(!F.sampleGoal(s,s.last));
}
console.log('PASS fractional daily energy, active commissioning savings and release');
{
 // Midgame with all eggs but no pets, full map, partial energy and no bread.
 const s=F.fresh(start),f=s.frontier;
 s.study=2200;s.energy=377.8;s.gold=11000;s.town.levels.library=5;
 s.inventory.wheat=260;s.inventory.wood=55;
 f.done=F.tech.map(x=>x.id);f.samples=72;f.visits.forest=18;
 f.pets.eggs=F.pets.map(x=>x.id);f.seeds.herb=f.seeds.tea=true;
 Object.assign(f.stock,{essence:32,crystal:47,herb:80,tea:80,pack:3,drink:2});
 f.training.breeding.wheat=1;
 F.rewardAction(s,{...strategy,trainingAuto:true},start);
 F.settle(s,start+F.STEP);
 assert(f.pets.hatch);assert.equal(f.samples,60);
 assert.equal(F.trainingReserve(s),456);assert.equal(s.energy,377.8);
 assert.match(F.careStatus(s).samples,/湖畔/);
 // Allow timber to replenish while the automatic expeditions continue.
 s.levels.forest=4;s.levels.field=5;
 F.settle(s,start+10*day);
 assert.equal(Object.keys(f.pets.owned).length,4);
 assert(f.world.open&&f.commissions.count>0&&f.training.counts.pet>0);
 console.log('PASS full map, four eggs and limited samples',f.commissions.count,f.training.counts.pet);
}

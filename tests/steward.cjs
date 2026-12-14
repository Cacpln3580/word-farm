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

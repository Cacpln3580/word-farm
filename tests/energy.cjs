const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const F=vm.runInNewContext(fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const t=Date.UTC(2026,0,1),hour=3600000;
const activate=(s,budget=26)=>F.rewardAction(s,{kind:'energySettings',enabled:true,reserve:100,target:'both',budget},t);
const buy=(s,item)=>F.rewardAction(s,{kind:'buyEnergy',item},t);
{
 const s=F.fresh(t);s.energy=9;
 for(const id of ['energy','bigEnergy','materials','harvest','__proto__'])assert.throws(()=>buy(s,id));
 assert.equal(s.energy,9);assert.equal(s.rewards.bag.harvest,0);
 s.energy=20;
 for(let i=0;i<2;i++){buy(s,'harvest');F.rewardAction(s,{kind:'use',item:'harvest'},t)}
 assert.equal(s.energy,0);assert.equal(s.buffs.harvest.end-s.buffs.harvest.start,8*hour);
 assert.equal(s.rewards.bag.harvest,0);
}
{
 const s=F.fresh(t);s.energy=500;activate(s);
 s.rewards.gems=100;s.gemAuto.enabled=true;
 const before=JSON.stringify(s),preview=F.preview(s);assert.equal(JSON.stringify(s),before);
 assert.deepEqual(F.settle(s,t+F.STEP).produced,preview);
 assert.equal(s.energyAuto.spent,26);assert.equal(s.rewards.gems,100);
 assert.equal(s.buffs.harvest.end,t+4*hour);assert.equal(s.buffs.mastery.end,t+8*hour);
 activate(s);assert.equal(s.energyAuto.spent,26);
 s.gemAuto.enabled=false;
 const copy=F.load(s,s.last);
 F.settle(s,t+12*hour);for(let i=2;i<=48;i++)F.settle(copy,t+i*F.STEP);
 assert.equal(s.energyAuto.spent,26);assert.equal(s.totalSales,copy.totalSales);
 assert.equal(s.xp.field,copy.xp.field);
}
{
 const s=F.fresh(t);s.energy=101;activate(s);
 s.rewards.bag.harvest=1;F.settle(s,t+F.STEP);
 assert.equal(s.rewards.bag.harvest,0);assert.equal(s.energyAuto.spent,0);
 s.frontier.done=['survey'];s.frontier.training.auto=true;s.energy=590;
 F.settle(s,t+2*F.STEP);assert.equal(s.energyAuto.spent,0);
 assert.equal(s.frontier.training.kind,'nature');assert(s.frontier.training.end);
 const old=F.fresh(t);old.version=15;delete old.energyAuto;
 assert(!F.load(old,t).energyAuto.enabled);
}
console.log('PASS energy shop costs, reserves, inventory, timing, preview, offline, gem coalescing and legacy default');

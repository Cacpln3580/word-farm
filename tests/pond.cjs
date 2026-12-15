const assert=require('node:assert/strict'),vm=require('node:vm');
const F=vm.runInNewContext(require('node:fs').readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const start=Date.UTC(2026,0,1),hour=3600000,day=24*hour;
const cmd=(s,action,value)=>F.rewardAction(s,{kind:'pond',action,value,level:s.pond.level},s.last);
{
 const old=F.fresh(start);
 old.version=15;delete old.pond;
 const s=F.load(old,start),w=s.frontier.world;
 assert.throws(()=>cmd(s,'paused',true));
 F.settle(s,start+day);assert.equal(w.fish,0);
 Object.assign(w,{open:true,auto:false,fish:12.5,camp:1});
 assert.throws(()=>cmd(s,'choice','grassCarp'));
 assert.throws(()=>cmd(s,'upgrade'));
 F.settle(s,s.last+3*hour);assert.equal(w.fish,12.5);
 cmd(s,'paused',true);F.settle(s,s.last+day);assert.equal(s.pond.hours,3);
 cmd(s,'paused',false);
 F.settle(s,s.last+3*F.STEP);const before=JSON.stringify(s);
 assert.equal(F.preview(s).fish,1);assert.equal(JSON.stringify(s),before);
 F.settle(s,s.last+F.STEP);assert.equal(w.fish,13.5);
 w.camp=4;s.gold=4000;s.inventory.wood=30;
 cmd(s,'upgrade');cmd(s,'upgrade');assert.equal(s.gold,1600);
 assert.throws(()=>cmd(s,'upgrade'));
 cmd(s,'keep',36);F.settle(s,s.last+4*hour);
 assert.equal(s.pond.stock,'grassCarp');cmd(s,'choice','carp');
 F.settle(s,s.last+8*hour);assert.equal(w.fish,17.5);assert.equal(s.pond.stock,'carp');
 w.camp=5;s.levels.fishery=3;
 let r=F.settle(s,s.last+day);assert(!r.produced.driedFish);
 cmd(s,'keep',0);r=F.settle(s,s.last+day);
 assert(r.produced.driedFish>0&&w.fish>=0&&r.produced.fish===6);
}
{
 const s=F.fresh(start),w=s.frontier.world;
 Object.assign(w,{open:true,camp:5,auto:true});s.town.auto=false;
 s.inventory.wood=55;s.gold=3200;
 F.settle(s,s.last+F.STEP);assert.equal(s.pond.level,1);
 s.gold=9000;s.levels.forest=4;
 const other=F.load(s,s.last);
 F.settle(s,s.last+30*day);
 for(let i=0;i<30;i++)F.settle(other,other.last+day);
 assert.equal(s.pond.level,3);assert.equal(JSON.stringify(other.pond),JSON.stringify(s.pond));
 assert.equal(w.fish,other.frontier.world.fish);assert(w.trips>0);
 const retry=F.load(s,s.last);assert.equal(F.settle(retry,s.last).hours,0);assert.equal(w.fish,retry.frontier.world.fish);
}
console.log('PASS pond unlock, legacy, no double harvest, pause, stock choice, offline, automatic upgrades, reserves and processing');

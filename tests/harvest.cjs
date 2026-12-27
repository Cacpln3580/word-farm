// Synthetic farms only. Run from the repository root.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const engine=source=>vm.runInNewContext(source.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const F=engine(fs.readFileSync('index.html','utf8'));
const old=engine(require('node:child_process').execFileSync('git',['show',(process.env.WF_BASE||'a69ad79')+':index.html'],{encoding:'utf8'}));
const t=Date.UTC(2026,11,26),hour=3600000,day=24*hour;
function pull(s){
 s.fishing.points+=12;
 return F.regionStep(s,{area:'lake',reel:s.fishing.count})[0];
}
function gather(s){
 s.garden.steps=11;
 return F.regionStep(s,{area:'forest',correct:false})[0];
}
function steps(s,area,n,correct=false){for(let i=0;i<n;i++)F.regionStep(s,{area,correct})}
const raw=old.fresh(t);
raw.fishing.points=25;raw.fishing.dry=[0,0,130];
for(const x of F.species.slice(0,10))raw.fishing.guide[x.id]={n:13,max:500};
raw.fishing.count=130;raw.pond.hours=2;raw.pond.paused=true;raw.pond.choice='jade';
const migrated=F.load(raw,t),again=F.load(JSON.parse(JSON.stringify(migrated)),t);
assert.equal(migrated.fishing.fry,6);assert.equal(migrated.fishing.rod,5);assert.equal(migrated.fishing.badges,3);
assert.equal(migrated.frontier.world.pearls,raw.frontier.world.pearls+1);
assert.equal(migrated.rewards.chests,raw.rewards.chests+1);
for(const k of ['fishing','rewards','pond','garden'])assert.deepEqual(structuredClone(again[k]),structuredClone(migrated[k]));
assert.equal(again.pond.choice,'jade');assert.equal(again.pond.hours,2);assert(again.pond.paused);
assert.equal(F.fishRank(again.fishing)[0].id,'reed');
const reel={area:'lake',reel:130};
assert(['moon','sky'].includes(F.regionStep(again,reel)[0].id));
assert.equal(F.regionStep(again,reel).length,0);
F.regionStep(again,{area:'lake',reel:131});assert.equal(again.fishing.points,1);
for(const first of [20,90]){
 // Select a real deterministic farm without any earlier random legendary.
 let found=false;
 for(let i=0;i<15000&&!found;i++){
  const s=F.fresh(t+i*73217);s.fishing.count=first-1;
  const fish=pull(s);
  if(!['moon','sky'].includes(fish.id))continue;
  if(first===20){
   for(let k=21;k<=290;k++){const d=pull(s);if(['moon','sky'].includes(d.id)){found=k===290;break}}
  }else found=true;
 }
 assert(found);
}
const notYet=F.fresh(t);notYet.fishing.count=88;assert(!['moon','sky'].includes(pull(notYet).id));assert(['moon','sky'].includes(pull(notYet).id));
const s=F.fresh(t),stream='wf026-study';
const batch=Array.from({length:7},(_,i)=>({area:'forest',seq:i+1,date:F.day(t),stream,correct:i<5,key:String(i)}));
F.applyContinuous(s,batch,t);assert.equal(s.garden.active,'berry');assert.equal(s.garden.steps,0);
assert.equal(F.applyContinuous(s,batch,t),0);assert.equal(s.garden.count,1);assert.equal(s.reviewWords,7);
F.regionStep(s,{area:'forest',correct:true});steps(s,'lake',2);assert.equal(s.garden.steps,2);
s.auto=false;s.town.auto=false;const control=structuredClone(s);control.garden=F.fresh(t).garden;
const before=JSON.stringify(s);F.preview(s);assert.equal(JSON.stringify(s),before);
const report=F.settle(s,t+8*hour);F.settle(control,t+8*hour);
assert.equal(s.garden.plots.berry.harvest,4);assert.equal(s.garden.plots.berry.made,2);
assert.equal(report.gardenGold,8);assert(Math.abs(s.gold-control.gold-8)<1e-6);
for(const k of ['inventory','energy','xp','levels'])assert.deepEqual(structuredClone(s[k]),control[k]);
F.settle(s,s.last+hour);F.rewardAction(s,{kind:'garden',pause:true},s.last);
F.settle(s,s.last+8*hour);assert.equal(s.garden.hours,1);assert.equal(s.garden.gold,8);
F.rewardAction(s,{kind:'garden',pause:false},s.last);F.settle(s,s.last+3*hour);assert.equal(s.garden.gold,12);
const clone=F.load(s,s.last);
for(let i=0;i<1200;i++){
 const d=gather(s);assert.deepEqual(d,gather(clone));assert(s.garden.dry<45);
 if(s.garden.count===316)assert.equal(Object.keys(s.garden.plots).length,8);
}
assert.equal(s.garden.plots.berry.level,3);assert.equal(s.garden.yield,2);
F.rewardAction(s,{kind:'garden',choice:'mint'},s.last);assert.equal(s.garden.active,'berry');
F.settle(s,s.last+4*hour);assert.equal(s.garden.active,'mint');assert.equal(s.garden.yield,5);
F.rewardAction(s,{kind:'garden',choice:'auto'},s.last);
const online=F.load(s,s.last);F.settle(s,s.last+day*7);
for(let i=0;i<42;i++)F.settle(online,online.last+4*hour);
assert.deepEqual(structuredClone(online.garden),structuredClone(s.garden));assert.equal(s.garden.count,1201);
for(const c of F.plants)assert(s.garden.plots[c.id].made>0);
assert.throws(()=>F.load({...s,garden:{...s.garden,steps:12}},s.last));
const pond=(level,api)=>{
 const m=api.fresh(t);
 Object.assign(m.frontier.world,{open:true,auto:false,camp:1});
 Object.assign(m.pond,{level,stock:api.fishTypes[level-1].id,auto:false});
 m.fishing.guide={jade:{n:1,max:50},mist:{n:1,max:70}};m.fishing.count=2;
 return m;
};
const tie=pond(1,F);tie.fishing.fry=1;
assert.equal(F.nextStock(tie).id,'carp');F.settle(tie,t+4*hour);
assert.equal(tie.fishing.fry,0);assert.equal(tie.pond.stock,'jade');
for(const api of [old,F]){
 const arr=[1,2,3].map(l=>{const m=pond(l,api);return api.settle(m,t+day*7).produced.fish});
 assert.deepEqual(arr,api===F?[56,72,72]:[42,56,63]);console.log('pond 7 days',arr);
}
console.log('PASS format 18, pity 89/90 + 20/290, first gifts once, manual reel, garden, offline, original field, pond');
if(!process.env.ECON)return;
for(const api of [old,F]){
 const days=[];
 for(let i=0;i<1000;i++){
  const m=api.fresh(t+i*73217);
  for(let j=0;j<2000;j++){
   api.regionStep(m,{area:'lake',correct:j%10<7});
   if(m.fishing.guide.moon||m.fishing.guide.sky){days.push(Math.floor(j/50)+1);break}
  }
 }
 console.log('50 lake median',days.sort((a,b)=>a-b)[499]);
}
const runs=24;
console.log('words/day days legend% plants maxed all% pond gardenG lakeG fieldDelta');
for(const words of [20,100,300]){
 const stats={};
 for(let i=0;i<runs;i++){
  const m=F.fresh(t+73217*i),base=old.fresh(m.created);
  for(const x of [m,base]){
   Object.assign(x.frontier.world,{open:true,auto:false,camp:1});
   x.pond.auto=false;x.auto=false;x.town.auto=false;
  }
  let fish=0,gold=0,delta=0;
  for(let d=1;d<=90;d++){
   const entries=Array.from({length:words},(_,j)=>({stream,seq:(d-1)*words+j+1,date:F.day(m.last),
    correct:j%10<7,area:j<words/2?'forest':'lake'}));
   const prior=m.gold;
   F.applyContinuous(m,entries,m.last);gold+=m.gold-prior;
   old.applyContinuous(base,entries,base.last);
   const out=F.settle(m,m.last+day),original=old.settle(base,base.last+day);
   fish+=out.produced.fish||0;
   for(const k of ['wheat','herb','tea'])delta+=Math.abs((out.produced[k]||0)-(original.produced[k]||0));
   if(![7,30,90].includes(d))continue;
   const plots=Object.values(m.garden.plots);
   const row=[m.fishing.guide.moon||m.fishing.guide.sky?100:0,plots.length,plots.filter(p=>p.level===3).length,plots.length===8?100:0,fish,m.garden.gold,gold,delta];
   stats[d]=row.map((n,k)=>n+(stats[d]?.[k]||0));
  }
 }
 for(const [d,row] of Object.entries(stats))console.log(words,d,...row.map(n=>+(n/runs).toFixed(2)));
}

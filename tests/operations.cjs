// Observe real engine decisions without extending production save data.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('index.html','utf8').split('<script>')[1].split('</script>')[0];
let m;
const F=vm.runInNewContext(src.replace('f.trip={id:route.id,cost','observe("go",s,route,cost,pet,t);f.trip={id:route.id,cost')
 .replace('f.stock[route.material]+=received','observe("claim",s,entry,received);f.stock[route.material]+=received')
 .replace('p.owned[pet.id]=Math.min(24,p.owned','observe("feed",s);p.owned[pet.id]=Math.min(24,p.owned')
 .replace('Object.assign(job,{kind,target,slow','observe("train",s);Object.assign(job,{kind,target,slow')
 +'\nWF',{structuredClone,observe(kind,s,r,c,p,t){
 if(!m)return;
 if(kind==='go'){
  m[r.id]++;if(p)m.accompanied++;else m.empty++;
  m.wheat+=r.cost.wheat-c.wheat;m.wood+=(r.cost.wood||0)-(c.wood||0);
  m.gap=Math.max(m.gap,t-(m.last||t));m.last=t;
 }else if(kind==='claim'&&r.pet==='owl')m.bonus+=Math.max(0,c-2-Number(s.frontier.done.includes('tools'))-F.reputationBonus(s).regional);
 else if(kind==='feed')m.feed++;else if(kind==='train')m.train??=s.last;
}});
const start=Date.UTC(2026,0,1),day=86400000;
const s=F.fresh(start),f=s.frontier,p=f.pets;
f.done=F.tech.map(t=>t.id);f.mode='smart';f.seeds.herb=f.seeds.tea=true;
p.owned={rabbit:0,fox:0,goat:0,owl:0};
s.inventory.wheat=4;s.inventory.wood=3;s.gold=500;
const offer=i=>F.tripOffer(s,F.trails[i]);
assert.equal(offer(0).cost.wheat,4);assert.equal(offer(1).cost.wood,3);
s.inventory.wheat=s.inventory.wood=500;f.stock.pack=2;
assert.equal(offer(0).minutes,75);assert.equal(offer(1).pet.id,'owl');
f.stock.crystal=118;assert.equal(offer(1).pet.id,'goat');
for(const [xp,saved] of [[8,3],[24,4]]){p.owned.goat=xp;assert.equal(5-offer(1).cost.wood,saved)}
F.rewardAction(s,{kind:'exploreStart',item:'forest'},start);
F.rewardAction(s,{kind:'petEquip',item:'rabbit'},start);
assert.equal(f.trip.pet,'fox');assert.equal(f.trip.end-start,75*60000);assert.equal(offer(0).pet.id,'rabbit');
assert(!offer(1).pet);assert.equal(F.load(s,start).frontier.trip.pet,'fox');
const old=structuredClone(s);delete old.frontier.pets.escort;
assert.equal(F.load(old,start).frontier.pets.escort,'fixed');
old.frontier.pets.equipped=null;old.frontier.mode='custom';assert.equal(F.load(old,start).frontier.pets.escort,'off');
f.training.breeding.wheat=f.training.breeding.herb=1;
for(const [herb,tea,w,h,t] of [[0,0,81.6,11.22,11],[80,0,91.8,0,11],[80,80,102,0,0]]){
 Object.assign(f.stock,{herb,tea});const batch=F.cropBatch(s,100);
 for(const [k,v] of Object.entries({wheat:w,herb:h,tea:t}))assert(Math.abs(batch[k]-v)<1e-8);
}
for(const herb of [0,79.99,80])for(const tea of [0,79.99,80])for(const seeds of [0,1,2])for(const level of [0,1,5]){
 const copy=structuredClone(s);Object.assign(copy.frontier.stock,{herb,tea});
 copy.frontier.seeds={herb:seeds>0,tea:seeds===2};copy.frontier.training.breeding.tea=level;
 const before=JSON.stringify(copy),a=F.preview(copy);assert.equal(JSON.stringify(copy),before);
 const b=F.settle(copy,start+F.STEP).produced;
 for(const k of ['wheat','herb','tea'])assert.equal(a[k],b[k]);
}
console.log('PASS offers, migration, locked trip and crop matrix');
console.log('words days forest ridge accompanied empty savedWheat savedWood owlExtra firstTrainingDay feeds commissions longestDepartureGapHours wheat herb tea sales');
for(const words of [20,100,300]){
 const v=F.fresh(start);
 m={forest:0,ridge:0,accompanied:0,empty:0,wheat:0,wood:0,bonus:0,feed:0,gap:0};
 const crops={wheat:0,herb:0,tea:0};
 F.rewardAction(v,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},start);
 for(let i=1;i<=90;i++){
  const t=start+(i-1)*day;F.addStudy(v,F.day(t),words/2,words/2,t);
  const r=F.settle(v,t+day);
  for(const k in crops)crops[k]+=r.produced[k]||0;
  if([7,30,90].includes(i))console.log(words,i,m.forest,m.ridge,m.accompanied,m.empty,m.wheat,m.wood,m.bonus,m.train?Math.ceil((m.train-start)/day):'-',m.feed,v.frontier.commissions.count,m.gap/3600000,...Object.values(crops).map(Math.round),Math.round(v.totalSales));
 }
}
if(process.env.WF_BASE){
 const previous=require('node:child_process').execFileSync('git',['show',process.env.WF_BASE+':index.html'],{encoding:'utf8'});
 const prev=vm.runInNewContext(previous.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
 const old=prev.fresh(start);
 prev.rewardAction(old,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},start);
 prev.addStudy(old,prev.day(start),1500,1500,start);
 const next=F.load(structuredClone(old),start);
 // Isolate the original industries on both sides. The paired mine-enabled runs are in green-economy.cjs.
 if(old.smith)old.smith.build=false;
 next.smith.build=false;next.village.build=false;
 F.rewardAction(next,{kind:'petEquip',item:''},start);
 if(prev.VERSION>=17)prev.rewardAction(old,{kind:"petEquip",item:""},start);
 prev.settle(old,start+30*day);F.settle(next,start+30*day);
 const common=s=>[s.inventory,s.energy,s.gold,s.frontier.samples,s.frontier.visits,s.frontier.stock,s.frontier.training,s.frontier.world,Object.fromEntries(Object.entries(s.pond).filter(([k])=>k!=='started')),s.levels,s.last];
 assert.equal(JSON.stringify(common(old))===JSON.stringify(common(next)),true);
 console.log('PASS old economy, 30 days without escort');
}

const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const engine=html=>vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const F=engine(fs.readFileSync('index.html','utf8')),t=Date.UTC(2026,0,1),day=86400000;
const base=engine(require('child_process').execFileSync('git',['show',(process.env.WF_BASE||'a69ad79')+':index.html'],{encoding:'utf8'}));
const old=base.fresh(t);old.gold=5678;old.frontier.world.pearls=60;
const s=F.load(old,t),plain=F.load(old,t);
assert.equal(s.version,F.VERSION);assert.equal(s.gold,5678);assert.equal(s.frontier.world.pearls,60);
assert.equal(s.fishing.count,0);
const stream='testing-01',date=F.day(t);
const events=Array.from({length:9},(_,i)=>({stream,seq:i+1,correct:i<3,date,area:'lake',manual:true}));
F.applyContinuous(s,events,t);F.applyContinuous(plain,events.map(e=>({...e,area:''})),t);
assert.equal(s.fishing.points,12);assert.equal(s.fishing.count,0);
const reel={stream,seq:10,correct:false,area:'lake',date,reel:0};
F.applyContinuous(s,[reel],t);
assert.equal(s.fishing.count,1);
for(const k of ['energy','study','reviewWords','newWords'])assert.equal(s[k],plain[k]);
const copy=JSON.stringify(s);
assert.equal(F.applyContinuous(s,[...events,reel],t),0);assert.equal(JSON.stringify(s),copy);
assert.equal(JSON.stringify(F.load(s,t).fishing),JSON.stringify(s.fishing));
assert.throws(()=>F.load({...s,fishing:{count:3}},t));
const invite={stream,seq:11,correct:true,area:'lake',date,activityOnly:true};
F.applyContinuous(s,[invite],t);
assert.equal(s.study,plain.study);assert.equal(s.fishing.points,2);
s.pond.hours=3.75;s.frontier.world.open=true;s.fishing.fry=1;
F.preview(s);assert.equal(s.fishing.fry,1);
const fish=s.frontier.world.fish;
F.settle(s,t+900000);assert.equal(s.fishing.fry,0);assert.equal(s.frontier.world.fish,fish+2);
const jade=F.fishTypes.find(x=>x.id==='jade');
assert(!F.pondAllowed(s,jade));
for(let i=0;i<12000;i++)F.regionStep(s,{area:'lake',correct:true});
assert(F.pondAllowed(s,jade));assert.equal(Object.keys(s.fishing.guide).length,12);
assert.equal(JSON.stringify(F.load(s,t+900000).fishing),JSON.stringify(s.fishing));
console.log('PASS migration, mixed answers, manual reel, replay, invite, preview, fry and guide');
const trials=32;
console.log('words days catches common rare epic legendary species gold fry pearls chest complete');
for(const words of [20,100,300]){
 const stats={};
 for(let seed=0;seed<trials;seed++){
  const m=F.fresh(t+seed*73217),start=m.gold,w=m.frontier.world,c=m.rewards.chests;
  for(let d=1;d<=90;d++){
   for(let i=0;i<words;i++){
    F.regionStep(m,{area:'lake',correct:i%10<8});
    assert(m.fishing.dry.every((v,k)=>v<[12,50,270][k]));
   }
   if(![7,30,90].includes(d))continue;
   const f=m.fishing,total=[0,0,0,0],seen=Object.keys(f.guide).length;
   for(const x of F.species)total[x.tier]+=f.guide[x.id]?.n||0;
   assert.equal(total[0],w.fish);
   const row=[f.count,...total,seen,m.gold-start,f.fry,w.pearls,m.rewards.chests-c,Number(seen===12)];
   stats[d]=row.map((x,k)=>x+(stats[d]?.[k]||0));
  }
 }
 for(const [d,row] of Object.entries(stats))console.log(words,d,...row.map(x=>+(x/trials).toFixed(2)));
 // Run the farm with the actual learning queue in parallel with the catch model.
 let m=F.fresh(t);
 F.rewardAction(m,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},t);
 for(let d=0;d<90;d++){
  const now=t+d*day;
  const batch=Array.from({length:words},(_,i)=>({stream,seq:d*words+i+1,correct:i%10<8,date:F.day(now),area:'lake'}));
  F.applyContinuous(m,batch,now);F.settle(m,now+day);
  m=F.load(m,now+day);
  assert.equal(m.fishing.count,words*(d+1)*.15);
 }
 console.log('farm',words,'sales',Math.round(m.totalSales),'camp',m.frontier.world.camp,'pond',m.pond.level,'balance',Math.round(m.gold));
}

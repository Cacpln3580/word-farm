const fs=require('fs'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8');
const F=new Function(html.split('<script>')[1].split('</script>')[0]+';return WF')();
const t=Date.UTC(2026,11,29),step=F.STEP;
const make=new Function('F','s',html.slice(html.indexOf('const AE='),html.indexOf('const ADV_NAMES='))+';return AE');
const act=(s,field,value)=>F.rewardAction(s,{kind:'village',field,value},s.last);
const tick=(s,n=1)=>F.settle(s,s.last+n*step);
function base(){
 const s=F.fresh(t);
 s.frontier.done=['survey','camp','tools'];s.gold=25000;s.inventory.plank=4;s.processing.keep=2;s.auto=true;
 Object.assign(s.smith,{mine:1,ore:48});s.village.done[0]=t;
 return s;
}
{
 const s=base();assert.equal(F.market(s,t).n,2);tick(s);
 assert.deepEqual([s.smith.forge,s.smith.ore,s.inventory.plank],[true,40,2]);
 const copy=F.load(JSON.parse(JSON.stringify(s)),s.last);F.settle(copy,s.last);
 assert.deepEqual(copy.village,s.village);assert.equal(copy.smith.ore,40);
 const v=base();v.smith.cap=1;assert.equal(F.market(v,t).n,0);
 v.smith.cap=4;v.village.stamp=F.day(t);v.village.boards=6;
 assert.equal(F.market(v,t).n,0);assert.equal(F.market(v,t+86400000).n,2);
 v.levels.sawmill=1;v.processing.paused=['sawmill'];assert.equal(F.market(v,t+86400000).n,0);
}
for(const plan of [2,3]){
 const s=base();s.smith.forge=true;s.smith.blue=['forest'];s.levels.sawmill=1;s.levels.bakery=1;
 const A=make(F,s),a=A.normalize({v:3},t),p=A.progress(a);
 p.wish={id:'bow',rank:4,pause:false,complete:false};p.serial++;F.settleAdventure(s,a,t);
 s.village.plan=plan;s.payout.runs=1;
 tick(s);assert.equal(s.smith.job?.id,plan===2?'bow':undefined);
 assert.equal(s.village.works.reduce((q,p)=>q+(p.plank||0),0),plan===3?2:0);
 assert.equal(s.inventory.plank,2);
}
{
 const s=base(),A=make(F,s),a=A.normalize({v:3},t),p=A.progress(a);
 a.kit.stacks.blade=[1,1,3,4,0];p.stage=3;p.shards=4;p.wish={id:'blade',rank:4,pause:true,complete:false};
 assert.equal(A.inventory(a,'blade'),79);assert(!A.fillWish(a));p.wish.pause=false;
 a.kit.lock[0]=true;assert(!A.fillWish(a));a.kit.lock[0]=false;
 assert(!A.reclaim(a,'blade',true));assert(A.fillWish(a));A.goals(a);F.settleAdventure(s,a,t);
 assert.equal(p.shards,0);assert.equal(p.wish.complete,true);
 const other=A.normalize(JSON.parse(JSON.stringify(a)),t);A.collectForge(other);F.settleAdventure(s,other,t);
 assert.deepEqual(other.kit.stacks.blade,[0,0,0,0,1]);assert.equal(other.kit.path.shards,0);
 assert(!A.reclaim(other,'blade',true));
 const old=A.normalize({v:3},t);old.kit.stacks.blade[4]=1;A.goals(old);A.goals(old);assert.equal(old.kit.path.shards,48);
}
{
 const s=base(),v=s.village;s.auto=false;v.done[1]=v.done[2]=t;v.take=v.submit=false;
 F.addStudy(s,F.day(t),10,0,t);
 act(s,'accept',1);
 for(let j=0;j<18;j++)F.regionStep(s,{area:'forest',correct:true});
 assert.equal(v.tasks[1].seed,3);
 v.tasks[1].tree=10;v.tasks[1].essence=5;act(s,'finish',1);
 assert.throws(()=>act(s,'finish',1));assert.equal(v.rep,2);
 const A=make(F,s),a=A.normalize({v:3},t);A.collectForge(a);A.collectForge(a);assert.equal(a.kit.stacks.blade[2],1);
 const g=s.garden;g.active='berry';g.plots.berry??={found:1,level:0,raw:0,seeds:0,harvest:0,made:0};
 g.yield=4;g.hours=3.75;act(s,'dish',3);tick(s);
 const b=g.plots.berry;assert.deepEqual([b.made,b.raw,v.hold.berry],[1,1,1]);
 s.inventory.milk=s.inventory.flour=30;tick(s);assert.equal(v.pan.id,3);assert.equal(v.hold.berry,0);
 const next=F.load(s,s.last);tick(next,4);assert.equal(next.village.food[3],1);assert.equal(next.garden.plots.berry.made,1);
 s.village.food[0]=1;A.learn(a,true,true,t);F.settleAdventure(s,a,t);F.settleAdventure(s,a,t);
 assert.equal(v.food[0],0);assert.equal(a.kit.path.left[0],19);
}
{
 const s=base();s.village.done[0]=0;s.inventory.wood=160;s.levels.forest=2;
 const saved=JSON.stringify(s);F.preview(s);assert.equal(JSON.stringify(s),saved);
 const b=structuredClone(s);tick(s,200);for(let i=0;i<200;i++)tick(b);
 assert.deepEqual(s.village,b.village);assert.equal(s.gold,b.gold);
 assert.equal(s.village.ledger.length,96);
 const rows=s.village.ledger;assert(Math.abs(rows.reduce((g,r)=>g+r[2]-r[3],rows[0][1])-s.gold)<1e-6);
 assert(s.village.done[0]);s.village.ledger.push([]);assert.throws(()=>F.load(s,s.last));
}
console.log('PASS 48/40, plan priority, 79/80, lock, shards, guild, kitchen, repeat receipt, 96 batches');
// Real format-20 fixtures including in-flight forging and locked gear.
{
 const src=require('child_process').execFileSync('git',['show','9f7a411:index.html'],{encoding:'utf8'});
 const old=new Function(src.split('<script>')[1].split('</script>')[0]+';return WF')();
 for(const n of [0,1,2]){
  const a=old.fresh(t);old.addStudy(a,old.day(t),30,40,t);
  if(n){
   for(const b of old.buildings)a.levels[b.id]=n===1?1:b.max;
   Object.assign(a.smith,{forge:true,mine:1,blue:['forest'],target:'bow',job:{id:'bow',left:2.25},pause:true});
   a.frontier.pets.owned.fox=4;a.processing.keep=10;a.inventory.plank=11;
  }
  const h=new Function('F','s',src.slice(src.indexOf('const AE='),src.indexOf('const ADV_NAMES='))+';return AE')(old,a).normalize({v:3},t);
  h.kit.lock[0]=true;
  a.adventure={state:h,commit:'fixture',rev:7};
  const next=F.load(a,t),again=F.load(next,t);
  for(const key of ['smith','study','daily','inventory','levels','processing','adventure','gold','energy','town']){
   assert.deepEqual(next[key],a[key],key);assert.deepEqual(again[key],next[key]);
  }
  assert.equal(make(F,next).normalize(h,t).kit.lock[0],true);
 }
}
{
 const s=base(),v=s.village;
 v.done=[t,t,t];s.frontier.world.open=true;s.frontier.done=F.tech.map(x=>x.id);
 const A=make(F,s),a=A.normalize({v:3},t);v.food.fill(1);
 for(const key of Object.keys(F.regions)){
  act(s,'route',key);for(let j=0;j<10;j++){A.newRound(a);assert(a.route.includes(key))}
 }
 const kill=()=>{a.wave=4;a.engaged=true;a.hp=1;A.hit(a,1,t)};
 kill();assert.equal(a.kit.path.left[1],9);assert.equal(a.kit.path.used[2],0);
 kill();assert.equal(a.kit.path.left[2],2);
 F.settleAdventure(s,a,t);assert.deepEqual(v.food,[1,0,0,1,1,1]);
 s.frontier.pets.owned.fox=0;s.frontier.samples=40;s.inventory.apple=20;
 F.rewardAction(s,{kind:'petTrain',item:'fox'},t);assert.equal(s.frontier.pets.owned.fox,3);
 s.inventory.wheat=50;
 const minutes=F.tripOffer(s,F.trails[0]).minutes;
 F.rewardAction(s,{kind:'exploreStart',item:'forest'},t);
 assert.equal(s.frontier.trip.end-t,(minutes-15)*60000);
 s.smith.forge=true;F.rewardAction(s,{kind:'smith',field:'start'},t);
 assert.equal(s.smith.job.left,3.5);assert.deepEqual(v.food,[1,0,0,0,0,0]);
 act(s,'eat',false);A.learn(a,true,false,t);assert.equal(a.kit.path.used[0],0);
}
{
 const s=base();s.auto=false;s.village.done[1]=t;
 s.inventory.bread=8;s.inventory.cheese=5;
 act(s,'dish',4);tick(s);assert.equal(s.village.pan.id,0);
 const v=base();v.village.done=[t,0,0];v.levels.bakery=1;
 v.levels.sawmill=1;v.inventory.wood=200;v.inventory.plank=8;
 act(v,'project',1);tick(v);const partial=structuredClone(v.village.works[1]);
 act(v,'build',false);tick(v,4);assert.deepEqual(v.village.works[1],partial);
 assert.equal(F.load(v,v.last).village.works[1].gold,300);
}
console.log('PASS format 20 x3, directed routes x40, six effects, skip cocoa, project pause');

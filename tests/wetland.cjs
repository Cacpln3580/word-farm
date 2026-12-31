const fs=require('fs'),assert=require('node:assert/strict'),h=fs.readFileSync('index.html','utf8');
const engine=h=>new Function(h.split('<script>')[1].split('</script>')[0]+';return WF')();
const F=engine(h),t=Date.UTC(2026,11,30),day=86400000;
const make=new Function('F','s',h.slice(h.indexOf('const AE='),h.indexOf('const ADV_NAMES='))+';return AE');
function open(seed=0){
 const s=F.fresh(t+seed);s.frontier.done=F.tech.map(x=>x.id);s.frontier.world.open=true;s.frontier.world.trips=12;
 s.frontier.mode='smart';s.auto=false;s.frontier.samples=300;s.inventory.wheat=160;s.gold=5000;s.levels.field=4;
 return s;
}
const step=(s,n=1,correct=true)=>{for(let i=0;i<n;i++)F.regionStep(s,{area:'wet',correct})};
const batch=(s,n)=>F.settle(s,s.last+F.STEP*n);
const story=(A,s)=>{const a=A.normalize({v:3,storyDone:true,storyProgress:12,autoRound:false},t);A.newRound(a);a.autoSkill=true;return a};
{
 const s=open(),w=s.wet,f=s.frontier.world;
 f.trips=11;assert(!F.wetOpen(s));step(s,6);assert.equal(w.tiles[0],0);f.finds.map=true;
 assert(F.wetOpen(s));step(s,6);assert.equal(w.tiles[0],1);step(s,12);assert.equal(F.wetTarget(w),1);
 step(s,126);assert.deepEqual(w.tiles,[6,6,6,6]);assert.deepEqual(s.frontier.pets.eggs,F.eggs31);
 step(s,48);assert.deepEqual(w.rare,[1,1,1,1]);assert.equal(s.frontier.pets.eggs.length,4);
 assert.deepEqual(F.load(s,s.last).wet,w);
 const u=open();step(u,288,false);assert.equal(F.explored(u.wet),24);
 w.points=11;step(s);assert.equal(w.points,1);
 s.frontier.care.auto=false;w.auto=false;w.raw.fill(0);batch(s,32);assert.deepEqual(w.raw,[4,4,2]);
 batch(s,500);assert.deepEqual(w.raw,[24,24,24]);assert.deepEqual(w.hours,[0,0,0]);
 const g=open();step(g,144);g.wet.auto=true;g.wet.order=3;
 batch(g,1);assert.equal(g.wet.brew.id,3);
 g.wet.pause[3]=true;batch(g,12);assert.equal(g.wet.brew.time,4);g.wet.pause[3]=false;
 batch(g,4);assert.equal(g.wet.bottles[3],1);batch(g,120);assert.deepEqual(g.wet.bottles,[3,3,3,3]);
 const before=JSON.stringify(g);F.preview(g);assert.equal(JSON.stringify(g),before);
 g.wet.use=true;batch(g,4);assert.equal(g.wet.used[1],1);assert.equal(g.wet.left[1],0);
 F.regionStep(g,{area:'mine',correct:true});assert.equal(g.wet.used[3],0);
 for(let i=0;i<5;i++)F.regionStep(g,{area:'mine',correct:true});assert.equal(g.wet.left[3],4);
 g.wet.tiles[0]=9;assert.throws(()=>F.load(g,g.last));
}
{
 const s=open(),w=s.wet,p=s.frontier.pets;step(s,144);w.raw.fill(2);p.owned={frog:0,otter:0,bee:0,firefly:0};
 assert.match(F.brewWhy(s,0),/喂养/);
 const before=s.frontier.samples;F.rewardAction(s,{kind:'petTrain',item:'frog'},t);
 assert.equal(w.raw[1],0);assert.equal(before-s.frontier.samples,8);
 assert.equal(F.assist(s,'frog'),2);w.helpers=false;assert.equal(F.assist(s,'frog'),0);
 for(let j=0;j<72;j++)F.regionStep(s,{area:'lake',correct:true});assert.equal(w.assists[0],0);
 w.helpers=true;for(let j=0;j<72;j++)F.regionStep(s,{area:'lake',correct:true});assert.equal(w.assists[0],1);
 w.rare.fill(1);s.atlas.stage.fill(2);assert.equal(F.wetExhibits(s).filter(x=>x[1]).length,22);
 assert.equal(F.exhibits(s).flat().length,57);
}
{
 const s=open(),A=make(F,s),a=story(A,s),j=A.road(a),w=s.wet;
 a.wave=4;a.hp=1;A.learn(a,true,false,t);assert.equal(j.altar,1);
 const save=A.normalize(JSON.parse(JSON.stringify(a)),t);assert.equal(A.road(save).seen,1);
 w.manual=true;
 for(let i=0;i<50;i++){
  A.newRound(a);a.wave=4;a.hp=1;A.learn(a,true,false,t);
  assert(j.dry<=2);assert.equal(j.checked,a.round);
  if(j.pending)A.chooseRoad(a,false,t);
 }
 A.newRound(a);j.pending={type:1,id:a.round*3,item:1};
 A.chooseRoad(a,true,t);assert.equal(A.chooseRoad(a,true,t),'');
 const gold=s.gold;
 F.settleAdventure(s,a,t);const balance=s.gold;assert.equal(w.purchases[1],1);
 F.settleAdventure(s,a,t);assert.equal(s.gold,balance);assert.equal(w.purchases[1],1);
 A.collectForge(a);const inv=A.inventory(a,'helm');A.collectForge(a);assert.equal(inv,A.inventory(a,'helm'));
 A.newRound(a);j.pending={type:1,id:a.round*3,item:1};A.chooseRoad(a,true,t);F.settleAdventure(s,a,t);
 assert.equal(w.purchases[1],1);
 const count=()=>s.atlas.minerals.reduce((n,v)=>n+v,0),prior=count();
 A.newRound(a);j.pending={type:3,id:a.round*3,item:0};A.chooseRoad(a,false,t);F.settleAdventure(s,a,t);F.settleAdventure(s,a,t);
 assert.equal(s.atlas.digs,0);assert.equal(count(),prior+1);
 A.newRound(a);j.pending={type:4,id:a.round*3,item:0};A.chooseRoad(a,false,t);
 a.wave=4;a.hp=1;A.learn(a,true,false,t);assert(j.blade);
 const b=story(A,s);A.hit(b,1e7,t);assert.equal(A.road(b).seen,0);
}
console.log('PASS 11/12, 144/288, guarantees, eggs, caps, potions, assists, encounters, retry');
{
 const s=open(),A=make(F,s),a=story(A,s),w=s.wet,j=A.road(a);
 w.manual=true;a.wave=4;a.hp=1;
 A.learn(a,true,false,t);assert.equal(j.pending.type,0);assert(a.bank>0);
 A.learn(a,true,false,t);assert.equal(j.pending,null);assert.equal(j.altar,1);
 w.use=true;w.bottles[0]=2;
 A.learn(a,true,false,t);F.settleAdventure(s,a,t);F.settleAdventure(s,a,t);
 assert.equal(w.bottles[0],1);assert.equal(j.left,9);
 step(s,18);
 j.pending={type:2,id:a.round*3+1,item:0};A.chooseRoad(a,true,t);
 F.settleAdventure(s,a,t);F.settleAdventure(s,a,t);assert.equal(w.shards,1);assert.equal(w.bottles[0],0);
 for(const [i,id] of ['frog','otter','bee','firefly'].entries()){
  s.frontier.pets.owned[id]=24;
  const b=story(A,s);b.kit.pet=id;s.atlas.stage[i+4]=2;
  const n=[10,8,6,10][i];
  for(let q=0;q<n;q++)A.learn(b,true,false,t);
  assert.equal(b.kit.petHits,1);
 }
 assert.deepEqual(F.load(JSON.parse(JSON.stringify(s)),t).wet,w);
 console.log('PASS bank, default, potion and rescue replay, four companion skills, reload');
}

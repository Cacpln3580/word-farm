const fs=require('fs'),assert=require('node:assert/strict'),html=fs.readFileSync('index.html','utf8');
const engine=h=>new Function(h.split('<script>')[1].split('</script>')[0]+';return WF')();
const F=engine(html),t=Date.UTC(2026,11,30),day=86400000;
function open(seed=0){
 const s=F.fresh(t+seed);s.frontier.done=F.tech.map(x=>x.id);s.frontier.mode='smart';
 s.frontier.pets.owned={rabbit:24,fox:24,owl:24,goat:24};
 return s;
}
const questions=(s,count,correct=true,area='mine')=>Array.from({length:count},(_,i)=>({stream:'atlas000',seq:(s.challenge.continuousStreams?.atlas000||0)+i+1,date:F.day(t),at:t,correct,area,guide:Object.keys(s.frontier.pets.owned),fighter:'fox',activityOnly:true}));
const run=(s,n,c,a)=>F.applyContinuous(s,questions(s,n,c,a),t);
{
 const s=open(),g=s.atlas,entries=questions(s,50);
 F.applyContinuous(s,entries,t);F.applyContinuous(s,entries,t);
 assert.deepEqual([g.digs,g.points,g.minerals[2]>0],[8,4,true]);
 assert.equal(g.minerals.slice(3).reduce((x,y)=>x+y),0);
 assert(g.xp.slice(0,4).every(n=>n===50)&&g.xp.slice(4).every(n=>n===0));run(s,4);assert.equal(g.digs,9);assert.equal(g.minerals[3]+g.minerals[4],1);
 g.depth=0;run(s,6);assert.equal(g.minerals[3]+g.minerals[4],1);
 const h=open();run(h,12,false);assert.equal(h.atlas.minerals[2],1);
 h.atlas.points=11;run(h,1);assert.equal(h.atlas.points,1);
 h.atlas.polish=10;h.village.food[4]=1;h.smith.forge=true;h.smith.ore=8;h.inventory.plank=8;
 F.rewardAction(h,{kind:'smith',field:'start'},t);
 assert.equal(F.load(h,t).smith.job.left,3.25);assert.equal(h.atlas.polish,0);
 const u=open();run(u,10,true,'');assert.deepEqual(u.atlas.xp.slice(0,4),[10,20,10,10]);run(u,690,true,'');assert.equal(u.atlas.stage[1],2);
 const x=open().atlas;
 for(let j=0;j<339;j++)F.winter(x,t,t,t,1);
 assert.equal(F.lit(x),11);F.winter(x,t+35*day,t,t,1);assert.equal(x.answers,339);F.winter(x,t,t,t,1);assert.equal(F.lit(x),12);
 const z=open();for(let i=0;i<3;i++)z.fishing.guide[F.species[i].id]={n:1,max:400};
 for(let i=0;i<2;i++)z.garden.plots[F.plants[i].id]={harvest:0,level:0};
 z.frontier.pets.owned.fox=0;
 assert.equal(F.exhibits(z,{crafted:{blade:4},boss:{town:1}}).flat().filter(x=>x[1]).length,11);
 z.atlas.points=30;assert.throws(()=>F.load(z,t));
 console.log('PASS dig, overflow, replay, pet, 11/57, winter 340, forge');
}
if(process.env.ECON){
 const base=engine(require('child_process').execFileSync('git',['show','0a9a525:index.html'],{encoding:'utf8'}));
 console.log('词 种子 天 矿层 矿物 进化 省时分钟 销售差');
 for(const n of [20,100,300])for(const seed of [0,1,2]){
  const s=open(seed),prev=base.load({...s,version:21},t+seed);
  for(const u of [s,prev]){
   for(const b of F.buildings)u.levels[b.id]=b.max;
   u.smith.mine=2;u.smith.forge=true;u.inventory.wood=160;
  }
  for(let d=1;d<=90;d++){
   const now=t+seed+d*day;
   for(let i=0;i<n;i++){const q=questions(s,1,(i+d*n)%10<7,i%4?'':'mine');F.applyContinuous(s,q,now)}
   F.settle(s,now);base.settle(prev,now);
   if([7,30,90].includes(d))console.log(n,seed,d,F.maxDepth(s.atlas)+1,s.atlas.minerals.filter(Boolean).length,s.atlas.stage.join('/'),s.atlas.saved*15,Math.round(s.totalSales-prev.totalSales));
  }
 }
}

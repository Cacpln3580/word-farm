const fs=require('fs'),assert=require('node:assert/strict'),h=fs.readFileSync('index.html','utf8');
const engine=h=>new Function(h.split('<script>')[1].split('</script>')[0]+';return WF')();
const F=engine(h),t=Date.UTC(2026,11,30),day=86400000;
const make=new Function('F','s',h.slice(h.indexOf('const AE='),h.indexOf('const ADV_NAMES='))+';return AE');
const prev=engine(require('child_process').execFileSync('git',['show','d7b3cc3:index.html'],{encoding:'utf8'}));
function start(E,time){
 const s=E.fresh(time);
 E.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},time);
 for(const b of E.buildings)s.levels[b.id]=b.max;
 s.frontier.done=E.tech.map(x=>x.id);s.frontier.world.open=true;s.frontier.world.trips=12;
 s.gold=50000;s.inventory.wood=100;s.frontier.samples=300;s.inventory.wheat=160;
 for(const k in s.town.levels)s.town.levels[k]=20;
 return s;
}
const sum=x=>Object.values(x).reduce((n,v)=>n+v,0);
console.log('日题,种子,天,开格,全图日,稀有数,孵化数,亲密度合计,薄荷,菇,兰,制药,用药,事件,购入稀有,锻造,传说款,原版销售,关闭销售');
for(const words of [20,100,300])for(const seed of [1,2,3]){
 const time=t+seed,s=start(F,time),w=s.wet,A=make(F,s),a=A.normalize({v:3,seed:seed*73217,storyDone:true,storyProgress:12,xp:3000,gear:30,autoRound:true,autoSkill:true},time);
 const old=start(prev,time),off=start(F,time);
 A.newRound(a);w.use=true;w.manual=true;
 let full=0,seq=0;
 for(let d=1;d<=90;d++){
  const now=time+(d-1)*day;
  for(const [E,b] of [[prev,old],[F,off],[F,s]])E.addStudy(b,E.day(now),words/2,words/2,now);
  const entries=[];
  for(let q=0;q<words;q++){
   const area=q%4===0?'wet':q%8===1?'mine':q%8===3?'lake':'',correct=(seq*7+Math.floor(seq/10)+seed)%10<7;
   entries.push({area,correct,guide:Object.keys(s.frontier.pets.owned),activityOnly:true,stream:'simulation',seq:++seq,at:now,date:F.day(now)});
   if(!area){
    A.learn(a,correct,q%2===0,now);
    if(A.road(a).pending)A.chooseRoad(a,A.road(a).pending.type===1,now);
    A.hit(a,A.damage(a,10),now);
   }
  }
  F.applyContinuous(s,entries,now);F.settleAdventure(s,a,now);
  for(const [E,b] of [[prev,old],[F,off],[F,s]])E.settle(b,now+day);
  assert.equal(old.totalSales,off.totalSales);assert.equal(old.gold,off.gold);
  A.collectForge(a);
  if(sum(w.tiles)===24)full||=d;
  const pets=['frog','otter','bee','firefly'].map(k=>s.frontier.pets.owned[k]).filter(Number.isFinite);
  if([7,30,90].includes(d))console.log([words,seed,d,sum(w.tiles),full,sum(w.rare),pets.length,sum(pets),...w.raw,sum(w.made),sum(w.used),A.road(a).seen,sum(w.purchases),sum(s.smith.made),F.outfits.filter(x=>A.grade(a,x.id)===5).length,Math.round(old.totalSales),Math.round(off.totalSales)].join(','));
 }
}

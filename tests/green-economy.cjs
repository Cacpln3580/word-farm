const fs=require('fs'),{execFileSync}=require('child_process');
const t=Date.UTC(2026,11,27),day=86400000;
const base=execFileSync('git',['show','9f7a411:index.html'],{encoding:'utf8'}),cur=fs.readFileSync('index.html','utf8');
console.log('档,词,种子,策略,天,首板日,首锻日,满仓小时,首锻前缺板满仓小时,首传说日,传说款数,产业销售额,集市日,餐厅日,公会日,产业销售扣设施建设,期末金币');
for(const mode of ['原版','均衡','心愿','混合']){
 const h=mode==='原版'?base:cur;
 // Observe the same production and construction events on either version.
 const src=h.split('<script>')[1].split('</script>')[0]
  .replace('s.gold-=c.gold;s.inventory.wood-=c.wood;s.levels','s.facilitySpend+=c.gold;s.gold-=c.gold;s.inventory.wood-=c.wood;s.levels')
  .replace('s.inventory[k]+=amount;', "if(k==='plank'&&amount>0)s.boardTime||=t;s.inventory[k]+=amount;")
  .replace('v.stopped+=.25;', "v.stopped+=.25;if(!Object.values(v.made).some(Boolean)&&s.frontier.done.includes('tools')&&s.inventory.plank<s.processing.keep+(v.forge?(forgeGoal(s)?recipe(s,forgeGoal(s)).plank:0):4))s.blockedTime+=.25;");
 const F=new Function(src+';return WF')();
 const make=new Function('F','s',h.slice(h.indexOf('const AE='),h.indexOf('const ADV_NAMES='))+';return AE');
 for(const seed of [0,1,2])for(const old of [false,true])for(const words of [20,100,300]){
 const s=F.fresh(t);s.facilitySpend=s.blockedTime=0;F.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},t);
 if(old){
  for(const b of F.buildings)s.levels[b.id]=b.max;
  s.frontier.done=F.tech.map(x=>x.id);s.frontier.world.open=true;s.gold=50000;s.inventory.wood=100;
  for(const k in s.town.levels)s.town.levels[k]=20;
 }
 const A=make(F,s),a=A.normalize({v:3,autoTrain:true,...(seed?{seed:seed*73217}:{}),...(old?{storyDone:true,storyProgress:12,xp:3000,gear:30}:{})},t);
 if(old)A.newRound(a);
 if(mode==='心愿'){
  const p=A.progress(a);p.wish={id:'blade',rank:4,pause:false,complete:false};p.auto=true;s.village.plan=2;
 }
 let first=0,legend=0;
 const date=x=>x?Math.ceil((x-t)/day):0;
 for(let d=1;d<=90;d++){
  const now=t+(d-1)*day;
  F.addStudy(s,F.day(now),words/2,words/2,now);
  A.collectForge(a);
  for(let j=0;j<words;j++){
   if(mode==='混合'&&j%4<2)F.regionStep(s,{area:j%4?'forest':'lake',correct:j%10<7,auto:true});
   else {A.learn(a,j%10<7,j%2===0,now);A.hit(a,A.damage(a,10),now)}
  }
  F.settleAdventure(s,a,now);

  F.settle(s,now+day);
  if(Object.values(s.smith.made).some(Boolean))first||=d;
  A.collectForge(a);
  const count=F.outfits.filter(x=>A.grade(a,x.id)===5).length;
  if(count)legend||=d;
  const v=s.village;
  if([7,30,90].includes(d))console.log([old?'满':'新',words,seed,mode,d,date(v?.firstBoard||s.boardTime),first,s.smith.stopped,s.blockedTime,legend,count,Math.round(s.totalSales),...(v?v.done.map(date):['','','']),Math.round(s.totalSales-s.facilitySpend),Math.round(s.gold)].join(','));
 }
 }
}

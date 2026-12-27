const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8');
const t=Date.UTC(2026,11,27),hour=3600000,day=24*hour;
const engine=h=>vm.runInNewContext(h.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const F=engine(html);let s=F.fresh(t);
const A=vm.runInNewContext(html.slice(html.indexOf('const AE='),html.indexOf('const ADV_NAMES='))+'\nAE',{F,get s(){return s}});
const run=(seed=t)=>A.normalize({v:3,storyProgress:12,storyDone:true,autoRound:false,seed:seed>>>0},t);
const complete=a=>{for(let j=0;j<15;j++)A.hit(a,a.hp,t)};
{
 s.frontier.done=['camp','tools'];s.frontier.world.open=true;
 const a=run(),seen=new Set();
 let last=-1;
 for(let i=0;i<24;i++){
  A.newRound(a);const k=a.kit.school;assert.notEqual(k,last);last=k;seen.add(k);
  if(i%6===5){assert.equal(seen.size,6);seen.clear()}
  assert.equal(A.normalize(a,t).kit.school,k);
  complete(a);
 }
 assert.equal(a.kit.drops,0);assert.equal(Object.values(a.kit.boss).filter(Boolean).length,4);
 const m=A.normalize({v:3,mode:'endless',gear:38,xp:750,autoSkill:false,skills:{ice:2},bank:33,paused:true},t);
 assert.equal(m.gear,38);assert.equal(m.autoSkill,false);assert.equal(m.skills.ice,2);
 A.newRound(m);assert.equal(m.choices.length,3);A.learn(m,false,false,t);assert(m.bank>33);
 A.pick(m,m.choices[0]);m.paused=false;A.drain(m,t);
 const b=run();A.newRound(b);b.wave=4;b.hp=A.maxHP(b);A.hit(b,Math.ceil(b.hp/2));assert(b.weak);
 A.learn(b,false,false,t);assert(!b.weak);A.hit(b,1e6);assert.equal(b.kit.drops,1);
 for(let i=0;i<60;i++){
  A.newRound(b);b.wave=4;b.hp=1;A.learn(b,true,false,t);assert(b.kit.dry<5);
 }
 assert(F.outfits.slice(0,6).every(x=>A.grade(b,x.id)>0));
 const c=run();A.newRound(c);c.xp=3000;c.kit.stacks.blade[0]=80;c.kit.lock[0]=true;
 A.manage(c);assert.equal(A.grade(c,'blade'),1);assert.equal(c.kit.worn[0],'');
 c.kit.lock[0]=false;A.manage(c);assert.equal(A.wearing(c,'blade'),5);
 c.kit.recycle=true;c.kit.stacks.blade[4]++;A.manage(c);A.manage(c);assert.equal(c.kit.salvage,16);
 for(const id of ['bow','swift','shell','tide']){c.kit.stacks[id][0]=1;A.wear(c,id)}
 c.kit.bow=7;c.route=['lake','forest','town'];c.kit.tide=4;c.hp=1;c.wave=4;
 A.learn(c,true,false,t);assert.equal(c.kit.bow,0);assert.equal(c.kit.fry,1);
 A.hit(c,1e6,t);assert.equal(c.kit.wood,1);
 F.settleAdventure(s,c,t);const copy=JSON.stringify(s);
 F.settleAdventure(s,structuredClone(c),t);assert.equal(JSON.stringify(s),copy);
 const owned=s.frontier.pets.owned={fox:24,owl:0,goat:0,rabbit:8};
 for(const [i,school] of A.schools.entries()){
  const a=run();A.newRound(a);a.kit.school=i;if(i===2){a.wave=4;a.hp=A.maxHP(a)}assert.equal(A.companion(a),school[3]);
  for(let j=0;j<30;j++)A.learn(a,true,false,t);
  assert(a.kit.petHits>0,school[0]);
 }
 assert.equal(owned.fox,24);
}
{
 s=F.fresh(t);s.auto=false;s.processing.keep=2;s.inventory.plank=4;
 Object.assign(s.smith,{mine:1,forge:true,ore:6,target:'bow',blue:['forest']});
 const online=F.load(structuredClone(s),t);
 for(let i=1;i<=24;i++)F.settle(online,t+i*hour/4);
 F.settle(s,t+2*hour);assert.equal(s.smith.job.left,4);assert.equal(s.smith.ore,0);
 const paused=F.load(structuredClone(s),t+2*hour);paused.smith.pause=true;
 F.settle(paused,t+8*hour);assert.equal(paused.smith.job.left,4);
 paused.smith.target='blade';paused.smith.pause=false;F.settle(paused,t+12*hour);assert.equal(paused.smith.made.bow,1);
 F.settle(s,t+6*hour);assert.deepEqual(structuredClone(s.smith),structuredClone(online.smith));assert.equal(s.smith.ore,4);assert.equal(s.inventory.plank,2);
 const a=run();a.kit.lock[0]=true;assert(A.collectForge(a));assert(!A.collectForge(A.normalize(a,t)));assert.equal(a.kit.worn[0],'');
 s.smith.pond=true;assert.equal(F.recipe(s,F.kitBy('tide')).ore,7);
 F.settle(s,t+90*hour);assert.equal(s.smith.ore,48);
 console.log('PASS role, rotation, manual, locked, multi-kill, weak, pet, payouts, 6h forge, reload, full');
}
if(!process.env.ECON)return;
s=F.fresh(t);s.frontier.done=['camp'];s.frontier.world.open=true;
for(const fixed of [true,false]){
 const totals=Array(8).fill(0),words=Array(6).fill(0),counts=Array(6).fill(0);
 let pair=0;
 for(let i=1;i<=10000;i++){
  const a=run(t+73217*i);if(fixed)a.kit.policy=(i-1)%6;
  A.newRound(a);complete(a);
  A.skills.forEach(([id],j)=>totals[j]+=a.skills[id]);
  if(a.skills.pet&&a.skills.sword)pair++;
  if(i<=600){
   const m=run(t+73217*i);m.kit.policy=(i-1)%6;A.newRound(m);
   while(!m.finished&&m.words<1500)A.learn(m,m.words%10<7,m.words%2===0,t);
   words[m.kit.school]+=m.words;counts[m.kit.school]++;
  }
 }
 console.log(fixed?'fixed':'rotation',totals.join(' '),pair,'fixed round',words.map((v,i)=>v/counts[i]).join(' '));
}
for(const old of [false,true])for(const words of [20,100,300]){
 s=F.fresh(t);F.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},t);
 if(old){
  for(const b of F.buildings)s.levels[b.id]=b.max;
  s.frontier.done=F.tech.map(x=>x.id);s.frontier.world.open=true;s.gold=50000;s.inventory.wood=100;
  for(const k in s.town.levels)s.town.levels[k]=20;
 }
 const ctl=structuredClone(s);ctl.smith.build=false;
 const a=A.normalize({v:3,autoTrain:true,...(old?{storyDone:true,storyProgress:12,xp:3000,gear:30}:{})},t);
 if(old)A.newRound(a);
 let first=0,full=0,blue=0,auto=0,all=0;
 for(let d=1;d<=90;d++){
  const now=t+(d-1)*day;
  for(const v of [s,ctl])F.addStudy(v,F.day(now),words/2,words/2,now);
  A.collectForge(a);
  for(let j=0;j<words;j++){
   const z=A.learn(a,j%10<7,j%2===0,now);all+=z.kills;
   const q=A.hit(a,A.damage(a,10),now);auto+=q.kills;all+=q.kills;
  }
  F.settleAdventure(ctl,structuredClone(a),now);F.settleAdventure(s,a,now);
  for(const v of [s,ctl])F.settle(v,now+day);
  A.collectForge(a);
  if(a.kit.worn.some(Boolean))first||=d;
  if(a.kit.worn.every(Boolean))full||=d;
  if(s.smith.blue.length===4)blue||=d;
  if([7,30,90].includes(d))console.log(old?'old':'new',words,d,first,full,blue,s.smith.mine,s.smith.planks,Math.round(s.smith.stopped),Math.round(s.totalSales),Math.round(ctl.totalSales),Math.round(100*auto/all),F.outfits.filter(x=>A.grade(a,x.id)===5).length);
 }
}

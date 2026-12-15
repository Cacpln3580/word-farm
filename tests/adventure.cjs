const assert=require('node:assert/strict'),vm=require('node:vm');
const html=require('node:fs').readFileSync('index.html','utf8');
const F=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const start=Date.UTC(2026,0,1);
let s=F.fresh(start);
const A=vm.runInNewContext(html.slice(html.indexOf('const AE='),html.indexOf('const ADV_NAMES='))+'\nAE',{F,get s(){return s}});
const pay=a=>F.settleAdventure(s,a,start);
{
 const a=A.normalize({v:3,stage:9,storyProgress:9,round:61,reports:[{round:60}]},start);
 assert(!pay(a));assert.equal(s.gold,65);
 a.paused=true;A.hit(a,1e5,start);assert(!pay(a));
 a.paused=false;a.bank=0;
 A.hit(a,1e6,start);
 const retry=structuredClone(a);
 assert.equal(a.storyProgress,12);
 assert.equal(a.farm.runs,9);assert(pay(a));
 assert.equal(s.gold,65+90+36);assert.equal(s.inventory.wood,6+9);
 assert.equal(s.rewards.bag.mastery,1);
 s=F.load(JSON.parse(JSON.stringify(s)),start);
 assert(!pay(retry));assert(!pay(A.normalize(a,start)));
 A.newRound(a);assert(!pay(a));a.autoRound=false;
 A.hit(a,1e6,start);assert(a.finished&&pay(a));assert.equal(s.payout.runs,10);
 assert(!pay(a));A.hit(a,1e6,start);assert(!pay(a));
 // Choosing a less advanced snapshot must not pay out past milestones again.
 const older=A.normalize(null,start);
 assert(!pay(older));A.hit(older,1e6,start);assert(pay(older));
 assert.equal(s.rewards.bag.mastery,1);
}
{
 s=F.fresh(start);
 const a=A.normalize(null,start);a.words=1;
 assert.equal(A.damage(a,100,true),100);
 Object.assign(s.town.levels,{guild:20,library:20,school:20});
 assert.equal(A.damage(a,100,true),110);assert.equal(A.damage(a,10),10);
 for(let i=0;i<5;i++)A.hit(a,a.hp,start);
 assert.equal(a.xp,44);
 a.loot=9;assert.equal(A.train(a),1);a.loot=34;assert.equal(A.train(a,true),1);assert.equal(a.loot,20);
}
for(const words of [20,100,300])for(const town of [0,20]){
 s=F.fresh(start);Object.assign(s.town.levels,{guild:town,library:town,school:town});
 let a=A.normalize({v:3,autoTrain:true},start);
 for(let day=1;day<=90;day++){
  for(let j=0;j<words;j++){
   A.learn(a,j%4!==0,j%2===0,start);
   A.hit(a,A.damage(a,10),start);
  }
  pay(a);assert(!pay(a));a=A.normalize(a,start);
  assert.equal(s.gold-65,30*a.storyProgress+4*a.farm.runs);
  assert.equal(s.rewards.bag.harvest,Math.floor(a.farm.runs/20));
  assert.equal(s.rewards.bag.mastery,Math.floor(a.storyProgress/3));
  assert(a.gear<=100&&a.reports.length<=12);
  if([7,30,90].includes(day))console.log(words,town,day,a.storyProgress,a.farm.runs,s.gold-65,s.inventory.wood,s.rewards.bag.harvest,a.gear);
 }
}

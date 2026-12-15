// Run from repository root. Pass a Git revision to repeat on a historical engine.
const assert=require('node:assert/strict'),vm=require('node:vm');
const html=process.argv[2]?require('node:child_process').execFileSync('git',['show',process.argv[2]+':index.html'],{encoding:'utf8'}):require('node:fs').readFileSync('index.html','utf8');
const F=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const start=Date.UTC(2026,0,1),day=86400000;
for(const words of [20,100,300]){
 const s=F.fresh(start),f=s.frontier;
 // Observe every sample transfer without adding any production counters to saves.
 let balance=0,income=0,spent=0;
 Object.defineProperty(f,'samples',{get:()=>balance,set(v){
  assert(v>=0&&Number.isFinite(v));
  if(v>balance)income+=v-balance;else spent+=balance-v;
  balance=v;
 }});
 F.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},start);
 console.log('words day income spent balance tech camp facilities sales bond shared petTraining cropTraining commissions');
 for(let i=0;i<90;i++){
  const t=start+i*day;
  F.addStudy(s,F.day(t),words/2,words/2,t);
  F.settle(s,t+day);
  assert.equal(income-spent,f.samples);
  assert(f.pets.xp<=64&&Object.values(f.pets.owned).every(x=>x<=24));
  assert(f.commissions.count<=(i+2)*F.orders.length);
  if([7,30,90].includes(i+1))console.log([words,i+1,income,spent,balance,f.done.length,f.world.camp,Object.values(s.levels).reduce((x,y)=>x+y,0),Math.round(s.totalSales),Object.values(f.pets.owned).reduce((x,y)=>x+y,0),f.pets.xp,f.training.counts.pet,f.training.counts.crop,f.commissions.count].join(' '));
 }
}

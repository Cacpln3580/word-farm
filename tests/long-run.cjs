// node tests/long-run.cjs [old-revision | current] [shop] [quiz]
// Compare fragmented study on identical dates, counting actual debits and starts.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const rev=process.argv[2],shop=process.argv.includes('shop'),quiz=process.argv.includes('quiz');
const html=rev&&rev!=='current'?require('node:child_process').execFileSync('git',['show',rev+':index.html'],{encoding:'utf8'}):fs.readFileSync('index.html','utf8');
const F=vm.runInNewContext(html.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone});
const day=86400000,start=Date.UTC(2026,0,1,16);
for(const words of [20,100,300]){
 const s=F.fresh(start),f=s.frontier,tally={},first={};
 const names={'开始自然研修':'nature','开始伙伴训练':'pet','开始作物育种':'crop','自动喂养':'feed','自动委托':'order','能量兑换':'exchange','鱼塘收获':'pond'};
 // Read the engine log at insertion so its 35-entry retention cannot affect counts.
 Object.defineProperty(s,'events',{get:()=>({unshift({t,msg}){
  for(const [prefix,k] of Object.entries(names))if(msg.startsWith(prefix)){
   tally[k]=(tally[k]||0)+1;first[k]??=Math.floor((t-start)/day)+1;
  }
 },slice:()=>[]}),set(){}});
 F.rewardAction(s,{kind:'steward',mode:'smart',goal:'growth',trail:'forest',reserve:20,wheat:100,herb:0,invites:true,trainingAuto:true},start);
 if(shop)F.rewardAction(s,{kind:'energySettings',enabled:true,target:'both',reserve:100,budget:48},start);
 for(let i=0;i<90;i++){
  for(let slot=0;slot<10;slot++){
   const t=start+day*i+(slot+3)*day/16;
   const count=words*(slot+1)/20;
   if(quiz){
    F.settle(s,t);
    const batch=Array.from({length:words/10},(_,j)=>{
     const seq=i*words+slot*words/10+j+1;
     return {stream:'quiz-sim',date:F.day(t),seq,correct:seq%5!==0,word:seq.toString(16).padStart(16,'0'),isNew:seq%10===0};
    });
    assert.equal(F.applyContinuous(s,batch,t),batch.length);
    assert.equal(F.applyContinuous(s,batch,t),0);
   }else F.addStudy(s,F.day(t),count,count,t);
  }
  F.settle(s,start+(i+1)*day);
  assert.equal(tally.order||0,f.commissions.count);
  assert.equal(s.study,(quiz?words+words/10:1.5*words)*(i+1));
  assert([s.gold,s.energy,f.samples,...Object.values(s.inventory)].every(v=>Number.isFinite(v)&&v>=0));
  if([7,30,90].includes(i+1))console.log(words,i+1,['nature','pet','crop','feed','order','exchange','pond'].map(k=>tally[k]||0).join('/'),f.done.length,f.world.camp,Math.round(s.totalSales),f.samples,Math.round(s.energy),i===89?JSON.stringify(first):'');
 }
 if(!rev||rev==='current')for(const k of ['nature','pet','crop','feed','order'])assert(tally[k]>0,k+' never started for '+words);
}

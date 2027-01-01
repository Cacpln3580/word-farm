// Requires full repository history. Only synthetic data enters the historical engines.
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict'),{execFileSync}=require('node:child_process');
function load(s){return vm.runInNewContext(s.split('<script>')[1].split('</script>')[0]+'\nWF',{structuredClone})}
const cur=load(fs.readFileSync('index.html','utf8'));
for(const rev of ['d7b3cc3','0a9a525','9f7a411','8716366','6d67863','dc24c86','e6e6755','d82e5c0','ec1b886','333fa4a','be251e7','d07f3a0','3832943','0cb20b1','010f3db','3edafe9','0a77e19','f1a9a94','d11fd9d','21cdb63',process.env.WF_17||'e746bd6',process.env.WF_18||'a69ad79',process.env.WF_19||'1b9b75f']){
 const old=load(execFileSync('git',['show',rev+':index.html'],{encoding:'utf8'}));
 const s=old.fresh();s.gold=902;s.inventory.wheat=73;
 const day=cur.day();s.daily[day]={n:16,r:7};
 const c=cur.load(JSON.parse(JSON.stringify(s)));
 assert.equal(c.version,cur.VERSION);assert.equal(c.gold,902);assert.equal(c.inventory.wheat,73);assert.equal(c.study,39);assert.equal(c.newWords,16);assert.equal(c.reviewWords,7);assert.equal(cur.load(c).study,39);
 console.log(rev,s.version,'->',cur.VERSION,'OK');
}

// Isolated contract test, not a Zotero runtime or process memory measurement.
const {chromium}=require('playwright'), assert=require('node:assert/strict'),fs=require('fs'),{execFileSync}=require('child_process');
const dir=fs.mkdtempSync(require('path').join(require('os').tmpdir(),'wf-'));
execFileSync('unzip',['-q','zotero/word-farm.xpi','-d',dir]);
const manifest=JSON.parse(fs.readFileSync(dir+'/manifest.json','utf8'));
const target=manifest.applications.zotero;
// Regression for the generic 'incompatible' dialog in Zotero 10.0.11.
// https://github.com/zotero/zotero/blob/10.0.11/app/scripts/fetch_xulrunner#L246-L254
function requiredFields(m){
 return ['id','update_url','strict_max_version']
  .filter(k=>!m.applications?.zotero?.[k])
  .map(k=>'applications.zotero.'+k+' not provided');
}
assert.deepEqual(requiredFields(manifest),[]);
const previous=structuredClone(manifest);
delete previous.applications.zotero.update_url;
assert.deepEqual(requiredFields(previous),['applications.zotero.update_url not provided']);
assert.equal(manifest.version,'0.1.3');
assert.equal(target.update_url,'https://raw.githubusercontent.com/Cacpln3580/word-farm/68367587134f43c07218cf2d14f12ea226cf4f36/zotero/updates.json');
const feed=JSON.parse(fs.readFileSync('zotero/updates.json','utf8'));
assert.deepEqual(feed.addons[target.id].updates,[]);
console.log('PASS Zotero 10.0.11 required fields and pinned empty update manifest');
assert.equal(target.id,'reader@word-farm.local');
assert.equal(target.strict_min_version,'7.0');
assert.equal(target.strict_max_version,'10.*');
assert(!fs.existsSync(dir+'/dict'));
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-precise-memory-info']});
 try{
 const p=await b.newPage({viewport:{width:420,height:430}});
 p.setDefaultTimeout(3000);
 p.on('pageerror',e=>{throw e});
 await p.setContent(`<style>
 *{box-sizing:border-box}
 body{background:#e6f1e5;font:14px system-ui;color:#244735;margin:20px}
 #menu{display:flex;flex-direction:column;gap:8px;max-width:198px;padding:8px;background:#fafafa;border:1px solid #ddd;border-radius:8px;box-shadow:0 4px 15px #173f4626}
 #tools{display:flex;gap:4px}
 #tools button{width:19px;height:17px;border:none;border-radius:3px}
 #toggle{display:flex}#toggle button{flex:1;height:22px}
 .section{padding:5px 0;border-top:1px solid #d7dad7}
 </style>
 <b>词野 · 选区菜单模拟测试</b><p>Figure 1. <mark>Sketch</mark> of the geometry</p>
 <div id="menu"><div id="tools"></div>
 <div id="toggle"><button>高亮</button><button>下划线</button></div>
 <div class="custom-sections"><div class="section" id="popup"></div><div class="section" id="otherPlugin">其他插件菜单</div></div></div>`);
 await p.evaluate(()=>{
  for(const color of ['#ffc900','#ff7267','#52bc67','#3da5f9','#be70e1','#da60b4','#f0944c','#aaa']){
   const n=document.createElement('button');n.style.background=color;document.querySelector('#tools').append(n);
  }
  window.hits=0;document.querySelector('#toggle button').onclick=()=>hits++;
  window.resources=0;
 });
 await p.evaluate(()=>{
  window.PathUtils={join:(...a)=>a.join('/'),profileDir:'test'};
  window.IOUtils={exists:()=>!!window.saved,readJSON:()=>structuredClone(window.saved),
   writeJSON:(path,d)=>{if(window.fail)throw Error();window.saved=structuredClone(d)},
   writeUTF8:(path,data)=>window.txt=data};
  const menu=document.createElement('div');menu.id='menu_ToolsPopup';menu.hidden=true;document.body.append(menu);
  document.createXULElement=name=>document.createElement(name);
  window.Zotero={getMainWindow:()=>window.noMain?null:window,getMainWindows:()=>[window],Reader:{
   registerEventListener:(type,fn)=>{if(type==='renderTextSelectionPopup')window.hook=fn},
   unregisterEventListener:()=>window.hook=null},
   File:{getContentsFromURLAsync:()=>{resources++;throw Error('XPI resource access disabled')},pathToFile:()=>({reveal(){}})}};
  window.pick=(text,doc=document)=>hook({doc,params:{annotation:{text}},append:n=>doc.querySelector('#popup').append(n)});
 });
 await p.addScriptTag({path:dir+'/bootstrap.js'});
 const mem=async()=>{await p.requestGC();return p.evaluate(()=>performance.memory.usedJSHeapSize)};
 await p.evaluate(()=>startup({id:'test',rootURI:''}));
 const before=await mem();
 await p.evaluate(()=>{window.noMain=true;pick('Sketch')});
 const input=p.locator('.wf-reader input');
 await input.waitFor({state:'attached'});
 assert.match(await input.inputValue(),/草图/);
 const bounds=async()=>p.evaluate(()=>{
  const node=s=>document.querySelector(s),box=s=>node(s).getBoundingClientRect();
  const card=box('.wf-reader'),menu=box('#menu');
  return card.left>=menu.left&&card.right<=menu.right&&card.top>=box('#toggle').bottom&&card.bottom<=box('#otherPlugin').top&&node('.wf-reader').scrollWidth<=node('.wf-reader').clientWidth+1;
 });
 assert(await bounds());
 await p.getByText('高亮',{exact:true}).click();assert.equal(await p.evaluate(()=>hits),1);
 await p.evaluate(()=>{window.noMain=false});
 await p.screenshot({path:'docs/screens/zotero-contract.png'});
 const first=await mem();
 assert.match(await p.locator('.wf-reader').innerText(),/示意图/);
 assert.match(await p.locator('.wf-reader').textContent(),/素描/);
 const openHeight=(await p.locator('.wf-reader').boundingBox()).height;
 await p.getByLabel('收起词卡').click();
 assert((await p.locator('.wf-reader').boundingBox()).height<openHeight);
 await p.getByText('查词 · sketch').click();
 assert.match(await input.inputValue(),/草图/);
 for(const [width,scale] of [[198,1.5],[168,1],[198,2]]){
  await p.evaluate(([w,z])=>{const m=document.querySelector('#menu');m.style.width=w+'px';m.style.zoom=z},[width,scale]);
  assert(await bounds());
  await p.locator('summary').click();assert(await bounds());
  await p.locator('summary').click();
 }
 await p.evaluate(()=>{document.querySelector('#menu').style.zoom=1;pick('“Equations”')});
 await input.waitFor({state:'attached'});
 assert.match(await input.inputValue(),/方程式/);
 await p.getByLabel('原形或原词').selectOption({label:'equations'});
 assert.match(await input.inputValue(),/方程式/);
 await p.getByLabel('原形或原词').selectOption({label:'equation'});
 assert.match(await input.inputValue(),/方程式/);
 await p.evaluate(()=>{pick('equations');pick('deposits')});
 await input.waitFor({state:'attached'});assert.equal(await input.inputValue(),'沉积物');
 await p.evaluate(()=>{
  const other=document.implementation.createHTMLDocument();other.body.innerHTML='<div id="popup"></div>';
  window.other=other;pick('equations',other);
 });
 await p.waitForFunction(()=>other.querySelector('input')?.value.includes('方程式'));
 assert.equal(await input.inputValue(),'沉积物');
 await p.evaluate(()=>window.fail=true);
 await p.getByText('收藏',{exact:true}).click();await p.getByText(/保存失败/).waitFor();
 await p.evaluate(()=>{window.fail=false;const n=[...document.querySelectorAll('button')].find(x=>x.textContent==='收藏');n.click();n.click()});
 await p.getByText(/已收进/).waitFor();
 await p.evaluate(async()=>{await shutdown();await startup({id:'test',rootURI:''});pick('deposits')});
 await p.getByText(/已收进/).waitFor();
 p.once('dialog',d=>d.accept('科研英语'));
 await p.locator('summary').click();await p.getByText('新建词本').click();
 await p.waitForFunction(()=>window.saved.current===1);
 await p.locator('summary').click();await input.fill('存款');await p.getByText('收藏',{exact:true}).click();await p.getByText(/已收进科研英语/).waitFor();
 await p.evaluate(()=>exportBook(saved.books[1]));
 assert.equal(await p.evaluate(()=>txt),'deposit\t存款\n');
 assert.deepEqual(await p.evaluate(()=>saved.books.map(b=>b.words)),[{deposit:'沉积物'},{deposit:'存款'}]);
 await p.evaluate(()=>{for(const s of ['A sentence','', 'a'.repeat(90)])pick(s)});
 assert.equal(await input.count(),0);
 await p.evaluate(()=>{window.original=dictionaryParts.slice();dictionaryParts.fill(()=>'{');buckets.clear();pick('unknown')});
 await p.getByText('词典加载失败').waitFor();
 await p.evaluate(()=>{dictionaryParts.splice(0,dictionaryParts.length,...original);delete window.original;pick('zzlabterm')});
 await p.getByText('词典未收录').waitFor();
 const result=await p.evaluate(async()=>{
  const words="equations deposits heat transfer two-phase nanofluid convection graphene coefficient pressure analysis data velocity laminar turbulent water adsorption shear entropy enthalpy".split(' ');
  const ms=[];
  for(let i=0;i<100;i++){
   const start=performance.now();pick(words[i%20]);
   while(!document.querySelector('input')&&performance.now()-start<1000)await new Promise(r=>setTimeout(r,1));
   if(!document.querySelector('input')?.value||buckets.size>3)throw Error('failure at '+i);
   ms.push(performance.now()-start);
  }
  ms.sort((a,b)=>a-b);return [ms[50],ms[95],buckets.size];
 });
 const after=await mem();
 await p.evaluate(async()=>{pick('');await shutdown()});
 assert.equal(await p.evaluate(()=>hook),null);
 console.log('100/100 [median,p95,parts]',result,'JS heap bytes',before,first,after,await mem());
 assert.equal(await p.locator('#wordfarm-reader-tools').count(),0);
 await p.evaluate(async()=>{
  await startup({id:'test',rootURI:''});
  onMainWindowLoad({window});
 });
 const tools=p.locator('#wordfarm-reader-tools');
 assert.equal(await tools.count(),1);
 await tools.dispatchEvent('command');
 const panel=p.locator('#wordfarm-reader-tools-panel');
 const field=panel.getByPlaceholder('手动输入一个英文词');
 await field.fill('equations');await field.press('Enter');
 const definition=panel.locator('.wf-reader input');
 await definition.waitFor({state:'attached'});
 assert.match(await definition.inputValue(),/方程式/);
 await p.evaluate(()=>shutdown());
 assert.equal(await panel.count(),0);
 assert.equal(await tools.count(),0);
 assert.equal(await p.evaluate(()=>resources),0);
 const all=await p.evaluate(()=>dictionaryParts.reduce((n,part)=>n+Object.keys(JSON.parse(part())).length,0));
 assert.equal(all,86179);
 console.log('PASS 86179 entries without URL reads, Sketch, narrow menus, siblings, zoom and controls');
 console.log('PASS packaged manifest 7–10, standalone storage, menu lookup and cleanup');
 const txt=await p.evaluate(()=>window.txt);
 const game=await b.newPage();
 await game.route('**/*',r=>r.fulfill({body:fs.readFileSync('index.html','utf8').replace('wordInit();cloudUI();pendingUI();render();','window.parseTest=parseWordText;wordInit();cloudUI();pendingUI();render();'),contentType:'text/html;charset=utf-8'}));
 await game.goto('http://localhost:3315/');
 const book=await game.evaluate(t=>parseTest(t),txt);
 assert.equal(book.entries[0].zh,'存款');
 }finally{await b.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

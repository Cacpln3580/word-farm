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
assert.equal(manifest.version,'0.1.2');
assert.equal(target.update_url,'https://raw.githubusercontent.com/Cacpln3580/word-farm/68367587134f43c07218cf2d14f12ea226cf4f36/zotero/updates.json');
const feed=JSON.parse(fs.readFileSync('zotero/updates.json','utf8'));
assert.deepEqual(feed.addons[target.id].updates,[]);
console.log('PASS Zotero 10.0.11 required fields and pinned empty update manifest');
assert.equal(target.id,'reader@word-farm.local');
assert.equal(target.strict_min_version,'7.0');
assert.equal(target.strict_max_version,'10.*');
assert.equal(fs.readdirSync(dir+'/dict').length,64);
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-precise-memory-info']});
 try{
 const p=await b.newPage({viewport:{width:420,height:430}});
 p.setDefaultTimeout(3000);
 p.on('pageerror',e=>{throw e});
 await p.setContent('<body style="padding:22px;background:#ebefe9;font:14px system-ui;color:#244735"><b>词野 · 选区事件测试（模拟）</b><p>The <mark>equations</mark> describe heat transfer.</p><div id="popup"></div></body>');
 await p.exposeFunction('read',s=>fs.readFileSync(dir+'/'+s,'utf8'));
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
   File:{getContentsFromURLAsync:async path=>{if(window.broken)throw Error();return read(path)},pathToFile:()=>({reveal(){}})}};
  window.pick=(text,doc=document)=>hook({doc,params:{annotation:{text}},append:n=>doc.querySelector('#popup').append(n)});
 });
 await p.addScriptTag({path:dir+'/bootstrap.js'});
 const mem=async()=>{await p.requestGC();return p.evaluate(()=>performance.memory.usedJSHeapSize)};
 await p.evaluate(()=>startup({id:'test',rootURI:''}));
 const before=await mem();
 await p.evaluate(()=>{window.noMain=true;pick('“Equations”')});
 const input=p.locator('.wf-reader input');
 await input.waitFor();
 assert.match(await input.inputValue(),/方程式/);
 await p.evaluate(()=>{window.noMain=false});
 await p.screenshot({path:'docs/screens/zotero-contract.png'});
 const first=await mem();
 await p.evaluate(()=>{pick('equations');pick('deposits')});
 await input.waitFor();assert.equal(await input.inputValue(),'沉积物');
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
 await p.getByText('新建').click();
 await p.waitForFunction(()=>window.saved.current===1);
 await input.fill('存款');await p.getByText('收藏',{exact:true}).click();await p.getByText(/已收进科研英语/).waitFor();
 await p.evaluate(()=>exportBook(saved.books[1]));
 assert.equal(await p.evaluate(()=>txt),'deposit\t存款\n');
 assert.deepEqual(await p.evaluate(()=>saved.books.map(b=>b.words)),[{deposit:'沉积物'},{deposit:'存款'}]);
 await p.evaluate(()=>{for(const s of ['A sentence','', 'a'.repeat(90)])pick(s)});
 assert.equal(await input.count(),0);
 await p.evaluate(()=>{window.broken=true;buckets.clear();pick('unknown')});
 await p.getByText('词典加载失败').waitFor();
 await p.evaluate(()=>{window.broken=false;pick('zzlabterm')});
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
 await definition.waitFor();
 assert.match(await definition.inputValue(),/方程式/);
 await p.evaluate(()=>shutdown());
 assert.equal(await panel.count(),0);
 assert.equal(await tools.count(),0);
 console.log('PASS packaged manifest 7–10, standalone storage, menu lookup and cleanup');
 const txt=await p.evaluate(()=>window.txt);
 const game=await b.newPage();
 await game.route('**/*',r=>r.fulfill({body:fs.readFileSync('index.html','utf8').replace('wordInit();cloudUI();pendingUI();render();','window.parseTest=parseWordText;wordInit();cloudUI();pendingUI();render();'),contentType:'text/html;charset=utf-8'}));
 await game.goto('http://localhost:3315/');
 const book=await game.evaluate(t=>parseTest(t),txt);
 assert.equal(book.entries[0].zh,'存款');
 }finally{await b.close();fs.rmSync(dir,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1});

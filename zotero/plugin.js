// Built after reader/lookup.js spelling, extras and guesses by build.py.
const science = {
 equation:['方程式、等式'], deposit:['沉积物','存款'], 'two-phase':['两相的'],
 flux:['通量'], conduction:['传导'], convection:['对流'], diffusion:['扩散'],
 nanofluid:['纳米流体'], conductivity:['电导率、热导率'], interface:['界面'],
 entropy:['熵'], enthalpy:['焓'], graphene:['石墨烯'], gradient:['梯度'],
 substrate:['基底、底物'], superhydrophobic:['超疏水的'], viscosity:['黏度'],
 turbulent:['湍流的'], laminar:['层流的'], condenser:['冷凝器'], shear:['剪切'],
 biocompatibility:['生物相容性'], adsorption:['吸附'], convergence:['收敛'],
 regression:['回归'], variance:['方差'], coefficient:['系数'], eigenvalue:['特征值']
};
function token(text) {
 if(typeof text!=='string'||text.length>100)return '';
 const w=spelling(text).replace(/[‒–−]/g,'-').replace(/^[“‘"'([{<]+|[”’"')\]}>.,;:!?，。]+$/g,'');
 return w.length<=64&&/^[a-z]+(?:['-][a-z]+)*$/.test(w)?w:'';
}
const visible=new Set(), buckets=new Map(), cards=new WeakMap(), menuID='wordfarm-reader-tools';
let baseURI, enabled=false, db, loading, writes=Promise.resolve();
async function entry(w){
 const id=Array.from(w).reduce((a,c)=>a+c.charCodeAt(0),0)%64;
 if(!buckets.has(id)){
  if(buckets.size>=3)buckets.delete(buckets.keys().next().value);
  const task=Zotero.File.getContentsFromURLAsync(baseURI+'dict/'+id+'.json').then(JSON.parse);
  buckets.set(id,task);
  task.catch(()=>{if(buckets.get(id)===task)buckets.delete(id)});
 }
 const data=await buckets.get(id);
 return Object.hasOwn(data,w)?data[w]:null;
}
async function lookup(w){
 const row=await entry(w);
 const roots=row?.[2]?.length?row[2]:row?.[1]?.length?[]:guesses(w);
 const matches=[];
 for(const key of new Set([...roots,w])){
  if(!token(key))continue;
  const r=w===key?row:await entry(key);
  const senses=new Map();
  for(const x of [...(Object.hasOwn(science,key)?science[key]:[]),...(Object.hasOwn(extras,key)?extras[key]:[])])senses.set(x,'词野补充');
  for(const x of r?.[1]||[])if(!senses.has(x))senses.set(x,'ECDICT');
  if(senses.size||w===key)matches.push({key,ipa:r?.[0]||'',senses});
 }
 return matches;
}
function storage(){
 // Zotero 10 injects these into the plugin sandbox. A standalone reader
 // may outlive the main library window. Keep a fallback for older hosts.
 const paths=typeof PathUtils!=='undefined'?PathUtils:Zotero.getMainWindow()?.PathUtils;
 const io=typeof IOUtils!=='undefined'?IOUtils:Zotero.getMainWindow()?.IOUtils;
 if(!paths?.profileDir||!io)throw Error('profile unavailable');
 return {io,path:paths.join(paths.profileDir,'word-farm-reader.json')};
}
function check(data){
 if(data?.version!==1||!Array.isArray(data.books)||!data.books[data.current]||
  !data.books.every(b=>typeof b.name==='string'&&b.words&&typeof b.words==='object'&&!Array.isArray(b.words)&&
   Object.entries(b.words).every(([k,v])=>token(k)===k&&typeof v==='string')))throw Error('invalid library');
 return data;
}
async function library(){
 if(db)return db;
 if(!loading)loading=(async()=>{
  const {io,path}=storage();
  db=await io.exists(path)?check(await io.readJSON(path)):{version:1,current:0,auto:true,books:[{name:'阅读生词',words:{}}]};
  return db;
 })().finally(()=>loading=null);
 return loading;
}
// Serialize changes across tabs and publish a snapshot only after atomic replacement.
function update(edit){
 const task=writes.then(async()=>{
  const next=JSON.parse(JSON.stringify(await library()));
  if(edit(next)===false)return db;
  const {io,path}=storage();
  await io.writeJSON(path,check(next),{tmpPath:path+'.tmp'});
  return db=next;
 });
 writes=task.catch(()=>{});
 return task;
}
function add(index,key,zh){
 return update(data=>{
  const words=data.books[index].words;
  if(Object.hasOwn(words,key))return false;
  if(!token(key)||!zh.trim())throw Error();
  words[key]=zh.trim();
 });
}
async function exportBook(book){
 const {io,path}=storage();
 const out=path+'.'+Date.now()+'.txt';
 const lines=Object.entries(book.words).map(([k,v])=>k+'\t'+v.replace(/\s+/g,' '));
 if(!lines.length)throw Error();
 await io.writeUTF8(out,lines.join('\n')+'\n',{noOverwrite:true});
 Zotero.File.pathToFile(out).reveal();
}
function el(parent,tag,text='',style=''){
 const n=parent.ownerDocument.createElementNS('http://www.w3.org/1999/xhtml',tag);
 n.style.cssText='font:inherit;color:inherit;box-sizing:border-box;'+style;
 n.textContent=text;parent.append(n);return n;
}
function line(parent){return el(parent,'div','','display:flex;gap:5px;align-items:center;margin:4px 0')}
function button(parent,label,action){
 const n=el(parent,'button',label,'border:1px solid #94b8a5;border-radius:5px;background:#edf6ef;padding:3px 6px;cursor:pointer;white-space:nowrap');
 n.type='button';n.onclick=action;return n;
}
function select(parent,items,index=0){
 const n=el(parent,'select','','flex:1;min-width:0;border:1px solid #abc9b9;border-radius:4px;background:white;padding:3px');
 for(const label of items)el(n,'option',label);
 n.selectedIndex=index;return n;
}
function card(doc,append,word){
 const root=doc.createElementNS('http://www.w3.org/1999/xhtml','div');
 root.className='wf-reader';
 root.style.cssText='background:#fafbf4;color:#234538;font:13px/1.4 system-ui;padding:6px 9px;border-radius:8px;width:min(310px,85vw);max-height:45vh;overflow:auto;text-align:left;user-select:text';
 for(const type of ['mousedown','pointerdown','click','keydown'])root.addEventListener(type,e=>{if(e.key!=='Escape')e.stopPropagation()});
 for(const ref of visible)if(!ref.deref()?.isConnected)visible.delete(ref);
 visible.add(new WeakRef(root));
 append(root);
 let request=0;
 const alive=()=>enabled&&cards.get(doc)===root;
 async function show(manual=false){
  const id=++request;
  root.replaceChildren();root.textContent='读取本机词本…';
  let data;
  try{data=await library()}catch{root.textContent='词本读取失败，已保护原文件';button(root,'重试',()=>show(manual));return}
  if(!alive()||id!==request)return;
  root.replaceChildren();
  if(!manual&&!data.auto){button(root,'查词',()=>show(true));return}
  root.textContent='查询中…';
  let rows,failed=false;
  try{rows=await lookup(word)}catch{failed=true;rows=[{key:word,ipa:'',senses:new Map()}]}
  if(!alive()||id!==request)return;
  let index=data.current,choice=rows.findIndex(r=>Object.hasOwn(data.books[index].words,r.key));
  function draw(){
   if(!alive()||id!==request)return;
   root.replaceChildren();
   const book=data.books[index],r=rows[choice],key=r.key;
   const old=Object.hasOwn(book.words,key)?book.words[key]:'';
   const top=line(root),forms=select(top,rows.map(x=>x.key),choice);
   forms.onchange=()=>{choice=forms.selectedIndex;draw()};
   el(top,'small','原文 '+word,'max-width:105px;overflow-wrap:anywhere');
   button(top,'发音',()=>{
    const w=Zotero.getMainWindow();
    const voice=w.speechSynthesis?.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));
    if(!voice){status.textContent='没有可用的本机英语语音';return}
    const utter=new w.SpeechSynthesisUtterance(key);utter.voice=voice;utter.lang=voice.lang;
    utter.onerror=()=>status.textContent='本机发音失败';w.speechSynthesis.speak(utter);
   });
   if(r.ipa)el(root,'small','/'+r.ipa+'/');
   const options=[...(old?[[old,'本机词本']]:[]),...r.senses];
   const input=el(root,'input','','display:block;width:100%;background:white;border:1px solid #abc9b9;border-radius:4px;padding:5px;font-weight:600');
   input.value=options[0]?.[0]||'';input.placeholder='填写中文释义';input.maxLength=300;
   const more=el(root,'details');
   el(more,'summary',failed?'词典加载失败':options.length?'更多释义 · '+options[0][1]:'词典未收录');
   for(const [sense,source] of options){
    const pick=button(more,sense+' · '+source,()=>{input.value=sense;more.open=false;refresh()});
    pick.style.whiteSpace='normal';pick.style.width='100%';
   }
   if(failed)button(root,'重新查词',()=>show(true));
   const bottom=line(root),books=select(bottom,data.books.map(b=>b.name),index);
   async function change(name){
    const selected=books.selectedIndex;
    try{
     data=await update(d=>{
      if(name&&!d.books.some(b=>b.name===name))d.books.push({name,words:{}});
      d.current=name?d.books.findIndex(b=>b.name===name):selected;
     });
     index=data.current;draw();
    }catch{books.selectedIndex=index;status.textContent='保存失败，请重试'}
   }
   books.onchange=()=>change();
   button(bottom,'新建',()=>{
    const name=Zotero.getMainWindow().prompt('新建本机词本')?.trim().slice(0,40);
    if(name)change(name);
   });
   const save=button(bottom,'收藏',async()=>{
    save.disabled=true;
    try{
     data=await add(index,key,input.value);draw();
    }catch{save.disabled=false;status.textContent='保存失败，请重试'}
   });
   const status=el(root,'small');
   function refresh(){
    const valid=/[\u3400-\u9fff]/.test(input.value)&&input.value.length<=300;
    save.disabled=!!old||!valid;
    if(!valid){status.textContent='请填中文释义（最多 300 字）';return}
    status.textContent=old?(old===input.value?'已收进'+book.name+' · 仅本机':'原义已保留，请换本另存'):'仅本机';
   }
   input.oninput=refresh;refresh();
  }
  choice=Math.max(0,choice);draw();
 }
 cards.get(doc)?.remove();cards.set(doc,root);
 void show(append.manual);
}
function selection({doc,params,append}){
 const w=token(params?.annotation?.text);
 if(!w){cards.get(doc)?.remove();cards.delete(doc);return}
 card(doc,append,w);
}
async function settings(win){
 const doc=win.document;
 doc.getElementById(menuID+'-panel')?.remove();
 const panel=el(doc.documentElement,'div','','position:fixed;right:20px;top:55px;z-index:2147483647;background:#fafbf4;color:#234538;font:14px system-ui;border-radius:12px;padding:12px;box-shadow:0 4px 28px #0004');
 panel.id=menuID+'-panel';
 const title=line(panel);
 el(title,'strong','词野 · 本机词本','flex:1');
 button(title,'关闭',()=>{cards.delete(doc);panel.remove()});
 const message=el(panel,'small');
 try{
  let data=await library();
  button(panel,'自动查词 · '+(data.auto?'开':'关'),async()=>{
   try{await update(d=>{d.auto=!d.auto});settings(win)}catch{message.textContent='保存失败'}
  });
  const search=line(panel),field=el(search,'input','','background:white;border:1px solid #abc9b9;padding:5px');
  field.placeholder='手动输入一个英文词';
  const result=el(panel,'div');
  const append=n=>result.replaceChildren(n);append.manual=true;
  const run=button(search,'查词',()=>{
   const w=token(field.value);cards.delete(doc);result.replaceChildren();
   if(!w){message.textContent='未取得文字，请输入一个英文词';return}
   message.textContent='';card(doc,append,w);
  });
  field.onkeydown=e=>{if(e.key==='Enter')run.click()};
  const bottom=line(panel);
  button(bottom,'导出当前词本 TXT',async()=>{
   try{
    const book=db.books[db.current];
    if(!Object.keys(book.words).length){message.textContent=book.name+' 为空';return}
    await exportBook(book);message.textContent='已导出 '+book.name;
   }catch{message.textContent='导出或打开文件夹失败'}
  });
  button(bottom,'刷新',()=>settings(win));
  el(panel,'small','当前本 · '+data.books[data.current].name+'（查词后可切换）');
  field.focus();
 }catch{message.textContent='读取失败，请先备份配置目录中的词本'}
}
function onMainWindowLoad({window:win}){
 const doc=win.document, menu=doc.getElementById('menu_ToolsPopup');
 if(!menu||doc.getElementById(menuID))return;
 const item=doc.createXULElement('menuitem');item.id=menuID;
 item.setAttribute('label','词野 · 查词与导出…');
 item.addEventListener('command',()=>settings(win));menu.append(item);
}
function onMainWindowUnload({window:win}){
 for(const id of [menuID,menuID+'-panel'])win.document.getElementById(id)?.remove();
}
async function startup({rootURI,id}){
 await Zotero.initializationPromise;
 baseURI=rootURI;enabled=true;
 Zotero.Reader.registerEventListener('renderTextSelectionPopup',selection,id);
 for(const win of Zotero.getMainWindows())onMainWindowLoad({window:win});
}
async function shutdown(){
 enabled=false;
 for(const ref of visible)ref.deref()?.remove();
 visible.clear();
 Zotero.Reader.unregisterEventListener('renderTextSelectionPopup',selection);
 for(const win of Zotero.getMainWindows())onMainWindowUnload({window:win});
 await writes;buckets.clear();db=null;
}
function install(){}
function uninstall(){}

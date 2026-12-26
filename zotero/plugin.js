// Built after reader/lookup.js spelling, extras and guesses by build.py.
const science = {
 sketch:['示意图、草图'], equation:['方程式、等式'], deposit:['沉积物','存款'], 'two-phase':['两相的'],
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
let enabled=false, db, loading, writes=Promise.resolve();
function entry(w){
 const id=Array.from(w).reduce((a,c)=>a+c.charCodeAt(0),0)%dictionaryParts.length;
 if(!buckets.has(id)){
  const data=JSON.parse(dictionaryParts[id]());
  if(buckets.size>=3)buckets.delete(buckets.keys().next().value);
  buckets.set(id,data);
 }
 const data=buckets.get(id);
 return Object.hasOwn(data,w)?data[w]:null;
}
function lookup(w){
 let failed=false;
 function read(key){
  try{return entry(key)}catch{failed=true;return null}
 }
 const row=read(w);
 const roots=row?.[2]?.length?row[2]:row?.[1]?.length?[]:guesses(w);
 const rows=[];
 for(const key of new Set([...roots,w])){
  if(!token(key))continue;
  const r=w===key?row:read(key);
  const senses=new Map();
  for(const x of [...(Object.hasOwn(science,key)?science[key]:[]),...(Object.hasOwn(extras,key)?extras[key]:[])])senses.set(x,'词野补充');
  for(const x of r?.[1]||[])if(!senses.has(x))senses.set(x,'ECDICT');
  if(senses.size||w===key)rows.push({key,ipa:r?.[0]||'',senses});
 }
 return {rows,failed};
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
function line(parent){return el(parent,'div','','display:flex;min-width:0;gap:4px;align-items:center;margin:3px 0')}
function button(parent,label,action){
 const n=el(parent,'button',label,'display:inline-flex;align-items:center;justify-content:center;width:auto;max-width:100%;height:auto;min-height:23px;flex:none;border:1px solid #94b8a5;border-radius:5px;background:#edf6ef;padding:2px 5px;cursor:pointer;white-space:nowrap;overflow-wrap:anywhere');
 n.type='button';n.onclick=action;return n;
}
function select(parent,items,index=0){
 const n=el(parent,'select','','flex:1 1 0;width:0;min-width:0;max-width:100%;height:24px;border:1px solid #abc9b9;border-radius:4px;background:white;padding:3px');
 for(const label of items)el(n,'option',label);
 n.selectedIndex=index;return n;
}
function card(doc,append,word){
 const root=doc.createElementNS('http://www.w3.org/1999/xhtml','div');
 root.className='wf-reader';
 // Stay in the host's normal flow, including when another extension
 // has contributed its own section. Never widen or reposition the popup.
 root.style.cssText='display:block;position:static;box-sizing:border-box;min-width:0;width:100%;max-width:100%;contain:inline-size;max-height:38vh;overflow:auto;overflow-wrap:anywhere;white-space:normal;background:#f4f8f1;color:#234538;font:12px/1.4 system-ui;padding:4px 5px;border-radius:6px;text-align:left;user-select:text';
 if(append.manual)root.style.width='min(266px,72vw)';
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
  const {rows,failed}=lookup(word);
  let index=data.current,choice=rows.findIndex(r=>Object.hasOwn(data.books[index].words,r.key));
  function draw(){
   if(!alive()||id!==request)return;
   root.replaceChildren();
   const book=data.books[index],r=rows[choice],key=r.key;
   const old=Object.hasOwn(book.words,key)?book.words[key]:'';
   const top=line(root);
   if(rows.length>1){
    const forms=select(top,rows.map(x=>x.key),choice);
    forms.setAttribute('aria-label','原形或原词');
    forms.onchange=()=>{choice=forms.selectedIndex;draw()};
   }else el(top,'strong',key,'font-weight:700;font-size:14px;flex:1;min-width:0;overflow-wrap:anywhere');
   button(top,'发音',()=>{
    const w=Zotero.getMainWindow()||doc.defaultView;
    const voice=w.speechSynthesis?.getVoices().find(v=>v.localService&&/^en/i.test(v.lang));
    if(!voice){status.textContent='没有可用的本机英语语音';return}
    const utter=new w.SpeechSynthesisUtterance(key);utter.voice=voice;utter.lang=voice.lang;
    utter.onerror=()=>status.textContent='本机发音失败';w.speechSynthesis.speak(utter);
   });
   if(!append.manual){
    const fold=button(top,'−',()=>{
     root.replaceChildren();
     const open=button(root,'查词 · '+word,draw);
     open.style.cssText+=';display:block;overflow:hidden;text-overflow:ellipsis';
     open.title='展开词卡';
    });
    fold.title='收起词卡';fold.setAttribute('aria-label',fold.title);
   }
   const sub=[r.ipa?'/'+r.ipa+'/':'',key!==word?'原文 '+word:''].filter(Boolean).join(' · ');
   if(sub)el(root,'div',sub,'font-size:11px;color:#516b5d');
   // Inflections with only a dictionary pointer can be saved under the
   // original spelling too. Show the lemma as the source of that gloss.
   const lemma=rows.find(x=>x.senses.size);
   const senses=r.senses.size||!lemma?r.senses:[...lemma.senses].map(([v,src])=>[v,lemma.key+' · '+src]);
   const options=[...(old?[[old,'本机词本']]:[]),...senses];
   const gloss=el(root,'div','','margin:3px 0 5px;font-size:13px;font-weight:600;overflow-wrap:anywhere;white-space:normal');
   if(failed){
    el(root,'div','词典加载失败','color:#964620');
    button(root,'重新查词',()=>show(true));
   }else if(!options.length)el(root,'div','词典未收录');
   const bottom=line(root),books=select(bottom,data.books.map(b=>b.name),index);
   books.setAttribute('aria-label','收藏词本');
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
   const save=button(bottom,'收藏',async()=>{
    save.disabled=true;
    try{data=await add(index,key,input.value);draw()}
    catch{save.disabled=false;status.textContent='保存失败，请重试'}
   });
   save.style.background=old?'#edf6ef':'#296348';
   save.style.color=old?'#234538':'#fff';
   const status=el(root,'div','','font-size:11px;color:#426553');
   const more=el(root,'details','','margin-top:3px');
   el(more,'summary','更多释义与编辑','cursor:pointer;color:#386955;font-size:11px');
   more.open=!options.length;
   const input=el(more,'input','','display:block;width:100%;min-width:0;max-width:100%;height:26px;background:white;border:1px solid #abc9b9;border-radius:4px;padding:4px;margin:3px 0');
   input.value=options[0]?.[0]||'';input.placeholder='填写中文释义';input.maxLength=300;
   input.setAttribute('aria-label','编辑中文释义');
   for(const [sense,source] of options){
    const pick=button(more,sense+' · '+source,()=>{input.value=sense;more.open=false;refresh()});
    pick.style.cssText+=';display:block;white-space:normal;width:100%;text-align:left;margin:3px 0';
   }
   button(more,'新建词本',()=>{
    const name=(Zotero.getMainWindow()||doc.defaultView).prompt('新建本机词本')?.trim().slice(0,40);
    if(name)change(name);
   });
   function refresh(){
    const valid=/[\u3400-\u9fff]/.test(input.value)&&input.value.length<=300;
    gloss.textContent=input.value;
    save.disabled=!!old||!valid;
    save.textContent=old?'已收藏':'收藏';
    status.textContent=!valid?'请填中文释义（最多 300 字）':old?(old===input.value?'已收进'+book.name+' · 仅本机':'原义已保留，请换本另存'):'';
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
async function startup({id}){
 await Zotero.initializationPromise;
 enabled=true;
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

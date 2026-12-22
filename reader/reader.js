import {dictionary,spelling,tokens,clean,indexBook} from './lookup.js';
const sample=`Heat Transfer and Scale

Scale deposits reduced heat transfer in the evaporator. The researchers measured the temperature twice and found that a thin layer of scale had formed. They then repeated the experiment on a larger scale.

Why does a thin layer matter?

Heat must pass through the metal wall before it reaches the liquid. A deposit adds resistance. Even a small change can increase the amount of energy needed to produce steam.`;
const layout=`
<div class="panel" id="rd">
 <div id="rdHead"><button id="rdChange" class="secondary">换文章</button><select id="rdBook" aria-label="收进词书"></select><button id="rdReview">复习本书</button></div>
 <div id="rdSaved" hidden><p>阅读收藏按词书保存，答错的词仍进入答题生词。</p><div id="rdEntries"></div><button class="secondary" id="rdMore">再看 30 词</button></div>
 <div id="rdRead">
 <div id="rdChoice">
  <h2>静心阅读</h2><p>轻点英文单词，查释义并收进词书。</p>
  <div class="rdGrid"><button id="rdPdf">打开 PDF</button><button id="rdPaste" class="secondary">粘贴文章</button><button id="rdTxt" class="secondary">打开 TXT</button><button id="rdSample" class="secondary">试读一段</button></div>
  <input hidden type="file" id="rdFile">
  <small>正文和文件只在本机处理。刷新后需重新打开，已收藏的词会保留。</small>
  <div id="rdEdit" hidden><textarea id="rdInput" placeholder="粘贴英文文章，最多 10 万字符" aria-label="文章内容"></textarea>
   <div class="actions"><button class="secondary" id="rdClean">整理断行</button><button id="rdUse">开始阅读</button><button class="secondary" id="rdCancel">取消</button></div>
   <small>可预览、还原。双栏与公式请直接打开 PDF。</small></div>
 </div>
 <div id="rdTools" class="actions" hidden>
  <button id="rdSmall" aria-label="减小字号">A−</button><button id="rdBig" aria-label="增大字号">A＋</button>
  <select id="rdSpace" aria-label="行距"><option value="1.5">紧凑</option><option selected value="1.9">舒展</option><option value="2.3">宽松</option></select>
  <select id="rdIndent" aria-label="段首缩进"><option value="keep">原样缩进</option><option value="two">首行两格</option><option value="none">取消缩进</option></select>
  <button id="rdFormat">整理断行</button>
 </div>
 <div id="rdNav" class="actions" hidden><button id="rdBack">上段</button><input type="number" id="rdPart" aria-label="跳到段" min="1" style="width:5em"><span id="rdCount"></span><button id="rdJump">跳转</button><button id="rdForward">下段</button></div>
 <div id="rdPdfTools" hidden></div>
 <form id="rdQuery"><input id="rdTerm" maxlength="120" placeholder="输入查词" aria-label="输入查词" required><button>查词</button><button type="button" id="rdClose" class="secondary" hidden>关闭文章</button></form>
 </div>
 <small id="rdMsg" role="status"></small><small id="rdSync"></small>
 <div id="rdPage" hidden tabindex="0" aria-label="阅读正文"></div>
 <aside id="rdCard" hidden aria-label="词卡">
  <div class="line"><strong id="rdOriginal"></strong><small id="rdState"></small><button class="secondary" id="rdHide" aria-label="关闭词卡">×</button></div>
  <div class="rdRow"><input id="rdEn" aria-label="收藏词形" maxlength="120"><button id="rdLookup" class="secondary">查义</button><button id="rdSpeak" class="secondary">发音</button></div>
  <small id="rdIPA"></small><small id="readerVoice"></small><a id="readerCredit" hidden></a>
  <div id="rdForms" class="actions"></div><select id="rdSense" aria-label="切换释义"></select>
  <textarea rows="2" id="rdZh" aria-label="中文释义" placeholder="填写中文释义"></textarea>
  <div class="rdRow"><select id="rdTo" aria-label="收藏目标"></select><button id="rdAdd"></button></div>
  <small id="rdTip" role="status"></small>
 </aside>
</div>`;
export function mount(host,api){
 host.innerHTML=layout;
 const $=id=>host.querySelector('#rd'+id),card=$('Card'),page=$('Page'),dict=dictionary();
 let novel=null,part=0,move=0;
 let target='',active=false,saved=false,article='',formatted=false,original=null,font=20;
 let seq=0,fileSeq=0,down,anchor,limit=30,known=new Set(),pdf=null,reviewPos;
 const message=t=>$('Msg').textContent=t;
 const tip=t=>$('Tip').textContent=t;
 const book=()=>api.data().books.find(b=>b.id===target);
 let scroll=null;
 const aliases=new Map();
 const savedKey=api.storage('readerTarget');
 try{target=localStorage.getItem(savedKey)||''}catch{}
 function choose(id){
  target=id;
  try{localStorage.setItem(savedKey,id)}catch{message('未能记住目标词书')}
 }
 function sync(){ $('Sync').textContent=api.status() }
 function refresh(){
  if(!active)return;
  const data=api.data();
  if(!target)choose(data.books.find(b=>b.name==='阅读生词')?.id||'');
  const b=book(),missing=target&&!b;
  for(const select of [$('Book'),$('To')]){
   const options=data.books.map(x=>new Option(x.name,x.id));
   if(!data.books.some(x=>x.name==='阅读生词'))options.unshift(new Option('阅读生词',''));
   if(missing)options.unshift(new Option('请重选词书',target));
   select.replaceChildren(...options,new Option('＋ 新建词书','+'));select.value=target;
  }
  if(missing){message('目标已删除，请重新选择词书');tip('目标已删除，请重选')}
  const entries=b?.entries||[];
  $('Review').textContent='复习本书 · '+entries.length;
  known=new Set(entries.map(api.key));
  for(const [form,base] of aliases)if(known.has(base))known.add(form);
  sync();button();mark();
  if(saved){
   const list=entries.slice(-limit).reverse().map(w=>{
    const row=document.createElement('p');row.textContent=w.en+'　'+w.zh;return row;
   });
   $('Entries').replaceChildren(...(list.length?list:['本书还没有收藏']));
   $('More').hidden=entries.length<=limit;
  }
 }
 for(const select of [$('Book'),$('To')])select.onchange=()=>{
  try{
   let id=select.value;api.fresh();
   if(id==='+'){
    const name=prompt('新建词书名称');
    if(name===null)return;
    id=api.create(name);void api.sync();
   }
   choose(id);limit=30;message('');tip('');
  }catch(e){message(e.message);tip(e.message)}finally{refresh()}
 };
 $('More').onclick=()=>{limit+=30;refresh()};
 function button(){
  const exists=book()?.entries.some(w=>api.key(w)===api.key({en:$('En').value}));
  $('Add').textContent=exists?'已收录':'＋ 收进'+(book()?.name||'阅读生词');
  $('Add').disabled=exists||!!target&&!book();
 }
 $('Add').onclick=()=>{
  try{
   const w=api.entry($('En').value,$('Zh').value);
   if(!w)throw Error('请填写英文和中文释义（最多 120 / 300 字）');
   const next=structuredClone(api.fresh());
   let b=next.books.find(x=>target?x.id===target:x.name==='阅读生词');
   if(!b){
    if(target)throw Error('目标已删除，请重选');
    if(next.books.length>=30)throw Error('最多 30 本自定义词书');
    b={id:'b-'+(crypto.randomUUID?.()||Date.now()+'-'+Math.random()),name:'阅读生词',entries:[]};next.books.push(b);
   }
   if(b.entries.some(x=>api.key(x)===api.key(w))){refresh();tip('已收录，保留原义');return}
   b.entries.push(w);api.write(next);choose(b.id);
   if(anchor)aliases.set(spelling(anchor.toString()),api.key(w));
   refresh();tip('已收进 · '+b.name+' · '+api.status());void api.sync();
  }catch(e){tip(e.message)}
 };
 function mark(){
  if(!CSS.highlights)return;
  CSS.highlights.delete('collected');
  if(!active||saved||!known.size)return;
  const walker=document.createTreeWalker(page,NodeFilter.SHOW_TEXT),ranges=[];
  for(let node;node=walker.nextNode();){
   for(const m of node.data.matchAll(tokens)){
    if(ranges.length>=20000)break;
    if(!known.has(spelling(m[0])))continue;
    const r=new Range();r.setStart(node,m.index);r.setEnd(node,m.index+m[0].length);ranges.push(r);
   }
  }
  CSS.highlights.set('collected',new Highlight(...ranges));
 }
 function hide(){
  seq++;api.stop();card.hidden=true;anchor=null;
  CSS.highlights?.delete('reading');
  host.style.removeProperty('padding-bottom');
 }
 function position(){
  if(card.hidden)return;
  const rect=anchor?.getBoundingClientRect();
  if(innerWidth<=640){
   host.style.paddingBottom=card.offsetHeight+'px';
   if(rect&&rect.bottom>innerHeight-card.offsetHeight-14)window.scrollBy(0,rect.bottom-innerHeight+card.offsetHeight+18);
  }else{
   host.style.paddingBottom=card.offsetHeight+'px';
   const height=card.offsetHeight;
   card.style.left=Math.max(8,Math.min(innerWidth-card.offsetWidth-10,rect?.left||innerWidth/2-180))+'px';
   if(rect&&innerWidth>page.offsetWidth+card.offsetWidth*2+32){
    card.style.left=(page.getBoundingClientRect().right+10)+'px';
   }
   const top=rect&&rect.bottom+height+16>innerHeight?rect.top-height-9:(rect?.bottom||42)+8;
   card.style.top=Math.max(8,Math.min(innerHeight-height-8,top))+'px';
  }
 }
 function personal(key){
  const d=api.data(),out=[];
  for(const b of [book(),...d.books.filter(x=>x.id!==target),{entries:api.wrong(d),name:'答题生词'},{entries:api.starter(),name:'示例'}]){
   const w=b?.entries.find(x=>api.key(x)===key);
   if(w)out.push([w.zh,b.name]);
  }
  return out;
 }
 function state(){
  $('State').textContent=api.state({en:$('En').value});button();
 }
 function display(option){
  api.stop();host.querySelector('#readerVoice').textContent='';
  host.querySelector('#readerCredit').hidden=true;
  $('En').value=option.key;
  $('IPA').textContent=(option.ipa?'/'+option.ipa+'/  ':'')+(api.onlineAudio()?'点发音仅联网查询所选词':'系统发音');
  $('Sense').replaceChildren(...option.senses.map(([v,k])=>new Option(k+' · '+v,v)));
  $('Sense').hidden=!option.senses.length;$('Zh').value=option.senses[0]?.[0]||'';
  state();position();
 }
 async function lookup(raw,range=null){
  const word=spelling(raw);
  if(!/^[a-z][a-z'\-]*$/.test(word)||word.length>120){message('请输入单个英文单词');return}
  const ticket=++seq;anchor=range;
  CSS.highlights?.delete('reading');
  if(range&&CSS.highlights)CSS.highlights.set('reading',new Highlight(range));
  card.hidden=false;card.scrollTop=0;$('Original').textContent=raw;$('Forms').replaceChildren();
  const offline={key:word,senses:personal(word)};
  display(offline);tip('查询中…');
  const result=await dict.find(word,personal).catch(()=>null);
  if(seq!==ticket||!result)return;
  const opts=result.options;
  if(!opts.some(o=>o.key===word)&&opts.length)opts.push({key:word,senses:opts[0].senses});
  if(opts.length>1)for(const o of opts){
   const b=document.createElement('button');b.className='secondary';b.textContent=o.key;b.onclick=()=>display(o);$('Forms').append(b);
  }
  if($('En').value===word&&$('Zh').value===(offline.senses[0]?.[0]||''))display(opts[0]||offline);
  tip(result.failed?'词典未缓存，可手填中文':opts.length?'可切换词形和义项，或直接修改':'未收录，可手填中文');position();
 }
 $('En').oninput=()=>{api.stop();state()};
 $('Sense').onchange=()=>{$('Zh').value=$('Sense').value};
 $('Lookup').onclick=()=>lookup($('En').value,anchor);
 $('Speak').onclick=()=>api.speak($('En').value);
 $('Query').onsubmit=e=>{e.preventDefault();lookup($('Term').value)};
 $('Hide').onclick=hide;
 function hit(e){
  if(!down||Date.now()-down.time>480||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7||!getSelection().isCollapsed)return;
  const x=e.clientX,y=e.clientY,c=document.caretPositionFromPoint?.(x,y)||document.caretRangeFromPoint?.(x,y);
  const node=c?.offsetNode||c?.startContainer;
  if(node?.nodeType===3&&page.contains(node)){
   for(const m of node.data.matchAll(tokens)){
    const offset=c.offset??c.startOffset;
    if(offset<m.index||offset>m.index+m[0].length)continue;
    const r=new Range();r.setStart(node,m.index);r.setEnd(node,m.index+m[0].length);
    if([...r.getClientRects()].some(a=>x>=a.left-1&&x<=a.right+1&&y>=a.top&&y<=a.bottom))return lookup(m[0],r);
   }
  }
  hide();
 }
 page.onpointerdown=e=>{down=e.isPrimary?{time:Date.now(),x:e.clientX,y:e.clientY}:null};
 page.onpointercancel=()=>down=null;page.onclick=hit;
 function key(e){
  if(e.key==='Escape'&&!card.hidden){hide();page.focus({preventScroll:true})}
  if(card.hidden)return;
  if(e.key==='Enter'&&e.target===$('En')){e.preventDefault();$('Lookup').click()}
  else if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('Add').click()}
 }
 function showTools(){
  const open=!!(article||pdf);
  $('Choice').hidden=open;$('Change').hidden=!open||saved;$('Close').hidden=!open;
  $('Nav').hidden=!novel||novel.offsets.length<3;
  $('Tools').hidden=!article&&!pdf?.flow();$('PdfTools').hidden=!pdf;page.hidden=saved||!open;
 }
 function renderText(){
  page.className='prose';page.replaceChildren();
  const mode=$('Indent').value;
  let text=formatted?clean(article):article;
  if(mode!=='keep')text=text.replace(/^[ \t　]*(?=\S)/gm,mode==='two'?'　　':'');
  for(const part of text.match(/[^]{1,3000}(?:\s|$)|[^]{1,3000}/g)||[]){
   const span=document.createElement('span');span.textContent=part;page.append(span);
  }
  $('Format').textContent=formatted?'还原排版':'整理断行';showTools();mark();
 }
 let opening=null;
 async function openPDF(file,ticket){
  if(file.size>40*1024*1024)throw Error('PDF 超过 40 MiB，请分卷打开');
  message('正在本机打开 PDF…');
  const {paper}=await import('./paper.js');
  if(ticket!==fileSeq)return;
  pdf?.suspend();
  const candidate=paper(file,page,$('PdfTools'),message,hide,mark,on=>{
   $('Tools').hidden=!on;
   $('Indent').hidden=$('Format').hidden=true;
   if(on){page.style.fontSize=font+'px';page.style.lineHeight=$('Space').value}
  });
  opening=candidate;
  try{await candidate.prepare()}catch(e){if(ticket===fileSeq){opening=null;pdf?.resume()}throw e}
  if(ticket!==fileSeq)return candidate.close();
  opening=null;closeDoc();pdf=candidate;showTools();pdf.attach();
 }
 function closeDoc(){
  move++;novel=null;part=0;$('Indent').value='keep';
  $('Indent').hidden=$('Format').hidden=false;
  fileSeq++;opening?.close();opening=null;hide();pdf?.close();pdf=null;article='';formatted=false;
  page.replaceChildren();$('PdfTools').replaceChildren();$('File').value='';$('Input').value='';$('Edit').hidden=true;
  $('Term').value=$('En').value=$('Zh').value='';
  $('Sense').replaceChildren();$('Forms').replaceChildren();$('Original').textContent='';
  aliases.clear();original=null;$('Clean').textContent='整理断行';showTools();mark();message('');
 }
 function openText(text){
  if(!text.trim()||text.includes('\0'))return message('请提供非空 UTF-8 文本');
  if(text.length>100000)return message('超过 10 万字符，请分段打开');
  closeDoc();article=text.replace(/\r\n?/g,'\n');renderText();
 }
 $('Sample').onclick=()=>openText(sample);
 $('Close').onclick=closeDoc;
 $('Change').onclick=()=>{hide();$('Choice').hidden=!$('Choice').hidden};
 $('Paste').onclick=()=>{$('Edit').hidden=false;$('Input').focus()};
 $('Cancel').onclick=()=>{$('Edit').hidden=true;$('Choice').hidden=!!(article||pdf)};
 $('Clean').onclick=()=>{
  const box=$('Input');
  if(original===null){original=box.value;box.value=clean(original)}else{box.value=original;original=null}
  $('Clean').textContent=original===null?'整理断行':'撤销整理';
 };
 $('Use').onclick=()=>openText($('Input').value);
 function reformat(){
  const ratio=Math.max(0,-page.getBoundingClientRect().top/Math.max(1,page.offsetHeight));
  hide();renderText();
  if(ratio)window.scrollBy(0,page.getBoundingClientRect().top+ratio*page.offsetHeight);
 }
 $('Format').onclick=()=>{formatted=!formatted;reformat()};
 $('Indent').onchange=reformat;
 async function jump(i,book=novel){
  if(!book||!Number.isInteger(i)||i<0||i+1>=book.offsets.length)return message('请输入有效段号');
  const id=++move,{file,offsets}=book;
  try{
   const raw=await file.slice(offsets[i],offsets[i+1]).arrayBuffer();
   if(id!==move||book!==novel)return;
   hide();part=i;article=new TextDecoder('utf-8',{fatal:true,ignoreBOM:i>0}).decode(raw);
   renderText();$('Part').value=i+1;$('Part').max=offsets.length-1;
   $('Count').textContent='/ '+(offsets.length-1);
   $('Back').disabled=i===0;$('Forward').disabled=i===offsets.length-2;
   message('第 '+(i+1)+' 段 · '+Math.floor(offsets[i]/file.size*100)+'%');
   if(active&&!saved&&offsets.length>2)$('Nav').scrollIntoView({block:'start'});
  }catch{if(id===move)message('文件读取失败，请重新选择')}
 }
 $('Back').onclick=()=>jump(part-1);
 $('Forward').onclick=()=>jump(part+1);
 $('Jump').onclick=()=>jump($('Part').valueAsNumber-1);
 $('Part').onkeydown=e=>{if(e.key==='Enter')$('Jump').click()};
 function advance(){
  if(!novel||novel.indexing||!card.hidden||reviewPos!=null||part+2>=novel.offsets.length||novel.moving)return;
  if(page.getBoundingClientRect().bottom>innerHeight*.5)return;
  const book=novel;book.moving=true;
  jump(part+1).finally(()=>book.moving=false);
 }

 $('Space').onchange=()=>page.style.lineHeight=$('Space').value;
 for(const [id,d] of [['Big',2],['Small',-2]])$(id).onclick=()=>{font=Math.max(14,Math.min(36,font+d));page.style.fontSize=font+'px'};
 for(const [id,accept] of [['Txt','.txt'],['Pdf','.pdf']])$(id).onclick=()=>{
  $('File').accept=accept;$('File').value='';$('File').click();
 };
 $('File').onchange=async()=>{
  const file=$('File').files[0];$('File').value='';
  if(!file)return;
  opening?.close();opening=null;const ticket=++fileSeq;
  if(pdf&&!/\.pdf$/i.test(file.name))pdf.resume();
  try{
   if(/\.pdf$/i.test(file.name)){await openPDF(file,ticket);return}
   if(!file.size)return message('请选择非空 UTF-8 文件');
   message('正在检查 UTF-8 文本…');
   let preview=false;
   const offsets=await indexBook(file,()=>ticket===fileSeq,async ends=>{
    if(article||pdf||ends[1]===file.size||!active||saved)return;
    const text=await file.slice(0,ends[1]).text();
    if(ticket!==fileSeq)return;
    preview=true;article=text;novel={file,offsets:[...ends],indexing:true};renderText();message('正在建立段落索引…');
   }).catch(err=>{if(preview&&ticket===fileSeq){novel=null;article='';page.replaceChildren();showTools()}throw err});

   if(ticket!==fileSeq)return;
   if(offsets.length===2){
    const text=await file.text();if(ticket===fileSeq)openText(text);return;
   }
   if(preview){
    novel={file,offsets};part=0;$('Nav').hidden=false;
    $('Part').value=1;$('Part').max=offsets.length-1;$('Back').disabled=true;$('Forward').disabled=false;
    $('Count').textContent='/ '+(offsets.length-1);message('第 1 段 · 0%');
   }else{closeDoc();novel={file,offsets};await jump(0)}
  }catch(e){if(ticket===fileSeq)message(e instanceof TypeError?'请转为 UTF-8 编码再打开':e.message)}
 };
 $('Review').onclick=()=>{
  api.fresh();refresh();
  if(!book()?.entries.length)return message(target&&!book()?'请重选词书':'先收一个词');
  hide();reviewPos=window.scrollY;
  if(api.review(target))pdf?.suspend();
 };
 function resume(total){
  if(!active)return;
  if(total)message('复习 '+total+' 词，收获见页面顶部');
  pdf?.resume();requestAnimationFrame(()=>{if(active)window.scrollTo(0,reviewPos);reviewPos=null});
 }
 function visibility(){
  if(document.hidden){hide();pdf?.suspend()}
  else if(!saved&&reviewPos==null)pdf?.resume();
 }
 function resize(){position();pdf?.resize()}
 function outside(e){if(!card.hidden&&!card.contains(e.target)&&!page.contains(e.target)&&!$('Query').contains(e.target))hide()}
 function remember(){if(active&&!saved&&!reviewPos)scroll=window.scrollY}
 function enter(pane){
  const restore=!active;active=true;saved=pane==='saved';$('Read').hidden=saved;$('Saved').hidden=!saved;
  document.addEventListener('visibilitychange',visibility);window.addEventListener('resize',resize);document.addEventListener('keydown',key);document.addEventListener('click',outside);
  showTools();refresh();if(!saved){
   pdf?.resume();
   if(restore&&scroll!==null&&(pdf||article))window.scrollTo(0,scroll);
   window.addEventListener('scroll',remember);window.addEventListener('scroll',advance);
  }
 }
 function leave(reset){
  window.removeEventListener('scroll',remember);window.removeEventListener('scroll',advance);active=false;if(!novel?.indexing||opening)fileSeq++;opening?.close();opening=null;dict.clear();hide();known.clear();pdf?.suspend();
  document.removeEventListener('visibilitychange',visibility);window.removeEventListener('resize',resize);document.removeEventListener('keydown',key);document.removeEventListener('click',outside);
  CSS.highlights?.delete('collected');
  if(reset)closeDoc();
 }
 return {enter,leave,resume,refresh};
}

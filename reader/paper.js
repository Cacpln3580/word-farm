// Imported only after a local PDF has been selected.
import {getDocument,GlobalWorkerOptions,PermissionFlag,TextLayer} from './pdf/pdf.min.mjs';
GlobalWorkerOptions.workerSrc=new URL('./pdf/pdf.worker.min.mjs',import.meta.url).href;
export function paper(file,box,bar,notice,hide,mark,tools){
 let requested=false,reflow=false,originalPos=[0,0],flowTop=0;
 function readingOrder(items,view){
  if(view.rotation)return '';
  const lines=items.filter(t=>t.str?.trim()).map(t=>{
   const [x,y]=view.convertToViewportPoint(t.transform[4],t.transform[5]);
   return {x:x/view.width,y,w:t.width*view.scale/view.width,s:t.str.trim(),h:t.height*view.scale};
  });
  if(!lines.length||lines.length>10000||!/[a-z]{2}/i.test(lines.map(l=>l.s).join(' ')))return '';
  const left=lines.filter(l=>l.x<.32&&l.x+l.w<.51);
  const right=lines.filter(l=>l.x>=.48&&l.x<.68);
  const split=left.length>=3&&right.length>=3&&left.some(l=>right.some(r=>Math.abs(r.y-l.y)<l.h));
  const start=split?Math.max(left[0].y,right[0].y):0;
  const headers=split?lines.filter(l=>l.y<start-2):[];
  const body=lines.filter(l=>!headers.includes(l));
  const blocks=split?[headers,body.filter(l=>l.x<.48),body.filter(l=>l.x>=.48)]:[body];
  return blocks.map(block=>{
   block.sort((a,b)=>a.y-b.y||a.x-b.x);
   let text='',last;
   for(const l of block){
    const gap=last?l.y-last.y:0;
    const sep=!last?'':gap>last.h*1.65||gap>2&&/[.!?]$/.test(last.s)?'\n\n':last.s.endsWith('-')?'':' ';
    text+=sep+l.s;last=l;
   }
   return text;
  }).filter(Boolean).join('\n\n');
 }
 let task,doc,allowed=false,active=false,closed=false,turn=0;
 let number=1,zoom=1,left=0,top=0,width=0,timeout;
 let queue=Promise.resolve(),drawing,layer,sheet,canvas;
 const $=id=>bar.querySelector('#paper'+id);
 async function load(id){
  const bytes=await file.arrayBuffer();
  if(id!==turn)return;
  task=getDocument({data:new Uint8Array(bytes),isEvalSupported:false,enableXfa:false,
   wasmUrl:new URL('./pdf/wasm/',import.meta.url).href,useWorkerFetch:true,
   maxImageSize:24000000,canvasMaxAreaInBytes:16000000,useSystemFonts:true});
  doc=await task.promise;
  const flags=await doc.getPermissions();
  allowed=!flags||flags.includes(PermissionFlag.COPY);
 }
 function release(){
  CSS.highlights?.delete("collected");
  layer=null;drawing=null;
  if(canvas){canvas.width=canvas.height=0;canvas=null}
  sheet?.cleanup();sheet=null;
 }
 async function destroy(){
  release();doc=null;
  const old=task;task=null;
  await old?.destroy();
 }
 function cancel(){turn++;clearTimeout(timeout);drawing?.cancel();layer?.cancel();return turn}
 function refresh(){
  $('Num').value=number;$('Num').max=doc.numPages;
  $('Of').textContent='/ '+doc.numPages;
  $('Prev').disabled=number<=1;$('Next').disabled=number>=doc.numPages;
  $('Scale').textContent=Math.round(zoom*100)+'%';
 }
 async function render(id){
  if(id!==turn)return;
  release();box.replaceChildren();box.dataset.ready='';
  if(!doc)await load(id);
  if(id!==turn)return;
  refresh();
  sheet=await doc.getPage(number);
  if(id!==turn)return;
  width=box.clientWidth;
  reflow=false;
  if(requested&&allowed){
   let prose='';
   try{prose=readingOrder((await sheet.getTextContent()).items,sheet.getViewport({scale:1}))}catch{}
   if(id!==turn)return;
   if(prose){
    reflow=true;box.className='paperBox paperFlow';
    tools(true);$('Flow').textContent='返回原版';
    box.textContent=prose;box.scrollTop=flowTop;
    notice('文字重排 · 图表、公式与阅读顺序请核对原版');
    mark();box.dataset.ready=String(number);return;
   }
  }
  $('Flow').textContent=requested?'退出重排':'竖屏重排';
  box.className='paperBox';box.style.fontSize=box.style.lineHeight='';tools(false);
  const scale=width*zoom/sheet.getViewport({scale:1}).width;
  const view=sheet.getViewport({scale});
  const w=view.width,h=view.height;
  if(!Number.isFinite(h)||h<=0||h>100000)throw Error('页面尺寸异常');
  const factor=Math.min(devicePixelRatio||1,Math.sqrt(4000000/(w*h)),8192/w,8192/h);
  const wrap=document.createElement('div');wrap.className='paperSheet';
  wrap.style.width=w+'px';wrap.style.height=h+'px';
  wrap.style.setProperty('--total-scale-factor',scale*view.userUnit);
  canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.floor(w*factor));canvas.height=Math.max(1,Math.floor(h*factor));
  wrap.append(canvas);box.append(wrap);
  box.scrollLeft=left;box.scrollTop=top;
  drawing=sheet.render({canvas,viewport:view,transform:[canvas.width/w,0,0,canvas.height/h,0,0]});
  await drawing.promise;drawing=null;
  if(id!==turn)return;
  let msg=allowed?'本页暂不能点词，可输入单词查询':'文件限制复制，仅显示原页，可手动输入查词';
  if(allowed){
   const text=document.createElement('div');text.className='paperText';
   wrap.append(text);
   try{
    layer=new TextLayer({textContentSource:sheet.streamTextContent(),container:text,viewport:view});
    await layer.render();
    if(id!==turn)return;
    if(/[a-z]{2}/i.test(text.textContent))msg=requested?'无法可靠重排，保留原版':'轻点英文查词 · 可拖动查看放大后的页面';
    else text.remove();
   }catch{text.remove()}
  }
  if(id!==turn)return;
  notice(msg);mark();box.dataset.ready=String(number);
 }
 function schedule(){
  if(!active)return;
  hide();const id=cancel();
  box.dataset.ready='';notice('正在绘制第 '+number+' 页…');
  queue=queue.then(()=>render(id)).catch(async()=>{
   if(id!==turn)return;
   notice('无法绘制此页，可重试或切换页面');box.dataset.ready='error';
   await destroy().catch(()=>{});
  });
 }
 function jump(n){
  if(!doc||!Number.isInteger(n)||n<1||n>doc.numPages){notice('请输入有效页码');return}
  number=n;originalPos=[0,0];flowTop=left=top=0;schedule();
 }
 function change(value){
  if(reflow){flowTop=box.scrollTop;requested=false;[left,top]=originalPos;schedule();return}
  const z=Math.max(.5,Math.min(5,value)),ratio=z/zoom;
  left=Math.max(0,(box.scrollLeft+box.clientWidth/2)*ratio-box.clientWidth/2);
  top=Math.max(0,(box.scrollTop+box.clientHeight/2)*ratio-box.clientHeight/2);
  if(z===1)left=0;
  zoom=z;schedule();
 }
 function attach(){
  active=true;box.className='paperBox';box.style.fontSize=box.style.lineHeight='';
  bar.innerHTML=`<div class="actions"><button id="paperPrev">上页</button>
   <input type="number" min="1" id="paperNum" aria-label="页码"><span id="paperOf"></span>
   <button id="paperGo">跳转</button><button id="paperNext">下页</button></div>
   <div class="actions"><button id="paperMinus" aria-label="缩小">−</button><span id="paperScale"></span>
   <button id="paperPlus" aria-label="放大">＋</button><button id="paperFit">适宽</button><button id="paperFlow">竖屏重排</button></div>`;
  $('Flow').onclick=()=>{
   if(reflow){flowTop=box.scrollTop;[left,top]=originalPos}
   else originalPos=[left=box.scrollLeft,top=box.scrollTop];
   requested=!requested;schedule();
  };
  $('Prev').onclick=()=>jump(number-1);$('Next').onclick=()=>jump(number+1);
  $('Go').onclick=()=>jump($('Num').valueAsNumber);
  $('Num').onkeydown=e=>{if(e.key==='Enter')$('Go').click()};
  $('Plus').onclick=()=>change(zoom*1.25);$('Minus').onclick=()=>change(zoom/1.25);$('Fit').onclick=()=>change(1);
  schedule();
 }
 function suspend(){
  if(!active)return;
  active=false;cancel();if(reflow)flowTop=box.scrollTop;else{left=box.scrollLeft;top=box.scrollTop}
  box.replaceChildren();box.dataset.ready='';
  queue=queue.then(destroy).catch(()=>{});
 }
 function close(){suspend();closed=true;file=null;cancel();queue=queue.then(destroy).catch(()=>{});return queue}
 async function prepare(){
  const id=turn;
  try{await load(id);if(closed)throw Error()}
  catch(e){
   await close();
   throw Error(e.name==='PasswordException'?'文件受密码保护，无法打开':'PDF 文件损坏或无法读取');
  }
 }
 function resize(){if(active&&!reflow&&width!==box.clientWidth){clearTimeout(timeout);timeout=setTimeout(()=>change(zoom),100)}}
 function resume(){if(!active&&!closed){active=true;schedule()}}
 return {flow:()=>reflow,prepare,attach,close,suspend,resume,resize};
}

// ECDICT is split by initial. Retain at most three decoded buckets.
const extras={scale:['水垢','规模','刻度','比例尺'],evaporator:['蒸发器'],'two-phase':['双相的；两阶段的'],measure:['测量','措施']};
export const spelling=s=>s.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/[‐‑]/g,'-');
export const tokens=/[A-Za-z]+(?:['’‘‐‑-][A-Za-z]+)*/g;
function guesses(w){
 const list=[];
 for(const [re,tail] of [[/ies$/,'y'],[/ied$/,'y'],[/ing$/,''],[/ed$/,''],[/es$/,''],[/s$/,''],[/'s$/,'']]){
  if(!re.test(w))continue;
  const root=w.replace(re,tail);
  if(root.length<2)continue;
  list.push(root);
  if(/(ing|ed)$/.test(w))list.push(root+'e',root.replace(/([^aeiou])\1$/,'$1'));
 }
 return [...new Set(list)];
}
export function dictionary(){
 const cache=new Map();
 let controller;
 function clear(){controller?.abort();cache.clear()}
 async function find(input,personal){
  controller?.abort();controller=new AbortController();
  const {signal}=controller;
  let failed=false;
  async function read(w){
   if(!/^[a-z]/.test(w))return;
   const id=w.charCodeAt(0)%12;
   if(!cache.has(id)){
    try{
     const r=await fetch(new URL('./dict/v1-'+id+'.bin',import.meta.url),{signal});
     if(!r.ok)throw Error();
     const data=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).json();
     signal.throwIfAborted();
     if(cache.size>=3)cache.delete(cache.keys().next().value);
     cache.set(id,data);
    }catch(e){if(signal.aborted)throw e;failed=true;return}
   }
   const d=cache.get(id);
   return Object.hasOwn(d,w)?d[w]:null;
  }
  const word=spelling(input),raw=await read(word),options=[];
  const roots=raw?.[2]?.length?raw[2]:guesses(word);
  for(const key of new Set([word,...roots])){
   const row=key===word?raw:await read(key),senses=new Map();
   const put=(zh,src)=>{if(zh&&!senses.has(zh))senses.set(zh,src)};
   for(const [value,src] of personal(key))put(value,src);
   if(Object.hasOwn(extras,key))for(const x of extras[key])put(x,'词野补充');
   for(const x of row?.[1]||[])put(x,'ECDICT');
   if(senses.size)options.push({key,ipa:row?.[0]||'',senses:[...senses]});
  }
  if(options.length>1&&raw?.[2]?.length&&!personal(word).length&&/(ed|ing|ies|s)$/.test(word))options.push(options.shift());
  return {options,failed};
 }
 return {find,clear};
}
export function clean(text){
 const rows=text.split('\n'),out=[];
 const special=s=>/^\s*(?:[-*•#]|\d+[.)]\s)|[=|]|\s{3,}|\t/.test(s)||s.length<65&&/^[A-Z][^.!?]*$/.test(s)&&s.split(' ').every(w=>/^[A-Z]|^(of|a|the|and|in|to|on)$/.test(w));
 for(let i=0;i<rows.length;i++){
  const t=rows[i],prev=rows[i-1]?.trim();
  if(prev&&t.trim()&&!/^\s/.test(t)&&!special(rows[i])&&!special(rows[i-1])&&(!/[.!?:]$/.test(prev)||prev.length>70))
   out[out.length-1]+=(prev.endsWith('-')?'':' ')+t;
  else out.push(t);
 }
 return out.join('\n');
}

// Keep byte offsets only. Split at a paragraph, then whitespace, then a UTF-8 boundary.
export async function indexBook(file,current,first){
 const offsets=[0],validator=new TextDecoder('utf-8',{fatal:true});
 let start=0;
 while(start<file.size){
  const bytes=new Uint8Array(await file.slice(start,start+24576).arrayBuffer());
  if(!current())return;
  let end=bytes.length;
  if(start+end<file.size){
   let j=bytes.lastIndexOf(10);
   if(j<8192)j=bytes.lastIndexOf(32);
   if(j>=8192)end=j+1;
   else{
    end--;
    while(end>0&&(bytes[end]&192)===128)end--;
    if(bytes[end-1]===13)end--;
   }
  }
  const chunk=bytes.subarray(0,end);
  validator.decode(chunk);
  if(chunk.includes(0))throw Error('请选择 UTF-8 文本');
  start+=end;offsets.push(start);
  if(offsets.length===2)await first?.(offsets);
 }
 return offsets;
}

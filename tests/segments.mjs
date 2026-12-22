import {indexBook,clean} from '../reader/lookup.js';
import assert from 'node:assert/strict';
for(const len of [99999,100000,100001,399999,400000,400001,10485760]){
 const raw='  Title\r\n\tTest.\r\n'+('reading 三行 words\r\n\n').repeat(Math.ceil(len/18)).slice(0,len);
 const b=new Blob([raw]),index=await indexBook(b,()=>true);
 let str='';
 for(let i=1;i<index.length;i++)str+=await b.slice(index[i-1],index[i]).text();
 assert.equal(str===raw,true);
}
const invalid=new Blob([Uint8Array.of(255,254)]);
await assert.rejects(indexBook(invalid,()=>true));
assert.equal(clean('  First\n　　Second\n\n\tThird'),'  First\n　　Second\n\n\tThird');
console.log('PASS segment boundaries, invalid UTF-8, indentation');

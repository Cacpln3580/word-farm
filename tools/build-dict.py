"""python3 tools/build-dict.py /path/to/ecdict.csv, from the repository root."""
import csv,gzip,json,re,sys,hashlib
from pathlib import Path
source=Path(sys.argv[1])
assert hashlib.sha1(b'blob %d\0'%source.stat().st_size+source.read_bytes()).hexdigest()=='0e527e22e0e0d22f012b0ed251a8dddd5891773b'
rows={}
forms={}
valid=re.compile("[a-z]+(?:[-'][a-z]+)*").fullmatch
with source.open(encoding='utf-8-sig',newline='') as f:
 for row in csv.DictReader(f):
  word=row['word'].lower()
  if not valid(word) or len(word)>40:continue
  common=any(0<int(row[t] or 0)<=45000 for t in ['bnc','frq'])
  if not (common or row['oxford'] or row['collins'] or row['tag']):continue
  parts=[x.strip()[:100] for x in row['translation'].split('\\n') if re.search('[一-鿿]',x)]
  if not parts:continue
  if word not in rows or word==row['word']:rows[word]=[row['phonetic'][:60],parts[:4]]
  for kv in row['exchange'].split('/'):
   k,_,v=kv.partition(':')
   if not valid(v) or v==word:continue
   if k=='0':forms.setdefault(word,set()).add(v)
   elif k in ('p','d','i','3','s','r','t'):forms.setdefault(v,set()).add(word)
out=Path('reader/dict')
shards=[{} for i in range(12)]
for key in sorted(rows.keys()|forms.keys()):
 roots=sorted(forms.get(key,set()) & rows.keys())
 if roots or key in rows:shards[ord(key[0])%12][key]=[*rows.get(key,['',[]]),roots[:3]]
for i,d in enumerate(shards):
 raw=json.dumps(d,ensure_ascii=False,separators=(',',':')).encode()
 (out/f'v1-{i}.bin').write_bytes(gzip.compress(raw,mtime=0))
print(len(rows),sum(map(len,shards)),sum(x.stat().st_size for x in out.glob('*.bin')))

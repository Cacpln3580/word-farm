"""Offline, reproducible extension. Share morphology and MIT data with the web reader."""
import gzip
import json
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = Path(__file__).resolve().parent
reader = base.parent / 'reader'
parts = [{} for _ in range(64)]
for path in sorted((reader / 'dict').glob('v1-*.bin')):
    with gzip.open(path) as src:
        for term, record in json.load(src).items():
            parts[sum(map(ord, term)) % 64][term] = record
assert sum(map(len, parts)) == 86179
rules = (reader / 'lookup.js').read_text('utf8').split('export function dictionary')[0]
with ZipFile(base / 'word-farm.xpi', 'w') as archive:
    def write(name, data):
        archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
    write('manifest.json', (base / 'manifest.json').read_bytes())
    write('ECDICT-LICENSE.txt', (reader / 'ECDICT-LICENSE.txt').read_bytes())
    write('bootstrap.js', rules.replace('export const ', 'const ') + (base / 'plugin.js').read_text('utf8'))
    for i, part in enumerate(parts):
        write(f'dict/{i}.json', json.dumps(part, ensure_ascii=False, separators=(',', ':')))

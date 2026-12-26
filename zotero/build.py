"""Offline, reproducible extension. Share morphology and MIT data with the web reader."""
import gzip
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

base = Path(__file__).resolve().parent
reader = base.parent / 'reader'
# Mirror the install-time requirements in Zotero 10.0.11's
# app/scripts/fetch_xulrunner (Extension.sys.mjs patch, lines 246-254).
manifest = json.loads((base / 'manifest.json').read_text('utf8'))
target = manifest['applications']['zotero']
for key in ('id', 'update_url', 'strict_max_version'):
    if not target.get(key):
        raise ValueError(f'applications.zotero.{key} not provided')
if not target['update_url'].startswith('https://'):
    raise ValueError('The update manifest must use HTTPS')
parts = [{} for _ in range(64)]
for path in sorted((reader / 'dict').glob('v1-*.bin')):
    with gzip.open(path) as src:
        for term, record in json.load(src).items():
            parts[sum(map(ord, term)) % 64][term] = record
assert sum(map(len, parts)) == 86179
rules = (reader / 'lookup.js').read_text('utf8').split('export function dictionary')[0]
# Concurrent installs and tests should only see completely written archives.
with TemporaryDirectory(dir=base) as tmp:
    package = Path(tmp) / 'word-farm.xpi'
    with ZipFile(package, 'w') as archive:
        def write(name, data):
            archive.writestr(ZipInfo(name), data, compress_type=ZIP_DEFLATED)
        write('manifest.json', (base / 'manifest.json').read_bytes())
        write('ECDICT-LICENSE.txt', (reader / 'ECDICT-LICENSE.txt').read_bytes())
        write('bootstrap.js', rules.replace('export const ', 'const ') + (base / 'plugin.js').read_text('utf8'))
        for i, part in enumerate(parts):
            write(f'dict/{i}.json', json.dumps(part, ensure_ascii=False, separators=(',', ':')))
    with ZipFile(package) as check:
        if check.testzip() is not None:
            raise ValueError('Invalid plugin archive')
    package.replace(base / 'word-farm.xpi')

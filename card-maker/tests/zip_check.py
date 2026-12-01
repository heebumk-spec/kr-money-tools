"""ZIP 포장 검증 — core.js의 zipStore가 만든 파일을 표준 unzip 라이브러리로 열어 본다.

Node 테스트는 ZIP 서명·크기까지만 보므로, 실제 압축 해제 가능성은 이 스크립트로 확인한다.
사용:
  python3 tests/zip_check.py            # asset PNG 1장을 4개 이름으로 담아 검증
"""
import hashlib
import json
import os
import shutil
import subprocess
import sys
import tempfile
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PNG = os.path.join(ROOT, 'assets', 'og-image.png')


def build_zip():
    node = os.environ.get('NODE_BIN') or shutil.which('node')
    if not node:
        raise SystemExit('Node가 필요합니다 (NODE_BIN 지정 가능)')
    out = os.path.join(tempfile.mkdtemp(), 'cards.zip')
    script = f"""
const fs = require('fs');
const CM = require({json.dumps(os.path.join(ROOT, 'assets', 'core.js'))});
const png = new Uint8Array(fs.readFileSync({json.dumps(PNG)}));
const spec = CM.normalizeSpec({{ ...CM.DEFAULT_SPEC }});
const files = CM.SLOTS.map((slot) => ({{
  name: CM.fileName(spec, CM.format(slot.format)),
  data: png
}}));
fs.writeFileSync({json.dumps(out)}, Buffer.from(CM.zipStore(files, new Date('2026-12-01T20:00:00'))));
console.log(files.map((f) => f.name).join('\\n'));
"""
    names = subprocess.check_output([node, '-e', script]).decode('utf-8').strip().splitlines()
    return out, names


def main():
    path, names = build_zip()
    with zipfile.ZipFile(path) as z:
        assert z.testzip() is None, 'CRC 오류'
        assert sorted(z.namelist()) == sorted(names), '파일 이름 불일치'
        source = hashlib.sha256(open(PNG, 'rb').read()).hexdigest()
        for info in z.infolist():
            assert info.compress_type == 0, '무압축(store)이어야 함'
            got = hashlib.sha256(z.read(info.filename)).hexdigest()
            assert got == source, '내용 불일치: ' + info.filename
            print(f'OK  {info.filename}  {info.file_size}B  crc={info.CRC:#x}')
    print(f'ZIP 검증 통과: {len(names)}개 항목, {os.path.getsize(path)}B')


if __name__ == '__main__':
    sys.exit(main())

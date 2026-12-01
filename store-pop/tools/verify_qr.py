#!/usr/bin/env python3
"""매장판 QR 인코더 자체 검증 (개발용).

assets/core.js 가 만든 QR 행렬을 독립 디코더(zxing-cpp)로 다시 읽어
원문과 같은지 대조합니다. 테스트 스위트와 별개로, QR이 실제로 스캔되는지
확인하고 싶을 때 돌립니다.

준비물: node 18+, python3, pillow, zxing-cpp  (pip install zxing-cpp pillow)
사용법: NODE_BIN=/path/to/node python3 tools/verify_qr.py
결과: 모든 케이스가 일치하면 exit 0, 하나라도 다르면 exit 1
"""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NODE = os.environ.get("NODE_BIN") or shutil.which("node")

JS = r"""
const SP = require('./assets/core.js');
const cases = [];
for (const p of SP.PRESETS) {
  const s = SP.presetState(p.id);
  for (const q of SP.qrPayloads(s)) cases.push({ name: p.id + '/' + q.key, text: q.text, ecc: 'M' });
}
cases.push({ name: 'escape', text: SP.wifiString({ ssid: '카페;하루, "테스트":\\', pass: 'p;a,s:s"w\\d' }), ecc: 'M' });
cases.push({ name: 'hidden', text: SP.wifiString({ ssid: '가'.repeat(10), pass: 'x'.repeat(63), hidden: true }), ecc: 'M' });
cases.push({ name: 'open', text: SP.wifiString({ ssid: 'GUEST', security: 'nopass' }), ecc: 'M' });
cases.push({ name: 'long-url', text: 'https://example.com/' + 'a'.repeat(300), ecc: 'M' });
for (const ecc of ['L', 'M', 'Q', 'H']) cases.push({ name: 'ecc-' + ecc, text: 'ECC/' + ecc + '/' + '가나다'.repeat(12), ecc });
const out = cases.map((c) => {
  const qr = SP.qrMatrix(c.text, { ecc: c.ecc });
  return { name: c.name, text: c.text, version: qr.version, mask: qr.mask, matrix: qr.matrix };
});
process.stdout.write(JSON.stringify(out));
"""


def render(matrix, scale=5, quiet=4):
    from PIL import Image

    n = len(matrix)
    size = (n + quiet * 2) * scale
    img = Image.new("L", (size, size), 255)
    px = img.load()
    for r in range(n):
        for c in range(n):
            if matrix[r][c]:
                for y in range((r + quiet) * scale, (r + quiet + 1) * scale):
                    for x in range((c + quiet) * scale, (c + quiet + 1) * scale):
                        px[x, y] = 0
    return img


def main() -> int:
    if not NODE:
        print("node 를 찾지 못했습니다. NODE_BIN=/path/to/node 로 지정하세요.")
        return 2
    try:
        import zxingcpp  # noqa: F401
        from PIL import Image  # noqa: F401
    except ImportError as exc:  # pragma: no cover
        print("준비물이 없습니다: %s (pip install zxing-cpp pillow)" % exc)
        return 2

    import zxingcpp

    raw = subprocess.check_output([NODE, "-e", JS], cwd=str(ROOT))
    cases = json.loads(raw)
    ok = 0
    bad = 0
    for case in cases:
        img = render(case["matrix"]).convert("RGB")
        result = zxingcpp.read_barcodes(img)
        got = result[0].text if result else None
        if got == case["text"]:
            ok += 1
        else:
            bad += 1
            print("FAIL %-14s v%-2s mask%s  %r -> %r" % (case["name"], case["version"], case["mask"], case["text"][:48], (got or "")[:48]))
    print("QR 검증: 통과 %d / 실패 %d (총 %d)" % (ok, bad, len(cases)))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

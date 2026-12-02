#!/usr/bin/env python3
"""초대한장 QR 인코더 자체 검증 (개발용).

assets/core.js 가 만든 QR 행렬을 독립 디코더(zxing-cpp)로 다시 읽어
원문(공유 링크)과 같은지 대조합니다. 다크 모듈·파인더·타이밍 패턴이
규격대로 들어갔는지도 함께 확인합니다.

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
const I = require('./assets/core.js');
const out = [];
for (const p of I.PRESETS) {
  const state = I.presetState(p.id);
  const code = I.encodeInvite(state);
  const url = 'https://heebumk-spec.github.io/kr-money-tools/invite-maker/view.html?d=' + code;
  out.push({ name: p.id, text: url, ecc: 'L', state: state });
}
const short = 'https://heebumk-spec.github.io/kr-money-tools/invite-maker/view.html?d=' + I.encodeInvite(I.presetState('popup'));
out.push({ name: 'same-as-above-m', text: short, ecc: 'M' });
process.stdout.write(JSON.stringify(out.map((c) => {
  const qr = I.qrMatrix(c.text, { ecc: c.ecc });
  return { name: c.name + '/' + c.ecc, text: c.text, version: qr.version, mask: qr.mask, matrix: qr.matrix, size: qr.size };
})));
"""


def render(matrix, scale=4, quiet=4):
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


def spec_ok(matrix, size):
    """파인더 3개·타이밍 패턴·다크 모듈이 규격대로인지 확인."""
    version = (size - 17) // 4
    if matrix[4 * version + 9][8] != 1:
        return False, "dark module"
    for (oy, ox) in [(0, 0), (0, size - 7), (size - 7, 0)]:
        for r in range(7):
            for c in range(7):
                edge = r in (0, 6) or c in (0, 6)
                center = 2 <= r <= 4 and 2 <= c <= 4
                if matrix[oy + r][ox + c] != (1 if (edge or center) else 0):
                    return False, "finder %d,%d" % (oy, ox)
    for i in range(8, size - 8):
        if matrix[6][i] != (1 if i % 2 == 0 else 0):
            return False, "timing row"
        if matrix[i][6] != (1 if i % 2 == 0 else 0):
            return False, "timing col"
    return True, ""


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
        spec, why = spec_ok(case["matrix"], case["size"])
        img = render(case["matrix"]).convert("RGB")
        result = zxingcpp.read_barcodes(img)
        got = result[0].text if result else None
        if got == case["text"] and spec:
            ok += 1
            print("OK   %-12s v%-2s mask%s  %d bytes" % (case["name"], case["version"], case["mask"], len(case["text"])))
        else:
            bad += 1
            print("FAIL %-12s v%-2s mask%s  spec=%s %s  %r -> %r" % (
                case["name"], case["version"], case["mask"], spec, why,
                case["text"][:44], (got or "")[:44]))
    print("QR 검증: 통과 %d / 실패 %d (총 %d)" % (ok, bad, len(cases)))
    return 0 if bad == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

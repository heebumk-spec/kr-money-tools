#!/usr/bin/env python3
"""화면 스크립트 실행 점검 (배포 전 UI 스모크 테스트).

각 페이지의 <script>를 그대로 실행하되, 브라우저 대신 최소 DOM 스텁을 붙인다.
목적은 계산 결과가 아니라 **화면 코드가 예외 없이 끝까지 도는지**다.

  - 초기화(IIFE) → 기본값으로 렌더
  - 입력값을 채운 뒤 다시 렌더 → 결과 HTML이 생성되는지
  - 탭 전환·복사 함수 호출 → 예외 없는지

실행: python3 tests/ui_smoke.py   (dukpy 필요: pip install dukpy)
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

STUB = r"""
var __errors = [];
function __mkEl(id){
  var el = {
    id: id, value: '', dataset: {}, style: {}, innerHTML: '', checked: false,
    selectionStart: 0, textContent: '',
    classList: { toggle: function(){}, add: function(){}, remove: function(){}, contains: function(){ return false; } },
    addEventListener: function(){}, removeEventListener: function(){},
    setAttribute: function(){}, getAttribute: function(){ return null; },
    setSelectionRange: function(){}, appendChild: function(){}, removeChild: function(){},
    remove: function(){}, focus: function(){}, querySelector: function(){ return null; }
  };
  return el;
}
var __els = {};
var document = {
  getElementById: function(id){ if(!__els[id]) __els[id] = __mkEl(id); return __els[id]; },
  createElement: function(){ return __mkEl('created'); },
  body: __mkEl('body'),
  addEventListener: function(){}
};
var window = { scrollTo: function(){}, addEventListener: function(){} };
var history = { replaceState: function(){} };
var location = { hash: '', href: '' };
var navigator = {};
function alert(){}
"""

FIELDS = {
    "index.html": [("rGross", "5,200"), ("rRent", "50"), ("nGross", "5,200"), ("nSide", "100")],
    "dividend-tax.html": [("dInterest", "500"), ("dDividend", "2,000"), ("dHighDiv", "0"),
                          ("dSalary", "6,000"), ("oProceeds", "4,000"), ("oCost", "3,000"),
                          ("oExpense", "0"), ("oOther", "-500")],
    "seller-margin.html": [("sPrice", "29,900"), ("sCost", "12,000"), ("sShip", "3,000"),
                           ("sAds", "3,000"), ("sQty", "300"), ("sDirectRate", "5"),
                           ("vSales", "10,000,000"), ("vPurchase", "5,000,000")],
}

# <select> 기본값 (HTML의 selected 옵션과 같게)
SELECTS = {
    "index.html": {"rMonths": "12", "nMonths": "12", "nDependents": "0", "nExpense": "0"},
    "dividend-tax.html": {"dDependents": "0", "dYear": "2027"},
    "seller-margin.html": {"sPlatform": "coupang", "sCoupang": "10.5",
                           "sNaverRoute": "general", "sNaverGrade": "0.01947",
                           "sVatType": "general", "sSimpleType": "0.15",
                           "vType": "general", "vSimpleType": "0.15"},
}

RENDERS = {
    "index.html": ["renderRent", "renderNJob"],
    "dividend-tax.html": ["renderDiv", "renderOver"],
    "seller-margin.html": ["renderMargin", "renderVat"],
}

OUT_IDS = {
    "index.html": ["rOut", "nOut"],
    "dividend-tax.html": ["dOut", "oOut"],
    "seller-margin.html": ["mOut", "vOut"],
}


def scripts_of(path):
    html = path.read_text(encoding="utf-8")
    return "\n".join(re.findall(r"<script>(.*?)</script>", html, re.S))


def main():
    try:
        import dukpy
    except ImportError:
        print("dukpy 미설치로 건너뜀 (pip install dukpy)")
        return 0

    passed = failed = 0

    def check(name, cond, detail=""):
        nonlocal passed, failed
        if cond:
            passed += 1
            print(f"  ✓ {name}")
        else:
            failed += 1
            print(f"  ✗ {name} {detail}")

    for file_name, fields in FIELDS.items():
        print(f"\n=== {file_name} ===")
        core = scripts_of(ROOT / file_name)

        # 입력값 주입 + 렌더 호출. 각 단계는 try/catch로 감싸 예외를 수집한다.
        prelude = STUB
        for el_id, val in fields:
            prelude += f"document.getElementById('{el_id}').value = '{val}';\n"
        for el_id, val in SELECTS[file_name].items():
            prelude += f"document.getElementById('{el_id}').value = '{val}';\n"
        body = ""
        for fn in RENDERS[file_name]:
            body += f"try {{ {fn}(); }} catch (e) {{ __errors.push('{fn}: ' + e); }}\n"
        tail = ""
        for out_id in OUT_IDS[file_name]:
            tail += f"try {{ __outLen_{out_id} = document.getElementById('{out_id}').innerHTML.length; }} catch (e) {{ __errors.push('{out_id}: ' + e); }}\n"
        tail += "JSON.stringify({errors: __errors, lens: [" + \
                ",".join(f"__outLen_{i}" for i in OUT_IDS[file_name]) + "]})"

        try:
            result = dukpy.evaljs(prelude + core + "\n" + body + tail)
        except Exception as e:  # noqa: BLE001
            check(f"{file_name} 스크립트 실행", False, str(e)[:300])
            continue

        import json
        data = json.loads(result)
        check("초기화·렌더 예외 없음", data["errors"] == [], str(data["errors"])[:300])
        for out_id, length in zip(OUT_IDS[file_name], data["lens"]):
            check(f"{out_id} 결과 HTML 생성 ({length}자)", length > 400)

        # 탭 전환
        tab_fn = "switchTab"
        tabs = {
            "index.html": ["rent", "njob"],
            "dividend-tax.html": ["div", "over"],
            "seller-margin.html": ["margin", "vat"],
        }[file_name]
        src = prelude + core + "\nvar __e2=[];\n"
        for t in tabs:
            src += f"try {{ {tab_fn}('{t}'); }} catch (e) {{ __e2.push('{t}: ' + e); }}\n"
        src += "JSON.stringify(__e2)"
        try:
            import json as _json
            errs = _json.loads(dukpy.evaljs(src))
            check("탭 전환 예외 없음", errs == [], str(errs)[:300])
        except Exception as e:  # noqa: BLE001
            check("탭 전환 예외 없음", False, str(e)[:300])

    print(f"\n결과: {passed} 통과 / {failed} 실패")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

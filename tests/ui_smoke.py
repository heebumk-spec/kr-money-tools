#!/usr/bin/env python3
"""화면 스크립트 실행 점검 (배포 전 UI 스모크 테스트).

각 페이지의 <script>를 그대로 실행하되, 브라우저 대신 최소 DOM 스텁을 붙인다.
목적은 계산 결과가 아니라 **화면 코드가 예외 없이 끝까지 도는지**다.

  - 초기화(IIFE) → 기본값으로 렌더
  - 입력값을 채운 뒤 다시 렌더 → 결과 HTML이 생성되는지
  - 탭형 페이지는 탭 전환까지

실행: python3 tests/ui_smoke.py   (dukpy 필요: pip install dukpy)
"""
import json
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
    remove: function(){}, focus: function(){},
    querySelector: function(){ return __mkEl('q'); },
    querySelectorAll: function(){ return []; }
  };
  return el;
}
var __els = {};
var document = {
  getElementById: function(id){ if(!__els[id]) __els[id] = __mkEl(id); return __els[id]; },
  createElement: function(){ return __mkEl('created'); },
  querySelector: function(){ return __mkEl('q'); },
  querySelectorAll: function(){ return []; },
  body: __mkEl('body'),
  addEventListener: function(){}
};
var window = { scrollTo: function(){}, addEventListener: function(){} };
var history = { replaceState: function(){} };
var location = { hash: '', href: '' };
var navigator = { clipboard: { writeText: function(){} } };
function alert(){}
"""

# 페이지별 입력값 (id, value), select 기본값, 렌더 함수, 결과 컨테이너, 탭 목록
PAGES = {
    "index.html": {
        "fields": [("rGross", "5,200"), ("rRent", "50"), ("nGross", "5,200"), ("nSide", "100")],
        "selects": {"rMonths": "12", "nMonths": "12", "nDependents": "0", "nExpense": "0"},
        "renders": ["renderRent", "renderNJob"],
        "outs": ["rOut", "nOut"],
        "tabs": ["rent", "njob"],
    },
    "dividend-tax.html": {
        "fields": [("dInterest", "500"), ("dDividend", "2,000"), ("dHighDiv", "0"),
                   ("dSalary", "6,000"), ("oProceeds", "4,000"), ("oCost", "3,000"),
                   ("oExpense", "0"), ("oOther", "-500")],
        "selects": {"dDependents": "0", "dYear": "2027"},
        "renders": ["renderDiv", "renderOver"],
        "outs": ["dOut", "oOut"],
        "tabs": ["div", "over"],
    },
    "seller-margin.html": {
        "fields": [("sPrice", "29,900"), ("sCost", "12,000"), ("sShip", "3,000"),
                   ("sAds", "3,000"), ("sQty", "300"), ("sDirectRate", "5"),
                   ("vSales", "10,000,000"), ("vPurchase", "5,000,000")],
        "selects": {"sPlatform": "coupang", "sCoupang": "10.5", "sNaverRoute": "general",
                    "sNaverGrade": "0.01947", "sVatType": "general", "sSimpleType": "0.15",
                    "vType": "general", "vSimpleType": "0.15"},
        "renders": ["renderMargin", "renderVat"],
        "outs": ["mOut", "vOut"],
        "tabs": ["margin", "vat"],
    },
    "salary.html": {
        "fields": [("sAnnual", "5,000"), ("sNonTax", "20")],
        "selects": {"sFamily": "1"},
        "renders": ["render"],
        "outs": ["sOut"],
        "tabs": [],
    },
    "severance.html": {
        "fields": [("vJoin", "2019-03-02"), ("vLeave", "2026-12-31"), ("vWage3", "12,000,000"),
                   ("vBonus", "4,000,000"), ("vAnnual", "800,000"), ("vPeriod", "92"),
                   ("vPayDirect", "")],
        "selects": {},
        "renders": ["renderSev"],
        "outs": ["vOut"],
        "tabs": [],
    },
    "unemployment.html": {
        "fields": [("uAge", "34"), ("uYears", "3"), ("uMonths", "6"), ("uWage", "3,200,000"),
                   ("uPeriod", "91")],
        "selects": {"uHours": "8"},
        "renders": ["renderUne"],
        "outs": ["uOut"],
        "tabs": [],
    },
    "loan-dsr.html": {
        "fields": [("lIncome", "6,000"), ("lExisting", "0"), ("lPrice", "60,000"),
                   ("lPrincipal", "42,000"), ("lRate", "4.10")],
        "selects": {"lYears": "30", "lMethod": "equal", "lHouses": "1", "lReg": "no"},
        "renders": ["renderLoan"],
        "outs": ["lOut"],
        "tabs": [],
    },
    "rent-vs-jeonse.html": {
        "fields": [("rDeposit", "30,000"), ("rLoan", "24,000"), ("rLoanRate", "3.80"),
                   ("rGuarantee", "0.10"), ("rEquityRate", "3.0"), ("rMonthly", "80"),
                   ("rGross", "5,000")],
        "selects": {"rYears": "2"},
        "renders": ["renderRvj"],
        "outs": ["rOut"],
        "tabs": [],
    },
    "supplement-check.html": {
        "fields": [("aPrice", "29,900"), ("aUnits", "90"), ("aPer", "2"), ("aTimes", "1"),
                   ("aMg", "500"), ("bPrice", "45,000"), ("bUnits", "180"), ("bPer", "2"),
                   ("bTimes", "1"), ("bMg", "500")],
        "selects": {"pKind": "collagen"},
        "renders": ["renderSup"],
        "outs": ["pOut"],
        "tabs": [],
    },
    "saju-2027.html": {
        "fields": [("sBirth", "1990-05-15"), ("sTime", "07:30")],
        "selects": {},
        "renders": ["renderSaju"],
        "outs": ["jOut"],
        "tabs": [],
        # 계산 결과에 특정 간지가 나오는지까지 확인
        "expect": ["庚午", "辛巳", "庚辰", "정관"],
    },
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

    for file_name, spec in PAGES.items():
        print(f"\n=== {file_name} ===")
        core = scripts_of(ROOT / file_name)

        prelude = STUB
        for el_id, val in spec["fields"]:
            prelude += f"document.getElementById('{el_id}').value = '{val}';\n"
        for el_id, val in spec["selects"].items():
            prelude += f"document.getElementById('{el_id}').value = '{val}';\n"
        body = ""
        for fn in spec["renders"]:
            body += f"try {{ {fn}(); }} catch (e) {{ __errors.push('{fn}: ' + e); }}\n"
        tail = ""
        for out_id in spec["outs"]:
            tail += (f"try {{ __out_{out_id} = document.getElementById('{out_id}').innerHTML; }} "
                     f"catch (e) {{ __errors.push('{out_id}: ' + e); }}\n")
        tail += "JSON.stringify({errors: __errors, outs: {" + \
                ",".join(f"'{i}': __out_{i}" for i in spec["outs"]) + "}})"

        try:
            data = json.loads(dukpy.evaljs(prelude + core + "\n" + body + tail))
        except Exception as e:  # noqa: BLE001
            check(f"{file_name} 스크립트 실행", False, str(e)[:300])
            continue

        check("초기화·렌더 예외 없음", data["errors"] == [], str(data["errors"])[:300])
        for out_id in spec["outs"]:
            out = data["outs"].get(out_id, "")
            check(f"{out_id} 결과 HTML 생성 ({len(out)}자)", len(out) > 400)
            check(f"{out_id}에서 NaN·undefined 없음",
                  "NaN" not in out and "undefined" not in out and "null" not in out,
                  out[max(0, out.find("NaN") - 40):out.find("NaN") + 40] if "NaN" in out else "")
        for text in spec.get("expect", []):
            joined = "".join(data["outs"].get(i, "") for i in spec["outs"])
            check(f"결과에 '{text}' 표시", text in joined)

        if spec["tabs"]:
            src = prelude + core + "\nvar __e2=[];\n"
            for t in spec["tabs"]:
                src += f"try {{ switchTab('{t}'); }} catch (e) {{ __e2.push('{t}: ' + e); }}\n"
            src += "JSON.stringify(__e2)"
            try:
                errs = json.loads(dukpy.evaljs(src))
                check("탭 전환 예외 없음", errs == [], str(errs)[:300])
            except Exception as e:  # noqa: BLE001
                check("탭 전환 예외 없음", False, str(e)[:300])

    print(f"\n결과: {passed} 통과 / {failed} 실패")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

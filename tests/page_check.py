#!/usr/bin/env python3
"""세 계산기 HTML 정적 검사 (배포 전 점검).

검사 항목
  [1] 기본 구조 — charset·viewport·lang·h1 1개·탭 패널
  [2] JS element id 연결 — getElementById로 찾는 id가 HTML에 모두 있는지
  [3] 인라인 핸들러 — onclick 등에서 부르는 함수가 정의돼 있는지
  [4] 계산 코어 — CALC-CORE 마커·POLICY 상수·페이지별 기준값
  [5] SEO — title·description·og·canonical·twitter·JSON-LD(WebApplication+FAQPage)
  [6] 내부 연결 — 상단 네비게이션 3개 링크·현재 페이지 표시·sitemap 등재
  [7] 수익화·신뢰 요소 — 상품 CTA·블로그·면책·브라우저 내 계산
  [8] 외부 의존성 없음 — 단일 HTML
  [9] 파일 구성·JS 문법

실행: python3 tests/page_check.py
"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

passed = failed = 0


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print(f"  ✓ {name}")
    else:
        failed += 1
        print(f"  ✗ {name} {detail}")


class Collector(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.tags = []
        self.handlers = []
        self.links = []
        self.attrs_all = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        self.tags.append(tag)
        if "id" in d:
            self.ids.add(d["id"])
        if tag == "a" and d.get("href"):
            self.links.append((d["href"], d.get("aria-current")))
        for k, v in attrs:
            self.attrs_all.append((tag, k, v))
            if k.startswith("on") and v:
                self.handlers.append((tag, k, v))


BASE = "https://heebumk-spec.github.io/kr-money-tools/"

PAGES = [
    {
        "file": "index.html",
        "url": BASE,
        "label": "월세 세액공제·N잡 3.3%",
        "policy": ["rentCap: 10000000", "rentCapReform: 14000000", "healthRate: 0.0719",
                   "ltcRate: 0.009448", "sideIncomeThreshold: 20000000"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://blog.naver.com/heebumk"],
        "min_faq": 6,
    },
    {
        "file": "dividend-tax.html",
        "url": BASE + "dividend-tax.html",
        "label": "배당 실수령·해외주식 양도세",
        "policy": ["finThreshold: 20000000", "finStandardRate: 0.14", "grossUp2027: 0.11",
                   "grossUp2026: 0.10", "capGainCredit: 2500000", "capGainRate: 0.20"],
        "cta": ["https://heebumk.gumroad.com/l/monthly-dividend-cashflow-simulator",
                "https://blog.naver.com/heebumk"],
        "min_faq": 6,
    },
    {
        "file": "seller-margin.html",
        "url": BASE + "seller-margin.html",
        "label": "셀러 순수익·부가세",
        "policy": ["vatRate: 0.10", "simpleThreshold: 104000000", "simpleExempt: 48000000",
                   "simplePurchaseCredit: 0.005", "coupangServiceFee: 55000"],
        "cta": ["https://heebumk.gumroad.com/l/popup-retail-settlement-template",
                "https://kmong.com/gig/869317"],
        "min_faq": 6,
    },
    {
        "file": "salary.html",
        "url": BASE + "salary.html",
        "label": "2027 연봉 실수령액·4대보험",
        "core_var": ["var SAL", "npHigh: 6590000", "npLow: 410000", "ltc: 0.1390", "np: 0.0500"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://kmong.com/gig/869317"],
        "min_faq": 4,
        "tabs": False,
    },
    {
        "file": "severance.html",
        "url": BASE + "severance.html",
        "label": "퇴직금·퇴직소득세",
        "core_var": ["var SEV", "minServiceDays: 365", "localTaxRate: 0.10", "45200000", "61700000"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://blog.naver.com/heebumk"],
        "min_faq": 4,
        "tabs": False,
    },
    {
        "file": "unemployment.html",
        "url": BASE + "unemployment.html",
        "label": "실업급여 수급액·기간",
        "core_var": ["var UNE", "baseCap: 113500", "dailyCap: 68100", "10320", "10700"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://blog.naver.com/heebumk"],
        "min_faq": 4,
        "tabs": False,
    },
    {
        "file": "loan-dsr.html",
        "url": BASE + "loan-dsr.html",
        "label": "주담대 DSR·취득세",
        "core_var": ["var LOAN", "metro: 0.0300", "local: 0.0075", "firstHomeCut: 2000000"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://blog.naver.com/heebumk"],
        "min_faq": 4,
        "tabs": False,
    },
    {
        "file": "rent-vs-jeonse.html",
        "url": BASE + "rent-vs-jeonse.html",
        "label": "전세 vs 월세 손익분기",
        "core_var": ["var RVJ", "rentCap: 10000000", "rentCapReform: 14000000", "rentRateLow: 0.17"],
        "cta": ["https://heebumk.gumroad.com/l/tax-credit-4account-split-2027",
                "https://kmong.com/gig/869317"],
        "min_faq": 4,
        "tabs": False,
    },
    {
        "file": "supplement-check.html",
        "url": BASE + "supplement-check.html",
        "label": "영양제 1일 비용·가성비",
        "core_var": ["var SUP", "collagen", "costPer1000mg"],
        "cta": ["https://heebumk.gumroad.com/l/supplement-label-decoder-2027",
                "https://naver.me/5PWLy0KH"],
        "min_faq": 4,
        "tabs": False,
        "affiliate": True,
    },
    {
        "file": "saju-2027.html",
        "url": BASE + "saju-2027.html",
        "label": "2027 만세력 맛보기",
        "core_var": ["var SAJU", "dayCycleShift: 49", "stems:", "monthTerms"],
        "cta": ["https://kmong.com/gig/869317", "https://blog.naver.com/heebumk"],
        "min_faq": 4,
        "tabs": False,
    },
]

SITEMAP = (ROOT / "sitemap.xml").read_text(encoding="utf-8")

for page in PAGES:
    file_name = page["file"]
    html = (ROOT / file_name).read_text(encoding="utf-8")
    c = Collector()
    c.feed(html)
    script = "\n".join(re.findall(r"<script>(.*?)</script>", html, re.S))

    print(f"\n=== {file_name} ===")

    print("\n[1] 기본 구조")
    check("charset utf-8 선언", 'charset="utf-8"' in html[:1024])
    check("viewport 메타", 'name="viewport"' in html)
    check("lang=ko", html.lstrip().startswith("<!DOCTYPE html>") and 'lang="ko"' in html[:200])
    check("닫는 </html>", html.rstrip().endswith("</html>"))
    check("h1은 1개", html.count("<h1") == 1, f"(h1 {html.count('<h1')}개)")
    if page.get("tabs", True):
        check("탭 2개·패널 2개", len([t for t in c.tags if t == "section"]) >= 2)
        check("aria-selected 탭 1개만 선택", html.count('role="tab" aria-selected="true"') == 1)

    print("\n[2] JS element id 연결")
    referenced = set(re.findall(r"getElementById\('([^']+)'\)", script + html))
    missing = sorted(i for i in referenced if i not in c.ids)
    check(f"JS가 참조하는 id {len(referenced)}개 모두 존재", not missing, f"누락: {missing}")

    print("\n[3] 인라인 핸들러")
    handler_fns = set()
    for _tag, _attr, val in c.handlers:
        handler_fns |= set(re.findall(r"(\w+)\(", val))
    defined = set(re.findall(r"function\s+(\w+)\s*\(", script))
    undefined = sorted(f for f in handler_fns if f not in defined)
    check(f"onclick 함수 {len(handler_fns)}개 정의됨", not undefined, f"미정의: {undefined}")

    print("\n[4] 계산 코어")
    check("CALC-CORE 마커 존재", "===CALC-CORE-START===" in html and "===CALC-CORE-END===" in html)
    if page.get("tabs", True):
        check("정책 상수 객체", "var POLICY" in html)
        for item in page["policy"]:
            key, val = item.split(": ")
            check(f"기준값 {key} = {val}", item in html, f"({key} 불일치)")
    else:
        for item in page["core_var"]:
            check(f"기준값/코어 {item}", item in html)
    if page.get("tabs", True):
        check("나눗셈 0 방어 (0으로 나누는 분기 존재)", html.count("> 0 ?") >= 2)
    else:
        check("나눗셈 0 방어 (0 나눗셈 분기 존재)", ("> 0 ?" in html) or ("<= 0" in html))

    print("\n[5] SEO")
    for tag, pattern in [
        ("title", r"<title>[^<]{10,}</title>"),
        ("description", r'name="description" content="[^"]{50,}"'),
        ("keywords", r'name="keywords" content="[^"]{20,}"'),
        ("og:title", r'property="og:title"'),
        ("og:description", r'property="og:description"'),
        ("og:image", r'property="og:image"'),
        ("og:url", r'property="og:url"'),
        ("canonical", r'rel="canonical"'),
        ("twitter:card", r'name="twitter:card"'),
        ("robots", r'name="robots"'),
    ]:
        check(tag, re.search(pattern, html) is not None)

    ld = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S)
    check("JSON-LD 존재", ld is not None)
    if ld:
        try:
            data = json.loads(ld.group(1))
            check("JSON-LD 파싱", True)
            types = [n.get("@type") for n in data.get("@graph", [])]
            check("WebApplication + FAQPage 스키마",
                  "WebApplication" in types and "FAQPage" in types, f"({types})")
            faq = [n for n in data.get("@graph", []) if n.get("@type") == "FAQPage"]
            need = 6 if page.get("tabs", True) else 4
            check(f"JSON-LD FAQ {need}개 이상",
                  bool(faq) and len(faq[0].get("mainEntity", [])) >= need)
            app = [n for n in data.get("@graph", []) if n.get("@type") == "WebApplication"][0]
            check("JSON-LD url = canonical", app.get("url") == page["url"],
                  f"({app.get('url')})")
        except json.JSONDecodeError as e:
            check("JSON-LD 파싱", False, str(e))

    check(f"FAQ 접이식 {html.count('<details>')}개 (최소 {page['min_faq']})",
          html.count("<details>") >= page["min_faq"])

    print("\n[6] 상호 연결")
    hrefs = [h for h, _ in c.links]
    nav_all = ["index.html", "dividend-tax.html", "seller-margin.html", "salary.html", "severance.html",
               "unemployment.html", "loan-dsr.html", "rent-vs-jeonse.html", "supplement-check.html",
               "saju-2027.html"]
    check("상단 네비게이션 10개 링크",
          all("./" + h in hrefs for h in nav_all) and "./" in hrefs)
    check("현재 페이지 aria-current 표시", any(cur == "page" and h in hrefs for h, cur in c.links))
    canonical = re.search(r'rel="canonical" href="([^"]+)"', html)
    check("canonical = 이 페이지 URL", canonical and canonical.group(1) == page["url"],
          f"({canonical.group(1) if canonical else '없음'})")
    check("sitemap에 등재", page["url"] in SITEMAP)

    print("\n[7] 수익화·신뢰")
    for link in page["cta"]:
        check(f"CTA 링크 {link.split('/')[2]}", link in html)
    check("법적 면책 문구", "자문이 아닙니다" in html and "책임을 지지 않습니다" in html)
    if page.get("affiliate"):
        check("제휴 대가성 고지", html.count("제휴") >= 3 and "광고·제휴 고지" in html)
    check("브라우저 내 계산 안내", "서버로 전송되지 않고" in html)
    check("기준일 표기", "기준일 2026년 12월 1일" in html)

    print("\n[8] 외부 의존성 없음")
    ext_script = re.findall(r'<script[^>]+src=', html)
    ext_css = re.findall(r'<link[^>]+rel="stylesheet"', html)
    ext_font = re.findall(r"@import|fonts\.googleapis|cdn\.", html)
    ext_img = re.findall(r'<img[^>]+src="https?://', html)
    check("외부 스크립트 없음", not ext_script, str(ext_script))
    check("외부 스타일시트 없음", not ext_css, str(ext_css))
    check("외부 폰트/CDN 없음", not ext_font, str(ext_font))
    check("외부 이미지 없음", not ext_img, str(ext_img))

    print("\n[9] JS 문법")
    try:
        import esprima
        try:
            esprima.parseScript(script)
            check(f"스크립트 파싱 성공 ({len(script)}자)", True)
        except Exception as e:  # noqa: BLE001
            check("스크립트 파싱 성공", False, str(e))
    except ImportError:
        print("  - esprima 미설치로 건너뜀 (pip install esprima)")

print("\n=== 파일 구성 ===")
from PIL import Image  # noqa: E402
for name in ["index.html", "dividend-tax.html", "seller-margin.html", "salary.html", "severance.html",
             "unemployment.html", "loan-dsr.html", "rent-vs-jeonse.html", "supplement-check.html",
             "saju-2027.html", "og-image.png", "robots.txt", "sitemap.xml", "README.md",
             "tests/calc_test.py", "tests/calc_test2.py", "tests/page_check.py", "tests/node/run.js",
             "tools/build.py"]:
    check(f"{name} 존재", (ROOT / name).exists())
check("og-image 1200×630", Image.open(ROOT / "og-image.png").size == (1200, 630))
for page in PAGES:
    check(f"sitemap URL {page['file']}", page["url"] in SITEMAP)
locs = re.findall(r"<loc>([^<]+)</loc>", SITEMAP)
check("sitemap loc 중복 없음", len(locs) == len(set(locs)), f"({len(locs)}개)")
missing_locs = []
for loc in locs:
    rel = loc.replace("https://heebumk-spec.github.io/kr-money-tools/", "").strip("/")
    if rel == "":
        continue
    target = ROOT / rel
    if not (target.exists() or (target / "index.html").exists()):
        missing_locs.append(rel)
check("sitemap loc 파일 존재", not missing_locs, str(missing_locs))
check("sitemap에 앱 페이지 포함", "link-hub/" in SITEMAP and "quote-maker/" in SITEMAP)
check("robots.txt sitemap 안내", "sitemap.xml" in (ROOT / "robots.txt").read_text())

print(f"\n결과: {passed} 통과 / {failed} 실패")
raise SystemExit(0 if failed == 0 else 1)

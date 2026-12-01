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
    check("정책 상수 객체", "var POLICY" in html)
    for item in page["policy"]:
        key, val = item.split(": ")
        check(f"기준값 {key} = {val}", item in html, f"({key} 불일치)")
    check("나눗셈 0 방어 (0으로 나누는 분기 존재)", html.count("> 0 ?") >= 2)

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
            check("JSON-LD FAQ 5개 이상",
                  bool(faq) and len(faq[0].get("mainEntity", [])) >= 5)
            app = [n for n in data.get("@graph", []) if n.get("@type") == "WebApplication"][0]
            check("JSON-LD url = canonical", app.get("url") == page["url"],
                  f"({app.get('url')})")
        except json.JSONDecodeError as e:
            check("JSON-LD 파싱", False, str(e))

    check(f"FAQ 접이식 {html.count('<details>')}개 (최소 {page['min_faq']})",
          html.count("<details>") >= page["min_faq"])

    print("\n[6] 상호 연결")
    hrefs = [h for h, _ in c.links]
    check("상단 네비게이션 3개 링크",
          all(h in hrefs for h in ("./", "dividend-tax.html", "seller-margin.html")))
    check("현재 페이지 aria-current 표시", any(cur == "page" and h in hrefs for h, cur in c.links))
    canonical = re.search(r'rel="canonical" href="([^"]+)"', html)
    check("canonical = 이 페이지 URL", canonical and canonical.group(1) == page["url"],
          f"({canonical.group(1) if canonical else '없음'})")
    check("sitemap에 등재", page["url"] in SITEMAP)

    print("\n[7] 수익화·신뢰")
    for link in page["cta"]:
        check(f"CTA 링크 {link.split('/')[2]}", link in html)
    check("법적 면책 문구", "자문이 아닙니다" in html)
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
for name in ["index.html", "dividend-tax.html", "seller-margin.html", "og-image.png",
             "robots.txt", "sitemap.xml", "README.md",
             "tests/calc_test.py", "tests/calc_test2.py", "tests/page_check.py"]:
    check(f"{name} 존재", (ROOT / name).exists())
check("og-image 1200×630", Image.open(ROOT / "og-image.png").size == (1200, 630))
for page in PAGES:
    check(f"sitemap URL {page['file']}", page["url"] in SITEMAP)
check("sitemap URL 3개", SITEMAP.count("<loc>") == 3, f"({SITEMAP.count('<loc>')}개)")
check("robots.txt sitemap 안내", "sitemap.xml" in (ROOT / "robots.txt").read_text())

print(f"\n결과: {passed} 통과 / {failed} 실패")
raise SystemExit(0 if failed == 0 else 1)

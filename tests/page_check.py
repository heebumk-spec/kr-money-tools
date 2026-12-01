#!/usr/bin/env python3
"""index.html 구조·SEO·연결 점검 (배포 전 정적 검사).

- JS가 참조하는 모든 element id가 HTML에 존재하는지
- 인라인 onclick 핸들러 함수가 정의돼 있는지
- SEO 태그·JSON-LD·수익화 링크가 있는지
- 외부 의존성(스크립트/스타일/폰트/이미지) 없이 단일 파일인지
실행: python3 tests/page_check.py
"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
html = (ROOT / "index.html").read_text(encoding="utf-8")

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
        self.attrs_all = []

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        self.tags.append(tag)
        if "id" in d:
            self.ids.add(d["id"])
        for k, v in attrs:
            self.attrs_all.append((tag, k, v))
            if k.startswith("on") and v:
                self.handlers.append((tag, k, v))


c = Collector()
c.feed(html)

print("\n[1] 기본 구조")
check("charset utf-8 선언", 'charset="utf-8"' in html[:1024])
check("viewport 메타", 'name="viewport"' in html)
check("lang=ko", html.lstrip().startswith("<!DOCTYPE html>") and 'lang="ko"' in html[:200])
check("닫는 </html>", html.rstrip().endswith("</html>"))
check("h1은 1개", html.count("<h1") == 1, f"(h1 {html.count('<h1')}개)")
check("탭 2개·패널 2개", len([t for t in c.tags if t == "section"]) >= 2)

print("\n[2] JS element id 연결")
script = "\n".join(re.findall(r"<script>(.*?)</script>", html, re.S))
referenced = set(re.findall(r"getElementById\('([^']+)'\)", script))
referenced |= set(re.findall(r"getElementById\('([^']+)'\)", html))
missing = sorted(i for i in referenced if i not in c.ids)
check(f"JS가 참조하는 id {len(referenced)}개 모두 존재", not missing, f"누락: {missing}")

print("\n[3] 인라인 핸들러")
handler_fns = set()
for _tag, _attr, val in c.handlers:
    handler_fns |= set(re.findall(r"(\w+)\(", val))
defined = set(re.findall(r"function\s+(\w+)\s*\(", script))
undefined = sorted(f for f in handler_fns if f not in defined)
check(f"onclick 함수 {sorted(handler_fns)} 정의됨", not undefined, f"미정의: {undefined}")

print("\n[4] 계산 코어 구간")
check("CALC-CORE 마커 존재", "===CALC-CORE-START===" in html and "===CALC-CORE-END===" in html)
check("정책 상수 객체", "var POLICY" in html)
check("기준값: 월세 한도 1,000만", "rentCap: 10000000" in html)
check("기준값: 개정안 1,400만", "rentCapReform: 14000000" in html)
check("기준값: 건보 7.19%", "healthRate: 0.0719" in html)
check("기준값: 장기요양 0.9448%", "ltcRate: 0.009448" in html)
check("기준값: 보수외소득 2,000만", "sideIncomeThreshold: 20000000" in html)

print("\n[5] SEO")
for tag, pattern in [
    ("title", r"<title>[^<]{10,}</title>"),
    ("description", r'name="description" content="[^"]{50,}"'),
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
        check("WebApplication + FAQPage 스키마", "WebApplication" in types and "FAQPage" in types)
    except json.JSONDecodeError as e:
        check("JSON-LD 파싱", False, str(e))

faq_q = len(re.findall(r'<details>', html))
check(f"FAQ 접이식 {faq_q}개", faq_q >= 5)

print("\n[6] 수익화·신뢰 요소")
check("Gumroad 11호 상품 링크", "https://heebumk.gumroad.com/l/tax-credit-4account-split-2027" in html)
check("네이버 블로그 링크", "https://blog.naver.com/heebumk" in html)
check("개정안 미확정 문구", "본회의" in html and "미확정" in html)
check("법적 면책 문구", "세무" in html and "자문이 아닙니다" in html)
check("브라우저 내 계산 안내", "서버로 전송되지 않고" in html)

print("\n[7] 외부 의존성 없음")
ext_script = re.findall(r'<script[^>]+src=', html)
ext_css = re.findall(r'<link[^>]+rel="stylesheet"', html)
ext_font = re.findall(r"@import|fonts\.googleapis|cdn\.", html)
ext_img = re.findall(r'<img[^>]+src="https?://', html)
check("외부 스크립트 없음", not ext_script, str(ext_script))
check("외부 스타일시트 없음", not ext_css, str(ext_css))
check("외부 폰트/CDN 없음", not ext_font, str(ext_font))
check("외부 이미지 없음", not ext_img, str(ext_img))

print("\n[8] 파일 구성")
for name in ["index.html", "og-image.png", "robots.txt", "sitemap.xml", "README.md"]:
    check(f"{name} 존재", (ROOT / name).exists())
check("sitemap URL 일치", "richdad80.github.io/kr-money-tools" in (ROOT / "sitemap.xml").read_text())
from PIL import Image
check("og-image 1200×630", Image.open(ROOT / "og-image.png").size == (1200, 630))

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

print(f"\n결과: {passed} 통과 / {failed} 실패")
raise SystemExit(0 if failed == 0 else 1)

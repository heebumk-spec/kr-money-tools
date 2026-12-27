#!/usr/bin/env python3
"""'추천 리소스 · 제휴 도구' 정적 검사 (배포 전 점검).

  [1] tools/affiliates.config.json 형식·URL 규칙
  [2] 11개 계산기 페이지에 AFFIL 블록이 정확히 1개
  [3] 카드 수·링크가 설정과 일치, href="#" 같은 죽은 링크 없음
  [4] 제휴 카드는 rel="noopener sponsored" + 대가성 고지 문구
  [5] 승인 대기 슬롯(url 빈 값)은 화면에 링크로 나오지 않고 주석으로만 존재
  [6] slot.url 한 줄을 채우면 카드가 켜지는지(빌더 함수 메모리 테스트)

실행: python3 tests/affiliate_check.py
"""
import copy
import importlib.util
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
CFG_PATH = ROOT / "tools" / "affiliates.config.json"

PAGES = [
    "index.html", "dividend-tax.html", "seller-margin.html", "salary.html", "severance.html",
    "unemployment.html", "loan-dsr.html", "rent-vs-jeonse.html", "supplement-check.html",
    "auction-safety.html", "saju-2027.html",
]

passed = failed = 0


def check(name, cond, detail=""):
    global passed, failed
    if cond:
        passed += 1
        print(f"  ✓ {name}")
    else:
        failed += 1
        print(f"  ✗ {name} {detail}")


cfg = json.loads(CFG_PATH.read_text(encoding="utf-8"))
START = "<!-- AFFIL-START:kr-money-tools -->"
END = "<!-- AFFIL-END -->"

print("\n[1] 설정 파일")
check("version = 1", cfg.get("version") == 1)
slots = cfg.get("slots", {})
pages_cfg = cfg.get("pages", {})
check("슬롯 3종(tradingview·toss_sharelink·sovrn_iherb)",
      {"tradingview", "toss_sharelink", "sovrn_iherb"} <= set(slots))
for sid, slot in slots.items():
    url = (slot.get("url") or "").strip()
    check(f"slot {sid}: url은 비었거나 https", url == "" or url.startswith("https://"), url)
    check(f"slot {sid}: disclosure 키 존재", slot.get("disclosure") in cfg.get("disclosures", {}))
for slug, page in pages_cfg.items():
    for c in page.get("cards", []):
        ok = (c.get("href") or "").startswith("https://")
        if not ok:
            check(f"{slug} 카드 URL https", False, c.get("href"))
        if c.get("kind") == "affiliate":
            net = c.get("network")
            if net == "coupang":
                check(f"{slug} 쿠팡 링크 형식", c["href"].startswith("https://link.coupang.com/a/"))
            elif net == "naver_connect":
                check(f"{slug} 네이버 링크 형식", c["href"].startswith("https://naver.me/"))
            check(f"{slug} 제휴 카드 고지 키", net in cfg.get("disclosures", {}))
    for sid in page.get("slots", []):
        check(f"{slug} 슬롯 {sid} 정의됨", sid in slots)

print("\n[2] 페이지별 AFFIL 블록")
for fname in PAGES:
    slug = "index" if fname == "index.html" else fname.replace(".html", "")
    html_text = (ROOT / fname).read_text(encoding="utf-8")
    print(f"\n=== {fname} ===")
    check("AFFIL-START 1개", html_text.count(START) == 1, str(html_text.count(START)))
    check("AFFIL-END 1개", html_text.count(END) == 1, str(html_text.count(END)))
    m = re.search(re.escape(START) + r"([\s\S]*?)" + re.escape(END), html_text)
    block = m.group(1) if m else ""
    check("블록 존재", bool(block))
    check("affil CSS 포함", ".affil-card{" in html_text)
    page = pages_cfg.get(slug, {})
    active_slots = [s for s in page.get("slots", []) if (slots.get(s, {}).get("url") or "").strip()]
    expect_cards = len(page.get("cards", [])) + len(active_slots)
    cards = re.findall(r'<a class="affil-card[^"]*"[^>]*>', block)
    check(f"카드 수 {expect_cards}", len(cards) == expect_cards, f"({len(cards)}개)")
    check("죽은 링크(href=#) 없음", 'href="#"' not in block and 'href=""' not in block)
    for tag in cards:
        check("카드 target=_blank", 'target="_blank"' in tag, tag[:80])
    aff = [t for t in cards if 'class="affil-card is-aff' in t]
    own = [t for t in cards if 'class="affil-card is-own"' in t]
    for t in aff:
        check("제휴 카드 rel=noopener sponsored", 'rel="noopener sponsored"' in t, t[:90])
    for t in own:
        check("내 상품 카드 rel=noopener", 'rel="noopener"' in t and "sponsored" not in t, t[:90])
    if aff:
        check("대가성 고지 문단", '<p class="affil-disc">' in block and "수수료" in block or "수익을 받을" in block)
        check("대가성 문구(파트너스/쇼핑커넥트)", ("파트너스 활동의 일환" in block) or ("쇼핑커넥트" in block))
    pending = [s for s in page.get("slots", []) if s not in active_slots]
    visible = re.sub(r"<!--[\s\S]*?-->", "", block)
    for sid in pending:
        check(f"대기 슬롯 {sid}: 화면 링크 없음",
              not re.search(r"<a[^>]*" + re.escape(sid), visible) and f'data-slot="{sid}"' not in block)
        check(f"대기 슬롯 {sid}: 주석으로 존재", f"AFFIL-SLOT-PENDING: {sid}" in block)
        check(f"대기 슬롯 {sid}: pending 표시", 'data-affil-pending="' in visible and sid in visible)
    # 카드 href는 전부 설정에 있는 URL과 일치
    cfg_hrefs = {c["href"] for c in page.get("cards", [])}
    cfg_hrefs |= {(slots[s].get("url") or "") for s in active_slots}
    got_hrefs = set(re.findall(r'href="([^"]+)"', " ".join(cards)))
    check("카드 href = 설정 URL", got_hrefs == cfg_hrefs, f"차이 {got_hrefs ^ cfg_hrefs}")

print("\n[3] 슬롯 한 줄 토글 테스트")
spec = importlib.util.spec_from_file_location("kmt_build", ROOT / "tools" / "build.py")
kmt = importlib.util.module_from_spec(spec)
spec.loader.exec_module(kmt)
test_cfg = copy.deepcopy(cfg)
test_cfg["slots"]["tradingview"]["url"] = "https://example.com/tv-test"
out = kmt.affiliate_html("dividend-tax", test_cfg)
check("url 채우면 tradingview 카드 렌더", 'data-slot="tradingview"' in out and "https://example.com/tv-test" in out)
check("url 채우면 TradingView 대가성 문구 붙음", "TradingView 제휴 프로그램" in out)
check("url 채운 슬롯은 대기 주석에서 빠짐", "AFFIL-SLOT-PENDING: tradingview" not in out)
check("빈 슬롯은 여전히 링크 없음", 'href=""' not in out)
out0 = kmt.affiliate_html("dividend-tax", cfg)
check("기본 설정에서는 tradingview 링크 없음", "example.com" not in out0 and 'data-slot="tradingview"' not in out0)

print(f"\n결과: {passed} 통과 / {failed} 실패")
raise SystemExit(0 if failed == 0 else 1)

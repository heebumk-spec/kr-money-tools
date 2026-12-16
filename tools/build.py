#!/usr/bin/env python3
"""kr-money-tools 정적 페이지 빌더.

- tools/shared/base.css  : 모든 계산기가 공유하는 인라인 CSS
- tools/pages/<slug>.body.html : 본문({{FAQ}}, {{STANDARDS}} 치환자)
- tools/pages/<slug>.js        : 계산 코어 (===CALC-CORE-START=== ~ END 사이만 추출되어 HTML에 삽입)
- tools/pages/<slug>.meta.json : title/description/키워드/FAQ/기준값 표

출력: 저장소 루트의 <slug>.html (CSS·JS 인라인, 외부 의존성 0)
실행: python3 tools/build.py
"""
import json
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOOLS_DIR = ROOT / "tools"
PAGES_DIR = TOOLS_DIR / "pages"

# ---- 10종 클러스터 정의 (순서 = 상단 내비게이션 순서) -------------------------------
TOOLS = [
    ("index.html", "월세·N잡", "월세 세액공제·N잡 3.3% 건보료", "월세 환급액과 부업 건강보험료"),
    ("dividend-tax.html", "배당·양도세", "배당 실수령·해외주식 양도세", "금융소득종합과세·양도세 22%"),
    ("seller-margin.html", "셀러 마진", "스마트스토어·쿠팡 셀러 마진·부가세", "수수료 떼고 남는 돈"),
    ("salary.html", "연봉 실수령", "2027 연봉 실수령액·4대보험", "세전 연봉 → 통장에 찍히는 월급"),
    ("severance.html", "퇴직금", "퇴직금·퇴직소득세 실수령", "평균임금·환산급여·연분연승"),
    ("unemployment.html", "실업급여", "실업급여 수급액·기간", "소정급여일수 120~270일"),
    ("loan-dsr.html", "DSR·취득세", "주담대 DSR·월 상환액·취득세", "스트레스 DSR·1~3% 취득세"),
    ("rent-vs-jeonse.html", "전세vs월세", "전세 vs 월세 손익분기", "전세대출 이자 vs 월세−세액공제"),
    ("supplement-check.html", "영양제 가성비", "영양제 1일 비용·함량 가성비", "1,000mg당 단가 비교"),
    ("auction-safety.html", "경매·공매", "경매·공매 안전마진·권리 함정", "유찰 물건 실속 계산"),
    ("saju-2027.html", "2027 만세력", "2027 무료 만세력·일간 오행", "사주 4주와 정미년 세운 맛보기"),
]

# 계산기 10종 뒤에 붙는 별도 앱(별도 폴더). sitemap에 함께 넣습니다.
APPS = [
    ("quote-maker/", "0.9", "weekly"),
    ("quote-maker/studio.html", "0.8", "monthly"),
    ("link-hub/", "0.9", "weekly"),
    ("link-hub/studio.html", "0.8", "monthly"),
    ("terms-maker/", "0.9", "weekly"),
    ("terms-maker/studio.html", "0.8", "monthly"),
    ("store-pop/", "0.9", "weekly"),
    ("store-pop/studio.html", "0.8", "monthly"),
    ("contract-maker/", "0.9", "weekly"),
    ("contract-maker/studio.html", "0.8", "monthly"),
    ("invite-maker/", "0.9", "weekly"),
    ("invite-maker/studio.html", "0.8", "monthly"),
]

BRAND = "AI Rich Lab"
SITE = "https://heebumk-spec.github.io/kr-money-tools/"
BLOG = "https://blog.naver.com/heebumk"


def nav_html(current: str) -> str:
    links = []
    for href, label, _title, _blurb in TOOLS:
        cur = ' aria-current="page"' if href == current else ""
        cls = ' class="home"' if href == "index.html" else ""
        links.append(f'      <a href="./{href}"{cls}{cur}>{label}</a>')
    return (
        '<nav class="sitenav" aria-label="무료 계산기 11종 이동">\n'
        f'  <a class="sitenav-brand" href="./">{BRAND} <span>무료 계산기 11종</span></a>\n'
        '  <div class="sitenav-links">\n' + "\n".join(links) + "\n  </div>\n</nav>"
    )


def toolgrid_html(current: str) -> str:
    out = []
    for href, label, title, blurb in TOOLS:
        cur = ' aria-current="page"' if href == current else ""
        out.append(f'    <a href="./{href}"{cur}>{title}<small>{blurb}</small></a>')
    return '<div class="toolgrid">\n' + "\n".join(out) + "\n</div>"


def faq_html(faq) -> str:
    parts = ['<div class="faq" id="faq">', "  <h2>자주 묻는 질문</h2>"]
    for item in faq:
        parts.append("  <details>")
        parts.append(f"    <summary>{item['q']}</summary>")
        parts.append(f"    <p>{item['a']}</p>")
        parts.append("  </details>")
    parts.append("</div>")
    return "\n".join(parts)


def standards_html(rows, note) -> str:
    parts = [
        '  <h2>계산에 쓴 기준값</h2>',
        '  <div class="tblwrap"><table class="tbl">',
        "    <thead><tr><th>항목</th><th>적용값</th></tr></thead>",
        "    <tbody>",
    ]
    for k, v in rows:
        parts.append(f"      <tr><td>{k}</td><td>{v}</td></tr>")
    parts.append("    </tbody>")
    parts.append("  </table></div>")
    if note:
        parts.append(f'  <p class="disclaimer">{note}</p>')
    return "\n".join(parts)


def build_page(meta: dict) -> pathlib.Path:
    slug = meta["slug"].replace(".html", "")
    body = (PAGES_DIR / f"{slug}.body.html").read_text(encoding="utf-8")
    core_file = PAGES_DIR / f"{slug}.js"
    core = ""
    if core_file.exists():
        js = core_file.read_text(encoding="utf-8")
        m = re.search(r"===CALC-CORE-START===(.*?)===CALC-CORE-END===", js, re.S)
        inner = m.group(1)
        inner = re.sub(r"^\s*\*/", "", inner)
        inner = re.sub(r"/\*\s*$", "", inner)
        core = "/* ===CALC-CORE-START=== */\n" + inner.strip("\n") + "\n/* ===CALC-CORE-END=== */"
    ui_file = PAGES_DIR / f"{slug}.ui.js"
    if ui_file.exists():
        core = core + "\n/* ---- page UI ---- */\n" + ui_file.read_text(encoding="utf-8")
    body = body.replace("{{FAQ}}", faq_html(meta["faq"]))
    body = body.replace("{{STANDARDS}}", standards_html(meta["standards"], meta.get("standards_note", "")))
    body = body.replace("{{TOOLGRID}}", toolgrid_html(slug + ".html"))

    css = (TOOLS_DIR / "shared" / "base.css").read_text(encoding="utf-8")
    url = SITE + ("" if slug == "index" else slug + ".html")
    faq_ld = {
        "@type": "FAQPage",
        "mainEntity": [
            {"@type": "Question", "name": i["q"],
             "acceptedAnswer": {"@type": "Answer", "text": re.sub(r"<[^>]+>", "", i["a"])}}
            for i in meta["faq"]
        ],
    }
    app_ld = {
        "@type": "WebApplication",
        "name": meta["app_name"],
        "url": url,
        "applicationCategory": "FinanceApplication",
        "operatingSystem": "Any (웹 브라우저)",
        "inLanguage": "ko-KR",
        "description": meta["description"],
        "offers": {"@type": "Offer", "price": "0", "priceCurrency": "KRW"},
        "publisher": {"@type": "Organization", "name": BRAND, "url": BLOG},
    }
    ld = json.dumps({"@context": "https://schema.org", "@graph": [app_ld, faq_ld]},
                    ensure_ascii=False, indent=2)

    def _badge(b):
        if isinstance(b, list):
            text = b[0]
            cls = (" " + b[1]) if len(b) > 1 and b[1] else ""
            return f'    <span class="badge{cls}">{text}</span>'
        return f'    <span class="badge">{b}</span>'
    badges = "\n".join(_badge(b) for b in meta["badges"])

    html = f"""<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{meta['title']}</title>
<meta name="description" content="{meta['description']}">
<meta name="keywords" content="{meta['keywords']}">
<meta name="author" content="{BRAND}">
<meta name="robots" content="index, follow">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="{BRAND} 무료 계산기">
<meta property="og:locale" content="ko_KR">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{meta['og_title']}">
<meta property="og:description" content="{meta['og_desc']}">
<meta property="og:image" content="{SITE}og-image.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{meta['og_title']}">
<meta name="twitter:description" content="{meta['og_desc']}">
<meta name="twitter:image" content="{SITE}og-image.png">
<meta name="theme-color" content="#0f172a">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect width='100' height='100' rx='22' fill='%230f172a'/%3E%3Ctext y='72' x='50' font-size='58' text-anchor='middle'%3E%F0%9F%A7%BE%3C/text%3E%3C/svg%3E">
<script type="application/ld+json">
{ld}
</script>
<style>
{css}
</style>
</head>
<body>
<div class="wrap">

{nav_html(slug + ".html")}

<header>
  <p class="eyebrow">{meta['eyebrow']}</p>
  <h1>{meta['h1']}</h1>
  <p class="lead">{meta['lead']}</p>
  <div class="badges">
{badges}
  </div>
</header>

{body}

<div class="faq" style="margin-top:28px">
  <h2>다른 계산기도 써 보세요</h2>
  <p class="sub" style="margin:0 0 4px">같은 기준으로 만든 무료 계산기 11종입니다. 회원가입 없이 브라우저에서만 계산합니다.</p>
<!--TOOLGRID-->
</div>

<footer>
  <p><b>만든 곳</b> {BRAND} · <a href="{BLOG}" target="_blank" rel="noopener">blog.naver.com/heebumk</a> · <a href="https://github.com/heebumk-spec/kr-money-tools" target="_blank" rel="noopener">소스 보기</a></p>
  <p class="disclaimer">{meta['footer_note']}</p>
  <p class="disclaimer">입력한 값은 서버로 전송되지 않고 브라우저에서만 계산됩니다(개인정보 미저장). 광고·제휴 링크가 포함된 경우 해당 표시를 페이지에 명시했습니다.</p>
  <p class="disclaimer">ⓒ 2026 {BRAND}. 무료로 배포되는 계산기입니다.</p>
</footer>
</div>

<script>
{core}
</script>
</body>
</html>
"""
    html = html.replace("<!--TOOLGRID-->", toolgrid_html(slug + ".html"))
    out = ROOT / f"{slug}.html"
    out.write_text(html, encoding="utf-8")
    return out


CLUSTER_MARK = "/* ===== 10-tool cluster additions"


def patch_existing():
    """기존 3개 페이지의 내비게이션·푸터 링크·공용 CSS를 10종 기준으로 맞춘다."""
    css = (TOOLS_DIR / "shared" / "base.css").read_text(encoding="utf-8")
    cluster_css = css[css.index(CLUSTER_MARK):]
    for slug in ("index.html", "dividend-tax.html", "seller-margin.html"):
        path = ROOT / slug
        html = path.read_text(encoding="utf-8")
        changed = False
        new_nav = nav_html(slug)
        html, n1 = re.subn(r'<nav class="sitenav"[\s\S]*?</nav>', new_nav, html, count=1)
        changed = changed or bool(n1)
        if CLUSTER_MARK not in html:
            html = html.replace("</style>", cluster_css + "\n</style>", 1)
            changed = True
        foot = toolgrid_html(slug)
        if '<div class="toolgrid">' not in html:
            html, n2 = re.subn(
                r'<div class="footlinks"[^>]*>[\s\S]*?</div>',
                f'<div class="footlinks" style="display:block">\n{foot}\n</div>', html, count=1)
        else:
            html, n2 = re.subn(
                r'<div class="toolgrid">[\s\S]*?</div>', foot, html, count=1)
        if n1 or n2 or changed:
            path.write_text(html, encoding="utf-8")
        print(f"  patch {slug}: nav={n1} grid={n2} css={changed}")


def write_sitemap():
    rows = []
    for href, _l, _t, _b in TOOLS:
        loc = SITE + ("" if href == "index.html" else href)
        pri = "1.0" if href == "index.html" else "0.9"
        rows.append(f"""  <url>
    <loc>{loc}</loc>
    <lastmod>2026-12-01</lastmod>
    <changefreq>weekly</changefreq>
    <priority>{pri}</priority>
  </url>""")
    for path, pri, freq in APPS:
        rows.append(f"""  <url>
    <loc>{SITE}{path}</loc>
    <lastmod>2026-12-01</lastmod>
    <changefreq>{freq}</changefreq>
    <priority>{pri}</priority>
  </url>""")
    xml = ('<?xml version="1.0" encoding="UTF-8"?>\n'
           '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
           + "\n".join(rows) + "\n</urlset>\n")
    (ROOT / "sitemap.xml").write_text(xml, encoding="utf-8")


def main():
    built = []
    metas = sorted(PAGES_DIR.glob("*.meta.json"))
    for mp in metas:
        meta = json.loads(mp.read_text(encoding="utf-8"))
        out = build_page(meta)
        built.append(out.name)
        print(f"  built {out.name}")
    patch_existing()
    write_sitemap()
    print(f"완료: {len(built)}개 신규 페이지 + sitemap")


if __name__ == "__main__":
    main()

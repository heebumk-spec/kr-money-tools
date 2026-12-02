import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(ROOT, '..');
const BASE = 'https://heebumk-spec.github.io/kr-money-tools/invite-maker/';

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '초대한장' },
  'studio.html': { scripts: ['assets/core.js', 'assets/studio.js'], title: '초대한장 스튜디오' },
  'view.html': { scripts: ['assets/core.js', 'assets/view.js'], title: '초대장' }
};

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function idsOf(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

function refsOf(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/setText\('([A-Za-z0-9_-]+)'/g)) out.add(m[1]);
  for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  return out;
}

function hrefsOf(html) {
  return [...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1])
    .filter((h) => !/^(https?:|mailto:|tel:|data:)/.test(h));
}

function pngSize(file) {
  const buf = fs.readFileSync(file);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), sig: buf.slice(0, 8).toString('hex') };
}

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'view.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/landing.js', 'assets/view.js', 'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs', 'tests/view.test.mjs',
    'tools/make_og.py', 'tools/verify_qr.py'
  ];
  for (const f of files) assert.ok(exists(f), f + ' 없음');
});

test('OG 이미지는 1200×630 PNG다', () => {
  const png = pngSize(path.join(ROOT, 'assets/og-image.png'));
  assert.equal(png.sig.slice(0, 16), '89504e470d0a1a0a');
  assert.equal(png.w, 1200);
  assert.equal(png.h, 630);
  assert.ok(fs.statSync(path.join(ROOT, 'assets/og-image.png')).size > 20000, '용량');
});

test('페이지 기본 구조: charset · viewport · lang · title · description · canonical · OG', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport" content="width=device-width, initial-scale=1"/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(new RegExp('<title>' + meta.title).test(html), page + ': title');
    assert.ok(/<meta name="description" content="[^"]{60,}">/.test(html), page + ': description');
    assert.ok(html.includes('href="' + BASE + (page === 'index.html' ? '' : page) + '"'), page + ': canonical');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(/<meta property="og:image" content="https:\/\/heebumk-spec.github.io\/kr-money-tools\/invite-maker\/assets\/og-image.png">/.test(html), page + ': og:image');
    assert.ok(/<meta name="twitter:card" content="summary_large_image">/.test(html), page + ': twitter');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
    assert.ok(html.indexOf('<script src="assets/core.js"></script>') > 0, page + ': 코어 스크립트');
  }
});

test('스크립트·스타일 의존성: 외부 스크립트 0, 폰트만 CDN', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.deepEqual(scripts, meta.scripts, page + ': 스크립트 순서');
    for (const src of scripts) {
      assert.ok(exists(src), page + ': ' + src + ' 파일 없음');
      assert.ok(!/^https?:/.test(src), page + ': 외부 스크립트 금지');
    }
    for (const m of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)) {
      const href = m[1];
      if (/^https?:/.test(href)) {
        assert.ok(href.startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ': 외부 CSS는 폰트만');
      } else {
        assert.ok(exists(href), page + ': ' + href + ' 파일 없음');
      }
    }
  }
});

test('인라인 핸들러·javascript: 없음 (CSP 친화)', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.equal(/\son(click|change|input|submit|load|pointerdown)=/i.test(html), false, page);
    assert.equal(/javascript:/.test(html), false, page);
    assert.equal(/<form[^>]+action=/.test(html), false, page + ': 서버 전송 폼 없음');
  }
});

test('id 배선: 스크립트가 찾는 id가 모두 페이지에 있다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const ids = new Set(idsOf(read(page)));
    for (const script of meta.scripts.filter((s) => !s.endsWith('core.js'))) {
      const refs = refsOf(read(script));
      assert.ok(refs.size >= (script.endsWith('landing.js') ? 3 : (script.endsWith('view.js') ? 8 : 10)), script + ': 참조 id를 찾지 못함 (' + refs.size + ')');
      for (const id of refs) assert.ok(ids.has(id), page + ' ← ' + script + ': #' + id + ' 없음');
    }
  }
});

test('id 중복이 없다', () => {
  for (const page of Object.keys(PAGES)) {
    const ids = idsOf(read(page));
    const unique = new Set(ids);
    assert.equal(unique.size, ids.length, page + ': 중복 id ' + ids.filter((id, i) => ids.indexOf(id) !== i).join(','));
  }
});

test('label for가 실제 입력 id를 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const ids = new Set(idsOf(html));
    for (const m of html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) {
      assert.ok(ids.has(m[1]), page + ': label for="' + m[1] + '" 대상 없음');
    }
  }
});

test('버튼은 모두 type을 명시한다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
      assert.match(m[1], /type="button"/, page + ': type 없는 버튼 ' + m[1].slice(0, 60));
    }
  }
});

test('내부 링크가 실제 파일을 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const href of hrefsOf(html)) {
      const clean = href.split('#')[0].split('?')[0];
      if (!clean) continue;
      const target = path.resolve(ROOT, clean);
      const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
      assert.ok(ok, page + ': 링크 깨짐 ' + href);
    }
  }
});

test('교차 링크: 랜딩·스튜디오·뷰와 다른 무료 도구로 이어진다', () => {
  const landing = read('index.html');
  for (const dir of ['store-pop', 'link-hub', 'quote-maker', 'terms-maker', 'contract-maker', 'client-intake', 'review-wall']) {
    assert.ok(landing.includes('../' + dir + '/'), '랜딩: ' + dir);
    assert.ok(fs.existsSync(path.join(SITE, dir, 'index.html')), dir + ' 실제 존재');
  }
  assert.ok(landing.includes('href="../"'), '계산기 링크');
  assert.ok(read('studio.html').includes('href="index.html"'), '스튜디오: 소개 링크');
  for (const page of ['studio.html', 'view.html']) {
    assert.ok(read(page).includes('href="../"'), page + ': 계산기 링크');
  }
  assert.ok(read('view.html').includes('href="studio.html"'), '뷰: 스튜디오 링크');
});

test('사이트맵에 invite-maker 두 페이지가 등재되어 있다', () => {
  const sm = fs.readFileSync(path.join(SITE, 'sitemap.xml'), 'utf8');
  assert.ok(sm.includes('<loc>' + BASE + '</loc>'), 'sitemap: 랜딩');
  assert.ok(sm.includes('<loc>' + BASE + 'studio.html</loc>'), 'sitemap: 스튜디오');
});

test('build.py APPS에 invite-maker가 등록되어 있다', () => {
  const py = fs.readFileSync(path.join(SITE, 'tools/build.py'), 'utf8');
  assert.ok(py.includes('("invite-maker/", "0.9", "weekly")'), 'build.py 랜딩');
  assert.ok(py.includes('("invite-maker/studio.html", "0.8", "monthly")'), 'build.py 스튜디오');
});

test('서버 미저장 안내가 상·하단에 있다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.ok(html.includes('서버 저장 없음'), page + ': 안내 배지');
    assert.match(html, /class="legalbar/, page + ': 상단 띠');
    assert.match(html, /legalbar legalbar--bottom/, page + ': 하단 띠');
    const noStore = html.split('서버로 전송되지 않').length - 1;
    assert.ok(noStore >= 2, page + ': 서버 미전송 문구 2곳 이상 (실제 ' + noStore + ')');
  }
});

test('랜딩: 초대장 4종·테마 5종·FAQ 8개·구조화 데이터 2개', () => {
  const html = read('index.html');
  assert.equal((html.match(/class="type-card"/g) || []).length, 4, '종류 카드 4개');
  assert.match(html, /id="demoStage"/);
  for (const id of ['demoPopup', 'demoClass', 'demoSeminar', 'demoParty']) {
    assert.match(html, new RegExp('id="' + id + '"'), '데모 탭 ' + id);
  }
  assert.match(html, /id="themeSwatches"/);
  assert.match(html, /id="themeDemoStage"/);
  assert.match(html, /id="pricing"/);
  assert.equal((html.match(/<details class="faq-item">/g) || []).length, 8, 'FAQ 8개');

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 2, 'JSON-LD 2개');
  const parsed = blocks.map((b) => JSON.parse(b[1]));
  assert.deepEqual(parsed.map((p) => p['@type']).sort(), ['FAQPage', 'SoftwareApplication']);
  const faq = parsed.find((p) => p['@type'] === 'FAQPage');
  assert.equal(faq.mainEntity.length, 8, 'FAQ 구조화 데이터 8개');
  for (const q of faq.mainEntity) {
    assert.ok(q.name && q.acceptedAnswer.text.length > 30, 'FAQ 항목 내용');
    assert.ok(html.includes(q.name.replace(/&/g, '&amp;')), 'FAQ 질문이 화면에도 있음: ' + q.name);
  }
  const app = parsed.find((p) => p['@type'] === 'SoftwareApplication');
  assert.equal(app.offers[0].price, '0');
  assert.match(app.offers[1].name, /맞춤/);
  assert.equal(app.offers[1].price, undefined, '상담 상품은 금액을 표시하지 않는다');
  assert.ok((html.match(/3분/g) || []).length >= 2, '핵심 메시지');
  assert.equal(/결제하기|구매하기|장바구니/.test(html), false, '결제 버튼 없음');
});

test('스튜디오: 종류·테마·입력·공유·저장 도구가 배선되어 있다', () => {
  const html = read('studio.html');
  for (const id of ['kindPopup', 'kindClass', 'kindSeminar', 'kindParty',
    'themeCream', 'themeDark', 'themeGreen', 'themeCoral', 'themeSky',
    'fTitle', 'fSubtitle', 'fHostName', 'fHostDesc', 'fStartDate', 'fStartTime', 'fEndDate', 'fEndTime',
    'fVenue', 'fAddress', 'fFloor', 'fMapUrl', 'fPrice', 'fCapacity', 'fDress', 'fNote', 'fContact',
    'fBank', 'fAccount', 'fHolder', 'fReserveLabel', 'fReserveUrl',
    'itemLabel1', 'itemText1', 'itemLabel2', 'itemText2', 'itemLabel3', 'itemText3', 'itemLabel4', 'itemText4',
    'btnSample', 'btnCopyLink', 'btnIcs', 'btnHtml', 'btnPrint', 'btnNew',
    'previewStage', 'previewKind', 'previewTheme', 'previewDday', 'shareLink', 'linkLen', 'linkHint',
    'qrBox', 'warnList', 'warnCount', 'status', 'saveStatus', 'cardCss']) {
    assert.ok(html.includes('id="' + id + '"'), 'studio: #' + id);
  }
  assert.equal((html.match(/data-kind="/g) || []).length, 4, '종류 버튼 4개');
  assert.equal((html.match(/data-theme="/g) || []).length, 5, '테마 버튼 5개');
  assert.equal((html.match(/data-bind="/g) || []).length, 30, '입력 바인딩 30개');
  assert.equal(html.includes('₩'), false, '스튜디오에 판매 가격 표기 없음');
});

test('공유 초대장 페이지: 오류·QR·복사·캘린더·편집 도구가 있다', () => {
  const html = read('view.html');
  for (const id of ['inviteRoot', 'errorBox', 'errorMsg', 'viewBar', 'btnCopyLink', 'btnIcs', 'btnQr', 'btnPrint', 'btnEdit', 'qrPanel', 'qrBox', 'viewPolicy', 'cardCss']) {
    assert.ok(html.includes('id="' + id + '"'), 'view: #' + id);
  }
  assert.ok(/<meta name="robots" content="noindex, follow">/.test(html), '검색 노출 방지');
});

test('인쇄 스타일: A4·편집 도구 숨김·색 보존', () => {
  const css = read('assets/site.css');
  assert.match(css, /@media print/);
  assert.match(css, /\.no-print[^{]*\{[^}]*display: none !important;/);
  assert.match(css, /\.inv, \.inv \* \{ -webkit-print-color-adjust: exact/);
  assert.match(read('assets/core.js'), /@media print\{\.inv\{max-width:none;border:0/);
  assert.match(read('assets/core.js'), /@page\{size:A4;margin:14mm\}/);
});

test('README가 라이브 URL·기능·한계를 적고 있다', () => {
  const md = read('README.md');
  assert.ok(md.includes(BASE.trim()));
  assert.ok(md.includes(BASE + 'studio.html'));
  for (const word of ['팝업', '클래스', '세미나', '파티', 'D-day', '캘린더', 'QR', 'HTML', '서버']) {
    assert.ok(md.includes(word), 'README: ' + word);
  }
  assert.ok(md.includes('한계'));
  assert.ok(md.includes('서버에 저장되지 않습니다'));
});

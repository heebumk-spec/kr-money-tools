import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(ROOT, '..');
const BASE = 'https://heebumk-spec.github.io/kr-money-tools/store-pop/';
const SP = require(path.join(ROOT, 'assets/core.js'));

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '매장판' },
  'studio.html': { scripts: ['assets/core.js', 'assets/studio.js'], title: '매장판 스튜디오' }
};

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

function idsOf(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

function refsOf(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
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
    'index.html', 'studio.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/landing.js', 'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs',
    'tools/make_og.py', 'tools/verify_qr.py'
  ];
  for (const f of files) assert.ok(exists(f), f + ' 없음');
});

test('페이지 기본 구조: charset · viewport · lang · title · description · canonical · OG', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    assert.match(html, /^<!DOCTYPE html>/, page);
    assert.match(html, /<html lang="ko">/, page);
    assert.match(html, /<meta charset="utf-8">/, page);
    assert.match(html, /name="viewport" content="width=device-width, initial-scale=1"/, page);
    assert.ok(html.includes('<title>' + meta.title), page + ' title');
    assert.match(html, /<meta name="description" content="[^"]{40,}"/, page + ' description');
    assert.ok(html.includes('<link rel="canonical" href="' + BASE + (page === 'index.html' ? '' : page) + '">'), page + ' canonical');
    assert.ok(html.includes('property="og:title"'), page + ' og:title');
    assert.ok(html.includes('property="og:image" content="' + BASE + 'assets/og-image.png"'), page + ' og:image');
    assert.ok(html.includes('name="twitter:card" content="summary_large_image"'), page + ' twitter');
    assert.ok(html.includes('<meta name="theme-color"'), page + ' theme-color');
  }
});

test('스크립트·스타일 의존성: 외부 스크립트 0, 폰트 CDN만', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script([^>]*)>/g)].map((m) => m[1]);
    for (const attrs of scripts) {
      if (attrs.includes('src=')) {
        const src = /src="([^"]+)"/.exec(attrs)[1];
        assert.ok(!/^https?:/.test(src), page + ' 외부 스크립트: ' + src);
        assert.ok(meta.scripts.includes(src), page + ' 예상 스크립트: ' + src);
      }
    }
    for (const m of html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="(https?:[^"]+)"/g)) {
      assert.ok(m[1].startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ' 외부 CSS는 폰트만: ' + m[1]);
    }
    assert.match(html, /<link rel="stylesheet" href="assets\/site.css">/, page + ' 사이트 CSS');
    assert.match(html, /<style id="boardCss"><\/style>/, page + ' 판면 CSS 자리');
  }
});

test('인라인 핸들러·javascript: 없음 (CSP 친화)', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.ok(!/\son(click|change|input|load|error|submit)=/i.test(html), page + ' 인라인 핸들러');
    assert.ok(!/href="javascript:/i.test(html), page + ' javascript: 링크');
    assert.ok(!/<script>document\./.test(html), page + ' 인라인 스크립트 실행');
  }
});

test('id 배선: 스크립트가 찾는 id가 모두 페이지에 있다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const ids = new Set(idsOf(html));
    for (const script of meta.scripts.filter((s) => !s.endsWith('core.js'))) {
      const js = read(script);
      for (const ref of refsOf(js)) {
        assert.ok(ids.has(ref), page + ' 에 #' + ref + ' 없음 (' + script + ')');
      }
    }
  }
});

test('id 중복이 없다', () => {
  for (const page of Object.keys(PAGES)) {
    const ids = idsOf(read(page));
    const seen = new Set();
    for (const id of ids) {
      assert.ok(!seen.has(id), page + ' 중복 id: ' + id);
      seen.add(id);
    }
  }
});

test('label for가 실제 입력 id를 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const ids = new Set(idsOf(html));
    for (const m of html.matchAll(/<label[^>]*\bfor="([^"]+)"/g)) {
      assert.ok(ids.has(m[1]), page + ' label for=' + m[1] + ' 대상 없음');
    }
  }
});

test('버튼은 모두 type을 명시한다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/<button([^>]*)>/g)) {
      assert.match(m[1], /type="(button|submit|reset)"/, page + ' type 없는 버튼: ' + m[0].slice(0, 60));
    }
  }
});

test('data-bind 경로가 실제 상태 모델에 있다', () => {
  const html = read('studio.html');
  const blank = SP.blankState();
  for (const m of html.matchAll(/data-bind="([^"]+)"/g)) {
    const keys = m[1].split('.');
    let node = blank;
    for (const key of keys) {
      assert.ok(node && typeof node === 'object' && key in node, '없는 상태 경로: ' + m[1]);
      node = node[key];
    }
  }
  const binds = [...html.matchAll(/data-bind="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(new Set(binds).size === binds.length, 'data-bind 중복 없음');
});

test('스튜디오: 템플릿 4 · 테마 5 · 판형 3 · 입력·내보내기 배선', () => {
  const html = read('studio.html');
  for (const t of SP.TEMPLATES) assert.ok(html.includes('data-template="' + t.id + '"'), t.id + ' 템플릿 버튼');
  for (const t of SP.THEMES) assert.ok(html.includes('data-theme="' + t.id + '"'), t.id + ' 테마 칩');
  for (const f of SP.FORMATS) assert.ok(html.includes('data-format="' + f.id + '"'), f.id + ' 판형 버튼');
  for (const id of ['wifiSsid', 'wifiPass', 'wifiSecurity', 'wifiHidden', 'wifiShowPass', 'linkReview', 'linkInsta', 'payBank', 'payAccount', 'payHolder', 'payQrKind', 'payUrl', 'paySteps', 'eventTitle', 'eventPeriod', 'eventBenefit', 'eventUrl', 'shopName', 'boardTitle', 'shopTagline', 'shopNote', 'shopPhone']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' 입력');
  }
  for (const id of ['btnPrint', 'btnPng', 'btnHtml', 'btnSample', 'btnTogglePass', 'stageInner', 'printArea', 'qrList', 'warnList', 'saveStatus', 'status']) {
    assert.ok(html.includes('id="' + id + '"'), id + ' 요소');
  }
  assert.match(html, /WIFI<\/code>|WIFI:T:WPA/, '표준 WIFI 형식 안내');
});

test('랜딩: 업종 샘플 4 · 템플릿 4종 · 판형 3종 · 테마 5종 · FAQ 8개', () => {
  const html = read('index.html');
  for (const p of SP.PRESETS) assert.ok(html.includes('data-preset="' + p.id + '"'), p.id + ' 데모 탭');
  assert.ok(html.includes('id="sampleGrid"'), '샘플 그리드');
  assert.ok(html.includes('id="demoStage"'), '데모 무대');
  for (const t of SP.TEMPLATES) {
    const label = t.id === 'combo' ? '3분할' : t.id === 'wifi' ? '와이파이 단독' : t.id === 'pay' ? '계좌이체·무인매장' : '이벤트 QR';
    assert.ok(html.includes(label), t.id + ' 템플릿 소개');
  }
  for (const f of SP.FORMATS) assert.ok(html.includes(f.name.split(' ')[0]), f.id + ' 판형 소개');
  for (const th of SP.THEMES) assert.ok(html.includes(th.name), th.id + ' 테마 소개');
  assert.equal((html.match(/<details class="faq">/g) || []).length, 8, 'FAQ 8개');
  assert.match(html, /studio\.html/, '스튜디오 CTA');
  assert.ok(html.includes('https://blog.naver.com/heebumk'), '맞춤 제작 문의');
});

test('구조화 데이터: FAQPage 8문항 + SoftwareApplication (가격 0원)', () => {
  const html = read('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 1, 'JSON-LD 블록');
  const data = JSON.parse(blocks[0][1]);
  assert.equal(data['@context'], 'https://schema.org');
  const graph = data['@graph'];
  const faq = graph.find((g) => g['@type'] === 'FAQPage');
  const app = graph.find((g) => g['@type'] === 'SoftwareApplication');
  assert.ok(faq && app);
  assert.equal(faq.mainEntity.length, 9);
  for (const q of faq.mainEntity) {
    assert.ok(q.name.length > 4 && q.acceptedAnswer.text.length > 10, '질문/답 길이');
  }
  const details = [...html.matchAll(/<summary>([^<]+)<\/summary>/g)].map((m) => m[1]);
  assert.deepEqual(details, faq.mainEntity.map((q) => q.name), '화면 FAQ와 구조화 데이터가 같다');
  assert.equal(app.offers[0].price, '0');
  assert.equal(app.offers[0].priceCurrency, 'KRW');
  assert.equal(app.offers[1].price, '19000', '크몽 맞춤 세팅');
  assert.equal(app.offers[1].url, 'https://kmong.com/gig/888429');
  assert.equal(app.inLanguage, 'ko-KR');
});

test('법적·신뢰 문구: 서버 미저장 + 참고용 무료 웹툴이 두 페이지에 있다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.match(html, /와이파이 비밀번호/, page + ' 와이파이 비밀번호');
    assert.match(html, /서버로 전송·저장되지 않고/, page + ' 서버 미저장');
    assert.match(html, /참고용 무료 웹툴/, page + ' 참고용 웹툴');
  }
  assert.match(read('assets/core.js'), /입력한 와이파이 비밀번호·계좌번호는 서버로 전송·저장되지 않고/);
  const printnote = /<p class="printnote no-print">([^<]+)<\/p>/.exec(read('studio.html'));
  assert.ok(printnote && printnote[1].includes('서버로 전송되지 않고'), '스튜디오 하단 안내');
});

test('교차 링크: 형제 앱·계산기·블로그로 이어진다', () => {
  const html = read('studio.html') + read('index.html');
  for (const href of ['../link-hub/', '../terms-maker/', '../quote-maker/', '../review-wall/', '../client-intake/', '../card-maker/', '../']) {
    assert.ok(html.includes(href), href + ' 링크');
  }
  assert.ok(html.includes('https://blog.naver.com/heebumk'));
  assert.ok(html.includes('https://github.com/heebumk-spec/kr-money-tools'));
});

test('내부 링크가 실제 파일을 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    for (const href of hrefsOf(read(page))) {
      if (href.startsWith('#')) continue;
      const target = href.split('?')[0].split('#')[0];
      if (!target) continue;
      const full = path.resolve(ROOT, target);
      assert.ok(fs.existsSync(full) || fs.existsSync(path.join(full, 'index.html')), page + ' → ' + href + ' 없음');
    }
  }
});

test('인쇄 스타일: 판형별 @page · 화면 요소 숨김 · 판면만 인쇄', () => {
  const css = read('assets/site.css');
  assert.match(css, /@page \{ size: A4 portrait; margin: 0; \}/);
  assert.match(css, /@media print/);
  assert.match(css, /\.no-print[^{]*\{ display: none !important; \}/);
  assert.match(css, /\.printarea \{ display: block !important; \}/);
  assert.match(css, /print-color-adjust: exact/);
  const html = read('studio.html');
  assert.match(html, /<style id="printPage"><\/style>/, '판형별 용지 크기 자리');
  assert.ok(html.includes('class="printarea"'), '인쇄용 판면');
  assert.equal(SP.pageCss('tent'), '@page{size:297mm 210mm;margin:0}');
});

test('반응형: 좁은 화면 규칙이 있다', () => {
  const css = read('assets/site.css');
  assert.match(css, /@media \(max-width: 1080px\)/);
  assert.match(css, /@media \(max-width: 720px\)/);
  assert.match(css, /\.studio__grid \{ grid-template-columns: 1fr; \}/);
});

test('OG 이미지: PNG 1200×630', () => {
  const size = pngSize(path.join(ROOT, 'assets/og-image.png'));
  assert.equal(size.sig, '89504e470d0a1a0a', 'PNG 시그니처');
  assert.equal(size.w, 1200);
  assert.equal(size.h, 630);
  assert.ok(fs.statSync(path.join(ROOT, 'assets/og-image.png')).size > 20000, '파일 크기');
});

test('core.js는 브라우저·노드 양쪽에서 쓰는 자족 모듈', () => {
  const js = read('assets/core.js');
  assert.match(js, /root\.StorePop = api/);
  assert.match(js, /module\.exports = api/);
  assert.ok(!/\bfetch\s*\(/.test(js), 'fetch 없음');
  assert.ok(!/XMLHttpRequest/.test(js), 'XHR 없음');
  assert.ok(!/https?:\/\/[^\s'"]*\.(png|jpg|gif)/.test(js), '외부 이미지 없음');
  assert.ok(!/document\./.test(js), 'core는 DOM을 직접 만지지 않는다');
});

test('sitemap·build.py에 store-pop이 들어 있다', () => {
  const sitemap = fs.readFileSync(path.join(SITE, 'sitemap.xml'), 'utf8');
  assert.ok(sitemap.includes('<loc>https://heebumk-spec.github.io/kr-money-tools/store-pop/</loc>'), 'sitemap 루트');
  assert.ok(sitemap.includes('<loc>https://heebumk-spec.github.io/kr-money-tools/store-pop/studio.html</loc>'), 'sitemap 스튜디오');
  const build = fs.readFileSync(path.join(SITE, 'tools/build.py'), 'utf8');
  assert.ok(build.includes('"store-pop/"') && build.includes('"store-pop/studio.html"'), 'build.py APPS');
});

test('README: 실행·구조·한계가 적혀 있다', () => {
  const md = read('README.md');
  assert.match(md, /##\s*무엇/);
  assert.match(md, /run-tests\.sh/);
  assert.match(md, /assets\/core\.js/);
  assert.match(md, /WIFI:T:WPA/);
  assert.match(md, /##\s*한계/);
  assert.match(md, /서버/);
});

test('run-tests.sh: 노드 테스트를 실행한다', () => {
  const sh = read('run-tests.sh');
  assert.match(sh, /node/);
  assert.match(sh, /--test tests\/\*\.test\.mjs/);
  assert.match(sh, /NODE_BIN/);
});

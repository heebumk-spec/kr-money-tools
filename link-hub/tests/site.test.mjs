import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '모아링크', canonical: 'link-hub/' },
  'studio.html': { scripts: ['assets/core.js', 'assets/hub-css.js', 'assets/studio.js'], title: '모아링크 스튜디오', canonical: 'studio.html' },
  'view.html': { scripts: ['assets/core.js', 'assets/view.js'], title: '공유된 링크 페이지', canonical: null }
};

const idsOf = (html) => [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);

function refsOf(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  return out;
}

function hrefsOf(html) {
  return [...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1])
    .filter((h) => !/^(https?:|mailto:|tel:|data:)/.test(h) && !h.startsWith('#'));
}

function labelIds(html) {
  const set = new Set();
  for (const block of html.matchAll(/<label[\s\S]*?<\/label>/g)) {
    const forAttr = /for="([^"]+)"/.exec(block[0]);
    if (forAttr) set.add(forAttr[1]);
  }
  return set;
}

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'view.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/hub.css', 'assets/hub-css.js', 'assets/site.css',
    'assets/landing.js', 'assets/studio.js', 'assets/view.js', 'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs',
    'tools/build_css.mjs', 'tools/make_og.py'
  ];
  for (const file of files) assert.ok(exists(file), file + ' 없음');
});

test('페이지 기본 구조: charset · viewport · lang · title · 설명 · OG', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport" content="width=device-width, initial-scale=1/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(html.includes('<title>' + meta.title), page + ': title');
    assert.ok(/<meta name="description" content="[^"]{40,}">/.test(html), page + ': 설명');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(html.includes('link-hub/assets/og-image.png'), page + ': og:image');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
    assert.ok(html.indexOf('<script src="assets/core.js"></script>') > 0, page + ': 코어 스크립트');
  }
});

test('canonical: 소개·스튜디오는 색인, 공유 페이지는 noindex', () => {
  assert.ok(read('index.html').includes('href="https://heebumk-spec.github.io/kr-money-tools/link-hub/"'));
  assert.ok(read('studio.html').includes('href="https://heebumk-spec.github.io/kr-money-tools/link-hub/studio.html"'));
  assert.match(read('view.html'), /<meta name="robots" content="noindex, nofollow">/);
  assert.equal(/name="robots" content="noindex/.test(read('index.html')), false);
  assert.equal(/name="robots" content="noindex/.test(read('studio.html')), false);
});

test('스크립트·스타일은 저장소 안 파일만 쓰고 순서가 맞다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.deepEqual(scripts, meta.scripts, page + ': 스크립트 순서');
    for (const src of scripts) {
      assert.ok(exists(src), page + ': ' + src + ' 없음');
      assert.equal(/^https?:/.test(src), false, page + ': 외부 스크립트 금지');
    }
    const styles = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(styles, ['assets/site.css', 'assets/hub.css'], page + ': 스타일 순서');
    for (const href of styles) assert.ok(exists(href), page + ': ' + href + ' 없음');
  }
});

test('id는 페이지 안에서 유일하고, 스크립트가 찾는 id가 모두 있다', () => {
  const map = {
    'index.html': ['assets/landing.js'],
    'studio.html': ['assets/studio.js'],
    'view.html': ['assets/view.js']
  };
  for (const [page, scripts] of Object.entries(map)) {
    const html = read(page);
    const ids = idsOf(html);
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    assert.deepEqual(dup, [], page + ': 중복 id');
    const set = new Set(ids);
    for (const file of scripts) {
      for (const ref of refsOf(read(file))) {
        assert.ok(set.has(ref), page + ' ← ' + file + ': #' + ref + ' 없음');
      }
    }
  }
});

test('접근성: 버튼 type, 입력 label/aria-label, 인라인 핸들러 없음', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
      assert.match(m[1], /type="(button|submit)"/, page + ': button type 누락 — ' + m[0].slice(0, 60));
    }
    const labeled = labelIds(html);
    for (const m of html.matchAll(/<(input|textarea|select)\b([^>]*)>/g)) {
      const idMatch = /id="([^"]+)"/.exec(m[2]);
      if (!idMatch) continue;
      const ok = labeled.has(idMatch[1]) || /aria-label=/.test(m[2]);
      assert.ok(ok, page + ': #' + idMatch[1] + ' 에 label/aria-label 없음');
    }
    assert.equal(/\son(click|input|change|submit|load)=/.test(html), false, page + ': 인라인 핸들러');
  }
});

test('내부 링크는 실제 파일·디렉터리를 가리킨다', () => {
  for (const page of Object.keys(PAGES)) {
    for (const href of hrefsOf(read(page))) {
      const clean = href.split('#')[0].split('?')[0];
      if (!clean) continue;
      const target = path.resolve(ROOT, clean);
      const existsAsDirIndex = fs.existsSync(path.join(target, 'index.html'));
      assert.ok(fs.existsSync(target) || existsAsDirIndex, page + ': ' + href + ' 대상 없음');
    }
  }
});

test('교차 링크: 문서한장·후기담·자료담·무료 계산기와 연결된다', () => {
  const landing = read('index.html');
  for (const link of ['../quote-maker/', '../review-wall/', '../client-intake/', '../']) {
    assert.ok(landing.includes('href="' + link + '"'), 'landing: ' + link);
  }
  assert.ok(read('studio.html').includes('href="../quote-maker/"'));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'quote-maker', 'index.html')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'review-wall', 'index.html')));
  assert.ok(fs.existsSync(path.join(ROOT, '..', 'client-intake', 'index.html')));
});

test('구조화 데이터: SoftwareApplication · FAQPage가 유효한 JSON이고 본문과 일치한다', () => {
  const html = read('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(blocks.length, 2, 'JSON-LD 2개');
  const parsed = blocks.map((b) => JSON.parse(b));
  assert.equal(parsed[0]['@type'], 'SoftwareApplication');
  assert.equal(parsed[0].offers.length, 2);
  assert.equal(parsed[0].offers[0].price, '0');
  assert.equal(parsed[1]['@type'], 'FAQPage');
  assert.ok(parsed[1].mainEntity.length >= 5);
  const details = (html.match(/<details class="faq"/g) || []).length;
  assert.equal(details, parsed[1].mainEntity.length, 'FAQ 개수 일치');
  for (const q of parsed[1].mainEntity) {
    assert.ok(q.name.length > 6);
    assert.ok(q.acceptedAnswer.text.length > 30);
  }
});

test('랜딩 구성: 즉시 체험·테마 6종·기능·요금·법적 고지', () => {
  const html = read('index.html');
  assert.ok(html.includes('id="demoHub"'), '예시 허브');
  assert.ok(html.includes('id="demoThemes"'), '테마 전환');
  assert.ok(html.includes('id="demoQr"'), '예시 QR');
  assert.ok(html.includes('id="demoViewLink"'), '예시 공유 페이지 링크');
  assert.ok(html.includes('id="themeCards"'), '테마 소개');
  assert.equal((html.match(/class="feature"/g) || []).length, 6);
  assert.equal((html.match(/class="step-card"/g) || []).length, 3);
  assert.match(html, /kmong\.com\/gig\/888347/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /오픈 준비 중/);
  assert.match(html, /서버에 저장되지 않습니다/);
  assert.match(html, /참고용 무료 웹툴/);
  assert.match(html, /인포크링크/);
});

test('스튜디오 구성: 프로필·테마·블록·미리보기·공유 도구가 모두 있다', () => {
  const html = read('studio.html');
  for (const id of [
    'pName', 'pHandle', 'pBio', 'bioCount', 'avatarGrid', 'avatarColors', 'themeGrid',
    'blockList', 'blockCount', 'addLink', 'addPromo', 'addProduct', 'addSocial',
    'previewHub', 'previewThemeName', 'shareUrl', 'shareLength', 'btnCopyUrl',
    'qrCanvas', 'qrNote', 'btnQrPng', 'btnPosterPng', 'btnExportHtml', 'btnOpenView',
    'warnList', 'saveStatus', 'btnSample', 'btnReset', 'toast', 'editorCol', 'previewCol',
    'mobileEdit', 'mobilePreview'
  ]) {
    assert.ok(html.includes('id="' + id + '"'), '#' + id + ' 없음');
  }
  assert.match(html, /실시간 미리보기/);
  assert.match(html, /자동 저장/);
  assert.match(html, /서버로 전송되지 않고/);
});

test('공유 페이지 구성: 허브 마운트·오류 안내·클릭 통계', () => {
  const html = read('view.html');
  for (const id of ['hubMount', 'viewError', 'viewErrorMessage', 'viewStatsWrap', 'statsBody']) {
    assert.ok(html.includes('id="' + id + '"'), '#' + id + ' 없음');
  }
  assert.match(html, /나도 만들기/);
});

test('허브 CSS: 테마 6종과 핵심 요소·인쇄 규칙이 있다', () => {
  const css = read('assets/hub.css');
  for (const theme of ['minimal', 'dark', 'beige', 'green', 'coral', 'navy']) {
    assert.match(css, new RegExp('\\.hub\\[data-theme="' + theme + '"\\]'));
  }
  for (const cls of [
    '.hub__avatar', '.hub__name', '.hub__bio', '.hub__btn', '.hub__btn--promo', '.hub__badge',
    '.hub__card', '.hub__thumb', '.hub__price-now', '.hub__price-was', '.hub__chip--af',
    '.hub__social', '.hub__icon', '.hub__aff', '.hub__legal'
  ]) {
    assert.ok(css.includes(cls), cls + ' 규칙 없음');
  }
  assert.match(css, /@media \(max-width: 420px\)/);
  assert.match(css, /@media print/);
  assert.match(css, /prefers-reduced-motion/);
  assert.equal(/@import|url\(https?:/.test(css), false, '외부 자원 없음');
});

test('hub-css.js는 hub.css와 같은 내용이다 (내보내기용)', () => {
  const css = read('assets/hub.css');
  const js = read('assets/hub-css.js');
  assert.ok(js.includes('window.MOALINK_CSS = '));
  const literal = js.slice(js.indexOf('window.MOALINK_CSS = ') + 'window.MOALINK_CSS = '.length).trim().replace(/;$/, '');
  assert.equal(JSON.parse(literal), css, 'node tools/build_css.mjs 로 다시 만들어 주세요');
  assert.equal(/<\/style/i.test(css), false, '단독 HTML에 넣을 수 없는 문자열 없음');
});

test('스튜디오 화면: 블록 4종 버튼과 공유/내려받기 버튼 문구', () => {
  const html = read('studio.html');
  assert.match(html, /\+ 일반 링크/);
  assert.match(html, /\+ 강조 배지 버튼/);
  assert.match(html, /\+ 상품\/제휴 카드/);
  assert.match(html, /\+ SNS 아이콘/);
  assert.match(html, /QR PNG 1024/);
  assert.match(html, /A4 포스터 PNG/);
  assert.match(html, /단독 HTML/);
  assert.ok(read('assets/studio.js').includes("'moalink.draft.v1'"), '자동 저장 키');
});

test('OG 이미지: 1200×630 PNG', () => {
  const buf = fs.readFileSync(path.join(ROOT, 'assets/og-image.png'));
  assert.equal(buf.slice(1, 4).toString(), 'PNG');
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.deepEqual([width, height], [1200, 630]);
});

test('README: 라이브 주소·기능·검증 명령이 적혀 있다', () => {
  const md = read('README.md');
  assert.match(md, /https:\/\/heebumk-spec\.github\.io\/kr-money-tools\/link-hub\//);
  assert.match(md, /studio\.html/);
  assert.match(md, /view\.html/);
  assert.match(md, /run-tests\.sh/);
  assert.match(md, /서버에 저장되지 않습니다|서버 저장/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(ROOT, '..'); // kr-money-tools 루트 (교차 링크 확인용)
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '견적서 무료 양식' },
  'studio.html': { scripts: ['assets/core.js', 'assets/studio.js'], title: '문서한장 스튜디오' }
};

function idsOf(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

function refsOf(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/setText\('([A-Za-z0-9_-]+)'/g)) out.add(m[1]);
  return out;
}

function hrefsOf(html) {
  return [...html.matchAll(/href="([^"#][^"]*)"/g)].map((m) => m[1])
    .filter((h) => !/^(https?:|mailto:|tel:|data:)/.test(h));
}

function labelIds(html) {
  const set = new Set();
  for (const block of html.matchAll(/<label[\s\S]*?<\/label>/g)) {
    for (const id of block[0].matchAll(/\bid="([^"]+)"/g)) set.add(id[1]);
  }
  return set;
}

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/landing.js', 'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs',
    'tools/make_og.py'
  ];
  for (const f of files) assert.ok(exists(f), f + ' 없음');
});

test('페이지 기본 구조: charset · viewport · lang · title · description · canonical · OG', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport" content="width=device-width, initial-scale=1"/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(new RegExp('<title>' + meta.title).test(html), page + ': title');
    assert.ok(/<meta name="description" content="[^"]{40,}">/.test(html), page + ': description');
    assert.ok(html.includes('href="https://heebumk-spec.github.io/kr-money-tools/quote-maker/'), page + ': canonical');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(/<meta property="og:image"/.test(html), page + ': og:image');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
    assert.ok(html.includes('quote-maker/assets/og-image.png'), page + ': og:image 경로');
    assert.ok(html.indexOf('<script src="assets/core.js"></script>') > 0, page + ': 코어 스크립트');
  }
});

test('스크립트·스타일: 로컬 파일만 있고 순서가 맞다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.deepEqual(scripts, meta.scripts, page + ': 스크립트 순서');
    for (const src of scripts) {
      assert.ok(exists(src), page + ': ' + src + ' 파일 없음');
      assert.ok(!/^https?:/.test(src), page + ': 외부 스크립트 금지');
    }
    const links = [...html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map((m) => m[1]);
    for (const href of links) {
      if (/^https?:/.test(href)) assert.ok(href.startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ': 외부 CSS는 폰트만');
      else assert.ok(exists(href), page + ': ' + href + ' 파일 없음');
    }
  }
});

test('id는 페이지 안에서 유일하다', () => {
  for (const page of Object.keys(PAGES)) {
    const ids = idsOf(read(page));
    const dup = ids.filter((id, i) => ids.indexOf(id) !== i);
    assert.deepEqual(dup, [], page + ': 중복 id');
  }
});

test('스크립트가 찾는 id가 HTML에 모두 있다', () => {
  const map = {
    'studio.html': ['assets/studio.js'],
    'index.html': ['assets/landing.js']
  };
  for (const [page, scripts] of Object.entries(map)) {
    const html = read(page);
    const ids = new Set(idsOf(html));
    for (const file of scripts) {
      for (const ref of refsOf(read(file))) {
        assert.ok(ids.has(ref), page + ' ← ' + file + ': #' + ref + ' 없음');
      }
    }
  }
});

test('버튼·폼 접근성: type이 있고, 입력에는 label 또는 aria-label이 있다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    for (const m of html.matchAll(/<button\b([^>]*)>/g)) {
      assert.match(m[1], /type="(button|submit)"/, page + ': button type 누락 — ' + m[0].slice(0, 60));
    }
    const labeled = labelIds(html);
    for (const m of html.matchAll(/<(input|textarea|select)\b([^>]*)>/g)) {
      const idm = /id="([^"]+)"/.exec(m[2]);
      if (!idm) continue;
      const ok = labeled.has(idm[1]) || /aria-label=/.test(m[2]);
      assert.ok(ok, page + ': #' + idm[1] + ' 에 label/aria-label 없음');
    }
  }
});

test('인라인 이벤트 핸들러가 없다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.equal(/\son(click|input|change|submit|load)=/.test(html), false, page + ': 인라인 핸들러');
  }
});

test('내부 링크는 실제 파일을 가리킨다', () => {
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

test('교차 링크: 자료담·판마진·후기담·카드공방과 연결된다', () => {
  const studio = read('studio.html');
  const landing = read('index.html');
  for (const link of ['../client-intake/', '../seller-margin.html', '../review-wall/']) {
    assert.ok(studio.includes('href="' + link + '"'), 'studio: ' + link);
  }
  for (const link of ['../client-intake/', '../seller-margin.html', '../review-wall/', '../']) {
    assert.ok(landing.includes('href="' + link + '"'), 'landing: ' + link);
  }
  assert.ok(fs.existsSync(path.join(SITE, 'client-intake', 'index.html')));
  assert.ok(fs.existsSync(path.join(SITE, 'seller-margin.html')));
  assert.ok(fs.existsSync(path.join(SITE, 'review-wall', 'index.html')));
});

test('인쇄 CSS: A4 한 장과 화면 전용 요소 숨김', () => {
  const css = read('assets/site.css');
  assert.match(css, /@page\s*\{[^}]*size:\s*A4/);
  assert.match(css, /@page\s*\{[^}]*margin:\s*12mm/);
  assert.match(css, /@media print/);
  assert.match(css, /body\.page-studio \.no-print/);
  assert.match(css, /body\.page-studio \.sheet[\s\S]*?padding:\s*0/);
  assert.match(css, /\.sheet__items thead \{ display: table-header-group; \}/);
  assert.match(css, /print-color-adjust: exact/);
  assert.ok(read('studio.html').includes('class="editor no-print"'), '편집 영역은 인쇄에서 빠짐');
  assert.ok(read('studio.html').includes('class="footer no-print"'), '푸터는 인쇄에서 빠짐');
});

test('문서 스타일: A4 비율과 표·합계·직인 규칙이 있다', () => {
  const css = read('assets/site.css');
  assert.match(css, /\.sheet \{[\s\S]*?max-width: 210mm/);
  assert.match(css, /\.sheet__type \{[^}]*letter-spacing/);
  assert.match(css, /\.sheet__items th, \.sheet__items td/);
  assert.match(css, /\.sheet__total-row--strong/);
  assert.match(css, /\.sheet__stamp \{[^}]*rotate\(-7deg\)/);
  assert.match(css, /\.stamp__svg/);
});

test('구조화 데이터: SoftwareApplication · FAQPage가 유효한 JSON이다', () => {
  const html = read('index.html');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(blocks.length, 2, 'JSON-LD 2개');
  const parsed = blocks.map((b) => JSON.parse(b));
  assert.equal(parsed[0]['@type'], 'SoftwareApplication');
  assert.equal(parsed[0].offers.length, 2);
  assert.equal(parsed[1]['@type'], 'FAQPage');
  assert.ok(parsed[1].mainEntity.length >= 5);
  for (const q of parsed[1].mainEntity) {
    assert.ok(q.name.length > 4);
    assert.ok(q.acceptedAnswer.text.length > 20);
  }
  const details = [...html.matchAll(/<details class="faq">/g)].length;
  assert.equal(details, parsed[1].mainEntity.length, 'FAQ 개수와 본문이 일치');
});

test('랜딩 구성: 문서 3종·세무 3종·업종 4종·요금제', () => {
  const html = read('index.html');
  assert.equal((html.match(/class="type-card"/g) || []).length, 3);
  assert.ok(html.includes('id="taxCards"'), '세무 비교 카드 자리');
  assert.ok(html.includes('id="presetList"'), '업종 샘플 자리');
  assert.ok(html.includes('id="demoSheet"'), '예시 문서 자리');
  assert.equal((html.match(/class="plan /g) || []).length >= 1, true);
  assert.match(html, /kmong\.com\/gig\/888328/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.doesNotMatch(html, /오픈 준비 중/);
  assert.match(html, /크몽/);
});

test('스튜디오 구성: 입력·미리보기·도구 버튼이 모두 있다', () => {
  const html = read('studio.html');
  for (const id of ['typeQuote', 'typeStatement', 'typeInvoice', 'taxSeparate', 'taxIncluded', 'taxWithholding',
    'presetDesign', 'presetDev', 'presetMarketing', 'presetConsult', 'sName', 'sOwner', 'sBizNo', 'sPhone',
    'sAddr', 'sAccount', 'rName', 'rOwner', 'rBizNo', 'rAddr', 'dNo', 'dDate', 'dTitle', 'dExtra', 'dNote',
    'dFooter', 'itemRows', 'btnAddItem', 'stampShow', 'stampShape', 'stampText', 'docSheet', 'btnPrint',
    'btnCopyKakao', 'btnSaveJson', 'btnImportOpen', 'btnNewDoc', 'kakaoPreview', 'summaryBody', 'warnList']) {
    assert.ok(html.includes('id="' + id + '"'), '#' + id + ' 없음');
  }
  assert.match(html, /<div id="docSheet"><\/div>/);
  assert.match(html, /<script src="assets\/studio.js"><\/script>/);
});

test('robots·noindex: 공개 도구이므로 색인을 막지 않는다', () => {
  for (const page of Object.keys(PAGES)) {
    assert.equal(/name="robots" content="noindex/.test(read(page)), false, page);
  }
});

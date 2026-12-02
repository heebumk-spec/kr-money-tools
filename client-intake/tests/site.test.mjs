import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = path.resolve(ROOT, '..'); // kr-money-tools 루트 (교차 링크 확인용)

const PAGES = {
  'index.html': { scripts: ['assets/core.js', 'assets/landing.js'], title: '자료담' },
  'studio.html': { scripts: ['assets/core.js', 'assets/studio.js'], title: '자료담 스튜디오' },
  'fill.html': { scripts: ['assets/core.js', 'assets/fill.js'], title: '자료담' }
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

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'fill.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/fill.js', 'assets/landing.js',
    'assets/og-image.png',
    'tests/core.test.mjs', 'tests/site.test.mjs', 'tests/ui.test.mjs'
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
    assert.ok(html.includes('href="https://heebumk-spec.github.io/kr-money-tools/client-intake/'), page + ': canonical/og url');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(/<meta property="og:image"/.test(html), page + ': og:image');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
    assert.ok(html.indexOf('<script src="assets/core.js"></script>') > 0, page + ': 코어 스크립트');
  }
});

test('스크립트·스타일 의존성: 로컬 파일만 있고 외부 스크립트는 없다', () => {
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
      if (/^https?:/.test(href)) {
        assert.ok(href.startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ': 외부 CSS는 폰트만');
      } else {
        assert.ok(exists(href), page + ': ' + href + ' 파일 없음');
      }
    }
  }
});

test('인라인 이벤트 핸들러가 없다 (CSP 친화)', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.equal(/\son(click|change|input|submit|load)=/i.test(html), false, page);
    assert.equal(/javascript:/.test(html), false, page);
  }
});

test('id 배선: 스크립트가 찾는 id가 모두 페이지에 있다', () => {
  for (const [page, meta] of Object.entries(PAGES)) {
    const ids = new Set(idsOf(read(page)));
    for (const script of meta.scripts.filter((s) => !s.endsWith('core.js'))) {
      const refs = refsOf(read(script));
      assert.ok(refs.size > 5, script + ': 참조 id를 찾지 못함');
      for (const id of refs) {
        assert.ok(ids.has(id), page + ' ← ' + script + ': #' + id + ' 없음');
      }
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
      const clean = href.split('#')[0];
      if (!clean) continue;
      const target = path.resolve(ROOT, clean.split('?')[0]);
      const ok = fs.existsSync(target) || fs.existsSync(path.join(target, 'index.html'));
      assert.ok(ok, page + ': 링크 깨짐 ' + href);
    }
  }
});

test('교차 링크: 후기담·카드공방·계산기로 이어진다', () => {
  for (const page of ['index.html', 'studio.html']) {
    const html = read(page);
    assert.ok(html.includes('../review-wall/'), page + ': 후기담 링크');
    assert.ok(html.includes('../card-maker/'), page + ': 카드공방 링크');
  }
  assert.ok(read('index.html').includes('href="../"'), 'index: 계산기 링크');
  for (const dir of ['review-wall', 'card-maker']) {
    assert.ok(fs.existsSync(path.join(SITE, dir, 'index.html')), dir + ' 실제 존재');
  }
});

test('스튜디오 화면: 프리셋·항목 편집·링크·수거함 요소가 있다', () => {
  const html = read('studio.html');
  for (const id of ['presetList', 'fTitle', 'fStudio', 'fClient', 'fDue', 'fNote', 'itemList',
    'itemCount', 'btnAddItem', 'linkOut', 'linkMeta', 'btnCopyLink', 'btnCopyKakao',
    'btnCopyMail', 'btnPreview', 'msgPreview', 'formPreview', 'inboxInput', 'btnLoadInbox',
    'inboxStatus', 'inboxResult', 'btnInboxPrint', 'btnInboxMd', 'btnInboxReset']) {
    assert.ok(html.includes('id="' + id + '"'), 'studio: #' + id);
  }
  assert.match(html, /무료 플랜은 항목 10개까지/, '무료 한도 안내');
  assert.match(html, /크몽 판매 중/, '맞춤 세팅은 크몽 판매 중');
  assert.ok(html.includes('https://kmong.com/gig/887264'), '스튜디오: 크몽 주문 링크');
});

test('작성 화면: 진행률·동의·결과 코드·오류 안내 요소가 있다', () => {
  const html = read('fill.html');
  assert.match(html, /role="progressbar"/);
  assert.match(html, /aria-valuenow="0"/);
  assert.match(html, /id="consent"[^>]*type="checkbox"|type="checkbox"[^>]*id="consent"/);
  assert.match(html, /id="resultCode"/);
  assert.match(html, /id="btnCopyCode"/);
  assert.match(html, /id="btnDownloadJson"/);
  assert.match(html, /id="btnDownloadText"/);
  assert.match(html, /id="errors"/);
  assert.match(html, /<section id="loadError" hidden>/);
  assert.match(html, /<section id="fillWrap" hidden>/);
  assert.match(html, /<section id="resultCard" class="result" hidden>/);
  assert.match(html, /name="robots" content="noindex"/, '작성 화면은 검색 제외');
  assert.match(html, /주민등록번호 전체·비밀번호·카드번호는 적지 마세요/, '민감정보 안내');
});

test('랜딩: 프리셋·비교·요금제·FAQ·구조화 데이터', () => {
  const html = read('index.html');
  assert.match(html, /id="presetList"/);
  assert.match(html, /id="pricing"/);
  assert.match(html, /badge-free/);
  assert.match(html, /크몽 판매 중/);
  const faqs = [...html.matchAll(/<details[ >]/g)];
  assert.ok(faqs.length >= 6, 'FAQ 6개 이상');
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  assert.equal(blocks.length, 2, 'JSON-LD 2개');
  const types = blocks.map((b) => JSON.parse(b[1])['@type']);
  assert.deepEqual(types.sort(), ['FAQPage', 'SoftwareApplication']);
  const faq = JSON.parse(blocks.find((b) => b[1].includes('FAQPage'))[1]);
  assert.ok(faq.mainEntity.length >= 5);
  const app = JSON.parse(blocks.find((b) => b[1].includes('SoftwareApplication'))[1]);
  assert.equal(app.offers[0].price, '0');
  assert.match(app.offers[1].name, /크몽/);
  assert.ok(app.offers[1].url.includes('https://kmong.com/gig/887264'));
});

test('수익 연결: 맞춤 세팅 CTA가 크몽 판매 페이지로 연결된다', () => {
  for (const page of ['index.html', 'studio.html']) {
    const html = read(page);
    const links = [...html.matchAll(/<a\b[^>]*href="https:\/\/kmong\.com\/gig\/887264"[^>]*>/g)].map((m) => m[0]);
    assert.ok(links.length >= 1, page + ': 크몽 링크 없음');
    for (const tag of links) {
      assert.ok(/target="_blank"/.test(tag), page + ': 새 창 열기');
      assert.ok(/rel="noopener noreferrer"/.test(tag), page + ': rel=noopener noreferrer');
    }
  }
  const html = read('index.html');
  assert.match(html, /크몽에서 맞춤 세팅 주문하기/);
  assert.ok(html.includes('19,000원'));
  assert.ok(!html.includes('proWaitBtn'), '준비 중 버튼 제거');
});

test('인쇄 스타일: 표만 인쇄되도록 숨김 규칙이 있다', () => {
  const css = read('assets/site.css');
  assert.match(css, /@media print/);
  assert.match(css, /visibility: hidden/);
  assert.match(css, /\.doc, \.doc \* \{ visibility: visible; \}/);
  assert.match(css, /@page/);
});

test('반응형: 좁은 화면 규칙이 있다', () => {
  const css = read('assets/site.css');
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /@media \(max-width: 1040px\)/);
  assert.match(css, /prefers-reduced-motion|transition/);
});

test('README: 실행·구조·한계가 적혀 있다', () => {
  const md = read('README.md');
  assert.match(md, /run-tests\.sh/);
  assert.match(md, /JD1/);
  assert.match(md, /client-intake/);
  assert.match(md, /서버/);
  assert.match(md, /한계|주의/);
});

test('run-tests.sh: 노드 테스트를 실행한다', () => {
  const sh = read('run-tests.sh');
  assert.match(sh, /node/);
  assert.match(sh, /--test/);
  assert.match(sh, /tests\/\*\.test\.mjs/);
});

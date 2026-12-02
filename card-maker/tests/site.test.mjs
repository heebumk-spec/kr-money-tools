import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PAGES = ['index.html', 'studio.html'];
const SCRIPTS = {
  'index.html': ['assets/core.js', 'assets/landing.js'],
  'studio.html': ['assets/core.js', 'assets/studio.js']
};

const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function ids(html) {
  return [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
}

function scriptIds(js) {
  const out = new Set();
  for (const m of js.matchAll(/\$\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/getElementById\('([A-Za-z0-9_-]+)'\)/g)) out.add(m[1]);
  for (const m of js.matchAll(/'cv-' \+ slot\.id/g)) {
    out.add('cv-insta'); out.add('cv-thumb'); out.add('cv-shop'); out.add('cv-og');
  }
  for (const m of js.matchAll(/'meta-' \+ slot\.id/g)) {
    out.add('meta-insta'); out.add('meta-thumb'); out.add('meta-shop'); out.add('meta-og');
  }
  // 상수 배열에 든 id (COUNTERS 등)
  for (const m of js.matchAll(/\['([A-Za-z0-9_-]+)', '([A-Za-z0-9_-]+)', '/g)) {
    out.add(m[1]); out.add(m[2]);
  }
  for (const m of js.matchAll(/var ids = \[([\s\S]*?)\];/g)) {
    for (const id of m[1].matchAll(/'([A-Za-z0-9_-]+)'/g)) out.add(id[1]);
  }
  return out;
}

test('배포 파일이 모두 있다', () => {
  const files = [
    'index.html', 'studio.html', 'README.md', 'run-tests.sh',
    'assets/core.js', 'assets/site.css', 'assets/studio.js', 'assets/landing.js',
    'tests/core.test.mjs', 'tests/render.test.mjs', 'tests/site.test.mjs',
    'tests/ui.test.mjs', 'tests/zip_check.py'
  ];
  for (const f of files) assert.ok(fs.existsSync(path.join(ROOT, f)), f + ' 없음');
});

test('페이지 기본 구조: charset · viewport · lang · title · description · canonical', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport" content="width=device-width, initial-scale=1"/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(/<title>[^<]{10,}<\/title>/.test(html), page + ': title');
    assert.ok(/<meta name="description" content="[^"]{40,}">/.test(html), page + ': description');
    assert.ok(/<link rel="canonical" href="https:\/\/heebumk-spec\.github\.io\/kr-money-tools\/card-maker\//.test(html), page + ': canonical');
    assert.ok(/<meta property="og:title"/.test(html), page + ': og:title');
    assert.ok(/<meta property="og:image"/.test(html), page + ': og:image');
    assert.ok(/<meta name="theme-color"/.test(html), page + ': theme-color');
  }
});

test('페이지 구조: 중복 id 없음, 참조한 로컬 파일 존재', () => {
  for (const page of PAGES) {
    const html = read(page);
    const all = ids(html);
    const dup = all.filter((id, i) => all.indexOf(id) !== i);
    assert.deepEqual(dup, [], page + ' 중복 id: ' + dup.join(','));
    for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const ref = m[1];
      if (/^(https?:|data:|mailto:|#)/.test(ref)) continue;
      const clean = ref.split('#')[0].split('?')[0];
      if (!clean) continue;
      assert.ok(fs.existsSync(path.join(ROOT, clean)), page + ' → ' + clean + ' 없음');
    }
  }
});

test('페이지가 core.js를 먼저 불러온다', () => {
  for (const page of PAGES) {
    const html = read(page);
    const order = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
    assert.equal(order[0], 'assets/core.js', page + ': core.js가 첫 스크립트');
    assert.deepEqual(order, SCRIPTS[page], page + ' 스크립트 순서');
  }
});

test('외부 의존성은 한글 웹폰트 하나뿐 (JS·이미지 외부 로드 없음)', () => {
  for (const page of PAGES) {
    const html = read(page);
    const links = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]*>/g)].map((m) => m[0]);
    for (const tag of links) {
      const m = /href="(https?:[^"]+)"/.exec(tag);
      if (!m) continue;
      assert.ok(m[1].startsWith('https://cdn.jsdelivr.net/gh/orioncactus/pretendard'), page + ': 예상 밖 외부 스타일 ' + m[1]);
    }
    assert.ok(!/<script[^>]+src="https?:/.test(html), page + ': 외부 스크립트');
    assert.ok(!/<img[^>]+src="https?:/.test(html), page + ': 외부 이미지');
  }
});

test('인라인 이벤트 핸들러·javascript: URL 없음', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(!/\son(click|change|input|load|submit|error)\s*=/i.test(html), page + ': 인라인 핸들러');
    assert.ok(!/javascript:/i.test(html), page + ': javascript: URL');
  }
  for (const js of ['assets/studio.js', 'assets/landing.js']) {
    const code = read(js);
    assert.ok(!/javascript:/i.test(code), js);
    assert.ok(!/\sonclick\s*=/.test(code) || /addEventListener/.test(code), js);
  }
});

test('스튜디오: 스크립트가 참조하는 id가 HTML에 모두 있다', () => {
  const html = read('studio.html');
  const have = new Set(ids(html));
  const want = scriptIds(read('assets/studio.js'));
  const missing = [...want].filter((id) => !have.has(id));
  assert.deepEqual(missing, [], '없는 id: ' + missing.join(','));
});

test('스튜디오: 4규격 캔버스와 개별 PNG 버튼이 있다', () => {
  const html = read('studio.html');
  for (const slot of ['insta', 'thumb', 'shop', 'og']) {
    assert.ok(html.includes('id="cv-' + slot + '"'), slot + ' 캔버스');
    assert.ok(html.includes('data-download="' + slot + '"'), slot + ' 다운로드 버튼');
    assert.ok(html.includes('id="meta-' + slot + '"'), slot + ' 규격 표기');
  }
  assert.ok(html.includes('id="btnAll"') && html.includes('id="btnZip"'), '일괄·ZIP 버튼');
  assert.ok(html.includes('id="btnShare"'), '공유 링크');
  assert.ok(html.includes('id="fShopVariant"'), '쇼핑몰 배너 전환');
});

test('스튜디오: 모든 입력에 label이 연결돼 있다', () => {
  const html = read('studio.html');
  const labels = [...html.matchAll(/<label for="([^"]+)"/g)].map((m) => m[1]);
  const inputs = [...html.matchAll(/<(?:input|textarea|select)[^>]*\bid="([^"]+)"/g)].map((m) => m[1]);
  for (const id of inputs) {
    const type = new RegExp('<(?:input|textarea|select)[^>]*id="' + id + '"[^>]*type="hidden"');
    if (type.test(html)) continue;
    assert.ok(labels.includes(id), id + ' label 없음');
  }
  // 캔버스에는 aria-label
  const canvases = [...html.matchAll(/<canvas[^>]*>/g)].map((m) => m[0]);
  assert.equal(canvases.length, 4);
  for (const c of canvases) assert.ok(/aria-label="[^"]+"/.test(c), c);
});

test('스튜디오: 레이아웃별 입력 그룹이 4개 있고 기본은 숫자형만 보인다', () => {
  const html = read('studio.html');
  const groups = [...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(groups, ['metric', 'compare', 'checklist', 'product']);
  assert.ok(/data-group="metric"/.test(html));
  const metricTag = /<div class="panel__section" data-group="metric">/.test(html);
  assert.ok(metricTag, 'metric 그룹은 hidden 없이 시작');
  for (const g of ['compare', 'checklist', 'product']) {
    assert.ok(new RegExp('data-group="' + g + '"[^>]*hidden').test(html), g + ' 그룹은 처음에 숨김');
  }
});

test('랜딩: 규격 4종·레이아웃 4종·테마 6종 문구가 있다', () => {
  const html = read('index.html');
  for (const dims of ['1080 × 1080', '1280 × 720', '1000 × 1000', '1200 × 630', '860 × 400']) {
    assert.ok(html.includes(dims), dims);
  }
  const js = read('assets/core.js');
  for (const name of ['숫자 강조형', 'Before / After', '체크리스트 3줄', '특가·리뷰 인용']) {
    assert.ok(js.includes(name), name);
  }
  for (const theme of ['다크 골드', '클린 화이트', '커머스 레드', '에메랄드', '네이비', '파스텔']) {
    assert.ok(js.includes(theme), theme);
  }
});

test('랜딩: 요금제에 무료 0원과 크몽 맞춤 세팅 링크', () => {
  const html = read('index.html');
  assert.ok(/0원/.test(html), '무료 가격');
  assert.ok(html.includes('https://kmong.com/gig/887219'), '크몽 판매 링크');
  assert.ok(html.includes('19,000원'), '맞춤 세팅 시작가');
  assert.ok(html.includes('무료'), '무료 표기');
});

test('수익 연결: 프로 CTA가 크몽 판매 페이지로 연결된다', () => {
  for (const page of PAGES) {
    const html = read(page);
    const links = [...html.matchAll(/<a\b[^>]*href="https:\/\/kmong\.com\/gig\/887219"[^>]*>/g)].map((m) => m[0]);
    assert.ok(links.length >= 1, page + ': 크몽 링크 없음');
    for (const tag of links) {
      assert.ok(/target="_blank"/.test(tag), page + ': 새 창 열기');
      assert.ok(/rel="noopener"/.test(tag), page + ': rel=noopener');
    }
  }
  assert.match(read('index.html'), /크몽에서 맞춤 세팅 구매하기/);
  assert.match(read('studio.html'), /크몽에서 맞춤 세팅 구매하기/);
});

test('수익 연결: 후기담·셀러 마진 계산기 교차 링크', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(html.includes('../review-wall/'), page + ': 후기담 링크');
    assert.ok(html.includes('../seller-margin.html'), page + ': 셀러 마진 링크');
  }
});

test('스튜디오: innerHTML에 넣는 값은 모두 escapeHtml을 거친다', () => {
  const js = read('assets/studio.js');
  const blocks = [...js.matchAll(/\.innerHTML\s*=([\s\S]*?);\n/g)].map((m) => m[1]);
  assert.ok(blocks.length > 0, 'innerHTML 사용 지점 확인');
  for (const block of blocks) {
    assert.ok(/CM\.escapeHtml/.test(block), 'innerHTML 블록에 escapeHtml 없음: ' + block.slice(0, 80));
  }
});

test('XSS: 랜딩·스튜디오가 사용자 입력을 textContent로만 다룬다', () => {
  const js = [read('assets/studio.js'), read('assets/landing.js')].join('\n');
  assert.ok(!/innerHTML\s*=\s*[^;]*\b(state|spec|val\()/.test(js), '사용자 입력 innerHTML 주입');
  assert.ok(/textContent/.test(js), 'textContent 사용');
});

test('스튜디오: 폰트 로딩 후 다시 그린다', () => {
  const js = read('assets/studio.js');
  assert.ok(js.includes('document.fonts.load'), 'fonts.load');
  assert.ok(/ensureFonts\(\)\.then/.test(js), '로딩 후 재렌더');
  assert.ok(js.includes('loadingdone'), 'loadingdone');
  const html = read('studio.html');
  assert.ok(html.includes('pretendard'), 'Pretendard CSS');
});

test('스튜디오: PNG·ZIP 내보내기 구현이 실제 캔버스 데이터를 쓴다', () => {
  const js = read('assets/studio.js');
  assert.ok(/toDataURL\('image\/png'\)/.test(js), 'toDataURL PNG');
  assert.ok(/a\.download\s*=/.test(js), 'download 속성');
  assert.ok(/CM\.zipStore/.test(js), 'ZIP 생성');
  assert.ok(/Blob\(\[zip\]/.test(js), 'ZIP Blob');
  assert.ok(/downloadAll/.test(js) && /sleep\(/.test(js), '순차 저장');
});

test('접근성: 상태 알림은 aria-live, 내비게이션에 레이블', () => {
  const studio = read('studio.html');
  assert.ok(/id="status"[^>]*role="status"[^>]*aria-live="polite"/.test(studio), 'status aria-live');
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(/<nav aria-label="[^"]+"/.test(html), page + ': nav label');
  }
});

test('개인정보 문구: 브라우저에서만 그린다는 안내가 있다', () => {
  for (const page of PAGES) {
    const html = read(page);
    assert.ok(html.includes('브라우저'), page + ': 브라우저 안내');
  }
});

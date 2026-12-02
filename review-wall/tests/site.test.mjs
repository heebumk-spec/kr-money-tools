import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const PAGES = {
  'index.html': ['assets/core.js'],
  'studio.html': ['assets/core.js', 'assets/studio.js'],
  'view.html': ['assets/core.js', 'assets/view.js'],
  'write.html': ['assets/core.js', 'assets/write.js'],
  'widget.html': ['assets/core.js']
};

// 스크립트가 실행 중에 만드는 요소
const DYNAMIC_IDS = new Set(['pasteDialog']);

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function inlineScripts(html) {
  const out = [];
  const re = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = re.exec(html))) out.push(match[1]);
  return out;
}

test('모든 페이지 파일이 있다', () => {
  for (const page of Object.keys(PAGES)) {
    assert.ok(fs.existsSync(path.join(ROOT, page)), page + ' 없음');
  }
});

test('페이지 기본 구조: charset · viewport · lang', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    assert.ok(/<meta charset="utf-8">/i.test(html), page + ': charset');
    assert.ok(/name="viewport"/.test(html), page + ': viewport');
    assert.ok(/<html lang="ko">/.test(html), page + ': lang');
    assert.ok(/<title>[^<]+<\/title>/.test(html), page + ': title');
  }
});

test('페이지가 참조하는 로컬 파일이 모두 존재한다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const refs = [...html.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
    for (const ref of refs) {
      if (/^(https?:|data:|mailto:|#|\/)/.test(ref)) continue;
      const clean = ref.split('#')[0].split('?')[0];
      if (!clean) continue;
      assert.ok(fs.existsSync(path.join(ROOT, clean)), page + ' → ' + clean + ' 없음');
    }
  }
});

test('외부 스크립트 의존이 없다 (폰트 CDN만 허용)', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const scripts = [...html.matchAll(/<script[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    for (const src of scripts) {
      assert.equal(/^https?:/.test(src), false, page + ': 외부 스크립트 ' + src);
    }
  }
});

test('페이지별 스크립트가 연결돼 있다', () => {
  for (const [page, scripts] of Object.entries(PAGES)) {
    const html = read(page);
    for (const script of scripts) {
      assert.ok(html.includes(script), page + ' 에 ' + script + ' 연결 없음');
    }
  }
});

test('JS가 찾는 요소 id가 HTML에 있다', () => {
  for (const [page, scripts] of Object.entries(PAGES)) {
    const html = read(page);
    const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
    // core.js는 문자열로 코드 스니펫을 만들기 때문에(id 예: hugidam-embed) 검사에서 제외합니다.
    const sources = inlineScripts(html).concat(
      scripts.filter((s) => s.endsWith('.js') && s !== 'assets/core.js').map((s) => read(s))
    );
    for (const source of sources) {
      for (const match of source.matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)) {
        const id = match[1];
        if (DYNAMIC_IDS.has(id)) continue;
        assert.ok(htmlIds.has(id), page + ': #' + id + ' 가 HTML에 없습니다');
      }
    }
  }
});

test('버튼·입력 요소의 label 연결이 깨지지 않는다', () => {
  for (const page of Object.keys(PAGES)) {
    const html = read(page);
    const labels = [...html.matchAll(/<label[^>]*for="([^"]+)"/g)].map((m) => m[1]);
    const ids = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
    for (const target of labels) {
      assert.ok(ids.has(target), page + ': for="' + target + '" 대상 없음');
    }
  }
});

test('모바일 반응형 규칙이 있다', () => {
  const css = read('assets/widget.css');
  assert.ok(/@media \(max-width: 640px\)/.test(css));
  const site = read('assets/site.css');
  assert.ok(/@media \(max-width: 640px\)/.test(site));
  assert.ok(/@media \(max-width: 980px\)/.test(site));
});

test('랜딩에 가격표(무료 0원 / 월 9,900원)와 PIPA 문구가 있다', () => {
  const html = read('index.html');
  assert.ok(html.includes('월 9,900원'));
  assert.ok(html.includes('0원'));
  assert.ok(html.includes('개인정보'));
  assert.ok(html.includes('Wall of Love'));
});

test('수익 연결: 1년 이용권 CTA가 크몽 판매 페이지로 연결된다', () => {
  for (const page of ['index.html', 'studio.html']) {
    const html = read(page);
    const links = [...html.matchAll(/<a\b[^>]*href="https:\/\/kmong\.com\/gig\/887004"[^>]*>/g)].map((m) => m[0]);
    assert.ok(links.length >= 1, page + ': 크몽 링크 없음');
    for (const tag of links) {
      assert.ok(/target="_blank"/.test(tag), page + ': 새 창 열기');
      assert.ok(/rel="noopener noreferrer"/.test(tag), page + ': rel=noopener noreferrer');
    }
  }
  const html = read('index.html');
  assert.match(html, /크몽에서 1년 이용권 구매하기/);
  assert.match(html, /29,000원/);
  assert.ok(!html.includes('곧 열립니다'), '준비 중 버튼 제거');
});

test('위젯은 부모 창에 높이를 알린다', () => {
  const html = read('widget.html');
  assert.ok(html.includes("'hugidam:height'"));
  assert.ok(html.includes('ResizeObserver'));
});

test('후기 폼은 공개 동의 없이는 결과를 만들지 않는다', () => {
  const js = read('assets/write.js');
  assert.ok(js.includes("if (!document.getElementById('consentInput').checked)"));
  assert.ok(js.includes('HD.encodeReview'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const HD = require('../assets/core.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://heebumk-spec.github.io/kr-money-tools/review-wall/';

/* 자동 높이 스니펫을 실제 HTML에 넣어 실행해 보는 검사 (외부 의존 없이 문자열 수준으로 확인) */
test('자동 높이 스니펫: 재사용 가능한 구조이고 스크립트가 조기 종료되지 않는다', () => {
  const cfg = HD.sanitize(HD.SAMPLE);
  const url = HD.buildUrl(SITE, 'widget.html', cfg);
  const snippet = HD.autoIframeSnippet(url, 480);

  // <script> 안에서 </script> 가 그대로 나오면 조기 종료됩니다.
  const scriptOpen = snippet.indexOf('<script>');
  const scriptClose = snippet.indexOf('</script>');
  const escapedClose = snippet.indexOf('<\\/script>');
  assert.ok(scriptOpen >= 0, '스크립트 블록이 있어야 합니다');
  assert.equal(scriptClose, -1, '닫는 태그는 이스케이프되어야 합니다');
  assert.ok(escapedClose > scriptOpen, '이스케이프된 닫는 태그가 있어야 합니다');

  // 고정 id를 쓰지 않으므로 같은 페이지에 여러 번 붙여도 충돌하지 않습니다.
  assert.ok(snippet.includes('data-hugidam-widget'));
  assert.ok(snippet.includes('document.currentScript.previousElementSibling'));
  assert.equal(snippet.includes('hugidam-embed'), false);

  // URL은 JSON 문자열로 안전하게 들어갑니다.
  assert.ok(snippet.includes(JSON.stringify(url)));
});

test('정적 배포 폴더에 필요한 파일이 모두 있다', () => {
  const required = [
    'index.html',
    'studio.html',
    'view.html',
    'write.html',
    'widget.html',
    'assets/core.js',
    'assets/site.css',
    'assets/widget.css',
    'assets/studio.js',
    'assets/view.js',
    'assets/write.js',
    'assets/og-image.png',
    'README.md'
  ];
  for (const file of required) {
    assert.ok(fs.existsSync(path.join(ROOT, file)), file + ' 없음');
  }
});

test('샘플 데이터는 데모임을 표시할 수 있다', () => {
  assert.equal(HD.SAMPLE.sample, true);
  const html = HD.renderWall(HD.sanitize(HD.SAMPLE));
  assert.ok(html.includes('4.7') || html.includes('4.6') || html.includes('4.'));
  assert.equal(HD.SAMPLE.reviews.every((review) => review.consent === true), true);
});

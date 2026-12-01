#!/usr/bin/env node
/* assets/hub.css → assets/hub-css.js (단독 HTML 내보내기용 문자열 모듈)
 * 실행: node tools/build_css.mjs   (테스트 실행 시 run-tests.sh가 먼저 돌립니다)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cssPath = path.join(ROOT, 'assets', 'hub.css');
const outPath = path.join(ROOT, 'assets', 'hub-css.js');

const css = fs.readFileSync(cssPath, 'utf8');
if (/<\/style/i.test(css)) {
  console.error('hub.css 안에 </style> 이 있습니다. 단독 HTML에 넣을 수 없습니다.');
  process.exit(1);
}
const banner = '/* 자동 생성 파일 — assets/hub.css를 고친 뒤 node tools/build_css.mjs 로 다시 만드세요 */\n';
const body = banner + 'window.MOALINK_CSS = ' + JSON.stringify(css) + ';\n';
fs.writeFileSync(outPath, body, 'utf8');
console.log('  built assets/hub-css.js (' + css.length + '자)');

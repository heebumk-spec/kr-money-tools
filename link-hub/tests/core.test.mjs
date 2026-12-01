import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const M = require('../assets/core.js');

const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');
const allTagAttrs = (html) => [...html.matchAll(/<[a-zA-Z][^>]*>/g)].map((m) => m[0]);
const rowsOf = (qr) => qr.matrix.map((row) => row.join('')).join('\n');

/* --------------------------------------------------------------- 인코딩 */

test('encode: ML1. 접두사와 URL 안전 글자만 쓴다', () => {
  const code = M.encode(M.sampleModel());
  assert.ok(code.startsWith('ML1.'));
  assert.match(code.slice(4), /^[A-Za-z0-9_-]+$/);
  assert.equal(code.includes('='), false, '패딩 없음');
  assert.ok(code.length > 200 && code.length < 4000, 'code length ' + code.length);
});

test('decode: 이름·소개·테마·아바타·블록이 그대로 왕복한다', () => {
  const model = M.sampleModel();
  const back = M.decode(M.encode(model));
  assert.equal(back.n, model.n);
  assert.equal(back.h, model.h);
  assert.equal(back.b, model.b);
  assert.equal(back.t, model.t);
  assert.deepEqual(back.av, model.av);
  assert.equal(back.l.length, model.l.length);
  for (let i = 0; i < model.l.length; i++) {
    assert.equal(back.l[i].k, model.l[i].k);
    assert.equal(back.l[i].t, model.l[i].t);
    assert.equal(back.l[i].u, model.l[i].u);
  }
  assert.equal(back.l[1].p, 14900);
  assert.equal(back.l[1].af, true);
});

test('decode: 한글·이모지·줄바꿈·특수문자가 깨지지 않는다', () => {
  const model = {
    v: 1, n: '부자아빠80 🚀', h: '@heebumk80', b: '첫째 줄\n둘째 줄 — “따옴표” & <b>기호</b>',
    av: { e: '📈', c: '#0b7a4b' }, t: 'navy',
    l: [{ k: 'link', t: '네이버 블로그 ✍️', u: 'https://blog.naver.com/heebumk', d: '매일 8시 · 13시 · 20시', bg: 'NEW' }]
  };
  const back = M.decode(M.encode(model));
  assert.equal(back.b, model.b);
  assert.equal(back.l[0].t, model.l[0].t);
  assert.equal(back.l[0].u, model.l[0].u);
});

test('decode: 전체 공유 주소(https://…?d=ML1.…)도 받는다', () => {
  const code = M.encode(M.sampleModel());
  const url = 'https://heebumk-spec.github.io/kr-money-tools/link-hub/view.html?d=' + code + '&utm=share';
  const back = M.decode(url);
  assert.equal(back.n, '부자아빠80');
});

test('decode: 잘못된 입력은 한국어 오류로 거절한다', () => {
  const bad = [
    ['', /비어/],
    ['https://example.com/', /ML1/],
    ['ML1.!!!', /쓸 수 없는 글자|손상/],
    ['ML1.' + 'A'.repeat(30), /손상|읽지 못/],
    ['ML1.' + Buffer.from('not json').toString('base64url'), /손상/],
    ['ML1.' + Buffer.from('{"v":9}').toString('base64url'), /모아링크 데이터/]
  ];
  for (const [input, pattern] of bad) {
    assert.throws(() => M.decode(input), pattern, 'input=' + input.slice(0, 20));
  }
});

test('decode: 더 새로운 버전으로 만든 링크는 안내와 함께 거절한다', () => {
  const payload = Buffer.from(JSON.stringify({ v: 99, n: '미래', l: [] })).toString('base64url');
  assert.throws(() => M.decode('ML1.' + payload), /새로운 버전/);
});

test('shareUrl: 기준 주소에 d= 를 붙이고 기존 쿼리는 유지한다', () => {
  const url = M.shareUrl('https://x.test/link-hub/view.html', M.sampleModel());
  assert.match(url, /^https:\/\/x\.test\/link-hub\/view\.html\?d=ML1\./);
  const url2 = M.shareUrl('https://x.test/view.html?from=kakao', M.sampleModel());
  assert.match(url2, /\?from=kakao&d=ML1\./);
  assert.equal(M.shareUrl('', M.sampleModel()).startsWith('view.html?d=ML1.'), true);
});

/* --------------------------------------------------------------- 정규화 */

test('normalize: 길이 제한·테마·색 검증이 적용된다', () => {
  const model = M.normalizeModel({
    n: '가'.repeat(40), h: 'h'.repeat(50), b: 'b'.repeat(300),
    av: { e: '🚀🚀🚀🚀🚀', c: 'red' },
    t: '없는테마',
    l: [{ k: 'link', t: 't'.repeat(60), u: 'u'.repeat(600), d: 'd'.repeat(90), bg: 'badge'.repeat(4) }]
  });
  assert.equal(model.n.length, 24);
  assert.equal(model.h.length, 30);
  assert.equal(model.b.length, 120);
  assert.equal(model.av.e.length, 8);
  assert.equal(model.av.c, M.AVATAR_COLORS[0], '잘못된 색은 기본값');
  assert.equal(model.t, 'minimal', '없는 테마는 미니멀');
  assert.equal(model.l[0].t.length, 40);
  assert.equal(model.l[0].u.length, 500);
  assert.equal(model.l[0].d.length, 60);
  assert.equal(model.l[0].bg.length, 12);
});

test('normalize: 모르는 블록 종류는 버리고 상한을 지킨다', () => {
  const list = [];
  for (let i = 0; i < 50; i++) list.push({ k: 'link', t: 'L' + i, u: 'https://a.test/' + i });
  list.push({ k: 'hack', t: 'x' });
  const model = M.normalizeModel({ l: list });
  assert.equal(model.l.length, 40, '하드 상한 40');
  assert.equal(model.l.every((b) => b.k === 'link'), true);
});

test('normalize: 상품 가격은 숫자만, 음수는 0으로', () => {
  const block = M.normalizeBlock({ k: 'product', t: '상품', u: 'https://a.test', p: '29,900원', op: -5000, af: 1 });
  assert.equal(block.p, 29900);
  assert.equal(block.op, 0);
  assert.equal(block.af, true);
});

test('blankModel·blankBlock: 새 페이지 기본값', () => {
  const blank = M.blankModel();
  assert.equal(blank.n, '');
  assert.equal(blank.t, 'minimal');
  assert.equal(blank.l.length, 0);
  assert.equal(M.blankBlock('product').k, 'product');
  assert.equal(M.blankBlock('social').s, 'youtube');
  assert.equal(M.blankBlock().k, 'link');
});

/* ---------------------------------------------------------------- URL */

test('sanitizeUrl: 허용 스킴만 통과하고 스킴 없는 주소는 https를 붙인다', () => {
  assert.deepEqual(
    [M.sanitizeUrl('https://a.test/x').ok, M.sanitizeUrl('https://a.test/x').external],
    [true, true]
  );
  assert.equal(M.sanitizeUrl('http://a.test').ok, true);
  assert.equal(M.sanitizeUrl('naver.me/abc123').url, 'https://naver.me/abc123');
  assert.equal(M.sanitizeUrl('//example.com/a').url, 'https://example.com/a');
  assert.equal(M.sanitizeUrl('mailto:me@example.com').external, false);
  assert.equal(M.sanitizeUrl('tel:010-1234-5678').ok, true);
  assert.equal(M.sanitizeUrl('  https://a.test/x  ').url, 'https://a.test/x');
});

test('sanitizeUrl: 위험한 스킴과 깨진 주소를 거부한다', () => {
  const blocked = [
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    '\u0000javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'file:///etc/passwd',
    'about:blank',
    'https://a.test/"><script>',
    'https://',
    'mailto:not-an-email',
    'tel:abc',
    'x'.repeat(600)
  ];
  for (const url of blocked) {
    const result = M.sanitizeUrl(url);
    assert.equal(result.ok, false, 'should block: ' + JSON.stringify(url.slice(0, 30)));
    assert.equal(result.url, '');
  }
});

/* -------------------------------------------------------------- 렌더링 */

test('renderHub: 테마·프로필·블록·SNS가 모두 그려진다', () => {
  const html = M.renderHub(M.sampleModel());
  assert.match(html, /<div class="hub" data-theme="green">/);
  assert.match(html, /부자아빠80/);
  assert.match(html, /@heebumk80/);
  assert.match(html, /class="hub__btn hub__btn--promo"/);
  assert.match(html, /class="hub__card"/);
  assert.match(html, /class="hub__icon"/);
  assert.match(html, /14,900원/);
  assert.match(html, /29,000원/, '정가 취소선');
  assert.match(html, /hub__price-was/);
  assert.match(html, /제휴/);
  assert.match(html, /data-block="0"/);
  assert.match(html, /target="_blank" rel="noopener noreferrer nofollow"/);
});

test('renderHub: 6개 테마가 모두 렌더되고 모르는 테마는 미니멀', () => {
  for (const theme of M.THEMES) {
    const html = M.renderHub({ t: theme.id, n: '테스트', l: [] });
    assert.match(html, new RegExp('data-theme="' + theme.id + '"'));
  }
  assert.match(M.renderHub({ t: 'nope', n: 'x' }), /data-theme="minimal"/);
  assert.equal(M.THEMES.length, 6);
});

test('renderHub: XSS — 이름·소개·블록 제목의 태그가 실행되지 않는다', () => {
  const evil = '<script>alert(1)</script><img src=x onerror=alert(2)>';
  const html = M.renderHub({
    n: evil, h: evil, b: evil, av: { e: '🚀', c: '#2563eb' }, t: 'minimal',
    l: [
      { k: 'link', t: evil, u: 'https://a.test', d: evil, bg: evil },
      { k: 'product', t: evil, u: 'https://a.test', d: evil, e: evil, bg: evil, p: 1000, af: true },
      { k: 'social', s: 'youtube', u: 'https://youtube.com/@x', t: evil }
    ]
  });
  assert.equal(/<script/i.test(html), false, 'script 태그 없음');
  assert.equal(/<img/i.test(html), false, 'img 태그 없음');
  for (const attrs of allTagAttrs(html)) {
    assert.equal(/\son[a-z]+\s*=/i.test(attrs), false, '이벤트 핸들러 속성 없음: ' + attrs.slice(0, 40));
  }
  assert.match(html, /&lt;script&gt;/);
});

test('renderHub: XSS — 속성 탈출(따옴표)로 href/class를 깰 수 없다', () => {
  const html = M.renderHub({
    n: 'x', l: [
      { k: 'link', t: 'a" onmouseover="alert(1)', u: 'https://a.test/"><svg onload=alert(1)>', bg: '"><b>' }
    ]
  });
  assert.equal(/<svg/i.test(html), false);
  assert.equal((html.match(/data-block="0"/g) || []).length, 1);
  assert.match(html, /&quot;/);
  const urls = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  assert.equal(urls.some((u) => u.includes('<') || u.includes('>')), false, 'href에 태그 문자 없음');
  for (const attrs of allTagAttrs(html)) {
    assert.equal(/\son[a-z]+\s*=/i.test(attrs), false);
  }
});

test('renderHub: javascript: 주소는 링크로 만들지 않고 안내 문구로 대체한다', () => {
  const html = M.renderHub({
    n: 'x', l: [{ k: 'link', t: '위험', u: 'javascript:alert(document.cookie)', d: '' }]
  });
  assert.equal(/href="javascript:/i.test(html), false);
  assert.match(html, /hub__btn--off/);
  assert.match(html, /주소를 확인해 주세요/);
});

test('renderHub: 제휴 카드에만 대가성 고지가 붙는다', () => {
  const withAf = M.renderHub({ n: 'x', l: [{ k: 'product', t: 'a', u: 'https://a.test', p: 1000, af: true }] });
  const withoutAf = M.renderHub({ n: 'x', l: [{ k: 'product', t: 'a', u: 'https://a.test', p: 1000, af: false }] });
  assert.match(withAf, /표시된 제휴 링크로 구매하면 일정 수수료/);
  assert.equal(/표시된 제휴 링크로 구매하면/.test(withoutAf), false);
});

test('renderHub: 이름이 비면 자리표시자를 쓰고, 아바타는 이름 첫 글자로 대체된다', () => {
  const html = M.renderHub({ n: '', av: { e: '', c: '#111111' }, l: [] });
  assert.match(html, /내 이름/);
  assert.match(html, /🙂/);
  assert.match(M.renderHub({ n: '부자아빠', av: { e: '', c: '#111111' } }), />부</);
});

test('renderHub: 서버 미저장·무료 웹툴 안내가 푸터에 있다', () => {
  const html = M.renderHub(M.sampleModel());
  assert.match(html, /서버에 저장되지 않습니다/);
  assert.match(html, /모아링크로 만든 페이지/);
});

/* -------------------------------------------------------------- 검증 */

test('validate: 빈 이름은 경고, 링크 없음은 경고', () => {
  const issues = M.validate({ n: '', l: [] });
  assert.ok(issues.some((i) => i.field === 'name' && i.level === 'warn'));
  assert.ok(issues.some((i) => i.field === 'blocks' && i.level === 'warn'));
});

test('validate: 제목·주소 누락은 오류, 위험한 주소도 오류', () => {
  const issues = M.validate({ n: 'x', l: [{ k: 'link', t: '', u: '' }, { k: 'link', t: 'a', u: 'javascript:alert(1)' }] });
  const errors = issues.filter((i) => i.level === 'error');
  assert.ok(errors.length >= 3, 'errors=' + errors.length);
  assert.equal(M.hasError(issues), true);
});

test('validate: 상품 가격 0원·정가 역전은 경고', () => {
  const issues = M.validate({ n: 'x', l: [{ k: 'product', t: 'a', u: 'https://a.test', p: 0, op: 0 }] });
  assert.ok(issues.some((i) => i.level === 'warn' && /가격이 0원/.test(i.message)));
  const issues2 = M.validate({ n: 'x', l: [{ k: 'product', t: 'a', u: 'https://a.test', p: 10000, op: 9000 }] });
  assert.ok(issues2.some((i) => /정가가 판매가보다 낮습니다/.test(i.message)));
});

test('validate: 제휴 링크는 고지 안내(info)를 남긴다', () => {
  const issues = M.validate({ n: 'x', l: [{ k: 'product', t: 'a', u: 'https://a.test', p: 1000, af: true }] });
  assert.ok(issues.some((i) => i.level === 'info' && /제휴 링크 고지/.test(i.message)));
});

test('validate: 공유 주소가 2,000자를 넘으면 경고', () => {
  const issues = M.validate(M.sampleModel(), { urlLength: 2500 });
  assert.ok(issues.some((i) => i.field === 'share' && i.level === 'warn'));
});

test('validate: 링크 21개는 오류', () => {
  const l = [];
  for (let i = 0; i < 21; i++) l.push({ k: 'link', t: 'L' + i, u: 'https://a.test/' + i });
  const issues = M.validate({ n: 'x', l: l });
  assert.ok(issues.some((i) => i.level === 'error' && /20개까지/.test(i.message)));
});

/* ----------------------------------------------------- 단독 HTML 내보내기 */

test('standaloneHtml: 완결된 HTML 문서이고 외부 스크립트가 없다', () => {
  const css = 'body{background:#fff}.hub{color:#111}';
  const html = M.standaloneHtml(M.sampleModel(), css, { homeUrl: 'https://x.test/link-hub/' });
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<title>부자아빠80 \| 모아링크<\/title>/);
  assert.match(html, /<style>\nbody\{background:#fff\}/);
  assert.equal(/<script/i.test(html), false, '스크립트 없음(정적)');
  assert.equal(/https?:\/\/cdn|fonts\.googleapis/.test(html), false, '외부 자원 없음');
  assert.match(html, /모아링크<\/a> 무료 도구로 만들었습니다/);
  assert.match(html, /data-block="1"/);
});

test('standaloneHtml: CSS에 </style>이 있어도 문서가 깨지지 않는다', () => {
  const html = M.standaloneHtml({ n: 'x', l: [] }, '.a{content:"</style><script>alert(1)</script>"}');
  assert.equal(/<\/style><script>/i.test(html), false);
  assert.match(html, /<\\\/style>/);
});

test('standaloneHtml: 제목·설명의 태그를 이스케이프한다', () => {
  const html = M.standaloneHtml({ n: '<script>x</script>', b: '"><img onerror=1>', l: [] }, '');
  assert.equal(/<script>x/.test(html), false);
  assert.equal(/<img/i.test(html), false);
});

/* ------------------------------------------------------------------ QR */

test('qr: 바이트 모드 용량이 표준표와 일치한다', () => {
  const table = [
    [1, 'L', 17], [1, 'M', 14], [1, 'Q', 11], [1, 'H', 7],
    [2, 'M', 26], [5, 'M', 84], [10, 'L', 271], [10, 'M', 213],
    [20, 'M', 666], [40, 'L', 2953], [40, 'M', 2331], [40, 'H', 1273]
  ];
  for (const [v, ecc, expected] of table) {
    assert.equal(M.qr.capacityChars(v, ecc), expected, 'v' + v + '-' + ecc);
  }
});

test('qr: 자동 버전 선택이 경계에서 맞는다', () => {
  assert.equal(M.qr.pickVersion(14, 'M'), 1);
  assert.equal(M.qr.pickVersion(15, 'M'), 2);
  assert.equal(M.qr.pickVersion(0, 'M'), 1);
  assert.equal(M.qr.pickVersion(2332, 'M'), 0, 'M 최대 2331바이트');
});

test('qr: 크기는 4×버전+17, 파인더·타이밍·다크 모듈이 규격대로다', () => {
  const qr = M.qr.encode('https://example.com/', { ecc: 'M' });
  const size = qr.size;
  assert.equal(size, qr.version * 4 + 17);
  assert.equal(qr.matrix.length, size);
  assert.ok(qr.mask >= 0 && qr.mask <= 7);

  const finder = (r0, c0) => {
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 7; c++) {
        const dark = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        if (qr.matrix[r0 + r][c0 + c] !== (dark ? 1 : 0)) return false;
      }
    }
    return true;
  };
  assert.ok(finder(0, 0), '좌상단 파인더');
  assert.ok(finder(0, size - 7), '우상단 파인더');
  assert.ok(finder(size - 7, 0), '좌하단 파인더');
  assert.equal(qr.matrix[size - 8][8], 1, '다크 모듈');
  for (let i = 8; i < size - 8; i++) {
    assert.equal(qr.matrix[6][i], i % 2 === 0 ? 1 : 0, '타이밍 행 ' + i);
    assert.equal(qr.matrix[i][6], i % 2 === 0 ? 1 : 0, '타이밍 열 ' + i);
  }
});

test('qr: 정렬 패턴 위치가 표준표와 같다', () => {
  assert.deepEqual(M.qr.alignmentPositions(1), []);
  assert.deepEqual(M.qr.alignmentPositions(2), [6, 18]);
  assert.deepEqual(M.qr.alignmentPositions(7), [6, 22, 38]);
  assert.deepEqual(M.qr.alignmentPositions(25), [6, 32, 58, 84, 110]);
  assert.deepEqual(M.qr.alignmentPositions(27), [6, 34, 62, 90, 118]);
  assert.deepEqual(M.qr.alignmentPositions(32), [6, 34, 60, 86, 112, 138]);
  assert.deepEqual(M.qr.alignmentPositions(40), [6, 30, 58, 86, 114, 142, 170]);
});

test('qr: 강제 버전에 데이터가 넘치면 조용히 깨진 코드를 만들지 않고 거절한다', () => {
  assert.throws(() => M.qr.encode('x'.repeat(15), { version: 1, ecc: 'M' }), /용량/);
  assert.throws(() => M.qr.encode('x'.repeat(3000), { ecc: 'M' }), /용량/);
  assert.doesNotThrow(() => M.qr.encode('x'.repeat(14), { version: 1, ecc: 'M' }));
});

/* 기준 행렬 — zxing-cpp(독립 디코더)로 실제 스캔이 확인된 출력입니다.
   인코더를 고칠 때 이 값이 달라지면 QR을 다시 검증해야 합니다. */
test('qr: 기준 행렬 해시 (zxing 스캔 검증 완료)', () => {
  const cases = [
    { text: 'A', opts: { ecc: 'M' }, version: 1, mask: 4, hash: '177b3a1897a152aee17ab1ee4b667913c6bb873e6ba357debfc5ba243dabff0e' },
    { text: '안녕하세요 모아링크', opts: { ecc: 'M' }, version: 3, mask: 2, hash: '617e40bf93f493b7e8a1993e3a39020de1a62505a1c60047f0c861122a2e1940' },
    { text: 'https://example.com/?a=1&b=2', opts: { ecc: 'Q' }, version: 3, mask: 7, hash: '63cc1933a852931166f291dc5df50e66b465ad2ae348201bc4877d414e66a16e' },
    { text: 'x'.repeat(1500), opts: { ecc: 'M' }, version: 32, mask: 0, hash: '3688cbbc91f5cdb45f628479fc0f45a31b8793c73e3ba9c64c8de31536363484' },
    { text: 'A', opts: { ecc: 'L', mask: 3 }, version: 1, mask: 3, hash: 'adbb39441edd4b5db126664ea7eb7324f44bac98ab2be8c90bd37b475c7c1f49' }
  ];
  for (const c of cases) {
    const qr = M.qr.encode(c.text, c.opts);
    assert.equal(qr.version, c.version, 'version for ' + c.text.slice(0, 12));
    assert.equal(qr.mask, c.mask, 'mask for ' + c.text.slice(0, 12));
    assert.equal(sha(rowsOf(qr)), c.hash, 'matrix for ' + c.text.slice(0, 12));
  }
});

test('qr: 1,600자 공유 주소도 한 장에 담긴다', () => {
  const url = M.shareUrl('https://heebumk-spec.github.io/kr-money-tools/link-hub/view.html', M.sampleModel());
  assert.ok(url.length > 1000);
  const qr = M.qr.encode(url, { ecc: 'M' });
  assert.ok(qr.version >= 30 && qr.version <= 40, 'version ' + qr.version);
  assert.equal(M.decode(url).n, '부자아빠80');
});

/* -------------------------------------------------------------- 캔버스 */

function stubCanvas() {
  const calls = { fillRect: 0, fillText: [], fill: 0 };
  const ctx = {
    fillStyle: '#000',
    font: '',
    textAlign: 'left',
    fillRect() { calls.fillRect += 1; },
    fillText(text) { calls.fillText.push(String(text)); },
    beginPath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    roundRect() {},
    fill() { calls.fill += 1; },
    measureText(text) { return { width: String(text).length * 12 }; }
  };
  const canvas = { width: 0, height: 0, getContext() { return ctx; } };
  return { canvas, calls };
}

test('drawQr: 모듈 배수 픽셀 크기로 그리고 여백 4모듈을 둔다', () => {
  const { canvas, calls } = stubCanvas();
  const result = M.drawQr(canvas, 'https://example.com/', { pixelSize: 300 });
  assert.ok(result.pixel >= 300);
  assert.equal(result.pixel % (result.size + 8), 0, '모듈 정수배');
  assert.ok(canvas.width === result.pixel && canvas.height === result.pixel);
  assert.ok(calls.fillRect > result.size, '모듈마다 채움');
});

test('drawQr: 1024px QR은 1024 이상이고 정수배 스케일을 쓴다', () => {
  const { canvas } = stubCanvas();
  const result = M.drawQr(canvas, M.shareUrl('https://x.test/view.html', M.sampleModel()), { pixelSize: 1024 });
  assert.ok(result.pixel >= 1024);
  assert.ok(result.scale >= 1);
});

test('posterSpec: A4 세로 비율과 QR 영역이 들어 있다', () => {
  const spec = M.posterSpec(M.sampleModel(), 'https://x.test/view.html?d=ML1.abc');
  assert.equal(spec.width, 1240);
  assert.equal(spec.height, 1754);
  assert.equal(spec.qr.size, 720);
  assert.ok(spec.qr.x > 0 && spec.qr.x + spec.qr.size < spec.width);
  assert.ok(spec.qr.y + spec.qr.size < spec.height);
  assert.equal(spec.urlText.startsWith('x.test'), true, 'https:// 제거');
  assert.equal(spec.name, '부자아빠80');
});

test('drawPoster: 이름·주소·안내 문구를 캔버스에 쓴다', () => {
  const { canvas, calls } = stubCanvas();
  const spec = M.drawPoster(canvas, M.sampleModel(), 'https://x.test/view.html?d=ML1.abc');
  assert.equal(canvas.width, spec.width);
  assert.equal(canvas.height, spec.height);
  assert.ok(calls.fillText.includes('부자아빠80'));
  assert.ok(calls.fillText.some((t) => t.indexOf('x.test') >= 0));
  assert.ok(calls.fillText.includes('모아링크 · 무료 링크 허브'));
});

/* ---------------------------------------------------------- 클릭 집계 */

test('클릭 집계: 브라우저 저장소에만 남고 항목별로 센다', () => {
  const store = new Map();
  const storage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, v)
  };
  const code = 'ML1.test';
  assert.deepEqual(M.readClicks(storage, code), {});
  M.recordClick(storage, code, 0);
  M.recordClick(storage, code, 0);
  M.recordClick(storage, code, 2);
  assert.deepEqual(M.readClicks(storage, code), { '0': 2, '2': 1 });
  assert.equal(M.totalClicks(M.readClicks(storage, code)), 3);
  assert.match(M.clickKey(code), /^moalink\.clicks\./);
  assert.notEqual(M.clickKey(code), M.clickKey('ML1.other'));
});

test('클릭 집계: 깨진 저장값은 빈 값으로 처리한다', () => {
  const storage = { getItem: () => '{not json', setItem: () => {} };
  assert.deepEqual(M.readClicks(storage, 'ML1.x'), {});
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const HD = require('../assets/core.js');

function sample(overrides = {}) {
  return JSON.parse(JSON.stringify({ ...HD.SAMPLE, ...overrides }));
}

// 렌더 결과의 태그만 뽑아 위험한 속성이 붙었는지 확인합니다.
function tagsOf(html) {
  return html.match(/<[^>]*>/g) || [];
}

function assertNoEventHandlers(html) {
  for (const tag of tagsOf(html)) {
    assert.equal(/\son[a-z]+\s*=/i.test(tag), false, '이벤트 핸들러 속성이 생겼습니다: ' + tag);
    assert.equal(/javascript:/i.test(tag), false, 'javascript: URL이 생겼습니다: ' + tag);
  }
}

/* ------------------------------------------------------------ 인코딩 */

test('encode/decode: 한글·이모지·칩이 그대로 왕복한다', () => {
  const cfg = sample({
    seller: '후기담 테스트 😀',
    headline: '수강생 후기 — 3개월 과정',
    reviews: [{
      id: 'a1',
      name: '김서연',
      rating: 5,
      chips: ['설명이 자세해요', '💡 실무에 바로 써요'],
      body: '줄바꿈도\n그대로 유지되고, 이모지 🎉 도 살아남습니다.',
      date: '2026-11-18',
      consent: true
    }]
  });

  const code = HD.encode(cfg);
  assert.match(code, /^[A-Za-z0-9_-]+$/, 'URL-safe 문자만 사용해야 합니다');
  assert.equal(code.includes('='), false, '패딩이 없어야 합니다');

  const back = HD.decode(code);
  assert.equal(back.seller, '후기담 테스트 😀');
  assert.equal(back.reviews.length, 1);
  assert.equal(back.reviews[0].body, cfg.reviews[0].body);
  assert.deepEqual(back.reviews[0].chips, cfg.reviews[0].chips);
  assert.equal(back.reviews[0].date, '2026-11-18');
});

test('encode는 결정적이다 (같은 입력 → 같은 코드)', () => {
  const a = HD.encode(sample());
  const b = HD.encode(sample());
  assert.equal(a, b);
});

test('decode: 잘못된 입력은 예외 없이 null', () => {
  assert.equal(HD.decode(''), null);
  assert.equal(HD.decode(null), null);
  assert.equal(HD.decode('not-base64-!!'), null);
  assert.equal(HD.decode(HD.toBase64Url('{"broken":')), null);
  assert.equal(HD.decode(HD.toBase64Url('"just a string"')), null);
});

/* ------------------------------------------------------------ 검증 */

test('sanitize: 공개 동의가 없는 후기는 제외한다', () => {
  const cfg = HD.sanitize({
    seller: '판매자',
    reviews: [
      { name: 'A', rating: 5, body: '동의함', consent: true },
      { name: 'B', rating: 5, body: '동의 안 함', consent: false },
      { name: 'C', rating: 5, body: '동의 값 없음' }
    ]
  });
  assert.equal(cfg.reviews.length, 1);
  assert.equal(cfg.reviews[0].body, '동의함');
});

test('sanitize: 별점·길이·개수를 제한한다', () => {
  const reviews = [];
  for (let i = 0; i < 260; i++) {
    reviews.push({ name: '사용자', rating: 9, body: 'x'.repeat(900), consent: true });
  }
  const cfg = HD.sanitize({ reviews });
  assert.equal(cfg.reviews.length, HD.MAX_REVIEWS);
  assert.equal(cfg.reviews[0].rating, 5, '별점은 5를 넘지 않아야 합니다');
  assert.equal(cfg.reviews[0].body.length, 600);

  const minus = HD.sanitize({ reviews: [{ rating: -3, body: '본문', consent: true }] });
  assert.equal(minus.reviews[0].rating, 0);
});

test('sanitize: 빈 본문·잘못된 색·레이아웃은 기본값으로', () => {
  const cfg = HD.sanitize({ accent: 'red', layout: 'hacker', reviews: [{ body: '   ', consent: true }] });
  assert.equal(cfg.accent, HD.DEFAULT_ACCENT);
  assert.equal(cfg.layout, 'grid');
  assert.equal(cfg.reviews.length, 0);
  assert.equal(cfg.seller, '내 브랜드');
});

test('sanitize: 제어문자를 제거한다', () => {
  const cfg = HD.sanitize({ seller: '브랜\u0000드\u001f', reviews: [] });
  assert.equal(cfg.seller, '브랜드');
});

/* ------------------------------------------------------------ XSS */

test('렌더: 후기 본문의 스크립트·이벤트 핸들러가 실행 가능한 형태로 나가지 않는다', () => {
  const cfg = HD.sanitize({
    seller: '<img src=x onerror=alert(1)>',
    headline: '</h2><script>alert(1)</script>',
    reviews: [{
      name: '"><svg onload=alert(2)>',
      rating: 5,
      chips: ['<b>chip</b>'],
      body: '<script>alert("xss")</script>\n<img src=x onerror=alert(3)> & "quoted"',
      consent: true
    }]
  });
  const html = HD.renderWall(cfg);
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('<svg'), false);
  assert.equal(html.includes('<b>chip</b>'), false);
  assertNoEventHandlers(html);
  assert.ok(html.includes('&lt;script&gt;'), '이스케이프된 텍스트로 보여야 합니다');
  assert.ok(html.includes('&amp;'), '앰퍼샌드도 이스케이프되어야 합니다');
  assert.ok(html.includes('&quot;quoted&quot;'));
});

test('렌더: 속성 값에 따옴표가 들어가도 새 속성이 생기지 않는다', () => {
  const cfg = HD.sanitize({
    accent: '#123456',
    reviews: [{ name: '김" onmouseover="alert(1)', rating: 4, body: '본문', date: '2026-01-02', consent: true }]
  });
  const html = HD.cardHtml(cfg.reviews[0], cfg);
  assertNoEventHandlers(html);
  assert.equal(html.includes('onmouseover="'), false, '속성이 깨져 나가면 안 됩니다');
  assert.ok(html.includes('&quot;'));
});

test('렌더: 줄바꿈은 <br>로, 나머지는 그대로', () => {
  const cfg = HD.sanitize({ reviews: [{ body: '첫 줄\n둘째 줄', consent: true }] });
  const html = HD.cardHtml(cfg.reviews[0], cfg);
  assert.ok(html.includes('첫 줄<br>둘째 줄'));
});

/* ------------------------------------------------------------ 집계·플랜 */

test('aggregate: 평균·개수·분포 계산', () => {
  const list = [5, 5, 4, 3].map((rating, i) => ({ rating, body: 'b' + i, consent: true }));
  const agg = HD.aggregate(list);
  assert.equal(agg.count, 4);
  assert.equal(agg.average, 4.3);
  assert.equal(agg.rounded, 4);
  assert.deepEqual(agg.distribution, [0, 0, 1, 1, 2]);
});

test('무료 플랜: 10개까지만 노출하고 안내 문구를 붙인다', () => {
  const reviews = [];
  for (let i = 0; i < 14; i++) {
    reviews.push({ name: '고객' + i, rating: 5, body: '좋아요 ' + i, consent: true });
  }
  const free = HD.sanitize({ plan: 'free', reviews });
  assert.equal(HD.visibleReviews(free).length, 10);
  assert.equal(HD.totalReviews(free), 14);
  assert.ok(HD.renderWall(free).includes('무료 플랜은 최근 후기 10개'));

  const paid = HD.sanitize({ plan: 'standard', watermark: false, reviews });
  assert.equal(HD.visibleReviews(paid).length, 14);
  assert.equal(HD.renderWall(paid).includes('무료 플랜은 최근 후기'), false);
});

test('워터마크: 무료는 항상, 스탠다드에서만 제거 가능', () => {
  const free = HD.sanitize({ plan: 'free', watermark: false, reviews: [] });
  assert.equal(free.watermark, true);
  assert.ok(HD.renderWall(free).includes('hd-watermark'));

  const paid = HD.sanitize({ plan: 'standard', watermark: false, reviews: [] });
  assert.equal(paid.watermark, false);
  assert.equal(HD.renderWall(paid).includes('hd-watermark'), false);
});

test('숨김 후기는 렌더에서 빠진다', () => {
  const cfg = HD.sanitize({
    reviews: [
      { name: 'A', rating: 5, body: '공개', consent: true },
      { name: 'B', rating: 1, body: '신고로 숨김', consent: true, hidden: true }
    ]
  });
  const html = HD.renderWall(cfg);
  assert.ok(html.includes('공개'));
  assert.equal(html.includes('신고로 숨김'), false);
});

/* ------------------------------------------------------------ URL·스니펫 */

test('buildUrl: 해시에 데이터를 담고 왕복 복원된다', () => {
  const cfg = sample({ seller: '링크 테스트' });
  const url = HD.buildUrl('https://example.com/review-wall/', 'view.html', cfg);
  assert.ok(url.startsWith('https://example.com/review-wall/view.html#d='), url);
  const code = url.split('#d=')[1];
  assert.equal(HD.decode(code).seller, '링크 테스트');
});

test('buildUrl: 기준 URL이 없어도 실패하지 않는다', () => {
  const url = HD.buildUrl('', 'view.html', sample());
  assert.ok(url.includes('#d='));
  assert.ok(HD.decode(url.split('#d=')[1]));
});

test('iframe 스니펫: src를 이스케이프하고 높이를 보정한다', () => {
  const url = 'https://example.com/w.html#d=abc&x="1"';
  const html = HD.iframeSnippet(url, 10);
  assert.ok(html.includes('height:120px'), '최소 높이 120px');
  assert.ok(html.includes('&amp;x=&quot;1&quot;'));
  assert.ok(html.startsWith('<iframe'));
  assert.ok(HD.iframeSnippet(url, 99999).includes('height:99999px'));
});

test('자동 높이 스니펫: postMessage 수신 스크립트가 포함된다', () => {
  const html = HD.autoIframeSnippet('https://example.com/w.html#d=abc', 480);
  assert.ok(html.includes('hugidam:height'));
  assert.ok(html.includes('https://example.com/w.html#d=abc'));
  assert.ok(html.includes('</script>') === false || html.includes('<\\/script>'));
});

test('배지 스니펫: 인라인 스타일 링크만 만들고 스크립트가 없다', () => {
  const cfg = sample();
  const html = HD.badgeSnippet('https://example.com/v#d=abc', cfg);
  assert.ok(html.startsWith('<a href='));
  assert.ok(html.includes('4.'));
  assert.equal(html.includes('<script'), false);
});

/* ------------------------------------------------------------ 수집 링크·후기 코드 */

test('수집 링크: 판매자 설정이 왕복한다', () => {
  const url = HD.buildCollectUrl('https://example.com/review-wall/', {
    seller: 'AI Rich Lab',
    product: '전자책',
    accent: '#0ea5e9',
    chips: ['친절해요'],
    ask: '어떠셨나요?'
  });
  assert.ok(url.includes('write.html#c='));
  const decoded = HD.decodeCollect(url.split('#c=')[1]);
  assert.equal(decoded.seller, 'AI Rich Lab');
  assert.equal(decoded.accent, '#0ea5e9');
  assert.deepEqual(decoded.chips, ['친절해요']);
  assert.equal(decoded.ask, '어떠셨나요?');
  assert.equal(HD.decodeCollect('garbage'), null);
});

test('후기 코드: 작성 내용이 그대로 복원되고 신뢰 필드가 붙는다', () => {
  const code = HD.encodeReview({
    name: '이하늘',
    rating: 4,
    chips: ['답장이 빨라요'],
    body: '빠른 답변 감사합니다 🎉',
    date: '2026-11-30'
  });
  assert.ok(code.startsWith(HD.CODE_PREFIX));
  const review = HD.decodeReview(code);
  assert.equal(review.name, '이하늘');
  assert.equal(review.rating, 4);
  assert.equal(review.consent, true);
  assert.equal(review.body, '빠른 답변 감사합니다 🎉');
  assert.ok(review.id);
});

test('후기 코드: 형식이 다르면 null', () => {
  assert.equal(HD.decodeReview(''), null);
  assert.equal(HD.decodeReview('HD1.!!!!'), null);
  assert.equal(HD.decodeReview('XX1.abc'), null);
  assert.equal(HD.decodeReview(HD.CODE_PREFIX + HD.toBase64Url('{"b":""}')), null, '본문 없는 코드는 거부');
});

/* ------------------------------------------------------------ 캐러셀 */

test('캐러셀·배지 렌더가 각 레이아웃을 만든다', () => {
  const cfg = sample({ layout: 'carousel' });
  const html = HD.render(cfg);
  assert.ok(html.includes('data-hd-carousel'));
  assert.equal((html.match(/hd-slide/g) || []).length, cfg.reviews.length);

  const badge = HD.render(HD.sanitize({ ...cfg, layout: 'badge' }));
  assert.ok(badge.includes('hd-badge'));
});

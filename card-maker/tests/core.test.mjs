import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CM = require('../assets/core.js');

const LAYOUT_IDS = CM.LAYOUTS.map((l) => l.id);
const FORMAT_IDS = CM.FORMATS.map((f) => f.id);

const BASE = JSON.parse(JSON.stringify(CM.DEFAULT_SPEC));

function specFor(layout, extra = {}) {
  return CM.normalizeSpec({ ...BASE, layout, theme: 'dark-gold', ...extra });
}

const m16 = (t) => CM.approxMeasure(t, 16, 400);
const m20 = (t) => CM.approxMeasure(t, 20, 700);

function layoutOf(spec, formatId) {
  const fmt = CM.format(formatId);
  return CM.computeLayout(spec, fmt, CM.approxMeasure);
}

test('테마는 6종이고 필수 색상 키를 모두 가진다', () => {
  assert.equal(CM.THEMES.length, 6);
  const keys = ['bg', 'ink', 'sub', 'accent', 'accentInk', 'cta', 'ctaInk', 'panel', 'panelInk', 'line'];
  for (const th of CM.THEMES) {
    assert.ok(th.id && th.name, 'id/name');
    for (const k of keys) assert.ok(typeof th[k] === 'string' && th[k].length > 2, `${th.id}.${k}`);
  }
  const names = CM.THEMES.map((t) => t.name);
  for (const expected of ['다크 골드', '클린 화이트', '커머스 레드', '에메랄드', '네이비', '파스텔']) {
    assert.ok(names.includes(expected), expected);
  }
});

test('규격: 4칸 동시 렌더 + 쇼핑몰 배너 규격 존재', () => {
  assert.equal(CM.SLOTS.length, 4);
  const dims = Object.fromEntries(CM.FORMATS.map((f) => [f.id, [f.w, f.h]]));
  assert.deepEqual(dims.insta, [1080, 1080]);
  assert.deepEqual(dims.thumb, [1280, 720]);
  assert.deepEqual(dims.shop, [1000, 1000]);
  assert.deepEqual(dims.og, [1200, 630]);
  assert.deepEqual(dims.shopBanner, [860, 400]);
  assert.equal(CM.SLOTS.map((s) => s.id).join(','), 'insta,thumb,shop,og');
});

test('레이아웃은 4종', () => {
  assert.deepEqual(LAYOUT_IDS, ['number', 'compare', 'checklist', 'product']);
});

test('wrapText: 공백에서 끊고 한 줄에 들어가면 자르지 않는다', () => {
  const lines = CM.wrapText('월세 세액공제 이번 달에 챙기세요', 120, m16);
  assert.ok(lines.length >= 2);
  for (const line of lines) assert.ok(m16(line) <= 120, line);
  assert.equal(lines.join(' ').replace(/\s+/g, ' '), '월세 세액공제 이번 달에 챙기세요');
});

test('wrapText: 폭보다 긴 단어는 글자 단위로 자른다', () => {
  const word = '아주아주아주아주긴단어입니다';
  const lines = CM.wrapText(word, 60, m16);
  assert.ok(lines.length > 1);
  for (const line of lines) assert.ok(m16(line) <= 60, line);
  assert.equal(lines.join(''), word);
});

test('wrapText: 줄바꿈 문자는 문단 경계로 유지', () => {
  const lines = CM.wrapText('첫 줄\n둘째 줄', 1000, m16);
  assert.deepEqual(lines, ['첫 줄', '둘째 줄']);
});

test('wrapText: 빈 문자열·null 안전', () => {
  assert.deepEqual(CM.wrapText('', 100, m16), []);
  assert.deepEqual(CM.wrapText(null, 100, m16), []);
  assert.deepEqual(CM.wrapText('   ', 100, m16), ['']);
});

test('clampLines: 줄 수 초과 시 말줄임(…)을 붙인다', () => {
  const lines = ['가나다라마바사아자차', '카타파하가나다라마바', '사아자차카타파하가나'];
  const out = CM.clampLines(lines, 2, m20, 220);
  assert.equal(out.lines.length, 2);
  assert.equal(out.clipped, true);
  assert.ok(out.lines[1].endsWith('…'), out.lines[1]);
  for (const line of out.lines) assert.ok(m20(line) <= 220, line);
});

test('clampLines: 제한 이하면 그대로', () => {
  const out = CM.clampLines(['한 줄'], 2, m20, 220);
  assert.equal(out.clipped, false);
  assert.deepEqual(out.lines, ['한 줄']);
});

test('ellipsize: 폭에 맞게 자르고 말줄임을 붙인다', () => {
  const long = '정말로아주긴문장을폭에맞게잘라야합니다';
  const out = CM.ellipsize(long, 100, m20);
  assert.ok(out.endsWith('…'));
  assert.ok(m20(out) <= 100);
  assert.equal(CM.ellipsize('짧음', 500, m20), '짧음');
});

test('fitFontSize: 줄 수·폭 안에서 가장 큰 크기를 고른다', () => {
  const fit = CM.fitFontSize('최대 102만원', 400, 1, 200, 16, 800, CM.approxMeasure);
  assert.ok(fit.fontSize >= 16 && fit.fontSize <= 200);
  assert.equal(fit.lines.length, 1);
  assert.ok(CM.approxMeasure(fit.lines[0], fit.fontSize, 800) <= 400);
  const bigger = CM.fitFontSize('최대 102만원', 800, 1, 200, 16, 800, CM.approxMeasure);
  assert.ok(bigger.fontSize >= fit.fontSize, '넓으면 더 큰 글자');
});

test('escapeHtml: 태그·속성 주입을 막는다', () => {
  const raw = '<img src=x onerror="alert(1)">&\'<>';
  const out = CM.escapeHtml(raw);
  assert.ok(!out.includes('<'));
  assert.ok(!out.includes('>'));
  assert.ok(!out.includes('"'));
  assert.ok(out.includes('&amp;'));
  assert.equal(CM.escapeHtml(null), '');
  assert.equal(CM.escapeHtml(0), '0');
});

test('safeFileName: 경로·제어문자 제거, 빈 파일명 대체', () => {
  assert.equal(CM.safeFileName('월세 세액공제'), '월세-세액공제');
  assert.equal(CM.safeFileName('../../etc/passwd'), 'etcpasswd');
  assert.equal(CM.safeFileName('a/b\\c:d*e?f"g<h>i|j'), 'abcdefghij');
  assert.equal(CM.safeFileName('..'), 'card');
  assert.equal(CM.safeFileName('   '), 'card');
  assert.equal(CM.safeFileName('x'.repeat(200)).length, 48);
  const name = CM.fileName(CM.normalizeSpec({ title: '월세 세액공제' }), CM.format('og'));
  assert.equal(name, '월세-세액공제-og.png');
});

test('normalizeSpec: 잘못된 입력을 기본값·화이트리스트로 정리', () => {
  const s = CM.normalizeSpec({ layout: 'evil', theme: 'neon', title: '', cta: '', product: { rating: 99 }, checklist: { items: ['a', 'b'] } });
  assert.equal(s.layout, 'number');
  assert.equal(s.theme, 'dark-gold');
  assert.equal(s.title, '');
  assert.equal(s.cta, '');
  assert.equal(s.watermark, true);
  assert.equal(s.product.rating, 5);
  assert.equal(s.checklist.items.length, 3, '체크리스트는 항상 3칸');
  assert.equal(s.checklist.items[2], '');
});

test('normalizeSpec: 길이 제한과 공백 정리, 특수문자는 보존', () => {
  const s = CM.normalizeSpec({
    title: '  가   나\n다  ',
    subtitle: 'x'.repeat(500),
    badge: '뱃지'.repeat(30),
    metric: { value: '1,200만원 <b>', label: 'l'.repeat(80) },
    product: { rating: '3.14159', quote: 'q'.repeat(300) }
  });
  assert.equal(s.title, '가 나 다');
  assert.equal(Array.from(s.subtitle).length, CM.LIMITS.subtitle);
  assert.equal(Array.from(s.badge).length, CM.LIMITS.badge);
  assert.equal(s.metric.value, '1,200만원 <b>', 'XSS 방지는 렌더 단계에서');
  assert.equal(s.product.rating, 3.1);
  assert.equal(Array.from(s.product.quote).length, CM.LIMITS.quote);
});

test('encodeSpec/decodeSpec: 한글·이모지 왕복', () => {
  const spec = specFor('compare', { title: '전세 × 월세 💸 비교', badge: '2026 개정' });
  const token = CM.encodeSpec(spec);
  assert.ok(/^[A-Za-z0-9_-]+$/.test(token), token);
  const back = CM.decodeSpec(token);
  assert.equal(back.title, spec.title);
  assert.equal(back.badge, spec.badge);
  assert.equal(back.layout, 'compare');
  assert.equal(CM.decodeSpec('깨진토큰'), null);
  assert.equal(CM.decodeSpec(''), null);
  assert.equal(CM.decodeSpec(token.slice(0, 8)), null);
});

test('crc32: 알려진 체크값과 일치', () => {
  const enc = (s) => new TextEncoder().encode(s);
  assert.equal(CM.crc32(enc('')), 0);
  assert.equal(CM.crc32(enc('123456789')), 0xcbf43926);
  assert.equal(CM.crc32(enc('The quick brown fox jumps over the lazy dog')), 0x414fa339);
});

test('zipStore: 로컬/센트럴 디렉터리 서명과 파일 수', () => {
  const files = [
    { name: 'a.png', data: new Uint8Array([1, 2, 3]) },
    { name: '한글 이름.png', data: new Uint8Array([9, 9]) }
  ];
  const zip = CM.zipStore(files, new Date('2026-12-01T10:00:00'));
  assert.equal(zip[0] | (zip[1] << 8), 0x4b50);
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  // EOCD: 마지막 22바이트
  const eocd = zip.length - 22;
  assert.equal(view.getUint32(eocd, true), 0x06054b50);
  assert.equal(view.getUint16(eocd + 8, true), 2);
  assert.equal(view.getUint16(eocd + 10, true), 2);
});

test('dataUrlToBytes: base64 본문을 바이트로', () => {
  const bytes = CM.dataUrlToBytes('data:image/png;base64,AQIDBA==');
  assert.deepEqual(Array.from(bytes), [1, 2, 3, 4]);
  assert.equal(CM.dataUrlToBytes('nope').length, 0);
});

test('레이아웃: 모든 규격에서 모든 박스가 캔버스 안에 있다', () => {
  for (const layoutId of LAYOUT_IDS) {
    const spec = specFor(layoutId);
    for (const formatId of FORMAT_IDS) {
      const L = layoutOf(spec, formatId);
      assert.equal(L.overflow, false, `${layoutId}/${formatId} overflow`);
      assert.equal(L.boxes.length > 0, true);
      for (const box of L.boxes) {
        assert.ok(box.x >= -0.5 && box.y >= -0.5, `${layoutId}/${formatId} 음수 좌표 ${JSON.stringify(box)}`);
        assert.ok(box.x + box.w <= L.W + 0.5, `${layoutId}/${formatId} 오른쪽 초과`);
        assert.ok(box.y + box.h <= L.H + 0.5, `${layoutId}/${formatId} 아래 초과`);
        for (const v of [box.x, box.y, box.w, box.h]) assert.ok(Number.isFinite(v), 'finite');
      }
    }
  }
});

test('레이아웃: 세로 순서(뱃지 → 제목 → 부제 → 본문 → CTA)', () => {
  for (const layoutId of LAYOUT_IDS) {
    const L = layoutOf(specFor(layoutId), 'insta');
    assert.ok(L.badge.y + L.badge.h <= L.title.y + 0.5, layoutId + ' 뱃지/제목');
    assert.ok(L.title.y + L.title.h <= L.subtitle.y + 0.5, layoutId + ' 제목/부제');
    assert.ok(L.subtitle.y + L.subtitle.h <= L.bodyTop + 0.5, layoutId + ' 부제/본문');
    assert.ok(L.bodyBottom <= L.cta.y + 0.5, layoutId + ' 본문/CTA');
    assert.ok(L.cta.y + L.cta.h <= L.H, layoutId + ' CTA 하단');
  }
});

test('레이아웃: 제목 줄 수가 규격별 한도를 넘지 않고 말줄임 표시', () => {
  const longSpec = specFor('number', { title: '아주 긴 제목을 넣어서 세 줄을 넘기도록 만든 테스트 문장입니다. 정말 길게 적습니다.' });
  for (const formatId of FORMAT_IDS) {
    const fmt = CM.format(formatId);
    const L = layoutOf(longSpec, formatId);
    assert.ok(L.title.lines.length <= fmt.maxTitleLines, `${formatId}: ${L.title.lines.length}`);
    if (L.title.clipped) assert.ok(L.title.lines[L.title.lines.length - 1].endsWith('…'));
    for (const line of L.title.lines) {
      assert.ok(CM.approxMeasure(line, L.title.fontSize, 800) <= L.contentW + 0.5, formatId + ' 제목 폭');
    }
  }
});

test('레이아웃: 비교형은 두 칸이 겹치지 않고 VS가 사이다', () => {
  for (const formatId of FORMAT_IDS) {
    const L = layoutOf(specFor('compare'), formatId);
    const b = L.body;
    assert.equal(b.kind, 'compare');
    assert.ok(b.left.x + b.left.w <= b.right.x, formatId + ' 칸 겹침');
    assert.ok(b.vs.x >= b.left.x + b.left.w - b.vs.w, formatId + ' VS 위치');
    assert.ok(b.vs.x + b.vs.w <= b.right.x + b.vs.w);
    for (const panel of [b.left, b.right]) {
      assert.ok(panel.h > 0);
      assert.ok(panel.x + panel.w <= L.W - L.margin + 0.5);
    }
  }
});

test('레이아웃: 체크리스트는 3줄, 배너에서도 본문이 살아 있다', () => {
  const L = layoutOf(specFor('checklist'), 'shopBanner');
  assert.equal(L.body.kind, 'checklist');
  assert.equal(L.body.rows.length, 3);
  for (const row of L.body.rows) {
    assert.ok(row.row.h > 0);
    assert.ok(row.row.y + row.row.h <= L.bodyBottom + 0.5);
  }
  assert.ok(L.body.fontSize >= 12);
});

test('레이아웃: 특가형 가격 글자가 본문 폭 안에 들어간다', () => {
  const L = layoutOf(specFor('product', { product: { price: '119,000원', was: '299,000원', quote: '후기 문장입니다', rating: 4.8 } }), 'thumb');
  const p = L.body.price;
  assert.equal(p.lines.join(' '), '119,000원');
  assert.ok(CM.approxMeasure(p.lines[0], p.fontSize, 800) <= p.w + 1);
  assert.ok(L.body.quote.h > 0);
  assert.ok(L.body.quote.lines.length >= 1);
});

test('레이아웃: 빈 제목·CTA는 안내 문구로 그려진다', () => {
  const empty = CM.normalizeSpec({ layout: 'number' });
  const L = layoutOf(empty, 'insta');
  assert.equal(L.title.lines.join(' '), '제목을 입력하세요');
  assert.equal(L.cta.text, '자세히 보기');
  assert.equal(L.badge, null);
});

test('레이아웃: 빈 입력·아주 긴 입력에서도 무너지지 않는다 (overflow 없음)', () => {
  const bare = CM.normalizeSpec({ layout: 'number', title: '제목', subtitle: '', badge: '', cta: '보기' });
  for (const formatId of FORMAT_IDS) {
    const L = layoutOf(bare, formatId);
    assert.equal(L.overflow, false, formatId);
    assert.equal(L.badge, null);
  }
  const heavy = CM.normalizeSpec({
    layout: 'checklist',
    title: '가'.repeat(60),
    subtitle: '나'.repeat(120),
    badge: '다'.repeat(24),
    cta: '라'.repeat(30),
    checklist: { items: ['마'.repeat(44), '바'.repeat(44), '사'.repeat(44)] }
  });
  for (const formatId of FORMAT_IDS) {
    const L = layoutOf(heavy, formatId);
    assert.equal(L.overflow, false, formatId + ' overflow');
  }
});

test('레이아웃: 규격이 커지면 제목 글자도 커진다(비례)', () => {
  const s = specFor('number');
  const small = layoutOf(s, 'shopBanner');
  const big = layoutOf(s, 'insta');
  assert.ok(big.title.fontSize > small.title.fontSize);
  assert.ok(big.cta.h > small.cta.h);
});

test('computeLayout: 문자열 규격 id도 받는다', () => {
  const L = CM.computeLayout(specFor('number'), 'og', CM.approxMeasure);
  assert.equal(L.W, 1200);
  assert.equal(L.H, 630);
});

test('워터마크: 무료 기본 표시, spec.watermark=false로 끌 수 있다', () => {
  assert.equal(CM.normalizeSpec({}).watermark, true);
  assert.equal(CM.normalizeSpec({ watermark: false }).watermark, false);
  const on = layoutOf(specFor('number', { watermark: true }), 'insta');
  assert.ok(on.watermark.text.includes('카드공방'));
  const off = layoutOf(specFor('number', { watermark: false }), 'insta');
  assert.equal(off.watermark, null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CM = require('../assets/core.js');

/* Canvas 없이 렌더 파이프라인을 검증하는 스텁 ctx.
   실제 픽셀은 브라우저에서만 확인할 수 있으므로, 그리기 호출의 좌표·문자열이
   유한하고 캔버스 안에 있는지를 본다. */
function makeCtx(W, H) {
  const calls = [];
  const state = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter' };
  const ctx = {
    calls,
    get fillStyle() { return state.fillStyle; },
    set fillStyle(v) { state.fillStyle = v; },
    get strokeStyle() { return state.strokeStyle; },
    set strokeStyle(v) { state.strokeStyle = v; },
    get lineWidth() { return state.lineWidth; },
    set lineWidth(v) { state.lineWidth = v; },
    get font() { return state.font; },
    set font(v) { state.font = v; },
    get textAlign() { return state.textAlign; },
    set textAlign(v) { state.textAlign = v; },
    get textBaseline() { return state.textBaseline; },
    set textBaseline(v) { state.textBaseline = v; },
    get globalAlpha() { return state.globalAlpha; },
    set globalAlpha(v) { state.globalAlpha = v; },
    get lineCap() { return state.lineCap; },
    set lineCap(v) { state.lineCap = v; },
    get lineJoin() { return state.lineJoin; },
    set lineJoin(v) { state.lineJoin = v; },
    save() { calls.push(['save']); },
    restore() { calls.push(['restore']); },
    clearRect(x, y, w, h) { calls.push(['clearRect', x, y, w, h]); },
    fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    beginPath() { calls.push(['beginPath']); },
    closePath() { calls.push(['closePath']); },
    moveTo(x, y) { calls.push(['moveTo', x, y]); },
    lineTo(x, y) { calls.push(['lineTo', x, y]); },
    arcTo(x1, y1, x2, y2, r) { calls.push(['arcTo', x1, y1, x2, y2, r]); },
    arc(x, y, r) { calls.push(['arc', x, y, r]); },
    fill() { calls.push(['fill']); },
    stroke() { calls.push(['stroke']); },
    createLinearGradient(x0, y0, x1, y1) {
      calls.push(['createLinearGradient', x0, y0, x1, y1]);
      return { addColorStop(offset, color) { calls.push(['addColorStop', offset, color]); } };
    },
    measureText(text) {
      const m = /(\d+(?:\.\d+)?)px/.exec(state.font);
      const size = m ? Number(m[1]) : 10;
      const weight = /^\s*(\d{3})/.exec(state.font) ? Number(/^\s*(\d{3})/.exec(state.font)[1]) : 400;
      return { width: CM.approxMeasure(text, size, weight) };
    },
    fillText(text, x, y) {
      calls.push(['fillText', String(text), x, y, state.font]);
    }
  };
  return { ctx, calls, W, H };
}

function runRender(spec, formatId) {
  const fmt = CM.format(formatId);
  const box = makeCtx(fmt.w, fmt.h);
  const layout = CM.render(box.ctx, spec, fmt);
  return { ...box, layout, fmt };
}

const SPECS = [];
for (const layout of CM.LAYOUTS.map((l) => l.id)) {
  for (const theme of CM.THEMES.map((t) => t.id)) {
    SPECS.push(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout, theme }));
  }
}

test('렌더: 4레이아웃 × 6테마 × 전 규격에서 예외 없이 그린다', () => {
  for (const spec of SPECS) {
    for (const fmt of CM.FORMATS) {
      const { calls, fmt: f } = runRender(spec, fmt.id);
      const texts = calls.filter((c) => c[0] === 'fillText');
      assert.ok(texts.length > 0, `${spec.layout}/${spec.theme}/${f.id}: 그린 글자 없음`);
    }
  }
});

test('렌더: 모든 fillText 좌표가 유한하고 캔버스 안에 있다', () => {
  for (const spec of SPECS) {
    for (const fmt of CM.FORMATS) {
      const { calls, fmt: f } = runRender(spec, fmt.id);
      for (const call of calls) {
        for (const v of call.slice(1)) {
          if (typeof v === 'number') assert.ok(Number.isFinite(v), `${spec.layout}/${f.id}: NaN ${JSON.stringify(call)}`);
        }
      }
      for (const t of calls.filter((c) => c[0] === 'fillText')) {
        const [, text, x, y] = t;
        assert.ok(text.length > 0, '빈 문자열 그리기');
        assert.ok(x >= -1 && x <= f.w + 1, `${spec.layout}/${f.id}: x=${x} / ${text}`);
        assert.ok(y >= -1 && y <= f.h + 1, `${spec.layout}/${f.id}: y=${y} / ${text}`);
      }
    }
  }
});

test('렌더: 제목·CTA·뱃지 문구가 실제로 그려진다', () => {
  const spec = CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout: 'number' });
  const { calls } = runRender(spec, 'insta');
  const texts = calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(texts.includes(spec.badge), '뱃지');
  assert.ok(texts.includes(spec.cta), 'CTA');
  assert.ok(spec.title.startsWith('월세 세액공제'), '제목 확인용');
  assert.ok(texts.some((t) => '월세 세액공제, 이번 달에 챙기세요'.replace(/\s/g, '').includes(t.replace(/\s/g, ''))), '제목 줄');
  assert.ok(texts.includes('최대 102만원') || texts.includes('최대') || texts.some((t) => t.includes('102')), '핵심 숫자');
});

test('렌더: 워터마크는 옵션을 끄면 그리지 않는다', () => {
  const on = runRender(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, watermark: true }), 'og');
  const off = runRender(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, watermark: false }), 'og');
  const hasMark = (b) => b.calls.some((c) => c[0] === 'fillText' && String(c[1]).includes('카드공방'));
  assert.equal(hasMark(on), true);
  assert.equal(hasMark(off), false);
});

test('렌더: 테마 색이 실제로 배경에 쓰인다', () => {
  for (const th of CM.THEMES) {
    const spec = CM.normalizeSpec({ ...CM.DEFAULT_SPEC, theme: th.id });
    const { calls } = runRender(spec, 'insta');
    const colors = calls.filter((c) => c[0] === 'addColorStop').map((c) => c[2].toLowerCase());
    assert.ok(colors.includes(th.bg.toLowerCase()), th.id + ' 시작색');
    if (th.bgAlt) assert.ok(colors.includes(th.bgAlt.toLowerCase()), th.id + ' 끝색');
  }
});

test('렌더: 비교·체크리스트·특가 레이아웃의 본문 글자가 나온다', () => {
  const compare = runRender(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout: 'compare' }), 'shop');
  const cTexts = compare.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(cTexts.includes('BEFORE') && cTexts.includes('AFTER'), 'BEFORE/AFTER');
  assert.ok(cTexts.includes('VS'), 'VS');
  assert.ok(cTexts.some((t) => t.includes('45만원')), '이전 값');
  assert.ok(cTexts.includes('전세대출 이자 포함 기준'), '기준 설명');

  const checklist = runRender(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout: 'checklist' }), 'thumb');
  const kTexts = checklist.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  for (const item of CM.DEFAULT_SPEC.checklist.items) {
    assert.ok(kTexts.some((t) => item.replace(/\s/g, '').startsWith(t.replace(/\s/g, '')) || t === item), item);
  }

  const product = runRender(CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout: 'product' }), 'insta');
  const pTexts = product.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(pTexts.some((t) => t.includes('9,900원')), '판매가');
  assert.ok(pTexts.some((t) => t.includes('29,000원')), '정가');
  assert.ok(pTexts.some((t) => t.includes('정산 실수')), '후기');
  assert.ok(pTexts.some((t) => t.includes('★')), '별점');
});

test('paint: 캔버스 크기를 규격 원본으로 잡고 overflow 상태를 남긴다', () => {
  for (const fmt of CM.FORMATS) {
    const canvas = {
      width: 0,
      height: 0,
      attrs: {},
      getContext() { return makeCtx(fmt.w, fmt.h).ctx; },
      setAttribute(k, v) { this.attrs[k] = v; }
    };
    const layout = CM.paint(canvas, CM.normalizeSpec({ ...CM.DEFAULT_SPEC, layout: 'checklist' }), fmt);
    assert.equal(canvas.width, fmt.w, fmt.id + ' width');
    assert.equal(canvas.height, fmt.h, fmt.id + ' height');
    assert.equal(canvas.attrs['data-format'], fmt.id);
    assert.equal(canvas.attrs['data-overflow'], '0');
    assert.equal(layout.formatId, fmt.id);
  }
});

test('paint: 사용자가 넣은 태그 문자도 그대로 글자로만 그린다 (렌더 단계 XSS 없음)', () => {
  const spec = CM.normalizeSpec({ ...CM.DEFAULT_SPEC, title: '<img src=x onerror=alert(1)>', badge: '<b>뱃지</b>' });
  const { calls, fmt } = runRender(spec, 'insta');
  const texts = calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);
  assert.ok(texts.some((t) => t.includes('<img')), '텍스트로만 그려짐');
  assert.ok(texts.some((t) => t.includes('<b>뱃지</b>')), '뱃지도 글자 그대로');
  assert.ok(texts.every((t) => t.length <= 200));
  assert.equal(fmt.id, 'insta');
});

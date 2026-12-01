/*!
 * 카드공방(card-maker) 코어 — 카드뉴스·썸네일 레이아웃 엔진 + Canvas 2D 렌더러
 * 서버·API 없음. 모든 계산은 브라우저 안에서만.
 * 브라우저: window.CM / Node 테스트: module.exports
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.CM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var FONT_STACK =
    '"Pretendard Variable", Pretendard, "Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif';

  /* ------------------------------------------------------------------ 테마 */

  var THEMES = [
    {
      id: 'dark-gold', name: '다크 골드', tag: '재테크·프리미엄',
      bg: '#101014', bgAlt: '#1D1E26', ink: '#ffffff', sub: '#b7b9c4',
      accent: '#f2c14e', accentInk: '#201800', cta: '#f2c14e', ctaInk: '#1a1300',
      panel: '#1b1c24', panelInk: '#f3f4f7', line: 'rgba(255,255,255,0.16)', glow: 0.13
    },
    {
      id: 'clean-white', name: '클린 화이트', tag: '블로그·정보',
      bg: '#ffffff', bgAlt: '#f1f4fa', ink: '#0e1726', sub: '#5a6473',
      accent: '#2563eb', accentInk: '#ffffff', cta: '#0e1726', ctaInk: '#ffffff',
      panel: '#f2f5fa', panelInk: '#0e1726', line: 'rgba(14,23,38,0.12)', glow: 0.08
    },
    {
      id: 'commerce-red', name: '커머스 레드', tag: '특가·세일',
      bg: '#e01b33', bgAlt: '#b3111f', ink: '#ffffff', sub: '#ffd9de',
      accent: '#ffd84d', accentInk: '#2b0900', cta: '#ffffff', ctaInk: '#c4111f',
      panel: 'rgba(255,255,255,0.14)', panelInk: '#ffffff', line: 'rgba(255,255,255,0.28)', glow: 0.16
    },
    {
      id: 'emerald', name: '에메랄드', tag: '절약·건강',
      bg: '#073a2c', bgAlt: '#0c5642', ink: '#f4fff9', sub: '#a9dcc8',
      accent: '#3ddc97', accentInk: '#03251a', cta: '#3ddc97', ctaInk: '#03251a',
      panel: 'rgba(255,255,255,0.10)', panelInk: '#f4fff9', line: 'rgba(255,255,255,0.22)', glow: 0.15
    },
    {
      id: 'navy', name: '네이비', tag: '금융·리포트',
      bg: '#0a1a31', bgAlt: '#122c4e', ink: '#ffffff', sub: '#a8bdd8',
      accent: '#5b8def', accentInk: '#04101f', cta: '#ffffff', ctaInk: '#0a1a31',
      panel: 'rgba(255,255,255,0.09)', panelInk: '#ffffff', line: 'rgba(255,255,255,0.20)', glow: 0.14
    },
    {
      id: 'pastel', name: '파스텔', tag: '라이프·뷰티',
      bg: '#fbf7ff', bgAlt: '#e9f4ff', ink: '#2a2040', sub: '#6b6380',
      accent: '#8b5cf6', accentInk: '#ffffff', cta: '#8b5cf6', ctaInk: '#ffffff',
      panel: '#ffffff', panelInk: '#2a2040', line: 'rgba(42,32,64,0.12)', glow: 0.12
    }
  ];

  var THEME_MAP = {};
  THEMES.forEach(function (t) { THEME_MAP[t.id] = t; });

  /* ---------------------------------------------------------------- 규격 */

  var FORMATS = [
    {
      id: 'insta', name: '인스타 카드뉴스', short: '1:1', dims: '1080 × 1080',
      w: 1080, h: 1080, maxTitleLines: 3, maxSubLines: 2, slot: true
    },
    {
      id: 'thumb', name: '블로그·유튜브 썸네일', short: '16:9', dims: '1280 × 720',
      w: 1280, h: 720, maxTitleLines: 2, maxSubLines: 1, slot: true
    },
    {
      id: 'shop', name: '쇼핑몰 상세', short: '1:1', dims: '1000 × 1000',
      w: 1000, h: 1000, maxTitleLines: 3, maxSubLines: 2, slot: true
    },
    {
      id: 'shopBanner', name: '쇼핑몰 배너', short: '43:20', dims: '860 × 400',
      w: 860, h: 400, maxTitleLines: 2, maxSubLines: 1, slot: false
    },
    {
      id: 'og', name: '링크 공유 OG 카드', short: '1.91:1', dims: '1200 × 630',
      w: 1200, h: 630, maxTitleLines: 2, maxSubLines: 1, slot: true
    }
  ];

  var FORMAT_MAP = {};
  FORMATS.forEach(function (f) { FORMAT_MAP[f.id] = f; });

  /* 동시에 렌더하는 4칸. 쇼핑몰 칸은 상세(1000×1000) ↔ 배너(860×400) 전환 */
  var SLOTS = [
    { id: 'insta', format: 'insta' },
    { id: 'thumb', format: 'thumb' },
    { id: 'shop', format: 'shop' },
    { id: 'og', format: 'og' }
  ];

  /* --------------------------------------------------------------- 레이아웃 */

  var LAYOUTS = [
    { id: 'number', name: '숫자 강조형', desc: '큰 숫자 하나로 끝내는 재테크·스펙 비교', fields: ['metric'] },
    { id: 'compare', name: 'Before / After', desc: '전후를 두 칸으로 갈라 보여주는 비교', fields: ['compare'] },
    { id: 'checklist', name: '체크리스트 3줄', desc: '핵심 3가지만 남기는 정보형', fields: ['checklist'] },
    { id: 'product', name: '특가·리뷰 인용', desc: '가격·할인·후기 인용을 한 장에', fields: ['product'] }
  ];

  var LAYOUT_MAP = {};
  LAYOUTS.forEach(function (l) { LAYOUT_MAP[l.id] = l; });

  /* ---------------------------------------------------------------- 기본값 */

  var DEFAULT_SPEC = {
    v: VERSION,
    layout: 'number',
    theme: 'dark-gold',
    title: '월세 세액공제, 이번 달에 챙기세요',
    subtitle: '총급여 5,500만원 이하면 연말정산에서 바로 돌려받습니다',
    badge: '2026 연말정산',
    cta: '3초 만에 계산하기',
    watermark: true,
    metric: { value: '최대 102만원', label: '연간 돌려받는 세금' },
    compare: { before: '월 45만원', after: '월 33만원', caption: '전세대출 이자 포함 기준' },
    checklist: { items: ['총급여 5,500만원 이하인지 확인', '계약서·주민등록등본 준비', '홈택스에서 3분 신고'] },
    product: { price: '9,900원', was: '29,000원', quote: '"정산 실수 3년치를 한 번에 잡았습니다."', rating: 4.8 }
  };

  var LIMITS = {
    title: 60, subtitle: 120, badge: 24, cta: 30,
    metricValue: 18, metricLabel: 40,
    compare: 24, compareCaption: 40,
    item: 44, price: 18, quote: 120
  };

  /* ------------------------------------------------------------------ 유틸 */

  function theme(id) {
    return THEME_MAP[id] || THEME_MAP['dark-gold'];
  }

  function format(id) {
    return FORMAT_MAP[id] || FORMAT_MAP['insta'];
  }

  function font(weight, size) {
    return (weight || 400) + ' ' + Math.round(size) + 'px ' + FONT_STACK;
  }

  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) return lo;
    return Math.min(hi, Math.max(lo, n));
  }

  function toChars(str) {
    return Array.from(String(str == null ? '' : str));
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* 입력 문자열 정리: 공백 정규화 + 코드포인트 단위 자르기 */
  function cleanText(value, max) {
    var s = String(value == null ? '' : value).replace(/\s+/g, ' ').trim();
    if (!max) return s;
    return toChars(s).slice(0, max).join('');
  }

  /* 다운로드 파일명 — 경로 문자·제어문자 제거, 점/하이픈만 남은 이름은 대체 */
  function safeFileName(text, fallback) {
    var s = String(text == null ? '' : text)
      .replace(/[\u0000-\u001f\u007f]/g, '')
      .replace(/[\\/:*?"<>|#%&{}$!'@`+=~^[\],]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/\.{2,}/g, '.')
      .replace(/^[.\-\s]+/, '')
      .replace(/[.\-\s]+$/, '');
    s = toChars(s).slice(0, 48).join('');
    return s || (fallback || 'card');
  }

  function fileName(spec, fmt) {
    var base = safeFileName(spec && spec.title, 'card');
    var id = fmt && fmt.id ? fmt.id : 'insta';
    return base + '-' + id + '.png';
  }

  /* ------------------------------------------------------------- 텍스트 폭 */

  /* Canvas 없이 쓰는 근사 측정 (테스트·레이아웃 검증용) */
  function approxMeasure(text, fontSize, weight) {
    var s = String(text == null ? '' : text);
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var code = s.codePointAt(i);
      var ch = s.charAt(i);
      if (code >= 0xac00 && code <= 0xd7a3) w += 1.0;
      else if (code < 0x80) w += (/[A-Z0-9]/.test(ch) ? 0.62 : 0.53);
      else if (code >= 0x1100 && code <= 0x11ff) w += 1.0;
      else w += 0.95;
      if (code > 0xffff) i++;
    }
    return w * (fontSize || 0) * ((weight || 400) >= 700 ? 1.02 : 1);
  }

  /* 문단 단위 줄바꿈. 공백에서 우선 끊고, 한 단어가 폭을 넘으면 글자 단위로 자른다. */
  function wrapText(text, maxWidth, measure) {
    var out = [];
    if (text == null) return out;
    var src = String(text).replace(/\r\n?/g, '\n');
    if (!src) return out;
    var width = Math.max(1, maxWidth);
    var paragraphs = src.split('\n');
    for (var p = 0; p < paragraphs.length; p++) {
      var words = paragraphs[p].split(/\s+/).filter(function (w) { return w.length > 0; });
      if (!words.length) { out.push(''); continue; }
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var word = words[i];
        if (!line) {
          if (measure(word) <= width) { line = word; continue; }
        } else {
          var joined = line + ' ' + word;
          if (measure(joined) <= width) { line = joined; continue; }
          out.push(line);
          line = '';
          if (measure(word) <= width) { line = word; continue; }
        }
        /* 단어가 한 줄 폭보다 길다 → 글자 단위로 채운다 */
        var buf = '';
        var chars = toChars(word);
        for (var c = 0; c < chars.length; c++) {
          var ch = chars[c];
          if (buf && measure(buf + ch) > width) { out.push(buf); buf = ch; }
          else buf += ch;
        }
        line = buf;
      }
      if (line) out.push(line);
    }
    return out;
  }

  function ellipsize(text, maxWidth, measure, ellipsis) {
    var s = String(text == null ? '' : text);
    var e = ellipsis == null ? '…' : ellipsis;
    var width = Math.max(1, maxWidth);
    if (measure(s) <= width) return s;
    if (measure(e) > width) return '';
    var chars = toChars(s);
    var lo = 0;
    var hi = chars.length;
    while (lo < hi) {
      var mid = Math.ceil((lo + hi) / 2);
      var cand = chars.slice(0, mid).join('').replace(/\s+$/, '') + e;
      if (measure(cand) <= width) lo = mid; else hi = mid - 1;
    }
    return chars.slice(0, lo).join('').replace(/\s+$/, '') + e;
  }

  /* 줄 수 제한 — 넘치면 마지막 줄을 말줄임 처리 */
  function clampLines(lines, maxLines, measure, maxWidth) {
    var max = Math.max(1, Math.floor(maxLines || 1));
    var src = (lines || []).slice();
    if (src.length <= max) return { lines: src, clipped: false };
    var kept = src.slice(0, max);
    var last = kept[max - 1].replace(/\s+$/, '');
    kept[max - 1] = ellipsize(last + '…', maxWidth, measure);
    return { lines: kept, clipped: true };
  }

  /* 폭·줄 수에 맞는 최대 글자 크기 찾기 */
  function fitFontSize(text, maxWidth, maxLines, startSize, minSize, weight, measure) {
    var size = Math.max(minSize, Math.round(startSize));
    for (var guard = 0; guard < 40 && size >= minSize; guard++) {
      var m = function (t) { return measure(t, size, weight); };
      var lines = wrapText(text, maxWidth, m);
      var clamped = clampLines(lines, maxLines, m, maxWidth);
      var fits = lines.length <= maxLines && clamped.lines.every(function (l) { return m(l) <= maxWidth; });
      if (fits) return { fontSize: size, lines: clamped.lines };
      size = Math.max(minSize, size - Math.max(1, Math.round(size * 0.06)));
      if (size === minSize) {
        var mMin = function (t) { return measure(t, minSize, weight); };
        var minClamped = clampLines(wrapText(text, maxWidth, mMin), maxLines, mMin, maxWidth);
        return { fontSize: minSize, lines: minClamped.lines };
      }
    }
    var mEnd = function (t) { return measure(t, minSize, weight); };
    var end = clampLines(wrapText(text, maxWidth, mEnd), maxLines, mEnd, maxWidth);
    return { fontSize: minSize, lines: end.lines };
  }

  /* ------------------------------------------------------------- 스펙 정규화 */

  function normalizeSpec(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var layout = LAYOUT_MAP[src.layout] ? src.layout : 'number';
    var th = THEME_MAP[src.theme] ? src.theme : 'dark-gold';
    var metric = src.metric || {};
    var compare = src.compare || {};
    var checklist = src.checklist || {};
    var product = src.product || {};
    var items = Array.isArray(checklist.items) ? checklist.items : [];
    var outItems = [];
    for (var i = 0; i < 3; i++) outItems.push(cleanText(items[i], LIMITS.item));

    return {
      v: VERSION,
      layout: layout,
      theme: th,
      title: cleanText(src.title, LIMITS.title),
      subtitle: cleanText(src.subtitle, LIMITS.subtitle),
      badge: cleanText(src.badge, LIMITS.badge),
      cta: cleanText(src.cta, LIMITS.cta),
      watermark: src.watermark !== false,
      metric: {
        value: cleanText(metric.value, LIMITS.metricValue),
        label: cleanText(metric.label, LIMITS.metricLabel)
      },
      compare: {
        before: cleanText(compare.before, LIMITS.compare),
        after: cleanText(compare.after, LIMITS.compare),
        caption: cleanText(compare.caption, LIMITS.compareCaption)
      },
      checklist: { items: outItems },
      product: {
        price: cleanText(product.price, LIMITS.price),
        was: cleanText(product.was, LIMITS.price),
        quote: cleanText(product.quote, LIMITS.quote),
        rating: Math.round(clamp(product.rating, 0, 5) * 10) / 10
      }
    };
  }

  /* ------------------------------------------------------------ 링크 공유 */

  function b64encode(str) {
    if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
      var bytes = new TextEncoder().encode(str);
      var bin = '';
      for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      return btoa(bin);
    }
    if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf8').toString('base64');
    throw new Error('base64 unavailable');
  }

  function b64decode(b64) {
    var bin;
    if (typeof atob === 'function') bin = atob(b64);
    else if (typeof Buffer !== 'undefined') bin = Buffer.from(b64, 'base64').toString('binary');
    else throw new Error('base64 unavailable');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    if (typeof TextDecoder !== 'undefined') return new TextDecoder().decode(bytes);
    return Buffer.from(bytes).toString('utf8');
  }

  function encodeSpec(spec) {
    var payload = JSON.stringify(normalizeSpec(spec));
    return b64encode(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decodeSpec(token) {
    if (!token) return null;
    try {
      var b64 = String(token).replace(/-/g, '+').replace(/_/g, '/');
      while (b64.length % 4) b64 += '=';
      var obj = JSON.parse(b64decode(b64));
      if (!obj || obj.v !== VERSION) return null;
      return normalizeSpec(obj);
    } catch (e) {
      return null;
    }
  }

  /* ------------------------------------------------------------------ ZIP */

  var CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    var table = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    CRC_TABLE = table;
    return table;
  }

  function crc32(bytes) {
    var table = crcTable();
    var crc = 0xffffffff;
    for (var i = 0; i < bytes.length; i++) crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xff];
    return (crc ^ 0xffffffff) >>> 0;
  }

  function utf8Bytes(str) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(str);
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function dosStamp(date) {
    var d = date instanceof Date && !isNaN(date.getTime()) ? date : new Date();
    var time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    var day = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    return { time: time & 0xffff, date: day & 0xffff };
  }

  /* 무압축(store) ZIP — 외부 라이브러리 없이 PNG 4장을 한 파일로 */
  function zipStore(files, when) {
    var list = (files || []).map(function (f) {
      var data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data || []);
      return { name: utf8Bytes(String(f.name || 'file')), data: data, crc: crc32(data) };
    });
    var stamp = dosStamp(when);
    var locals = [];
    var centrals = [];
    var offset = 0;

    function header(size) { return new Uint8Array(size); }
    function w16(buf, at, v) { buf[at] = v & 0xff; buf[at + 1] = (v >>> 8) & 0xff; }
    function w32(buf, at, v) {
      buf[at] = v & 0xff; buf[at + 1] = (v >>> 8) & 0xff;
      buf[at + 2] = (v >>> 16) & 0xff; buf[at + 3] = (v >>> 24) & 0xff;
    }

    list.forEach(function (f) {
      var local = header(30);
      w32(local, 0, 0x04034b50);
      w16(local, 4, 20);
      w16(local, 6, 0x0800);
      w16(local, 8, 0);
      w16(local, 10, stamp.time);
      w16(local, 12, stamp.date);
      w32(local, 14, f.crc);
      w32(local, 18, f.data.length);
      w32(local, 22, f.data.length);
      w16(local, 26, f.name.length);
      w16(local, 28, 0);
      locals.push(local, f.name, f.data);

      var central = header(46);
      w32(central, 0, 0x02014b50);
      w16(central, 4, 20);
      w16(central, 6, 20);
      w16(central, 8, 0x0800);
      w16(central, 10, 0);
      w16(central, 12, stamp.time);
      w16(central, 14, stamp.date);
      w32(central, 16, f.crc);
      w32(central, 20, f.data.length);
      w32(central, 24, f.data.length);
      w16(central, 28, f.name.length);
      w16(central, 30, 0);
      w16(central, 32, 0);
      w16(central, 34, 0);
      w16(central, 36, 0);
      w32(central, 38, 0);
      w32(central, 42, offset);
      centrals.push(central, f.name);

      offset += 30 + f.name.length + f.data.length;
    });

    var centralSize = centrals.reduce(function (n, part) { return n + part.length; }, 0);
    var end = header(22);
    w32(end, 0, 0x06054b50);
    w16(end, 4, 0);
    w16(end, 6, 0);
    w16(end, 8, list.length);
    w16(end, 10, list.length);
    w32(end, 12, centralSize);
    w32(end, 16, offset);
    w16(end, 20, 0);

    var parts = locals.concat(centrals, [end]);
    var total = parts.reduce(function (n, part) { return n + part.length; }, 0);
    var out = new Uint8Array(total);
    var at = 0;
    parts.forEach(function (part) { out.set(part, at); at += part.length; });
    return out;
  }

  function dataUrlToBytes(dataUrl) {
    var s = String(dataUrl || '');
    var idx = s.indexOf(',');
    if (idx < 0) return new Uint8Array(0);
    var bin = typeof atob === 'function'
      ? atob(s.slice(idx + 1))
      : Buffer.from(s.slice(idx + 1), 'base64').toString('binary');
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  /* ------------------------------------------------------------ 레이아웃 계산 */

  function outOfBounds(box, W, H) {
    return !isFinite(box.x) || !isFinite(box.y) || !isFinite(box.w) || !isFinite(box.h) ||
      box.w <= 0 || box.h <= 0 ||
      box.x < -0.5 || box.y < -0.5 || box.x + box.w > W + 0.5 || box.y + box.h > H + 0.5;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.lineTo(x + w - radius, y);
    ctx.arcTo(x + w, y, x + w, y + radius, radius);
    ctx.lineTo(x + w, y + h - radius);
    ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius);
    ctx.lineTo(x + radius, y + h);
    ctx.arcTo(x, y + h, x, y + h - radius, radius);
    ctx.lineTo(x, y + radius);
    ctx.arcTo(x, y, x + radius, y, radius);
    ctx.closePath();
  }

  function buildLayout(spec, fmt, measure, k) {
    var W = fmt.w;
    var H = fmt.h;
    var short = Math.min(W, H);
    var wide = W / H >= 1.55;
    var compact = H <= 460;
    var m = Math.max(12, Math.round(short * (compact ? 0.065 : 0.078)));
    var boxes = [];
    var contentW = W - m * 2;

    var fs = {
      badge: Math.max(11, Math.round(short * (compact ? 0.036 : 0.029) * k)),
      title: Math.max(20, Math.round(short * (compact ? 0.092 : wide ? 0.098 : 0.084) * k)),
      sub: Math.max(12, Math.round(short * (compact ? 0.037 : wide ? 0.031 : 0.034) * k)),
      label: Math.max(11, Math.round(short * 0.034 * k)),
      body: Math.max(20, Math.round(short * (compact ? 0.185 : 0.19) * k)),
      cta: Math.max(12, Math.round(short * 0.034 * k)),
      mark: Math.max(10, Math.round(short * 0.021 * k))
    };

    var L = {
      formatId: fmt.id, W: W, H: H, margin: m, contentW: contentW, scale: k,
      boxes: boxes, overflow: false, compact: compact, wide: wide, fs: fs
    };

    var y = m;

    /* 뱃지 */
    if (spec.badge) {
      var bw = Math.min(contentW, Math.round(measure(spec.badge, fs.badge, 700) + fs.badge * 2.9));
      var bh = Math.round(fs.badge * 2.05);
      L.badge = { x: m, y: y, w: bw, h: bh, fontSize: fs.badge, text: spec.badge };
      boxes.push({ x: m, y: y, w: bw, h: bh });
      y += bh + Math.round(fs.badge * 0.95);
    } else {
      L.badge = null;
    }

    /* 제목 (비어 있으면 안내 문구) */
    var titleText = spec.title || '제목을 입력하세요';
    var tMeasure = function (t) { return measure(t, fs.title, 800); };
    var tWrap = wrapText(titleText, contentW, tMeasure);
    var tClamped = clampLines(tWrap, fmt.maxTitleLines, tMeasure, contentW);
    var tLineH = Math.round(fs.title * 1.14);
    L.title = {
      x: m, y: y, w: contentW, h: tClamped.lines.length * tLineH,
      fontSize: fs.title, lineHeight: tLineH, lines: tClamped.lines, clipped: tClamped.clipped
    };
    boxes.push({ x: m, y: y, w: contentW, h: L.title.h });
    y += L.title.h + Math.round(fs.title * 0.32);

    /* 부제 */
    if (spec.subtitle) {
      var sMeasure = function (t) { return measure(t, fs.sub, 500); };
      var sRaw = wrapText(spec.subtitle, contentW, sMeasure);
      var sLines = clampLines(sRaw, fmt.maxSubLines, sMeasure, contentW);
      var sLineH = Math.round(fs.sub * 1.46);
      L.subtitle = {
        x: m, y: y, w: contentW, h: sLines.lines.length * sLineH,
        fontSize: fs.sub, lineHeight: sLineH, lines: sLines.lines, clipped: sLines.clipped
      };
      boxes.push({ x: m, y: y, w: contentW, h: L.subtitle.h });
      y += L.subtitle.h + Math.round(fs.sub * 0.6);
    } else {
      L.subtitle = null;
    }

    /* CTA — 하단 고정, 워터마크 자리 확보 */
    var ctaText = spec.cta || '자세히 보기';
    var ctaW = Math.min(contentW, Math.round(measure(ctaText, fs.cta, 800) + fs.cta * 2.9));
    var ctaH = Math.round(fs.cta * 2.3);
    var markSpace = Math.round(fs.mark * 2.0);
    var ctaY = H - m - markSpace - ctaH;
    L.cta = { x: m, y: ctaY, w: ctaW, h: ctaH, fontSize: fs.cta, text: ctaText };
    boxes.push({ x: m, y: ctaY, w: ctaW, h: ctaH });

    L.watermark = spec.watermark === false ? null : {
      x: W - m, y: H - Math.round(fs.mark * 0.8), fontSize: fs.mark,
      text: '카드공방 · 무료 플랜', align: 'right'
    };

    /* 본문 영역 */
    var bodyTop = y + Math.round(short * (compact ? 0.018 : 0.03));
    var bodyBottom = ctaY - Math.round(short * (compact ? 0.022 : 0.035));
    var bodyH = bodyBottom - bodyTop;
    L.bodyTop = bodyTop;
    L.bodyBottom = bodyBottom;
    L.bodyH = bodyH;

    if (bodyH <= Math.round(short * 0.05)) {
      L.body = { kind: spec.layout, skipped: true };
      L.overflow = true;
      return L;
    }

    var bodyStart = boxes.length;
    L.body = buildBody(spec, fmt, L, measure, bodyTop, bodyH, boxes);
    L.bodyBoxes = boxes.slice(bodyStart);

    var outOfCanvas = boxes.some(function (b) { return outOfBounds(b, W, H); });
    var outOfBody = L.bodyBoxes.some(function (b) {
      return b.y < bodyTop - 0.5 || b.y + b.h > bodyBottom + 0.5;
    });
    L.overflow = outOfCanvas || outOfBody;
    return L;
  }

  function buildBody(spec, fmt, L, measure, bodyTop, bodyH, boxes) {
    var short = Math.min(L.W, L.H);
    var contentW = L.contentW;
    var m = L.margin;
    var fs = L.fs;
    var pad = Math.round(short * 0.028);
    var gap = Math.round(short * (L.compact ? 0.022 : 0.032));
    var body;

    if (spec.layout === 'compare') {
      var colGap = Math.round(short * 0.028);
      var colW = Math.floor((contentW - colGap) / 2);
      var captionFs = Math.max(11, Math.round(fs.label * 0.85));
      var capH = spec.compare.caption ? Math.round(captionFs * 1.95) : 0;
      var panelH = Math.round(bodyH - capH);
      var beforeText = spec.compare.before || '이전 (Before)';
      var afterText = spec.compare.after || '이후 (After)';
      var cPad = Math.max(10, Math.round(Math.min(short * 0.026, panelH * 0.14)));
      var labelFs = Math.max(10, Math.round(fs.label * 0.78));
      var labelH = Math.round(labelFs * 1.7);
      var valueAreaH = Math.max(0, panelH - cPad * 2 - labelH);
      var innerColW = colW - cPad * 2;

      function fitCompare(text) {
        var startFs = Math.max(14, Math.round(Math.min(fs.body * 0.62, valueAreaH * 0.92)));
        var best = null;
        for (var i = 0; i < 60 && startFs >= 14; i++) {
          var fit = fitFontSize(text, innerColW, 2, startFs, 14, 800, measure);
          var lineH = Math.round(fit.fontSize * 1.12);
          if (fit.lines.length * lineH <= valueAreaH) {
            return { fontSize: fit.fontSize, lines: fit.lines, lineHeight: lineH };
          }
          best = { fontSize: fit.fontSize, lines: fit.lines, lineHeight: lineH };
          startFs = Math.max(14, fit.fontSize - Math.max(1, Math.round(fit.fontSize * 0.07)));
        }
        return best;
      }

      var vFit = fitCompare(beforeText);
      var aFit = fitCompare(afterText);
      var valueFs = Math.min(vFit.fontSize, aFit.fontSize);
      var valueLineH = Math.round(valueFs * 1.12);
      var panel = { y: bodyTop, h: Math.max(cPad * 2 + labelH + valueLineH, panelH) };
      var left = { x: m, y: panel.y, w: colW, h: panel.h };
      var right = { x: m + colW + colGap, y: panel.y, w: colW, h: panel.h };
      boxes.push(left, right);

      var vs = Math.round(short * 0.075);
      var vsBox = {
        x: m + colW + colGap / 2 - vs / 2, y: panel.y + panel.h / 2 - vs / 2, w: vs, h: vs
      };
      boxes.push(vsBox);

      function fitLines(text) {
        var mFn = function (t) { return measure(t, valueFs, 800); };
        return clampLines(wrapText(text, innerColW, mFn), 2, mFn, innerColW).lines;
      }

      body = {
        kind: 'compare',
        left: left, right: right, vs: vsBox, panelH: panel.h,
        valueFontSize: valueFs,
        valueLineHeight: valueLineH,
        valueTop: panel.y + panel.h - cPad - Math.max(vFit.lines.length, aFit.lines.length) * valueLineH,
        beforeLines: fitLines(beforeText),
        afterLines: fitLines(afterText),
        labelFontSize: labelFs,
        beforeLabel: 'BEFORE', afterLabel: 'AFTER',
        caption: spec.compare.caption,
        captionY: panel.y + panel.h + Math.round(captionFs * 0.45),
        captionFontSize: captionFs,
        pad: cPad
      };
      if (spec.compare.caption) {
        boxes.push({ x: m, y: body.captionY, w: contentW, h: Math.round(captionFs * 1.4) });
      }
      return body;
    }

    if (spec.layout === 'checklist') {
      var items = (spec.checklist.items || []).filter(function (t) { return t; });
      if (!items.length) items = ['항목을 입력하세요'];
      var rowGap = Math.round(short * (L.compact ? 0.014 : 0.022));
      var rowH = Math.floor((bodyH - rowGap * (items.length - 1)) / items.length);
      rowH = Math.min(rowH, Math.round(short * 0.17));
      var itemFs = Math.max(12, Math.min(Math.round(rowH * 0.52), Math.round(short * 0.052)));
      var dot = Math.round(rowH * 0.46);
      var textX = m + dot + Math.round(dot * 0.55);
      var textW = contentW - dot - Math.round(dot * 0.55);
      var startY = bodyTop;
      var rows = items.map(function (text, i) {
        var row = { x: m, y: startY + i * (rowH + rowGap), w: contentW, h: rowH };
        boxes.push(row);
        var lineFit = clampLines(wrapText(text, textW, function (t) { return measure(t, itemFs, 600); }), 2,
          function (t) { return measure(t, itemFs, 600); }, textW);
        boxes.push({ x: textX, y: row.y, w: textW, h: row.h });
        return { row: row, text: lineFit.lines, textX: textX, textW: textW };
      });
      return {
        kind: 'checklist', rows: rows, rowH: rowH, dot: dot,
        fontSize: itemFs, lineHeight: Math.round(itemFs * 1.32), gap: rowGap
      };
    }

    if (spec.layout === 'product') {
      var priceText = spec.product.price || '가격 입력';
      var ratingFs = Math.max(11, Math.round(fs.label * 1.05));
      var quote = spec.product.quote || '';
      var sideBySide = L.wide && bodyH >= Math.round(short * 0.17);
      var colGap = Math.round(short * 0.03);

      if (sideBySide) {
        /* 가로형(썸네일·OG·배너): 왼쪽 가격 / 오른쪽 후기 패널 */
        var priceW = Math.round(contentW * 0.46);
        var quoteW = contentW - priceW - colGap;
        var ratingH = spec.product.rating > 0 ? Math.round(ratingFs * 1.9) : 0;
        var priceTry = Math.max(16, Math.min(Math.round(fs.body * 0.8), Math.round(bodyH * 0.7)));
        var pFit = null;
        for (var pTry = 0; pTry < 60; pTry++) {
          var cand = fitFontSize(priceText, priceW, 2, priceTry, 16, 800, measure);
          var candLineH = Math.round(cand.fontSize * 1.16);
          var candPriceH = cand.lines.length * candLineH;
          var candWasH = spec.product.was ? Math.round(cand.fontSize * 0.30 * 1.9) : 0;
          pFit = { fit: cand, lineH: candLineH, priceH: candPriceH, wasH: candWasH };
          if (candPriceH + (candWasH ? candWasH + Math.round(short * 0.008) : 0) + (ratingH ? ratingH + Math.round(short * 0.008) : 0) <= bodyH) break;
          if (cand.fontSize <= 16) break;
          priceTry = Math.max(16, cand.fontSize - Math.max(1, Math.round(cand.fontSize * 0.07)));
        }
        var priceBlockH = pFit.priceH;
        boxes.push({ x: m, y: bodyTop, w: priceW, h: priceBlockH });

        var yAfter = bodyTop + priceBlockH + Math.round(short * 0.016);
        var wasFs = Math.max(11, Math.round(pFit.fit.fontSize * 0.30));
        var wasBox = null;
        if (spec.product.was) {
          var wasW = Math.min(priceW, Math.round(measure(spec.product.was, wasFs, 500) + wasFs * 0.6));
          wasBox = { x: m, y: yAfter, w: wasW, h: Math.round(wasFs * 1.5), fontSize: wasFs, text: spec.product.was };
          boxes.push(wasBox);
          yAfter += Math.round(wasFs * 1.9);
        }
        var ratingBox = null;
        if (spec.product.rating > 0 && yAfter + ratingH <= bodyTop + bodyH + 0.5) {
          var rW = Math.min(priceW, Math.round(ratingFs * 6.2));
          ratingBox = { x: m, y: yAfter, w: rW, h: ratingH, fontSize: ratingFs, value: spec.product.rating };
          boxes.push(ratingBox);
        }

        var qPad = Math.max(10, Math.min(Math.round(short * 0.026), Math.round(bodyH * 0.2)));
        var qInnerW = quoteW - qPad * 2;
        var qLines = [];
        var qFs = Math.min(Math.round(fs.sub * 1.55), Math.round(bodyH * 0.46));
        if (quote && qInnerW > 20) {
          var qFit = fitFontSize(quote, qInnerW, 3, qFs, 11, 500, measure);
          qFs = qFit.fontSize;
          qLines = qFit.lines;
        }
        var quoteBox = { x: m + priceW + colGap, y: bodyTop, w: quoteW, h: bodyH, fontSize: qFs, lines: qLines, pad: qPad };
        boxes.push({ x: quoteBox.x, y: quoteBox.y, w: quoteBox.w, h: quoteBox.h });

        return {
          kind: 'product', side: true,
          price: { x: m, y: bodyTop, w: priceW, fontSize: pFit.fit.fontSize, lineHeight: pFit.lineH, lines: pFit.fit.lines },
          was: wasBox, rating: ratingBox, quote: quoteBox, pad: qPad
        };
      }

      /* 세로형(정사각): 가격 → 후기 패널 */
      var stackFs = Math.min(Math.round(fs.body * 0.8), Math.round(bodyH * 0.45));
      var sFit = fitFontSize(priceText, Math.round(contentW * 0.72), 1, stackFs, 14, 800, measure);
      var sPriceH = Math.round(sFit.fontSize * 1.16);
      boxes.push({ x: m, y: bodyTop, w: contentW, h: sPriceH });

      var sWasFs = Math.max(12, Math.round(sFit.fontSize * 0.34));
      var sWas = null;
      if (spec.product.was) {
        var sWasW = Math.min(Math.round(contentW * 0.26), Math.round(measure(spec.product.was, sWasFs, 500) + sWasFs * 0.6));
        sWas = { x: m + Math.round(measure(sFit.lines[0] || priceText, sFit.fontSize, 800)) + Math.round(sWasFs * 0.6), y: bodyTop + Math.round(sFit.fontSize * 0.5), w: sWasW, h: Math.round(sWasFs * 1.5), fontSize: sWasFs, text: spec.product.was };
        boxes.push(sWas);
      }
      var sRating = null;
      if (spec.product.rating > 0) {
        var srW = Math.round(ratingFs * 6.2);
        sRating = { x: L.W - m - srW, y: bodyTop + Math.round(sFit.fontSize * 0.34), w: srW, h: Math.round(ratingFs * 1.8), fontSize: ratingFs, value: spec.product.rating };
        boxes.push(sRating);
      }

      var quoteTop = bodyTop + sPriceH + Math.round(short * 0.02);
      var quoteH2 = Math.max(0, L.bodyBottom - quoteTop);
      var pad2 = Math.max(10, Math.min(Math.round(short * 0.028), Math.round(quoteH2 * 0.24)));
      var innerW2 = contentW - pad2 * 2;
      var lines2 = [];
      var fs2 = Math.min(Math.round(fs.sub * 1.3), Math.round(quoteH2 * 0.34));
      if (quote && quoteH2 > pad2 * 2 + 16) {
        var qFit2 = fitFontSize(quote, innerW2, 4, fs2, 12, 500, measure);
        fs2 = qFit2.fontSize;
        lines2 = qFit2.lines;
      }
      var quoteBox2 = { x: m, y: quoteTop, w: contentW, h: quoteH2, fontSize: fs2, lines: lines2, pad: pad2 };
      if (lines2.length) boxes.push({ x: quoteBox2.x, y: quoteBox2.y, w: quoteBox2.w, h: quoteBox2.h });

      return {
        kind: 'product', side: false,
        price: { x: m, y: bodyTop, w: contentW, fontSize: sFit.fontSize, lineHeight: Math.round(sFit.fontSize * 1.16), lines: sFit.lines },
        was: sWas, rating: sRating, quote: quoteBox2, pad: pad2
      };
    }

    /* 기본: 숫자 강조형 */
    var value = spec.metric.value || '핵심 숫자';
    var label = spec.metric.label || '';
    var maxLinesValue = L.compact ? 1 : 2;
    var startSize = Math.max(18, Math.min(Math.round(fs.body * 1.02), Math.round(bodyH * 0.78)));
    var chosen = null;

    for (var attempt = 0; attempt < 80 && startSize >= 18; attempt++) {
      var vFsTry = startSize;
      var vm = function (t) { return measure(t, vFsTry, 800); };
      var vLines = clampLines(wrapText(value, contentW, vm), maxLinesValue, vm, contentW).lines;
      var lFsTry = Math.max(12, Math.round(vFsTry * 0.24));
      var lm = function (t) { return measure(t, lFsTry, 600); };
      var lLines = label ? clampLines(wrapText(label, contentW, lm), 2, lm, contentW).lines : [];
      var vLineHTry = Math.round(vFsTry * 1.12);
      var lLineHTry = Math.round(lFsTry * 1.4);
      var blockHTry = vLines.length * vLineHTry + (lLines.length ? Math.round(lFsTry * 0.5) + lLines.length * lLineHTry : 0);
      chosen = { fontSize: vFsTry, lines: vLines, lineHeight: vLineHTry, labelFs: lFsTry, labelLines: lLines, labelLineHeight: lLineHTry, blockH: blockHTry };
      if (blockHTry <= bodyH) break;
      startSize = Math.max(18, vFsTry - Math.max(1, Math.round(vFsTry * 0.06)));
    }

    var blockH = Math.min(chosen.blockH, bodyH);
    var top = bodyTop + Math.max(0, Math.round((bodyH - chosen.blockH) / 2));

    boxes.push({ x: m, y: top, w: contentW, h: Math.min(chosen.lines.length * chosen.lineHeight, blockH) });
    var labelY = top + chosen.lines.length * chosen.lineHeight + (chosen.labelLines.length ? Math.round(chosen.labelFs * 0.5) : 0);
    if (chosen.labelLines.length) {
      boxes.push({ x: m, y: labelY, w: contentW, h: chosen.labelLines.length * chosen.labelLineHeight });
    }

    return {
      kind: 'number',
      value: { x: m, y: top, w: contentW, fontSize: chosen.fontSize, lineHeight: chosen.lineHeight, lines: chosen.lines },
      label: { x: m, y: labelY, w: contentW, fontSize: chosen.labelFs, lineHeight: chosen.labelLineHeight, lines: chosen.labelLines }
    };
  }

  function computeLayout(spec, fmt, measure) {
    var m = measure || approxMeasure;
    var f = typeof fmt === 'string' ? format(fmt) : fmt;
    var scales = [1, 0.95, 0.9, 0.85, 0.8, 0.75, 0.7, 0.65];
    var last = null;
    for (var i = 0; i < scales.length; i++) {
      last = buildLayout(spec, f, m, scales[i]);
      if (!last.overflow) return last;
    }
    last.overflow = true;
    return last;
  }

  /* ------------------------------------------------------------------ 렌더 */

  function drawBackground(ctx, th, W, H) {
    if (th.bgAlt) {
      var g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, th.bg);
      g.addColorStop(1, th.bgAlt);
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = th.bg;
    }
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = th.glow;
    ctx.fillStyle = th.accent;
    ctx.beginPath();
    ctx.arc(W * 1.04, -H * 0.16, Math.min(W, H) * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawBadge(ctx, L, th) {
    var b = L.badge;
    if (!b) return;
    ctx.fillStyle = th.accent;
    roundRectPath(ctx, b.x, b.y, b.w, b.h, b.h / 2);
    ctx.fill();

    ctx.fillStyle = th.accentInk;
    ctx.font = font(700, b.fontSize);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, b.x + b.fontSize * 1.34, b.y + b.h / 2 + b.fontSize * 0.02);

    ctx.beginPath();
    ctx.fillStyle = th.accentInk;
    ctx.globalAlpha = 0.55;
    ctx.arc(b.x + b.fontSize * 0.72, b.y + b.h / 2, b.fontSize * 0.17, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawTitle(ctx, L, th) {
    var t = L.title;
    ctx.fillStyle = th.ink;
    ctx.font = font(800, t.fontSize);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    t.lines.forEach(function (line, i) {
      ctx.fillText(line, t.x, t.y + i * t.lineHeight + Math.round(t.fontSize * 0.06));
    });
  }

  function drawSubtitle(ctx, L, th) {
    var s = L.subtitle;
    if (!s) return;
    ctx.fillStyle = th.sub;
    ctx.font = font(500, s.fontSize);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    s.lines.forEach(function (line, i) {
      ctx.fillText(line, s.x, s.y + i * s.lineHeight + Math.round(s.fontSize * 0.08));
    });
  }

  function drawCta(ctx, L, th) {
    var c = L.cta;
    ctx.fillStyle = th.cta;
    roundRectPath(ctx, c.x, c.y, c.w, c.h, c.h / 2);
    ctx.fill();

    ctx.fillStyle = th.ctaInk;
    ctx.font = font(800, c.fontSize);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.text, c.x + c.w / 2, c.y + c.h / 2 + c.fontSize * 0.03);
  }

  function drawWatermark(ctx, L, th) {
    if (!L.watermark) return;
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = th.sub;
    ctx.font = font(500, L.watermark.fontSize);
    ctx.textAlign = 'right';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(L.watermark.text, L.watermark.x, L.watermark.y);
    ctx.restore();
  }

  function drawNumberBody(ctx, L, th) {
    var b = L.body;
    ctx.fillStyle = th.accent;
    ctx.font = font(800, b.value.fontSize);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    b.value.lines.forEach(function (line, i) {
      ctx.fillText(line, b.value.x, b.value.y + i * b.value.lineHeight);
    });

    if (b.label.lines.length) {
      ctx.fillStyle = th.sub;
      ctx.font = font(600, b.label.fontSize);
      b.label.lines.forEach(function (line, i) {
        ctx.fillText(line, b.label.x, b.label.y + i * b.label.lineHeight);
      });
    }
  }

  function comparePanel(ctx, box, th, pad, labelFs, label, valueLines, valueFs, valueTop, lineH) {
    ctx.fillStyle = th.panel;
    roundRectPath(ctx, box.x, box.y, box.w, box.h, Math.min(box.w, box.h) * 0.08);
    ctx.fill();
    ctx.strokeStyle = th.line;
    ctx.lineWidth = Math.max(1, Math.round(box.w * 0.003));
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillStyle = th.sub;
    ctx.font = font(700, labelFs);
    ctx.fillText(label, box.x + pad, box.y + pad);

    ctx.fillStyle = th.ink;
    ctx.font = font(800, valueFs);
    valueLines.forEach(function (line, i) {
      ctx.fillText(line, box.x + pad, valueTop + i * lineH);
    });
  }

  function drawCompareBody(ctx, L, th) {
    var b = L.body;
    comparePanel(ctx, b.left, th, b.pad, b.labelFontSize, b.beforeLabel, b.beforeLines, b.valueFontSize, b.valueTop, b.valueLineHeight);
    comparePanel(ctx, b.right, th, b.pad, b.labelFontSize, b.afterLabel, b.afterLines, b.valueFontSize, b.valueTop, b.valueLineHeight);

    ctx.fillStyle = th.accent;
    ctx.beginPath();
    ctx.arc(b.vs.x + b.vs.w / 2, b.vs.y + b.vs.h / 2, b.vs.w / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = th.accentInk;
    ctx.font = font(800, Math.round(b.vs.w * 0.42));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('VS', b.vs.x + b.vs.w / 2, b.vs.y + b.vs.h / 2 + 1);

    if (b.caption) {
      ctx.fillStyle = th.sub;
      ctx.font = font(500, b.captionFontSize);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(b.caption, L.margin, b.captionY);
    }
  }

  function drawChecklistBody(ctx, L, th) {
    var b = L.body;
    b.rows.forEach(function (row, idx) {
      var y = row.row.y + row.row.h / 2;
      ctx.fillStyle = th.accent;
      ctx.beginPath();
      ctx.arc(row.row.x + b.dot / 2, y, b.dot / 2, 0, Math.PI * 2);
      ctx.fill();

      var cx = row.row.x + b.dot / 2;
      ctx.strokeStyle = th.accentInk;
      ctx.lineWidth = Math.max(1.5, b.dot * 0.12);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - b.dot * 0.18, y);
      ctx.lineTo(cx - b.dot * 0.03, y + b.dot * 0.16);
      ctx.lineTo(cx + b.dot * 0.2, y - b.dot * 0.17);
      ctx.stroke();

      ctx.fillStyle = th.panelInk;
      ctx.font = font(600, b.fontSize);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      var lines = row.text;
      if (lines.length > 1) {
        row.text.forEach(function (line, i) {
          ctx.fillText(line, row.textX, y + (i - (lines.length - 1) / 2) * b.lineHeight);
        });
      } else {
        ctx.fillText(lines[0] || '', row.textX, y + 1);
      }

      if (idx < b.rows.length - 1) {
        ctx.strokeStyle = th.line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(L.margin, row.row.y + row.row.h + b.gap / 2);
        ctx.lineTo(L.margin + L.contentW, row.row.y + row.row.h + b.gap / 2);
        ctx.stroke();
      }
    });
  }

  function drawProductBody(ctx, L, th) {
    var b = L.body;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';

    ctx.fillStyle = th.accent;
    ctx.font = font(800, b.price.fontSize);
    b.price.lines.forEach(function (line, i) {
      ctx.fillText(line, b.price.x, b.price.y + i * b.price.lineHeight);
    });

    if (b.was) {
      ctx.fillStyle = th.sub;
      ctx.font = font(500, b.was.fontSize);
      ctx.fillText(b.was.text, b.was.x, b.was.y);
      var wasW = ctx.measureText(b.was.text).width;
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = th.sub;
      ctx.lineWidth = Math.max(1, Math.round(b.was.fontSize * 0.06));
      ctx.beginPath();
      ctx.moveTo(b.was.x, b.was.y + b.was.fontSize * 0.66);
      ctx.lineTo(b.was.x + wasW, b.was.y + b.was.fontSize * 0.66);
      ctx.stroke();
      ctx.restore();
    }

    if (b.rating) {
      var full = Math.round(b.rating.value);
      var stars = '';
      for (var i = 0; i < 5; i++) stars += i < full ? '★' : '☆';
      ctx.fillStyle = th.accent;
      ctx.font = font(700, b.rating.fontSize);
      ctx.textAlign = 'left';
      ctx.fillText((b.rating.value ? b.rating.value + ' ' : '') + stars, b.rating.x, b.rating.y);
    }

    var q = b.quote;
    if (q.lines.length) {
      ctx.fillStyle = th.panel;
      roundRectPath(ctx, q.x, q.y, q.w, q.h, Math.min(q.w, q.h) * 0.09);
      ctx.fill();
      ctx.strokeStyle = th.line;
      ctx.lineWidth = Math.max(1, Math.round(q.w * 0.0025));
      ctx.stroke();

      ctx.fillStyle = th.panelInk;
      ctx.font = font(500, q.fontSize);
      ctx.textAlign = 'left';
      var lh = Math.round(q.fontSize * 1.42);
      var total = q.lines.length * lh;
      var startY = q.y + Math.max(q.pad, (q.h - total) / 2);
      q.lines.forEach(function (line, i) {
        ctx.fillText(line, q.x + q.pad, startY + i * lh);
      });
    }
  }

  function render(ctx, spec, fmt, layout) {
    var f = typeof fmt === 'string' ? format(fmt) : fmt;
    var L = layout || computeLayout(spec, f, function (t, size, weight) {
      ctx.font = font(weight, size);
      return ctx.measureText(t).width;
    });
    var th = theme(spec.theme);

    ctx.save();
    ctx.clearRect(0, 0, L.W, L.H);
    drawBackground(ctx, th, L.W, L.H);
    drawBadge(ctx, L, th);
    drawTitle(ctx, L, th);
    drawSubtitle(ctx, L, th);

    if (L.body && !L.body.skipped) {
      if (L.body.kind === 'compare') drawCompareBody(ctx, L, th);
      else if (L.body.kind === 'checklist') drawChecklistBody(ctx, L, th);
      else if (L.body.kind === 'product') drawProductBody(ctx, L, th);
      else drawNumberBody(ctx, L, th);
    }

    drawCta(ctx, L, th);
    drawWatermark(ctx, L, th);
    ctx.restore();
    return L;
  }

  /* Canvas에 그리기 (브라우저) */
  function paint(canvas, spec, fmt) {
    var f = typeof fmt === 'string' ? format(fmt) : fmt;
    var ctx = canvas.getContext('2d');
    canvas.width = f.w;
    canvas.height = f.h;
    var measure = function (t, size, weight) {
      ctx.font = font(weight, size);
      return ctx.measureText(t).width;
    };
    var layout = computeLayout(spec, f, measure);
    render(ctx, spec, f, layout);
    canvas.setAttribute('data-format', f.id);
    canvas.setAttribute('data-overflow', layout.overflow ? '1' : '0');
    return layout;
  }

  /* cssWidth 폭으로 축소해 미리보기 (원본 해상도 레이아웃 유지) */
  var probeCtx = null;
  function measureProbe() {
    if (probeCtx) return probeCtx;
    if (typeof document === 'undefined') return null;
    probeCtx = document.createElement('canvas').getContext('2d');
    return probeCtx;
  }

  function paintFit(canvas, spec, fmt, cssWidth) {
    var f = typeof fmt === 'string' ? format(fmt) : fmt;
    var target = Math.max(80, Math.round(cssWidth || 320));
    var ratio = target / f.w;
    var ctx = canvas.getContext('2d');
    canvas.width = target;
    canvas.height = Math.round(f.h * ratio);
    var probe = measureProbe();
    if (!probe) return null;
    var measure = function (t, size, weight) {
      probe.font = font(weight, size);
      return probe.measureText(t).width;
    };
    var layout = computeLayout(spec, f, measure);
    ctx.save();
    ctx.scale(ratio, ratio);
    render(ctx, spec, f, layout);
    ctx.restore();
    return layout;
  }

  return {
    VERSION: VERSION,
    FONT_STACK: FONT_STACK,
    THEMES: THEMES,
    FORMATS: FORMATS,
    SLOTS: SLOTS,
    LAYOUTS: LAYOUTS,
    DEFAULT_SPEC: DEFAULT_SPEC,
    LIMITS: LIMITS,
    theme: theme,
    format: format,
    font: font,
    clamp: clamp,
    cleanText: cleanText,
    escapeHtml: escapeHtml,
    safeFileName: safeFileName,
    fileName: fileName,
    approxMeasure: approxMeasure,
    wrapText: wrapText,
    ellipsize: ellipsize,
    clampLines: clampLines,
    fitFontSize: fitFontSize,
    normalizeSpec: normalizeSpec,
    encodeSpec: encodeSpec,
    decodeSpec: decodeSpec,
    crc32: crc32,
    zipStore: zipStore,
    dataUrlToBytes: dataUrlToBytes,
    computeLayout: computeLayout,
    render: render,
    paint: paint,
    paintFit: paintFit
  };
});

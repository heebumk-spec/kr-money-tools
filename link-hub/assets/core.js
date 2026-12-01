/* 모아링크(Moalink) 코어 — 링크인바이오 · 상품카드 허브 · QR/포스터
 * 브라우저(window.Moalink)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0.
 * 데이터는 전부 URL(ML1.… base64url)과 브라우저 안에서만 다룹니다. 서버 전송 없음.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Moalink = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var PREFIX = 'ML1.';
  var MAX_BLOCKS = 20;
  var MAX_BLOCKS_HARD = 40;
  var MAX_CODE_LENGTH = 12000;
  var MAX_URL_LENGTH = 500;
  var SHARE_SOFT_LIMIT = 2000;
  var AVATAR_COLORS = ['#2563eb', '#0f766e', '#b45309', '#be123c', '#6d28d9', '#0f172a', '#15803d', '#db2777'];

  /* ------------------------------------------------------------ 테마 6종 */

  var THEMES = [
    {
      id: 'minimal', name: '미니멀 화이트', short: '미니멀', desc: '군더더기 없는 흰 배경 · 어떤 업종에나',
      bg: '#ffffff', ink: '#111827', muted: '#6b7280', card: '#ffffff', line: '#e5e7eb',
      accent: '#111827', accentInk: '#ffffff', chip: '#f3f4f6', radius: '16px', shadow: '0 1px 3px rgba(17,24,39,.06)'
    },
    {
      id: 'dark', name: '다크 테크', short: '다크', desc: '어두운 배경 + 민트 네온 · IT·게임·크립토',
      bg: '#0b1020', ink: '#e8eefc', muted: '#8fa0c0', card: '#141c33', line: '#243052',
      accent: '#22d3ee', accentInk: '#06202a', chip: '#1b2542', radius: '18px', shadow: '0 10px 30px rgba(0,0,0,.35)'
    },
    {
      id: 'beige', name: '웜 베이지', short: '베이지', desc: '따뜻한 종이 질감 · 카페·공방·도서',
      bg: '#f7f1e6', ink: '#3b2f25', muted: '#8a7563', card: '#fffaf1', line: '#e6d8c3',
      accent: '#a2683c', accentInk: '#fffaf1', chip: '#efe3d1', radius: '14px', shadow: '0 2px 0 rgba(59,47,37,.06)'
    },
    {
      id: 'green', name: '그린 머니', short: '그린', desc: '돈이 보이는 초록 · 재테크·셀러·제휴',
      bg: '#effaf3', ink: '#0b3d24', muted: '#4b7a63', card: '#ffffff', line: '#cdebd9',
      accent: '#0b7a4b', accentInk: '#ffffff', chip: '#dcf5e6', radius: '16px', shadow: '0 6px 18px rgba(11,122,75,.10)'
    },
    {
      id: 'coral', name: '코랄 크리에이터', short: '코랄', desc: '발랄한 산호색 · 뷰티·일상·인플루언서',
      bg: '#fff4f1', ink: '#3d1f22', muted: '#9a6b6b', card: '#ffffff', line: '#ffd9d2',
      accent: '#ff5a5f', accentInk: '#ffffff', chip: '#ffe4e0', radius: '20px', shadow: '0 8px 22px rgba(255,90,95,.16)'
    },
    {
      id: 'navy', name: '네이비 비즈', short: '네이비', desc: '신뢰감 있는 남색 + 골드 · B2B·컨설팅',
      bg: '#0f2340', ink: '#eef3fb', muted: '#9fb2cd', card: '#17304f', line: '#25456b',
      accent: '#d3ab4a', accentInk: '#221a05', chip: '#1e3a5c', radius: '12px', shadow: '0 10px 26px rgba(0,0,0,.28)'
    }
  ];

  var THEME_MAP = {};
  for (var ti = 0; ti < THEMES.length; ti++) THEME_MAP[THEMES[ti].id] = THEMES[ti];

  /* ------------------------------------------------------ SNS 플랫폼 12종 */

  var PLATFORMS = [
    { id: 'youtube', name: '유튜브', short: '유튜브', emoji: '▶️', color: '#ff0033', hint: 'https://youtube.com/@내채널' },
    { id: 'instagram', name: '인스타그램', short: '인스타', emoji: '📸', color: '#e1306c', hint: 'https://instagram.com/내계정' },
    { id: 'x', name: 'X (트위터)', short: 'X', emoji: '✖️', color: '#0f1419', hint: 'https://x.com/내계정' },
    { id: 'tiktok', name: '틱톡', short: '틱톡', emoji: '🎵', color: '#111111', hint: 'https://tiktok.com/@내계정' },
    { id: 'facebook', name: '페이스북', short: '페이스북', emoji: '📘', color: '#1877f2', hint: 'https://facebook.com/내페이지' },
    { id: 'threads', name: '스레드', short: '스레드', emoji: '🧵', color: '#000000', hint: 'https://threads.net/@내계정' },
    { id: 'naver', name: '네이버 블로그', short: '네이버', emoji: '🟢', color: '#03c75a', hint: 'https://blog.naver.com/내아이디' },
    { id: 'kakao', name: '카카오톡 채널', short: '카카오', emoji: '💬', color: '#c9a300', hint: 'https://pf.kakao.com/_내채널' },
    { id: 'blog', name: '블로그·티스토리', short: '블로그', emoji: '✍️', color: '#555555', hint: 'https://내블로그.tistory.com' },
    { id: 'github', name: '깃허브', short: '깃허브', emoji: '🐙', color: '#24292f', hint: 'https://github.com/내아이디' },
    { id: 'email', name: '이메일', short: '이메일', emoji: '✉️', color: '#b45309', hint: 'mailto:me@example.com' },
    { id: 'link', name: '기타 링크', short: '링크', emoji: '🔗', color: '#64748b', hint: 'https://…' }
  ];

  var PLATFORM_MAP = {};
  for (var pi = 0; pi < PLATFORMS.length; pi++) PLATFORM_MAP[PLATFORMS[pi].id] = PLATFORMS[pi];

  var AVATAR_EMOJIS = [
    '🚀', '💰', '📈', '🛍️', '🎨', '📸', '🎬', '🎧', '✍️', '🧑‍💻',
    '☕', '🍰', '🌿', '💪', '🧴', '💄', '🐶', '🐱', '🏠', '🎓',
    '🔮', '⭐', '🔥', '❤️'
  ];

  /* ------------------------------------------------------------- 작은 도구 */

  function str(v) {
    return v === null || v === undefined ? '' : String(v);
  }

  function trimStr(v) {
    return str(v).replace(/^[\s\u00a0]+|[\s\u00a0]+$/g, '');
  }

  function clamp(v, max) {
    var s = str(v);
    return s.length > max ? s.slice(0, max) : s;
  }

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var cleaned = str(v).replace(/[^0-9.-]/g, '');
    if (cleaned === '' || cleaned === '-' || cleaned === '.') return 0;
    var n = Number(cleaned);
    return isFinite(n) ? n : 0;
  }

  function r0(x) {
    var n = Number(x);
    if (!isFinite(n)) return 0;
    return n < 0 ? -Math.round(-n) : Math.round(n);
  }

  function formatNumber(value) {
    var n = r0(value);
    var sign = n < 0 ? '-' : '';
    var body = String(Math.abs(n)).replace(/\B(?=(?:\d{3})+(?!\d))/g, ',');
    return sign + body;
  }

  function won(value) {
    return formatNumber(value) + '원';
  }

  function escapeHtml(value) {
    return str(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name) {
    var s = trimStr(name);
    if (!s) return '🙂';
    var chars = Array.from ? Array.from(s) : s.split('');
    return chars.slice(0, 1).join('');
  }

  /* ------------------------------------------------------------- URL 안전 */

  var ALLOWED_SCHEMES = { 'http:': 1, 'https:': 1, 'mailto:': 1, 'tel:': 1 };

  /**
   * 사용자가 적은 주소를 안전한 href로 정리합니다.
   * - javascript:, data:, vbscript:, file:, about: 등은 거부
   * - 스킴이 없으면 https:// 를 붙임 (naver.me/x → https://naver.me/x)
   * - mailto: / tel: 은 새 창 없이 엽니다.
   */
  function sanitizeUrl(raw, options) {
    var opt = options || {};
    var s = trimStr(raw).replace(/[\u0000-\u001f\u007f]+/g, '');
    if (!s) return { ok: false, url: '', reason: 'empty', external: false };
    if (s.length > MAX_URL_LENGTH) return { ok: false, url: '', reason: 'too_long', external: false };

    var lower = s.toLowerCase();
    if (lower.indexOf('//') === 0) {
      s = 'https:' + s;
      lower = s.toLowerCase();
    }
    var schemeMatch = /^([a-z][a-z0-9+.-]*):/.exec(lower);
    if (!schemeMatch) {
      if (opt.allowBare === false) return { ok: false, url: '', reason: 'no_scheme', external: false };
      s = 'https://' + s;
      schemeMatch = /^([a-z][a-z0-9+.-]*):/.exec(s.toLowerCase());
    }
    var scheme = schemeMatch ? schemeMatch[1] + ':' : '';
    if (!ALLOWED_SCHEMES[scheme]) return { ok: false, url: '', reason: 'scheme', external: false };

    if (scheme === 'http:' || scheme === 'https:') {
      var rest = s.slice(scheme.length);
      if (rest.replace(/\/+$/, '') === '') return { ok: false, url: '', reason: 'no_host', external: false };
      if (/[\s<>"']/.test(rest)) return { ok: false, url: '', reason: 'bad_chars', external: false };
    }
    if (scheme === 'mailto:') {
      var addr = s.slice(7).split('?')[0];
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) return { ok: false, url: '', reason: 'bad_mail', external: false };
    }
    if (scheme === 'tel:') {
      if (!/[0-9]/.test(s.slice(4))) return { ok: false, url: '', reason: 'bad_tel', external: false };
    }
    return { ok: true, url: s, reason: '', external: scheme === 'http:' || scheme === 'https:' };
  }

  function anchorTag(rawUrl, className, innerHtml, options, extraAttrs) {
    var safe = sanitizeUrl(rawUrl, options);
    if (!safe.ok) {
      return '<span class="' + className + ' ' + className + '--off" aria-disabled="true"' + (extraAttrs || '') + '>' + innerHtml +
        '<span class="hub__offnote">주소를 확인해 주세요</span></span>';
    }
    var target = safe.external ? ' target="_blank" rel="noopener noreferrer nofollow"' : '';
    return '<a class="' + className + '" href="' + escapeHtml(safe.url) + '"' + target + (extraAttrs || '') + '>' + innerHtml + '</a>';
  }

  /* --------------------------------------------------------------- 모델 */

  function blankModel() {
    return { v: VERSION, n: '', h: '', b: '', av: { e: '🚀', c: AVATAR_COLORS[0] }, t: 'minimal', l: [] };
  }

  function blankBlock(kind) {
    var k = kind || 'link';
    if (k === 'social') return { k: 'social', s: 'youtube', u: '', t: '' };
    if (k === 'product') return { k: 'product', t: '', u: '', d: '', p: 0, op: 0, e: '🛍️', bg: '', af: false };
    if (k === 'promo') return { k: 'promo', t: '', u: '', d: '', bg: '한정' };
    return { k: 'link', t: '', u: '', d: '', bg: '' };
  }

  function normalizeBlock(raw) {
    var b = raw && typeof raw === 'object' ? raw : null;
    if (!b) return null;
    var kind = b.k;
    if (kind === 'social') {
      var platform = PLATFORM_MAP[b.s] ? b.s : 'link';
      return {
        k: 'social',
        s: platform,
        u: clamp(trimStr(b.u), MAX_URL_LENGTH),
        t: clamp(trimStr(b.t), 24)
      };
    }
    if (kind === 'product') {
      return {
        k: 'product',
        t: clamp(trimStr(b.t), 40),
        u: clamp(trimStr(b.u), MAX_URL_LENGTH),
        d: clamp(trimStr(b.d), 60),
        p: Math.max(0, r0(num(b.p))),
        op: Math.max(0, r0(num(b.op))),
        e: clamp(trimStr(b.e), 8),
        bg: clamp(trimStr(b.bg), 12),
        af: b.af === true || b.af === 1 || b.af === '1'
      };
    }
    if (kind === 'promo' || kind === 'link') {
      return {
        k: kind,
        t: clamp(trimStr(b.t), 40),
        u: clamp(trimStr(b.u), MAX_URL_LENGTH),
        d: clamp(trimStr(b.d), 60),
        bg: clamp(trimStr(b.bg), 12)
      };
    }
    return null;
  }

  function normalizeModel(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var av = src.av && typeof src.av === 'object' ? src.av : {};
    var model = {
      v: VERSION,
      n: clamp(trimStr(src.n), 24),
      h: clamp(trimStr(src.h), 30),
      b: clamp(trimStr(src.b), 120),
      av: {
        e: clamp(trimStr(av.e), 8),
        c: /^#[0-9a-fA-F]{6}$/.test(str(av.c)) ? str(av.c) : AVATAR_COLORS[0]
      },
      t: THEME_MAP[src.t] ? src.t : 'minimal',
      l: []
    };
    var list = Array.isArray(src.l) ? src.l : Array.isArray(src.links) ? src.links : [];
    for (var i = 0; i < list.length && model.l.length < MAX_BLOCKS_HARD; i++) {
      var block = normalizeBlock(list[i]);
      if (block) model.l.push(block);
    }
    return model;
  }

  function cloneModel(model) {
    return JSON.parse(JSON.stringify(model));
  }

  function isModel(obj) {
    if (!obj || typeof obj !== 'object') return false;
    if (!Array.isArray(obj.l)) return false;
    if ('n' in obj && typeof obj.n !== 'string') return false;
    return true;
  }

  /* ---------------------------------------------------------- 샘플 데이터 */

  function sampleModel() {
    return {
      v: VERSION,
      n: '부자아빠80',
      h: '@heebumk80',
      b: '매일 아침 돈이 되는 정보 · AI·재테크·N잡 기록. 아래 링크에서 만나요.',
      av: { e: '📈', c: '#0b7a4b' },
      t: 'green',
      l: [
        {
          k: 'promo', t: '오늘의 3줄 시장 브리핑', u: 'https://blog.naver.com/heebumk',
          d: 'AI·반도체·배당, 매일 아침 8시', bg: 'NEW'
        },
        {
          k: 'product', t: '월현금흐름 시뮬레이터', u: 'https://example.com/dividend-sim',
          d: '세후 목표 월배당 역산 · 엑셀·PDF', p: 14900, op: 29000, e: '💵', bg: 'BEST', af: true
        },
        {
          k: 'product', t: '영양제 라벨 읽는 법 (전자책)', u: 'https://example.com/supplement-guide',
          d: '성분 함량·1일 비용 비교 28쪽', p: 12000, op: 0, e: '🧴', bg: '', af: false
        },
        {
          k: 'link', t: '무료 계산기 10종', u: 'https://heebumk-spec.github.io/kr-money-tools/',
          d: '연봉·퇴직금·대출·부가세', bg: ''
        },
        { k: 'social', s: 'youtube', u: 'https://youtube.com/@heebumk', t: '' },
        { k: 'social', s: 'instagram', u: 'https://instagram.com/heebumk', t: '' },
        { k: 'social', s: 'threads', u: 'https://threads.net/@heebumk80', t: '' },
        { k: 'social', s: 'naver', u: 'https://blog.naver.com/heebumk', t: '' }
      ]
    };
  }

  /* ---------------------------------------------------------- 인코딩/디코딩 */

  function utf8Encode(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(text));
    var s = unescape(encodeURIComponent(String(text)));
    var out = [];
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    }
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function toBase64Url(bytes) {
    var bin = '';
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    var b64;
    if (typeof btoa === 'function') b64 = btoa(bin);
    else if (typeof Buffer !== 'undefined') b64 = Buffer.from(bytes).toString('base64');
    else throw new Error('base64 인코더가 없습니다');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(text) {
    var b64 = String(text).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    var bin;
    if (typeof atob === 'function') {
      try {
        bin = atob(b64);
      } catch (e) {
        throw new Error('주소가 손상되었습니다. 링크를 다시 복사해 주세요.');
      }
    } else if (typeof Buffer !== 'undefined') {
      bin = Buffer.from(b64, 'base64').toString('binary');
    } else {
      throw new Error('base64 디코더가 없습니다');
    }
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) & 0xff;
    return bytes;
  }

  function encode(model) {
    var json = JSON.stringify(normalizeModel(model));
    return PREFIX + toBase64Url(utf8Encode(json));
  }

  function extractCode(input) {
    var s = trimStr(input);
    if (!s) return '';
    // 전체 주소(view.html?d=ML1.…)를 넣어도 받아 줍니다
    var m = /[?&#]d=([^&#\s]+)/.exec(s);
    if (m) s = m[1];
    try {
      s = decodeURIComponent(s);
    } catch (e) { /* 그대로 사용 */ }
    return s;
  }

  function decode(input) {
    var code = extractCode(input);
    if (!code) throw new Error('공유 주소가 비어 있습니다.');
    if (code.indexOf(PREFIX) !== 0) {
      throw new Error('모아링크 공유 주소(ML1.…)가 아닙니다. 주소를 전체 복사했는지 확인해 주세요.');
    }
    if (code.length > MAX_CODE_LENGTH) throw new Error('주소가 너무 깁니다. 링크를 다시 만들어 주세요.');
    var payload = code.slice(PREFIX.length);
    if (!/^[A-Za-z0-9_-]+$/.test(payload)) throw new Error('공유 주소에 쓸 수 없는 글자가 있습니다.');
    var bytes = fromBase64Url(payload);
    var json;
    try {
      json = utf8Decode(bytes);
    } catch (e) {
      throw new Error('공유 주소를 읽지 못했습니다. 링크를 다시 복사해 주세요.');
    }
    var parsed;
    try {
      parsed = JSON.parse(json);
    } catch (e) {
      throw new Error('공유 주소가 손상되었습니다. 링크를 다시 복사해 주세요.');
    }
    if (!isModel(parsed)) throw new Error('모아링크 데이터가 아닙니다.');
    if (parsed.v && Number(parsed.v) > VERSION) {
      throw new Error('더 새로운 버전에서 만든 링크입니다. 페이지를 새로 고친 뒤 다시 열어 주세요.');
    }
    return normalizeModel(parsed);
  }

  function shareUrl(base, model) {
    var raw = str(base);
    var hash = '';
    var hashAt = raw.indexOf('#');
    if (hashAt >= 0) { hash = raw.slice(hashAt); raw = raw.slice(0, hashAt); }
    var query = '';
    var queryAt = raw.indexOf('?');
    if (queryAt >= 0) { query = raw.slice(queryAt + 1); raw = raw.slice(0, queryAt); }
    if (!raw) raw = 'view.html';
    // 기존 쿼리(utm 등)는 남기고 d만 교체합니다
    var parts = query ? query.split('&').filter(function (part) {
      return part && part.indexOf('d=') !== 0;
    }) : [];
    parts.push('d=' + encode(model));
    return raw + '?' + parts.join('&') + hash;
  }

  /* --------------------------------------------------------------- 검증 */

  function validate(model, options) {
    var opt = options || {};
    var m = normalizeModel(model);
    var out = [];
    function push(level, field, message) {
      out.push({ level: level, field: field, message: message });
    }

    if (!trimStr(m.n)) push('warn', 'name', '이름을 입력하면 미리보기와 QR 아래에 표시됩니다.');
    if (!trimStr(m.h)) push('info', 'handle', '아이디(@…)를 넣으면 프로필이 더 분명해집니다.');
    if (trimStr(m.b).length > 120) push('warn', 'bio', '소개문은 120자까지 보여 줍니다.');
    if (!m.l.length) push('warn', 'blocks', '링크를 하나 이상 추가해 주세요.');

    for (var i = 0; i < m.l.length; i++) {
      var b = m.l[i];
      var label = (i + 1) + '번째 ' + KIND_NAME[b.k];
      if (b.k === 'social') {
        if (!trimStr(b.u)) push('error', 'block.' + i, label + '의 주소를 입력해 주세요.');
        else if (!sanitizeUrl(b.u).ok) push('error', 'block.' + i, label + '의 주소를 확인해 주세요(' + b.u + ').');
        continue;
      }
      if (!trimStr(b.t)) push('error', 'block.' + i, label + '의 제목을 입력해 주세요.');
      if (!trimStr(b.u)) push('error', 'block.' + i, label + '의 링크 주소를 입력해 주세요.');
      else {
        var safe = sanitizeUrl(b.u);
        if (!safe.ok) push('error', 'block.' + i, label + '의 주소를 확인해 주세요(' + b.u + ').');
      }
      if (b.k === 'product') {
        if (!b.p) push('warn', 'block.' + i, label + '의 가격이 0원입니다.');
        if (b.op && b.p && b.op <= b.p) push('warn', 'block.' + i, label + '의 정가가 판매가보다 낮습니다.');
        if (b.af) push('info', 'block.' + i, '제휴 링크 고지가 카드와 페이지 아래에 자동으로 표시됩니다.');
      }
    }

    if (m.l.length > MAX_BLOCKS) push('error', 'blocks', '무료 버전은 링크 ' + MAX_BLOCKS + '개까지입니다.');
    if (m.l.length && !m.l.some(function (b) { return b.k === 'social'; })) {
      push('info', 'blocks', 'SNS 아이콘 블록을 넣으면 프로필 아래에 모아 보여 줍니다.');
    }
    if (opt.urlLength && opt.urlLength > SHARE_SOFT_LIMIT) {
      push('warn', 'share', '공유 주소가 ' + formatNumber(opt.urlLength) + '자입니다. 일부 앱에서는 잘릴 수 있어 링크·설명을 조금 줄이는 편이 좋습니다.');
    }
    return out;
  }

  function hasError(issues) {
    return (issues || []).some(function (i) { return i.level === 'error'; });
  }

  var KIND_NAME = { link: '링크', promo: '강조 버튼', product: '상품 카드', social: 'SNS 아이콘' };

  /* ------------------------------------------------------------ 렌더링 */

  function themeOf(model) {
    return THEME_MAP[model.t] || THEMES[0];
  }

  function renderBadge(text) {
    var t = trimStr(text);
    if (!t) return '';
    return '<span class="hub__badge">' + escapeHtml(clamp(t, 12)) + '</span>';
  }

  function renderSocial(block, index) {
    var p = PLATFORM_MAP[block.s] || PLATFORMS[PLATFORMS.length - 1];
    var label = trimStr(block.t) || p.short || p.name;
    var inner = '<span class="hub__icon-emoji" aria-hidden="true">' + p.emoji + '</span>' +
      '<span class="hub__icon-label">' + escapeHtml(label) + '</span>';
    var safe = sanitizeUrl(block.u);
    if (!safe.ok) {
      return '<span class="hub__icon hub__icon--off" style="--pc:' + p.color + '" data-block="' + index + '" title="' + escapeHtml(p.name) + ' 주소 없음">' +
        inner + '</span>';
    }
    var target = safe.external ? ' target="_blank" rel="noopener noreferrer nofollow"' : '';
    return '<a class="hub__icon" style="--pc:' + p.color + '" href="' + escapeHtml(safe.url) + '"' + target +
      ' aria-label="' + escapeHtml(label) + '" title="' + escapeHtml(label) + '" data-block="' + index + '">' + inner + '</a>';
  }

  function renderLinkBlock(block, index) {
    var promo = block.k === 'promo';
    var cls = 'hub__btn' + (promo ? ' hub__btn--promo' : '');
    var inner =
      '<span class="hub__btn-main">' +
        '<span class="hub__btn-title">' + escapeHtml(block.t || '링크 제목') + renderBadge(block.bg) + '</span>' +
        (trimStr(block.d) ? '<span class="hub__btn-desc">' + escapeHtml(block.d) + '</span>' : '') +
      '</span>' +
      '<span class="hub__btn-arrow" aria-hidden="true">→</span>';
    return anchorTag(block.u, cls, inner, null, ' data-block="' + index + '"');
  }

  function renderProductBlock(block, index) {
    var price = block.p ? '<b class="hub__price-now">' + won(block.p) + '</b>' : '<b class="hub__price-now hub__price-now--none">가격 미정</b>';
    var origin = block.op && block.op > block.p ? '<s class="hub__price-was">' + won(block.op) + '</s>' : '';
    var chips = (block.af ? '<span class="hub__chip hub__chip--af">제휴</span>' : '') + renderBadge(block.bg);
    var emoji = trimStr(block.e) || '🛍️';
    var inner =
      '<span class="hub__thumb" aria-hidden="true">' + escapeHtml(emoji) + '</span>' +
      '<span class="hub__card-body">' +
        (chips ? '<span class="hub__chips">' + chips + '</span>' : '') +
        '<span class="hub__card-title">' + escapeHtml(block.t || '상품 이름') + '</span>' +
        (trimStr(block.d) ? '<span class="hub__card-desc">' + escapeHtml(block.d) + '</span>' : '') +
        '<span class="hub__price">' + price + origin + '</span>' +
      '</span>' +
      '<span class="hub__card-cta" aria-hidden="true">보기 →</span>';
    return anchorTag(block.u, 'hub__card', inner, null, ' data-block="' + index + '"');
  }

  function renderHub(model, options) {
    var m = normalizeModel(model);
    var theme = themeOf(m);
    var opt = options || {};
    var name = trimStr(m.n);
    var handle = trimStr(m.h);
    var socialBuffer = [];
    var body = [];

    function flushSocial() {
      if (!socialBuffer.length) return;
      body.push('<div class="hub__social">' + socialBuffer.join('') + '</div>');
      socialBuffer = [];
    }

    for (var i = 0; i < m.l.length; i++) {
      var b = m.l[i];
      if (b.k === 'social') {
        socialBuffer.push(renderSocial(b, i));
        continue;
      }
      flushSocial();
      body.push(renderLinkBlockOrCard(b, i));
    }
    flushSocial();

    var hasAffiliate = m.l.some(function (b) { return b.k === 'product' && b.af; });

    var avatarStyle = '--av:' + m.av.c;
    var html = '' +
      '<div class="hub" data-theme="' + escapeHtml(theme.id) + '"' + (opt.className ? ' data-extra="' + escapeHtml(opt.className) + '"' : '') + '>' +
        '<div class="hub__inner">' +
          '<header class="hub__head">' +
            '<div class="hub__avatar" style="' + avatarStyle + '">' +
              '<span class="hub__avatar-emoji" aria-hidden="true">' + escapeHtml(trimStr(m.av.e) || initials(name)) + '</span>' +
            '</div>' +
            '<h1 class="hub__name">' + escapeHtml(name || '내 이름') + '</h1>' +
            (handle ? '<p class="hub__handle">' + escapeHtml(handle) + '</p>' : '') +
            (trimStr(m.b) ? '<p class="hub__bio">' + escapeHtml(m.b) + '</p>' : '') +
          '</header>' +
          '<div class="hub__links">' + body.join('') + '</div>' +
          '<footer class="hub__foot">' +
            (hasAffiliate ? '<p class="hub__aff">표시된 제휴 링크로 구매하면 일정 수수료를 받을 수 있습니다. 가격·혜택은 판매처 기준입니다.</p>' : '') +
            '<p class="hub__brand"><span class="hub__brand-mark" aria-hidden="true">🔗</span> 모아링크로 만든 페이지</p>' +
            '<p class="hub__legal">무료 링크 허브 도구 · 입력한 내용은 서버에 저장되지 않습니다(주소·브라우저 안에서만 완결).</p>' +
          '</footer>' +
        '</div>' +
      '</div>';
    return html;
  }

  function renderLinkBlockOrCard(block, index) {
    if (block.k === 'product') return renderProductBlock(block, index);
    return renderLinkBlock(block, index);
  }

  /* ------------------------------------------------------- 단독 HTML 내보내기 */

  function standaloneHtml(model, css, options) {
    var m = normalizeModel(model);
    var opt = options || {};
    var title = (trimStr(m.n) || '내 링크') + ' | 모아링크';
    var desc = trimStr(m.b) || (trimStr(m.n) || '내 링크') + '의 링크 모음';
    var style = str(css);
    if (/<\/style/i.test(style)) style = style.replace(/<\/style/gi, '<\\/style');
    return '<!DOCTYPE html>\n' +
      '<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' +
      '<title>' + escapeHtml(title) + '</title>\n' +
      '<meta name="description" content="' + escapeHtml(desc) + '">\n' +
      '<meta name="robots" content="index, follow">\n' +
      '<meta name="generator" content="Moalink (heebumk-spec.github.io/kr-money-tools/link-hub)">\n' +
      '<style>\n' + style + '\n</style>\n' +
      '</head>\n<body class="hub-page">\n' +
      renderHub(m) + '\n' +
      '<p class="hub-page__made">이 페이지는 <a href="' + escapeHtml(str(opt.homeUrl) || 'https://heebumk-spec.github.io/kr-money-tools/link-hub/') + '" target="_blank" rel="noopener">모아링크</a> 무료 도구로 만들었습니다.</p>\n' +
      '</body>\n</html>\n';
  }

  /* ------------------------------------------------------------- 클릭 집계 */

  function clickKey(code) {
    var s = str(code);
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul ? Math.imul(h, 16777619) : (h * 16777619) % 4294967296;
    }
    return 'moalink.clicks.' + (h >>> 0).toString(36);
  }

  function readClicks(storage, code) {
    var out = {};
    try {
      var raw = storage && storage.getItem(clickKey(code));
      var parsed = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object') {
        for (var k in parsed) if (Object.prototype.hasOwnProperty.call(parsed, k) && isFinite(parsed[k])) out[k] = Number(parsed[k]);
      }
    } catch (e) { /* 무시 */ }
    return out;
  }

  function recordClick(storage, code, index) {
    var counts = readClicks(storage, code);
    var key = String(index);
    counts[key] = (counts[key] || 0) + 1;
    try {
      storage.setItem(clickKey(code), JSON.stringify(counts));
    } catch (e) { /* 저장 공간이 없어도 링크는 열린다 */ }
    return counts;
  }

  function totalClicks(counts) {
    var total = 0;
    for (var k in counts) if (Object.prototype.hasOwnProperty.call(counts, k)) total += Number(counts[k]) || 0;
    return total;
  }

  /* ------------------------------------------------------- 포스터(인쇄) 판형 */

  function posterSpec(model, url, options) {
    var m = normalizeModel(model);
    var opt = options || {};
    var theme = themeOf(m);
    var width = 1240, height = 1754; // A4 150dpi 세로
    var qrSize = 720;
    return {
      width: width,
      height: height,
      theme: theme.id,
      bg: theme.bg,
      ink: theme.ink,
      muted: theme.muted,
      accent: theme.accent,
      accentInk: theme.accentInk,
      card: theme.card,
      name: trimStr(m.n) || '내 링크',
      handle: trimStr(m.h),
      title: 'QR을 찍으면 내 링크가 한 번에',
      subtitle: '상품 · 제휴 · SNS 링크 모음',
      urlText: str(url).replace(/^https?:\/\//, ''),
      qr: { x: Math.round((width - qrSize) / 2), y: 560, size: qrSize },
      footer: '모아링크 · 무료 링크 허브'
    };
  }

  /* QR 코드 생성기 (바이트 모드, 버전 1~40, ECC L/M/Q/H) — 외부 의존성 0 */
  var QR = (function () {
  'use strict';

  var EXP = new Uint8Array(512);
  var LOG = new Uint8Array(256);
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (var j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
    })();

  function gm(a, b) {
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  var GEN_CACHE = {};
  function genPoly(deg) {
    if (GEN_CACHE[deg]) return GEN_CACHE[deg];
    var p = [1];
    for (var i = 0; i < deg; i++) {
      var next = new Array(p.length + 1);
      for (var k = 0; k < next.length; k++) next[k] = 0;
      for (var j = 0; j < p.length; j++) {
        next[j] ^= p[j];
        next[j + 1] ^= gm(p[j], EXP[i]);
      }
      p = next;
    }
    GEN_CACHE[deg] = p;
    return p;
  }

  function rsRemainder(data, ecLen) {
    var gen = genPoly(ecLen);
    var buf = new Uint8Array(data.length + ecLen);
    buf.set(data);
    for (var i = 0; i < data.length; i++) {
      var factor = buf[i];
      if (!factor) continue;
      for (var j = 0; j < gen.length; j++) buf[i + j] ^= gm(gen[j], factor);
    }
    return buf.subarray(data.length);
  }

  /* 버전별 RS 블록 구성: [블록 수, 블록당 총 코드워드, 블록당 데이터 코드워드] */
  var BLOCKS = {"1":{"L":[[1,26,19]],"M":[[1,26,16]],"Q":[[1,26,13]],"H":[[1,26,9]]},"2":{"L":[[1,44,34]],"M":[[1,44,28]],"Q":[[1,44,22]],"H":[[1,44,16]]},"3":{"L":[[1,70,55]],"M":[[1,70,44]],"Q":[[2,35,17]],"H":[[2,35,13]]},"4":{"L":[[1,100,80]],"M":[[2,50,32]],"Q":[[2,50,24]],"H":[[4,25,9]]},"5":{"L":[[1,134,108]],"M":[[2,67,43]],"Q":[[2,33,15],[2,34,16]],"H":[[2,33,11],[2,34,12]]},"6":{"L":[[2,86,68]],"M":[[4,43,27]],"Q":[[4,43,19]],"H":[[4,43,15]]},"7":{"L":[[2,98,78]],"M":[[4,49,31]],"Q":[[2,32,14],[4,33,15]],"H":[[4,39,13],[1,40,14]]},"8":{"L":[[2,121,97]],"M":[[2,60,38],[2,61,39]],"Q":[[4,40,18],[2,41,19]],"H":[[4,40,14],[2,41,15]]},"9":{"L":[[2,146,116]],"M":[[3,58,36],[2,59,37]],"Q":[[4,36,16],[4,37,17]],"H":[[4,36,12],[4,37,13]]},"10":{"L":[[2,86,68],[2,87,69]],"M":[[4,69,43],[1,70,44]],"Q":[[6,43,19],[2,44,20]],"H":[[6,43,15],[2,44,16]]},"11":{"L":[[4,101,81]],"M":[[1,80,50],[4,81,51]],"Q":[[4,50,22],[4,51,23]],"H":[[3,36,12],[8,37,13]]},"12":{"L":[[2,116,92],[2,117,93]],"M":[[6,58,36],[2,59,37]],"Q":[[4,46,20],[6,47,21]],"H":[[7,42,14],[4,43,15]]},"13":{"L":[[4,133,107]],"M":[[8,59,37],[1,60,38]],"Q":[[8,44,20],[4,45,21]],"H":[[12,33,11],[4,34,12]]},"14":{"L":[[3,145,115],[1,146,116]],"M":[[4,64,40],[5,65,41]],"Q":[[11,36,16],[5,37,17]],"H":[[11,36,12],[5,37,13]]},"15":{"L":[[5,109,87],[1,110,88]],"M":[[5,65,41],[5,66,42]],"Q":[[5,54,24],[7,55,25]],"H":[[11,36,12],[7,37,13]]},"16":{"L":[[5,122,98],[1,123,99]],"M":[[7,73,45],[3,74,46]],"Q":[[15,43,19],[2,44,20]],"H":[[3,45,15],[13,46,16]]},"17":{"L":[[1,135,107],[5,136,108]],"M":[[10,74,46],[1,75,47]],"Q":[[1,50,22],[15,51,23]],"H":[[2,42,14],[17,43,15]]},"18":{"L":[[5,150,120],[1,151,121]],"M":[[9,69,43],[4,70,44]],"Q":[[17,50,22],[1,51,23]],"H":[[2,42,14],[19,43,15]]},"19":{"L":[[3,141,113],[4,142,114]],"M":[[3,70,44],[11,71,45]],"Q":[[17,47,21],[4,48,22]],"H":[[9,39,13],[16,40,14]]},"20":{"L":[[3,135,107],[5,136,108]],"M":[[3,67,41],[13,68,42]],"Q":[[15,54,24],[5,55,25]],"H":[[15,43,15],[10,44,16]]},"21":{"L":[[4,144,116],[4,145,117]],"M":[[17,68,42]],"Q":[[17,50,22],[6,51,23]],"H":[[19,46,16],[6,47,17]]},"22":{"L":[[2,139,111],[7,140,112]],"M":[[17,74,46]],"Q":[[7,54,24],[16,55,25]],"H":[[34,37,13]]},"23":{"L":[[4,151,121],[5,152,122]],"M":[[4,75,47],[14,76,48]],"Q":[[11,54,24],[14,55,25]],"H":[[16,45,15],[14,46,16]]},"24":{"L":[[6,147,117],[4,148,118]],"M":[[6,73,45],[14,74,46]],"Q":[[11,54,24],[16,55,25]],"H":[[30,46,16],[2,47,17]]},"25":{"L":[[8,132,106],[4,133,107]],"M":[[8,75,47],[13,76,48]],"Q":[[7,54,24],[22,55,25]],"H":[[22,45,15],[13,46,16]]},"26":{"L":[[10,142,114],[2,143,115]],"M":[[19,74,46],[4,75,47]],"Q":[[28,50,22],[6,51,23]],"H":[[33,46,16],[4,47,17]]},"27":{"L":[[8,152,122],[4,153,123]],"M":[[22,73,45],[3,74,46]],"Q":[[8,53,23],[26,54,24]],"H":[[12,45,15],[28,46,16]]},"28":{"L":[[3,147,117],[10,148,118]],"M":[[3,73,45],[23,74,46]],"Q":[[4,54,24],[31,55,25]],"H":[[11,45,15],[31,46,16]]},"29":{"L":[[7,146,116],[7,147,117]],"M":[[21,73,45],[7,74,46]],"Q":[[1,53,23],[37,54,24]],"H":[[19,45,15],[26,46,16]]},"30":{"L":[[5,145,115],[10,146,116]],"M":[[19,75,47],[10,76,48]],"Q":[[15,54,24],[25,55,25]],"H":[[23,45,15],[25,46,16]]},"31":{"L":[[13,145,115],[3,146,116]],"M":[[2,74,46],[29,75,47]],"Q":[[42,54,24],[1,55,25]],"H":[[23,45,15],[28,46,16]]},"32":{"L":[[17,145,115]],"M":[[10,74,46],[23,75,47]],"Q":[[10,54,24],[35,55,25]],"H":[[19,45,15],[35,46,16]]},"33":{"L":[[17,145,115],[1,146,116]],"M":[[14,74,46],[21,75,47]],"Q":[[29,54,24],[19,55,25]],"H":[[11,45,15],[46,46,16]]},"34":{"L":[[13,145,115],[6,146,116]],"M":[[14,74,46],[23,75,47]],"Q":[[44,54,24],[7,55,25]],"H":[[59,46,16],[1,47,17]]},"35":{"L":[[12,151,121],[7,152,122]],"M":[[12,75,47],[26,76,48]],"Q":[[39,54,24],[14,55,25]],"H":[[22,45,15],[41,46,16]]},"36":{"L":[[6,151,121],[14,152,122]],"M":[[6,75,47],[34,76,48]],"Q":[[46,54,24],[10,55,25]],"H":[[2,45,15],[64,46,16]]},"37":{"L":[[17,152,122],[4,153,123]],"M":[[29,74,46],[14,75,47]],"Q":[[49,54,24],[10,55,25]],"H":[[24,45,15],[46,46,16]]},"38":{"L":[[4,152,122],[18,153,123]],"M":[[13,74,46],[32,75,47]],"Q":[[48,54,24],[14,55,25]],"H":[[42,45,15],[32,46,16]]},"39":{"L":[[20,147,117],[4,148,118]],"M":[[40,75,47],[7,76,48]],"Q":[[43,54,24],[22,55,25]],"H":[[10,45,15],[67,46,16]]},"40":{"L":[[19,148,118],[6,149,119]],"M":[[18,75,47],[31,76,48]],"Q":[[34,54,24],[34,55,25]],"H":[[20,45,15],[61,46,16]]}};

  var ECC_FORMAT = { L: 1, M: 0, Q: 3, H: 2 };
  var ECC_ORDER = ['L', 'M', 'Q', 'H'];

  function alignmentPositions(version) {
    if (version === 1) return [];
    var numAlign = Math.floor(version / 7) + 2;
    var step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (numAlign * 2 - 2)) * 2;
    var size = version * 4 + 17;
    var result = [6];
    for (var pos = size - 7; result.length < numAlign; pos -= step) result.splice(1, 0, pos);
    return result;
  }

  function bchFormat(data) {
    var d = data << 10;
    for (var i = 14; i >= 10; i--) {
      if ((d >>> i) & 1) d ^= 0x537 << (i - 10);
    }
    return ((data << 10) | d) ^ 0x5412;
  }

  function bchVersion(version) {
    var d = version << 12;
    for (var i = 17; i >= 12; i--) {
      if ((d >>> i) & 1) d ^= 0x1f25 << (i - 12);
    }
    return (version << 12) | d;
  }

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(text));
    var s = unescape(encodeURIComponent(String(text)));
    var out = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  function blockSpec(version, ecc) {
    var row = BLOCKS[version];
    if (!row) return null;
    return row[ecc] || row.M;
  }

  function capacityChars(version, ecc) {
    var spec = blockSpec(version, ecc);
    if (!spec) return 0;
    var dataCw = 0;
    for (var i = 0; i < spec.length; i++) dataCw += spec[i][0] * spec[i][2];
    var countBits = version <= 9 ? 8 : 16;
    var bits = dataCw * 8 - 4 - countBits;
    return Math.floor(bits / 8);
  }

  function pickVersion(byteLen, ecc) {
    for (var v = 1; v <= 40; v++) {
      if (capacityChars(v, ecc) >= byteLen) return v;
    }
    return 0;
  }

  function buildCodewords(bytes, version, ecc) {
    var spec = blockSpec(version, ecc);
    var totalData = 0;
    for (var i = 0; i < spec.length; i++) totalData += spec[i][0] * spec[i][2];
    var bits = [];
    function push(val, len) {
      for (var b = len - 1; b >= 0; b--) bits.push((val >>> b) & 1);
    }
    push(0x4, 4);
    push(bytes.length, version <= 9 ? 8 : 16);
    for (var j = 0; j < bytes.length; j++) push(bytes[j], 8);
    var capBits = totalData * 8;
    var term = Math.min(4, capBits - bits.length);
    for (var t = 0; t < term; t++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    var dataCw = [];
    for (var k = 0; k < bits.length; k += 8) {
      var val = 0;
      for (var m = 0; m < 8; m++) val = (val << 1) | bits[k + m];
      dataCw.push(val);
    }
    var pad = [0xec, 0x11];
    var p = 0;
    while (dataCw.length < totalData) {
      dataCw.push(pad[p % 2]);
      p++;
    }

    var blocks = [];
    var offset = 0;
    for (var bi = 0; bi < spec.length; bi++) {
      var count = spec[bi][0], total = spec[bi][1], dataLen = spec[bi][2];
      for (var bj = 0; bj < count; bj++) {
        var chunk = Uint8Array.from(dataCw.slice(offset, offset + dataLen));
        offset += dataLen;
        blocks.push({ data: chunk, ec: rsRemainder(chunk, total - dataLen) });
      }
    }

    var maxData = 0, maxEc = 0;
    for (var b = 0; b < blocks.length; b++) {
      maxData = Math.max(maxData, blocks[b].data.length);
      maxEc = Math.max(maxEc, blocks[b].ec.length);
    }
    var out = [];
    for (var c = 0; c < maxData; c++) {
      for (var b2 = 0; b2 < blocks.length; b2++) {
        if (c < blocks[b2].data.length) out.push(blocks[b2].data[c]);
      }
    }
    for (var c2 = 0; c2 < maxEc; c2++) {
      for (var b3 = 0; b3 < blocks.length; b3++) {
        if (c2 < blocks[b3].ec.length) out.push(blocks[b3].ec[c2]);
      }
    }
    return out;
  }

  function newGrid(size) {
    var g = [];
    for (var r = 0; r < size; r++) {
      var row = [];
      for (var c = 0; c < size; c++) row.push(null);
      g.push(row);
    }
    return g;
  }

  function placeFinder(g, reserved, row, col) {
    var size = g.length;
    for (var dr = -1; dr <= 7; dr++) {
      for (var dc = -1; dc <= 7; dc++) {
        var r = row + dr, c = col + dc;
        if (r < 0 || r >= size || c < 0 || c >= size) continue;
        var dark = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
          (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
        g[r][c] = dark ? 1 : 0;
        reserved[r][c] = true;
      }
    }
  }

  function buildMatrix(version, ecc, codewords, mask) {
    var size = version * 4 + 17;
    var g = newGrid(size);
    var reserved = newGrid(size);
    var r, c;

    placeFinder(g, reserved, 0, 0);
    placeFinder(g, reserved, 0, size - 7);
    placeFinder(g, reserved, size - 7, 0);

    for (var i = 8; i < size - 8; i++) {
      var v = i % 2 === 0 ? 1 : 0;
      g[6][i] = v; reserved[6][i] = true;
      g[i][6] = v; reserved[i][6] = true;
    }

    var align = alignmentPositions(version);
    for (var ai = 0; ai < align.length; ai++) {
      for (var aj = 0; aj < align.length; aj++) {
        var ar = align[ai], ac = align[aj];
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (var dr = -2; dr <= 2; dr++) {
          for (var dc = -2; dc <= 2; dc++) {
            var dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            g[ar + dr][ac + dc] = dark ? 1 : 0;
            reserved[ar + dr][ac + dc] = true;
          }
        }
      }
    }

    // 포맷 정보 자리 (15칸 × 2 복사본 + 다크 모듈)
    for (var k = 0; k <= 8; k++) {
      if (k !== 6) { reserved[8][k] = true; reserved[k][8] = true; }
    }
    for (var k2 = 0; k2 < 8; k2++) {
      reserved[8][size - 1 - k2] = true;
      reserved[size - 1 - k2][8] = true;
    }
    g[size - 8][8] = 1;
    reserved[size - 8][8] = true;

    if (version >= 7) {
      var vbits = bchVersion(version);
      for (var vi = 0; vi < 18; vi++) {
        var bit = (vbits >>> vi) & 1;
        var a = Math.floor(vi / 3), b = vi % 3;
        g[size - 11 + b][a] = bit; reserved[size - 11 + b][a] = true;
        g[a][size - 11 + b] = bit; reserved[a][size - 11 + b] = true;
      }
    }

    // 데이터 배치
    var bitIndex = 0;
    var totalBits = codewords.length * 8;
    var upward = true;
    for (var col = size - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var step = 0; step < size; step++) {
        var row = upward ? size - 1 - step : step;
        for (var t = 0; t < 2; t++) {
          var cc = col - t;
          if (reserved[row][cc]) continue;
          var bitVal = 0;
          if (bitIndex < totalBits) {
            bitVal = (codewords[bitIndex >>> 3] >>> (7 - (bitIndex & 7))) & 1;
            bitIndex++;
          }
          g[row][cc] = maskFn(mask, row, cc) ? (bitVal ^ 1) : bitVal;
        }
      }
      upward = !upward;
    }

    // 포맷 정보 기록 (비트 0 = LSB)
    var fmt = bchFormat((ECC_FORMAT[ecc] << 3) | mask);
    for (var f = 0; f < 8; f++) {
      var low = (fmt >>> f) & 1;          // 비트 f
      var high = (fmt >>> (14 - f)) & 1;  // 비트 14-f
      var vr = f === 6 ? 7 : (f === 7 ? 8 : f);
      var hc = f === 6 ? 7 : (f === 7 ? 8 : f);
      g[vr][8] = low;                     // 왼쪽 위 세로
      g[8][hc] = high;                    // 왼쪽 위 가로
      g[8][size - 1 - f] = low;           // 오른쪽 위 가로
      g[size - 1 - f][8] = high;          // 왼쪽 아래 세로
    }

    return g;
  }

  function maskFn(mask, r, c) {
    switch (mask) {
      case 0: return (r + c) % 2 === 0;
      case 1: return r % 2 === 0;
      case 2: return c % 3 === 0;
      case 3: return (r + c) % 3 === 0;
      case 4: return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      case 5: return ((r * c) % 2) + ((r * c) % 3) === 0;
      case 6: return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      case 7: return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      default: return false;
    }
  }

  function penalty(g) {
    var size = g.length;
    var score = 0;
    var N1 = 3, N2 = 3, N3 = 40, N4 = 10;
    var r, c;

    // 규칙 1: 같은 색 5개 이상 연속
    for (r = 0; r < size; r++) {
      var runColor = g[r][0], runLen = 1;
      for (c = 1; c < size; c++) {
        if (g[r][c] === runColor) { runLen++; }
        else { if (runLen >= 5) score += N1 + (runLen - 5); runColor = g[r][c]; runLen = 1; }
      }
      if (runLen >= 5) score += N1 + (runLen - 5);
    }
    for (c = 0; c < size; c++) {
      var rc = g[0][c], rl = 1;
      for (r = 1; r < size; r++) {
        if (g[r][c] === rc) { rl++; }
        else { if (rl >= 5) score += N1 + (rl - 5); rc = g[r][c]; rl = 1; }
      }
      if (rl >= 5) score += N1 + (rl - 5);
    }

    // 규칙 2: 2×2 같은 색
    for (r = 0; r < size - 1; r++) {
      for (c = 0; c < size - 1; c++) {
        var v = g[r][c];
        if (v === g[r][c + 1] && v === g[r + 1][c] && v === g[r + 1][c + 1]) score += N2;
      }
    }

    // 규칙 3: 1011101 + 0000 패턴
    var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    var pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
    function matches(line, at, pat) {
      for (var i = 0; i < pat.length; i++) if (line[at + i] !== pat[i]) return false;
      return true;
    }
    for (r = 0; r < size; r++) {
      var rowLine = g[r];
      for (c = 0; c + 11 <= size; c++) {
        if (matches(rowLine, c, pat1) || matches(rowLine, c, pat2)) score += N3;
      }
    }
    for (c = 0; c < size; c++) {
      var colLine = [];
      for (r = 0; r < size; r++) colLine.push(g[r][c]);
      for (r = 0; r + 11 <= size; r++) {
        if (matches(colLine, r, pat1) || matches(colLine, r, pat2)) score += N3;
      }
    }

    // 규칙 4: 검은 비율
    var dark = 0;
    for (r = 0; r < size; r++) for (c = 0; c < size; c++) if (g[r][c]) dark++;
    var total = size * size;
    var percent = (dark * 100) / total;
    var k = Math.floor(Math.abs(percent - 50) / 5);
    score += k * N4;

    return score;
  }

  function encode(text, options) {
    var opt = options || {};
    var ecc = ECC_FORMAT[opt.ecc] !== undefined ? opt.ecc : 'M';
    var bytes = utf8Bytes(text);
    var version = opt.version || pickVersion(bytes.length, ecc);
    if (!version) throw new Error('QR 용량 초과');
    if (capacityChars(version, ecc) < bytes.length) throw new Error('QR 용량 초과');
    var codewords = buildCodewords(bytes, version, ecc);
    var mask = opt.mask;
    if (mask === undefined || mask === null) {
      var best = 0, bestScore = Infinity;
      for (var m = 0; m < 8; m++) {
        var g = buildMatrix(version, ecc, codewords, m);
        var s = penalty(g);
        if (s < bestScore) { bestScore = s; best = m; }
      }
      mask = best;
    }
    return {
      version: version,
      ecc: ecc,
      mask: mask,
      size: version * 4 + 17,
      matrix: buildMatrix(version, ecc, codewords, mask)
    };
  }

  return {
    encode: encode,
    capacityChars: capacityChars,
    pickVersion: pickVersion,
    alignmentPositions: alignmentPositions
  };
  })();


  /* ------------------------------------------------------- 캔버스 그리기 */

  /**
   * QR을 캔버스에 그립니다(흰 여백 4모듈 포함). 픽셀 크기는 모듈 배수로 맞춰 또렷하게.
   * 반환: {version, size, pixel, scale}
   */
  function drawQr(canvas, text, options) {
    var opt = options || {};
    var margin = opt.margin === undefined ? 4 : Math.max(0, Math.min(16, Math.round(opt.margin)));
    var pixelSize = Math.max(64, Math.round(opt.pixelSize || 320));
    var qr = QR.encode(text, { ecc: opt.ecc || 'M', version: opt.version, mask: opt.mask });
    var modules = qr.size + margin * 2;
    var scale = Math.max(1, Math.ceil(pixelSize / modules));
    canvas.width = modules * scale;
    canvas.height = modules * scale;
    var ctx = canvas.getContext('2d');
    if (!ctx) return { version: qr.version, size: qr.size, pixel: canvas.width, scale: scale };
    ctx.fillStyle = opt.light || '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = opt.dark || '#0f172a';
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c]) ctx.fillRect((c + margin) * scale, (r + margin) * scale, scale, scale);
      }
    }
    return { version: qr.version, size: qr.size, pixel: canvas.width, scale: scale };
  }

  function roundRect(ctx, x, y, w, h, r) {
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, r);
      return;
    }
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function centerText(ctx, text, x, y) {
    var w = typeof ctx.measureText === 'function' ? ctx.measureText(text).width : 0;
    ctx.fillText(text, x - w / 2, y);
  }

  /**
   * A4 세로(1240×1754, 150dpi) 인쇄용 포스터를 캔버스에 그립니다.
   * 스튜디오의 'A4 포스터 PNG' 버튼이 사용합니다.
   */
  function drawPoster(canvas, model, url, options) {
    var spec = posterSpec(model, url, options);
    canvas.width = spec.width;
    canvas.height = spec.height;
    var ctx = canvas.getContext('2d');
    if (!ctx) return spec;
    var font = '"Pretendard Variable", Pretendard, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

    ctx.fillStyle = spec.bg;
    ctx.fillRect(0, 0, spec.width, spec.height);

    ctx.fillStyle = spec.accent;
    ctx.fillRect(0, 0, spec.width, 18);

    ctx.textAlign = 'left';
    ctx.fillStyle = spec.muted;
    ctx.font = '600 26px ' + font;
    ctx.fillText('MOALINK', 80, 110);

    ctx.fillStyle = spec.ink;
    ctx.font = '800 58px ' + font;
    centerText(ctx, spec.title, spec.width / 2, 250);

    ctx.fillStyle = spec.muted;
    ctx.font = '500 30px ' + font;
    centerText(ctx, spec.subtitle, spec.width / 2, 310);

    ctx.fillStyle = spec.ink;
    ctx.font = '800 76px ' + font;
    centerText(ctx, spec.name, spec.width / 2, 450);

    if (spec.handle) {
      ctx.fillStyle = spec.muted;
      ctx.font = '600 32px ' + font;
      centerText(ctx, spec.handle, spec.width / 2, 500);
    }

    // QR 카드
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, spec.qr.x - 44, spec.qr.y - 44, spec.qr.size + 88, spec.qr.size + 88, 28);
    ctx.fill();

    var qr = QR.encode(url, { ecc: 'M' });
    var margin = 4;
    var modules = qr.size + margin * 2;
    var scale = Math.max(1, Math.floor(spec.qr.size / modules));
    var drawn = modules * scale;
    var ox = spec.qr.x + Math.round((spec.qr.size - drawn) / 2);
    var oy = spec.qr.y + Math.round((spec.qr.size - drawn) / 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy, drawn, drawn);
    ctx.fillStyle = '#0f172a';
    for (var r = 0; r < qr.size; r++) {
      for (var c = 0; c < qr.size; c++) {
        if (qr.matrix[r][c]) ctx.fillRect(ox + (c + margin) * scale, oy + (r + margin) * scale, scale, scale);
      }
    }

    ctx.fillStyle = spec.muted;
    ctx.font = '500 24px ' + font;
    var text = spec.urlText;
    if (text.length > 64) text = text.slice(0, 61) + '…';
    centerText(ctx, text, spec.width / 2, spec.qr.y + spec.qr.size + 110);

    ctx.fillStyle = spec.accent;
    ctx.fillRect(spec.width / 2 - 40, spec.height - 150, 80, 6);

    ctx.fillStyle = spec.muted;
    ctx.font = '600 26px ' + font;
    centerText(ctx, spec.footer, spec.width / 2, spec.height - 100);

    return spec;
  }

  /* ---------------------------------------------------------------- 내보내기 */

  return {
    VERSION: VERSION,
    PREFIX: PREFIX,
    MAX_BLOCKS: MAX_BLOCKS,
    MAX_URL_LENGTH: MAX_URL_LENGTH,
    SHARE_SOFT_LIMIT: SHARE_SOFT_LIMIT,
    THEMES: THEMES,
    PLATFORMS: PLATFORMS,
    AVATAR_COLORS: AVATAR_COLORS,
    AVATAR_EMOJIS: AVATAR_EMOJIS,
    KIND_NAME: KIND_NAME,
    // 도구
    str: str,
    trimStr: trimStr,
    clamp: clamp,
    num: num,
    formatNumber: formatNumber,
    won: won,
    escapeHtml: escapeHtml,
    initials: initials,
    sanitizeUrl: sanitizeUrl,
    // 모델
    blankModel: blankModel,
    blankBlock: blankBlock,
    normalizeBlock: normalizeBlock,
    normalizeModel: normalizeModel,
    cloneModel: cloneModel,
    isModel: isModel,
    sampleModel: sampleModel,
    themeOf: themeOf,
    // 인코딩
    encode: encode,
    decode: decode,
    shareUrl: shareUrl,
    // 검증
    validate: validate,
    hasError: hasError,
    // 렌더링
    renderHub: renderHub,
    standaloneHtml: standaloneHtml,
    // 클릭 집계
    clickKey: clickKey,
    readClicks: readClicks,
    recordClick: recordClick,
    totalClicks: totalClicks,
    // 포스터
    posterSpec: posterSpec,
    drawPoster: drawPoster,
    drawQr: drawQr,
    // QR
    qr: QR
  };
});

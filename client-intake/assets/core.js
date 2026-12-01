/*!
 * 자료담(client-intake) 코어 — 수집 항목·링크·제출 패키지·검증·문서 변환
 * 서버·계정·DB 없음. 모든 계산은 브라우저 안에서만 일어납니다.
 * 브라우저: window.JD / Node 테스트: module.exports
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.JD = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var MAX_ITEMS = 30;          // 링크·패키지 해석 상한 (무료 플랜은 10개)
  var FREE_ITEM_LIMIT = 10;
  var MAX_ANSWER = 5000;
  var CODE_PREFIX = 'JD1.';

  var LIMITS = {
    title: 80,
    studio: 40,
    client: 40,
    note: 500,
    label: 80,
    hint: 160,
    answer: MAX_ANSWER,
    name: 40,
    contact: 60,
    id: 24
  };

  var KINDS = [
    { id: 'text', name: '한 줄', input: 'text', hint: '짧은 답' },
    { id: 'long', name: '여러 줄', input: 'textarea', hint: '문단·목록' },
    { id: 'url', name: '링크', input: 'url', hint: '주소 붙여넣기' },
    { id: 'date', name: '날짜', input: 'date', hint: '연-월-일' }
  ];

  var KIND_MAP = {};
  KINDS.forEach(function (k) { KIND_MAP[k.id] = k; });

  /* --------------------------------------------------------------- 프리셋 */

  var PRESETS = [
    {
      id: 'web',
      name: '홈페이지·랜딩 제작',
      tag: '웹·디자인',
      desc: '로고·소개글·레퍼런스·도메인까지 한 번에 받고 바로 시안에 들어갑니다.',
      title: '홈페이지 제작 자료 요청',
      studio: '스튜디오 이름',
      items: [
        { label: '로고 파일', hint: 'AI·PNG·SVG 파일을 카톡이나 메일로 보내고 파일명을 적어 주세요. 없으면 "없음"이라고 써 주세요.', required: true, kind: 'text' },
        { label: '회사·서비스 소개글', hint: '3~5문장. 완성된 글이 없으면 핵심 키워드만 적어 주세요.', required: true, kind: 'long' },
        { label: '레퍼런스 사이트', hint: '마음에 드는 사이트 주소를 한 줄에 하나씩 3개까지.', required: true, kind: 'long' },
        { label: '도메인', hint: '보유 도메인이 있으면 주소, 없으면 희망 이름(예: mybrand.co.kr).', required: false, kind: 'text' },
        { label: '희망 오픈일', hint: '행사·오픈 일정이 있으면 꼭 적어 주세요.', required: true, kind: 'date' },
        { label: '참고 이미지·자료 링크', hint: '드라이브·노션 링크가 있으면 붙여 주세요.', required: false, kind: 'url' },
        { label: '연락 가능한 시간', hint: '예: 평일 오후 2시 이후 카톡.', required: false, kind: 'text' }
      ]
    },
    {
      id: 'video',
      name: '영상·카드뉴스 제작',
      tag: '영상·SNS',
      desc: '원고·제품 사진·브랜드 가이드만 받으면 촬영·편집이 막히지 않습니다.',
      title: '영상·카드뉴스 제작 자료 요청',
      studio: '스튜디오 이름',
      items: [
        { label: '원고·대본', hint: '없으면 "원고 필요"라고 적어 주세요. 초안을 잡아 드립니다.', required: true, kind: 'long' },
        { label: '제품 사진 준비 상태', hint: '직접 촬영 / 사진 제공 / 촬영 대행 중 하나와 전달 방법을 적어 주세요.', required: true, kind: 'text' },
        { label: '톤앤매너', hint: '예: 밝고 친근한 / 차분하고 전문적인.', required: true, kind: 'text' },
        { label: '브랜드 가이드', hint: '컬러 코드·폰트·쓰면 안 되는 표현이 있으면 적어 주세요.', required: false, kind: 'long' },
        { label: '자막·로고 사용', hint: '자막 넣기/빼기, 로고 위치(좌상단 등).', required: false, kind: 'text' },
        { label: '마감 희망일', hint: '게시 예정일이 있으면 그 날짜로.', required: true, kind: 'date' },
        { label: '참고 영상 링크', hint: '분위기가 비슷한 영상 주소.', required: false, kind: 'url' }
      ]
    },
    {
      id: 'tax',
      name: '세무·기장/종소세 대행',
      tag: '세무·회계',
      desc: '서류·경비 내역을 미리 받아 신고 기간에 전화만 돌리지 않게 합니다.',
      title: '종합소득세 신고 자료 요청',
      studio: '세무사무소 이름',
      items: [
        { label: '사업자등록증 사본', hint: '파일명을 적고 카톡·메일로 보내 주세요. 주민등록번호 뒷자리는 가려도 됩니다.', required: true, kind: 'text' },
        { label: '홈택스 조회 가능 여부', hint: '아이디로 조회가 되는지만 알려 주세요. 비밀번호는 절대 적지 마세요.', required: true, kind: 'text' },
        { label: '매출 자료', hint: '작년 매출 합계와 주요 매출처. 홈택스 조회가 되면 "조회 가능"이라고만 적어도 됩니다.', required: true, kind: 'long' },
        { label: '경비 내역', hint: '카드·현금영수증 사용 내역(연 합계). 자료 파일이 있으면 파일명을 적어 주세요.', required: true, kind: 'long' },
        { label: '3.3% 인적용역 수입', hint: '있으면 합계 금액. 없으면 "없음".', required: false, kind: 'text' },
        { label: '부양가족', hint: '배우자·자녀·부모 중 등록할 사람과 관계.', required: false, kind: 'text' },
        { label: '상담 희망일', hint: '통화 가능한 날짜.', required: false, kind: 'date' }
      ]
    },
    {
      id: 'consult',
      name: '사주·컨설팅 의뢰',
      tag: '상담·컨설팅',
      desc: '생년월일·질문지를 미리 받아 상담 시간을 낭비하지 않습니다.',
      title: '상담 신청 자료 요청',
      studio: '상담소 이름',
      items: [
        { label: '생년월일', hint: '예: 1990-05-15 (양력). 음력이면 "음력"이라고 함께 적어 주세요.', required: true, kind: 'text' },
        { label: '태어난 시간', hint: '예: 오전 7시 30분. 모르면 "모름".', required: true, kind: 'text' },
        { label: '질문지', hint: '최대 3개. 예: 이직 시기, 올해 사업운.', required: true, kind: 'long' },
        { label: '성별', hint: '선택 사항입니다.', required: false, kind: 'text' },
        { label: '현재 고민', hint: '상담에서 먼저 다뤘으면 하는 상황.', required: false, kind: 'long' },
        { label: '상담 희망일', hint: '가능한 날짜.', required: false, kind: 'date' },
        { label: '받는 방법', hint: '카톡 / 전화 / 줌 중 하나.', required: false, kind: 'text' }
      ]
    }
  ];

  var PRESET_MAP = {};
  PRESETS.forEach(function (p) { PRESET_MAP[p.id] = p; });

  /* --------------------------------------------------------------- 문자열 */

  function copy(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clean(value, max) {
    var s = value == null ? '' : String(value);
    s = s.replace(/\r\n?/g, '\n')
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .trim();
    if (max && s.length > max) s = s.slice(0, max).trim();
    return s;
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function oneLine(value, max) {
    var s = String(value == null ? '' : value).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
    if (max && s.length > max) s = s.slice(0, max - 1) + '…';
    return s;
  }

  function uid(prefix) {
    var n = Math.random().toString(36).slice(2, 8);
    return (prefix || 'i') + n;
  }

  function hash(text) {
    var s = String(text == null ? '' : text);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h.toString(36);
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function formatDateTime(iso) {
    var d = iso ? new Date(iso) : new Date();
    if (isNaN(d.getTime())) return '';
    var k = new Date(d.getTime() + 9 * 3600 * 1000); // KST 고정 표기
    return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate()) +
      ' ' + pad2(k.getUTCHours()) + ':' + pad2(k.getUTCMinutes());
  }

  function daysUntil(due, today) {
    var a = parseDateOnly(due);
    var b = parseDateOnly(today);
    if (a === null || b === null) return null;
    return Math.round((a - b) / 86400000);
  }

  function parseDateOnly(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value == null ? '' : value).trim());
    if (!m) return null;
    var y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    var t = Date.UTC(y, mo - 1, d);
    var chk = new Date(t);
    if (chk.getUTCFullYear() !== y || chk.getUTCMonth() !== mo - 1 || chk.getUTCDate() !== d) return null;
    return t;
  }

  function dday(due, today) {
    var diff = daysUntil(due, today);
    if (diff === null) return { diff: null, label: '', overdue: false };
    if (diff > 0) return { diff: diff, label: 'D-' + diff, overdue: false };
    if (diff === 0) return { diff: 0, label: 'D-DAY', overdue: false };
    return { diff: diff, label: 'D+' + Math.abs(diff) + ' 마감 지남', overdue: true };
  }

  function todayStamp() {
    var k = new Date(Date.now() + 9 * 3600 * 1000);
    return k.getUTCFullYear() + '-' + pad2(k.getUTCMonth() + 1) + '-' + pad2(k.getUTCDate());
  }

  /* --------------------------------------------------------------- 모델 */

  function preset(id) {
    return PRESET_MAP[id] || null;
  }

  function fromPreset(id) {
    var p = preset(id) || PRESETS[0];
    return normalizeForm({
      title: p.title,
      studio: p.studio,
      items: p.items.map(function (it) { return copy(it); })
    });
  }

  function defaultForm() {
    return fromPreset('web');
  }

  function normalizeItem(raw, index) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var label = clean(src.label, LIMITS.label);
    var hint = clean(src.hint, LIMITS.hint);
    var kind = KIND_MAP[src.kind] ? src.kind : 'text';
    var id = clean(src.id, LIMITS.id).replace(/[^A-Za-z0-9_-]/g, '');
    if (!id) id = 'i' + (index + 1) + hash(label + ':' + index + ':' + Math.random()).slice(0, 4);
    return { id: id, label: label, hint: hint, required: src.required === true, kind: kind };
  }

  function normalizeForm(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var list = Array.isArray(src.items) ? src.items : [];
    var items = [];
    var seen = {};
    for (var i = 0; i < list.length && items.length < MAX_ITEMS; i++) {
      var item = normalizeItem(list[i], items.length);
      if (!item.label) continue;          // 이름 없는 항목은 링크·패키지에서 제외
      if (seen[item.id]) item.id = item.id + '-' + (items.length + 1);
      seen[item.id] = true;
      items.push(item);
    }
    return {
      v: VERSION,
      title: clean(src.title, LIMITS.title),
      studio: clean(src.studio, LIMITS.studio),
      client: clean(src.client, LIMITS.client),
      due: parseDateOnly(src.due) === null ? '' : clean(src.due, 10),
      note: clean(src.note, LIMITS.note),
      items: items
    };
  }

  function formStats(form) {
    var f = normalizeForm(form);
    var required = 0;
    f.items.forEach(function (it) { if (it.required) required += 1; });
    return {
      total: f.items.length,
      required: required,
      optional: f.items.length - required,
      blanks: (Array.isArray(form && form.items) ? form.items.length : 0) - f.items.length
    };
  }

  function canAddItem(count) {
    return Number(count) < FREE_ITEM_LIMIT;
  }

  function answerFor(answers, id) {
    var v = answers && typeof answers === 'object' ? answers[id] : '';
    return clean(v, LIMITS.answer);
  }

  function answerState(form, answers) {
    var f = normalizeForm(form);
    var rows = f.items.map(function (it) {
      var value = answerFor(answers, it.id);
      return {
        id: it.id, label: it.label, required: it.required, kind: it.kind,
        value: value, filled: value.length > 0
      };
    });
    var filled = rows.filter(function (r) { return r.filled; });
    var missingRequired = rows.filter(function (r) { return r.required && !r.filled; });
    return {
      rows: rows,
      total: rows.length,
      filledCount: filled.length,
      requiredCount: rows.filter(function (r) { return r.required; }).length,
      filledRequired: rows.filter(function (r) { return r.required && r.filled; }).length,
      missingRequired: missingRequired,
      percent: rows.length ? Math.round((filled.length / rows.length) * 100) : 0,
      complete: missingRequired.length === 0
    };
  }

  function isLikelyUrl(value) {
    return /^https?:\/\/\S+\.\S+/i.test(String(value || '').trim()) ||
      /^www\.\S+\.\S+/i.test(String(value || '').trim());
  }

  function validate(form, answers, options) {
    var opts = options || {};
    var state = answerState(form, answers);
    var missingRequired = state.missingRequired.map(function (r) { return r.label; });
    var needConsent = opts.consent !== true;
    var needName = clean(opts.name, LIMITS.name).length === 0;
    var warnings = [];
    state.rows.forEach(function (row) {
      if (!row.filled) return;
      if (row.kind === 'url' && !isLikelyUrl(row.value)) {
        warnings.push('"' + row.label + '" 주소가 http:// 또는 www. 로 시작하지 않습니다.');
      }
    });
    var errors = [];
    if (needName) errors.push('작성자 이름을 적어 주세요.');
    if (missingRequired.length) errors.push('필수 항목 ' + missingRequired.length + '개가 비어 있습니다.');
    if (needConsent) errors.push('자료 전달 동의에 체크해 주세요.');
    return {
      ok: errors.length === 0,
      errors: errors,
      missingRequired: missingRequired,
      needConsent: needConsent,
      needName: needName,
      warnings: warnings,
      state: state
    };
  }

  /* --------------------------------------------------------------- 인코딩 */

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

  function toBase64Url(str) {
    return b64encode(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(token) {
    var b64 = String(token == null ? '' : token).replace(/-/g, '+').replace(/_/g, '/').replace(/\s+/g, '');
    while (b64.length % 4) b64 += '=';
    return b64decode(b64);
  }

  /* 수집 링크: 항목 정의만 담는다 (의뢰인 답변은 담기지 않음) */
  function encodeForm(form) {
    var f = normalizeForm(form);
    var packed = {
      v: VERSION,
      t: f.title,
      s: f.studio,
      c: f.client,
      d: f.due,
      m: f.note,
      i: f.items.map(function (it) {
        return [it.id, it.label, it.hint, it.required ? 1 : 0, it.kind];
      })
    };
    return toBase64Url(JSON.stringify(packed));
  }

  function decodeForm(token) {
    var raw = String(token == null ? '' : token).trim();
    if (!raw) return null;
    if (/^(?:d=|#d=)/.test(raw)) raw = raw.replace(/^(?:#)?d=/, '');
    if (raw.length > 24000) return null;
    try {
      var obj = JSON.parse(fromBase64Url(raw));
      if (!obj || obj.v !== VERSION || !Array.isArray(obj.i)) return null;
      var form = normalizeForm({
        title: obj.t, studio: obj.s, client: obj.c, due: obj.d, note: obj.m,
        items: obj.i.map(function (row) {
          if (!Array.isArray(row)) return null;
          return { id: row[0], label: row[1], hint: row[2], required: row[3] === 1 || row[3] === true, kind: row[4] };
        })
      });
      return form.items.length ? form : null;
    } catch (e) {
      return null;
    }
  }

  function extractToken(input) {
    var s = String(input == null ? '' : input).trim();
    if (!s) return '';
    var m = /(?:[#?&]|^)d=([A-Za-z0-9_-]+)/.exec(s);
    if (m) return m[1];
    if (s.indexOf(CODE_PREFIX) === 0) return CODE_PREFIX + s.slice(CODE_PREFIX.length).replace(/\s+/g, '');
    return s.replace(/\s+/g, '');
  }

  function buildFillUrl(base, form) {
    var prefix = String(base == null ? 'fill.html' : base).split('#')[0];
    return prefix + '#d=' + encodeForm(form);
  }

  /* --------------------------------------------------------- 제출 패키지 */

  function makePayload(form, answers, meta) {
    var m = meta || {};
    var f = normalizeForm(form);
    var state = answerState(f, answers);
    var map = {};
    state.rows.forEach(function (row) {
      if (row.value) map[row.id] = row.value;
    });
    return {
      v: VERSION,
      at: m.submittedAt || new Date().toISOString(),
      c: m.consent === true,
      who: { n: clean(m.name, LIMITS.name), c: clean(m.contact, LIMITS.contact) },
      form: {
        title: f.title, studio: f.studio, client: f.client, due: f.due, note: f.note,
        items: f.items.map(function (it) {
          return { id: it.id, label: it.label, required: it.required, kind: it.kind };
        })
      },
      answers: map
    };
  }

  function makePackage(form, answers, meta) {
    return CODE_PREFIX + toBase64Url(JSON.stringify(makePayload(form, answers, meta)));
  }

  function payloadFromObject(obj) {
    if (!obj || typeof obj !== 'object') return null;
    if (obj.v !== VERSION) return null;
    if (!obj.form || !Array.isArray(obj.form.items) || !obj.form.items.length) return null;
    var form = normalizeForm({
      title: obj.form.title, studio: obj.form.studio, client: obj.form.client,
      due: obj.form.due, note: obj.form.note,
      items: obj.form.items
    });
    if (!form.items.length) return null;
    var answers = {};
    var src = obj.answers && typeof obj.answers === 'object' ? obj.answers : {};
    form.items.forEach(function (it) {
      var v = clean(src[it.id], LIMITS.answer);
      if (v) answers[it.id] = v;
    });
    var at = clean(obj.at, 40);
    return {
      version: VERSION,
      submittedAt: at || '',
      when: formatDateTime(at),
      consent: obj.c === true,
      who: {
        name: clean(obj.who && obj.who.n, LIMITS.name),
        contact: clean(obj.who && obj.who.c, LIMITS.contact)
      },
      form: form,
      answers: answers,
      state: answerState(form, answers)
    };
  }

  function parsePackage(input) {
    var text = typeof input === 'string' ? input.trim() : input;
    if (text && typeof text === 'object') {
      if (text.version === VERSION && text.form && text.answers) return text;
      return payloadFromObject(text);
    }
    if (!text) return null;
    var s = String(text);
    if (s.length > 400000) return null;

    // JSON(사람이 읽는 다운로드 파일) 우선
    if (s.charAt(0) === '{') {
      try {
        var obj = JSON.parse(s);
        if (obj && obj.code) return parsePackage(String(obj.code));
        return payloadFromObject(obj);
      } catch (e) { /* 아래 코드 경로로 */ }
    }

    var at = s.indexOf(CODE_PREFIX);
    if (at < 0) return null;
    var rest = s.slice(at + CODE_PREFIX.length).replace(/\s+/g, '');
    var match = /^[A-Za-z0-9_-]+/.exec(rest);
    if (!match) return null;
    try {
      var payload = JSON.parse(fromBase64Url(match[0]));
      return payloadFromObject(payload);
    } catch (e) {
      return null;
    }
  }

  function packageToJSON(pkg) {
    var p = typeof pkg === 'string' ? parsePackage(pkg) : pkg;
    if (!p) return '';
    return JSON.stringify(makePayload(p.form, p.answers, {
      submittedAt: p.submittedAt, consent: p.consent,
      name: p.who.name, contact: p.who.contact
    }), null, 2);
  }

  /* --------------------------------------------------------------- 문서 */

  function mdCell(value) {
    return String(value == null ? '' : value)
      .replace(/\|/g, '\\|')
      .replace(/\r\n?/g, '\n')
      .replace(/\n/g, '<br>');
  }

  function statusLabel(row) {
    if (row.filled) return '완료';
    return row.required ? '미입력(필수)' : '미입력(선택)';
  }

  function packageToMarkdown(pkg) {
    var p = typeof pkg === 'string' ? parsePackage(pkg) : pkg;
    if (!p) return '';
    var s = p.state;
    var lines = [];
    lines.push('# ' + (p.form.title || '자료 정리'));
    lines.push('');
    if (p.form.studio) lines.push('- 보낸 곳: ' + p.form.studio);
    if (p.who.name) lines.push('- 작성자: ' + p.who.name + (p.who.contact ? ' (' + p.who.contact + ')' : ''));
    if (p.form.client) lines.push('- 의뢰인: ' + p.form.client);
    if (p.form.due) lines.push('- 마감: ' + p.form.due + ' (' + dday(p.form.due, todayStamp()).label + ')');
    lines.push('- 제출: ' + (p.when || '-'));
    lines.push('- 진행: 필수 ' + s.filledRequired + '/' + s.requiredCount + ' · 전체 ' + s.filledCount + '/' + s.total + ' (' + s.percent + '%)');
    lines.push('- 자료 전달 동의: ' + (p.consent ? '예' : '아니오'));
    lines.push('');
    lines.push('| # | 항목 | 구분 | 상태 | 내용 |');
    lines.push('| --- | --- | --- | --- | --- |');
    s.rows.forEach(function (row, i) {
      lines.push('| ' + (i + 1) + ' | ' + mdCell(row.label) + ' | ' +
        (row.required ? '필수' : '선택') + ' | ' + statusLabel(row) + ' | ' +
        mdCell(row.value || '-') + ' |');
    });
    if (s.missingRequired.length) {
      lines.push('');
      lines.push('## 아직 받지 못한 필수 항목');
      s.missingRequired.forEach(function (row) { lines.push('- ' + row.label); });
    }
    if (p.form.note) {
      lines.push('');
      lines.push('## 요청 메모');
      lines.push(p.form.note);
    }
    lines.push('');
    lines.push('> 자료담으로 정리함 · 입력 내용은 서버에 저장되지 않았습니다.');
    return lines.join('\n');
  }

  function packageToText(pkg, options) {
    var p = typeof pkg === 'string' ? parsePackage(pkg) : pkg;
    if (!p) return '';
    var opts = options || {};
    var s = p.state;
    var lines = [];
    lines.push('[자료담] ' + (p.form.title || '자료') + ' 도착');
    lines.push('작성자: ' + (p.who.name || '-') + (p.who.contact ? ' / ' + p.who.contact : ''));
    lines.push('제출: ' + (p.when || '-') + ' · 필수 ' + s.filledRequired + '/' + s.requiredCount +
      ' · 전체 ' + s.filledCount + '/' + s.total);
    lines.push('');
    s.rows.forEach(function (row) {
      var mark = row.filled ? '•' : '○';
      lines.push(mark + ' ' + row.label + ': ' + (row.filled ? oneLine(row.value, 80) : '미입력'));
    });
    if (s.missingRequired.length) {
      lines.push('');
      lines.push('아직 필요한 필수 항목: ' + s.missingRequired.map(function (r) { return r.label; }).join(', '));
    }
    if (opts.code) {
      lines.push('');
      lines.push(opts.code);
    }
    return lines.join('\n');
  }

  /* --------------------------------------------------------- 판매자 문구 */

  function requestMessage(form, url, channel) {
    var f = normalizeForm(form);
    var stats = formStats(f);
    var dd = f.due ? dday(f.due, todayStamp()) : null;
    var greet = f.client ? f.client + '님, 안녕하세요.' : '안녕하세요.';
    var dueLine = f.due ? f.due + (dd && dd.label ? ' (' + dd.label + ')' : '') : '협의';
    var link = url || '(링크를 먼저 만들어 주세요)';
    if (channel === 'mail') {
      return [
        '제목: [' + (f.title || '자료 요청') + '] 자료 요청' + (f.due ? ' (' + f.due + '까지)' : ''),
        '',
        greet,
        (f.title || '작업') + ' 진행을 위해 아래 링크에서 자료를 받고 있습니다.',
        '필수 ' + stats.required + '개만 채우면 되고, 3분이면 끝납니다.',
        '',
        '▶ 자료 작성 링크: ' + link,
        '▶ 마감: ' + dueLine,
        '▶ 항목: 필수 ' + stats.required + '개 / 전체 ' + stats.total + '개',
        '',
        '작성을 마치면 화면에 JD1로 시작하는 코드가 나옵니다. 그 코드를 복사해 이 메일로 회신해 주세요.',
        f.note ? '\n' + f.note : '',
        '',
        (f.studio || '')
      ].join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    return [
      '[자료담] ' + (f.title || '자료 요청') + ' 드립니다',
      '',
      greet,
      '아래 링크에서 필요한 자료 ' + stats.required + '개를 적어 주세요.',
      '· 마감: ' + dueLine,
      '· 소요: 약 3분',
      link,
      '',
      '작성 후 화면에 나오는 JD1 코드를 복사해서 이 대화로 보내 주세요.',
      f.note ? '\n' + f.note : ''
    ].join('\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function safeFileName(text, fallback) {
    var base = oneLine(text, 40).replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-').replace(/^[.-]+|[.-]+$/g, '');
    return base || (fallback || 'jaryodam');
  }

  function fileStamp() {
    var k = new Date(Date.now() + 9 * 3600 * 1000);
    return k.getUTCFullYear() + pad2(k.getUTCMonth() + 1) + pad2(k.getUTCDate());
  }

  return {
    VERSION: VERSION,
    MAX_ITEMS: MAX_ITEMS,
    FREE_ITEM_LIMIT: FREE_ITEM_LIMIT,
    MAX_ANSWER: MAX_ANSWER,
    CODE_PREFIX: CODE_PREFIX,
    LIMITS: LIMITS,
    KINDS: KINDS,
    PRESETS: PRESETS,
    preset: preset,
    fromPreset: fromPreset,
    defaultForm: defaultForm,
    copy: copy,
    clean: clean,
    oneLine: oneLine,
    escapeHtml: escapeHtml,
    uid: uid,
    hash: hash,
    formatDateTime: formatDateTime,
    parseDateOnly: parseDateOnly,
    daysUntil: daysUntil,
    dday: dday,
    todayStamp: todayStamp,
    normalizeItem: normalizeItem,
    normalizeForm: normalizeForm,
    formStats: formStats,
    canAddItem: canAddItem,
    answerState: answerState,
    validate: validate,
    isLikelyUrl: isLikelyUrl,
    encodeForm: encodeForm,
    decodeForm: decodeForm,
    extractToken: extractToken,
    buildFillUrl: buildFillUrl,
    makePayload: makePayload,
    makePackage: makePackage,
    parsePackage: parsePackage,
    packageToJSON: packageToJSON,
    packageToMarkdown: packageToMarkdown,
    packageToText: packageToText,
    requestMessage: requestMessage,
    mdCell: mdCell,
    safeFileName: safeFileName,
    fileStamp: fileStamp
  };
});

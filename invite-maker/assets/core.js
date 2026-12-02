/* 초대한장(InviteMaker) 코어 — 행사·팝업·클래스·소모임 모바일 초대장 생성기
 * 브라우저(window.Invite)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0.
 * QR 인코더는 같은 저장소 link-hub/assets/core.js 의 검증된 구현을 그대로 씁니다(외부 API 없음).
 * 입력값은 서버로 보내지 않습니다. 공유 링크에는 입력한 내용이 압축되어 담깁니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Invite = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var URL_PREFIX = 'IV1.';
  var STORE_NOTE = '입력한 내용은 서버로 전송·저장되지 않습니다. 공유 링크에는 초대장 내용이 압축되어 담기고, 링크를 받은 사람의 브라우저에서만 열립니다.';
  var LIMIT = { title: 50, subtitle: 90, hostName: 30, hostDesc: 60, venue: 40, address: 60,
    floor: 18, note: 160, contact: 40, price: 30, capacity: 30, dress: 40,
    bank: 16, account: 40, holder: 16, url: 400, itemLabel: 16, itemText: 70 };

  /* --------------------------------------------------------------- 4종 초대장 */

  var KINDS = [
    {
      id: 'popup', name: '팝업스토어 · 오픈 초대장', short: '팝업스토어', emoji: '🛍️',
      tag: '팝업 · 오픈 초대', label: 'OPEN',
      desc: '행사명·기간·층수·오픈 혜택 3줄·사전 예약 링크까지 한 장에.',
      itemsTitle: '오픈 혜택', cta: '사전 예약하기', reserve: '예약·문의 링크',
      scheduleLabel: '기간', venueLabel: '장소'
    },
    {
      id: 'class', name: '원데이 클래스 · 워크숍 안내장', short: '원데이 클래스', emoji: '🎨',
      tag: '클래스 · 워크숍', label: 'CLASS',
      desc: '클래스명·일시·정원·참가비·준비물과 커리큘럼, 신청 폼 링크.',
      itemsTitle: '준비물 & 커리큘럼', cta: '신청하기', reserve: '신청 폼·오픈채팅',
      scheduleLabel: '일시', venueLabel: '장소'
    },
    {
      id: 'seminar', name: '세미나 · 네트워킹 모임 초대장', short: '세미나·네트워킹', emoji: '🎤',
      tag: '세미나 · 네트워킹', label: 'TALK',
      desc: '주제·연사 소개·타임테이블·오시는 길·참석 신청 버튼.',
      itemsTitle: '타임테이블', cta: '참석 신청', reserve: '참석 신청 링크',
      scheduleLabel: '일시', venueLabel: '장소'
    },
    {
      id: 'party', name: '프라이빗 파티 · 소규모 모임 초대장', short: '프라이빗 파티', emoji: '🥂',
      tag: '프라이빗 파티', label: 'INVITE',
      desc: '드레스코드·일시·장소·회비 계좌 복사 버튼까지.',
      itemsTitle: '저녁 순서', cta: '참석 알리기', reserve: '참석 회신 링크',
      scheduleLabel: '일시', venueLabel: '장소'
    }
  ];

  var KIND_MAP = {};
  for (var ki = 0; ki < KINDS.length; ki++) KIND_MAP[KINDS[ki].id] = KINDS[ki];

  /* ------------------------------------------------------------------ 테마 5종 */

  var THEMES = [
    {
      id: 'cream', name: '에디토리얼 크림', short: '크림', desc: '잡지 같은 종이 질감 · 어떤 행사에나',
      bg: '#faf4e9', ink: '#2b2620', muted: '#7d7163', card: '#fffdf7', line: '#e7dcc8',
      accent: '#9a5b32', accentInk: '#fffaf3', chip: '#f0e5d3', hero: '#f3e8d5'
    },
    {
      id: 'dark', name: '모던 다크', short: '다크', desc: '무대·파티·나이트 이벤트에',
      bg: '#15120f', ink: '#f5ece1', muted: '#b6a892', card: '#211c17', line: '#3a3128',
      accent: '#e8b04b', accentInk: '#1c1206', chip: '#2b231c', hero: '#241e18'
    },
    {
      id: 'green', name: '보태니컬 그린', short: '그린', desc: '식물·플리마켓·웰니스 클래스',
      bg: '#eef4ec', ink: '#17281c', muted: '#5d7464', card: '#fbfdf9', line: '#cfdfd1',
      accent: '#2f6b45', accentInk: '#ffffff', chip: '#e0ecdF', hero: '#e5efe3'
    },
    {
      id: 'coral', name: '파스텔 코랄', short: '코랄', desc: '파티·베이비·브라이덜 셀럽',
      bg: '#fff1ec', ink: '#3a1f1a', muted: '#8a6359', card: '#fffaf7', line: '#f3d6cc',
      accent: '#d9573f', accentInk: '#ffffff', chip: '#fbe2d9', hero: '#ffe8e0'
    },
    {
      id: 'sky', name: '스카이 블루', short: '블루', desc: '세미나·비즈니스·네트워킹',
      bg: '#eef4fb', ink: '#14243a', muted: '#5f7288', card: '#fbfdff', line: '#d3e1f0',
      accent: '#2f6bab', accentInk: '#ffffff', chip: '#e2edf9', hero: '#e6f0fb'
    }
  ];

  var THEME_MAP = {};
  for (var hi = 0; hi < THEMES.length; hi++) THEME_MAP[THEMES[hi].id] = THEMES[hi];

  /* ------------------------------------------------------- 실무 프리셋 4종(샘플) */

  var PRESETS = [
    {
      id: 'popup', kind: 'popup', theme: 'cream', name: '팝업스토어 · 오픈 초대장', emoji: '🛍️',
      blurb: '오픈 혜택 3줄 + 사전 예약 링크',
      state: {
        title: '무드 팝업 스토어 오픈',
        subtitle: '겨울 한정, 크리스마스 에디션을 가장 먼저.',
        hostName: '무드 (MOOD)',
        hostDesc: '성수동에서 시작한 리빙 편집숍',
        startDate: '2026-12-05', startTime: '11:00', endDate: '2026-12-21', endTime: '21:00',
        venue: '무드 성수 쇼룸', address: '서울 성동구 연무장길 42', floor: '1층 102호',
        price: '', capacity: '',
        items: [
          { label: '오픈 20% 할인', text: '12.05–12.07 첫 3일, 전 품목 20% (일부 제외)' },
          { label: '선착순 굿즈', text: '하루 100명, 오픈 스페셜 에코백 증정' },
          { label: '포토 부스', text: '크리스마스 트리 포토존에서 즉석 사진 촬영' }
        ],
        reserveLabel: '사전 예약하기', reserveUrl: 'https://forms.gle/mood-popup',
        note: '주차 공간이 없습니다. 대중교통을 이용해 주세요.',
        contact: '010-2345-6789'
      }
    },
    {
      id: 'class', kind: 'class', theme: 'green', name: '원데이 클래스 · 워크숍 안내장', emoji: '🎨',
      blurb: '정원·참가비·준비물 + 커리큘럼',
      state: {
        title: '원데이 도자기 클래스',
        subtitle: '흙 한 덩이로 나만의 머그컵을 만드는 3시간.',
        hostName: '스튜디오 모래',
        hostDesc: '성동구 도자기 공방 · 8인 소수 정예',
        startDate: '2026-12-12', startTime: '14:00', endDate: '2026-12-12', endTime: '17:00',
        venue: '스튜디오 모래', address: '서울 성동구 성수이로7길 18', floor: '2층',
        price: '참가비 65,000원', capacity: '정원 8명 · 선착순',
        items: [
          { label: '준비물', text: '앞치마만 가져오세요. 흙·도구·유약은 모두 준비됩니다.' },
          { label: '커리큘럼', text: '흙 반죽 → 물레 성형 → 손잡이 붙이기와 마감' },
          { label: '소성 안내', text: '2주 뒤 초벌·재벌 소성 후 픽업 또는 택배로 보내 드립니다.' }
        ],
        reserveLabel: '신청하기', reserveUrl: 'https://forms.gle/morae-class',
        note: '수업 10분 전까지 도착해 주세요. 3일 전까지 취소 시 전액 환불됩니다.',
        contact: '카카오톡 @studiomorae'
      }
    },
    {
      id: 'seminar', kind: 'seminar', theme: 'sky', name: '세미나 · 네트워킹 모임 초대장', emoji: '🎤',
      blurb: '연사 소개 + 타임테이블 4줄',
      state: {
        title: '2027 부동산·세금 전망 세미나',
        subtitle: '금리와 세제 개편, 내년에 무엇이 달라지나.',
        hostName: '연사 · 김도현 세무사',
        hostDesc: '택스온 대표 · 세금 칼럼 7년',
        startDate: '2026-12-18', startTime: '19:30', endDate: '2026-12-18', endTime: '21:30',
        venue: '코워크 성수 이벤트홀', address: '서울 성동구 아차산로 104', floor: '3층',
        price: '참가비 20,000원', capacity: '정원 40명',
        items: [
          { label: '19:30', text: '접수 및 네트워킹 (커피·간단한 다과)' },
          { label: '20:00', text: '2027 세제 개편 핵심 5가지 — 김도현 세무사' },
          { label: '20:40', text: '금리 전망과 부동산 시장 — 박새롬 애널리스트' },
          { label: '21:10', text: '질의응답 및 자유 네트워킹' }
        ],
        reserveLabel: '참석 신청', reserveUrl: 'https://forms.gle/richlab-seminar',
        note: '참석 신청 후 당일 취소는 다음 회차 우선 좌석으로 대체해 드립니다.',
        contact: '카카오톡 @richlab'
      }
    },
    {
      id: 'party', kind: 'party', theme: 'dark', name: '프라이빗 파티 · 소규모 모임 초대장', emoji: '🥂',
      blurb: '드레스코드 + 회비 계좌 복사',
      state: {
        title: '송년 프라이빗 파티',
        subtitle: '한 해를 마무리하는 작은 저녁, 함께해 주세요.',
        hostName: '호스트 · 지우',
        hostDesc: '명함 한 장이면 충분한 12명의 소모임',
        startDate: '2026-12-27', startTime: '18:30', endDate: '2026-12-27', endTime: '22:00',
        venue: '레스토랑 온유', address: '서울 강남구 테헤란로12길 8', floor: '2층 룸',
        price: '회비 30,000원', capacity: '12명 · 초대 전용',
        dressCode: '스마트 캐주얼 · 포인트는 한 가지 색으로',
        bank: '국민은행', account: '123-45-678901', holder: '지우',
        items: [
          { label: '18:30', text: '웰컴 드링크와 함께 가볍게 인사' },
          { label: '19:30', text: '저녁 식사 (코스 5)' },
          { label: '21:00', text: '올해의 한 줄 나누기 · 선물 교환' }
        ],
        reserveLabel: '참석 알리기', reserveUrl: 'https://open.kakao.com/o/songyeon',
        note: '회비는 12.23까지 계좌로 부탁드립니다. 3일 전까지 취소 시 전액 환불.',
        contact: '010-1234-5678'
      }
    }
  ];

  var PRESET_MAP = {};
  for (var pi = 0; pi < PRESETS.length; pi++) PRESET_MAP[PRESETS[pi].id] = PRESETS[pi];

  /* ------------------------------------------------------------------ 문자열 */

  function str(v) { return v === undefined || v === null ? '' : String(v); }

  function oneLine(v) { return str(v).replace(/[\r\n\t]+/g, ' ').trim(); }

  function clip(v, max) {
    var s = oneLine(v);
    return s.length > max ? s.slice(0, max) : s;
  }

  function escapeHtml(v) {
    return str(v)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(v) {
    var s = str(v).trim();
    if (!s) return '';
    if (!/^(https?:\/\/|mailto:|tel:)/i.test(s)) return '';
    if (/[\s<>"']/.test(s)) return '';
    return s;
  }

  function utf8Bytes(text) {
    var s = str(text);
    var out = [];
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
      else if (c >= 0xd800 && c <= 0xdbff) {
        out.push(0xed, 0xa0 | ((c >> 6) & 15), 0x80 | (c & 63));
      } else if (c >= 0xdc00 && c <= 0xdfff) {
        out.push(0xed, 0xb0 | ((c >> 6) & 15), 0x80 | (c & 63));
      } else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    }
    return Uint8Array.from(out);
  }

  /* UTF-16 코드 단위 스트림 — 한글을 2바이트로 담아 UTF-8보다 짧게 만듭니다. */
  function unitBytes(text) {
    var s = str(text);
    var out = new Uint8Array(s.length * 2);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      out[i * 2] = c & 255;
      out[i * 2 + 1] = (c >> 8) & 255;
    }
    return out;
  }

  function unitsToString(bytes) {
    var s = '';
    for (var i = 0; i + 1 < bytes.length; i += 2) s += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
    return s;
  }

  /* ----------------------------------------------------------- LZ 압축(자체 구현) */
  /* 토큰 1바이트에 8개 플래그. 리터럴 1바이트, 참조 2바이트(오프셋 12bit + 길이 4bit). */

  function lzCompress(input) {
    var out = [];
    var n = input.length;
    var i = 0;
    var flags = 0, flagCount = 0, flagPos = -1;
    function put(b) { out.push(b & 255); }
    function putFlag(bit) {
      if (flagCount === 0) { flagPos = out.length; out.push(0); }
      if (bit) out[flagPos] |= (1 << flagCount);
      flagCount = (flagCount + 1) & 7;
    }
    while (i < n) {
      var bestLen = 0, bestOff = 0;
      var start = i > 4095 ? i - 4095 : 0;
      for (var j = i - 1; j >= start; j--) {
        var len = 0;
        while (len < 18 && i + len < n && input[j + len] === input[i + len]) len++;
        if (len > bestLen) {
          bestLen = len; bestOff = i - j;
          if (len === 18) break;
        }
      }
      if (bestLen >= 3) {
        putFlag(1);
        var code = ((bestOff - 1) << 4) | (bestLen - 3);
        put(code >> 8); put(code & 255);
        i += bestLen;
      } else {
        putFlag(0);
        put(input[i]);
        i += 1;
      }
    }
    return Uint8Array.from(out);
  }

  function lzDecompress(input) {
    var out = [];
    var i = 0, flags = 0, bit = 0;
    while (i < input.length) {
      if (bit === 0) { flags = input[i]; i += 1; }
      var isRef = (flags >> bit) & 1;
      bit = (bit + 1) & 7;
      if (isRef) {
        if (i + 1 >= input.length) throw new Error('데이터가 잘렸습니다');
        var code = (input[i] << 8) | input[i + 1];
        i += 2;
        var off = (code >> 4) + 1;
        var len = (code & 15) + 3;
        var from = out.length - off;
        if (from < 0) throw new Error('데이터가 올바르지 않습니다');
        for (var k = 0; k < len; k++) out.push(out[from + k]);
      } else {
        if (i >= input.length) throw new Error('데이터가 잘렸습니다');
        out.push(input[i]);
        i += 1;
      }
    }
    return Uint8Array.from(out);
  }

  /* --------------------------------------------------------------- base64url */

  var B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function b64urlEncode(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i += 3) {
      var b0 = bytes[i];
      var b1 = i + 1 < bytes.length ? bytes[i + 1] : -1;
      var b2 = i + 2 < bytes.length ? bytes[i + 2] : -1;
      out += B64[b0 >> 2];
      out += B64[((b0 & 3) << 4) | (b1 < 0 ? 0 : b1 >> 4)];
      if (b1 < 0) break;
      out += B64[((b1 & 15) << 2) | (b2 < 0 ? 0 : b2 >> 6)];
      if (b2 < 0) break;
      out += B64[b2 & 63];
    }
    return out;
  }

  function b64urlDecode(text) {
    var s = str(text).replace(/=+$/, '');
    var out = [];
    var acc = 0, bits = 0;
    for (var i = 0; i < s.length; i++) {
      var v = B64.indexOf(s[i]);
      if (v < 0) throw new Error('링크에 쓸 수 없는 문자가 있습니다');
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) {
        bits -= 8;
        out.push((acc >> bits) & 255);
      }
    }
    return Uint8Array.from(out);
  }

  /* ------------------------------------------------------------ 초대장 ↔ 텍스트 */

  var FIELDS = [
    ['k', 'kind'], ['th', 'theme'], ['t', 'title'], ['s', 'subtitle'],
    ['hn', 'hostName'], ['hd', 'hostDesc'],
    ['d1', 'startDate'], ['t1', 'startTime'], ['d2', 'endDate'], ['t2', 'endTime'],
    ['v', 'venue'], ['a', 'address'], ['f', 'floor'], ['m', 'mapUrl'],
    ['rl', 'reserveLabel'], ['r', 'reserveUrl'],
    ['pr', 'price'], ['cap', 'capacity'], ['dc', 'dressCode'],
    ['bk', 'bank'], ['an', 'account'], ['ah', 'holder'],
    ['n', 'note'], ['ph', 'contact']
  ];

  function blankState() {
    return {
      kind: 'popup', theme: 'cream', title: '', subtitle: '',
      hostName: '', hostDesc: '',
      startDate: '', startTime: '', endDate: '', endTime: '',
      venue: '', address: '', floor: '', mapUrl: '',
      reserveLabel: '', reserveUrl: '',
      price: '', capacity: '', dressCode: '',
      bank: '', account: '', holder: '',
      items: [{ label: '', text: '' }, { label: '', text: '' }, { label: '', text: '' }, { label: '', text: '' }],
      note: '', contact: ''
    };
  }

  function isISODate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(v));
    if (!m) return false;
    var t = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    var d = new Date(t);
    return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]);
  }

  function isTime(v) { return /^([01]\d|2[0-3]):[0-5]\d$/.test(str(v)); }

  function normalizeState(input) {
    var s = input && typeof input === 'object' ? input : {};
    var out = blankState();
    out.kind = KIND_MAP[s.kind] ? s.kind : 'popup';
    out.theme = THEME_MAP[s.theme] ? s.theme : 'cream';
    var simple = ['title', 'subtitle', 'hostName', 'hostDesc', 'venue', 'address', 'floor',
      'price', 'capacity', 'dressCode', 'bank', 'account', 'holder', 'note', 'contact'];
    for (var i = 0; i < simple.length; i++) {
      var key = simple[i];
      var max = LIMIT[key] || 200;
      out[key] = clip(s[key], max);
    }
    out.startDate = isISODate(s.startDate) ? s.startDate : '';
    out.endDate = isISODate(s.endDate) ? s.endDate : (out.startDate ? '' : '');
    out.startTime = isTime(s.startTime) ? s.startTime : '';
    out.endTime = isTime(s.endTime) ? s.endTime : '';
    out.reserveUrl = clip(s.reserveUrl, LIMIT.url);
    out.mapUrl = clip(s.mapUrl, LIMIT.url);
    out.reserveLabel = clip(s.reserveLabel, 20) || KIND_MAP[out.kind].cta;
    var items = Array.isArray(s.items) ? s.items : [];
    for (var j = 0; j < 4; j++) {
      var it = items[j] && typeof items[j] === 'object' ? items[j] : {};
      out.items[j] = { label: clip(it.label, LIMIT.itemLabel), text: clip(it.text, LIMIT.itemText) };
    }
    return out;
  }

  function packText(state) {
    var s = normalizeState(state);
    var lines = ['sv=' + VERSION];
    for (var i = 0; i < FIELDS.length; i++) {
      var code = FIELDS[i][0];
      var val = s[FIELDS[i][1]];
      if (val !== '' && val !== undefined && val !== null) lines.push(code + '=' + oneLine(val));
    }
    for (var j = 0; j < s.items.length; j++) {
      var it = s.items[j];
      if (!it.label && !it.text) continue;
      lines.push('x' + j + '=' + oneLine(it.label) + '\t' + oneLine(it.text));
    }
    var body = lines.join('\n');
    return body + '\n#' + checksum(body);
  }

  function checksum(text) {
    var h = 5381;
    var s = str(text);
    for (var i = 0; i < s.length; i++) h = (((h * 33) >>> 0) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(16);
  }

  function unpackText(text) {
    var s = blankState();
    var raw = str(text);
    var mark = raw.lastIndexOf('\n#');
    if (mark < 0) throw new Error('체크섬이 없습니다');
    if (checksum(raw.slice(0, mark)) !== raw.slice(mark + 2).trim()) throw new Error('내용이 손상되었습니다');
    var lines = raw.slice(0, mark).split('\n');
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (!line) continue;
      var at = line.indexOf('=');
      if (at < 1) continue;
      var code = line.slice(0, at);
      var value = line.slice(at + 1);
      if (code === 'sv') continue;
      if (/^x[0-3]$/.test(code)) {
        var parts = value.split('\t');
        s.items[Number(code.slice(1))] = { label: parts[0] || '', text: parts[1] || '' };
        continue;
      }
      for (var f = 0; f < FIELDS.length; f++) {
        if (FIELDS[f][0] === code) { s[FIELDS[f][1]] = value; break; }
      }
    }
    return normalizeState(s);
  }

  /* ------------------------------------------------------------- 공유 링크 인코딩 */

  function encodeInvite(state) {
    var text = packText(state);
    var packed = lzCompress(unitBytes(text));
    return URL_PREFIX + b64urlEncode(packed);
  }

  function extractCode(input) {
    var s = str(input).trim();
    if (!s) return '';
    var at = s.indexOf('d=' + URL_PREFIX);
    if (at >= 0) {
      var tail = s.slice(at + 2);
      var cut = tail.search(/[&#]/);
      return (cut >= 0 ? tail.slice(0, cut) : tail).trim();
    }
    if (s.indexOf(URL_PREFIX) === 0) return s;
    return '';
  }

  function decodeInvite(input) {
    var code = extractCode(input);
    if (!code) return { ok: false, error: '초대장 링크가 아닙니다.', state: null };
    var body = code.slice(URL_PREFIX.length);
    if (!body || !/^[A-Za-z0-9_-]+$/.test(body)) return { ok: false, error: '링크 형식이 올바르지 않습니다.', state: null };
    try {
      var bytes = lzDecompress(b64urlDecode(body));
      var text = unitsToString(bytes);
      if (text.indexOf('sv=') !== 0) return { ok: false, error: '초대장 데이터를 읽지 못했습니다.', state: null };
      var state = unpackText(text);
      if (!state.title) return { ok: false, error: '초대장에 제목이 없습니다.', state: null };
      return { ok: true, error: '', state: state };
    } catch (e) {
      return { ok: false, error: '링크가 손상되었거나 일부가 잘렸습니다. 보낸 사람에게 새 링크를 요청하세요.', state: null };
    }
  }

  function shareUrl(base, state) {
    var b = str(base);
    if (!b) return 'view.html?d=' + encodeInvite(state);
    if (/view\.html(\?|$)/.test(b)) return b.split('?')[0] + '?d=' + encodeInvite(state);
    return b.replace(/studio\.html$/, '').replace(/\/?$/, '/') + 'view.html?d=' + encodeInvite(state);
  }

  function urlHint(code) {
    var n = str(code).length;
    if (n <= 900) return { level: 'ok', text: '링크 길이 ' + n + '자 · 카톡·문자·인스타 모두 OK' };
    if (n <= 1600) return { level: 'warn', text: '링크 길이 ' + n + '자 · 대부분 앱에서 열리지만 QR은 조금 촘촘합니다' };
    return { level: 'over', text: '링크 길이 ' + n + '자 · 너무 깁니다. 안내 문구를 줄이면 짧아집니다' };
  }

  function fileName(state, ext) {
    var s = normalizeState(state);
    var base = oneLine(s.title).replace(/[\\/:*?"<>|\s]+/g, '') || '초대장';
    if (base.length > 30) base = base.slice(0, 30);
    return '초대한장_' + base + '.' + (ext || 'html');
  }

  /* ------------------------------------------------------------------ 날짜·디데이 */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO(now) {
    var d = now ? new Date(now) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function toUTC(dateISO) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(dateISO));
    if (!m) return null;
    return Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function weekdayKo(dateISO) {
    var t = toUTC(dateISO);
    if (t === null) return '';
    return WEEK[new Date(t).getUTCDay()];
  }

  function formatDateKo(dateISO) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(dateISO));
    if (!m) return '';
    return Number(m[1]) + '. ' + Number(m[2]) + '. ' + Number(m[3]) + '. (' + weekdayKo(dateISO) + ')';
  }

  function formatDateDot(dateISO) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(dateISO));
    if (!m) return '';
    return Number(m[2]) + '. ' + m[3] + '.';
  }

  function dateRangeText(state) {
    var s = normalizeState(state);
    if (!s.startDate) return '';
    var head = formatDateKo(s.startDate);
    if (s.endDate && s.endDate !== s.startDate) {
      head += ' – ' + (s.startDate.slice(0, 4) === s.endDate.slice(0, 4) ? formatDateDot(s.endDate) : formatDateKo(s.endDate)) +
        ' (' + weekdayKo(s.endDate) + ')';
    }
    if (s.startTime && s.endTime) head += ' · ' + s.startTime + '–' + s.endTime;
    else if (s.startTime) head += ' · ' + s.startTime + '부터';
    return head;
  }

  function ddayOf(state, today) {
    var s = normalizeState(state);
    var now = todayISO(today);
    if (!s.startDate) return { phase: 'none', days: null, label: '날짜 미정', text: '날짜를 넣으면 디데이가 자동으로 계산됩니다.' };
    var start = toUTC(s.startDate);
    var end = toUTC(s.endDate || s.startDate);
    var cur = toUTC(now);
    var day = Math.round((start - cur) / 86400000);
    var endDay = Math.round((end - cur) / 86400000);
    if (day > 0) return { phase: 'before', days: day, label: 'D-' + day, text: day + '일 남았습니다' };
    if (day === 0) return { phase: 'today', days: 0, label: 'D-DAY', text: '오늘입니다' };
    if (endDay >= 0) return { phase: 'ongoing', days: endDay, label: '진행 중', text: 'D+' + (-day) + ' · ' + (endDay === 0 ? '오늘 마지막 날' : endDay + '일 남음') };
    return { phase: 'ended', days: day, label: '종료', text: '종료된 행사입니다 (D+' + (-day) + ')' };
  }

  /* ------------------------------------------------------------------ 표시 문자열 */

  function addressText(state) {
    var s = normalizeState(state);
    var parts = [];
    if (s.venue) parts.push(s.venue);
    if (s.address) parts.push(s.address);
    if (s.floor) parts.push(s.floor);
    return parts.join(' · ');
  }

  function accountText(state) {
    var s = normalizeState(state);
    if (!s.account && !s.bank) return '';
    var head = [s.bank, s.account].filter(Boolean).join(' ');
    return s.holder ? head + ' (' + s.holder + ')' : head;
  }

  function priceLine(state) {
    var s = normalizeState(state);
    var out = [];
    if (s.price) out.push(s.price);
    if (s.capacity) out.push(s.capacity);
    return out.join(' · ');
  }

  function validate(state) {
    var s = normalizeState(state);
    var list = [];
    if (!s.title) list.push({ level: 'error', field: 'title', message: '초대장 제목을 입력하세요. 링크 미리보기와 제목에 쓰입니다.' });
    if (!s.startDate) list.push({ level: 'error', field: 'startDate', message: '행사 날짜를 넣으면 디데이(D-day)가 자동으로 계산됩니다.' });
    if (s.startDate && s.endDate && toUTC(s.endDate) < toUTC(s.startDate)) {
      list.push({ level: 'error', field: 'endDate', message: '종료일이 시작일보다 빠릅니다. 날짜를 확인하세요.' });
    }
    if (!s.venue) list.push({ level: 'warning', field: 'venue', message: '장소 이름을 넣으면 주소 복사 버튼과 함께 표시됩니다.' });
    if (!s.address && s.kind !== 'seminar') list.push({ level: 'info', field: 'address', message: '도로명 주소를 넣으면 손님이 지도 앱으로 바로 찾아올 수 있습니다.' });
    if (s.reserveUrl && !safeUrl(s.reserveUrl)) list.push({ level: 'error', field: 'reserveUrl', message: '예약·신청 링크는 http:// 또는 https://로 시작해야 합니다.' });
    if (s.mapUrl && !safeUrl(s.mapUrl)) list.push({ level: 'error', field: 'mapUrl', message: '지도 링크는 http:// 또는 https://로 시작해야 합니다.' });
    if ((s.bank && !s.account) || (!s.bank && s.account)) list.push({ level: 'warning', field: 'account', message: '은행과 계좌번호를 함께 넣어야 계좌 복사 버튼이 제대로 나옵니다.' });
    if (s.kind === 'party' && !s.account) list.push({ level: 'info', field: 'account', message: '회비를 받는다면 계좌를 넣어 두세요. 손님이 한 번에 복사할 수 있습니다.' });
    if (!s.items.filter(function (it) { return it.label || it.text; }).length) list.push({ level: 'info', field: 'items', message: '혜택·커리큘럼·타임테이블을 한 줄이라도 넣으면 초대장이 훨씬 풍성해집니다.' });
    if (s.startDate && ddayOf(s).phase === 'ended') list.push({ level: 'info', field: 'startDate', message: '이미 지난 날짜입니다. 초대장에는 “종료”로 표시됩니다.' });
    return list;
  }

  function hasErrors(list) {
    for (var i = 0; i < list.length; i++) if (list[i].level === 'error') return true;
    return false;
  }

  /* ------------------------------------------------------------------ 캘린더(.ics) */

  function icsStamp(dateISO, time) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str(dateISO));
    if (!m) return '';
    var d = m[1] + m[2] + m[3];
    if (!isTime(time)) return d;
    return d + 'T' + String(time).replace(':', '') + '00';
  }

  function icsEscape(v) {
    return str(v).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  }

  function foldLine(line) {
    var s = str(line);
    var out = [];
    var bytes = 0;
    var buf = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      var size = utf8Bytes(ch).length;
      if (bytes + size > 73) { out.push(buf); buf = ' '; bytes = 1; }
      buf += ch;
      bytes += size;
    }
    out.push(buf);
    return out.join('\r\n');
  }

  function buildICS(state, url, now) {
    var s = normalizeState(state);
    var start = icsStamp(s.startDate, s.startTime);
    if (!start) return '';
    var end;
    if (s.endDate) end = icsStamp(s.endDate, s.endTime || s.startTime);
    else if (s.startTime) {
      var h = Number(s.startTime.slice(0, 2));
      var mi = Number(s.startTime.slice(3, 5));
      var total = h * 60 + mi + 120;
      if (total >= 1440) total = 1439;
      end = icsStamp(s.startDate, pad2(Math.floor(total / 60)) + ':' + pad2(total % 60));
    } else {
      var d = new Date(toUTC(s.startDate) + 86400000);
      end = d.getUTCFullYear() + pad2(d.getUTCMonth() + 1) + pad2(d.getUTCDate());
    }
    var allDayStart = start.length === 8;
    var stamp = (function () {
      var n = now ? new Date(now) : new Date();
      return n.getUTCFullYear() + pad2(n.getUTCMonth() + 1) + pad2(n.getUTCDate()) + 'T' +
        pad2(n.getUTCHours()) + pad2(n.getUTCMinutes()) + pad2(n.getUTCSeconds()) + 'Z';
    })();
    var desc = [];
    if (s.subtitle) desc.push(s.subtitle);
    if (s.price) desc.push(s.price);
    if (s.note) desc.push(s.note);
    if (url) desc.push('초대장: ' + url);
    var lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//AI Rich Lab//Invite Maker//KO',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      'UID:' + (encodeInvite(s).slice(5, 29) || 'invite') + '@invite-maker',
      'DTSTAMP:' + stamp,
      'DTSTART' + (allDayStart ? ';VALUE=DATE:' : ':') + start,
      'DTEND' + (allDayStart ? ';VALUE=DATE:' : ':') + end,
      'SUMMARY:' + icsEscape(s.title),
      'LOCATION:' + icsEscape(addressText(s)),
      'DESCRIPTION:' + icsEscape(desc.join(' / ')),
      url ? 'URL:' + url : 'URL:',
      'END:VEVENT',
      'END:VCALENDAR'
    ].filter(function (l) { return l !== 'URL:'; });
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  function icsDataUri(ics) {
    return 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics);
  }

  /* ------------------------------------------------------------------ QR 코드 */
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
      if (f < 7) g[size - 1 - f][8] = high; // 왼쪽 아래 세로(7칸) — 8번째 칸은 다크 모듈 자리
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

  function qrMatrix(text, opts) {
    var o = opts || {};
    return QR.encode(str(text), { ecc: o.ecc || 'M', mask: o.mask, version: o.version });
  }

  /* QR을 인라인 SVG로 만듭니다(외부 요청 0). 흰 여백은 모듈 단위. */
  function qrSvg(text, opts) {
    var o = opts || {};
    var qr = qrMatrix(text, { ecc: o.ecc || 'M' });
    var quiet = o.quiet === undefined ? 3 : Math.max(0, Math.min(8, Math.round(o.quiet)));
    var total = qr.size + quiet * 2;
    var d = [];
    for (var r = 0; r < qr.size; r++) {
      var c = 0;
      while (c < qr.size) {
        if (!qr.matrix[r][c]) { c += 1; continue; }
        var start = c;
        while (c < qr.size && qr.matrix[r][c]) c += 1;
        d.push('M' + (start + quiet) + ' ' + (r + quiet) + 'h' + (c - start) + 'v1h-' + (c - start) + 'z');
      }
    }
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" role="img" aria-label="초대장 공유 QR 코드" shape-rendering="crispEdges">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path d="' + d.join('') + '" fill="#000000"/></svg>';
  }

  /* ------------------------------------------------------------------ 카드 스타일 */

  function themeCss() {
    var out = [];
    for (var i = 0; i < THEMES.length; i++) {
      var t = THEMES[i];
      out.push('.inv--th-' + t.id + '{--inv-bg:' + t.bg + ';--inv-ink:' + t.ink + ';--inv-muted:' + t.muted +
        ';--inv-card:' + t.card + ';--inv-line:' + t.line + ';--inv-accent:' + t.accent +
        ';--inv-accent-ink:' + t.accentInk + ';--inv-chip:' + t.chip + ';--inv-hero:' + t.hero + '}');
    }
    return out.join('\n');
  }

  function cardCss() {
    return [
      '.inv{position:relative;width:100%;max-width:520px;margin:0 auto;background:var(--inv-bg);color:var(--inv-ink);',
      'border-radius:26px;overflow:hidden;border:1px solid var(--inv-line);box-shadow:0 30px 60px -40px rgba(23,18,12,.55);',
      'font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;',
      'line-height:1.6;letter-spacing:-.015em;text-align:left;-webkit-font-smoothing:antialiased}',
      '.inv *,.inv *::before,.inv *::after{box-sizing:border-box}',
      themeCss(),
      '.inv__head{position:relative;padding:34px 30px 24px;background:var(--inv-hero);overflow:hidden}',
      '.inv__head::after{content:"";position:absolute;right:-70px;top:-90px;width:210px;height:210px;border-radius:50%;border:1px solid var(--inv-accent);opacity:.18;pointer-events:none}',
      '.inv__topline{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:22px}',
      '.inv__kind{display:inline-block;font-size:11.5px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:var(--inv-accent)}',
      '.inv__dday{display:inline-flex;align-items:center;gap:5px;padding:5px 11px;border-radius:999px;background:var(--inv-accent);color:var(--inv-accent-ink);font-size:12px;font-weight:800;letter-spacing:.02em;white-space:nowrap}',
      '.inv__dday--ended,.inv__dday--none{background:var(--inv-chip);color:var(--inv-muted)}',
      '.inv__dday--ongoing{background:var(--inv-chip);color:var(--inv-accent)}',
      '.inv__host{margin:0 0 8px;font-size:12.5px;font-weight:700;color:var(--inv-muted);letter-spacing:.02em}',
      '.inv__title{margin:0;font-size:31px;line-height:1.25;font-weight:800;letter-spacing:-.045em;word-break:keep-all}',
      '.inv__sub{margin:12px 0 0;font-size:14.5px;color:var(--inv-muted);word-break:keep-all}',
      '.inv__body{padding:6px 30px 0}',
      '.inv__facts{margin:0;padding:16px 0 4px;border-top:1px solid var(--inv-line);border-bottom:1px solid var(--inv-line);display:grid;gap:14px}',
      '.inv__fact{display:grid;grid-template-columns:64px 1fr;gap:10px;align-items:start}',
      '.inv__label{font-size:11.5px;font-weight:800;letter-spacing:.08em;color:var(--inv-muted);padding-top:2px}',
      '.inv__value{margin:0;font-size:14px;font-weight:600;line-height:1.5;word-break:keep-all}',
      '.inv__value b{font-weight:800}',
      '.inv__soft{color:var(--inv-muted);font-weight:500;font-size:13px}',
      '.inv__acts{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}',
      '.inv__btn{display:inline-flex;align-items:center;gap:4px;padding:5px 10px;border-radius:8px;border:1px solid var(--inv-line);',
      'background:var(--inv-card);color:var(--inv-ink);font-size:11.5px;font-weight:700;text-decoration:none;cursor:pointer;line-height:1.4;font-family:inherit}',
      '.inv__btn:hover{border-color:var(--inv-accent);color:var(--inv-accent)}',
      '.inv__items{padding:20px 0 4px}',
      '.inv__h2{margin:0 0 12px;font-size:12px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--inv-accent)}',
      '.inv__list{list-style:none;margin:0;padding:0;display:grid;gap:12px}',
      '.inv__item{display:grid;grid-template-columns:26px 1fr;gap:10px;align-items:start}',
      '.inv__num{font-size:11px;font-weight:800;color:var(--inv-accent);padding-top:3px;letter-spacing:.04em}',
      '.inv__item b{display:block;font-size:13.5px;font-weight:800}',
      '.inv__item p{margin:2px 0 0;font-size:13px;color:var(--inv-muted);word-break:keep-all}',
      '.inv__pay{margin:12px 0 0;padding:14px 16px;border-radius:14px;background:var(--inv-card);border:1px solid var(--inv-line)}',
      '.inv__acct{margin:5px 0 8px;font-size:14px;font-weight:800;letter-spacing:.01em;word-break:break-all}',
      '.inv__acct span{font-weight:600;color:var(--inv-muted);font-size:12.5px}',
      '.inv__dress{margin:14px 0 0;font-size:13px;color:var(--inv-muted)}',
      '.inv__note{margin:16px 0 0;padding:12px 14px;border-left:3px solid var(--inv-accent);background:var(--inv-card);font-size:12.5px;color:var(--inv-muted);border-radius:0 10px 10px 0;word-break:keep-all}',
      '.inv__cta{display:flex;align-items:center;justify-content:center;margin:18px 0 0;padding:14px 18px;border-radius:14px;background:var(--inv-accent);color:var(--inv-accent-ink);font-size:15px;font-weight:800;text-decoration:none;text-align:center}',
      '.inv__foot{display:flex;flex-wrap:wrap;align-items:center;gap:14px;margin-top:22px;padding:18px 0 0;border-top:1px solid var(--inv-line)}',
      '.inv__qr{flex:0 0 140px;width:140px;padding:7px;border-radius:12px;background:#fff;border:1px solid var(--inv-line)}',
      '.inv__qr svg{display:block;width:100%;height:auto}',
      '.inv__qrnone{font-size:10.5px;color:var(--inv-muted);text-align:center;padding:10px 4px}',
      '.inv__foottext{min-width:0}',
      '.inv__brand{margin:0 0 3px;font-size:13px;font-weight:800}',
      '.inv__foottext p{margin:0;font-size:11.5px;color:var(--inv-muted);word-break:keep-all}',
      '.inv__policy{margin:18px 0 0;padding:0 0 22px;font-size:10.5px;line-height:1.5;color:var(--inv-muted);opacity:.85}',
      '.inv__toast{position:absolute;left:50%;bottom:14px;transform:translateX(-50%);background:var(--inv-ink);color:var(--inv-bg);font-size:12px;font-weight:700;padding:7px 14px;border-radius:999px;opacity:0;pointer-events:none;transition:opacity .2s}',
      '.inv__toast.is-on{opacity:.95}',
      '@media (max-width:420px){.inv__head{padding:28px 22px 20px}.inv__body{padding:4px 22px 0}.inv__title{font-size:26px}.inv__fact{grid-template-columns:56px 1fr}}',
      '@media print{.inv{max-width:none;border:0;border-radius:0;box-shadow:none}.inv__btn{display:none}.inv__policy{padding-bottom:0}@page{size:A4;margin:14mm}body{margin:0}}'
    ].join('\n');
  }

  /* ------------------------------------------------------------------ 카드 렌더 */

  function copyText(state, which) {
    var s = normalizeState(state);
    if (which === 'account') return accountText(s);
    if (which === 'venue') return [s.venue, s.floor].filter(Boolean).join(' ');
    return addressText(s);
  }

  function renderCard(state, opts) {
    var o = opts || {};
    var s = normalizeState(state);
    var kind = KIND_MAP[s.kind];
    var theme = THEME_MAP[s.theme];
    var today = o.today === undefined ? todayISO() : o.today;
    var dd = ddayOf(s, today);
    var interactive = o.interactive !== false;
    var h = o.heading === 'h1' ? 'h1' : 'h2';
    var items = [];
    for (var i = 0; i < s.items.length; i++) {
      var it = s.items[i];
      if (it.label || it.text) items.push(it);
    }
    var mapHref = safeUrl(s.mapUrl);
    var reserveHref = safeUrl(s.reserveUrl);
    var parts = [];

    parts.push('<article class="inv inv--kind-' + kind.id + ' inv--th-' + theme.id + '" data-inv-kind="' + kind.id + '" data-inv-theme="' + theme.id + '" aria-label="' + escapeHtml(s.title || '초대장') + '">');
    parts.push('<header class="inv__head">');
    parts.push('<div class="inv__topline"><span class="inv__kind">' + escapeHtml(kind.tag) + '</span>' +
      '<span class="inv__dday inv__dday--' + dd.phase + '">' + escapeHtml(dd.label) + '</span></div>');
    if (s.hostName) parts.push('<p class="inv__host">' + escapeHtml(s.hostName) + '</p>');
    parts.push('<' + h + ' class="inv__title">' + escapeHtml(s.title || '초대장 제목을 입력하세요') + '</' + h + '>');
    if (s.subtitle) parts.push('<p class="inv__sub">' + escapeHtml(s.subtitle) + '</p>');
    parts.push('</header>');

    parts.push('<div class="inv__body">');
    parts.push('<div class="inv__facts">');
    parts.push('<div class="inv__fact"><span class="inv__label">' + escapeHtml(kind.scheduleLabel) + '</span><p class="inv__value">' +
      (dateRangeText(s) ? escapeHtml(dateRangeText(s)) : '<span class="inv__soft">날짜를 입력하세요</span>') + '</p></div>');
    var acts = '';
    if (interactive && (s.address || s.venue)) acts += '<button type="button" class="inv__btn" data-copy="address">주소 복사</button>';
    if (mapHref) acts += '<a class="inv__btn" href="' + escapeHtml(mapHref) + '" target="_blank" rel="noopener noreferrer">지도 열기</a>';
    parts.push('<div class="inv__fact"><span class="inv__label">' + escapeHtml(kind.venueLabel) + '</span><div><p class="inv__value">' +
      (s.venue ? escapeHtml(s.venue) : '<span class="inv__soft">장소를 입력하세요</span>') +
      (s.floor ? ' <span class="inv__soft">' + escapeHtml(s.floor) + '</span>' : '') +
      (s.address ? '<br><span class="inv__soft">' + escapeHtml(s.address) + '</span>' : '') + '</p>' +
      (acts ? '<div class="inv__acts">' + acts + '</div>' : '') + '</div></div>');
    if (priceLine(s)) {
      parts.push('<div class="inv__fact"><span class="inv__label">참가비·회비</span><p class="inv__value">' + escapeHtml(priceLine(s)) + '</p></div>');
    }
    if (s.dressCode) {
      parts.push('<div class="inv__fact"><span class="inv__label">드레스코드</span><p class="inv__value">' + escapeHtml(s.dressCode) + '</p></div>');
    }
    parts.push('</div>');

    if (items.length) {
      parts.push('<section class="inv__items"><h3 class="inv__h2">' + escapeHtml(kind.itemsTitle) + '</h3><ol class="inv__list">');
      for (var j = 0; j < items.length; j++) {
        parts.push('<li class="inv__item"><span class="inv__num">' + pad2(j + 1) + '</span><div>' +
          (items[j].label ? '<b>' + escapeHtml(items[j].label) + '</b>' : '') +
          (items[j].text ? '<p>' + escapeHtml(items[j].text) + '</p>' : '') + '</div></li>');
      }
      parts.push('</ol></section>');
    }

    if (s.account || s.bank) {
      parts.push('<section class="inv__pay"><span class="inv__label">회비 계좌</span>' +
        '<p class="inv__acct">' + escapeHtml([s.bank, s.account].filter(Boolean).join(' ')) +
        (s.holder ? ' <span>' + escapeHtml(s.holder) + '</span>' : '') + '</p>' +
        (interactive ? '<button type="button" class="inv__btn" data-copy="account">계좌번호 복사</button>' : '') + '</section>');
    }

    if (s.note) parts.push('<p class="inv__note">' + escapeHtml(s.note) + '</p>');

    if (reserveHref) {
      parts.push('<a class="inv__cta" href="' + escapeHtml(reserveHref) + '" target="_blank" rel="noopener noreferrer">' +
        escapeHtml(s.reserveLabel || kind.cta) + ' →</a>');
    }

    if (o.qrText) {
      var qr = '';
      try {
        qr = qrSvg(o.qrText, { ecc: 'L', quiet: 2 });
      } catch (e) {
        qr = '';
      }
      parts.push('<footer class="inv__foot"><div class="inv__qr">' + (qr || '<div class="inv__qrnone">QR이 너무 큽니다</div>') + '</div>' +
        '<div class="inv__foottext"><p class="inv__brand">' + escapeHtml(s.hostName || kind.short) + '</p>' +
        '<p>QR을 찍으면 이 초대장이 열립니다</p>' +
        (s.contact ? '<p>문의 ' + escapeHtml(s.contact) + '</p>' : '') + '</div></footer>');
    }

    parts.push('<p class="inv__policy">이 초대장은 서버에 저장되지 않습니다. 내용은 공유 링크에만 담깁니다.</p>');
    if (interactive) parts.push('<div class="inv__toast" data-toast></div>');
    parts.push('</div></article>');
    return parts.join('');
  }

  /* --------------------------------------------------------- 단독 HTML 내보내기 */

  function renderStandalone(state, opts) {
    var o = opts || {};
    var s = normalizeState(state);
    var url = str(o.url);
    var card = renderCard(s, { interactive: true, qrText: url, today: o.today });
    var ics = buildICS(s, url, o.now);
    var icsLink = ics ? '<a class="sa-btn" href="' + escapeHtml(icsDataUri(ics)) + '" download="' + escapeHtml(fileName(s, 'ics')) + '">📅 캘린더에 저장</a>' : '';
    var css = [
      ':root{color-scheme:light}',
      'html,body{margin:0;padding:0}',
      'body.sa{background:#efe9dd;font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;padding:28px 16px 44px}',
      '.sa-wrap{width:100%;max-width:560px;margin:0 auto}',
      '.sa-bar{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-bottom:16px}',
      '.sa-btn{display:inline-flex;align-items:center;gap:6px;padding:9px 14px;border-radius:10px;border:1px solid #d8cdbb;background:#fffdf8;color:#2b2620;font-size:13px;font-weight:700;text-decoration:none;cursor:pointer;font-family:inherit}',
      '.sa-note{margin:14px auto 0;max-width:520px;font-size:11px;color:#7d7163;line-height:1.6;text-align:center}',
      '.sa-done{background:#2b2620!important;color:#fffdf8!important}'
    ].join('\n');
    var script = [
      '(function(){',
      'var toast=document.querySelector("[data-toast]");',
      'function say(m){if(!toast)return;toast.textContent=m;toast.className="inv__toast is-on";setTimeout(function(){toast.className="inv__toast";},1600);}',
      'function copy(text){if(!text)return;if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(function(){say("복사했습니다");},function(){say("복사하지 못했습니다");});return;}',
      'var ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();try{document.execCommand("copy");say("복사했습니다");}catch(e){say("복사하지 못했습니다");}document.body.removeChild(ta);}',
      'document.addEventListener("click",function(e){var b=e.target.closest?e.target.closest("[data-copy]"):null;if(!b)return;',
      'var which=b.getAttribute("data-copy");var val=which==="account"?b.getAttribute("data-account"):b.getAttribute("data-address");copy(val||"");});',
      '})();'
    ].join('');
    var addr = copyText(s, 'address');
    var acct = copyText(s, 'account');
    card = card.replace(/data-copy="address"/g, 'data-copy="address" data-address="' + escapeHtml(addr) + '"')
      .replace(/data-copy="account"/g, 'data-copy="account" data-account="' + escapeHtml(acct) + '"');
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(s.title || '초대장') + ' · 초대한장</title>\n' +
      '<meta name="description" content="' + escapeHtml(s.subtitle || '초대장') + '">\n' +
      '<meta name="robots" content="noindex">\n<style>\n' + css + '\n' + cardCss() + '\n</style>\n</head>\n' +
      '<body class="sa">\n<main class="sa-wrap">\n<div class="sa-bar">' + icsLink +
      '<button type="button" class="sa-btn" onclick="window.print()">🖨 인쇄 · PDF</button></div>\n' +
      card + '\n<p class="sa-note">이 파일은 초대한장(무료 웹툴)으로 만든 단독 초대장입니다. 서버 없이 열리며, 내용을 고치려면 원본 생성기에서 다시 저장하세요.</p>\n' +
      '</main>\n<script>' + script + '</script>\n</body>\n</html>\n';
  }

  function presetState(id) {
    var p = PRESET_MAP[id];
    if (!p) return blankState();
    var s = normalizeState(p.state);
    s.kind = p.kind;
    s.theme = p.theme;
    return normalizeState(s);
  }

  /* ================================================================ 공개 API */

  return {
    VERSION: VERSION,
    URL_PREFIX: URL_PREFIX,
    STORE_NOTE: STORE_NOTE,
    LIMIT: LIMIT,
    KINDS: KINDS,
    THEMES: THEMES,
    PRESETS: PRESETS,
    escapeHtml: escapeHtml,
    safeUrl: safeUrl,
    todayISO: todayISO,
    isISODate: isISODate,
    isTime: isTime,
    weekdayKo: weekdayKo,
    formatDateKo: formatDateKo,
    dateRangeText: dateRangeText,
    ddayOf: ddayOf,
    blankState: blankState,
    normalizeState: normalizeState,
    packText: packText,
    unpackText: unpackText,
    encodeInvite: encodeInvite,
    decodeInvite: decodeInvite,
    extractCode: extractCode,
    shareUrl: shareUrl,
    urlHint: urlHint,
    kindOf: function (id) { return KIND_MAP[id] || KIND_MAP.popup; },
    themeOf: function (id) { return THEME_MAP[id] || THEME_MAP.cream; },
    presetState: presetState,
    presetOf: function (id) { return PRESET_MAP[id] || null; },
    isPresetState: function (state) {
      var text = packText(state);
      for (var i = 0; i < PRESETS.length; i++) if (packText(presetState(PRESETS[i].id)) === text) return true;
      return false;
    },
    addressText: addressText,
    accountText: accountText,
    priceLine: priceLine,
    copyText: copyText,
    buildICS: buildICS,
    icsDataUri: icsDataUri,
    fileName: fileName,
    qrMatrix: qrMatrix,
    qrSvg: qrSvg,
    cardCss: cardCss,
    renderCard: renderCard,
    renderStandalone: renderStandalone,
    validate: validate,
    hasErrors: hasErrors,
    lzCompress: lzCompress,
    lzDecompress: lzDecompress,
    utf8Bytes: utf8Bytes
  };
});

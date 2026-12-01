/* 매장판(StorePop) 코어 — 매장 안내판(POP) · 와이파이/리뷰/이벤트 QR · 인쇄 PDF
 * 브라우저(window.StorePop)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0.
 * QR 인코더는 같은 저장소 link-hub/assets/core.js 의 검증된 모듈을 그대로 씁니다(외부 API 없음).
 * 입력값(와이파이 비밀번호·계좌번호)은 브라우저 안에서만 다루며 서버로 보내지 않습니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.StorePop = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var MAX = {
    shopName: 40, title: 40, tagline: 90, note: 120, phone: 20,
    ssid: 32, pass: 63, url: 500, bank: 20, account: 40, holder: 20,
    label: 20, eventTitle: 60, eventPeriod: 50, eventBenefit: 90,
    steps: 5, stepLen: 40
  };
  var CREDIT = '매장판 · 무료 매장 안내판 생성기';
  var LEGAL = '입력한 와이파이 비밀번호·계좌번호는 서버로 전송·저장되지 않고 이 브라우저 안에서만 처리됩니다.';
  var LEGAL_TOOL = '본 도구는 참고용 무료 웹툴입니다. 인쇄물의 내용·법적 표시는 사용하는 매장에서 확인하세요.';

  /* ------------------------------------------------------------ 템플릿 4종 */

  var TEMPLATES = [
    {
      id: 'combo', name: '와이파이 + 리뷰 + 인스타 3분할', short: '3분할 통합판', emoji: '📶',
      desc: '한 장에 세 칸. 와이파이 접속·리뷰 작성·SNS 팔로우를 손님이 골라 찍습니다.',
      uses: ['wifi', 'links'], defaultTitle: '와이파이 & 리뷰'
    },
    {
      id: 'wifi', name: '와이파이 단독 안내판', short: '와이파이 단독', emoji: '🔐',
      desc: 'QR 하나에 접속 정보를 담습니다. 손님은 카메라로 찍기만 하면 연결됩니다.',
      uses: ['wifi'], defaultTitle: '무료 와이파이'
    },
    {
      id: 'pay', name: '계좌이체·무인매장 안내판', short: '계좌·무인매장', emoji: '🧾',
      desc: '입금 계좌·이용 안내·문의 번호까지. 무인매장·팝업 결제대에 붙입니다.',
      uses: ['pay'], defaultTitle: '이용 안내'
    },
    {
      id: 'event', name: '팝업·행사 이벤트 QR 안내판', short: '이벤트 QR', emoji: '🎉',
      desc: '이벤트 이름·기간·혜택과 응모 QR을 한 장에. 팝업·플리마켓·행사장용.',
      uses: ['event'], defaultTitle: '이벤트 안내'
    }
  ];

  var TEMPLATE_MAP = {};
  for (var ti = 0; ti < TEMPLATES.length; ti++) TEMPLATE_MAP[TEMPLATES[ti].id] = TEMPLATES[ti];

  /* -------------------------------------------------------------- 테마 5종 */

  var THEMES = [
    {
      id: 'white', name: '모던 화이트', short: '화이트', desc: '깔끔한 흰 배경 · 어떤 매장에나',
      bg: '#ffffff', ink: '#111827', muted: '#6b7280', card: '#f6f7f9', line: '#e2e5ea',
      accent: '#111827', accentInk: '#ffffff', chip: '#eef0f3'
    },
    {
      id: 'kraft', name: '카페 크래프트', short: '크래프트', desc: '종이 질감 · 카페·베이커리·공방',
      bg: '#f7efe1', ink: '#3b2f25', muted: '#89735f', card: '#fffaf0', line: '#e0cfb4',
      accent: '#a2632f', accentInk: '#fffaf1', chip: '#efe0c9'
    },
    {
      id: 'dark', name: '다크 바', short: '다크', desc: '어두운 바 · 바·펍·무인매장',
      bg: '#15120f', ink: '#f7efe5', muted: '#b6a48f', card: '#221c17', line: '#3b2f25',
      accent: '#f0b45a', accentInk: '#1c1206', chip: '#2b231c'
    },
    {
      id: 'mint', name: '파스텔 민트', short: '민트', desc: '부드러운 민트 · 미용실·뷰티·요가',
      bg: '#eefaf3', ink: '#123b2c', muted: '#5b8574', card: '#ffffff', line: '#c7ead9',
      accent: '#0f8a5f', accentInk: '#ffffff', chip: '#d9f3e6'
    },
    {
      id: 'navy', name: '네이비 비즈', short: '네이비', desc: '신뢰감 있는 남색 · 오피스·병원·스터디',
      bg: '#0f2340', ink: '#eef3fb', muted: '#a5b8d3', card: '#17304f', line: '#2a4a70',
      accent: '#d3ab4a', accentInk: '#221a05', chip: '#1e3a5c'
    }
  ];

  var THEME_MAP = {};
  for (var hi = 0; hi < THEMES.length; hi++) THEME_MAP[THEMES[hi].id] = THEMES[hi];

  /* -------------------------------------------------------------- 판형 3종 */
  /* mm 단위. tent 는 A4 가로 한 장을 반으로 접어 세우는 2면 텐트입니다. */

  var FORMATS = [
    { id: 'a4', name: 'A4 세로', short: 'A4', w: 210, h: 297, fold: false, desc: '입구·카운터에 붙이는 기본 판형' },
    { id: 'a5', name: 'A5 탁상', short: 'A5', w: 148, h: 210, fold: false, desc: '테이블·계산대 옆에 세워 두는 크기' },
    { id: 'tent', name: '테이블 텐트 접이식', short: '텐트', w: 297, h: 210, fold: true, desc: 'A4 가로로 인쇄해 반 접으면 2면 텐트' }
  ];

  var FORMAT_MAP = {};
  for (var fi = 0; fi < FORMATS.length; fi++) FORMAT_MAP[FORMATS[fi].id] = FORMATS[fi];

  /* ------------------------------------------------------------ 업종 예시 4종 */

  var PRESETS = [
    {
      id: 'cafe', name: '카페', emoji: '☕', template: 'combo', theme: 'kraft', format: 'a4',
      blurb: '와이파이 + 리뷰 이벤트 + 인스타',
      state: {
        shop: { name: '카페 하루', tagline: '와이파이는 무료입니다. 리뷰 남겨 주시면 아메리카노 한 잔!', note: '리뷰 이벤트 · 작성 후 다음 방문 시 아메리카노 1잔 무료', phone: '02-1234-5678' },
        wifi: { ssid: 'HARU_CAFE', pass: 'haru2026', security: 'WPA', hidden: false, showPass: true },
        links: { review: 'https://naver.me/harucafe', reviewLabel: '리뷰 남기기', insta: 'https://instagram.com/haru.cafe', instaLabel: '인스타 팔로우' }
      }
    },
    {
      id: 'popup', name: '팝업스토어', emoji: '🛍️', template: 'event', theme: 'white', format: 'a4',
      blurb: 'SNS 팔로우 이벤트 + 현장 결제 안내',
      state: {
        shop: { name: '무드 팝업', tagline: '성수동 12월 한정 팝업 · 카드·계좌이체 가능', note: '현장 결제 · 계좌이체: 국민은행 123-45-678901 (무드)', phone: '010-2345-6789' },
        event: { title: '팔로우하고 10% 할인', period: '2026.12.01 – 12.25 · 11:00–21:00', benefit: '인스타 팔로우 + 게시물 공유하면 전 품목 10% 할인', url: 'https://instagram.com/mood.popup' }
      }
    },
    {
      id: 'salon', name: '미용실', emoji: '💇', template: 'combo', theme: 'mint', format: 'a4',
      blurb: '예약 QR + 와이파이 + 리뷰',
      state: {
        shop: { name: '살롱 미소', tagline: '예약은 QR로 30초 만에. 기다리지 마세요.', note: '예약 시간 10분 이상 늦으면 자동 취소될 수 있습니다.', phone: '02-987-6543' },
        wifi: { ssid: 'MISO_GUEST', pass: 'miso2026', security: 'WPA', hidden: false, showPass: true },
        links: { review: 'https://booking.naver.com/booking/12/bizes/123456', reviewLabel: '예약하기', insta: 'https://instagram.com/salon.miso', instaLabel: '인스타' }
      }
    },
    {
      id: 'unmanned', name: '무인매장', emoji: '🏪', template: 'pay', theme: 'dark', format: 'a4',
      blurb: '계좌 입금 안내 + 이용 수칙',
      state: {
        shop: { name: '무인 스튜디오 무드', tagline: '24시간 운영 · 카드 · 계좌이체', note: 'QR 결제 후 출입문 비밀번호를 문자로 보내 드립니다.', phone: '010-0000-0000' },
        wifi: { ssid: 'MOOD_24', pass: 'mood24h', security: 'WPA', hidden: false, showPass: false },
        pay: { bank: '국민은행', account: '123-45-678901', holder: '무드스튜디오', qrKind: 'account', url: '', steps: ['입금 후 화면을 캡처해 주세요', '주문번호와 함께 카톡으로 보내 주세요', '확인 후 출입 비밀번호를 문자로 보냅니다'] }
      }
    }
  ];

  var PRESET_MAP = {};
  for (var pi = 0; pi < PRESETS.length; pi++) PRESET_MAP[PRESETS[pi].id] = PRESETS[pi];

  var TEMPLATE_PRESET = { combo: 'cafe', wifi: 'cafe', pay: 'unmanned', event: 'popup' };

  /* ------------------------------------------------------------------ 도구 */

  function str(value) { return value === undefined || value === null ? '' : String(value); }

  function trimStr(value) { return str(value).replace(/\s+/g, ' ').trim(); }

  function clip(value, max) {
    var v = trimStr(value);
    return v.length > max ? v.slice(0, max) : v;
  }

  function clamp(n, lo, hi) {
    n = Number(n);
    if (!isFinite(n)) return lo;
    return Math.max(lo, Math.min(hi, n));
  }

  function escapeHtml(value) {
    return str(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function utf8Bytes(text) {
    var s = str(text), out = [];
    for (var i = 0; i < s.length; i++) {
      var code = s.charCodeAt(i);
      if (code < 0x80) out.push(code);
      else if (code < 0x800) out.push(0xc0 | (code >> 6), 0x80 | (code & 63));
      else if (code >= 0xd800 && code <= 0xdbff && i + 1 < s.length) {
        var next = s.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          var cp = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
          out.push(0xf0 | (cp >> 18), 0x80 | ((cp >> 12) & 63), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
          i += 1;
        } else out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
      } else out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    }
    return out;
  }

  function byteLength(text) { return utf8Bytes(text).length; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function formatPhone(value) {
    var digits = str(value).replace(/[^0-9]/g, '');
    if (!digits) return '';
    if (digits.indexOf('02') === 0) {
      if (digits.length === 9) return digits.slice(0, 2) + '-' + digits.slice(2, 5) + '-' + digits.slice(5);
      if (digits.length === 10) return digits.slice(0, 2) + '-' + digits.slice(2, 6) + '-' + digits.slice(6);
    }
    if (digits.length === 10) return digits.slice(0, 3) + '-' + digits.slice(3, 6) + '-' + digits.slice(6);
    if (digits.length === 11) return digits.slice(0, 3) + '-' + digits.slice(3, 7) + '-' + digits.slice(7);
    return str(value).trim();
  }

  function templateOf(id) { return TEMPLATE_MAP[id] || TEMPLATES[0]; }
  function themeOf(id) { return THEME_MAP[id] || THEMES[0]; }
  function formatOf(id) { return FORMAT_MAP[id] || FORMATS[0]; }
  function presetOf(id) { return PRESET_MAP[id] || null; }

  /* ------------------------------------------------------- 와이파이 표준 QR */
  /* ZXing 와이파이 규격: WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<비밀번호>;H:true;;
   * 값 안의 \ ; , : " 와 줄바꿈은 역슬래시로 이스케이프합니다. */

  function wifiEscape(value) {
    return str(value)
      .replace(/\r\n?/g, '\n')
      .replace(/\\/g, '\\\\')
      .replace(/;/g, '\\;')
      .replace(/,/g, '\\,')
      .replace(/:/g, '\\:')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n');
  }

  function wifiSecurity(value) {
    var v = str(value).toLowerCase();
    if (v === 'nopass' || v === 'none' || v === 'open') return 'nopass';
    if (v === 'wep') return 'WEP';
    return 'WPA';
  }

  function wifiString(wifi) {
    var w = wifi || {};
    var sec = wifiSecurity(w.security);
    var ssid = wifiEscape(w.ssid);
    var out = 'WIFI:T:' + sec + ';S:' + ssid + ';';
    if (sec !== 'nopass' && str(w.pass) !== '') out += 'P:' + wifiEscape(w.pass) + ';';
    if (w.hidden) out += 'H:true;';
    return out + ';';
  }

  /* ----------------------------------------------------------------- 주소 */

  function normalizeUrl(raw) {
    var v = str(raw).trim();
    if (!v) return '';
    v = v.replace(/\s+/g, '');
    if (v.length > MAX.url) v = v.slice(0, MAX.url);
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(v)) v = 'https://' + v.replace(/^\/+/, '');
    var scheme = (/^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(v) || [])[1];
    scheme = scheme ? scheme.toLowerCase() : '';
    if (scheme !== 'http' && scheme !== 'https' && scheme !== 'mailto' && scheme !== 'tel') return '';
    if (scheme === 'http' || scheme === 'https') {
      if (!/^https?:\/\/[^\/\s]+/i.test(v)) return '';
      if (/^https?:\/\/[.\-\/]*$/i.test(v)) return '';
    }
    return v;
  }

  function domainOf(url) {
    var m = /^https?:\/\/([^\/?#]+)/i.exec(str(url));
    if (!m) return str(url).replace(/^mailto:|^tel:/i, '');
    return m[1].replace(/^www\./i, '');
  }

  /* ----------------------------------------------------------- 상태 모델 */

  function blankState() {
    return {
      template: 'combo', theme: 'white', format: 'a4',
      title: '',
      shop: { name: '', tagline: '', note: '', phone: '' },
      wifi: { ssid: '', pass: '', security: 'WPA', hidden: false, showPass: true },
      links: { review: '', reviewLabel: '리뷰 남기기', insta: '', instaLabel: '인스타 팔로우' },
      pay: { bank: '', account: '', holder: '', qrKind: 'account', url: '', steps: [] },
      event: { title: '', period: '', benefit: '', url: '' },
      sample: false
    };
  }

  function parseSteps(raw, fallback) {
    var list = [];
    if (Object.prototype.toString.call(raw) === '[object Array]') list = raw.slice();
    else if (typeof raw === 'string') list = raw.split(/\r?\n/);
    var out = [];
    for (var i = 0; i < list.length && out.length < MAX.steps; i++) {
      var v = clip(list[i], MAX.stepLen);
      if (v) out.push(v);
    }
    if (!out.length && fallback) out = fallback.slice();
    return out;
  }

  function normalizeState(raw) {
    var s = blankState();
    if (!raw || typeof raw !== 'object') return s;
    s.template = templateOf(raw.template).id;
    s.theme = themeOf(raw.theme).id;
    s.format = formatOf(raw.format).id;
    s.title = clip(raw.title, MAX.title);
    var shop = raw.shop || {};
    s.shop = {
      name: clip(shop.name, MAX.shopName),
      tagline: clip(shop.tagline, MAX.tagline),
      note: clip(shop.note, MAX.note),
      phone: formatPhone(clip(shop.phone, MAX.phone))
    };
    var wifi = raw.wifi || {};
    s.wifi = {
      ssid: clip(wifi.ssid, MAX.ssid),
      pass: str(wifi.pass).slice(0, MAX.pass),
      security: wifiSecurity(wifi.security),
      hidden: !!wifi.hidden,
      showPass: wifi.showPass === false ? false : true
    };
    var links = raw.links || {};
    s.links = {
      review: normalizeUrl(links.review),
      reviewLabel: clip(links.reviewLabel, MAX.label) || '리뷰 남기기',
      insta: normalizeUrl(links.insta),
      instaLabel: clip(links.instaLabel, MAX.label) || '인스타 팔로우'
    };
    var pay = raw.pay || {};
    s.pay = {
      bank: clip(pay.bank, MAX.bank),
      account: clip(pay.account, MAX.account),
      holder: clip(pay.holder, MAX.holder),
      qrKind: pay.qrKind === 'url' ? 'url' : 'account',
      url: normalizeUrl(pay.url),
      steps: parseSteps(pay.steps, [])
    };
    var ev = raw.event || {};
    s.event = {
      title: clip(ev.title, MAX.eventTitle),
      period: clip(ev.period, MAX.eventPeriod),
      benefit: clip(ev.benefit, MAX.eventBenefit),
      url: normalizeUrl(ev.url)
    };
    s.sample = !!raw.sample;
    return s;
  }

  function sampleState(templateId) {
    var preset = presetOf(TEMPLATE_PRESET[templateOf(templateId).id] || 'cafe');
    var state = normalizeState(preset ? preset.state : {});
    state.template = templateOf(templateId).id;
    state.theme = preset ? preset.theme : 'white';
    state.format = preset ? preset.format : 'a4';
    state.sample = true;
    return state;
  }

  function presetState(id) {
    var preset = presetOf(id);
    if (!preset) return null;
    var state = normalizeState(preset.state);
    state.template = preset.template;
    state.theme = preset.theme;
    state.format = preset.format;
    state.sample = true;
    return state;
  }

  /* ------------------------------------------------------------- 검증 목록 */

  function validate(state) {
    var s = normalizeState(state);
    var list = [];
    var t = s.template;
    var usesWifi = t === 'combo' || t === 'wifi';

    if (!s.shop.name) list.push({ level: 'warn', field: 'shop.name', message: '상호를 입력하면 안내판 위에 크게 표시됩니다.' });

    if (usesWifi) {
      if (!s.wifi.ssid) list.push({ level: 'error', field: 'wifi.ssid', message: '와이파이 이름(SSID)을 입력하세요. QR에 이 이름이 들어갑니다.' });
      else if (byteLength(s.wifi.ssid) > 32) list.push({ level: 'error', field: 'wifi.ssid', message: '와이파이 이름은 UTF-8 기준 32바이트까지입니다(한글 약 10자).' });
      if (s.wifi.security !== 'nopass') {
        if (!s.wifi.pass) list.push({ level: 'warn', field: 'wifi.pass', message: '비밀번호가 비어 있습니다. 개방형 와이파이라면 보안 방식을 “없음”으로 바꾸세요.' });
        else if (s.wifi.security === 'WPA' && (s.wifi.pass.length < 8 || s.wifi.pass.length > 63)) list.push({ level: 'warn', field: 'wifi.pass', message: 'WPA 비밀번호는 보통 8~63자입니다. 그대로 인쇄해도 되지만 공유기 설정을 확인하세요.' });
        else if (s.wifi.security === 'WEP' && s.wifi.pass.length !== 5 && s.wifi.pass.length !== 13 && s.wifi.pass.length !== 10 && s.wifi.pass.length !== 26) list.push({ level: 'warn', field: 'wifi.pass', message: 'WEP 키는 5·13자(문자) 또는 10·26자(16진수)입니다.' });
      }
      if (s.wifi.showPass && s.wifi.pass) list.push({ level: 'info', field: 'wifi.showPass', message: '인쇄물에 비밀번호가 그대로 보입니다. 보이기 싫으면 “비밀번호 인쇄”를 끄세요.' });
    }

    if (t === 'combo') {
      if (!s.links.review) list.push({ level: 'warn', field: 'links.review', message: '리뷰 링크가 비어 있어 칸이 비웁니다. 네이버 플레이스·구글 리뷰 주소를 넣어 보세요.' });
      else if (!/^https?:\/\//i.test(s.links.review)) list.push({ level: 'warn', field: 'links.review', message: '리뷰 링크가 휴대폰에서 열리는 https 주소인지 확인하세요.' });
      if (!s.links.insta) list.push({ level: 'warn', field: 'links.insta', message: '인스타 주소가 비어 있어 칸이 비웁니다. 안 쓰면 2칸으로 인쇄됩니다.' });
    }

    if (t === 'pay') {
      if (!s.pay.account) list.push({ level: 'error', field: 'pay.account', message: '계좌번호를 입력하세요. QR과 큰 글씨로 함께 표시됩니다.' });
      if (!s.pay.holder) list.push({ level: 'warn', field: 'pay.holder', message: '예금주를 넣으면 손님이 입금할 때 확인하기 쉽습니다.' });
      if (!s.pay.bank) list.push({ level: 'warn', field: 'pay.bank', message: '은행명을 넣어 주세요.' });
      if (s.pay.qrKind === 'url' && !s.pay.url) list.push({ level: 'error', field: 'pay.url', message: 'QR에 담을 결제·주문 링크를 입력하거나 QR 종류를 “계좌 정보”로 바꾸세요.' });
      if (s.pay.qrKind === 'account') list.push({ level: 'info', field: 'pay.qrKind', message: '계좌 정보 QR은 카메라로 읽으면 계좌번호가 글자로 보입니다. 은행 앱 송금 QR과는 다릅니다.' });
      if (!s.pay.steps.length) list.push({ level: 'warn', field: 'pay.steps', message: '이용 안내를 한 줄이라도 넣으면 무인매장에서 문의가 줄어듭니다.' });
    }

    if (t === 'event') {
      if (!s.event.url) list.push({ level: 'error', field: 'event.url', message: '이벤트 QR에 담을 주소(인스타·폼·예약)를 입력하세요.' });
      if (!s.event.title) list.push({ level: 'warn', field: 'event.title', message: '이벤트 이름을 넣으면 안내판 제목이 됩니다.' });
      if (!s.event.period) list.push({ level: 'warn', field: 'event.period', message: '이벤트 기간을 넣으면 손님이 헷갈리지 않습니다.' });
    }

    if (s.format !== 'a4' && s.shop.name.length > 16) list.push({ level: 'warn', field: 'shop.name', message: 'A5·텐트는 폭이 좁아 상호가 길면 줄어듭니다.' });
    if (s.shop.tagline.length > 60) list.push({ level: 'warn', field: 'shop.tagline', message: '부제가 길면 두 줄로 잘려 인쇄됩니다.' });

    return list;
  }

  function hasErrors(list) {
    for (var i = 0; i < (list || []).length; i++) if (list[i].level === 'error') return true;
    return false;
  }

  /* ----------------------------------------------------------- QR 페이로드 */

  function accountText(pay) {
    var p = pay || {};
    var head = trimStr(str(p.bank) + ' ' + str(p.account));
    var lines = [];
    if (head) lines.push(head);
    if (p.holder) lines.push('예금주 ' + p.holder);
    return lines.join('\n');
  }

  function titleOf(state) {
    var s = state;
    if (trimStr(s.title)) return trimStr(s.title);
    if (s.template === 'event' && s.event && trimStr(s.event.title)) return trimStr(s.event.title);
    return templateOf(s.template).defaultTitle;
  }

  function qrPayloads(state) {
    var s = normalizeState(state);
    var out = [];
    var t = s.template;
    if (t === 'combo') {
      out.push({ key: 'wifi', label: '와이파이', kind: 'wifi', text: wifiString(s.wifi) });
      if (s.links.review) out.push({ key: 'review', label: s.links.reviewLabel, kind: 'url', text: s.links.review });
      if (s.links.insta) out.push({ key: 'insta', label: s.links.instaLabel, kind: 'url', text: s.links.insta });
    } else if (t === 'wifi') {
      out.push({ key: 'wifi', label: '와이파이', kind: 'wifi', text: wifiString(s.wifi) });
    } else if (t === 'pay') {
      var text = s.pay.qrKind === 'url' ? s.pay.url : accountText(s.pay);
      out.push({ key: 'pay', label: s.pay.qrKind === 'url' ? '주문·결제' : '계좌 정보', kind: s.pay.qrKind === 'url' ? 'url' : 'account', text: text });
    } else {
      out.push({ key: 'event', label: '이벤트', kind: 'url', text: s.event.url });
    }
    return out;
  }

  /* ------------------------------------------------------------- 줄 추정 */

  function charWidth(size, ch, mono) {
    if (mono) return size * 0.6;
    if (/[가-힣ㄱ-ㅎㅏ-ㅣ]/.test(ch)) return size * 0.98;
    if (/[A-Z]/.test(ch)) return size * 0.68;
    if (/[a-z0-9]/.test(ch)) return size * 0.56;
    if (/\s/.test(ch)) return size * 0.28;
    return size * 0.34;
  }

  function estimateLines(text, width, size, mono) {
    var t = str(text);
    if (!t) return 1;
    var lines = 1, used = 0;
    for (var i = 0; i < t.length; i++) {
      var ch = t.charAt(i);
      if (ch === '\n') { lines += 1; used = 0; continue; }
      var w = charWidth(size, ch, mono);
      if (used + w > width) { lines += 1; used = w; } else used += w;
    }
    return lines;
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
  /* ------------------------------------------------------------- 레이아웃 */
  /* 모든 좌표는 mm 입니다. HTML 미리보기·인쇄·PNG가 같은 좌표를 씁니다. */

  var LINE = 1.32;

  function textItem(text, x, y, w, size, opts) {
    var o = opts || {};
    var lh = o.lh || LINE;
    var maxLines = o.maxLines || 3;
    var lines = Math.min(maxLines, estimateLines(text, w, size, !!o.mono));
    return {
      kind: 'text', text: str(text), x: round1(x), y: round1(y), w: round1(w),
      h: round1(size * lh * lines), size: round1(size), lh: lh,
      weight: o.weight || 500, color: o.color || 'ink',
      align: o.align || 'left', mono: !!o.mono, maxLines: maxLines,
      spacing: o.spacing || 0
    };
  }

  function boxItem(x, y, w, h, opts) {
    var o = opts || {};
    return {
      kind: 'box', x: round1(x), y: round1(y), w: round1(w), h: round1(h),
      fill: o.fill || 'card', stroke: o.stroke || 'line', radius: o.radius === undefined ? 3 : o.radius
    };
  }

  function qrItem(text, x, y, size, opts) {
    var o = opts || {};
    return {
      kind: 'qr', text: str(text), x: round1(x), y: round1(y),
      w: round1(size), h: round1(size), ecc: o.ecc || 'M'
    };
  }

  function ruleItem(x, y, w, opts) {
    var o = opts || {};
    return { kind: 'rule', x: round1(x), y: round1(y), w: round1(w), h: o.thick || 0.4, color: o.color || 'line' };
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  function qrSizeFor(desired, available, min) {
    var size = Math.min(desired, available);
    return Math.max(min, Math.floor(size));
  }

  function instaHandle(url) {
    var m = /instagram\.com\/([^\/?#]+)/i.exec(str(url));
    if (m) return '@' + m[1].replace(/\/$/, '');
    var t = /tiktok\.com\/@?([^\/?#]+)/i.exec(str(url));
    if (t) return '@' + t[1];
    return domainOf(url);
  }

  function metaFor(payload, state) {
    if (payload.kind === 'wifi') {
      var w = state.wifi;
      var line1 = w.ssid || 'SSID 미입력';
      var line2 = w.security === 'nopass' ? '비밀번호 없음'
        : (w.showPass && w.pass ? 'PW ' + w.pass : '비밀번호는 QR로 자동 입력');
      return [line1, line2];
    }
    if (payload.kind === 'account') {
      return [state.pay.bank || '계좌', state.pay.account || '계좌번호 미입력'];
    }
    if (payload.key === 'insta') return [instaHandle(payload.text)];
    return [domainOf(payload.text)];
  }

  /* 한 면(패널)의 아이템을 만든다. tent 는 이 패널을 위·아래로 복제합니다. */
  function buildPanel(state, W, PH) {
    var wide = W / PH > 1.5;
    return wide ? buildWide(state, W, PH) : buildPortrait(state, W, PH);
  }

  function header(store, state, W, M, sizes) {
    var items = [];
    var y = M;
    var nameSize = sizes.name, titleSize = sizes.title, subSize = sizes.sub;
    items.push(textItem(state.shop.name || '우리 가게', M, y, W - 2 * M, nameSize, { weight: 700, color: 'muted', maxLines: 1 }));
    y += nameSize * 1.5;
    var title = titleOf(state);
    var titleLines = Math.min(2, estimateLines(title, W - 2 * M, titleSize, false));
    items.push(textItem(title, M, y, W - 2 * M, titleSize, { weight: 800, color: 'ink', maxLines: 2, lh: 1.14 }));
    y += titleSize * 1.14 * titleLines + 1.6;
    if (state.shop.tagline) {
      var tagLines = Math.min(2, estimateLines(state.shop.tagline, W - 2 * M, subSize, false));
      items.push(textItem(state.shop.tagline, M, y, W - 2 * M, subSize, { weight: 500, color: 'muted', maxLines: 2, lh: 1.34 }));
      y += subSize * 1.34 * tagLines;
    }
    y += 3.4;
    items.push(ruleItem(M, y, W - 2 * M, { thick: 0.5, color: 'accent' }));
    return { items: items, bottom: y + 5 };
  }

  function footerHeight(state, W, M, size) {
    var noteSize = size * 1.15;
    var lines = state.shop.note ? Math.min(2, estimateLines(state.shop.note, W - 2 * M, noteSize, false)) : 0;
    var phone = state.shop.phone && state.template !== 'pay' ? size * 1.9 : 0;
    return size * 1.2 + phone + (lines ? 3 + noteSize * 1.35 * lines + 3 : 0);
  }

  function footer(store, state, W, PH, M, size) {
    var items = [];
    var y = PH - M;
    items.push(textItem(CREDIT, M, y - size * 1.2, W - 2 * M, size, { color: 'muted', maxLines: 1, align: 'right', weight: 600, noMirror: true }));
    var noteSize = size * 1.15;
    var lines = state.shop.note ? Math.min(2, estimateLines(state.shop.note, W - 2 * M, noteSize, false)) : 0;
    var noteTop = y - size * 1.2 - (lines ? 3 + noteSize * 1.35 * lines : 0);
    if (lines) {
      items.push(textItem(state.shop.note, M, noteTop + 3, W - 2 * M, noteSize, { color: 'muted', maxLines: 2, lh: 1.35, noMirror: true }));
    }
    if (state.shop.phone && state.template !== 'pay') {
      items.push(textItem('문의 ' + state.shop.phone, M, noteTop - size * 1.9, W - 2 * M, size * 1.25, { color: 'accent', maxLines: 1, weight: 700, noMirror: true }));
    }
    return items;
  }

  function stepsBlock(state, type, W, M, y, size, opts) {
    var items = [];
    var o = opts || {};
    var steps = type === 'pay' ? state.pay.steps : null;
    if (!steps || !steps.length) return { items: items, bottom: y };
    items.push(textItem(o.heading || '이용 안내', M, y, W - 2 * M, size * 1.1, { weight: 800, color: 'accent', maxLines: 1 }));
    y += size * 1.1 * 1.5;
    for (var i = 0; i < steps.length; i++) {
      var text = (i + 1) + '. ' + steps[i];
      var lines = Math.min(2, estimateLines(text, W - 2 * M - 6, size, false));
      items.push(textItem(text, M + 1, y, W - 2 * M - 2, size, { color: 'ink', maxLines: 2, lh: 1.42 }));
      y += size * 1.42 * lines + 1.2;
    }
    return { items: items, bottom: y };
  }

  function bodyBottomOf(items) {
    var bottom = 0;
    for (var i = 0; i < items.length; i++) {
      var b = items[i].y + (items[i].h || 0);
      if (b > bottom) bottom = b;
    }
    return bottom;
  }

  function buildPortrait(state, W, PH) {
    var M = state.format === 'a5' ? 11 : 15;
    var nameSize = Math.max(3.4, W * 0.021);
    var titleSize = W * 0.062;
    var subSize = Math.max(3.4, W * 0.0235);
    var footSize = Math.max(2.4, W * 0.016);
    var head = header([], state, W, M, { name: nameSize, title: titleSize, sub: subSize });
    var contentTop = head.bottom;
    var contentBottom = PH - M - footerHeight(state, W, M, footSize) - 4;
    var contentH = Math.max(60, contentBottom - contentTop);
    var payloads = qrPayloads(state);
    var t = state.template;
    var body = [];

    if (t === 'combo') {
      var n = Math.max(1, payloads.length);
      var gap = 4;
      var colW = (W - 2 * M - gap * (n - 1)) / n;
      var qrSize = qrSizeFor(colW - 9, contentH * 0.56, 26);
      var cardH = qrSize + 27;
      var cardY = contentTop + 2;
      for (var i = 0; i < n; i++) {
        var x = M + i * (colW + gap);
        body.push(boxItem(x, cardY, colW, cardH, { radius: 3.4 }));
        var qx = x + (colW - qrSize) / 2;
        body.push(qrItem(payloads[i].text || ' ', qx, cardY + 7, qrSize));
        body.push(textItem(payloads[i].label, x + 2, cardY + 7 + qrSize + 4, colW - 4, Math.max(3.6, W * 0.0215), { weight: 800, color: 'accent', align: 'center', maxLines: 1 }));
        var meta = metaFor(payloads[i], state);
        for (var m = 0; m < meta.length; m++) {
          if (!meta[m]) continue;
          body.push(textItem(meta[m], x + 2, cardY + 7 + qrSize + 4 + Math.max(4.6, W * 0.026) + m * Math.max(3.8, W * 0.0195), colW - 4,
            Math.max(2.9, W * 0.016), { color: 'muted', align: 'center', maxLines: 1, mono: m === 0 && payloads[i].kind === 'wifi' }));
        }
      }
      var afterCards = cardY + cardH + 6;

      if (state.wifi.ssid && state.template === 'combo') {
        var infoH = 24;
        body.push(boxItem(M, afterCards, W - 2 * M, infoH, { radius: 3, fill: 'chip', stroke: 'line' }));
        var innerY = afterCards + 5;
        body.push(textItem('와이파이 이름', M + 5, innerY, 40, Math.max(2.9, W * 0.016), { color: 'muted', maxLines: 1 }));
        body.push(textItem(state.wifi.ssid, M + 5, innerY + 4.6, (W - 2 * M) * 0.5 - 8, Math.max(4.2, W * 0.026), { weight: 700, mono: true, maxLines: 1 }));
        if (state.wifi.showPass && state.wifi.pass) {
          body.push(textItem('비밀번호', M + (W - 2 * M) * 0.55, innerY, 40, Math.max(2.9, W * 0.016), { color: 'muted', maxLines: 1 }));
          body.push(textItem(state.wifi.pass, M + (W - 2 * M) * 0.55, innerY + 4.6, (W - 2 * M) * 0.45 - 5, Math.max(4.2, W * 0.026), { weight: 700, mono: true, maxLines: 1 }));
        } else {
          body.push(textItem('비밀번호는 QR로 자동 입력됩니다', M + (W - 2 * M) * 0.55, innerY + 5.4, (W - 2 * M) * 0.45 - 5, Math.max(3, W * 0.017), { color: 'muted', maxLines: 1 }));
        }
        afterCards += infoH + 6;
      }

      body.push(textItem('휴대폰 카메라로 QR을 비추면 바로 열립니다 · 인쇄해서 매장에 붙여 두세요', M, afterCards, W - 2 * M,
        Math.max(3, W * 0.017), { color: 'muted', align: 'center', maxLines: 2, lh: 1.4 }));
      return centerBody(head.items, body, contentTop, contentBottom, state, W, PH, M, footSize);
    }

    if (t === 'wifi') {
      var credH = 40;
      var wifiSteps = ['휴대폰 설정에서 와이파이를 켜 주세요', 'QR을 찍으면 접속 정보가 자동으로 채워집니다', '“연결”을 누르면 끝. 비밀번호를 입력할 필요가 없습니다'];
      var stepSize = Math.max(3, W * 0.0175);
      var stepsH = wifiSteps.length * Math.max(6, W * 0.032) + 4;
      var qrSize2 = qrSizeFor(W - 2 * M - 20, contentH - credH - stepsH - 14, 45);
      var qx2 = M + (W - 2 * M - qrSize2) / 2;
      var qy = contentTop + 2;
      body.push(qrItem(payloads[0].text || ' ', qx2, qy, qrSize2));
      var credY = qy + qrSize2 + 9;
      body.push(boxItem(M, credY, W - 2 * M, credH, { radius: 3.4 }));
      var rowY = credY + 6;
      var colW2 = W - 2 * M - 12;
      body.push(textItem('와이파이 이름 (SSID)', M + 6, rowY, colW2, Math.max(2.9, W * 0.016), { color: 'muted', maxLines: 1 }));
      body.push(textItem(state.wifi.ssid || 'SSID 미입력', M + 6, rowY + 5, colW2, Math.max(4.6, W * 0.03), { weight: 800, mono: true, maxLines: 1 }));
      body.push(ruleItem(M + 6, rowY + 17, colW2, { thick: 0.3 }));
      body.push(textItem('비밀번호', M + 6, rowY + 20, colW2, Math.max(2.9, W * 0.016), { color: 'muted', maxLines: 1 }));
      var passText = state.wifi.security === 'nopass' ? '없음 (개방형)'
        : (state.wifi.showPass ? (state.wifi.pass || '미입력') : 'QR로 자동 입력');
      body.push(textItem(passText, M + 6, rowY + 25, colW2, Math.max(4.6, W * 0.03), { weight: 800, mono: true, maxLines: 1 }));
      var stepY = credY + credH + 8;
      for (var s = 0; s < wifiSteps.length; s++) {
        body.push(textItem('• ' + wifiSteps[s], M, stepY, W - 2 * M, stepSize, { color: 'muted', maxLines: 2, lh: 1.4 }));
        stepY += Math.max(6, W * 0.032);
      }
      return centerBody(head.items, body, contentTop, contentBottom, state, W, PH, M, footSize);
    }

    if (t === 'pay') {
      var cardH2 = state.pay.holder ? 40 : 32;
      body.push(boxItem(M, contentTop + 2, W - 2 * M, cardH2, { radius: 3.4 }));
      var y2 = contentTop + 8;
      body.push(textItem('입금 계좌', M + 6, y2, W - 2 * M - 12, Math.max(2.9, W * 0.016), { color: 'muted', maxLines: 1 }));
      y2 += 5;
      body.push(textItem(((state.pay.bank ? state.pay.bank + ' ' : '') + (state.pay.account || '계좌번호 미입력')), M + 6, y2, W - 2 * M - 12, Math.max(5.2, W * 0.036), { weight: 800, mono: true, maxLines: 1 }));
      y2 += Math.max(8, W * 0.05);
      if (state.pay.holder) body.push(textItem('예금주 ' + state.pay.holder, M + 6, y2, W - 2 * M - 12, Math.max(3.2, W * 0.019), { color: 'muted', maxLines: 1 }));

      var phoneH = state.shop.phone ? Math.max(8, W * 0.04) : 0;
      var stepSize2 = Math.max(3.2, W * 0.0185);
      var stepsH2 = state.pay.steps.length ? 8 + state.pay.steps.length * (stepSize2 * 1.42 + 1.2) : 0;
      var qrTop = contentTop + 2 + cardH2 + 8;
      var qrSize3 = qrSizeFor(W - 2 * M - 30, contentBottom - qrTop - stepsH2 - phoneH - 14, 38);
      body.push(qrItem(payloads[0].text || ' ', M + (W - 2 * M - qrSize3) / 2, qrTop, qrSize3));
      body.push(textItem(state.pay.qrKind === 'url' ? '주문·결제 링크' : '계좌 정보 QR · 카메라로 읽으면 계좌번호가 보입니다',
        M, qrTop + qrSize3 + 3, W - 2 * M, Math.max(2.8, W * 0.0155), { color: 'muted', align: 'center', maxLines: 1 }));
      var afterQr = qrTop + qrSize3 + 9;
      var stepBlock = stepsBlock(state, 'pay', W, M, afterQr, stepSize2, { heading: '이용 안내' });
      body = body.concat(stepBlock.items);
      var phoneY = Math.max(stepBlock.bottom + 4, contentBottom - phoneH);
      if (state.shop.phone) {
        body.push(textItem('문의 ' + state.shop.phone, M, phoneY, W - 2 * M, Math.max(3.6, W * 0.023), { weight: 800, color: 'accent', align: 'center', maxLines: 1 }));
      }
      return centerBody(head.items, body, contentTop, contentBottom, state, W, PH, M, footSize);
    }

    // event
    var bandH = state.event.benefit ? 26 : 0;
    if (bandH) {
      body.push(boxItem(M, contentTop + 2, W - 2 * M, bandH, { radius: 3.4, fill: 'accent', stroke: 'accent' }));
      body.push(textItem(state.event.benefit, M + 6, contentTop + 8, W - 2 * M - 12, Math.max(3.8, W * 0.022), { weight: 800, color: 'accentInk', maxLines: 2, lh: 1.36 }));
    }
    var evQrTop = contentTop + 2 + bandH + (bandH ? 10 : 0);
    var periodH = state.event.period ? Math.max(7, W * 0.035) : 0;
    var evSteps = ['QR을 찍어 이벤트 페이지를 엽니다', '팔로우·응모를 완료합니다', '완료 화면을 직원에게 보여 주세요'];
    var evStepSize = Math.max(3, W * 0.0175);
    var evStepsH = evSteps.length * Math.max(5.6, W * 0.03);
    var qrSize4 = qrSizeFor(W - 2 * M - 26, contentBottom - evQrTop - periodH - evStepsH - 12, 42);
    body.push(qrItem(payloads[0].text || ' ', M + (W - 2 * M - qrSize4) / 2, evQrTop, qrSize4));
    var afterEv = evQrTop + qrSize4 + 4;
    if (state.event.period) {
      body.push(textItem(state.event.period, M, afterEv, W - 2 * M, Math.max(3.4, W * 0.0205), { weight: 700, color: 'ink', align: 'center', maxLines: 1 }));
      afterEv += Math.max(7, W * 0.032);
    }
    for (var e = 0; e < evSteps.length; e++) {
      body.push(textItem('• ' + evSteps[e], M, afterEv, W - 2 * M, evStepSize, { color: 'muted', maxLines: 1 }));
      afterEv += Math.max(5.6, W * 0.03);
    }
    return centerBody(head.items, body, contentTop, contentBottom, state, W, PH, M, footSize);
  }

  /* 본문 블록을 헤더와 푸터 사이에 세로 가운데 정렬 */
  function centerBody(headItems, body, contentTop, contentBottom, state, W, PH, M, footSize) {
    var bottom = bodyBottomOf(body);
    var extra = contentBottom - bottom;
    var shift = extra > 0 ? Math.min(extra / 2, extra * 0.5) : 0;
    if (shift > 0) {
      for (var i = 0; i < body.length; i++) body[i].y = round1(body[i].y + shift);
    }
    return headItems.concat(body).concat(footer(null, state, W, PH, M, footSize));
  }

  function buildWide(state, W, PH) {
    var M = 12;
    var items = [];
    var nameSize = 3.6;
    var titleSize = Math.min(9.2, PH * 0.088);
    var subSize = 3.4;
    var footSize = 2.5;
    var payloads = qrPayloads(state);
    var t = state.template;
    var n = t === 'combo' ? Math.max(1, payloads.length) : 1;
    var leftW = t === 'combo' ? Math.min(W * 0.6, 3 * 52) : Math.min(PH - 2 * M, W * 0.32);
    var qrAreaH = PH - 2 * M;

    if (t === 'combo') {
      var colW = (leftW - (n - 1) * 4) / n;
      var qrSize = qrSizeFor(colW - 9, qrAreaH - 28, 24);
      var cardH = qrSize + 23;
      for (var i = 0; i < n; i++) {
        var x = M + i * (colW + 4);
        items.push(boxItem(x, M + 4, colW, cardH, { radius: 3 }));
        items.push(qrItem(payloads[i].text || ' ', x + (colW - qrSize) / 2, M + 9, qrSize));
        items.push(textItem(payloads[i].label, x + 2, M + 9 + qrSize + 3, colW - 4, 3.5, { weight: 800, color: 'accent', align: 'center', maxLines: 1 }));
        var meta = metaFor(payloads[i], state);
        for (var m = 0; m < meta.length; m++) {
          if (!meta[m]) continue;
          items.push(textItem(meta[m], x + 2, M + 9 + qrSize + 7.2 + m * 3.4, colW - 4, 2.7, { color: 'muted', align: 'center', maxLines: 1, mono: m === 0 && payloads[i].kind === 'wifi' }));
        }
      }
    } else {
      var size = qrSizeFor(leftW - 6, qrAreaH - 10, 40);
      items.push(qrItem(payloads[0].text || ' ', M + (leftW - size) / 2, M + (qrAreaH - size) / 2, size));
    }

    // 오른쪽 텍스트 열
    var rx = M + leftW + 10;
    var rw = W - M - rx;
    var ry = M + 3;
    var footerTop = PH - M - (state.shop.note ? 12 : 5);
    var colStart = items.length;
    items.push(textItem(state.shop.name || '우리 가게', rx, ry, rw, nameSize, { weight: 700, color: 'muted', maxLines: 1 }));
    ry += nameSize * 1.5;
    var title = titleOf(state);
    items.push(textItem(title, rx, ry, rw, titleSize, { weight: 800, color: 'ink', maxLines: 2, lh: 1.12 }));
    ry += titleSize * 1.12 * Math.min(2, estimateLines(title, rw, titleSize, false)) + 1.2;
    if (state.shop.tagline) {
      items.push(textItem(state.shop.tagline, rx, ry, rw, subSize, { color: 'muted', maxLines: 2, lh: 1.32 }));
      ry += subSize * 1.32 * Math.min(2, estimateLines(state.shop.tagline, rw, subSize, false)) + 1.6;
    }

    if (t === 'combo' && state.wifi.ssid) {
      items.push(textItem('SSID ' + state.wifi.ssid + (state.wifi.showPass && state.wifi.pass ? '  ·  PW ' + state.wifi.pass : ''),
        rx, ry, rw, 3, { weight: 700, color: 'ink', maxLines: 2, lh: 1.35, mono: true }));
      ry += 3 * 1.35 + 2.4;
    }

    if (t === 'pay') {
      items.push(textItem((state.pay.bank ? state.pay.bank + ' ' : '') + (state.pay.account || '계좌번호 미입력'),
        rx, ry, rw, Math.min(6, rw * 0.062), { weight: 800, mono: true, maxLines: 1 }));
      ry += Math.min(6, rw * 0.062) * 1.55;
      if (state.pay.holder) {
        items.push(textItem('예금주 ' + state.pay.holder, rx, ry, rw, 3, { color: 'muted', maxLines: 1 }));
        ry += 4.6;
      }
      if (state.pay.steps.length) {
        items.push(textItem('이용 안내', rx, ry, rw, 3, { weight: 800, color: 'accent', maxLines: 1 }));
        ry += 5;
        for (var pi = 0; pi < state.pay.steps.length; pi += 1) {
          if (ry + 4.4 > footerTop - 6) break;
          var lineW = rw - 1;
          items.push(textItem((pi + 1) + '. ' + state.pay.steps[pi], rx, ry, lineW, 2.8, { color: 'ink', maxLines: 2, lh: 1.36 }));
          ry += 2.8 * 1.36 * Math.min(2, estimateLines(state.pay.steps[pi], lineW - 4, 2.8, false)) + 1.4;
        }
      }
      if (state.shop.phone && ry + 5 < footerTop) {
        items.push(textItem('문의 ' + state.shop.phone, rx, ry + 1, rw, 3.4, { weight: 800, color: 'accent', maxLines: 1 }));
      }
    } else if (t === 'event') {
      if (state.event.benefit) {
        var bandH2 = 13;
        items.push(boxItem(rx, ry, rw, bandH2, { radius: 2.4, fill: 'accent', stroke: 'accent' }));
        items.push(textItem(state.event.benefit, rx + 4, ry + 3.4, rw - 8, 2.8, { weight: 800, color: 'accentInk', maxLines: 2, lh: 1.28 }));
        ry += bandH2 + 3.4;
      }
      if (state.event.period) {
        items.push(textItem(state.event.period, rx, ry, rw, 3.1, { weight: 700, maxLines: 1 }));
        ry += 5;
      }
      items.push(textItem('• QR 찍기   • 팔로우·응모하기   • 완료 화면 보여 주기', rx, ry, rw, 2.7, { color: 'muted', maxLines: 2, lh: 1.42 }));
    } else {
      items.push(textItem('• 휴대폰 카메라로 QR을 비추세요', rx, ry, rw, 2.8, { color: 'muted', maxLines: 1 }));
      ry += 4.2;
      items.push(textItem('• “연결”을 누르면 끝, 비밀번호 입력 없이 접속', rx, ry, rw, 2.8, { color: 'muted', maxLines: 2, lh: 1.4 }));
    }

    // 오른쪽 열을 세로 가운데로
    var colBottom = M;
    for (var ci = colStart; ci < items.length; ci += 1) {
      colBottom = Math.max(colBottom, items[ci].y + (items[ci].h || 0));
    }
    var room = footerTop - M;
    if (colBottom - M < room - 8) {
      var shiftY = Math.min((room - (colBottom - M)) / 2, 12);
      for (var cj = colStart; cj < items.length; cj += 1) {
        items[cj].y = round1(items[cj].y + shiftY);
      }
    }

    items.push(textItem(CREDIT, rx, PH - M - 3, rw, footSize, { color: 'muted', maxLines: 1, align: 'right', weight: 600, noMirror: true }));
    if (state.shop.note) {
      items.push(textItem(state.shop.note, rx, PH - M - 8.4, rw, 2.5, { color: 'muted', maxLines: 1, lh: 1.3, noMirror: true }));
    }
    return items;
  }

  /* 패널 아이템을 180° 회전해 아래 면으로 복제 */
  function mirrorItems(items, W, H) {
    var out = [];
    for (var i = 0; i < items.length; i++) {
      var it = items[i];
      if (it.noMirror) continue;
      var copy = {};
      for (var k in it) if (Object.prototype.hasOwnProperty.call(it, k)) copy[k] = it[k];
      copy.x = round1(W - it.x - it.w);
      copy.y = round1(H - it.y - it.h);
      copy.mirror = true;
      out.push(copy);
    }
    return out;
  }

  function layout(state) {
    var s = normalizeState(state);
    var fmt = formatOf(s.format);
    var panelH = fmt.fold ? fmt.h / 2 : fmt.h;
    var items = buildPanel(s, fmt.w, panelH);
    var info = { format: fmt.id, theme: s.theme, w: fmt.w, h: fmt.h, panelH: panelH, fold: fmt.fold, items: items };
    if (fmt.fold) {
      info.items = items.concat([{ kind: 'fold', x: 0, y: panelH, w: fmt.w, h: 0 }], mirrorItems(items, fmt.w, fmt.h));
    }
    return info;
  }
  /* ------------------------------------------------------------- QR → SVG */

  function qrMatrix(text, opts) {
    var o = opts || {};
    return QR.encode(str(text), { ecc: o.ecc || 'M', mask: o.mask, version: o.version });
  }

  /**
   * QR을 인라인 SVG 문자열로 만듭니다(외부 요청 0). 흰 여백은 모듈 단위.
   * 반환: <svg …> — 미리보기·단독 HTML·인쇄에 그대로 넣습니다.
   */
  function qrSvg(text, opts) {
    var o = opts || {};
    var qr = qrMatrix(text, { ecc: o.ecc });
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
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + total + ' ' + total + '" role="img" aria-label="QR 코드" shape-rendering="crispEdges">' +
      '<rect width="' + total + '" height="' + total + '" fill="#ffffff"/>' +
      '<path d="' + d.join('') + '" fill="#000000"/></svg>';
  }

  /* ---------------------------------------------------------------- CSS */

  function themeCss() {
    var out = [];
    for (var i = 0; i < THEMES.length; i++) {
      var t = THEMES[i];
      out.push('.sp-th-' + t.id + '{--sp-bg:' + t.bg + ';--sp-ink:' + t.ink + ';--sp-muted:' + t.muted +
        ';--sp-card:' + t.card + ';--sp-line:' + t.line + ';--sp-accent:' + t.accent +
        ';--sp-accent-ink:' + t.accentInk + ';--sp-chip:' + t.chip + '}');
    }
    return out.join('\n');
  }

  function boardCss() {
    return [
      '.sp-board{position:relative;overflow:hidden;background:var(--sp-bg);color:var(--sp-ink);',
      'font-family:"Pretendard Variable",Pretendard,-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",system-ui,sans-serif;',
      'line-height:1.3;letter-spacing:-0.01em;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}',
      '.sp-board *{box-sizing:border-box}',
      themeCss(),
      '.sp-board .sp-t{position:absolute;margin:0;white-space:pre-wrap;word-break:keep-all;overflow:hidden}',
      '.sp-board .sp-t--ink{color:var(--sp-ink)}',
      '.sp-board .sp-t--muted{color:var(--sp-muted)}',
      '.sp-board .sp-t--accent{color:var(--sp-accent)}',
      '.sp-board .sp-t--accentInk{color:var(--sp-accent-ink)}',
      '.sp-board .sp-t--mono{font-variant-numeric:tabular-nums;letter-spacing:0.02em}',
      '.sp-board .sp-box{position:absolute;border:0.3mm solid var(--sp-line);background:var(--sp-card)}',
      '.sp-board .sp-box--accent{background:var(--sp-accent);border-color:var(--sp-accent)}',
      '.sp-board .sp-box--chip{background:var(--sp-chip)}',
      '.sp-board .sp-rule{position:absolute;background:var(--sp-line)}',
      '.sp-board .sp-rule--accent{background:var(--sp-accent)}',
      '.sp-board .sp-qr{position:absolute;background:#fff;padding:0;line-height:0}',
      '.sp-board .sp-qr svg{display:block;width:100%;height:100%}',
      '.sp-board .sp-fold{position:absolute;border-top:0.35mm dashed rgba(120,120,120,.55)}',
      '.sp-sheet{margin:0 auto;box-shadow:0 18px 48px -30px rgba(15,23,42,.5);background:#fff}',
      '@media print{.sp-sheet{box-shadow:none;margin:0}}'
    ].join('\n');
  }

  function pageCss(formatId) {
    var f = formatOf(formatId);
    return '@page{size:' + f.w + 'mm ' + f.h + 'mm;margin:0}';
  }

  /* ------------------------------------------------------------- HTML 렌더 */

  function colorVar(name) {
    return name === 'muted' ? 'var(--sp-muted)'
      : name === 'accent' ? 'var(--sp-accent)'
        : name === 'accentInk' ? 'var(--sp-accent-ink)'
          : 'var(--sp-ink)';
  }

  function renderItem(it, info) {
    var base, style;
    if (it.kind === 'text') {
      style = 'left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm;font-size:' + it.size + 'mm;' +
        'line-height:' + it.lh + ';font-weight:' + it.weight + ';text-align:' + it.align + ';color:' + colorVar(it.color) + ';' +
        (it.spacing ? 'letter-spacing:' + it.spacing + 'em;' : '') +
        (it.mirror ? 'transform:rotate(180deg);' : '');
      return '<div class="sp-t sp-t--' + it.color + (it.mono ? ' sp-t--mono' : '') + '" style="' + style + '">' + escapeHtml(it.text) + '</div>';
    }
    if (it.kind === 'box') {
      style = 'left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm;height:' + it.h + 'mm;border-radius:' + it.radius + 'mm;';
      return '<div class="sp-box sp-box--' + it.fill + '" style="' + style + '"></div>';
    }
    if (it.kind === 'rule') {
      style = 'left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm;height:' + it.h + 'mm;';
      return '<div class="sp-rule sp-rule--' + it.color + '" style="' + style + '"></div>';
    }
    if (it.kind === 'qr') {
      style = 'left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm;height:' + it.h + 'mm;' +
        (it.mirror ? 'transform:rotate(180deg);' : '');
      var svg;
      try {
        svg = qrSvg(it.text, { ecc: it.ecc });
      } catch (e) {
        svg = '<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;font-size:3mm;color:#b42318">QR 내용이 너무 깁니다</div>';
      }
      return '<div class="sp-qr" style="' + style + '">' + svg + '</div>';
    }
    if (it.kind === 'fold') {
      return '<div class="sp-fold" style="left:' + it.x + 'mm;top:' + it.y + 'mm;width:' + it.w + 'mm"></div>';
    }
    return '';
  }

  function renderBoard(state, opts) {
    var o = opts || {};
    var info = layout(state);
    var f = formatOf(info.format);
    var cls = 'sp-board sp-fmt-' + f.id + ' sp-th-' + info.theme + (o.demo ? ' sp-board--demo' : '');
    var style = 'width:' + f.w + 'mm;height:' + f.h + 'mm;';
    var html = '<div class="' + cls + '" style="' + style + '" data-format="' + f.id + '" data-theme="' + info.theme + '">';
    for (var i = 0; i < info.items.length; i++) html += renderItem(info.items[i], info);
    return html + '</div>';
  }

  /* ------------------------------------------------------------ 단독 HTML */

  function safeName(value) {
    var v = str(value).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    return v.slice(0, 48) || 'store-pop';
  }

  function pngFileName(state) {
    var s = normalizeState(state);
    return safeName('매장판-' + (s.shop.name || '안내판') + '-' + templateOf(s.template).short + '-' + formatOf(s.format).short) + '.png';
  }

  function htmlFileName(state) {
    var s = normalizeState(state);
    return safeName('매장판-' + (s.shop.name || '안내판') + '-' + templateOf(s.template).short + '-' + formatOf(s.format).short) + '.html';
  }

  function standaloneHtml(state) {
    var s = normalizeState(state);
    var f = formatOf(s.format);
    var title = (s.shop.name ? s.shop.name + ' ' : '') + titleOf(s) + ' · 매장판';
    var board = renderBoard(s);
    return '<!DOCTYPE html>\n<html lang="ko">\n<head>\n<meta charset="utf-8">\n' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' +
      '<title>' + escapeHtml(title) + '</title>\n' +
      '<meta name="description" content="' + escapeHtml('매장판으로 만든 ' + f.name + ' 안내판입니다. 인쇄해서 매장에 붙이세요.') + '">\n' +
      '<meta name="robots" content="noindex">\n<style>\n' + boardCss() + '\n' + pageCss(f.id) + '\n' +
      'html,body{margin:0;padding:0;background:#f2f3f5}\n' +
      'body{padding:16px 0}\n' +
      '.sp-hint{max-width:640px;margin:14px auto 0;font:400 13px/1.6 system-ui,sans-serif;color:#555;text-align:center;padding:0 16px}\n' +
      '@media print{body{background:#fff;padding:0}.sp-hint{display:none}}\n' +
      '</style>\n</head>\n<body>\n' + board + '\n' +
      '<p class="sp-hint">인쇄(Ctrl+P 또는 ⌘+P)에서 용지 크기를 ' + f.name.replace(/\s.*$/, '') +
      '로, 여백을 “없음”으로 두면 그대로 인쇄됩니다. 이 파일은 인터넷 연결 없이도 열립니다.</p>\n' +
      '<p class="sp-hint">' + escapeHtml(LEGAL) + '</p>\n</body>\n</html>\n';
  }

  /* ---------------------------------------------------------- 캔버스(PNG) */

  function fontFamily(mono) {
    return mono
      ? 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'
      : '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  }

  function wrapLines(ctx, text, maxW, maxLines, size, mono) {
    var out = [];
    var paragraphs = str(text).split('\n');
    for (var p = 0; p < paragraphs.length; p++) {
      var words = paragraphs[p].split(' ');
      var line = '';
      for (var i = 0; i < words.length; i++) {
        var candidate = line ? line + ' ' + words[i] : words[i];
        var width = measure(ctx, candidate, size, mono);
        if (width > maxW && line) {
          out.push(line);
          line = words[i];
          if (out.length >= maxLines) break;
        } else {
          line = candidate;
        }
      }
      if (out.length >= maxLines) break;
      out.push(line);
    }
    if (out.length > maxLines) out = out.slice(0, maxLines);
    return out.length ? out : [''];
  }

  function measure(ctx, text, size, mono) {
    if (ctx && typeof ctx.measureText === 'function') {
      var m = ctx.measureText(str(text));
      if (m && typeof m.width === 'number' && m.width > 0) return m.width;
    }
    var total = 0;
    for (var i = 0; i < text.length; i++) total += charWidth(size, text.charAt(i), mono);
    return total;
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    var rad = Math.max(0, Math.min(r, Math.min(w, h) / 2));
    if (typeof ctx.roundRect === 'function') {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, rad);
      return true;
    }
    if (typeof ctx.beginPath === 'function') {
      ctx.beginPath();
      if (typeof ctx.moveTo === 'function') {
        ctx.moveTo(x + rad, y);
        ctx.lineTo(x + w - rad, y);
        ctx.quadraticCurveTo ? ctx.quadraticCurveTo(x + w, y, x + w, y + rad) : ctx.lineTo(x + w, y + rad);
        ctx.lineTo(x + w, y + h - rad);
        ctx.quadraticCurveTo ? ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h) : ctx.lineTo(x + w - rad, y + h);
        ctx.lineTo(x + rad, y + h);
        ctx.quadraticCurveTo ? ctx.quadraticCurveTo(x, y + h, x, y + h - rad) : ctx.lineTo(x, y + h - rad);
        ctx.lineTo(x, y + rad);
        ctx.quadraticCurveTo ? ctx.quadraticCurveTo(x, y, x + rad, y) : ctx.lineTo(x + rad, y);
        ctx.closePath && ctx.closePath();
      }
      return true;
    }
    return false;
  }

  /**
   * 안내판을 캔버스에 그립니다. 미리보기 HTML과 같은 좌표(layout)를 씁니다.
   * opts.pixelWidth 기본 1240px (A4 150dpi) — A4/A5는 1240×1754, 텐트는 1754×1240.
   */
  function drawBoard(ctx, state, opts) {
    var o = opts || {};
    var info = layout(state);
    var th = themeOf(info.theme);
    var pxW = Math.max(240, Math.round(o.pixelWidth || 1240));
    var scale = pxW / info.w;
    var pxH = Math.round(info.h * scale);

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, pxW, pxH);

    for (var i = 0; i < info.items.length; i++) {
      var it = info.items[i];
      var x = it.x * scale, y = it.y * scale, w = it.w * scale, h = (it.h || 0) * scale;
      var mirrored = !!it.mirror;
      if (mirrored && typeof ctx.save === 'function') {
        ctx.save();
        ctx.translate(x + w / 2, y + h / 2);
        ctx.rotate(Math.PI);
        x = -w / 2;
        y = -h / 2;
      }
      if (it.kind === 'box') {
        ctx.fillStyle = it.fill === 'accent' ? th.accent : it.fill === 'chip' ? th.chip : th.card;
        if (roundRectPath(ctx, x, y, w, h, it.radius * scale)) {
          ctx.fill();
          if (it.fill !== 'accent') {
            ctx.strokeStyle = th.line;
            ctx.lineWidth = Math.max(1, 0.3 * scale);
            ctx.stroke();
          }
        } else {
          ctx.fillRect(x, y, w, h);
        }
      } else if (it.kind === 'rule') {
        ctx.fillStyle = it.color === 'accent' ? th.accent : th.line;
        ctx.fillRect(x, y, w, Math.max(1, h));
      } else if (it.kind === 'fold') {
        if (typeof ctx.setLineDash === 'function') ctx.setLineDash([6, 6]);
        ctx.strokeStyle = 'rgba(120,120,120,.55)';
        ctx.lineWidth = Math.max(1, 0.35 * scale);
        if (typeof ctx.beginPath === 'function') {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + w, y);
          ctx.stroke();
        }
        if (typeof ctx.setLineDash === 'function') ctx.setLineDash([]);
      } else if (it.kind === 'qr') {
        var qr;
        try {
          qr = qrMatrix(it.text, { ecc: it.ecc });
        } catch (e) {
          qr = null;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, w, h);
        if (qr) {
          var quiet = 3;
          var mod = w / (qr.size + quiet * 2);
          ctx.fillStyle = '#000000';
          for (var r = 0; r < qr.size; r++) {
            for (var c = 0; c < qr.size; c++) {
              if (qr.matrix[r][c]) {
                ctx.fillRect(x + (c + quiet) * mod, y + (r + quiet) * mod, Math.ceil(mod), Math.ceil(mod));
              }
            }
          }
        }
      } else if (it.kind === 'text') {
        var sizePx = it.size * scale;
        ctx.font = it.weight + ' ' + sizePx + 'px ' + fontFamily(it.mono);
        ctx.fillStyle = it.color === 'muted' ? th.muted : it.color === 'accent' ? th.accent : it.color === 'accentInk' ? th.accentInk : th.ink;
        ctx.textBaseline = 'top';
        var lines = wrapLines(ctx, it.text, w, it.maxLines, sizePx, it.mono);
        var lineH = sizePx * it.lh;
        if (it.align === 'center') {
          ctx.textAlign = 'center';
          for (var li = 0; li < lines.length; li++) ctx.fillText(lines[li], x + w / 2, y + li * lineH);
        } else if (it.align === 'right') {
          ctx.textAlign = 'right';
          for (var ri = 0; ri < lines.length; ri++) ctx.fillText(lines[ri], x + w, y + ri * lineH);
        } else {
          ctx.textAlign = 'left';
          for (var ai = 0; ai < lines.length; ai++) ctx.fillText(lines[ai], x, y + ai * lineH);
        }
      }
      if (mirrored && typeof ctx.restore === 'function') ctx.restore();
    }
    return { width: pxW, height: pxH, scale: scale, format: info.format };
  }

  return {
    VERSION: VERSION,
    MAX: MAX,
    LEGAL: LEGAL,
    LEGAL_TOOL: LEGAL_TOOL,
    CREDIT: CREDIT,
    TEMPLATES: TEMPLATES,
    THEMES: THEMES,
    FORMATS: FORMATS,
    PRESETS: PRESETS,
    // 도구
    str: str,
    trimStr: trimStr,
    clip: clip,
    clamp: clamp,
    escapeHtml: escapeHtml,
    byteLength: byteLength,
    formatPhone: formatPhone,
    normalizeUrl: normalizeUrl,
    domainOf: domainOf,
    instaHandle: instaHandle,
    safeName: safeName,
    // 모델
    blankState: blankState,
    normalizeState: normalizeState,
    sampleState: sampleState,
    presetState: presetState,
    templateOf: templateOf,
    themeOf: themeOf,
    formatOf: formatOf,
    presetOf: presetOf,
    titleOf: titleOf,
    parseSteps: parseSteps,
    // 와이파이
    wifiEscape: wifiEscape,
    wifiSecurity: wifiSecurity,
    wifiString: wifiString,
    accountText: accountText,
    // QR
    QR: QR,
    qrMatrix: qrMatrix,
    qrSvg: qrSvg,
    qrPayloads: qrPayloads,
    // 검증
    validate: validate,
    hasErrors: hasErrors,
    // 레이아웃·렌더
    layout: layout,
    renderBoard: renderBoard,
    boardCss: boardCss,
    pageCss: pageCss,
    standaloneHtml: standaloneHtml,
    drawBoard: drawBoard,
    pngFileName: pngFileName,
    htmlFileName: htmlFileName
  };
});

/* 서명한장 — 프리랜서·소상공인·크리에이터용 계약서·동의서 코어
 * 브라우저(window.CM)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0, 서버 전송 0.
 * 계약서 1종을 "블록" 배열로 만들고, 미리보기(HTML)·일반 텍스트·단독 HTML 세 형태로 렌더링합니다.
 * 손글씨 서명은 data:image/png (base64)만 받아들이고, 그 외 문자열은 버립니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;

  var DISCLAIMER = '본 생성기는 일반적인 표준 양식을 바탕으로 한 참고용 초안이며, 법률 자문이 아닙니다. 계약 내용과 특약은 실제 거래에 맞게 검토하고, 분쟁 가능성이 있는 계약은 변호사·노무사 등 전문가의 확인을 받으세요.';
  var NO_STORE = '입력한 정보와 서명은 서버로 전송·저장되지 않으며, 문서 생성과 서명은 브라우저 안에서만 이루어집니다.';

  /* ================================================================ 문서 종류 */

  var DOC_TYPES = {
    freelance: {
      id: 'freelance', name: '프리랜서 외주·용역 계약서', short: '외주계약서',
      latin: 'FREELANCE SERVICE AGREEMENT', emoji: '🧑‍💻',
      about: '업무 범위·납품일·대금·수정 횟수·저작권 귀속',
      roleA: '발주처(갑)', roleB: '수급인(을)',
      signA: '갑 (발주처)', signB: '을 (수급인)'
    },
    consent: {
      id: 'consent', name: '초상권·촬영·체험단 활용 동의서', short: '촬영동의서',
      latin: 'IMAGE & CONTENT RELEASE', emoji: '📸',
      about: '촬영 일시·장소, 활용 채널·기간, 2차 가공, 보상, 철회',
      roleA: '촬영·활용 주체(갑)', roleB: '동의자(을)',
      signA: '갑 (촬영·활용 주체)', signB: '을 (동의자)'
    },
    nda: {
      id: 'nda', name: '비밀유지서약서(NDA)', short: 'NDA',
      latin: 'NON-DISCLOSURE AGREEMENT', emoji: '🔒',
      about: '비밀정보 범위, 목적 외 사용 금지, 유지 기간, 반환·파기, 손해배상',
      roleA: '정보 제공자(갑)', roleB: '정보 수령자(을)',
      signA: '갑 (정보 제공자)', signB: '을 (정보 수령자)'
    },
    staff: {
      id: 'staff', name: '단기 스태프·행사 지원 확인서', short: '스태프 확인서',
      latin: 'SHORT-TERM STAFF CONFIRMATION', emoji: '🎪',
      about: '근무 일시·장소, 시급·일당, 지급일, 휴게시간, 업무 내용',
      roleA: '사업주(갑)', roleB: '스태프(을)',
      signA: '갑 (사업주)', signB: '을 (스태프)'
    }
  };

  var DOC_LIST = ['freelance', 'consent', 'nda', 'staff'];

  /* ================================================================ 선택지 */

  var CHANNELS = [
    { id: 'instagram', label: '인스타그램' },
    { id: 'youtube', label: '유튜브·릴스' },
    { id: 'blog', label: '블로그·티스토리' },
    { id: 'homepage', label: '홈페이지·스마트스토어' },
    { id: 'offline', label: '매장·오프라인' },
    { id: 'ad', label: '유료 광고 집행' }
  ];

  var EDIT_SCOPES = [
    { id: 'original', label: '원본 그대로 사용' },
    { id: 'edit', label: '색보정·자막 등 편집' },
    { id: 'crop', label: '일부 크롭·부분 사용' },
    { id: 'second', label: '2차 창작(밈·광고 소재)' }
  ];

  var COMPENSATIONS = [
    { id: 'none', label: '무상(체험·제품 제공)' },
    { id: 'product', label: '제품·서비스 제공' },
    { id: 'fee', label: '원고료·촬영비 지급' }
  ];

  var PAY_TYPES = [
    { id: 'hourly', label: '시급' },
    { id: 'daily', label: '일당' }
  ];

  var COPYRIGHTS = [
    { id: 'a', label: '갑(발주처)에게 귀속' },
    { id: 'b', label: '을(수급인) 보유 + 갑에게 사용권' },
    { id: 'joint', label: '공동 소유' }
  ];

  var PENALTY_MODES = [
    { id: 'actual', label: '실제 손해액 배상' },
    { id: 'fixed', label: '위약금 정액' }
  ];

  /* ================================================================== 프리셋 */

  var PRESETS = [
    {
      id: 'freelance', emoji: '🧑‍💻', name: '프리랜서 외주·용역',
      tagline: '디자인·영상·개발·글쓰기 외주를 맡길 때',
      adds: ['업무 범위·납품일·선금/잔금', '무상 수정 횟수와 추가 업무', '지체상금·해지·저작권 귀속']
    },
    {
      id: 'consent', emoji: '📸', name: '초상권·촬영·체험단',
      tagline: '촬영·협찬 콘텐츠를 받아 쓸 때',
      adds: ['활용 채널과 사용 기간', '2차 가공 범위·보상 조건', '철회·삭제 요청 절차']
    },
    {
      id: 'nda', emoji: '🔒', name: '비밀유지서약(NDA)',
      tagline: '기획·견적·단가를 먼저 공유할 때',
      adds: ['비밀정보의 범위와 예외', '목적 외 사용·제3자 제공 금지', '유지 기간·반환·파기·손해배상']
    },
    {
      id: 'staff', emoji: '🎪', name: '단기 스태프·행사 지원',
      tagline: '팝업·행사 하루 이틀 사람을 쓸 때',
      adds: ['근무 일시·장소·업무 내용', '시급·일당과 지급일', '휴게시간·안전·불참 처리']
    }
  ];

  /* ================================================================= 샘플 값 */

  var SAMPLES = {
    freelance: {
      partyA: { name: '하루브랜드 주식회사', owner: '최민지', bizNo: '124-81-00998', addr: '서울 마포구 월드컵로 12, 3층', phone: '02-1234-5678', email: 'hello@haru.co.kr' },
      partyB: { name: '김서연(프리랜서)', owner: '김서연', bizNo: '', addr: '서울 은평구 통일로 88, 2층', phone: '010-2345-6789', email: 'seoyeon@example.kr' },
      freelance: {
        jobTitle: '브랜드 로고·패키지 디자인',
        scope: '로고 1종, 패키지 3종 디자인, 인쇄용 파일 제작, 브랜드 컬러 가이드 1장',
        deliverables: 'AI·PDF 원본 파일, PNG 미리보기, 색상·폰트 가이드',
        total: 3000000, depositRate: 30, balanceDays: 7, revisions: 2,
        delayRate: 0.1, delayCap: 10, copyright: 'a',
        killFee: '진행된 업무량에 해당하는 대금의 30%', nda: true
      }
    },
    consent: {
      partyA: { name: '하루스튜디오', owner: '정하윤', bizNo: '211-14-55679', addr: '서울 성동구 연무장길 45', phone: '02-9876-5432', email: 'studio@haru.co.kr' },
      partyB: { name: '이도현', owner: '이도현', bizNo: '', addr: '서울 광진구 능동로 20', phone: '010-3456-7890', email: 'dohyun@example.kr' },
      consent: {
        shootPlace: '서울 성수동 하루스튜디오 A홀', channels: ['instagram', 'youtube', 'blog', 'homepage'],
        useMonths: 12, editScope: 'edit', compensation: 'fee', feeAmount: 300000,
        revokeDays: 7, minor: false, privacy: true
      }
    },
    nda: {
      partyA: { name: '하루브랜드 주식회사', owner: '최민지', bizNo: '124-81-00998', addr: '서울 마포구 월드컵로 12, 3층', phone: '02-1234-5678', email: 'hello@haru.co.kr' },
      partyB: { name: '김서연', owner: '김서연', bizNo: '', addr: '서울 은평구 통일로 88, 2층', phone: '010-2345-6789', email: 'seoyeon@example.kr' },
      nda: {
        purpose: '신규 브랜드 캠페인 협업 검토와 견적 산출',
        secretScope: '캠페인 기획안, 견적·단가표, 거래처·매출 정보, 디자인 시안과 소스 파일',
        years: 3, returnDays: 7, penaltyMode: 'actual', penaltyAmount: 10000000
      }
    },
    staff: {
      partyA: { name: '하루이벤트', owner: '한지훈', bizNo: '305-22-33446', addr: '서울 송파구 올림픽로 300', phone: '02-555-1234', email: 'event@haru.co.kr' },
      partyB: { name: '박준호', owner: '박준호', bizNo: '', addr: '서울 강동구 천호대로 100', phone: '010-4567-8901', email: 'junho@example.kr' },
      staff: {
        role: '팝업스토어 운영·고객 응대', workPlace: '서울 성수동 팝업스토어 1층',
        days: 3, hoursPerDay: 8, payType: 'hourly', payAmount: 12000,
        payDate: '근무 종료 후 7일 이내', breakMinutes: 60,
        meal: '도시락 제공', insurance: 'none'
      }
    }
  };

  /* ================================================================ 공통 도구 */

  function str(v) { return v === null || v === undefined ? '' : String(v); }
  function trimStr(v) { return str(v).trim(); }
  function num(v) { var n = Number(str(v).replace(/[,\s원₩]/g, '')); return isFinite(n) ? n : 0; }
  function r0(x) { return Math.round(Number(x) || 0); }
  function clampNumber(v, min, max, fallback) {
    var n = Number(str(v).replace(/[^0-9.-]/g, ''));
    if (!isFinite(n)) n = fallback;
    return Math.min(max, Math.max(min, n));
  }
  function sliceText(v, max) { return str(v).slice(0, max); }
  function digitsOnly(v) { return str(v).replace(/[^0-9]/g, ''); }

  function formatNumber(value) {
    var n = r0(value);
    var sign = n < 0 ? '-' : '';
    return sign + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function won(value) { return formatNumber(value) + '원'; }

  function escapeHtml(value) {
    return str(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var DIGITS = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  var UNIT4 = ['', '십', '백', '천'];
  var BIG = ['', '만', '억', '조', '경'];

  function numberToKorean(value) {
    var n = r0(Math.abs(Number(value) || 0));
    if (n === 0) return '영';
    var groups = [];
    while (n > 0) { groups.push(n % 10000); n = Math.floor(n / 10000); }
    var out = '';
    for (var i = groups.length - 1; i >= 0; i -= 1) {
      var g = groups[i];
      if (!g) continue;
      var part = '';
      for (var d = 3; d >= 0; d -= 1) {
        var digit = Math.floor(g / Math.pow(10, d)) % 10;
        if (!digit) continue;
        part += (digit === 1 && d > 0 ? '' : DIGITS[digit]) + UNIT4[d];
      }
      out += part + BIG[i];
    }
    return out;
  }

  function amountInKorean(value) {
    return '일금 ' + numberToKorean(value) + '원정';
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO(now) {
    var d = now instanceof Date ? now : new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function isISODate(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(str(v))) return false;
    var p = str(v).split('-');
    var y = +p[0];
    var m = +p[1];
    var d = +p[2];
    if (m < 1 || m > 12 || d < 1) return false;
    var last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    return d <= last;
  }

  function addDaysISO(iso, days) {
    if (!isISODate(iso)) return '';
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    d.setUTCDate(d.getUTCDate() + (Number(days) || 0));
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function addMonthsISO(iso, months) {
    if (!isISODate(iso)) return '';
    var p = iso.split('-');
    var y = +p[0];
    var m = +p[1] - 1 + (Number(months) || 0);
    var day = +p[2];
    var probe = new Date(Date.UTC(y, m, 1));
    var ty = probe.getUTCFullYear();
    var tm = probe.getUTCMonth();
    var last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
    return ty + '-' + pad2(tm + 1) + '-' + pad2(Math.min(day, last));
  }

  function formatDateKo(iso) {
    if (!isISODate(iso)) return '';
    var p = iso.split('-');
    return +p[0] + '년 ' + (+p[1]) + '월 ' + (+p[2]) + '일';
  }

  function formatDateDot(iso) {
    if (!isISODate(iso)) return '';
    var p = iso.split('-');
    return p[0] + '. ' + (+p[1]) + '. ' + (+p[2]) + '.';
  }

  function weekdayKo(iso) {
    if (!isISODate(iso)) return '';
    var p = iso.split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return ['일', '월', '화', '수', '목', '금', '토'][d.getUTCDay()] + '요일';
  }

  function formatBizNo(v) {
    var d = digitsOnly(v);
    if (d.length !== 10) return str(v).trim();
    return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }

  function bizNoValid(v) {
    var d = digitsOnly(v);
    if (d.length !== 10) return false;
    var sum = 0;
    var weights = [1, 3, 7, 1, 3, 7, 1, 3, 5];
    for (var i = 0; i < 9; i += 1) sum += (+d[i]) * weights[i];
    sum += Math.floor((+d[8]) * 5 / 10);
    return (10 - (sum % 10)) % 10 === +d[9];
  }

  function formatPhone(v) {
    var d = digitsOnly(v);
    if (d.length === 11 && d.slice(0, 3) === '010') return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
    if (d.length === 10 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    if (d.length === 10 && (d.slice(0, 3) === '031' || d.slice(0, 3) === '032' || d.slice(0, 3) === '033' || d.slice(0, 3) === '041' || d.slice(0, 3) === '042' || d.slice(0, 3) === '043' || d.slice(0, 3) === '044' || d.slice(0, 3) === '051' || d.slice(0, 3) === '052' || d.slice(0, 3) === '053' || d.slice(0, 3) === '054' || d.slice(0, 3) === '055' || d.slice(0, 3) === '061' || d.slice(0, 3) === '062' || d.slice(0, 3) === '063' || d.slice(0, 3) === '064')) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    if (d.length === 9 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
    if (d.length === 8 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    return str(v).trim();
  }

  function emailValid(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimStr(v)); }

  function moneyInput(v) { return r0(Math.max(0, Math.min(1000000000, num(v)))); }

  /* ================================================================ 계산 */

  /** 선금·잔금 분할 */
  function freelancePay(total, depositRate) {
    var t = moneyInput(total);
    var rate = clampNumber(depositRate, 0, 100, 30);
    var deposit = r0(t * rate / 100);
    return { total: t, rate: rate, deposit: deposit, balance: t - deposit, balanceRate: 100 - rate };
  }

  /** 1일 지체상금과 상한 */
  function delayInfo(total, delayRate, delayCap) {
    var t = moneyInput(total);
    var rate = clampNumber(delayRate, 0, 5, 0.1);
    var cap = clampNumber(delayCap, 0, 100, 10);
    return {
      total: t, rate: rate, capRate: cap,
      perDay: r0(t * rate / 100),
      max: r0(t * cap / 100),
      perDay3: r0(t * rate / 100) * 3
    };
  }

  /** 3.3% 원천징수 (소득세 3% · 지방소득세 0.3%, 원 미만 절사) */
  function withholding(amount) {
    var gross = moneyInput(amount);
    var income = Math.floor(gross * 0.03);
    var local = Math.floor(income * 0.1);
    return { gross: gross, income: income, local: local, tax: income + local, net: gross - income - local };
  }

  /** 스태프 예상 급여 */
  function staffPay(payType, amount, hoursPerDay, days) {
    var hours = Math.max(0, Math.min(24, Number(hoursPerDay) || 0));
    var dayCount = Math.max(0, Math.min(60, Number(days) || 0));
    var rate = moneyInput(amount);
    if (payType === 'daily') {
      var gross = r0(rate * dayCount);
      return { type: 'daily', rate: rate, hours: hours * dayCount, days: dayCount, gross: gross };
    }
    var totalHours = hours * dayCount;
    return { type: 'hourly', rate: rate, hours: totalHours, days: dayCount, gross: r0(rate * totalHours) };
  }

  /** 근로기준법 제54조 휴게시간 기준 (4시간 30분, 8시간 1시간) */
  function breakMinutesFor(hoursPerDay) {
    var h = Number(hoursPerDay) || 0;
    if (h >= 8) return 60;
    if (h >= 4) return 30;
    return 0;
  }

  /* ================================================================ 상태 */

  function blankParties() {
    return { name: '', owner: '', bizNo: '', addr: '', phone: '', email: '' };
  }

  function blankStamp() {
    return { on: false, text: '' };
  }

  function blankState() {
    var today = todayISO();
    return {
      v: VERSION,
      type: 'freelance',
      date: today,
      sample: false,
      partyA: blankParties(),
      partyB: blankParties(),
      sig: { a: '', b: '', shape: 'circle', color: '#b3342c', stampA: blankStamp(), stampB: blankStamp() },
      freelance: {
        jobTitle: '', scope: '', deliverables: '',
        startDate: today, dueDate: addDaysISO(today, 14),
        total: 0, depositRate: 30, balanceDays: 7, revisions: 2,
        delayRate: 0.1, delayCap: 10, copyright: 'a', killFee: '', nda: true
      },
      consent: {
        shootDate: addDaysISO(today, 7), shootPlace: '', channels: ['instagram', 'blog'],
        useMonths: 12, editScope: 'edit', compensation: 'none', feeAmount: 0,
        revokeDays: 7, minor: false, privacy: true
      },
      nda: {
        purpose: '', secretScope: '', years: 3, returnDays: 7,
        penaltyMode: 'actual', penaltyAmount: 0
      },
      staff: {
        role: '', workPlace: '', workStart: today, workEnd: today, days: 1,
        hoursPerDay: 8, payType: 'hourly', payAmount: 0, payDate: '근무 종료 후 7일 이내',
        breakMinutes: 60, meal: '', insurance: 'none'
      }
    };
  }

  function typeById(id) { return DOC_TYPES[id] || null; }
  function presetById(id) { return typeById(id); }
  function channelById(id) {
    for (var i = 0; i < CHANNELS.length; i += 1) if (CHANNELS[i].id === id) return CHANNELS[i];
    return null;
  }
  function editScopeById(id) {
    for (var i = 0; i < EDIT_SCOPES.length; i += 1) if (EDIT_SCOPES[i].id === id) return EDIT_SCOPES[i];
    return EDIT_SCOPES[0];
  }
  function compensationById(id) {
    for (var i = 0; i < COMPENSATIONS.length; i += 1) if (COMPENSATIONS[i].id === id) return COMPENSATIONS[i];
    return COMPENSATIONS[0];
  }
  function copyrightById(id) {
    for (var i = 0; i < COPYRIGHTS.length; i += 1) if (COPYRIGHTS[i].id === id) return COPYRIGHTS[i];
    return COPYRIGHTS[0];
  }
  function penaltyModeById(id) {
    for (var i = 0; i < PENALTY_MODES.length; i += 1) if (PENALTY_MODES[i].id === id) return PENALTY_MODES[i];
    return PENALTY_MODES[0];
  }

  function normalizeParty(raw) {
    var p = raw && typeof raw === 'object' ? raw : {};
    return {
      name: sliceText(p.name, 60),
      owner: sliceText(p.owner, 40),
      bizNo: formatBizNo(p.bizNo),
      addr: sliceText(p.addr, 120),
      phone: formatPhone(p.phone),
      email: sliceText(p.email, 80)
    };
  }

  function normalizeChannels(raw) {
    var out = [];
    if (Object.prototype.toString.call(raw) === '[object Array]') {
      for (var i = 0; i < raw.length; i += 1) {
        var c = channelById(raw[i]);
        if (c && out.indexOf(c.id) === -1) out.push(c.id);
      }
    }
    return out;
  }

  var SIG_RE = /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/;

  /** 손글씨 서명은 PNG data URL만 인정한다. 그 외(javascript:, 외부 URL, SVG)는 빈 값. */
  function signatureUrl(raw) {
    var v = trimStr(raw);
    if (!v || v.length > 400000) return '';
    return SIG_RE.test(v) ? v : '';
  }

  function normalizeStamp(raw) {
    var s = raw && typeof raw === 'object' ? raw : {};
    return { on: !!s.on, text: sliceText(s.text, 12) };
  }

  function normalizeState(input) {
    var base = blankState();
    var src = input && typeof input === 'object' ? input : {};
    var out = base;
    out.v = VERSION;
    out.type = typeById(src.type) ? src.type : base.type;
    out.date = isISODate(src.date) ? src.date : base.date;
    out.sample = !!src.sample;
    out.partyA = normalizeParty(src.partyA);
    out.partyB = normalizeParty(src.partyB);

    var sig = src.sig && typeof src.sig === 'object' ? src.sig : {};
    out.sig = {
      a: signatureUrl(sig.a),
      b: signatureUrl(sig.b),
      shape: sig.shape === 'square' ? 'square' : 'circle',
      color: /^#[0-9a-fA-F]{6}$/.test(str(sig.color)) ? sig.color : '#b3342c',
      stampA: normalizeStamp(sig.stampA),
      stampB: normalizeStamp(sig.stampB)
    };

    var f = src.freelance && typeof src.freelance === 'object' ? src.freelance : {};
    out.freelance = {
      jobTitle: sliceText(f.jobTitle, 80),
      scope: sliceText(f.scope, 600),
      deliverables: sliceText(f.deliverables, 300),
      startDate: isISODate(f.startDate) ? f.startDate : base.freelance.startDate,
      dueDate: isISODate(f.dueDate) ? f.dueDate : base.freelance.dueDate,
      total: moneyInput(f.total),
      depositRate: clampNumber(f.depositRate === undefined ? 30 : f.depositRate, 0, 100, 30),
      balanceDays: clampNumber(f.balanceDays === undefined ? 7 : f.balanceDays, 0, 90, 7),
      revisions: clampNumber(f.revisions === undefined ? 2 : f.revisions, 0, 10, 2),
      delayRate: clampNumber(f.delayRate === undefined ? 0.1 : f.delayRate, 0, 5, 0.1),
      delayCap: clampNumber(f.delayCap === undefined ? 10 : f.delayCap, 0, 100, 10),
      copyright: copyrightById(f.copyright).id,
      killFee: sliceText(f.killFee, 200),
      nda: f.nda === undefined ? true : !!f.nda
    };

    var c = src.consent && typeof src.consent === 'object' ? src.consent : {};
    out.consent = {
      shootDate: isISODate(c.shootDate) ? c.shootDate : base.consent.shootDate,
      shootPlace: sliceText(c.shootPlace, 120),
      channels: normalizeChannels(c.channels),
      useMonths: clampNumber(c.useMonths === undefined ? 12 : c.useMonths, 1, 120, 12),
      editScope: editScopeById(c.editScope).id,
      compensation: compensationById(c.compensation).id,
      feeAmount: moneyInput(c.feeAmount),
      revokeDays: clampNumber(c.revokeDays === undefined ? 7 : c.revokeDays, 0, 90, 7),
      minor: !!c.minor,
      privacy: c.privacy === undefined ? true : !!c.privacy
    };

    var n = src.nda && typeof src.nda === 'object' ? src.nda : {};
    out.nda = {
      purpose: sliceText(n.purpose, 300),
      secretScope: sliceText(n.secretScope, 600),
      years: clampNumber(n.years === undefined ? 3 : n.years, 1, 20, 3),
      returnDays: clampNumber(n.returnDays === undefined ? 7 : n.returnDays, 0, 90, 7),
      penaltyMode: penaltyModeById(n.penaltyMode).id,
      penaltyAmount: moneyInput(n.penaltyAmount)
    };

    var st = src.staff && typeof src.staff === 'object' ? src.staff : {};
    out.staff = {
      role: sliceText(st.role, 120),
      workPlace: sliceText(st.workPlace, 120),
      workStart: isISODate(st.workStart) ? st.workStart : base.staff.workStart,
      workEnd: isISODate(st.workEnd) ? st.workEnd : base.staff.workEnd,
      days: clampNumber(st.days === undefined ? 1 : st.days, 1, 60, 1),
      hoursPerDay: clampNumber(st.hoursPerDay === undefined ? 8 : st.hoursPerDay, 1, 16, 8),
      payType: st.payType === 'daily' ? 'daily' : 'hourly',
      payAmount: moneyInput(st.payAmount),
      payDate: sliceText(st.payDate, 60) || base.staff.payDate,
      breakMinutes: clampNumber(st.breakMinutes === undefined ? 60 : st.breakMinutes, 0, 180, 60),
      meal: sliceText(st.meal, 80),
      insurance: st.insurance === 'four' ? 'four' : 'none'
    };
    return out;
  }

  function applyPreset(state, id) {
    var next = normalizeState(state);
    var t = typeById(id);
    if (!t) return next;
    next.type = t.id;
    next.sample = false;
    var base = blankState();
    if (t.id === 'freelance') next.freelance = base.freelance;
    if (t.id === 'consent') next.consent = base.consent;
    if (t.id === 'nda') next.nda = base.nda;
    if (t.id === 'staff') next.staff = base.staff;
    return next;
  }

  function sampleState(id) {
    var t = typeById(id) || DOC_TYPES.freelance;
    var next = normalizeState(blankState());
    var sample = SAMPLES[t.id];
    next.type = t.id;
    next.partyA = normalizeParty(sample.partyA);
    next.partyB = normalizeParty(sample.partyB);
    for (var key in sample) {
      if (!Object.prototype.hasOwnProperty.call(sample, key)) continue;
      if (key === 'partyA' || key === 'partyB') continue;
      next[key] = sample[key];
    }
    next = normalizeState(next);
    next.sample = true;
    return next;
  }

  /* ================================================================ 계산 요약 */

  function summaryOf(state) {
    var s = normalizeState(state);
    var out = { type: s.type, lines: [], hasSignature: !!(s.sig.a || s.sig.b) };
    if (s.type === 'freelance') {
      var pay = freelancePay(s.freelance.total, s.freelance.depositRate);
      var delay = delayInfo(s.freelance.total, s.freelance.delayRate, s.freelance.delayCap);
      out.lines = [
        ['총 대금', pay.total ? won(pay.total) : '미입력'],
        ['선금 ' + pay.rate + '%', pay.total ? won(pay.deposit) : '—'],
        ['잔금 ' + pay.balanceRate + '%', pay.total ? won(pay.balance) : '—'],
        ['지체상금 1일', pay.total ? won(delay.perDay) : '—']
      ];
    } else if (s.type === 'consent') {
      out.lines = [
        ['활용 채널', s.consent.channels.length + '곳'],
        ['사용 기간', s.consent.useMonths + '개월'],
        ['사용 종료일', formatDateKo(addMonthsISO(s.consent.shootDate, s.consent.useMonths)) || '—'],
        ['보상', s.consent.compensation === 'fee' ? won(s.consent.feeAmount) : compensationById(s.consent.compensation).label]
      ];
    } else if (s.type === 'nda') {
      out.lines = [
        ['유지 기간', s.nda.years + '년'],
        ['종료일', formatDateKo(addMonthsISO(s.date, s.nda.years * 12)) || '—'],
        ['반환·파기', s.nda.returnDays + '일 이내'],
        ['손해배상', s.nda.penaltyMode === 'fixed' ? won(s.nda.penaltyAmount) + ' 위약금' : '실제 손해액']
      ];
    } else if (s.type === 'staff') {
      var payS = staffPay(s.staff.payType, s.staff.payAmount, s.staff.hoursPerDay, s.staff.days);
      out.lines = [
        ['근무', s.staff.days + '일 · 1일 ' + s.staff.hoursPerDay + '시간'],
        ['급여 기준', s.staff.payType === 'hourly' ? '시급 ' + won(s.staff.payAmount) : '일당 ' + won(s.staff.payAmount)],
        ['예상 급여', payS.gross ? won(payS.gross) : '미입력'],
        ['휴게시간', s.staff.breakMinutes + '분']
      ];
    }
    return out;
  }

  /* ================================================================ 직인 */

  /** 전자 직인 SVG (원형 인감 / 사각 법인인감). 글자는 이스케이프합니다. */
  function stampSvg(options) {
    var opt = options || {};
    var raw = trimStr(opt.text).replace(/\s+/g, '');
    if (!raw) return '';
    var chars = Array.from ? Array.from(raw) : raw.split('');
    if (chars.length > 6) chars = chars.slice(0, 6);
    var square = opt.shape === 'square';
    var color = /^#[0-9a-fA-F]{6}$/.test(str(opt.color)) ? str(opt.color) : '#b3342c';
    var size = Math.max(28, Math.min(200, Math.round(Number(opt.size) || 88)));
    var label = escapeHtml(chars.join(''));

    if (square) {
      var fs = Math.min(34, Math.floor(92 / Math.max(1, Math.min(chars.length, 4))));
      return '<svg class="chg-stamp__svg" width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="직인 ' + label + '" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="6" y="6" width="108" height="108" rx="6" fill="none" stroke="' + color + '" stroke-width="5"/>' +
        '<rect x="13" y="13" width="94" height="94" rx="3" fill="none" stroke="' + color + '" stroke-width="1.6"/>' +
        '<text x="60" y="' + (60 + fs * 0.36) + '" text-anchor="middle" fill="' + color + '" font-family="\'Noto Serif KR\',\'Nanum Myeongjo\',serif" font-weight="700" font-size="' + fs + '">' + label + '</text>' +
        '</svg>';
    }

    var n = chars.length;
    var font = n <= 1 ? 42 : n === 2 ? 34 : n === 3 ? 28 : n === 4 ? 24 : n === 5 ? 21 : 19;
    var step = font * 1.08;
    var start = 60 - ((n - 1) * step) / 2 + font * 0.35;
    var text = '';
    for (var i = 0; i < n; i += 1) {
      text += '<text x="60" y="' + (start + i * step).toFixed(1) + '" text-anchor="middle" fill="' + color +
        '" font-family="\'Noto Serif KR\',\'Nanum Myeongjo\',serif" font-weight="700" font-size="' + font + '">' +
        escapeHtml(chars[i]) + '</text>';
    }
    return '<svg class="chg-stamp__svg" width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="직인 ' + label + '" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="60" cy="60" r="55" fill="none" stroke="' + color + '" stroke-width="4.5"/>' +
      '<circle cx="60" cy="60" r="49" fill="none" stroke="' + color + '" stroke-width="1.3"/>' +
      text +
      '</svg>';
  }

  /* 예시 서명(랜딩 데모 전용) — 실제 서명이 아니라 손글씨 느낌의 장식입니다. */
  var DEMO_SIGNATURE = '<svg class="chg-sign__demo" viewBox="0 0 320 90" role="img" aria-label="예시 서명" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M18 62c16-30 27-44 34-42 8 2 1 27-5 40-4 9-2 13 4 12 9-2 17-17 24-30 5-9 9-11 9-4 0 8-8 21-2 24 5 3 11-7 17-19 4-8 7-9 7-2 0 6-3 15 2 18 6 4 14-8 20-17 5-8 8-7 7-1-1 7-2 13 4 15 8 2 14-8 20-15" ' +
    'fill="none" stroke="#1b2739" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M18 78c58 6 122 6 190 0 26-2 52-4 78-6" fill="none" stroke="#8d97a8" stroke-width="1.2" stroke-dasharray="4 5"/>' +
    '</svg>';

  var DEMO_SIGNATURE_B = '<svg class="chg-sign__demo" viewBox="0 0 320 90" role="img" aria-label="예시 서명" xmlns="http://www.w3.org/2000/svg">' +
    '<path d="M24 54c10-18 18-26 24-24 6 2 0 17-4 28-3 7-1 10 4 9 8-2 14-13 22-25 4-6 7-6 6 1-1 8-6 17-1 20 5 3 10-4 15-13 4-7 8-8 8-1 0 6 1 13 6 14 6 1 11-7 16-14 4-6 8-6 9 0 1 8 5 14 11 14 7 0 13-6 19-12" ' +
    'fill="none" stroke="#1b2739" stroke-width="3.1" stroke-linecap="round" stroke-linejoin="round"/>' +
    '<path d="M22 76c62 5 128 5 196-1 24-2 46-4 70-5" fill="none" stroke="#8d97a8" stroke-width="1.2" stroke-dasharray="4 5"/>' +
    '</svg>';

  /* ============================================================ 계약서 빌더 */

  function partyName(p, fallback) {
    return trimStr(p.name) || fallback;
  }

  function partyLine(p) {
    var parts = [];
    if (trimStr(p.owner) && trimStr(p.owner) !== trimStr(p.name)) parts.push('대표 ' + trimStr(p.owner));
    if (trimStr(p.bizNo)) parts.push('사업자등록번호 ' + formatBizNo(p.bizNo));
    if (trimStr(p.phone)) parts.push('연락처 ' + formatPhone(p.phone));
    if (trimStr(p.email)) parts.push('이메일 ' + trimStr(p.email));
    if (trimStr(p.addr)) parts.push('주소 ' + trimStr(p.addr));
    return parts.join(' · ');
  }

  function partyTable(a, b, t) {
    var rows = [];
    rows.push([t.roleA.replace(/\(.*\)$/, ''), partyName(a, '(갑 미입력)') + (trimStr(a.owner) && trimStr(a.owner) !== trimStr(a.name) ? ' (대표 ' + trimStr(a.owner) + ')' : '')]);
    if (trimStr(a.bizNo)) rows.push(['사업자등록번호', formatBizNo(a.bizNo)]);
    if (trimStr(a.addr)) rows.push(['주소', trimStr(a.addr)]);
    if (trimStr(a.phone) || trimStr(a.email)) rows.push(['연락처', [trimStr(a.phone), trimStr(a.email)].filter(Boolean).join(' / ')]);
    rows.push([t.roleB.replace(/\(.*\)$/, ''), partyName(b, '(을 미입력)')]);
    if (trimStr(b.bizNo)) rows.push(['사업자등록번호', formatBizNo(b.bizNo)]);
    if (trimStr(b.addr)) rows.push(['주소', trimStr(b.addr)]);
    if (trimStr(b.phone) || trimStr(b.email)) rows.push(['연락처', [trimStr(b.phone), trimStr(b.email)].filter(Boolean).join(' / ')]);
    return { caption: '계약 당사자', head: ['구분', '내용'], rows: rows };
  }

  function buildFreelance(s) {
    var t = DOC_TYPES.freelance;
    var f = s.freelance;
    var pay = freelancePay(f.total, f.depositRate);
    var delay = delayInfo(f.total, f.delayRate, f.delayCap);
    var copy = copyrightById(f.copyright);
    var a = s.partyA;
    var b = s.partyB;
    var blocks = [];

    blocks.push({
      t: 'table', caption: '계약 당사자',
      head: ['구분', '내용'],
      rows: partyTable(a, b, t).rows
    });

    blocks.push({
      t: 'art', no: '제1조', title: '계약의 목적',
      paras: ['갑은 을에게 아래 업무를 위탁하고, 을은 이를 성실히 수행하기로 한다.'],
      items: [],
      table: {
        head: ['항목', '내용'],
        rows: [
          ['업무명', trimStr(f.jobTitle) || '(미입력)'],
          ['업무 범위', trimStr(f.scope) || '(미입력)'],
          ['산출물', trimStr(f.deliverables) || '(미입력)']
        ]
      }
    });

    blocks.push({
      t: 'art', no: '제2조', title: '계약 기간과 납품',
      paras: [
        '계약 기간은 ' + (formatDateKo(f.startDate) || '(착수일 미입력)') + '부터 ' + (formatDateKo(f.dueDate) || '(납품일 미입력)') + '까지로 한다.',
        '을은 납품일까지 산출물을 이메일 또는 클라우드 링크 등 갑이 지정한 방법으로 전달한다.',
        '갑은 납품일로부터 3영업일 이내에 검수 결과를 통지한다. 기간 내에 이의를 통지하지 않으면 검수에 합격한 것으로 본다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제3조', title: '대금과 지급',
      paras: [
        '총 대금은 ' + (pay.total ? won(pay.total) + ' (' + amountInKorean(pay.total) + ')' : '(대금 미입력)') + '으로 한다.',
        '선금 ' + pay.rate + '% ' + (pay.total ? won(pay.deposit) : '(미입력)') + '은 계약 체결 후 착수 전에, 잔금 ' + pay.balanceRate + '% ' + (pay.total ? won(pay.balance) : '(미입력)') + '은 검수 완료 후 ' + f.balanceDays + '일 이내에 지급한다.',
        '대금은 을이 지정한 계좌로 이체한다. 세금계산서 발행·원천징수(3.3%) 여부는 양 당사자의 과세 유형에 따라 협의한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제4조', title: '수정과 추가 업무',
      paras: [
        '기본 수정은 ' + f.revisions + '회까지 무상으로 한다. 1회 수정 요청은 을이 요청을 받은 날부터 3영업일 이내에 반영한다.',
        '무상 수정 횟수를 넘는 수정, 업무 범위에 없는 추가 작업은 별도 견적과 일정으로 협의하며, 갑의 서면(메신저 포함) 동의 후 진행한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제5조', title: '지체상금',
      paras: [
        '을의 귀책 사유로 납품이 늦어지면 을은 지연 1일당 총 대금의 ' + f.delayRate + '%(' + (pay.total ? won(delay.perDay) : '금액 미입력') + ')를 지체상금으로 지급한다.',
        '지체상금은 총 대금의 ' + delay.capRate + '%(' + (pay.total ? won(delay.max) : '금액 미입력') + ')를 한도로 한다.',
        '갑의 자료 제공 지연, 검수 지연, 천재지변 등 갑의 사유나 불가항력으로 생긴 지연은 계약 기간을 같은 기간 연장한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제6조', title: '계약의 해지',
      paras: [
        '어느 한쪽이 계약을 위반하고 상대방이 7일 이상의 기간을 정해 시정을 요구했음에도 시정하지 않으면 상대방은 계약을 해지할 수 있다.',
        '갑의 사정으로 중도 해지하는 경우 갑은 진행된 업무에 해당하는 대금과 아래 보상금을 지급한다. 보상: ' + (trimStr(f.killFee) || '별도 협의') + '.',
        '을의 귀책으로 해지하는 경우 을은 이미 받은 선금 중 진행되지 않은 부분을 반환한다.'
      ],
      items: []
    });

    var copyParas;
    if (f.copyright === 'a') {
      copyParas = [
        '산출물의 저작권은 대금이 완납된 때에 갑에게 이전된다. 을은 갑의 사전 동의 없이 산출물을 재판매하거나 다른 의뢰인에게 제공하지 않는다.',
        '을은 완성된 작업물을 포트폴리오로 공개할 수 있다. 다만 갑이 공개를 원하지 않으면 공개하지 않는다.'
      ];
    } else if (f.copyright === 'b') {
      copyParas = [
        '산출물의 저작권은 을이 보유한다. 갑은 대금을 완납한 때부터 산출물을 계약 목적 범위에서 사용할 수 있는 사용권(비독점)을 갖는다.',
        '갑이 산출물을 재판매·양도하거나 2차적 저작물로 만들려면 을과 별도로 협의한다.'
      ];
    } else {
      copyParas = [
        '산출물의 저작권은 갑과 을이 공동으로 소유한다. 각자는 상대방의 동의 없이 제3자에게 재판매·양도할 수 없다.',
        '공동 저작물의 행사 범위와 수익 배분은 별도 합의로 정한다.'
      ];
    }
    copyParas.push('을은 제3자의 폰트·이미지·음원을 사용한 경우 그 라이선스를 직접 확인하고, 사용 권한을 갑에게 고지한다.');
    blocks.push({ t: 'art', no: '제7조', title: '저작권과 사용 범위', paras: copyParas, items: [] });

    if (f.nda) {
      blocks.push({
        t: 'art', no: '제8조', title: '비밀유지',
        paras: [
          '양 당사자는 업무를 수행하며 알게 된 상대방의 비밀정보(기획·견적·단가·고객 정보 등)를 계약 종료 후 3년간 제3자에게 공개하거나 목적 외로 사용하지 않는다.',
          '법령 또는 법원의 명령에 따라 공개해야 하는 경우에는 상대방에게 미리 알린다.'
        ],
        items: []
      });
    }

    blocks.push({
      t: 'art', no: f.nda ? '제9조' : '제8조', title: '손해배상과 관할',
      paras: [
        '어느 한쪽이 이 계약을 위반해 상대방에게 손해를 입히면 그 손해를 배상한다. 을의 배상 책임은 고의 또는 중대한 과실이 없는 한 이 계약의 총 대금을 한도로 한다.',
        '이 계약에 정하지 않은 사항은 「민법」과 상관례에 따르며, 분쟁은 갑의 주소지 관할 법원에서 다툰다.'
      ],
      items: []
    });

    return {
      id: 'freelance', name: t.name, short: t.short, title: '용역 계약서', latin: t.latin,
      ctx: { aName: partyName(a, '(갑 미입력)'), bName: partyName(b, '(을 미입력)'), dateKo: formatDateKo(s.date) },
      meta: [['계약일', formatDateKo(s.date) || '미입력'], ['문서', '외주·용역 계약서'], ['대금', pay.total ? won(pay.total) : '미입력']],
      lead: '갑과 을은 아래와 같이 업무를 위탁·수급하기로 합의하며, 이 계약서에 적히지 않은 사항은 「민법」과 상관례에 따른다.',
      blocks: blocks
    };
  }

  function buildConsent(s) {
    var t = DOC_TYPES.consent;
    var c = s.consent;
    var a = s.partyA;
    var b = s.partyB;
    var channels = [];
    for (var ci = 0; ci < CHANNELS.length; ci += 1) {
      if (c.channels.indexOf(CHANNELS[ci].id) !== -1) channels.push(CHANNELS[ci].label);
    }
    var endDate = addMonthsISO(c.shootDate, c.useMonths);
    var blocks = [];

    blocks.push({ t: 'table', caption: '당사자', head: ['구분', '내용'], rows: partyTable(a, b, t).rows });

    blocks.push({
      t: 'art', no: '제1조', title: '촬영 개요',
      paras: ['동의자는 아래 촬영에 참여하고, 촬영물의 제작과 활용에 관하여 이 동의서의 내용대로 동의한다.'],
      items: [],
      table: {
        head: ['항목', '내용'],
        rows: [
          ['촬영 일시', (formatDateKo(c.shootDate) || '(미입력)') + (weekdayKo(c.shootDate) ? ' (' + weekdayKo(c.shootDate) + ')' : '')],
          ['촬영 장소', trimStr(c.shootPlace) || '(미입력)'],
          ['촬영 주체', partyName(a, '(갑 미입력)')]
        ]
      }
    });

    blocks.push({
      t: 'art', no: '제2조', title: '촬영물의 범위',
      paras: [
        '촬영물은 사진, 영상, 음성, 이와 함께 제작된 편집본을 말한다.',
        '갑은 촬영물을 동의자의 명예를 훼손하거나 사실과 다르게 왜곡하는 방식으로 사용하지 않는다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제3조', title: '활용 채널과 기간',
      paras: [
        '활용 채널: ' + (channels.length ? channels.join(', ') : '(선택 없음)'),
        '활용 기간: 촬영일로부터 ' + c.useMonths + '개월 (종료일 ' + (formatDateKo(endDate) || '미정') + ')',
        '활용 지역은 국내로 한다. 해외 게시·집행이 필요하면 별도로 동의를 받는다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제4조', title: '2차 가공의 범위',
      paras: [
        '이 동의서가 허용하는 가공 범위: ' + editScopeById(c.editScope).label,
        '위 범위를 넘는 가공(합성, 특정 맥락의 광고 소재화 등)은 동의자에게 다시 동의를 받는다.'
      ],
      items: []
    });

    var compParas;
    if (c.compensation === 'fee') {
      compParas = [
        '갑은 동의자에게 원고료·촬영비로 ' + (c.feeAmount ? won(c.feeAmount) + ' (' + amountInKorean(c.feeAmount) + ')' : '(금액 미입력)') + '을 지급한다.',
        '지급 시점은 촬영 완료 후 7일 이내로 하며, 원천징수(3.3%) 대상이면 세후 금액을 지급한다.'
      ];
    } else if (c.compensation === 'product') {
      compParas = [
        '갑은 동의자에게 촬영·활용 대가로 제품 또는 서비스를 제공한다. 제공 품목과 수량은 별도로 협의한다.',
        '제공된 제품의 하자·교환은 일반 구매와 같은 기준으로 처리한다.'
      ];
    } else {
      compParas = ['이 촬영은 무상으로 진행하며, 동의자는 별도의 금전적 대가를 청구하지 않는다. 다만 체험·제품 제공은 별도로 안내한다.'];
    }
    blocks.push({ t: 'art', no: '제5조', title: '보상', paras: compParas, items: [] });

    blocks.push({
      t: 'art', no: '제6조', title: '동의의 철회와 삭제 요청',
      paras: [
        '동의자는 언제든지 서면 또는 연락처로 동의를 철회할 수 있다. 갑은 철회를 받은 날부터 ' + c.revokeDays + '일 이내에 게시물 삭제, 송출 중단 등 활용을 멈춘다.',
        '이미 인쇄·배포된 자료는 재사용을 중단하며, 회수·재제작이 어려운 경우 그 사실을 동의자에게 알린다.',
        '제3자가 이미 재게시한 콘텐츠처럼 갑이 통제할 수 없는 범위는 철회의 효력이 미치지 않는다.'
      ],
      items: []
    });

    if (c.privacy) {
      blocks.push({
        t: 'art', no: '제7조', title: '개인정보',
        paras: [
          '갑은 촬영물 외에 동의자의 연락처 등 개인정보를 수집하는 경우 수집·이용 목적과 보유 기간을 알리고 동의를 받는다.',
          '수집한 개인정보는 촬영·활용 목적을 달성하면 지체 없이 파기하며, 제3자에게 제공하지 않는다.'
        ],
        items: []
      });
    }

    if (c.minor) {
      blocks.push({
        t: 'art', no: c.privacy ? '제8조' : '제7조', title: '미성년자',
        paras: [
          '동의자가 만 19세 미만인 경우 법정대리인(부모 등)의 동의를 함께 받아야 하며, 서명란에 법정대리인의 성명과 서명을 기재한다.',
          '법정대리인은 언제든지 동의를 철회할 수 있다.'
        ],
        items: []
      });
    }

    blocks.push({
      t: 'art', no: '제' + (7 + (c.privacy ? 1 : 0) + (c.minor ? 1 : 0)) + '조', title: '기타',
      paras: [
        '이 동의서에 정하지 않은 사항은 양 당사자가 협의해 정한다.',
        '이 동의서는 대한민국 법률에 따라 해석한다.'
      ],
      items: []
    });

    return {
      id: 'consent', name: t.name, short: t.short, title: '초상권 및 콘텐츠 활용 동의서', latin: t.latin,
      ctx: { aName: partyName(a, '(갑 미입력)'), bName: partyName(b, '(을 미입력)'), dateKo: formatDateKo(s.date) },
      meta: [['작성일', formatDateKo(s.date) || '미입력'], ['활용 채널', channels.length + '곳'], ['사용 기간', c.useMonths + '개월']],
      lead: '본인(이하 "동의자")은 아래 촬영에 참여하고, 촬영물의 제작과 활용에 관하여 다음과 같이 동의한다.',
      blocks: blocks
    };
  }

  function buildNda(s) {
    var t = DOC_TYPES.nda;
    var n = s.nda;
    var a = s.partyA;
    var b = s.partyB;
    var endDate = addMonthsISO(s.date, n.years * 12);
    var blocks = [];
    blocks.push({ t: 'table', caption: '당사자', head: ['구분', '내용'], rows: partyTable(a, b, t).rows });

    blocks.push({
      t: 'art', no: '제1조', title: '목적',
      paras: ['갑과 을은 아래 목적을 위해 비밀정보를 교환하고, 그 정보를 보호하기로 한다. 목적: ' + (trimStr(n.purpose) || '(미입력)')],
      items: []
    });

    blocks.push({
      t: 'art', no: '제2조', title: '비밀정보의 범위',
      paras: [
        '비밀정보는 서면·전자파일·구두로 제공되면서 비밀로 표시되거나 비밀임을 고지한 정보를 말한다. 예: ' + (trimStr(n.secretScope) || '(미입력)'),
        '다음은 비밀정보에 포함되지 않는다: ① 제공 전에 이미 공개된 정보 ② 을이 제공 전부터 정당하게 보유한 정보 ③ 제3자로부터 적법하게 취득한 정보 ④ 비밀정보를 이용하지 않고 독자적으로 개발한 정보'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제3조', title: '목적 외 사용 금지',
      paras: [
        '을은 비밀정보를 이 계약의 목적 외로 사용하거나 복제·변형하지 않는다.',
        '을은 업무상 필요한 최소 범위의 임직원·협력사에게만 비밀정보를 공개하고, 그들에게 같은 비밀유지 의무를 지운다.',
        '을은 갑의 사전 서면 동의 없이 비밀정보를 제3자에게 제공·양도하지 않는다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제4조', title: '비밀유지 기간',
      paras: [
        '비밀유지 의무는 이 계약 체결일부터 ' + n.years + '년간(종료일 ' + (formatDateKo(endDate) || '미정') + ') 유지된다.',
        '영업비밀(부정경쟁방지법상 영업비밀)에 해당하는 정보는 위 기간이 지나도 법이 정한 범위에서 계속 보호된다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제5조', title: '반환과 파기',
      paras: [
        '갑이 요청하면 을은 ' + n.returnDays + '일 이내에 비밀정보와 그 사본을 반환하거나 파기하고, 파기 사실을 서면으로 확인해 준다.',
        '법령상 보관이 필요한 경우에는 해당 정보를 분리 보관하고 비밀유지 의무를 계속 진다.'
      ],
      items: []
    });

    var pen = n.penaltyMode === 'fixed'
      ? '을이 이 계약을 위반한 경우 을은 갑에게 위약금 ' + (n.penaltyAmount ? won(n.penaltyAmount) + ' (' + amountInKorean(n.penaltyAmount) + ')' : '(금액 미입력)') + '을 지급한다. 위약금이 실제 손해보다 적으면 그 차액을, 과도하게 많으면 법원이 감액할 수 있다(「민법」 제398조).'
      : '을이 이 계약을 위반해 갑에게 손해가 발생하면 을은 그 실제 손해를 배상한다. 갑은 손해액을 입증해야 한다.';
    blocks.push({
      t: 'art', no: '제6조', title: '손해배상',
      paras: [pen, '비밀유지 의무 위반으로 생긴 분쟁은 갑의 주소지 관할 법원에서 다툰다.'],
      items: []
    });

    blocks.push({
      t: 'art', no: '제7조', title: '기타',
      paras: [
        '이 계약의 변경은 양 당사자의 서명 또는 서면(전자문서 포함) 합의로 한다.',
        '일부 조항이 무효가 되어도 나머지 조항의 효력은 유지된다.',
        '법령 또는 법원의 명령으로 비밀정보를 공개해야 하는 경우 을은 사전에 갑에게 알리고 공개 범위를 최소화한다.'
      ],
      items: []
    });

    return {
      id: 'nda', name: t.name, short: t.short, title: '비밀유지서약서', latin: t.latin,
      ctx: { aName: partyName(a, '(갑 미입력)'), bName: partyName(b, '(을 미입력)'), dateKo: formatDateKo(s.date) },
      meta: [['체결일', formatDateKo(s.date) || '미입력'], ['유지 기간', n.years + '년'], ['손해배상', n.penaltyMode === 'fixed' ? '위약금 정액' : '실제 손해']],
      lead: '갑과 을은 아래 목적을 위해 교환하는 비밀정보를 보호하기로 합의하고 이 서약서를 작성한다.',
      blocks: blocks
    };
  }

  function buildStaff(s) {
    var t = DOC_TYPES.staff;
    var st = s.staff;
    var a = s.partyA;
    var b = s.partyB;
    var pay = staffPay(st.payType, st.payAmount, st.hoursPerDay, st.days);
    var wh = st.insurance === 'four';
    var whResult = withholding(pay.gross);
    var needBreak = breakMinutesFor(st.hoursPerDay);
    var blocks = [];

    blocks.push({ t: 'table', caption: '당사자', head: ['구분', '내용'], rows: partyTable(a, b, t).rows });

    blocks.push({
      t: 'art', no: '제1조', title: '근무 조건',
      paras: ['갑은 을에게 아래와 같이 단기 근무를 요청하고, 을은 이를 확인한다.'],
      items: [],
      table: {
        head: ['항목', '내용'],
        rows: [
          ['업무', trimStr(st.role) || '(미입력)'],
          ['근무 장소', trimStr(st.workPlace) || '(미입력)'],
          ['근무 기간', (formatDateKo(st.workStart) || '(미입력)') + ' ~ ' + (formatDateKo(st.workEnd) || '(미입력)') + ' (' + st.days + '일)'],
          ['1일 근무시간', st.hoursPerDay + '시간 (휴게 ' + st.breakMinutes + '분 별도)']
        ]
      }
    });

    blocks.push({
      t: 'art', no: '제2조', title: '업무 내용',
      paras: [
        '을은 행사·매장 운영에 필요한 고객 응대, 진열·정리, 물품 관리 등 갑이 지시한 업무를 수행한다.',
        '업무 범위를 넘는 지시나 위험한 작업은 거절할 수 있으며, 갑은 안전한 작업 환경을 제공한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제3조', title: '임금과 지급',
      paras: [
        (st.payType === 'hourly' ? '시급 ' + won(st.payAmount) : '일당 ' + won(st.payAmount)) + '으로 하며, 예상 급여는 ' + (pay.gross ? won(pay.gross) + ' (' + amountInKorean(pay.gross) + ')' : '(금액 미입력)') + '이다. (총 ' + (st.payType === 'hourly' ? pay.hours + '시간' : pay.days + '일') + ' 기준)',
        '지급일: ' + (trimStr(st.payDate) || '(미입력)') + '. 계좌 이체를 원칙으로 한다.',
        wh
          ? '갑은 을을 4대보험(국민연금·건강보험·고용보험·산재보험)에 가입시키고, 법정 근로조건을 적용한다.'
          : '이 근무는 사업소득(3.3% 원천징수)으로 처리한다. 예상 실지급액은 ' + (pay.gross ? won(whResult.net) + ' (소득세 ' + won(whResult.income) + ' + 지방소득세 ' + won(whResult.local) + ' 공제)' : '금액 미입력') + '.',
        '급여는 최저임금법이 정한 최저임금 이상이어야 한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제4조', title: '휴게시간',
      paras: [
        '1일 근무시간 ' + st.hoursPerDay + '시간에 대해 휴게시간 ' + st.breakMinutes + '분을 근무 중에 부여한다.',
        '「근로기준법」 제54조는 근로시간 4시간에 30분 이상, 8시간에 1시간 이상의 휴게시간을 근로시간 도중에 주도록 정하고 있다. 권장 기준: ' + needBreak + '분.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제5조', title: '안전과 준수사항',
      paras: [
        '갑은 근무 전 안전교육과 필요한 장비·복장을 안내한다.',
        '을은 갑의 업무 지시를 따르고, 무단 이탈·물품 손괴·고객 응대 매뉴얼 위반을 하지 않는다.',
        '행사장 촬영물이 홍보에 쓰이는 경우 갑은 사전에 안내하고, 을의 초상 사용은 별도 동의를 받는다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제6조', title: '불참과 중도 해지',
      paras: [
        '을이 사전 통지 없이 근무에 나오지 않으면 갑은 대체 인력 비용을 청구할 수 있다.',
        '중도에 그만두는 경우 실제 근무한 시간(또는 일수)에 해당하는 임금을 지급한다.',
        '천재지변·행사 취소로 근무가 없어지면 갑은 을에게 미리 알리고, 이미 발생한 비용이 있으면 협의해 정산한다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제7조', title: '근로기준법 안내',
      paras: [
        '이 확인서는 근로계약서를 대신하지 않는다. 1주 소정근로시간이 15시간 이상이면 주휴수당·연차 등 근로기준법상 권리가 적용될 수 있다.',
        '5인 이상 사업장은 연장·야간·휴일근로 가산수당 규정이 적용된다. 근로조건은 법정 기준보다 낮게 정할 수 없다.'
      ],
      items: []
    });

    blocks.push({
      t: 'art', no: '제8조', title: '기타',
      paras: [
        '이 확인서에 없는 사항은 양 당사자가 협의해 정한다.',
        '이 확인서는 대한민국 법률에 따라 해석한다.'
      ],
      items: []
    });

    return {
      id: 'staff', name: t.name, short: t.short, title: '단기 스태프 근무 확인서', latin: t.latin,
      ctx: { aName: partyName(a, '(갑 미입력)'), bName: partyName(b, '(을 미입력)'), dateKo: formatDateKo(s.date) },
      meta: [['작성일', formatDateKo(s.date) || '미입력'], ['근무', st.days + '일'], ['예상 급여', pay.gross ? won(pay.gross) : '미입력']],
      lead: '갑(사업주)과 을(스태프)은 아래와 같이 단기 근무 조건을 확인한다. 이 확인서는 근로계약서를 대신하지 않으며, 근로기준법이 적용되는 경우 법정 기준이 우선한다.',
      blocks: blocks
    };
  }

  var BUILDERS = { freelance: buildFreelance, consent: buildConsent, nda: buildNda, staff: buildStaff };

  function buildDoc(state) {
    var s = normalizeState(state);
    return BUILDERS[s.type](s);
  }

  /* ================================================================ 통계 */

  function docStats(doc) {
    var articles = 0;
    var chars = 0;
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') {
        articles += 1;
        chars += (b.title || '').length;
        for (var j = 0; j < (b.paras || []).length; j += 1) chars += b.paras[j].length;
        if (b.table) for (var r = 0; r < b.table.rows.length; r += 1) chars += b.table.rows[r].join('').length;
      } else if (b.t === 'table') {
        for (var r2 = 0; r2 < b.rows.length; r2 += 1) chars += b.rows[r2].join('').length;
      } else if (b.t === 'p') {
        chars += (b.text || '').length;
      }
    }
    return { articles: articles, chars: chars };
  }

  /* ================================================================ 렌더러 */

  function footLines(doc, state) {
    var s = normalizeState(state);
    var dateKo = formatDateKo(s.date) || formatDateKo(todayISO());
    return [
      '본 문서는 ' + dateKo + '에 서명한장(무료 생성기)으로 만든 초안입니다. ' + NO_STORE,
      DISCLAIMER
    ];
  }

  /* ------------------------------------------------------------ 일반 텍스트 */

  function renderText(doc, state) {
    var s = normalizeState(state);
    var out = [];
    out.push(doc.title);
    out.push(doc.name);
    out.push('작성일: ' + (formatDateKo(s.date) || '미입력'));
    out.push('갑: ' + (trimStr(s.partyA.name) || '(미입력)') + (trimStr(s.partyA.owner) ? ' (대표 ' + s.partyA.owner + ')' : ''));
    out.push('을: ' + (trimStr(s.partyB.name) || '(미입력)'));
    out.push('');
    if (doc.lead) { out.push(doc.lead); out.push(''); }
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') {
        out.push(b.no + ' (' + b.title + ')');
        for (var j = 0; j < (b.paras || []).length; j += 1) out.push('  ' + b.paras[j]);
        if (b.table) pushTextTable(out, b.table);
        out.push('');
      } else if (b.t === 'table') {
        pushTextTable(out, b);
        out.push('');
      } else if (b.t === 'p') {
        out.push('  ' + b.text);
        out.push('');
      }
    }
    out.push('―');
    out.push('서명');
    out.push('  갑 ' + (trimStr(s.partyA.name) || '(미입력)') + ' : ' + (s.sig.a ? '(손글씨 서명 첨부)' : (s.sig.stampA.on ? '(직인)' : '(서명 없음)')));
    out.push('  을 ' + (trimStr(s.partyB.name) || '(미입력)') + ' : ' + (s.sig.b ? '(손글씨 서명 첨부)' : (s.sig.stampB.on ? '(직인)' : '(서명 없음)')));
    out.push('');
    var foot = footLines(doc, state);
    for (var f = 0; f < foot.length; f += 1) out.push(foot[f]);
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function pushTextTable(out, table) {
    if (table.caption) out.push('  [' + table.caption + ']');
    out.push('  | ' + table.head.join(' | ') + ' |');
    for (var r = 0; r < table.rows.length; r += 1) out.push('  | ' + table.rows[r].join(' | ') + ' |');
  }

  /* -------------------------------------------------------------- HTML 조각 */

  var EMBED_CSS = [
    '.chg-doc{--chg-ink:#1b2230;--chg-soft:#4a5262;--chg-line:#d8dbe2;--chg-accent:#2a3446;--chg-seal:#a8322b;font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:var(--chg-ink);line-height:1.78;font-size:15px;letter-spacing:-.01em;word-break:keep-all;max-width:820px;margin:0 auto;background:#fff;}',
    '.chg-doc *{box-sizing:border-box;}',
    '.chg-doc .chg-head{border-bottom:2px solid var(--chg-ink);padding-bottom:14px;margin-bottom:22px;}',
    '.chg-doc .chg-brand{margin:0 0 6px;font-size:12px;font-weight:700;letter-spacing:.1em;color:var(--chg-seal);text-transform:uppercase;}',
    '.chg-doc .chg-title{margin:0;font-size:30px;line-height:1.25;letter-spacing:-.05em;font-family:"Noto Serif KR","Nanum Myeongjo",serif;}',
    '.chg-doc .chg-latin{margin:5px 0 0;font-size:11px;letter-spacing:.16em;color:#8b93a2;}',
    '.chg-doc .chg-meta{margin:8px 0 0;font-size:12.5px;color:#7b8290;}',
    '.chg-doc .chg-lead{margin:0 0 20px;padding:13px 16px;background:#f7f5f0;border-left:3px solid var(--chg-seal);font-size:14.5px;color:var(--chg-soft);}',
    '.chg-doc .chg-art{margin:0 0 16px;}',
    '.chg-doc .chg-art h2{margin:20px 0 7px;font-size:16.5px;line-height:1.45;letter-spacing:-.02em;}',
    '.chg-doc .chg-no{color:var(--chg-seal);margin-right:7px;font-weight:800;}',
    '.chg-doc p{margin:0 0 8px;font-size:14.5px;color:#2b3140;}',
    '.chg-doc table{width:100%;border-collapse:collapse;margin:10px 0 14px;font-size:13.5px;}',
    '.chg-doc caption{caption-side:top;text-align:left;font-size:12px;color:#7b8290;padding-bottom:6px;}',
    '.chg-doc th,.chg-doc td{border:1px solid var(--chg-line);padding:8px 10px;text-align:left;vertical-align:top;}',
    '.chg-doc th{background:#f1f2f5;font-weight:700;color:#2a3242;white-space:nowrap;}',
    '.chg-doc td:first-child{width:24%;color:#3a4252;}',
    '.chg-doc .chg-sign{margin:26px 0 0;padding-top:18px;border-top:1px dashed var(--chg-line);}',
    '.chg-doc .chg-sign__title{margin:0 0 4px;font-size:13px;font-weight:800;color:var(--chg-soft);letter-spacing:.02em;}',
    '.chg-doc .chg-sign__note{margin:0 0 14px;font-size:11.5px;color:#8b93a2;}',
    '.chg-doc .chg-sign__grid{display:flex;gap:18px;align-items:stretch;}',
    '.chg-doc .chg-sign__party{flex:1 1 0;border:1px solid var(--chg-line);border-radius:8px;padding:12px 14px 10px;background:#fcfcfe;}',
    '.chg-doc .chg-sign__role{margin:0 0 2px;font-size:11.5px;font-weight:800;color:var(--chg-seal);}',
    '.chg-doc .chg-sign__name{margin:0 0 6px;font-size:13.5px;font-weight:700;}',
    '.chg-doc .chg-sign__pad{height:76px;display:flex;align-items:center;justify-content:center;border-bottom:1px solid #c9ced8;margin-bottom:6px;}',
    '.chg-doc .chg-sign__pad img{max-height:72px;max-width:100%;}',
    '.chg-doc .chg-sign__blank{font-size:12px;color:#a8afbd;letter-spacing:.06em;}',
    '.chg-doc .chg-sign__date{margin:0;font-size:11.5px;color:#7b8290;text-align:right;}',
    '.chg-doc .chg-sign__stamp{display:block;line-height:0;}',
    '.chg-doc .chg-foot{margin-top:24px;padding-top:13px;border-top:1px solid var(--chg-line);}',
    '.chg-doc .chg-disclaimer{margin:0 0 6px;font-size:11px;line-height:1.65;color:#8a5a00;background:#fdf6e6;border:1px solid #f0dfb8;border-radius:6px;padding:9px 12px;}',
    '.chg-doc .chg-gen{margin:0;font-size:10.5px;color:#8a90a0;}',
    '.chg-doc .chg-sample{margin:0 0 16px;padding:7px 12px;border:1px dashed #e0c48a;border-radius:6px;background:#fffdf6;font-size:11.5px;color:#8a5a00;}',
    '.chg-doc .chg-docno{font-size:11.5px;color:#8b93a2;text-align:right;margin:0 0 4px;}'
  ].join('\n');

  function tableHtml(tb) {
    var out = ['<table>'];
    if (tb.caption) out.push('<caption>' + escapeHtml(tb.caption) + '</caption>');
    out.push('<thead><tr>' + tb.head.map(function (h) { return '<th scope="col">' + escapeHtml(h) + '</th>'; }).join('') + '</tr></thead>');
    out.push('<tbody>');
    for (var r = 0; r < tb.rows.length; r += 1) {
      out.push('<tr>' + tb.rows[r].map(function (cell) { return '<td>' + escapeHtml(cell) + '</td>'; }).join('') + '</tr>');
    }
    out.push('</tbody></table>');
    return out.join('');
  }

  function signatureHtml(state, options) {
    var s = normalizeState(state);
    var t = typeById(s.type) || DOC_TYPES.freelance;
    var opts = options || {};
    var pairs = [
      { key: 'a', role: t.signA, name: trimStr(s.partyA.name), owner: trimStr(s.partyA.owner), url: s.sig.a, stamp: s.sig.stampA },
      { key: 'b', role: t.signB, name: trimStr(s.partyB.name), owner: trimStr(s.partyB.owner), url: s.sig.b, stamp: s.sig.stampB }
    ];
    var cols = [];
    for (var i = 0; i < pairs.length; i += 1) {
      var p = pairs[i];
      var inner;
      if (p.url) {
        inner = '<img src="' + escapeHtml(p.url) + '" alt="' + escapeHtml(p.role + ' 서명') + '">';
      } else if (p.stamp.on) {
        inner = '<span class="chg-sign__stamp">' + stampSvg({ text: p.stamp.text || p.owner || p.name, shape: s.sig.shape, color: s.sig.color, size: 74 }) + '</span>';
      } else if (opts.demo) {
        inner = p.key === 'b' ? DEMO_SIGNATURE_B : DEMO_SIGNATURE;
      } else {
        inner = '<span class="chg-sign__blank">(서명)</span>';
      }
      var nameLine = p.name ? escapeHtml(p.name) : '(이름 미입력)';
      if (p.owner && p.owner !== p.name) nameLine += ' <span style="font-weight:500;color:#7b8290">대표 ' + escapeHtml(p.owner) + '</span>';
      cols.push(
        '<div class="chg-sign__party" data-sign="' + p.key + '">' +
          '<p class="chg-sign__role">' + escapeHtml(p.role) + '</p>' +
          '<p class="chg-sign__name">' + nameLine + '</p>' +
          '<div class="chg-sign__pad">' + inner + '</div>' +
          '<p class="chg-sign__date">' + escapeHtml(formatDateKo(s.date) || '') + '</p>' +
        '</div>'
      );
    }
    return '<section class="chg-sign">' +
      '<p class="chg-sign__title">서명 및 날인</p>' +
      '<p class="chg-sign__note">' + (opts.demo ? '예시 서명입니다. 실제 문서는 서명 패드에 직접 그리거나 직인을 생성해 찍습니다.' : '위 계약 내용을 확인하고 서명합니다. 인쇄 후 자필 서명도 같은 효력으로 볼 수 있습니다.') + '</p>' +
      '<div class="chg-sign__grid">' + cols.join('') + '</div>' +
      '</section>';
  }

  /** 미리보기용 HTML — 스타일 포함, 외부 의존 없음 */
  function renderHtml(doc, state, options) {
    var opts = options || {};
    var s = normalizeState(state);
    var out = [];
    out.push('<article class="chg-doc" data-type="' + escapeHtml(doc.id) + '">');
    out.push('<style>\n' + EMBED_CSS + '\n</style>');
    if (opts.sample || s.sample) out.push('<p class="chg-sample">예시 값입니다 — 당사자·금액·일정을 내 정보로 바꾸면 이 안내가 사라집니다.</p>');
    out.push('<div class="chg-docno">' + escapeHtml([doc.name, formatDateKo(s.date)].filter(Boolean).join(' · ')) + '</div>');
    out.push('<header class="chg-head">');
    out.push('<p class="chg-brand">서명한장 · ' + escapeHtml(doc.name) + '</p>');
    out.push('<h1 class="chg-title">' + escapeHtml(doc.title) + '</h1>');
    out.push('<p class="chg-latin">' + escapeHtml(doc.latin) + '</p>');
    out.push('<p class="chg-meta">' + doc.meta.map(function (m) { return escapeHtml(m[0] + ' ' + m[1]); }).join(' · ') + '</p>');
    out.push('</header>');
    if (doc.lead) out.push('<p class="chg-lead">' + escapeHtml(doc.lead) + '</p>');
    var limit = typeof opts.compact === 'number' ? opts.compact : (opts.compact ? 5 : Infinity);
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (i >= limit) break;
      if (b.t === 'art') {
        out.push('<section class="chg-art">');
        out.push('<h2><span class="chg-no">' + escapeHtml(b.no) + '</span>' + escapeHtml(b.title) + '</h2>');
        for (var j = 0; j < (b.paras || []).length; j += 1) out.push('<p>' + escapeHtml(b.paras[j]) + '</p>');
        if (b.table) out.push(tableHtml(b.table));
        out.push('</section>');
      } else if (b.t === 'table') {
        out.push(tableHtml(b));
      } else if (b.t === 'p') {
        out.push('<p>' + escapeHtml(b.text) + '</p>');
      }
    }
    if (opts.compact) {
      var hidden = 0;
      for (var h = limit; h < doc.blocks.length; h += 1) if (doc.blocks[h].t === 'art') hidden += 1;
      if (hidden > 0) out.push('<p class="chg-more">이하 조항 ' + hidden + '개 생략 — 실제 문서에는 모든 조항이 들어갑니다.</p>');
    }
    out.push(signatureHtml(s, opts));
    var foot = footLines(doc, state);
    out.push('<footer class="chg-foot">');
    out.push('<p class="chg-disclaimer">' + escapeHtml(foot[1]) + '</p>');
    out.push('<p class="chg-gen">' + escapeHtml(foot[0]) + '</p>');
    out.push('</footer>');
    out.push('</article>');
    return out.join('\n');
  }

  /** 단독 HTML 파일 — 서명 이미지까지 포함해 파일 하나로 보관·전달 */
  function renderStandalone(doc, state) {
    var s = normalizeState(state);
    var pageCss = [
      '@page{size:A4;margin:16mm 15mm;}',
      'html{-webkit-text-size-adjust:100%;}',
      'body{margin:0;padding:26px 16px 56px;background:#f4f3ef;}',
      '.chg-wrap{background:#fff;max-width:820px;margin:0 auto;padding:38px 40px 32px;border-radius:4px;box-shadow:0 18px 50px -34px rgba(15,23,42,.45);}',
      '.chg-pagebar{max-width:820px;margin:0 auto 12px;display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#6b7385;font-family:system-ui,sans-serif;}',
      '.chg-pagebar b{color:#1b2230;}',
      '@media print{body{background:#fff;padding:0;}.chg-wrap{box-shadow:none;border-radius:0;padding:0;max-width:none;}.chg-pagebar{display:none;}.chg-doc{max-width:none;font-size:10.3pt;}.chg-doc .chg-art,.chg-doc table,.chg-doc .chg-sign,.chg-doc .chg-foot{break-inside:avoid;page-break-inside:avoid;}.chg-doc img{max-width:100%;}a{color:inherit;text-decoration:none;}}',
      '@media (max-width:680px){body{padding:12px 8px 40px;}.chg-wrap{padding:22px 18px;}.chg-doc .chg-title{font-size:23px;}.chg-doc table{font-size:12px;display:block;overflow-x:auto;}.chg-doc th,.chg-doc td{padding:6px 7px;}.chg-doc .chg-sign__grid{display:block;}.chg-doc .chg-sign__party{margin-bottom:10px;}}'
    ].join('\n');
    var title = doc.title + ' — ' + (trimStr(s.partyA.name) || '내 계약서');
    return [
      '<!DOCTYPE html>',
      '<html lang="ko">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="robots" content="noindex, nofollow">',
      '<title>' + escapeHtml(title) + '</title>',
      '<meta name="description" content="' + escapeHtml((trimStr(s.partyA.name) || '내') + ' · ' + doc.name + ' (서명한장으로 만든 참고용 초안)') + '">',
      '<style>\n' + EMBED_CSS + '\n' + pageCss + '\n</style>',
      '</head>',
      '<body>',
      '<div class="chg-pagebar"><span><b>' +escapeHtml(trimStr(s.partyA.name) || '내 계약서') + '</b> · ' + escapeHtml(doc.name) + '</span><span>' + escapeHtml(formatDateKo(s.date)) + '</span></div>',
      '<div class="chg-wrap">',
      renderHtml(doc, s),
      '</div>',
      '</body>',
      '</html>',
      ''
    ].join('\n');
  }

  /* ================================================================ 검증 */

  function validate(state) {
    var s = normalizeState(state);
    var out = [];
    var err = function (field, message) { out.push({ level: 'error', field: field, message: message }); };
    var warn = function (field, message) { out.push({ level: 'warn', field: field, message: message }); };
    var info = function (field, message) { out.push({ level: 'info', field: field, message: message }); };

    if (!trimStr(s.partyA.name)) err('partyA.name', '갑(발주처·사업자) 이름을 입력하세요.');
    if (!trimStr(s.partyB.name)) err('partyB.name', '을(수급인·동의자) 이름을 입력하세요.');
    if (!isISODate(s.date)) err('date', '문서 작성일을 입력하세요.');
    if (trimStr(s.partyA.phone) && digitsOnly(s.partyA.phone).length < 8) err('partyA.phone', '갑 연락처 자릿수를 확인하세요.');
    if (trimStr(s.partyB.phone) && digitsOnly(s.partyB.phone).length < 8) err('partyB.phone', '을 연락처 자릿수를 확인하세요.');
    if (trimStr(s.partyA.email) && !emailValid(s.partyA.email)) err('partyA.email', '갑 이메일 형식이 올바르지 않습니다.');
    if (trimStr(s.partyB.email) && !emailValid(s.partyB.email)) err('partyB.email', '을 이메일 형식이 올바르지 않습니다.');

    if (s.type === 'freelance') {
      var f = s.freelance;
      if (!trimStr(f.jobTitle)) err('freelance.jobTitle', '업무명을 입력하세요.');
      if (!trimStr(f.scope)) err('freelance.scope', '업무 범위를 입력하세요.');
      if (f.total <= 0) err('freelance.total', '총 대금을 입력하세요.');
      if (!isISODate(f.startDate) || !isISODate(f.dueDate)) err('freelance.dueDate', '착수일과 납품일을 입력하세요.');
      if (isISODate(f.startDate) && isISODate(f.dueDate) && f.dueDate < f.startDate) err('freelance.dueDate', '납품일이 착수일보다 빠릅니다.');
      if (f.depositRate >= 100) warn('freelance.depositRate', '선금이 100%면 잔금(검수 후 지급)이 없습니다. 통상 30~50%로 나눕니다.');
      if (f.depositRate === 0) info('freelance.depositRate', '선금 없이 잔금만 받는 조건입니다. 프리랜서에게는 선금 30% 이상이 안전합니다.');
      if (f.revisions > 5) warn('freelance.revisions', '무상 수정 ' + f.revisions + '회는 과도할 수 있습니다. 통상 2~3회입니다.');
      if (f.delayRate > 0.5) warn('freelance.delayRate', '지체상금 ' + f.delayRate + '%/일은 과도합니다. 통상 1일 0.1% 수준입니다.');
      if (f.copyright === 'b') info('freelance.copyright', '저작권을 을(수급인)이 보유합니다. 갑은 사용권만 갖습니다.');
      if (f.copyright === 'joint') info('freelance.copyright', '공동 소유는 재사용·재판매 범위를 반드시 별도 합의하세요.');
      if (f.nda) info('freelance.nda', '비밀유지 조항이 포함됩니다. 별도 NDA가 필요하면 NDA 프리셋을 쓰세요.');
      if (trimStr(s.partyB.bizNo) && !bizNoValid(s.partyB.bizNo)) warn('partyB.bizNo', '을 사업자등록번호 체크 숫자가 맞지 않습니다.');
    }

    if (s.type === 'consent') {
      var c = s.consent;
      if (!isISODate(c.shootDate)) err('consent.shootDate', '촬영 일시를 입력하세요.');
      if (!trimStr(c.shootPlace)) err('consent.shootPlace', '촬영 장소를 입력하세요.');
      if (!c.channels.length) err('consent.channels', '활용 채널을 1개 이상 고르세요.');
      if (c.compensation === 'fee' && c.feeAmount <= 0) err('consent.feeAmount', '원고료·촬영비 금액을 입력하세요.');
      if (c.useMonths > 36) warn('consent.useMonths', '사용 기간 ' + c.useMonths + '개월은 깁니다. 12~24개월이 일반적입니다.');
      if (c.editScope === 'second') warn('consent.editScope', '2차 창작까지 허용하면 동의자의 초상이 예상하지 못한 맥락에 쓰일 수 있습니다.');
      if (c.minor) info('consent.minor', '미성년자 동의서입니다. 법정대리인 동의와 서명을 함께 받으세요.');
      if (c.channels.indexOf('ad') !== -1) info('consent.channels', '유료 광고 집행은 별도 보상·기간을 정하는 경우가 많습니다.');
    }

    if (s.type === 'nda') {
      var n = s.nda;
      if (!trimStr(n.purpose)) err('nda.purpose', '비밀정보를 주고받는 목적을 입력하세요.');
      if (!trimStr(n.secretScope)) err('nda.secretScope', '비밀정보의 범위를 입력하세요.');
      if (n.penaltyMode === 'fixed' && n.penaltyAmount <= 0) err('nda.penaltyAmount', '위약금 금액을 입력하세요.');
      if (n.penaltyMode === 'fixed' && n.penaltyAmount > 100000000) warn('nda.penaltyAmount', '위약금이 1억원을 넘으면 법원이 감액할 수 있습니다(민법 제398조).');
      if (n.years > 5) info('nda.years', '비밀유지 5년 초과는 상대방이 부담스러워할 수 있습니다.');
    }

    if (s.type === 'staff') {
      var st = s.staff;
      if (!trimStr(st.role)) err('staff.role', '업무 내용을 입력하세요.');
      if (!trimStr(st.workPlace)) err('staff.workPlace', '근무 장소를 입력하세요.');
      if (!isISODate(st.workStart) || !isISODate(st.workEnd)) err('staff.workEnd', '근무 기간을 입력하세요.');
      if (isISODate(st.workStart) && isISODate(st.workEnd) && st.workEnd < st.workStart) err('staff.workEnd', '종료일이 시작일보다 빠릅니다.');
      if (st.payAmount <= 0) err('staff.payAmount', '시급 또는 일당을 입력하세요.');
      var hourly = st.payType === 'hourly' ? st.payAmount : r0(st.payAmount / Math.max(1, st.hoursPerDay));
      if (st.payAmount > 0 && hourly < 10320) err('staff.payAmount', '2026년 최저임금(시급 10,320원)보다 낮습니다.');
      var need = breakMinutesFor(st.hoursPerDay);
      if (st.breakMinutes < need) warn('staff.breakMinutes', '1일 ' + st.hoursPerDay + '시간 근무면 휴게 ' + need + '분 이상이 필요합니다(근로기준법 제54조).');
      if (st.insurance === 'none' && st.days * st.hoursPerDay >= 15 && st.days >= 5) info('staff.insurance', '주 15시간 이상·5일 근무면 주휴수당과 4대보험 가입 검토가 필요합니다.');
      if (!trimStr(st.payDate)) warn('staff.payDate', '임금 지급일을 정하세요.');
    }

    if (!s.sig.a && !s.sig.stampA.on) warn('sig.a', '갑 서명이 아직 없습니다. 서명 패드에 그리거나 직인을 켜세요.');
    if (!s.sig.b && !s.sig.stampB.on) warn('sig.b', '을 서명이 아직 없습니다. 서명 패드에 그리거나 직인을 켜세요.');
    if (trimStr(s.partyA.bizNo) && !bizNoValid(s.partyA.bizNo)) warn('partyA.bizNo', '갑 사업자등록번호 체크 숫자가 맞지 않습니다. 그래도 초안은 만들 수 있습니다.');

    return out;
  }

  function hasErrors(warnings) {
    return (warnings || []).some(function (w) { return w.level === 'error'; });
  }

  /* ================================================================ 파일 이름 */

  function safeName(v, fallback) {
    var out = trimStr(v).replace(/[\\/:*?"<>|\s]+/g, '');
    return out || fallback;
  }

  function fileName(doc, state) {
    var s = normalizeState(state);
    return '서명한장_' + safeName(doc.short || doc.name, '계약서') + '_' + safeName(s.partyA.name, '내문서') + '.html';
  }

  /* ================================================================ 공개 API */

  return {
    VERSION: VERSION,
    DISCLAIMER: DISCLAIMER,
    NO_STORE: NO_STORE,
    DOC_TYPES: DOC_TYPES,
    DOC_LIST: DOC_LIST,
    CHANNELS: CHANNELS,
    EDIT_SCOPES: EDIT_SCOPES,
    COMPENSATIONS: COMPENSATIONS,
    PAY_TYPES: PAY_TYPES,
    COPYRIGHTS: COPYRIGHTS,
    PENALTY_MODES: PENALTY_MODES,
    PRESETS: PRESETS,
    SAMPLES: SAMPLES,
    EMBED_CSS: EMBED_CSS,
    DEMO_SIGNATURE: DEMO_SIGNATURE,
    DEMO_SIGNATURE_B: DEMO_SIGNATURE_B,
    escapeHtml: escapeHtml,
    formatNumber: formatNumber,
    won: won,
    moneyInput: moneyInput,
    numberToKorean: numberToKorean,
    amountInKorean: amountInKorean,
    formatBizNo: formatBizNo,
    bizNoValid: bizNoValid,
    formatPhone: formatPhone,
    emailValid: emailValid,
    todayISO: todayISO,
    isISODate: isISODate,
    addDaysISO: addDaysISO,
    addMonthsISO: addMonthsISO,
    formatDateKo: formatDateKo,
    formatDateDot: formatDateDot,
    weekdayKo: weekdayKo,
    blankState: blankState,
    normalizeState: normalizeState,
    applyPreset: applyPreset,
    sampleState: sampleState,
    typeById: typeById,
    presetById: presetById,
    channelById: channelById,
    editScopeById: editScopeById,
    compensationById: compensationById,
    copyrightById: copyrightById,
    penaltyModeById: penaltyModeById,
    freelancePay: freelancePay,
    delayInfo: delayInfo,
    withholding: withholding,
    staffPay: staffPay,
    breakMinutesFor: breakMinutesFor,
    summaryOf: summaryOf,
    buildDoc: buildDoc,
    docStats: docStats,
    renderText: renderText,
    renderHtml: renderHtml,
    renderStandalone: renderStandalone,
    signatureUrl: signatureUrl,
    signatureHtml: signatureHtml,
    stampSvg: stampSvg,
    validate: validate,
    hasErrors: hasErrors,
    fileName: fileName
  };
});

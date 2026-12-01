/* 약관한장 — 개인정보처리방침 · 서비스 이용약관 · 교환/환불/배송 규정 코어
 * 브라우저(window.TM)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0, 서버 전송 0.
 * 문서는 모두 "블록" 배열로 만들어 두고, 미리보기(HTML)·일반 텍스트·마크다운·HTML 코드·단독 HTML
 * 다섯 가지 형태로 같은 내용을 렌더링합니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;

  var DISCLAIMER = '본 생성기는 일반적인 표준 양식을 바탕으로 한 참고용 초안이며, 법률 자문이 아닙니다. 실제 서비스 적용 전 업종별 특수 규정 및 최신 법령 준수 여부를 전문가와 확인하세요.';
  var NO_STORE = '입력한 정보는 서버로 전송·저장되지 않으며, 문서 생성은 브라우저 안에서만 이루어집니다.';

  /* ================================================================ 문서 종류 */

  var DOC_TYPES = {
    privacy: {
      id: 'privacy', name: '개인정보처리방침', short: '개인정보',
      latin: 'PRIVACY POLICY',
      desc: '「개인정보 보호법」 제30조에 따라 공개해야 하는 필수 문서',
      about: '수집 항목·목적·보유 기간·제3자 제공·위탁·파기·보호책임자까지'
    },
    terms: {
      id: 'terms', name: '서비스 이용약관', short: '이용약관',
      latin: 'TERMS OF SERVICE',
      desc: '회원 가입·서비스 제공·이용 제한·책임 범위를 정하는 기본 계약',
      about: '목적·정의부터 준거법·재판관할까지 19개 조항'
    },
    commerce: {
      id: 'commerce', name: '교환·환불·배송 규정', short: '환불규정',
      latin: 'SHIPPING & REFUND POLICY',
      desc: '「전자상거래법」 제13조 표시사항과 청약철회·환급 기준',
      about: '사업자 정보 표시, 배송, 청약철회 7일, 환불 3영업일'
    }
  };

  var DOC_LIST = ['privacy', 'terms', 'commerce'];

  /* ================================================================ 수집 항목 */

  var ITEMS = [
    { id: 'name', label: '이름', purpose: '회원 식별·본인 확인, 주문·배송, 고객 상담' },
    { id: 'phone', label: '휴대전화번호', purpose: '본인 확인, 주문·배송·예약 안내, 고객 상담' },
    { id: 'email', label: '이메일 주소', purpose: '회원 가입·로그인, 주문·결제 안내, 공지 전달' },
    { id: 'addr', label: '주소(배송지)', purpose: '재화의 배송, 방문 서비스 제공' },
    { id: 'pay', label: '결제 정보(카드사·승인번호 등)', purpose: '결제 승인·취소·환불 처리' },
    { id: 'log', label: '접속 기록(IP·기기 정보·방문 일시)', purpose: '서비스 이용 분석, 부정 이용 방지, 보안 유지', retention: '3개월' },
    { id: 'pw', label: '비밀번호(암호화하여 저장)', purpose: '계정 보호, 로그인 인증' },
    { id: 'order', label: '주문·상담 기록', purpose: '주문 처리, 교환·환불·A/S, 분쟁 대응' },
    { id: 'biz', label: '사업자등록번호·담당자 정보', purpose: '세금계산서 발행, 거래처 관리' }
  ];

  /* ====================================================== 제3자 제공·처리 위탁 */

  var PARTNERS = [
    { id: 'courier', kind: 'entrust', label: '택배사', company: 'CJ대한통운', purpose: '상품 배송 및 배송 조회', items: ['name', 'addr', 'phone'] },
    { id: 'pg', kind: 'entrust', label: '결제대행(PG)', company: '토스페이먼츠', purpose: '결제 승인·취소·환불 처리', items: ['name', 'pay'] },
    { id: 'sms', kind: 'entrust', label: '문자·알림 발송', company: '알리고', purpose: '주문·배송·예약 안내 문자 발송', items: ['name', 'phone'] },
    { id: 'email', kind: 'entrust', label: '이메일 발송', company: '스티비', purpose: '공지·뉴스레터 메일 발송', items: ['email'] },
    { id: 'hosting', kind: 'entrust', label: '호스팅·서버 운영', company: '가비아', purpose: '서비스 운영 및 데이터 보관', items: ['log', 'order'] },
    { id: 'cs', kind: 'entrust', label: '고객상담(CS) 위탁', company: '채널톡', purpose: '문의 응대 및 상담 기록 관리', items: ['name', 'phone', 'order'] },
    { id: 'affiliate', kind: 'provide', label: '공동 이벤트·제휴사', company: '', purpose: '이벤트 공동 진행 및 경품 발송', items: ['name', 'phone'] }
  ];

  /* ================================================================ 보유 기간 */

  var RETENTIONS = [
    { id: 'withdraw', label: '회원 탈퇴 시까지 (탈퇴 후 지체 없이 파기)', short: '탈퇴 시까지' },
    { id: 'year1', label: '수집일로부터 1년', short: '1년', years: 1 },
    { id: 'year3', label: '수집일로부터 3년', short: '3년', years: 3 },
    { id: 'year5', label: '수집일로부터 5년', short: '5년', years: 5 },
    { id: 'custom', label: '직접 입력(연 단위)', short: '직접 입력', custom: true },
    { id: 'legal', label: '전자상거래법 법정 보존 기간', short: '법정 보존', legal: true }
  ];

  var LEGAL_RECORDS = [
    ['계약 또는 청약철회 등에 관한 기록', '5년'],
    ['대금 결제 및 재화 등의 공급에 관한 기록', '5년'],
    ['소비자의 불만 또는 분쟁처리에 관한 기록', '3년'],
    ['표시·광고에 관한 기록', '6개월']
  ];

  /* ================================================================== 프리셋 */

  var PRESETS = [
    {
      id: 'shop', name: '온라인 쇼핑몰·스마트스토어', emoji: '🛍️', kind: 'delivery',
      tagline: '배송·교환·환불이 있는 판매 사업자',
      adds: ['배송지 수집·택배사 위탁', '청약철회 7일·반품 배송비', '통신판매업 신고번호 표시'],
      defaults: {
        items: ['name', 'phone', 'email', 'addr', 'pay', 'log', 'order'],
        retention: 'legal',
        partners: { courier: true, pg: true, sms: true, hosting: true, email: false, cs: false, affiliate: false },
        paid: true,
        commerce: { delivery: '택배', days: '2~3영업일', fee: '3,000원', freeOver: '50,000원', returnFee: '왕복 배송비 6,000원', withdrawDays: 7, digitalNoRefund: false }
      }
    },
    {
      id: 'saas', name: '1인 SaaS·웹서비스', emoji: '🧩', kind: 'subscription',
      tagline: '계정·구독 결제로 운영하는 웹서비스',
      adds: ['계정·구독·자동결제 조항', '서비스 중단·데이터 백업', '해지·환불 기준'],
      defaults: {
        items: ['name', 'phone', 'email', 'pay', 'log', 'pw'],
        retention: 'withdraw',
        partners: { courier: false, pg: true, sms: false, hosting: true, email: true, cs: true, affiliate: false },
        paid: true,
        commerce: { delivery: '해당 없음(즉시 제공)', days: '즉시', fee: '0원', freeOver: '', returnFee: '', withdrawDays: 7, digitalNoRefund: false }
      }
    },
    {
      id: 'digital', name: '디지털 콘텐츠·전자책/강의', emoji: '📚', kind: 'digital',
      tagline: '전자책·강의·템플릿을 파는 1인 창작자',
      adds: ['콘텐츠 라이선스·재배포 금지', '열람 후 청약철회 제한', '다운로드 링크·수강 기간'],
      defaults: {
        items: ['name', 'phone', 'email', 'pay', 'log', 'order'],
        retention: 'legal',
        partners: { courier: false, pg: true, sms: false, hosting: true, email: true, cs: false, affiliate: false },
        paid: true,
        commerce: { delivery: '해당 없음(즉시 제공)', days: '즉시', fee: '0원', freeOver: '', returnFee: '', withdrawDays: 7, digitalNoRefund: true }
      }
    },
    {
      id: 'offline', name: '오프라인 매장·예약제 서비스', emoji: '🏪', kind: 'reservation',
      tagline: '매장 방문·예약으로 운영하는 사업자',
      adds: ['예약·노쇼·취소 규정', '매장 CCTV·출입 기록 안내', '방문 수령·현장 결제'],
      defaults: {
        items: ['name', 'phone', 'email', 'pay', 'log', 'order'],
        retention: 'year3',
        partners: { courier: false, pg: true, sms: true, hosting: false, email: false, cs: false, affiliate: false },
        paid: false,
        commerce: { delivery: '매장 수령', days: '예약일', fee: '0원', freeOver: '', returnFee: '', withdrawDays: 7, digitalNoRefund: false }
      }
    }
  ];

  /* ================================================================== 예시 값 */

  var SAMPLES = {
    shop: { name: '하루상회', owner: '최민지', bizNo: '124-81-00998', mailOrder: '2026-서울마포-0123', email: 'help@harusang.kr', phone: '02-1234-5678', addr: '서울 마포구 월드컵로 12, 3층', service: '하루상회 스마트스토어', site: 'https://smartstore.naver.com/harusang' },
    saas: { name: '플로우노트', owner: '이도현', bizNo: '220-81-62517', mailOrder: '', email: 'help@flownote.kr', phone: '010-3456-7890', addr: '서울 강남구 테헤란로 88, 7층', service: '플로우노트', site: 'https://flownote.kr' },
    digital: { name: '워크랩', owner: '정하늘', bizNo: '135-81-12344', mailOrder: '', email: 'help@worklab.kr', phone: '010-4567-8901', addr: '서울 서초구 서초대로 396, 5층', service: '워크랩 클래스', site: 'https://worklab.kr' },
    offline: { name: '온도커피 성수점', owner: '박서연', bizNo: '123-45-67891', mailOrder: '', email: 'hello@ondocoffee.kr', phone: '02-462-1234', addr: '서울 성동구 성수이로 45', service: '온도커피 성수점', site: '' }
  };

  /* ================================================================ 유틸리티 */

  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function oneLine(value) {
    return String(value === null || value === undefined ? '' : value).replace(/\s+/g, ' ').trim();
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function formatDateKo(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return '';
    return Number(m[1]) + '년 ' + Number(m[2]) + '월 ' + Number(m[3]) + '일';
  }

  function digitsOnly(v) {
    return String(v === null || v === undefined ? '' : v).replace(/[^0-9]/g, '');
  }

  function formatBizNo(value) {
    var d = digitsOnly(value).slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 5) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }

  function bizNoValid(value) {
    var d = digitsOnly(value);
    if (d.length !== 10) return false;
    var key = [1, 3, 7, 1, 3, 7, 1, 3, 5];
    var sum = 0;
    for (var i = 0; i < 9; i += 1) sum += Number(d.charAt(i)) * key[i];
    sum += Math.floor((Number(d.charAt(8)) * 5) / 10);
    return (10 - (sum % 10)) % 10 === Number(d.charAt(9));
  }

  function formatPhone(value) {
    var d = digitsOnly(value).slice(0, 11);
    if (d.length < 4) return d;
    if (d.slice(0, 2) === '02') {
      if (d.length <= 6) return d.slice(0, 2) + '-' + d.slice(2);
      if (d.length <= 9) return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
      return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    }
    if (d.length <= 3) return d;
    if (d.length <= 6) return d.slice(0, 3) + '-' + d.slice(3);
    if (d.length <= 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
  }

  function emailValid(value) {
    return /^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(String(value || '').trim());
  }

  function clampNumber(value, min, max, fallback) {
    var n = Number(String(value).replace(/[^0-9.-]/g, ''));
    if (!isFinite(n)) return fallback;
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function sliceText(value, max) {
    var s = oneLine(value);
    return s.length > max ? s.slice(0, max) : s;
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i += 1) if (list[i].id === id) return list[i];
    return null;
  }

  function itemById(id) { return byId(ITEMS, id); }
  function partnerById(id) { return byId(PARTNERS, id); }
  function presetById(id) { return byId(PRESETS, id); }
  function retentionById(id) { return byId(RETENTIONS, id); }

  /* ================================================================ 상태 모델 */

  function blankPartners() {
    var map = {};
    for (var i = 0; i < PARTNERS.length; i += 1) {
      map[PARTNERS[i].id] = { on: false, company: PARTNERS[i].company || '' };
    }
    return map;
  }

  function blankState() {
    var preset = PRESETS[0];
    var state = {
      v: VERSION,
      preset: preset.id,
      date: todayISO(),
      sample: false,
      docs: { privacy: true, terms: true, commerce: true },
      biz: { name: '', owner: '', bizNo: '', mailOrder: '', email: '', phone: '', addr: '', service: '', site: '' },
      privacy: { items: ['name', 'phone', 'email', 'addr', 'pay', 'log'], retention: 'legal', customYears: 3, officer: '', partners: blankPartners() },
      commerce: { delivery: '택배', days: '2~3영업일', fee: '3,000원', freeOver: '50,000원', returnFee: '왕복 배송비 6,000원', withdrawDays: 7, digitalNoRefund: false },
      terms: { paid: true, autoRenew: false }
    };
    return state;
  }

  function mergePartners(base, patch) {
    var out = {};
    for (var i = 0; i < PARTNERS.length; i += 1) {
      var id = PARTNERS[i].id;
      var b = (base && base[id]) || { on: false, company: PARTNERS[i].company || '' };
      var has = patch && Object.prototype.hasOwnProperty.call(patch, id);
      var patchValue = has ? patch[id] : null;
      var on = !!b.on;
      var company = b.company || '';
      if (patchValue === true) {
        on = true;
        company = company || PARTNERS[i].company || '';
      } else if (patchValue === false) {
        on = false;
      } else if (patchValue && typeof patchValue === 'object') {
        if (Object.prototype.hasOwnProperty.call(patchValue, 'on')) on = !!patchValue.on;
        if (Object.prototype.hasOwnProperty.call(patchValue, 'company')) company = sliceText(patchValue.company, 40);
      }
      out[id] = { on: on, company: company };
    }
    return out;
  }

  function applyPreset(state, id) {
    var preset = presetById(id) || PRESETS[0];
    var next = normalizeState(state);
    var d = preset.defaults;
    next.preset = preset.id;
    next.privacy.items = d.items.slice();
    next.privacy.retention = d.retention;
    next.privacy.partners = mergePartners(next.privacy.partners, d.partners);
    next.terms.paid = !!d.paid;
    if (!next.terms.paid) next.terms.autoRenew = false;
    next.commerce.delivery = d.commerce.delivery;
    next.commerce.days = d.commerce.days;
    next.commerce.fee = d.commerce.fee;
    next.commerce.freeOver = d.commerce.freeOver;
    next.commerce.returnFee = d.commerce.returnFee;
    next.commerce.withdrawDays = d.commerce.withdrawDays;
    next.commerce.digitalNoRefund = !!d.commerce.digitalNoRefund;
    return next;
  }

  function sampleState(id) {
    var preset = presetById(id) || PRESETS[0];
    var next = applyPreset(blankState(), preset.id);
    var s = SAMPLES[preset.id];
    for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) next.biz[k] = s[k];
    next.sample = true;
    return next;
  }

  function normalizeState(input) {
    var base = blankState();
    var src = (input && typeof input === 'object') ? input : {};
    var out = base;
    out.v = VERSION;
    out.preset = presetById(src.preset) ? src.preset : base.preset;
    out.date = /^\d{4}-\d{2}-\d{2}$/.test(src.date || '') ? src.date : base.date;
    out.sample = !!src.sample;

    var docs = src.docs || {};
    var anyDoc = false;
    for (var i = 0; i < DOC_LIST.length; i += 1) {
      var key = DOC_LIST[i];
      out.docs[key] = Object.prototype.hasOwnProperty.call(docs, key) ? !!docs[key] : true;
      if (out.docs[key]) anyDoc = true;
    }
    if (!anyDoc) out.docs.privacy = true;

    var biz = src.biz || {};
    out.biz.name = sliceText(biz.name, 60);
    out.biz.owner = sliceText(biz.owner, 40);
    out.biz.bizNo = formatBizNo(biz.bizNo);
    out.biz.mailOrder = sliceText(biz.mailOrder, 40);
    out.biz.email = sliceText(biz.email, 80);
    out.biz.phone = formatPhone(biz.phone);
    out.biz.addr = sliceText(biz.addr, 120);
    out.biz.service = sliceText(biz.service, 60);
    out.biz.site = sliceText(biz.site, 120);

    var pv = src.privacy || {};
    var picked = [];
    if (Object.prototype.toString.call(pv.items) === '[object Array]') {
      for (var j = 0; j < pv.items.length; j += 1) {
        var it = itemById(pv.items[j]);
        if (it && picked.indexOf(it.id) === -1) picked.push(it.id);
      }
    } else {
      picked = base.privacy.items.slice();
    }
    out.privacy.items = picked;
    out.privacy.retention = retentionById(pv.retention) ? pv.retention : base.privacy.retention;
    out.privacy.customYears = clampNumber(pv.customYears === undefined ? 3 : pv.customYears, 1, 10, 3);
    out.privacy.officer = sliceText(pv.officer, 40);
    out.privacy.partners = mergePartners(base.privacy.partners, pv.partners || {});

    var cm = src.commerce || {};
    out.commerce.delivery = sliceText(cm.delivery, 30) || base.commerce.delivery;
    out.commerce.days = sliceText(cm.days, 30) || base.commerce.days;
    out.commerce.fee = sliceText(cm.fee, 30);
    out.commerce.freeOver = sliceText(cm.freeOver, 30);
    out.commerce.returnFee = sliceText(cm.returnFee, 40);
    out.commerce.withdrawDays = clampNumber(cm.withdrawDays === undefined ? 7 : cm.withdrawDays, 7, 30, 7);
    out.commerce.digitalNoRefund = !!cm.digitalNoRefund;

    var tm = src.terms || {};
    out.terms.paid = Object.prototype.hasOwnProperty.call(tm, 'paid') ? !!tm.paid : base.terms.paid;
    out.terms.autoRenew = out.terms.paid && !!tm.autoRenew;
    return out;
  }

  /* ============================================================ 문서 빌더 도우미 */

  function ctx(state) {
    var s = normalizeState(state);
    var preset = presetById(s.preset) || PRESETS[0];
    var selfWord = preset.kind === 'reservation' ? '매장' : '회사';
    return {
      s: s,
      preset: preset,
      biz: s.biz,
      name: s.biz.name || '(상호 미입력)',
      service: s.biz.service || s.biz.name || '서비스',
      site: s.biz.site || '',
      self: selfWord,
      ref: s.biz.name ? s.biz.name + '(이하 "' + selfWord + '"라 한다)' : '이 ' + selfWord,
      /** "회사" 단독 주어 */
      company: selfWord,
      dateKo: formatDateKo(s.date),
      retention: retentionText(s),
      items: selectedItems(s),
      officer: s.privacy.officer || s.biz.owner || '(대표자)',
      contact: [s.biz.email, s.biz.phone].filter(Boolean).join(' / ') || '(연락처 미입력)'
    };
  }

  function selectedItems(s) {
    var out = [];
    for (var i = 0; i < s.privacy.items.length; i += 1) {
      var it = itemById(s.privacy.items[i]);
      if (it) out.push(it);
    }
    return out;
  }

  function retentionText(s) {
    var r = retentionById(s.privacy.retention) || RETENTIONS[0];
    if (r.custom) return '수집일로부터 ' + s.privacy.customYears + '년';
    return r.label;
  }

  function retentionShort(s) {
    var r = retentionById(s.privacy.retention) || RETENTIONS[0];
    if (r.custom) return s.privacy.customYears + '년';
    return r.short;
  }

  function itemRetention(s, item) {
    if (item.retention) return item.retention;
    if (s.privacy.retention === 'legal') {
      // 거래 기록만 법정 보존, 회원 정보는 탈퇴 시까지
      if (item.id === 'order' || item.id === 'pay') return '법정 보존 기간(아래 표)';
      return '회원 탈퇴 시까지';
    }
    return retentionShort(s);
  }

  /** 문서 번호를 순서대로 매기는 조문 빌더 */
  function clauseFactory(blocks) {
    var n = 0;
    return function article(title, paras, items) {
      n += 1;
      blocks.push({
        t: 'art',
        no: '제' + n + '조',
        title: title,
        paras: paras || [],
        items: items || []
      });
      return blocks[blocks.length - 1];
    };
  }

  function p(text) { return { t: 'p', text: text }; }

  function table(caption, head, rows) { return { t: 'table', caption: caption || '', head: head, rows: rows }; }

  function partnerRows(s, kind) {
    var rows = [];
    for (var i = 0; i < PARTNERS.length; i += 1) {
      var pn = PARTNERS[i];
      if (pn.kind !== kind) continue;
      var conf = s.privacy.partners[pn.id];
      if (!conf || !conf.on) continue;
      var names = [];
      for (var j = 0; j < pn.items.length; j += 1) {
        var it = itemById(pn.items[j]);
        if (it && s.privacy.items.indexOf(it.id) !== -1) names.push(it.label.replace(/\(.*?\)/g, ''));
      }
      if (!names.length) {
        for (var k = 0; k < pn.items.length; k += 1) {
          var it2 = itemById(pn.items[k]);
          if (it2) names.push(it2.label.replace(/\(.*?\)/g, ''));
        }
      }
      rows.push({
        partner: pn,
        company: conf.company || '(업체명 미입력)',
        purpose: pn.purpose,
        items: names.join(', '),
        kind: pn.kind,
        label: pn.label
      });
    }
    return rows;
  }

  function hasItems(s, ids) {
    for (var i = 0; i < ids.length; i += 1) if (s.privacy.items.indexOf(ids[i]) !== -1) return true;
    return false;
  }

  function hasPartner(s, id) {
    var c = s.privacy.partners[id];
    return !!(c && c.on);
  }

  /* ======================================================= 개인정보처리방침 */

  function buildPrivacy(state) {
    var c = ctx(state);
    var s = c.s;
    var blocks = [];
    var A = clauseFactory(blocks);
    var items = c.items;
    var provides = partnerRows(s, 'provide');
    var entrusts = partnerRows(s, 'entrust');
    var legal = s.privacy.retention === 'legal' || hasItems(s, ['pay', 'order']);
    var marketing = hasItems(s, ['email', 'phone']);

    var lead = c.name + '(이하 "' + c.self + '"라 한다)는 「개인정보 보호법」 제30조에 따라 정보주체의 개인정보를 보호하고 이와 관련한 고충을 신속하고 원활하게 처리할 수 있도록 하기 위하여 다음과 같이 개인정보 처리방침을 수립·공개합니다.';

    /* 제1조 목적 */
    var purposeItems = [];
    if (hasItems(s, ['name', 'email', 'phone', 'pw'])) purposeItems.push('회원 가입 및 관리: 회원 식별·본인 확인, 회원 자격 유지·관리, 부정 이용 방지');
    purposeItems.push({
      delivery: c.self + '의 재화·서비스 제공: 주문 처리, 결제, 배송, 계약의 이행',
      digital: c.self + '의 콘텐츠 제공: 결제, 다운로드 링크·수강 계정 발급, 계약의 이행',
      subscription: c.self + '의 서비스 제공: 계정 발급, 유료 기능 제공, 계약의 이행',
      reservation: c.self + '의 서비스 제공: 예약 접수, 방문 서비스 제공, 계약의 이행'
    }[c.preset.kind] || c.self + '의 재화·서비스 제공: 주문 처리, 결제, 계약의 이행');
    if (hasItems(s, ['name', 'phone', 'order'])) purposeItems.push('고객 상담 및 불만 처리: 문의 응대, 민원 처리, 분쟁 대응, A/S');
    if (marketing) purposeItems.push('마케팅 및 광고 활용: 새 서비스·이벤트 안내 (선택 동의한 경우에 한함)');
    if (hasItems(s, ['log'])) purposeItems.push('서비스 개선 및 통계 분석: 접속 빈도와 이용 기록 분석, 보안 유지');
    A('목적', [
      c.self + '는 다음의 목적을 위하여 개인정보를 처리합니다. 처리하고 있는 개인정보는 다음의 목적 이외의 용도로는 이용되지 않으며, 이용 목적이 변경되는 경우에는 「개인정보 보호법」 제18조에 따라 별도의 동의를 받는 등 필요한 조치를 이행합니다.'
    ], purposeItems);

    /* 제2조 처리 항목 및 수집 방법 */
    var itemRows = [];
    for (var i = 0; i < items.length; i += 1) {
      itemRows.push([items[i].label, items[i].purpose, itemRetention(s, items[i])]);
    }
    if (!itemRows.length) itemRows.push(['(수집 항목을 선택하지 않았습니다)', '—', '—']);
    var methodText = '수집 방법: 홈페이지·스토어의 회원가입 및 주문서 작성, 고객센터 문의(이메일·전화), 이벤트 응모';
    if (hasItems(s, ['log'])) methodText += ', 서비스 이용 과정에서 자동 생성·수집(접속 기록, 쿠키)';
    var methodParas = [
      c.self + '는 서비스 제공을 위하여 다음과 같은 개인정보를 수집합니다.',
      methodText
    ];
    if (hasItems(s, ['pay'])) methodParas.push('카드번호 등 결제수단 정보는 결제대행사(PG)를 통하여 처리되며, ' + c.self + '는 카드번호 전체를 저장하지 않습니다.');
    methodParas.push('주민등록번호, 여권번호, 운전면허번호 등 고유식별정보와 사상·신념, 건강 등 민감정보는 수집하지 않습니다.');
    var art2 = A('처리하는 개인정보의 항목 및 수집 방법', methodParas);
    art2.table = table('수집 항목 · 수집 목적 · 보유 기간', ['수집 항목', '수집 목적', '보유 기간'], itemRows);

    /* 제3조 보유 기간 */
    var retParas = [
      c.self + '는 법령에 따른 개인정보 보유·이용 기간 또는 정보주체로부터 개인정보를 수집할 때 동의받은 개인정보 보유·이용 기간 내에서 개인정보를 처리·보유합니다.',
      '보유 기간: ' + c.retention,
      '보유 기간이 끝나거나 처리 목적이 달성된 개인정보는 지체 없이 파기합니다. 다만, 다음의 거래 기록은 관련 법령에 따라 아래 기간 동안 보존합니다.'
    ];
    var art3 = A('개인정보의 처리 및 보유 기간', retParas);
    if (legal) {
      art3.table = table('법령에 따른 보존 기록 (「전자상거래 등에서의 소비자보호에 관한 법률 시행령」 제6조)',
        ['보존 기록', '보존 기간'],
        LEGAL_RECORDS.map(function (r) { return [r[0], r[1]]; }));
    }

    /* 제4조 제3자 제공 */
    if (provides.length) {
      A('개인정보의 제3자 제공', [
        c.self + '는 정보주체의 동의를 받은 경우에 한하여 다음과 같이 개인정보를 제3자에게 제공합니다.'
      ]);
      blocks[blocks.length - 1].table = table('제3자 제공 내역',
        ['받는 자', '제공 목적', '제공 항목', '보유 기간'],
        provides.map(function (r) { return [r.company, r.purpose, r.items, '제공 목적 달성 시까지']; }));
      blocks.push(p('제3자 제공이 필요한 경우 제공받는 자, 목적, 항목, 보유 기간을 사전에 알리고 동의를 받습니다. 정보주체는 동의를 거부할 수 있으며, 이 경우 해당 서비스 이용이 제한될 수 있습니다.'));
    } else {
      A('개인정보의 제3자 제공', [
        c.self + '는 정보주체의 개인정보를 제1조에서 명시한 범위 내에서만 처리하며, 정보주체의 동의, 법률의 특별한 규정 등 「개인정보 보호법」 제17조에 해당하는 경우에만 개인정보를 제3자에게 제공합니다.'
      ]);
    }

    /* 제5조 처리 위탁 */
    if (entrusts.length) {
      A('개인정보 처리의 위탁', [
        c.self + '는 원활한 서비스 제공을 위하여 다음과 같이 개인정보 처리 업무를 외부에 위탁하고 있습니다.'
      ]);
      blocks[blocks.length - 1].table = table('처리 위탁 내역',
        ['수탁업체', '위탁 업무', '개인정보 항목'],
        entrusts.map(function (r) { return [r.company, r.purpose, r.items]; }));
      blocks.push(p('위탁 계약 시 개인정보 보호 관련 법령의 준수, 개인정보의 제3자 제공 금지, 사고 발생 시 책임 부담 등을 명확히 규정하고 있으며, 수탁업체의 개인정보 처리 현황을 점검·감독합니다.'));
      blocks.push(p('위탁 업무의 내용이나 수탁업체가 변경되는 경우에는 본 개인정보 처리방침을 통하여 공개합니다.'));
    } else {
      A('개인정보 처리의 위탁', [
        c.self + '는 현재 개인정보 처리 업무를 외부에 위탁하지 않고 있습니다. 위탁이 발생하는 경우 수탁업체와 위탁 업무 내용을 본 방침을 통하여 공개하겠습니다.'
      ]);
    }

    /* 제6조 정보주체의 권리 */
    A('정보주체의 권리·의무 및 행사 방법', [
      '정보주체는 ' + c.self + '에 대하여 언제든지 개인정보 열람·정정·삭제·처리정지 요구 등의 권리를 행사할 수 있습니다.'
    ], [
      '개인정보 열람 요구 (「개인정보 보호법」 제35조)',
      '개인정보에 오류 등이 있을 경우 정정·삭제 요구 (같은 법 제36조)',
      '개인정보 처리정지 요구 (같은 법 제37조)'
    ]);
    blocks.push(p('권리 행사는 서면, 전자우편, 전화 등을 통하여 하실 수 있으며 ' + c.self + '는 이에 대하여 지체 없이 조치하겠습니다.'));
    blocks.push(p('권리 행사는 정보주체의 법정대리인이나 위임을 받은 자 등 대리인을 통하여 하실 수 있습니다. 이 경우 정보주체의 위임을 확인할 수 있는 서류(위임장)를 제출하셔야 합니다.'));
    blocks.push(p('서비스 이용자는 만 14세 이상이어야 하며, ' + c.self + '는 만 14세 미만 아동의 개인정보를 수집하지 않습니다.'));

    /* 제7조 파기 */
    A('개인정보의 파기 절차 및 방법', [
      c.self + '는 개인정보 보유 기간의 경과, 처리 목적 달성, 회원 탈퇴 등 개인정보가 불필요하게 되었을 때에는 지체 없이(사유가 발생한 날로부터 5일 이내) 해당 개인정보를 파기합니다.'
    ], [
      '파기 절차: 파기 사유가 발생한 개인정보를 선정하고 개인정보 보호책임자의 승인을 받아 파기합니다.',
      '파기 방법(전자적 파일): 기록을 재생할 수 없는 기술적 방법을 사용하여 삭제합니다.',
      '파기 방법(종이 문서): 분쇄기로 분쇄하거나 소각하여 파기합니다.'
    ]);
    blocks.push(p('법령에 따라 보존하여야 하는 경우에는 해당 개인정보를 별도의 저장 공간에 분리 보관합니다.'));

    /* 제8조 안전성 확보 조치 */
    A('개인정보의 안전성 확보 조치', [
      c.self + '는 개인정보의 안전성 확보를 위하여 다음과 같은 조치를 하고 있습니다.'
    ], [
      '관리적 조치: 내부 관리계획의 수립·시행, 개인정보 취급 직원의 최소화 및 정기 교육',
      '기술적 조치: 개인정보처리시스템의 접근 권한 관리, 비밀번호·중요 정보의 암호화, 보안 프로그램의 설치·갱신, 접속 기록의 보관',
      '물리적 조치: 전산실·자료 보관실 등에 대한 접근 통제'
    ]);

    /* 제9조 쿠키 */
    if (hasItems(s, ['log'])) {
      A('개인정보 자동 수집 장치의 설치·운영 및 거부', [
        c.self + '는 이용자에게 편리한 서비스를 제공하기 위하여 쿠키(cookie)를 사용합니다.'
      ], [
        '쿠키의 목적: 로그인 상태 유지, 이용 형태 분석, 맞춤형 안내',
        '설치·운영 및 거부: 이용자는 웹 브라우저의 설정을 통하여 쿠키 저장을 거부할 수 있습니다.',
        '거부 시 제한: 쿠키 저장을 거부하는 경우 로그인이 필요한 일부 서비스의 이용이 제한될 수 있습니다.'
      ]);
    }

    /* 제10조 보호책임자 */
    A('개인정보 보호책임자', [
      '정보주체는 개인정보 처리와 관련한 문의·불만·피해 구제를 위하여 아래 개인정보 보호책임자에게 연락하실 수 있습니다.'
    ]);
    blocks[blocks.length - 1].table = table('개인정보 보호책임자',
      ['성명', '직책', '연락처'],
      [[c.officer, '개인정보 보호책임자', c.contact]]);

    /* 제11조 권익침해 구제 */
    A('권익침해 구제 방법', [
      '정보주체는 개인정보 침해에 대한 피해 구제를 위하여 아래 기관에 상담·신고하실 수 있습니다.'
    ], [
      '개인정보침해 신고센터: 국번 없이 118, privacy.kisa.or.kr',
      '개인정보 분쟁조정위원회: 1833-6972, www.kopico.go.kr',
      '대검찰청: 1301, www.spo.go.kr',
      '경찰청 사이버수사국: 182, ecrm.police.go.kr'
    ]);

    /* 제12조 변경 */
    A('개인정보 처리방침의 변경', [
      '이 개인정보 처리방침은 ' + c.dateKo + '부터 적용됩니다.',
      '개인정보 처리방침을 변경하는 경우에는 시행 7일 전부터 이 서비스의 공지사항을 통하여 알리며, 정보주체의 권리에 중대한 변경이 있는 경우에는 시행 30일 전부터 알립니다.',
      '변경된 개인정보 처리방침은 버전과 시행일을 표시하여 공개합니다.'
    ]);

    blocks.push({ t: 'bylaw', text: '이 개인정보 처리방침은 ' + c.dateKo + '부터 시행합니다.' });

    return {
      id: 'privacy',
      name: DOC_TYPES.privacy.name,
      title: DOC_TYPES.privacy.name,
      ctx: { name: c.name, dateKo: c.dateKo, service: c.service, site: c.site },
      latin: DOC_TYPES.privacy.latin,
      meta: [['시행일', c.dateKo], ['버전', '1.0'], ['대상 서비스', c.service]],
      lead: lead,
      blocks: blocks
    };
  }

  /* ============================================================ 서비스 이용약관 */

  function buildTerms(state) {
    var c = ctx(state);
    var s = c.s;
    var blocks = [];
    var A = clauseFactory(blocks);
    var kind = c.preset.kind;
    var paid = s.terms.paid;

    var lead = '이 약관은 ' + c.name + '(이하 "' + c.self + '"라 한다)가 제공하는 ' + c.service + '(이하 "서비스"라 한다)의 이용에 적용됩니다.';

    A('목적', ['이 약관은 ' + c.self + '와 이용자 간의 서비스 이용 조건과 절차, 권리·의무 및 책임 사항, 기타 필요한 사항을 규정함을 목적으로 합니다.']);

    var defs = [
      '"서비스"란 ' + c.self + '가 제공하는 ' + c.service + ' 및 이에 부수하는 일체의 서비스를 말합니다.',
      '"이용자"란 이 약관에 따라 ' + c.self + '가 제공하는 서비스를 이용하는 자를 말합니다.',
      '"회원"이란 ' + c.self + '와 이용계약을 체결하고 아이디를 부여받은 자를 말합니다.',
      '"아이디"란 회원의 식별과 서비스 이용을 위하여 회원이 정하고 ' + c.self + '가 승인한 문자·숫자의 조합을 말합니다.',
      '"비밀번호"란 아이디와 함께 회원임을 확인하는 데 사용되는 문자·숫자의 조합을 말합니다.',
      '"게시물"이란 회원이 서비스를 이용하면서 게시한 글, 사진, 동영상, 후기 등 일체의 정보를 말합니다.'
    ];
    if (kind === 'delivery') defs.push('"재화"란 ' + c.self + '가 판매하는 상품을 말하며, "주문"이란 회원이 재화의 구매를 신청하는 행위를 말합니다.');
    if (kind === 'subscription') defs.push('"유료 서비스"란 ' + c.self + '가 정한 요금을 지급한 회원에게 기간을 정하여 제공하는 서비스를 말합니다.');
    if (kind === 'digital') defs.push('"콘텐츠"란 ' + c.self + '가 제공하는 전자책, 강의 영상, 템플릿 등 디지털 형태의 자료를 말합니다.');
    if (kind === 'reservation') defs.push('"예약"이란 회원이 매장 이용을 위하여 일시와 인원을 지정하여 신청하는 행위를 말합니다.');
    A('정의', ['이 약관에서 사용하는 용어의 정의는 다음과 같습니다.'], defs);

    A('약관의 효력 및 변경', [
      '이 약관은 서비스 화면에 게시하거나 기타의 방법으로 회원에게 공지함으로써 효력이 발생합니다.',
      '회원은 이 약관의 내용을 확인하고 동의함으로써 서비스를 이용할 수 있으며, 약관에 동의하지 않는 경우 서비스 이용을 중단하고 탈퇴할 수 있습니다.'
    ], [
      '회사는 「약관의 규제에 관한 법률」, 「전자상거래 등에서의 소비자보호에 관한 법률」 등 관련 법령을 위배하지 않는 범위에서 이 약관을 개정할 수 있습니다.',
      '약관을 개정하는 경우 적용일자 및 개정 사유를 명시하여 적용일자 7일 전부터 공지합니다. 다만 회원에게 불리한 변경은 30일 전부터 공지합니다.',
      '공지된 개정 약관에 동의하지 않는 회원은 적용일자 전까지 이용계약을 해지할 수 있으며, 적용일자까지 거부 의사를 표시하지 않으면 동의한 것으로 봅니다.'
    ]);

    A('이용계약의 성립', [
      '이용계약은 회원이 되고자 하는 자가 약관의 내용에 동의한 후 회원가입을 신청하고 ' + c.self + '가 이를 승낙함으로써 성립합니다.'
    ], [
      '회원가입 신청 시 실명과 실제 정보를 기재하여야 하며, 타인의 정보를 도용한 경우 서비스 이용이 제한될 수 있습니다.',
      '회사는 다음 각 호에 해당하는 신청을 승낙하지 않거나 사후에 이용계약을 해지할 수 있습니다: 타인의 명의를 이용한 경우, 허위 정보를 기재한 경우, 관련 법령에 위반되는 목적으로 신청한 경우, 이전에 이용계약이 해지된 이력이 있는 경우.',
      '회사는 서비스 설비의 여유가 없거나 기술상·업무상 문제가 있는 경우 승낙을 유보할 수 있습니다.'
    ]);

    A('회원 정보의 관리', [
      '회원은 자신의 아이디와 비밀번호를 직접 관리하여야 하며, 이를 제3자에게 양도·대여할 수 없습니다.'
    ], [
      '회원은 가입 시 기재한 정보가 변경된 경우 지체 없이 수정하여야 하며, 수정하지 않아 발생한 불이익은 회원이 부담합니다.',
      '아이디와 비밀번호가 도용되거나 제3자가 사용하고 있음을 인지한 경우 즉시 ' + c.self + '에 통지하고 안내에 따라야 합니다.',
      '회원의 관리 소홀로 발생한 손해에 대하여 ' + c.self + '는 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.'
    ]);

    A('회사의 의무', [
      c.self + '는 관련 법령과 이 약관이 정하는 바에 따라 지속적이고 안정적인 서비스 제공을 위하여 노력합니다.'
    ], [
      '회사는 개인정보 보호를 위하여 개인정보 처리방침을 수립하고 이를 공개합니다.',
      '회사는 회원의 문의와 불만을 신속하게 처리하며, 처리에 시간이 필요한 경우 그 사유와 일정을 안내합니다.',
      '회사는 서비스 제공과 관련하여 알게 된 회원의 정보를 본인의 동의 없이 제3자에게 제공하지 않습니다. 다만 법령에 따른 요청이 있는 경우는 예외로 합니다.'
    ]);

    A('회원의 의무', [
      '회원은 다음 각 호의 행위를 하여서는 안 됩니다.'
    ], [
      '타인의 정보를 도용하거나 허위 정보를 등록하는 행위',
      '회사의 서비스 또는 콘텐츠를 무단으로 복제·배포·판매·재판매하는 행위',
      '서비스의 운영을 방해하거나 서버·네트워크에 과도한 부하를 주는 행위',
      '자동화된 수단으로 서비스에 접속하거나 데이터를 대량으로 수집하는 행위',
      '타인의 명예를 훼손하거나 불법 정보를 유포하는 행위',
      '결제 정보를 도용하거나 부정한 방법으로 유료 서비스를 이용하는 행위',
      '기타 관련 법령과 이 약관에 위반되는 행위'
    ]);

    var offerScope = kind === 'delivery'
      ? '재화의 판매·배송, 주문·결제, 교환·환불, 고객 상담'
      : (kind === 'digital'
        ? '콘텐츠의 제공(다운로드·수강), 결제, 고객 상담'
        : (kind === 'subscription'
          ? '서비스의 제공과 계정 관리, 결제, 고객 상담'
          : '매장 서비스의 제공, 예약 접수, 고객 상담'));
    var offerParas = [c.self + '는 다음의 서비스를 제공합니다: ' + c.service + '의 운영 및 이용, ' + offerScope + '.'];
    var offerItems = [
      '서비스는 연중무휴 1일 24시간 제공을 원칙으로 합니다. 다만, 시스템 점검, 교체, 장애 복구, 통신 장애 등 부득이한 경우 일시 중단될 수 있습니다.',
      '서비스 점검으로 이용이 제한되는 경우 사전에 공지하며, 불가피하게 사전 공지가 어려운 경우 사후에 안내합니다.',
      '일부 서비스는 회원의 브라우저·기기 환경에 따라 제한될 수 있습니다.'
    ];
    if (kind === 'delivery') offerItems.push('재화의 배송, 교환, 환불에 관한 사항은 「교환·환불·배송 규정」에 따릅니다.');
    if (kind === 'subscription') offerItems.push('유료 서비스의 이용 기간과 제공 범위는 요금제 안내 화면에 표시된 내용에 따릅니다.');
    if (kind === 'digital') offerItems.push('콘텐츠의 이용 기간, 다운로드 가능 횟수와 유효기간은 상품 상세 화면에 표시된 내용에 따릅니다.');
    if (kind === 'reservation') offerItems.push('예약의 확정·변경·취소는 매장의 예약 규정에 따르며, 예약 시간에 방문하지 않는 경우(노쇼) 예약이 취소될 수 있습니다.');
    A('서비스의 제공 및 이용', offerParas, offerItems);

    A('서비스의 변경 및 중단', [
      '회사는 서비스의 내용, 운영 방식, 제공 시간 등을 변경할 수 있으며, 중요한 변경이 있는 경우 사전에 공지합니다.'
    ], [
      '회사는 다음 각 호에 해당하는 경우 서비스의 전부 또는 일부를 일시적 또는 영구적으로 중단할 수 있습니다: 설비의 보수·점검, 천재지변 또는 국가 비상사태, 전기통신사업자의 서비스 중단, 영업 양도·폐업 등 경영상의 사유.',
      '무료로 제공되는 서비스의 변경·중단으로 회원에게 손해가 발생한 경우, 회사는 고의 또는 중대한 과실이 없는 한 배상하지 않습니다.',
      '서비스가 종료되는 경우 회사는 종료일 30일 전까지 공지하며, 회원이 보관 중인 자료를 내려받을 수 있는 방법을 안내합니다.'
    ]);

    A('이용 제한 및 이용계약의 해지', [
      '회원은 언제든지 서비스 화면을 통하여 이용계약을 해지(탈퇴)할 수 있습니다.'
    ], [
      '회사는 회원이 이 약관 또는 관련 법령을 위반한 경우 경고, 일시 정지, 영구 이용 정지의 순서로 이용을 제한할 수 있습니다. 다만 위반의 정도가 중대하거나 반복되는 경우 즉시 이용계약을 해지할 수 있습니다.',
      '회사가 이용계약을 해지하는 경우 회원에게 그 사유와 일자를 통지하며, 회원은 통지일로부터 7일 이내에 이의를 제기할 수 있습니다.',
      '회원 탈퇴 시 회원이 작성한 게시물은 삭제되며, 법령 또는 개인정보 처리방침에 따라 보존이 필요한 정보는 해당 기간 동안 분리 보관합니다.',
      '유료 서비스를 이용 중인 회원이 탈퇴하는 경우 남은 기간에 대한 환불은 「교환·환불·배송 규정」에 따릅니다.'
    ]);

    if (paid) {
      var payParas = [
        '유료 서비스의 이용 요금과 결제 방법은 서비스 화면에 표시된 내용에 따릅니다.'
      ];
      var payItems = [
        '회원은 회사가 정한 결제 수단(신용카드, 계좌이체, 간편결제 등)으로 요금을 결제합니다.',
        '요금을 기한 내에 결제하지 않은 경우 서비스 이용이 제한될 수 있습니다.',
        '회사는 요금을 변경할 수 있으며, 변경된 요금은 적용일자 30일 전에 공지하고 적용일 이후 시작되는 이용 기간부터 적용합니다.',
        '회원이 요청하는 경우 세금계산서 또는 현금영수증을 발행합니다.'
      ];
      if (s.terms.autoRenew) {
        payItems.push('정기 결제(구독) 상품은 회원이 해지하지 않는 한 이용 기간이 끝난 날에 자동으로 갱신되며, 갱신일 전까지 해지할 수 있습니다.');
        payItems.push('자동 결제가 이루어진 경우 회사는 결제 사실과 금액을 이메일 또는 서비스 화면으로 안내합니다.');
      }
      A('유료 서비스 및 결제', payParas, payItems);

      var refundItems = [
        kind === 'delivery'
          ? '재화의 청약철회·교환·환불은 「교환·환불·배송 규정」에서 정한 바에 따릅니다.'
          : '회원은 유료 서비스를 결제한 날로부터 7일 이내에 청약철회를 할 수 있습니다. 다만 이미 서비스를 이용하였거나 콘텐츠를 열람한 경우에는 「교환·환불·배송 규정」에서 정한 범위에서 청약철회가 제한됩니다.',
        '회사의 귀책 사유로 서비스를 이용하지 못한 경우 회사는 이용하지 못한 기간에 해당하는 금액을 환불합니다.',
        '환불은 결제 수단과 동일한 방법으로, 환불 사유가 확정된 날로부터 3영업일 이내에 처리합니다.',
        '자세한 교환·환불·배송 기준은 「교환·환불·배송 규정」에 따릅니다.'
      ];
      A('청약철회 및 환불', ['유료 서비스의 청약철회와 환불은 다음 각 호에 따릅니다.'], refundItems);
    }

    var contentTitle = kind === 'delivery' ? '게시물(후기)의 저작권 및 관리' : '게시물 및 콘텐츠의 저작권';
    var contentItems = [
      '회원이 서비스 내에 게시한 게시물의 저작권은 회원에게 귀속됩니다.',
      '회원은 ' + c.self + '에 대하여 게시물을 서비스 운영, 홍보, 검색 결과 노출 등에 필요한 범위에서 사용할 수 있도록 허락합니다.',
      '회사는 게시물이 관련 법령이나 이 약관에 위반된다고 판단하는 경우 사전 통지 후 해당 게시물을 삭제하거나 비공개로 전환할 수 있습니다. 다만 긴급한 경우 사후에 통지할 수 있습니다.'
    ];
    if (kind === 'delivery') contentItems.push('회원이 작성한 상품 후기는 다른 이용자에게 공개되며, 회원은 언제든지 삭제를 요청할 수 있습니다.');
    if (kind === 'digital') contentItems.push('회원은 제공받은 콘텐츠를 제3자에게 판매·배포·공유하거나, 이를 편집·재가공하여 배포할 수 없습니다.');
    if (kind === 'reservation') contentItems.push('예약 후 작성한 후기는 매장 운영 개선 목적으로 활용될 수 있으며, 회원은 삭제를 요청할 수 있습니다.');
    A(contentTitle, ['서비스 내 게시물의 권리와 관리에 관한 사항은 다음과 같습니다.'], contentItems);

    A('지식재산권', [
      c.self + '가 제작·제공하는 서비스, 디자인, 문구, 이미지, 콘텐츠에 대한 저작권과 지식재산권은 ' + c.self + ' 또는 정당한 권리자에게 귀속됩니다.',
      '회원은 ' + c.self + '의 사전 승낙 없이 서비스의 전부 또는 일부를 복제, 배포, 수정, 재판매하거나 상업적으로 이용할 수 없습니다.'
    ]);

    A('개인정보 보호', [
      c.self + '는 회원의 개인정보를 소중하게 생각하며, 「개인정보 보호법」 등 관련 법령에 따라 개인정보를 처리합니다.',
      '개인정보의 수집 항목, 이용 목적, 보유 기간, 제3자 제공 및 위탁에 관한 자세한 내용은 서비스에 공개된 「개인정보처리방침」에 따릅니다.'
    ]);

    A('손해배상', [
      c.self + ' 또는 회원이 이 약관을 위반하여 상대방에게 손해를 입힌 경우 그 손해를 배상할 책임이 있습니다.',
      '회원이 서비스를 이용하면서 제3자에게 손해를 입힌 경우 회원이 그 책임을 부담하며, ' + c.self + '는 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다.'
    ]);

    A('면책', [
      c.self + '는 다음 각 호의 사유로 서비스를 제공하지 못한 경우 책임을 지지 않습니다.'
    ], [
      '천재지변, 전쟁, 화재, 정전 등 불가항력적인 사유',
      '통신사업자의 회선 장애, 서버 호스팅 업체의 장애 등 ' + c.self + '의 통제를 벗어난 사유',
      '회원의 귀책 사유로 인한 서비스 이용 장애 (기기·네트워크 환경, 비밀번호 관리 소홀 등)',
      '회원이 서비스 화면에 표시된 주의 사항을 지키지 않아 발생한 손해'
    ]);
    blocks.push(p(c.self + '는 회원이 게시한 정보의 정확성·신뢰성에 대하여 보증하지 않으며, 회원 상호 간 또는 회원과 제3자 간에 발생한 분쟁에 개입하지 않습니다. 다만 ' + c.self + '의 고의 또는 중대한 과실이 있는 경우에는 그러하지 않습니다.'));

    A('통지', [
      '회사가 회원에게 통지하는 경우 회원이 등록한 이메일 주소, 휴대전화번호, 서비스 내 알림 또는 공지사항 게시의 방법으로 합니다.',
      '회원 전체에게 통지하는 경우 7일 이상 서비스 화면에 게시하거나 팝업으로 안내함으로써 개별 통지에 갈음할 수 있습니다.'
    ]);

    A('준거법 및 재판관할', [
      '이 약관은 대한민국 법률에 따라 규율되고 해석됩니다.',
      '회사와 회원 간에 분쟁이 발생한 경우 상호 협의로 해결하며, 협의가 이루어지지 않는 경우 「민사소송법」에 따른 관할 법원에 제소합니다.'
    ]);

    blocks.push({ t: 'bylaw', text: '이 약관은 ' + c.dateKo + '부터 시행합니다.' });

    return {
      id: 'terms',
      name: DOC_TYPES.terms.name,
      title: DOC_TYPES.terms.name,
      ctx: { name: c.name, dateKo: c.dateKo, service: c.service, site: c.site },
      latin: DOC_TYPES.terms.latin,
      meta: [['시행일', c.dateKo], ['버전', '1.0'], ['대상 서비스', c.service]],
      lead: lead,
      blocks: blocks
    };
  }

  /* ==================================================== 교환·환불·배송 규정 */

  function buildCommerce(state) {
    var c = ctx(state);
    var s = c.s;
    var blocks = [];
    var A = clauseFactory(blocks);
    var kind = c.preset.kind;
    var cm = s.commerce;

    var lead = '이 규정은 ' + c.name + '(이하 "' + c.self + '"라 한다)가 ' + c.service + '에서 재화 또는 서비스를 판매·제공함에 있어 「전자상거래 등에서의 소비자보호에 관한 법률」 제13조, 제17조 및 제18조에 따라 배송·청약철회·교환·환불 기준을 안내하기 위하여 마련되었습니다.';

    /* 제1조 사업자 정보 */
    var bizRows = [
      ['상호', c.biz.name || '(미입력)'],
      ['대표자', c.biz.owner || '(미입력)'],
      ['사업자등록번호', c.biz.bizNo || '(미입력)'],
      ['통신판매업 신고번호', c.biz.mailOrder || '(미입력)'],
      ['사업장 주소', c.biz.addr || '(미입력)'],
      ['고객센터 연락처', c.biz.phone || '(미입력)'],
      ['이메일', c.biz.email || '(미입력)']
    ];
    if (c.site) bizRows.push(['웹사이트', c.site]);
    var art1 = A('사업자 정보', [
      '「전자상거래 등에서의 소비자보호에 관한 법률」 제13조 제2항에 따라 다음과 같이 사업자 정보를 표시합니다.'
    ]);
    art1.table = table('사업자 정보', ['항목', '내용'], bizRows);

    /* 제2조 배송·제공 방법 */
    if (kind === 'delivery') {
      var dItems = [
        '배송 방법: ' + cm.delivery,
        '배송 기간: 결제 확인일로부터 ' + cm.days + ' 이내 (주말·공휴일 제외)',
        '배송 비용: ' + (cm.fee || '무료')
      ];
      if (cm.freeOver) dItems.push('무료 배송 기준: ' + cm.freeOver + ' 이상 구매 시');
      dItems.push('도서·산간 지역은 추가 배송비가 발생할 수 있으며, 결제 전에 안내합니다.');
      dItems.push('배송 조회: 주문 내역 화면 또는 운송장 번호로 조회할 수 있습니다.');
      A('배송', [
        '재화의 배송은 다음 각 호에 따릅니다. 천재지변, 택배사 사정 등으로 배송이 지연되는 경우 지체 없이 안내합니다.'
      ], dItems);
    } else if (kind === 'digital') {
      A('콘텐츠의 제공 방법', [
        '이 서비스는 배송이 이루어지지 않는 무형의 디지털 콘텐츠입니다. 결제가 완료되면 다음의 방법으로 콘텐츠를 제공합니다.'
      ], [
        '제공 방법: 마이페이지의 다운로드 링크 또는 결제 시 입력한 이메일로 전송되는 링크',
        '제공 시점: 결제 완료 즉시 (시스템 사정으로 지연되는 경우 24시간 이내)',
        '다운로드 링크의 유효기간은 제공일로부터 30일이며, 기간 내 재다운로드가 가능합니다.',
        '수강형 콘텐츠의 수강 기간은 상품 상세 화면에 표시된 기간에 따릅니다.',
        '기술적 문제로 콘텐츠를 이용하지 못한 경우 재제공 또는 환불로 처리합니다.'
      ]);
    } else if (kind === 'subscription') {
      A('서비스의 제공 방법', [
        '이 서비스는 배송이 이루어지지 않는 온라인 서비스입니다. 회원 가입 또는 결제가 완료되면 다음의 방법으로 이용할 수 있습니다.'
      ], [
        '제공 방법: 웹 브라우저를 통한 로그인 (별도의 설치가 필요하지 않습니다)',
        '제공 시점: 결제 완료 즉시 이용 가능하며, 계정 안내는 가입한 이메일로 발송됩니다.',
        '이용 기간: 결제한 요금제의 기간 동안 이용할 수 있으며, 기간 종료 후에는 무료 범위로 전환되거나 이용이 제한됩니다.'
      ]);
    } else {
      A('이용 방법 및 예약', [
        '이 서비스는 매장 방문을 통하여 이용하며, 별도의 배송이 이루어지지 않습니다.'
      ], [
        '예약 방법: 전화, 온라인 예약 화면 또는 메신저로 예약할 수 있습니다.',
        '예약 확정: 예약 가능 여부를 확인한 후 문자 또는 유선으로 확정 안내를 드립니다.',
        '예약 변경·취소: 방문일 1일 전까지 무료로 변경·취소할 수 있으며, 이후 취소 또는 방문하지 않는 경우(노쇼)에는 다음 예약이 제한될 수 있습니다.',
        '현장 결제 또는 예약금 결제가 가능하며, 예약금은 방문 시 이용 금액에서 차감됩니다.'
      ]);
    }

    /* 제3조 청약철회 */
    var days = cm.withdrawDays;
    var firstItem = kind === 'delivery' || kind === 'reservation'
      ? '재화를 공급받은 날부터 ' + days + '일 이내'
      : (kind === 'digital'
        ? '콘텐츠의 제공이 시작된 날(다운로드 링크를 받은 날)부터 ' + days + '일 이내'
        : '유료 서비스의 이용이 시작된 날부터 ' + days + '일 이내');
    var secondItem = kind === 'delivery' || kind === 'reservation'
      ? '재화의 공급이 늦게 이루어진 경우에는 재화를 공급받은 날부터 ' + days + '일 이내'
      : '서비스의 제공이 늦게 이루어진 경우에는 제공받은 날부터 ' + days + '일 이내';
    A('청약철회', [
      '소비자는 다음 각 호의 기간 내에 청약철회를 할 수 있습니다. 「전자상거래 등에서의 소비자보호에 관한 법률」 제17조에 따른 법정 기간(7일)보다 짧게 정할 수 없습니다.'
    ], [
      firstItem,
      secondItem,
      '계약 내용에 관한 서면을 받은 날부터 ' + days + '일 이내 (그 서면을 받은 때보다 재화 등의 공급이 늦게 이루어진 경우에는 공급받은 날부터 ' + days + '일 이내)',
      '청약철회는 전화, 이메일, 서비스 내 문의 등으로 의사를 표시하면 되며, 별도의 양식은 필요하지 않습니다.'
    ]);
    if (kind === 'delivery' || kind === 'reservation') {
      blocks.push(p('소비자는 청약철회의 의사를 표시한 후 3영업일 이내에 재화를 반환하여야 하며, ' + c.self + '는 반환된 재화를 확인한 날로부터 3영업일 이내에 환급합니다.'));
    } else {
      blocks.push(p('청약철회 의사를 확인한 날로부터 3영업일 이내에 대금을 환급합니다. 환급 방법과 공제 내역은 제6조에서 정한 바에 따릅니다.'));
    }

    /* 제4조 청약철회 제한 */
    var limitItems = [];
    if (kind === 'delivery' || kind === 'reservation') {
      limitItems = [
        '소비자의 사용 또는 일부 소비로 재화 등의 가치가 현저히 감소한 경우',
        '시간이 지나 다시 판매하기 곤란할 정도로 재화 등의 가치가 현저히 감소한 경우',
        '복제가 가능한 재화 등의 포장을 훼손한 경우',
        '주문에 따라 개별적으로 생산되는 재화 등으로서 사전에 청약철회 제한을 고지하고 동의를 받은 경우'
      ];
    } else if (kind === 'digital') {
      if (cm.digitalNoRefund) {
        limitItems.push('디지털 콘텐츠의 제공이 시작된 경우 (다운로드 또는 열람을 시작한 때). 다만 단순히 콘텐츠를 내려받은 사실만으로는 제한되지 않으며, 제공이 시작된 후에는 환불이 제한됩니다.');
      }
      limitItems.push('주문에 따라 개별적으로 제작되는 콘텐츠로서 사전에 청약철회 제한을 고지하고 동의를 받은 경우');
      limitItems.push('콘텐츠를 복제·배포하거나 부정한 방법으로 이용한 경우');
    } else {
      limitItems.push('유료 서비스를 이미 상당 부분 이용하여 회수가 곤란한 경우');
      limitItems.push('회원이 약관을 위반하여 이용이 제한·해지된 경우');
    }
    limitItems.push('기타 관련 법령에서 청약철회가 제한되는 경우');
    A('청약철회의 제한', [
      '다음 각 호의 어느 하나에 해당하는 경우에는 청약철회가 제한됩니다. 이 경우 ' + c.self + '는 청약철회가 제한되는 사실을 소비자가 쉽게 알 수 있도록 표시하고, 구매 전에 확인할 수 있도록 합니다.'
    ], limitItems);
    if (kind === 'digital' && cm.digitalNoRefund) {
      blocks.push(p('디지털 콘텐츠의 청약철회 제한은 상품 상세 화면에 표시되며, 소비자가 구매 전에 이를 확인한 경우에 한하여 적용됩니다. 시험 사용이 가능한 경우에는 시험 사용을 제공한 후 제한할 수 있습니다.'));
    }

    /* 제5조 교환·반품 */
    if (kind === 'delivery') {
      A('교환 및 반품', [
        '다음 각 호의 사유에 해당하는 경우 교환 또는 반품이 가능합니다.'
      ], [
        '배송된 재화가 주문한 내용과 다르거나 표시·광고된 내용과 다른 경우',
        '재화가 파손되거나 오염되어 정상적으로 사용할 수 없는 경우',
        '단순 변심에 의한 교환·반품은 재화를 받은 날부터 ' + days + '일 이내에 신청할 수 있습니다.',
        '교환·반품 신청 방법: 고객센터(' + c.contact + ') 또는 주문 내역 화면의 교환·반품 신청',
        '반품 비용: 단순 변심의 경우 ' + (cm.returnFee || '왕복 배송비') + '를 소비자가 부담하며, 재화의 하자·오배송의 경우 ' + c.self + '가 부담합니다.',
        '교환·반품 시 상품의 포장과 구성품을 함께 보내 주셔야 하며, 사용 흔적이 있는 경우 교환이 제한될 수 있습니다.'
      ]);
      blocks.push(p('교환·반품이 접수되면 ' + c.self + '는 재화를 회수한 후 상태를 확인하여 교환 또는 환불 절차를 진행하며, 처리 결과를 문자 또는 이메일로 안내합니다.'));
    } else if (kind === 'digital') {
      A('교환 및 환불', [
        '디지털 콘텐츠의 특성상 배송 및 교환이 이루어지지 않으며, 환불은 다음 각 호에 따릅니다.'
      ], [
        '콘텐츠를 내려받지 않았거나 열람하지 않은 경우: 결제일로부터 ' + days + '일 이내 전액 환불',
        '콘텐츠의 내용이 표시·광고와 다르거나 정상적으로 이용할 수 없는 경우: 수정 제공 또는 전액 환불',
        cm.digitalNoRefund ? '콘텐츠를 열람한 후 단순 변심에 의한 환불은 제한됩니다. (위 청약철회의 제한 참조)' : '콘텐츠를 열람한 후 단순 변심에 의한 환불은 회사의 환불 정책에 따라 처리합니다.',
        '환불 요청 방법: 고객센터(' + c.contact + ')로 주문 정보와 사유를 보내 주세요.'
      ]);
    } else if (kind === 'subscription') {
      A('교환 및 환불', [
        '온라인 서비스의 특성상 교환이 이루어지지 않으며, 환불은 다음 각 호에 따릅니다.'
      ], [
        '결제일로부터 ' + days + '일 이내이고 유료 기능을 사용하지 않은 경우: 전액 환불',
        '결제일로부터 ' + days + '일이 지났거나 유료 기능을 사용한 경우: 이용하지 않은 남은 기간에 해당하는 금액을 일할 계산하여 환불',
        '회사의 귀책 사유로 서비스를 이용하지 못한 경우: 이용하지 못한 기간에 해당하는 금액 환불',
        '자동 갱신된 구독의 경우: 갱신일로부터 ' + days + '일 이내이고 갱신된 기간에 유료 기능을 사용하지 않았다면 전액 환불',
        '환불 요청 방법: 고객센터(' + c.contact + ') 또는 서비스 내 문의'
      ]);
    } else {
      A('교환 및 환불', [
        '매장에서 제공한 재화·서비스의 교환 및 환불은 다음 각 호에 따릅니다.'
      ], [
        '재화에 하자가 있거나 주문과 다른 경우: 수령일로부터 ' + days + '일 이내 교환 또는 환불',
        '단순 변심에 의한 교환·환불: 수령일로부터 ' + days + '일 이내, 영수증을 지참한 경우에 한함 (사용 흔적이 없는 경우)',
        '예약 서비스의 취소: 방문일 1일 전까지 무료 취소, 이후 취소 또는 노쇼의 경우 예약금이 환불되지 않을 수 있습니다.',
        '환불은 결제 수단과 동일한 방법으로 처리되며, 카드 결제의 경우 카드사 사정에 따라 3~7영업일이 걸릴 수 있습니다.'
      ]);
    }

    /* 제6조 환급 */
    A('환급', [
      c.self + '는 청약철회 또는 교환·환불 요청을 받은 날로부터 3영업일 이내에 대금을 환급합니다.'
    ], [
      '환급은 결제에 사용한 수단과 동일한 방법으로 합니다. 다만 소비자가 동의하는 경우 다른 방법으로 환급할 수 있습니다.',
      '소비자가 신용카드로 결제한 경우 카드사의 취소 절차에 따라 처리되며, 카드사 사정에 따라 환급 시점이 달라질 수 있습니다.',
      (kind === 'delivery' || kind === 'reservation' ? '반품 비용 등' : '위약금 등') + ' 소비자가 부담하여야 하는 비용은 환급 금액에서 공제할 수 있으며, 공제 내역을 사전에 안내합니다.',
      '환급이 지연되는 경우 그 사유와 예정일을 소비자에게 안내합니다.'
    ]);

    /* 제7조 품질보증·분쟁 */
    A('품질보증 및 A/S', [
      '재화 또는 서비스의 하자에 대한 보증 기간과 A/S 기준은 관련 법령 및 「소비자분쟁해결기준」(공정거래위원회 고시)에 따릅니다.',
      'A/S 요청은 고객센터(' + c.contact + ')로 접수할 수 있으며, 접수 후 처리 일정을 안내합니다.'
    ]);

    A('분쟁의 해결', [
      '이 규정과 관련하여 분쟁이 발생한 경우 ' + c.self + '와 소비자는 상호 협의로 해결합니다.',
      '협의가 이루어지지 않는 경우 소비자는 한국소비자원(1372), 소비자분쟁조정위원회, 공정거래위원회 등에 도움을 요청할 수 있습니다.',
      '이 규정은 대한민국 법률에 따라 해석됩니다.'
    ]);

    blocks.push({ t: 'bylaw', text: '이 규정은 ' + c.dateKo + '부터 시행합니다.' });

    return {
      id: 'commerce',
      name: DOC_TYPES.commerce.name,
      title: DOC_TYPES.commerce.name,
      ctx: { name: c.name, dateKo: c.dateKo, service: c.service, site: c.site },
      latin: DOC_TYPES.commerce.latin,
      meta: [['시행일', c.dateKo], ['버전', '1.0'], ['대상 서비스', c.service]],
      lead: lead,
      blocks: blocks
    };
  }

  /* ================================================================== 빌드 */

  function buildDocs(state) {
    var s = normalizeState(state);
    var out = { privacy: null, terms: null, commerce: null };
    if (s.docs.privacy) out.privacy = buildPrivacy(s);
    if (s.docs.terms) out.terms = buildTerms(s);
    if (s.docs.commerce) out.commerce = buildCommerce(s);
    return out;
  }

  function activeDocs(state) {
    var docs = buildDocs(state);
    var list = [];
    for (var i = 0; i < DOC_LIST.length; i += 1) {
      var d = docs[DOC_LIST[i]];
      if (d) list.push(d);
    }
    return list;
  }

  function docStats(doc) {
    var articles = 0;
    var chars = 0;
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') {
        articles += 1;
        chars += b.title.length;
        for (var j = 0; j < b.paras.length; j += 1) chars += b.paras[j].length;
        for (var k = 0; k < b.items.length; k += 1) chars += b.items[k].length;
        if (b.table) {
          for (var r = 0; r < b.table.rows.length; r += 1) chars += b.table.rows[r].join('').length;
        }
      } else if (b.t === 'p') {
        chars += b.text.length;
      } else if (b.t === 'bylaw') {
        chars += b.text.length;
      } else if (b.t === 'table') {
        for (var r2 = 0; r2 < b.rows.length; r2 += 1) chars += b.rows[r2].join('').length;
      }
    }
    chars += (doc.lead || '').length;
    return { articles: articles, chars: chars };
  }

  /* ================================================================ 렌더러 */

  function allTables(doc) {
    var list = [];
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'table') list.push(b);
      if (b.t === 'art' && b.table) list.push(b.table);
    }
    return list;
  }

  function metaLine(doc) {
    var parts = [];
    for (var i = 0; i < doc.meta.length; i += 1) parts.push(doc.meta[i][0] + ' ' + doc.meta[i][1]);
    return parts.join(' · ');
  }

  /** 문서를 만들 때의 상호·시행일을 기억해 두고, 상태가 없어도 같은 머리말로 렌더링한다. */
  function docBrief(doc, state) {
    if (state && state.biz && state.biz.name) {
      var s = normalizeState(state);
      return { name: s.biz.name, dateKo: formatDateKo(s.date), service: s.biz.service || s.biz.name, site: s.biz.site || '' };
    }
    return doc.ctx || { name: '', dateKo: '', service: '', site: '' };
  }

  function footLines(doc, state) {
    var brief = docBrief(doc, state);
    return [
      '본 문서는 ' + (brief.dateKo || formatDateKo(todayISO())) + '에 약관한장(무료 생성기)으로 만든 초안입니다. ' + NO_STORE,
      DISCLAIMER
    ];
  }

  /* ------------------------------------------------------------ 일반 텍스트 */

  function renderText(doc, state) {
    var lines = [];
    var brief = docBrief(doc, state);
    lines.push(doc.title);
    lines.push(brief.name);
    lines.push('시행일: ' + brief.dateKo);
    lines.push('');
    if (doc.lead) { lines.push(doc.lead); lines.push(''); }
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') {
        lines.push(b.no + ' (' + b.title + ')');
        for (var j = 0; j < b.paras.length; j += 1) lines.push('  ' + b.paras[j]);
        for (var k = 0; k < b.items.length; k += 1) lines.push('  ' + (k + 1) + '. ' + b.items[k]);
        if (b.table) pushTextTable(lines, b.table);
        lines.push('');
      } else if (b.t === 'p') {
        lines.push('  ' + b.text);
        lines.push('');
      } else if (b.t === 'table') {
        pushTextTable(lines, b);
        lines.push('');
      } else if (b.t === 'bylaw') {
        lines.push('부칙');
        lines.push('  ' + b.text);
        lines.push('');
      }
    }
    lines.push('―');
    var foot = footLines(doc, state);
    for (var f = 0; f < foot.length; f += 1) lines.push(foot[f]);
    return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function pushTextTable(lines, table) {
    if (table.caption) lines.push('  [' + table.caption + ']');
    lines.push('  | ' + table.head.join(' | ') + ' |');
    for (var r = 0; r < table.rows.length; r += 1) lines.push('  | ' + table.rows[r].join(' | ') + ' |');
  }

  /* -------------------------------------------------------------- 마크다운 */

  function mdCell(v) {
    return String(v === null || v === undefined ? '' : v).replace(/\|/g, '\\|').replace(/\n+/g, ' ');
  }

  function renderMarkdown(doc, state) {
    var brief = docBrief(doc, state);
    var out = [];
    out.push('# ' + doc.title);
    out.push('');
    out.push('**' + brief.name + '** · ' + metaLine(doc));
    out.push('');
    if (doc.lead) { out.push('> ' + doc.lead); out.push(''); }
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') {
        out.push('## ' + b.no + ' (' + b.title + ')');
        out.push('');
        for (var j = 0; j < b.paras.length; j += 1) { out.push(b.paras[j]); out.push(''); }
        for (var k = 0; k < b.items.length; k += 1) out.push((k + 1) + '. ' + b.items[k]);
        if (b.items.length) out.push('');
        if (b.table) { pushMdTable(out, b.table); out.push(''); }
      } else if (b.t === 'p') {
        out.push(b.text);
        out.push('');
      } else if (b.t === 'table') {
        pushMdTable(out, b);
        out.push('');
      } else if (b.t === 'bylaw') {
        out.push('### 부칙');
        out.push('');
        out.push(b.text);
        out.push('');
      }
    }
    out.push('---');
    out.push('');
    var foot = footLines(doc, state);
    for (var f = 0; f < foot.length; f += 1) { out.push('*' + foot[f] + '*'); out.push(''); }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
  }

  function pushMdTable(out, table) {
    if (table.caption) { out.push('**' + table.caption + '**'); out.push(''); }
    out.push('| ' + table.head.map(mdCell).join(' | ') + ' |');
    out.push('| ' + table.head.map(function () { return '---'; }).join(' | ') + ' |');
    for (var r = 0; r < table.rows.length; r += 1) out.push('| ' + table.rows[r].map(mdCell).join(' | ') + ' |');
  }

  /* -------------------------------------------------------------- HTML 조각 */

  var EMBED_CSS = [
    '.ykw-doc{--ykw-ink:#1b1f2a;--ykw-soft:#4a5162;--ykw-line:#d9dde5;--ykw-accent:#1d3f8f;font-family:"Pretendard Variable",Pretendard,-apple-system,"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR",sans-serif;color:var(--ykw-ink);line-height:1.75;font-size:15px;letter-spacing:-.01em;word-break:keep-all;max-width:820px;margin:0 auto;}',
    '.ykw-doc *{box-sizing:border-box;}',
    '.ykw-doc .ykw-head{border-bottom:2px solid var(--ykw-ink);padding-bottom:14px;margin-bottom:22px;}',
    '.ykw-doc .ykw-brand{margin:0 0 6px;font-size:12.5px;font-weight:700;letter-spacing:.08em;color:var(--ykw-accent);}',
    '.ykw-doc .ykw-title{margin:0;font-size:30px;line-height:1.25;letter-spacing:-.04em;font-family:"Noto Serif KR","Nanum Myeongjo",serif;}',
    '.ykw-doc .ykw-meta{margin:8px 0 0;font-size:12.5px;color:#7b8290;}',
    '.ykw-doc .ykw-lead{margin:0 0 22px;padding:14px 16px;background:#f6f8fc;border-left:3px solid var(--ykw-accent);font-size:14.5px;color:var(--ykw-soft);}',
    '.ykw-doc .ykw-art{margin:0 0 18px;}',
    '.ykw-doc .ykw-art h2{margin:22px 0 8px;font-size:16.5px;line-height:1.45;letter-spacing:-.02em;}',
    '.ykw-doc .ykw-no{color:var(--ykw-accent);margin-right:6px;}',
    '.ykw-doc p{margin:0 0 8px;font-size:14.5px;color:#2b3140;}',
    '.ykw-doc ol,.ykw-doc ul{margin:6px 0 10px;padding-left:22px;}',
    '.ykw-doc li{margin:0 0 5px;font-size:14.5px;color:#2b3140;}',
    '.ykw-doc table{width:100%;border-collapse:collapse;margin:10px 0 14px;font-size:13.5px;}',
    '.ykw-doc caption{caption-side:top;text-align:left;font-size:12px;color:#7b8290;padding-bottom:6px;}',
    '.ykw-doc th,.ykw-doc td{border:1px solid var(--ykw-line);padding:8px 10px;text-align:left;vertical-align:top;}',
    '.ykw-doc th{background:#eef2fb;font-weight:700;color:#2a3242;white-space:nowrap;}',
    '.ykw-doc .ykw-bylaw{margin:22px 0 0;padding-top:14px;border-top:1px dashed var(--ykw-line);}',
    '.ykw-doc .ykw-bylaw h3{margin:0 0 6px;font-size:14px;color:var(--ykw-soft);}',
    '.ykw-doc .ykw-foot{margin-top:26px;padding-top:14px;border-top:1px solid var(--ykw-line);}',
    '.ykw-doc .ykw-disclaimer{margin:0 0 6px;font-size:11.5px;line-height:1.65;color:#8a5a00;background:#fdf6e6;border:1px solid #f0dfb8;border-radius:6px;padding:10px 12px;}',
    '.ykw-doc .ykw-gen{margin:0;font-size:11px;color:#8a90a0;}',
    '.ykw-doc .ykw-banner{margin:0 0 18px;padding:8px 12px;border:1px dashed #e0c48a;border-radius:6px;background:#fffdf6;font-size:11.5px;color:#8a5a00;}'
  ].join('\n');

  function renderArticleHtml(b) {
    var out = [];
    out.push('<section class="ykw-art">');
    out.push('<h2><span class="ykw-no">' + escapeHtml(b.no) + '</span>' + escapeHtml(b.title) + '</h2>');
    for (var i = 0; i < b.paras.length; i += 1) out.push('<p>' + escapeHtml(b.paras[i]) + '</p>');
    if (b.items.length) {
      out.push('<ol>');
      for (var j = 0; j < b.items.length; j += 1) out.push('<li>' + escapeHtml(b.items[j]) + '</li>');
      out.push('</ol>');
    }
    if (b.table) out.push(tableHtml(b.table));
    out.push('</section>');
    return out.join('\n');
  }

  function tableHtml(t) {
    var out = ['<table>'];
    if (t.caption) out.push('<caption>' + escapeHtml(t.caption) + '</caption>');
    out.push('<thead><tr>' + t.head.map(function (h) { return '<th scope="col">' + escapeHtml(h) + '</th>'; }).join('') + '</tr></thead>');
    out.push('<tbody>');
    for (var r = 0; r < t.rows.length; r += 1) {
      out.push('<tr>' + t.rows[r].map(function (cell) { return '<td>' + escapeHtml(cell) + '</td>'; }).join('') + '</tr>');
    }
    out.push('</tbody></table>');
    return out.join('');
  }

  /** 복사용 HTML 조각 — 스타일 포함, 외부 의존 없음 */
  function renderHtml(doc, state, options) {
    var opts = options || {};
    var brief = docBrief(doc, state);
    var out = [];
    out.push('<article class="ykw-doc" data-doc="' + escapeHtml(doc.id) + '">');
    out.push('<style>\n' + EMBED_CSS + '\n</style>');
    out.push('<div class="ykw-banner">참고용 초안입니다. 실제 적용 전 관련 법령과 업종별 특수 규정을 확인하세요.</div>');
    out.push('<header class="ykw-head">');
    out.push('<p class="ykw-brand">' + escapeHtml(brief.name) + '</p>');
    out.push('<h1 class="ykw-title">' + escapeHtml(doc.title) + '</h1>');
    out.push('<p class="ykw-meta">' + escapeHtml(metaLine(doc)) + '</p>');
    out.push('</header>');
    if (doc.lead) out.push('<p class="ykw-lead">' + escapeHtml(doc.lead) + '</p>');
    if (opts.sample) out.push('<p class="ykw-banner">예시 값으로 만든 미리보기입니다. 상호·연락처를 실제 정보로 바꾸면 사라집니다.</p>');
    for (var i = 0; i < doc.blocks.length; i += 1) {
      var b = doc.blocks[i];
      if (b.t === 'art') out.push(renderArticleHtml(b));
      else if (b.t === 'p') out.push('<p>' + escapeHtml(b.text) + '</p>');
      else if (b.t === 'table') out.push(tableHtml(b));
      else if (b.t === 'bylaw') out.push('<div class="ykw-bylaw"><h3>부칙</h3><p>' + escapeHtml(b.text) + '</p></div>');
    }
    var foot = footLines(doc, state);
    out.push('<footer class="ykw-foot">');
    out.push('<p class="ykw-disclaimer">' + escapeHtml(foot[1]) + '</p>');
    out.push('<p class="ykw-gen">' + escapeHtml(foot[0]) + '</p>');
    out.push('</footer>');
    out.push('</article>');
    return out.join('\n');
  }

  /** 단독 HTML 파일 — 그대로 열어 인쇄·PDF 저장 */
  function renderStandalone(doc, state) {
    var brief = docBrief(doc, state);
    var pageCss = [
      '@page{size:A4;margin:16mm 15mm;}',
      'html{-webkit-text-size-adjust:100%;}',
      'body{margin:0;padding:28px 16px 60px;background:#f4f5f9;}',
      '.ykw-wrap{background:#fff;max-width:820px;margin:0 auto;padding:38px 40px 34px;border-radius:6px;box-shadow:0 18px 50px -34px rgba(15,23,42,.5);}',
      '.ykw-pagebar{max-width:820px;margin:0 auto 12px;display:flex;justify-content:space-between;gap:12px;font-size:12px;color:#6b7385;font-family:system-ui,sans-serif;}',
      '.ykw-pagebar b{color:#1b1f2a;}',
      '@media print{body{background:#fff;padding:0;}.ykw-wrap{box-shadow:none;border-radius:0;padding:0;max-width:none;}.ykw-pagebar{display:none;}.ykw-doc{max-width:none;font-size:10.5pt;}.ykw-doc .ykw-art,.ykw-doc table,.ykw-doc .ykw-foot{break-inside:avoid;}a{color:inherit;text-decoration:none;}}',
      '@media (max-width:680px){body{padding:12px 8px 40px;}.ykw-wrap{padding:22px 18px;}.ykw-doc .ykw-title{font-size:23px;}.ykw-doc table{font-size:12px;display:block;overflow-x:auto;}.ykw-doc th,.ykw-doc td{padding:6px 7px;}}'
    ].join('\n');
    var foot = footLines(doc, state);
    var html = [
      '<!DOCTYPE html>',
      '<html lang="ko">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="robots" content="noindex, nofollow">',
      '<title>' + escapeHtml(doc.title) + ' — ' + escapeHtml(brief.name) + '</title>',
      '<meta name="description" content="' + escapeHtml(brief.name + ' ' + doc.title + ' (약관한장으로 만든 참고용 초안)') + '">',
      '<style>\n' + EMBED_CSS + '\n' + pageCss + '\n</style>',
      '</head>',
      '<body>',
      '<div class="ykw-pagebar"><span><b>' + escapeHtml(brief.name) + '</b> · ' + escapeHtml(doc.title) + '</span><span>' + escapeHtml(brief.dateKo) + ' 시행</span></div>',
      '<div class="ykw-wrap">',
      renderHtml(doc, state),
      '</div>',
      '</body>',
      '</html>',
      ''
    ].join('\n');
    return html;
  }

  /** 여러 문서를 한 파일로 (합본) */
  function renderStandaloneAll(docs, state) {
    var brief = docs.length ? docBrief(docs[0], state) : { name: '' };
    var pageCss = [
      '@page{size:A4;margin:16mm 15mm;}',
      'body{margin:0;padding:28px 16px 60px;background:#f4f5f9;}',
      '.ykw-wrap{background:#fff;max-width:820px;margin:0 auto;padding:38px 40px;border-radius:6px;}',
      '.ykw-doc{border-top:1px solid #e4e6ec;padding-top:26px;margin-top:26px;}',
      '.ykw-doc:first-of-type{border-top:0;padding-top:0;margin-top:0;}',
      '@media print{body{background:#fff;padding:0;}.ykw-wrap{box-shadow:none;padding:0;max-width:none;}.ykw-doc{break-before:page;page-break-before:always;border-top:0;padding-top:0;}.ykw-doc:first-of-type{break-before:auto;page-break-before:auto;}}'
    ].join('\n');
    var parts = [];
    for (var i = 0; i < docs.length; i += 1) parts.push(renderHtml(docs[i], state));
    return [
      '<!DOCTYPE html>',
      '<html lang="ko">',
      '<head>',
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      '<meta name="robots" content="noindex, nofollow">',
      '<title>' + escapeHtml(brief.name) + ' — 개인정보처리방침·이용약관·환불규정</title>',
      '<style>\n' + EMBED_CSS + '\n' + pageCss + '\n</style>',
      '</head>',
      '<body><div class="ykw-wrap">',
      parts.join('\n'),
      '</div></body>',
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

    if (!s.biz.name) err('biz.name', '상호(서비스명)를 입력하세요.');
    if (!s.biz.owner) err('biz.owner', '대표자명을 입력하세요.');
    if (!s.biz.email) err('biz.email', '고객센터 이메일을 입력하세요.');
    else if (!emailValid(s.biz.email)) err('biz.email', '이메일 형식이 올바르지 않습니다.');
    if (!s.biz.phone) err('biz.phone', '고객센터 연락처를 입력하세요.');
    else if (digitsOnly(s.biz.phone).length < 8) err('biz.phone', '연락처 자릿수를 확인하세요.');
    if (s.docs.privacy && !s.privacy.items.length) err('privacy.items', '개인정보 수집 항목을 1개 이상 선택하세요.');

    if (s.biz.bizNo && !bizNoValid(s.biz.bizNo)) warn('biz.bizNo', '사업자등록번호 검증 숫자가 맞지 않습니다. 다시 확인하세요.');
    if (!s.biz.bizNo) warn('biz.bizNo', '사업자등록번호는 전자상거래 표시사항입니다. 가능하면 적어 주세요.');
    if (s.preset !== 'offline' && !s.biz.mailOrder) warn('biz.mailOrder', '온라인 판매는 통신판매업 신고번호를 표시해야 합니다(전자상거래법 제13조).');
    if (!s.biz.addr) warn('biz.addr', '주소는 사업자 정보 표시사항입니다. 가능하면 적어 주세요.');

    for (var i = 0; i < PARTNERS.length; i += 1) {
      var pn = PARTNERS[i];
      var conf = s.privacy.partners[pn.id];
      if (conf && conf.on && !conf.company) warn('partner.' + pn.id, pn.label + ' 업체명을 입력하세요.');
    }
    if (hasItems(s, ['pay']) && !hasPartner(s, 'pg')) warn('partner.pg', '결제 정보를 수집한다면 결제대행(PG) 위탁을 함께 표시하는 것이 안전합니다.');
    if (s.preset === 'shop' && hasItems(s, ['addr']) && !hasPartner(s, 'courier')) warn('partner.courier', '배송지 주소를 수집한다면 택배사 위탁을 표시하세요.');

    if (s.docs.privacy && s.privacy.retention === 'legal' && s.privacy.items.indexOf('order') === -1) {
      info('privacy.retention', '법정 보존 기간은 주문·결제 기록에 적용됩니다. 주문 기록을 함께 선택하면 표가 더 정확해집니다.');
    }
    if (s.docs.commerce && s.preset === 'digital' && s.commerce.digitalNoRefund) {
      warn('commerce.digitalNoRefund', '디지털 콘텐츠 청약철회 제한은 구매 전에 고지해야 효력이 있습니다. 상품 상세에 같은 내용을 표시하세요.');
    }
    if (s.docs.commerce && s.commerce.withdrawDays < 7) {
      warn('commerce.withdrawDays', '청약철회 기간은 법정 7일보다 짧을 수 없습니다.');
    }
    if (s.docs.terms && s.terms.autoRenew && !s.terms.paid) {
      info('terms.autoRenew', '무료 서비스에는 자동 갱신 조항이 필요하지 않습니다.');
    }
    if (s.sample) info('sample', '예시 값이 들어 있습니다. 실제 사업자 정보로 바꾼 뒤 사용하세요.');
    return out;
  }

  function hasErrors(list) {
    for (var i = 0; i < list.length; i += 1) if (list[i].level === 'error') return true;
    return false;
  }

  /* ================================================================ 내보내기 */

  function fileName(doc, state) {
    var s = normalizeState(state || {});
    var name = (s.biz.name || '내사업').replace(/[\\/:*?"<>|\s]+/g, '');
    return '약관한장_' + doc.name.replace(/[\\/:*?"<>|\s]+/g, '') + '_' + name + '.html';
  }

  function allFileName(state) {
    var s = normalizeState(state || {});
    var name = (s.biz.name || '내사업').replace(/[\\/:*?"<>|\s]+/g, '');
    return '약관한장_3종합본_' + name + '.html';
  }

  /* ================================================================ 공개 API */

  return {
    VERSION: VERSION,
    DISCLAIMER: DISCLAIMER,
    NO_STORE: NO_STORE,
    DOC_TYPES: DOC_TYPES,
    DOC_LIST: DOC_LIST,
    ITEMS: ITEMS,
    PARTNERS: PARTNERS,
    RETENTIONS: RETENTIONS,
    LEGAL_RECORDS: LEGAL_RECORDS,
    PRESETS: PRESETS,
    SAMPLES: SAMPLES,
    EMBED_CSS: EMBED_CSS,
    escapeHtml: escapeHtml,
    todayISO: todayISO,
    formatDateKo: formatDateKo,
    formatBizNo: formatBizNo,
    bizNoValid: bizNoValid,
    formatPhone: formatPhone,
    emailValid: emailValid,
    blankState: blankState,
    normalizeState: normalizeState,
    applyPreset: applyPreset,
    sampleState: sampleState,
    presetById: presetById,
    itemById: itemById,
    partnerById: partnerById,
    retentionById: retentionById,
    buildDocs: buildDocs,
    activeDocs: activeDocs,
    docStats: docStats,
    renderText: renderText,
    renderMarkdown: renderMarkdown,
    renderHtml: renderHtml,
    renderStandalone: renderStandalone,
    renderStandaloneAll: renderStandaloneAll,
    validate: validate,
    hasErrors: hasErrors,
    fileName: fileName,
    allFileName: allFileName
  };
});

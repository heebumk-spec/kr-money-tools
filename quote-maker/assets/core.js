/* 문서한장 — 견적서 · 거래명세서 · 청구서 코어
 * 브라우저(window.QM)와 Node 테스트(require)에서 같은 코드를 씁니다. 외부 의존성 0.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var MAX_ITEMS = 10;       // 무료 플랜 품목 한도
  var MAX_ITEMS_HARD = 40;  // 불러온 파일에서 허용하는 상한

  /* ------------------------------------------------------------ 문서 종류 */

  var DOC_TYPES = {
    quote: {
      id: 'quote', name: '견적서', latin: 'QUOTATION', prefix: 'Q',
      dateLabel: '견적일자', extraLabel: '유효기간', extraPlaceholder: '예: 2026-12-15까지',
      declare: '위와 같이 견적합니다.', amountLabel: '견적금액',
      memo: '본 견적은 위 유효기간 내에서 유효합니다.',
      footer: '본 견적은 위 유효기간 내에서 유효합니다. 세부 일정과 범위는 협의에 따라 조정될 수 있습니다.'
    },
    statement: {
      id: 'statement', name: '거래명세서', latin: 'STATEMENT', prefix: 'S',
      dateLabel: '거래일자', extraLabel: '거래조건', extraPlaceholder: '예: 현금 / 카드 / 세금계산서',
      declare: '위와 같이 거래 내역을 확인합니다.', amountLabel: '거래금액',
      memo: '위와 같이 거래 내역을 확인합니다.',
      footer: '위 품목은 인수·검수 완료된 거래 내역입니다. 문의는 위 연락처로 주세요.'
    },
    invoice: {
      id: 'invoice', name: '청구서', latin: 'INVOICE', prefix: 'I',
      dateLabel: '청구일자', extraLabel: '입금기한', extraPlaceholder: '예: 2026-12-15까지',
      declare: '위 금액을 청구합니다.', amountLabel: '청구금액',
      memo: '아래 계좌로 입금해 주세요.',
      footer: '입금 시 보내는 분 이름을 상호로 기재해 주세요. 확인 후 세금계산서를 발행합니다.'
    }
  };

  var DOC_LIST = ['quote', 'statement', 'invoice'];

  /* ------------------------------------------------------------ 세무 모드 */

  var TAX_MODES = {
    separate: {
      id: 'separate', name: '부가세 10% 별도', short: 'VAT 별도',
      rate: 0.1,
      desc: '일반과세자 — 공급가액에 10% 부가세를 더해 청구합니다.',
      note: '부가세 10% 별도'
    },
    included: {
      id: 'included', name: '부가세 포함', short: 'VAT 포함',
      rate: 0.1,
      desc: '단가에 부가세가 포함된 금액 — 간이과세자·소비자 견적에 씁니다.',
      note: '부가세 포함(10%)'
    },
    withholding: {
      id: 'withholding', name: '3.3% 원천징수', short: '3.3%',
      rate: 0.033,
      desc: '프리랜서 — 소득세 3% + 지방소득세 0.3%를 공제한 금액을 받습니다.',
      note: '원천징수 3.3% 공제'
    }
  };

  var TAX_LIST = ['separate', 'included', 'withholding'];

  /* ------------------------------------------------------------ 업종 샘플 */

  var PRESETS = [
    {
      id: 'design', name: '디자인·영상 외주', emoji: '🎨',
      taxMode: 'separate', validDays: 15,
      title: '브랜드 디자인·영상 제작 견적',
      supplier: { name: '스튜디오 봄', owner: '김봄', bizNo: '123-45-67891', phone: '010-2345-6789', addr: '서울 마포구 월드컵로 12, 3층', account: '국민은행 123456-01-234567 (예금주 김봄)' },
      client: { name: '(주)온도커피', owner: '박서연', bizNo: '', addr: '서울 성동구 성수이로 45' },
      items: [
        { name: '브랜드 로고 디자인', spec: '시안 2종 · 수정 2회', qty: 1, price: 1200000 },
        { name: '패키지 디자인', spec: 'A4 · 3종', qty: 3, price: 250000 },
        { name: '브랜드 영상 편집', spec: '60초 · 4K', qty: 1, price: 900000 }
      ],
      note: '작업 기간: 착수금 입금 후 21일\n시안 2종 중 1종 선택, 수정 2회 포함\n최종 파일: AI · PNG · MP4',
      extra: '결제일로부터 15일'
    },
    {
      id: 'dev', name: '웹·앱 개발', emoji: '💻',
      taxMode: 'separate', validDays: 30,
      title: '쇼핑몰 리뉴얼 개발 견적',
      supplier: { name: '코드플랜', owner: '이도현', bizNo: '124-81-00998', phone: '010-3456-7890', addr: '서울 강남구 테헤란로 88, 7층', account: '신한은행 110-123-456789 (예금주 이도현)' },
      client: { name: '하루상회', owner: '최민지', bizNo: '', addr: '부산 해운대구 센텀중앙로 79' },
      items: [
        { name: '기획·설계', spec: 'IA · 와이어프레임', qty: 1, price: 900000 },
        { name: '프론트엔드 개발', spec: '반응형 8페이지', qty: 8, price: 350000 },
        { name: '결제 연동', spec: 'PG 1종', qty: 1, price: 600000 },
        { name: '유지보수', spec: '월 단위', qty: 3, price: 300000 }
      ],
      note: '계약금 30% · 중도금 40% · 잔금 30%\n1차 오픈 후 2주 무상 하자 보수\n서버·도메인 비용 별도',
      extra: '결제일로부터 30일'
    },
    {
      id: 'marketing', name: '마케팅·블로그 대행', emoji: '📈',
      taxMode: 'included', validDays: 30,
      title: '브랜드 블로그·SNS 운영 대행 견적',
      supplier: { name: '글로우마케팅', owner: '정하늘', bizNo: '220-81-62517', phone: '010-4567-8901', addr: '서울 송파구 올림픽로 300, 12층', account: '우리은행 1002-345-678901 (예금주 정하늘)' },
      client: { name: '리틀가든', owner: '한지우', bizNo: '', addr: '경기 성남시 분당구 판교로 242' },
      items: [
        { name: '블로그 원고 작성', spec: '1,500자 · 이미지 5장', qty: 8, price: 90000 },
        { name: '콘텐츠 기획', spec: '월 1회 · 키워드 20개', qty: 1, price: 400000 },
        { name: 'SNS 채널 운영', spec: '주 3회 · 2채널', qty: 1, price: 700000 }
      ],
      note: '월 단위 계약(3개월)\n원고 1차 검수 후 수정 1회 포함\n광고비는 별도(고객 계정 직접 집행)',
      extra: '매월 1일 선입금'
    },
    {
      id: 'consult', name: '프리랜서 강의·컨설팅', emoji: '🎓',
      taxMode: 'withholding', validDays: 7,
      title: '기업 교육·1:1 컨설팅 견적',
      supplier: { name: '워크랩', owner: '강희준', bizNo: '135-81-12344', phone: '010-5678-9012', addr: '서울 서초구 서초대로 396, 5층', account: '하나은행 123-456789-00123 (예금주 강희준)' },
      client: { name: '한빛테크', owner: '오세훈', bizNo: '', addr: '대전 유성구 대학로 291' },
      items: [
        { name: '기업 맞춤 강의', spec: '2시간 · 30명', qty: 2, price: 800000 },
        { name: '1:1 컨설팅', spec: '60분 · 온라인', qty: 3, price: 150000 },
        { name: '교안·워크북 제작', spec: '30페이지', qty: 1, price: 400000 }
      ],
      note: '강의 자료는 3일 전까지 전달\n출장 시 교통비·숙박비 별도\n촬영·배포는 별도 협의\n사업소득 3.3% 원천징수 후 입금',
    }
  ];

  /* ------------------------------------------------------------ 작은 도구 */

  function str(v) {
    return v === null || v === undefined ? '' : String(v);
  }

  function trimStr(v) { return str(v).trim(); }

  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var cleaned = str(v).replace(/[^0-9.\-]/g, '');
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
    var body = String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + body;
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

  /* ------------------------------------------------------- 한글 금액 표기 */

  var KOR_DIGIT = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  var KOR_SMALL = ['', '십', '백', '천'];
  var KOR_BIG = ['', '만', '억', '조', '경'];

  function groupToKorean(g) {
    var s = String(g);
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var d = Number(s.charAt(i));
      if (!d) continue;
      out += KOR_DIGIT[d] + KOR_SMALL[s.length - 1 - i];
    }
    return out;
  }

  function numberToKorean(value) {
    var n = Math.floor(Math.abs(Number(value)));
    if (!isFinite(n)) n = 0;
    if (n === 0) return '영';
    var groups = [];
    var rest = n;
    while (rest > 0) {
      groups.push(rest % 10000);
      rest = Math.floor(rest / 10000);
    }
    var out = '';
    for (var i = groups.length - 1; i >= 0; i--) {
      if (!groups[i]) continue;
      out += groupToKorean(groups[i]) + (KOR_BIG[i] || '');
    }
    return out;
  }

  /** 1234567 → "일금 일백이십삼만사천오백육십칠원정" */
  function amountInKorean(value) {
    var n = r0(value);
    var sign = n < 0 ? '마이너스 ' : '';
    return '일금 ' + sign + numberToKorean(n) + '원정';
  }

  /** "일금 일백이십삼만사천오백육십칠원정(123,4567원)" 형태의 괄호 병기 */
  function amountInKoreanWithNumber(value) {
    return amountInKorean(value) + '(' + formatNumber(value) + '원)';
  }

  /* --------------------------------------------------------- 사업자번호 */

  function bizDigits(v) { return str(v).replace(/[^0-9]/g, ''); }

  function formatBizNo(v) {
    var d = bizDigits(v).slice(0, 10);
    if (d.length <= 3) return d;
    if (d.length <= 5) return d.slice(0, 3) + '-' + d.slice(3);
    return d.slice(0, 3) + '-' + d.slice(3, 5) + '-' + d.slice(5);
  }

  /** 국세청 사업자등록번호 검증(체크 숫자) */
  function isValidBizNo(v) {
    var d = bizDigits(v);
    if (d.length !== 10) return false;
    var w = [1, 3, 7, 1, 3, 7, 1, 3, 5];
    var sum = 0;
    for (var i = 0; i < 9; i++) sum += Number(d.charAt(i)) * w[i];
    sum += Math.floor((Number(d.charAt(8)) * 5) / 10);
    var check = (10 - (sum % 10)) % 10;
    return check === Number(d.charAt(9));
  }

  function formatPhone(v) {
    var d = str(v).replace(/[^0-9]/g, '');
    if (d.length === 11 && d.slice(0, 3) === '010') return d.slice(0, 3) + '-' + d.slice(3, 7) + '-' + d.slice(7);
    if (d.length === 9 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 5) + '-' + d.slice(5);
    if (d.length === 10 && d.slice(0, 2) === '02') return d.slice(0, 2) + '-' + d.slice(2, 6) + '-' + d.slice(6);
    if (d.length === 10) return d.slice(0, 3) + '-' + d.slice(3, 6) + '-' + d.slice(6);
    return str(v);
  }

  /* ---------------------------------------------------------------- 날짜 */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function todayISO(now) {
    var d = now ? new Date(now) : new Date();
    if (isNaN(d.getTime())) d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function addDaysISO(iso, days) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimStr(iso));
    var base = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date();
    base.setDate(base.getDate() + Number(days || 0));
    return todayISO(base);
  }

  function dateKor(iso) {
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimStr(iso));
    if (!m) return '';
    return m[1] + '년 ' + Number(m[2]) + '월 ' + Number(m[3]) + '일';
  }

  function isoFromText(text) {
    var m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(str(text));
    if (!m) return '';
    return m[1] + '-' + pad2(Number(m[2])) + '-' + pad2(Number(m[3]));
  }

  function isPastDate(text, today) {
    var iso = isoFromText(text);
    if (!iso) return false;
    return iso < (today || todayISO());
  }

  /* -------------------------------------------------------------- 문서 */

  function blankItem() { return { name: '', spec: '', qty: 1, price: 0 }; }

  function newDoc(type, today) {
    var t = DOC_TYPES[type] ? type : 'quote';
    var date = today || todayISO();
    return {
      v: VERSION,
      type: t,
      taxMode: 'separate',
      docNo: makeDocNo(t, date, 1),
      title: '',
      date: date,
      extra: '',
      supplier: { name: '', owner: '', bizNo: '', phone: '', addr: '', account: '' },
      client: { name: '', owner: '', bizNo: '', addr: '' },
      items: [blankItem()],
      note: '',
      footer: DOC_TYPES[t].footer,
      stamp: { show: true, shape: 'circle', text: '', color: '#c2261f' },
      sample: false
    };
  }

  function makeDocNo(type, date, seq) {
    var t = DOC_TYPES[type] || DOC_TYPES.quote;
    var iso = /^\d{4}-\d{2}-\d{2}$/.test(str(date)) ? date : todayISO();
    var n = Math.max(1, Math.round(Number(seq) || 1));
    return t.prefix + '-' + iso.replace(/-/g, '') + '-' + pad2(n);
  }

  function normalizeItem(raw) {
    var it = raw && typeof raw === 'object' ? raw : {};
    return {
      name: str(it.name).slice(0, 60),
      spec: str(it.spec).slice(0, 40),
      qty: num(it.qty) || 0,
      price: r0(num(it.price))
    };
  }

  function normalizeParty(raw) {
    var p = raw && typeof raw === 'object' ? raw : {};
    return {
      name: str(p.name).slice(0, 40),
      owner: str(p.owner).slice(0, 20),
      bizNo: str(p.bizNo).slice(0, 20),
      phone: str(p.phone).slice(0, 20),
      addr: str(p.addr).slice(0, 80),
      account: str(p.account).slice(0, 80)
    };
  }

  function normalizeDoc(raw) {
    var src = raw && typeof raw === 'object' ? raw : {};
    var type = DOC_TYPES[src.type] ? src.type : 'quote';
    var taxMode = TAX_MODES[src.taxMode] ? src.taxMode : 'separate';
    var items = Array.isArray(src.items) ? src.items.slice(0, MAX_ITEMS_HARD).map(normalizeItem) : [];
    if (!items.length) items = [blankItem()];
    var stamp = src.stamp && typeof src.stamp === 'object' ? src.stamp : {};
    var client = normalizeParty(src.client);
    delete client.account;
    return {
      v: VERSION,
      type: type,
      taxMode: taxMode,
      docNo: str(src.docNo).slice(0, 30),
      title: str(src.title).slice(0, 60),
      date: str(src.date).slice(0, 20),
      extra: str(src.extra).slice(0, 40),
      supplier: normalizeParty(src.supplier),
      client: client,
      items: items,
      note: str(src.note).slice(0, 400),
      footer: typeof src.footer === 'string' ? src.footer.slice(0, 300) : DOC_TYPES[type].footer,
      stamp: {
        show: stamp.show !== false,
        shape: stamp.shape === 'square' ? 'square' : 'circle',
        text: str(stamp.text).slice(0, 8),
        color: /^#[0-9a-fA-F]{6}$/.test(str(stamp.color)) ? String(stamp.color) : '#c2261f'
      },
      sample: src.sample === true,
      preset: str(src.preset).slice(0, 20)
    };
  }

  function cloneDoc(doc) {
    return JSON.parse(JSON.stringify(doc));
  }

  function sampleDoc(presetId, today) {
    var preset = null;
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === presetId) preset = PRESETS[i];
    if (!preset) preset = PRESETS[0];
    var date = today || todayISO();
    var doc = newDoc('quote', date);
    doc.title = preset.title;
    doc.supplier = {
      name: preset.supplier.name,
      owner: preset.supplier.owner,
      bizNo: preset.supplier.bizNo,
      phone: preset.supplier.phone,
      addr: preset.supplier.addr,
      account: preset.supplier.account
    };
    doc.client = {
      name: preset.client.name,
      owner: preset.client.owner,
      bizNo: preset.client.bizNo,
      phone: '',
      addr: preset.client.addr,
      account: ''
    };
    doc.items = preset.items.map(function (it) { return { name: it.name, spec: it.spec, qty: it.qty, price: it.price }; });
    doc.note = preset.note;
    doc.extra = preset.validDays ? addDaysISO(date, preset.validDays) + '까지' : preset.extra;
    doc.taxMode = preset.taxMode || 'separate';
    doc.stamp = { show: true, shape: 'circle', text: preset.supplier.owner, color: '#c2261f' };
    doc.sample = true;
    doc.preset = preset.id;
    return doc;
  }

  function presetById(id) {
    for (var i = 0; i < PRESETS.length; i++) if (PRESETS[i].id === id) return PRESETS[i];
    return PRESETS[0];
  }

  /* ------------------------------------------------------------- 계산 */

  function activeItems(items) {
    return (Array.isArray(items) ? items : []).filter(function (it) {
      return trimStr(it && it.name) !== '' || num(it && it.price) !== 0;
    });
  }

  /**
   * 문서 합계.
   *  separate    : 품목별 공급가액 = 수량×단가, 세액 = round(공급가액×10%) — 세금계산서식
   *  included    : 품목별 합계 = 수량×단가(부가세 포함), 공급가액 = round(합계/1.1), 세액 = 합계−공급가액
   *  withholding : 청구액 = 수량×단가, 소득세 = floor(청구액×3%), 지방소득세 = floor(소득세×10%)
   */
  function calcTotals(items, taxMode) {
    var mode = TAX_MODES[taxMode] ? taxMode : 'separate';
    var list = Array.isArray(items) ? items : [];
    var lines = [];
    var supply = 0, vat = 0, total = 0;
    var seq = 0;

    for (var i = 0; i < list.length; i++) {
      var it = list[i] || {};
      var name = trimStr(it.name);
      var price = num(it.price);
      var qty = num(it.qty);
      var amount = r0(qty * price);
      if (!name && price === 0) continue;

      var lineSupply, lineVat, lineTotal;
      if (mode === 'included') {
        lineTotal = amount;
        lineSupply = r0(amount / 1.1);
        lineVat = amount - lineSupply;
      } else if (mode === 'withholding') {
        lineSupply = amount;
        lineVat = 0;
        lineTotal = amount;
      } else {
        lineSupply = amount;
        lineVat = r0(amount * 0.1);
        lineTotal = lineSupply + lineVat;
      }
      supply += lineSupply;
      vat += lineVat;
      total += lineTotal;
      seq += 1;
      lines.push({
        no: seq, index: i, name: name, spec: trimStr(it.spec),
        qty: qty, price: price, amount: amount,
        supply: lineSupply, vat: lineVat, total: lineTotal
      });
    }

    var withholding = { income: 0, local: 0, sum: 0 };
    if (mode === 'withholding' && supply > 0) {
      withholding.income = Math.floor(supply * 0.03);
      withholding.local = Math.floor(withholding.income * 0.1);
      withholding.sum = withholding.income + withholding.local;
    }
    var gross = total;
    var net = gross - withholding.sum;

    return {
      mode: mode,
      lines: lines,
      count: lines.length,
      supply: supply,
      vat: vat,
      total: gross,
      deduction: withholding.sum,
      withholding: withholding,
      net: net
    };
  }

  /* ------------------------------------------------------------- 검증 */

  function validate(doc, options) {
    var d = doc || {};
    var today = (options && options.today) || todayISO();
    var out = [];
    var push = function (level, field, message) { out.push({ level: level, field: field, message: message }); };

    var items = activeItems(d.items);
    if (!items.length) push('error', 'items', '품목을 1개 이상 입력해 주세요.');
    items.forEach(function (it, idx) {
      var name = trimStr(it.name);
      if (!name) push('error', 'items', (idx + 1) + '번째 품목의 품명이 비어 있습니다.');
      if (num(it.qty) === 0) push('warn', 'items', '“' + (name || idx + 1) + '” 수량이 0입니다.');
      if (num(it.price) === 0 && name) push('warn', 'items', '“' + name + '” 단가가 0원입니다.');
    });

    var supplier = d.supplier || {};
    var client = d.client || {};
    if (!trimStr(supplier.name)) push('warn', 'supplier.name', '공급자 상호를 입력하면 문서 위쪽과 직인 정보가 채워집니다.');
    if (!trimStr(supplier.owner)) push('warn', 'supplier.owner', '대표자명을 입력해야 직인(도장)이 만들어집니다.');
    var biz = bizDigits(supplier.bizNo);
    if (!biz) push('warn', 'supplier.bizNo', '사업자등록번호를 입력하면 계산서·명세서로 쓰기 좋습니다.');
    else if (!isValidBizNo(biz)) push('warn', 'supplier.bizNo', '사업자등록번호 검증 숫자가 맞지 않습니다. 그래도 저장·출력은 됩니다.');
    if (!trimStr(client.name)) push('warn', 'client.name', '받는 곳(고객사) 상호를 입력해 주세요.');

    var totals = calcTotals(d.items, d.taxMode);
    if (totals.total <= 0) push('warn', 'items', '합계 금액이 0원입니다.');
    if (totals.total < 0) push('error', 'items', '합계가 마이너스입니다. 수량·단가를 확인해 주세요.');

    if (items.length >= 9) {
      push('warn', 'items', '품목이 9개 이상이면 A4 한 장을 넘길 수 있습니다. 인쇄 미리보기로 확인해 주세요.');
    }
    if (trimStr(d.note).length > 200) {
      push('warn', 'note', '비고가 깁니다. 한 장 인쇄가 어려우면 비고를 줄이거나 문서를 나눠 주세요.');
    }

    if (d.type === 'quote' && isPastDate(d.extra, today)) {
      push('warn', 'extra', '유효기간이 지난 날짜입니다(' + isoFromText(d.extra) + '). 새 견적이면 날짜를 바꿔 주세요.');
    }
    if (!trimStr(d.date)) push('warn', 'date', '문서 날짜를 입력해 주세요.');

    return out;
  }

  function hasError(warnings) {
    return (warnings || []).some(function (w) { return w.level === 'error'; });
  }

  /* --------------------------------------------------------------- 직인 */

  var STAMP_MAX = 6;

  /**
   * 전자 직인 SVG. 대표자명·상호만 있으면 바로 찍을 수 있습니다.
   * shape: circle(인감·개인) | square(법인·회사)
   */
  function stampSvg(options) {
    var opt = options || {};
    var raw = trimStr(opt.text).replace(/\s+/g, '');
    if (!raw) return '';
    var chars = Array.from ? Array.from(raw) : raw.split('');
    if (chars.length > STAMP_MAX) chars = chars.slice(0, STAMP_MAX);
    var square = opt.shape === 'square';
    var color = /^#[0-9a-fA-F]{6}$/.test(str(opt.color)) ? str(opt.color) : '#c2261f';
    var size = Math.max(28, Math.min(200, Math.round(Number(opt.size) || 88)));
    var label = escapeHtml(chars.join(''));

    if (square) {
      var fs = Math.min(34, Math.floor(92 / Math.max(1, Math.min(chars.length, 4))));
      return '<svg class="stamp__svg" width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="직인 ' + label + '" xmlns="http://www.w3.org/2000/svg">' +
        '<rect x="6" y="6" width="108" height="108" rx="6" fill="none" stroke="' + color + '" stroke-width="5"/>' +
        '<rect x="13" y="13" width="94" height="94" rx="3" fill="none" stroke="' + color + '" stroke-width="1.6"/>' +
        '<text x="60" y="' + (60 + fs * 0.36) + '" text-anchor="middle" fill="' + color + '" font-family="\'Noto Serif KR\', \'Nanum Myeongjo\', serif" font-weight="700" font-size="' + fs + '">' + label + '</text>' +
        '</svg>';
    }

    var n = chars.length;
    var font = n <= 1 ? 42 : n === 2 ? 34 : n === 3 ? 28 : n === 4 ? 24 : n === 5 ? 21 : 19;
    var step = font * 1.08;
    var start = 60 - ((n - 1) * step) / 2 + font * 0.35;
    var text = '';
    for (var i = 0; i < n; i++) {
      text += '<text x="60" y="' + (start + i * step).toFixed(1) + '" text-anchor="middle" fill="' + color +
        '" font-family="\'Noto Serif KR\', \'Nanum Myeongjo\', serif" font-weight="700" font-size="' + font + '">' +
        escapeHtml(chars[i]) + '</text>';
    }
    return '<svg class="stamp__svg" width="' + size + '" height="' + size + '" viewBox="0 0 120 120" role="img" aria-label="직인 ' + label + '" xmlns="http://www.w3.org/2000/svg">' +
      '<circle cx="60" cy="60" r="55" fill="none" stroke="' + color + '" stroke-width="4.5"/>' +
      '<circle cx="60" cy="60" r="49" fill="none" stroke="' + color + '" stroke-width="1.3"/>' +
      text +
      '</svg>';
  }

  function stampTextOf(doc) {
    var d = doc || {};
    var stamp = d.stamp || {};
    var custom = trimStr(stamp.text);
    if (custom) return custom;
    return trimStr((d.supplier || {}).owner) || trimStr((d.supplier || {}).name);
  }

  /* --------------------------------------------------------- 문서 HTML */

  function partyRows(rows) {
    return rows.map(function (row) {
      var value = trimStr(row[1]);
      return '<div class="sheet__row"><dt>' + escapeHtml(row[0]) + '</dt><dd>' +
        (value ? escapeHtml(value) : '<span class="sheet__none">—</span>') + '</dd></div>';
    }).join('');
  }

  function totalsTable(doc, c) {
    var mode = c.mode;
    var rows;
    if (mode === 'withholding') {
      rows = [
        ['청구금액', formatNumber(c.total), ''],
        ['소득세 (3%)', '-' + formatNumber(c.withholding.income), 'minus'],
        ['지방소득세 (0.3%)', '-' + formatNumber(c.withholding.local), 'minus'],
        ['실지급액', formatNumber(c.net), 'strong']
      ];
    } else {
      rows = [
        ['공급가액', formatNumber(c.supply), ''],
        [mode === 'included' ? '부가세 (10% 포함)' : '부가세 (10%)', formatNumber(c.vat), ''],
        ['합계금액', formatNumber(c.total), 'strong']
      ];
    }
    return rows.map(function (row) {
      return '<tr class="' + (row[2] ? 'sheet__total-row sheet__total-row--' + row[2] : 'sheet__total-row') + '">' +
        '<th>' + escapeHtml(row[0]) + '</th><td>' + escapeHtml(row[1]) + '</td></tr>';
    }).join('');
  }

  /**
   * A4 한 장짜리 한국 표준 양식 HTML.
   * 모든 사용자 입력은 이스케이프되며, 인쇄 CSS는 @media print에서 이 .sheet만 남깁니다.
   */
  function sheetHtml(doc, totals) {
    var d = doc || {};
    var type = DOC_TYPES[d.type] ? d.type : 'quote';
    var t = DOC_TYPES[type];
    var items = Array.isArray(d.items) ? d.items : [];
    var c = totals || calcTotals(items, d.taxMode);
    var supplier = d.supplier || {};
    var client = d.client || {};
    var stamp = d.stamp || {};
    var showVat = c.mode !== 'withholding';

    var headCells = showVat
      ? '<th class="sheet__col-no">No</th><th>품명</th><th>규격</th><th class="sheet__col-num">수량</th><th class="sheet__col-num">단가</th><th class="sheet__col-num">공급가액</th><th class="sheet__col-num">세액</th>'
      : '<th class="sheet__col-no">No</th><th>품명</th><th>규격</th><th class="sheet__col-num">수량</th><th class="sheet__col-num">단가</th><th class="sheet__col-num">금액</th>';

    var bodyRows = c.lines.map(function (line) {
      var cells = '<td class="sheet__col-no">' + line.no + '</td>' +
        '<td class="sheet__item-name">' + (line.name ? escapeHtml(line.name) : '<span class="sheet__none">품명 없음</span>') + '</td>' +
        '<td class="sheet__item-spec">' + escapeHtml(line.spec || '') + '</td>' +
        '<td class="sheet__col-num">' + formatNumber(line.qty) + '</td>' +
        '<td class="sheet__col-num">' + formatNumber(line.price) + '</td>' +
        '<td class="sheet__col-num">' + formatNumber(line.supply) + '</td>';
      if (showVat) cells += '<td class="sheet__col-num">' + formatNumber(line.vat) + '</td>';
      return '<tr>' + cells + '</tr>';
    }).join('');

    var emptyRow = '<tr class="sheet__empty-row"><td colspan="' + (showVat ? 7 : 6) + '">품목을 입력하면 이 자리에 표가 만들어집니다.</td></tr>';

    var stampSvgHtml = stamp.show === false ? '' : stampSvg({ text: stampTextOf(d), shape: stamp.shape, color: stamp.color, size: 86 });
    var stampBlock = stampSvgHtml
      ? '<span class="sheet__stamp">' + stampSvgHtml + '</span>'
      : '<span class="sheet__stamp sheet__stamp--empty">(직인)</span>';

    var signLine = [trimStr(supplier.name), trimStr(supplier.owner) ? '대표 ' + trimStr(supplier.owner) : '']
      .filter(Boolean).map(escapeHtml).join(' ');

    var korAmount = amountInKorean(c.total);
    var korNet = c.mode === 'withholding' && c.net !== c.total ? amountInKorean(c.net) : '';

    var sampleRibbon = d.sample === true
      ? '<div class="sheet__sample">예시 값입니다 — 상호·사업자번호·계좌를 내 정보로 바꾸면 사라집니다</div>'
      : '';

    return '' +
      '<article class="sheet" data-type="' + type + '" data-tax="' + c.mode + '" aria-label="' + escapeHtml(t.name) + ' 미리보기">' +
      sampleRibbon +
      '<div class="sheet__top">' +
        '<div class="sheet__from">' +
          '<strong>' + (trimStr(supplier.name) ? escapeHtml(supplier.name) : '<span class="sheet__none">상호</span>') + '</strong>' +
          '<span>' + escapeHtml([trimStr(supplier.owner), trimStr(supplier.phone)].filter(Boolean).join(' · ')) + '</span>' +
        '</div>' +
        '<div class="sheet__docno">' + (trimStr(d.docNo) ? escapeHtml(d.docNo) : '문서번호') + '</div>' +
      '</div>' +
      '<header class="sheet__head">' +
        '<h2 class="sheet__type">' + escapeHtml(t.name) + '</h2>' +
        '<p class="sheet__latin">' + t.latin + '</p>' +
        (trimStr(d.title) ? '<p class="sheet__doctitle">' + escapeHtml(d.title) + '</p>' : '') +
      '</header>' +
      '<table class="sheet__meta"><tbody>' +
        '<tr><th>' + escapeHtml(t.dateLabel) + '</th><td>' + escapeHtml(trimStr(d.date) || '—') + '</td>' +
        '<th>' + escapeHtml(t.extraLabel) + '</th><td>' + (trimStr(d.extra) ? escapeHtml(d.extra) : '<span class="sheet__none">—</span>') + '</td></tr>' +
      '</tbody></table>' +
      '<div class="sheet__parties">' +
        '<section class="sheet__party sheet__party--to">' +
          '<h3>받는 곳 <span class="sheet__hint">' + escapeHtml(t.name) + ' 받는 분</span></h3>' +
          '<dl>' + partyRows([
            ['상호', client.name],
            ['담당자', client.owner],
            ['사업자번호', client.bizNo ? formatBizNo(client.bizNo) : ''],
            ['주소', client.addr]
          ]) + '</dl>' +
        '</section>' +
        '<section class="sheet__party sheet__party--from">' +
          '<h3>공급자 <span class="sheet__hint">보내는 곳</span></h3>' +
          '<dl>' + partyRows([
            ['상호', supplier.name],
            ['대표자', supplier.owner],
            ['사업자번호', supplier.bizNo ? formatBizNo(supplier.bizNo) : ''],
            ['연락처', supplier.phone],
            ['주소', supplier.addr],
            ['입금계좌', supplier.account]
          ]) + '</dl>' +
        '</section>' +
      '</div>' +
      '<table class="sheet__items">' +
        '<caption class="sheet__caption">' + escapeHtml(t.amountLabel) + ' 내역 <span>(단위: 원)</span></caption>' +
        '<thead><tr>' + headCells + '</tr></thead>' +
        '<tbody>' + (c.lines.length ? bodyRows : emptyRow) + '</tbody>' +
      '</table>' +
      '<div class="sheet__sum">' +
        '<div class="sheet__korean">' +
          '<p class="sheet__korean-main">' + escapeHtml(korAmount) + '</p>' +
          (korNet ? '<p class="sheet__korean-sub">실지급액 ' + escapeHtml(korNet) + '</p>' : '') +
          '<p class="sheet__taxnote">' + escapeHtml(TAX_MODES[c.mode].note) + '</p>' +
        '</div>' +
        '<table class="sheet__totals"><tbody>' + totalsTable(d, c) + '</tbody></table>' +
      '</div>' +
      (trimStr(d.note) ? '<div class="sheet__note"><h3>비고</h3><p>' + escapeHtml(d.note).replace(/\n/g, '<br>') + '</p></div>' : '') +
      '<div class="sheet__foot">' +
        '<p class="sheet__declare">' + escapeHtml(t.declare) + '</p>' +
        '<p class="sheet__sign">' + (signLine || '<span class="sheet__none">공급자 상호 · 대표자</span>') + stampBlock + '</p>' +
        '<p class="sheet__date">' + escapeHtml(dateKor(d.date) || '') + '</p>' +
      '</div>' +
      (trimStr(d.footer) ? '<p class="sheet__fineprint">' + escapeHtml(d.footer) + '</p>' : '') +
      '</article>';
  }

  /* ------------------------------------------------------- 공유 문구 */

  function summaryLine(c) {
    var first = c.lines[0];
    if (!first) return '';
    if (c.count > 1) return first.name + ' 외 ' + (c.count - 1) + '건';
    return first.name;
  }

  function shareText(doc, totals) {
    var d = doc || {};
    var t = DOC_TYPES[d.type] || DOC_TYPES.quote;
    var c = totals || calcTotals(d.items, d.taxMode);
    var lines = [];
    lines.push('[' + t.name + '] ' + (trimStr(d.title) || '문서'));
    var fromName = [trimStr((d.supplier || {}).name), trimStr((d.supplier || {}).owner)].filter(Boolean).join(' ');
    if (fromName) lines.push('보내는 곳: ' + fromName);
    var who = trimStr((d.client || {}).name);
    if (who) lines.push('받는 곳: ' + who);
    var summary = summaryLine(c);
    if (summary) lines.push('내용: ' + summary);
    if (c.mode === 'withholding') {
      lines.push('청구금액: ' + won(c.total));
      lines.push('원천징수 3.3%: -' + won(c.deduction));
      lines.push('실지급액: ' + won(c.net));
    } else {
      lines.push('합계금액: ' + won(c.total) + (c.mode === 'included' ? ' (부가세 포함)' : ' (부가세 별도)'));
    }
    if (trimStr(d.extra)) lines.push(t.extraLabel + ': ' + trimStr(d.extra));
    if (d.type === 'invoice' && trimStr((d.supplier || {}).account)) lines.push('입금 계좌: ' + trimStr(d.supplier.account));
    lines.push('');
    lines.push('첨부한 ' + t.name + ' 파일(PDF)을 확인해 주세요. 감사합니다.');
    return lines.join('\n');
  }

  /* ---------------------------------------------------- 저장 · 불러오기 */

  function saveArchive(doc, now) {
    return JSON.stringify({
      app: 'docuhanjang',
      v: VERSION,
      savedAt: now || new Date().toISOString(),
      doc: doc
    }, null, 2);
  }

  function loadArchive(text) {
    var parsed;
    try {
      parsed = JSON.parse(String(text));
    } catch (e) {
      throw new Error('JSON 형식이 아닙니다. 문서한장에서 내려받은 .json 파일 내용을 그대로 붙여넣어 주세요.');
    }
    var payload = parsed && parsed.doc ? parsed.doc : parsed;
    if (!payload || typeof payload !== 'object' || !Array.isArray(payload.items)) {
      throw new Error('문서 데이터를 찾지 못했습니다. 문서한장에서 저장한 파일인지 확인해 주세요.');
    }
    if (parsed && parsed.v && Number(parsed.v) > VERSION) {
      throw new Error('더 새로운 버전에서 저장한 파일입니다. 페이지를 새로 고친 뒤 다시 시도해 주세요.');
    }
    var doc = normalizeDoc(payload);
    if (!activeItems(doc.items).length) throw new Error('품목이 비어 있는 파일입니다.');
    return doc;
  }

  /* ------------------------------------------------------------- 수출 */

  return {
    VERSION: VERSION,
    MAX_ITEMS: MAX_ITEMS,
    MAX_ITEMS_HARD: MAX_ITEMS_HARD,
    DOC_TYPES: DOC_TYPES,
    DOC_LIST: DOC_LIST,
    TAX_MODES: TAX_MODES,
    TAX_LIST: TAX_LIST,
    PRESETS: PRESETS,
    // 도구
    str: str,
    num: num,
    r0: r0,
    formatNumber: formatNumber,
    won: won,
    escapeHtml: escapeHtml,
    numberToKorean: numberToKorean,
    amountInKorean: amountInKorean,
    amountInKoreanWithNumber: amountInKoreanWithNumber,
    bizDigits: bizDigits,
    formatBizNo: formatBizNo,
    isValidBizNo: isValidBizNo,
    formatPhone: formatPhone,
    todayISO: todayISO,
    addDaysISO: addDaysISO,
    dateKor: dateKor,
    isoFromText: isoFromText,
    isPastDate: isPastDate,
    // 문서
    blankItem: blankItem,
    newDoc: newDoc,
    makeDocNo: makeDocNo,
    normalizeDoc: normalizeDoc,
    normalizeItem: normalizeItem,
    cloneDoc: cloneDoc,
    sampleDoc: sampleDoc,
    presetById: presetById,
    activeItems: activeItems,
    calcTotals: calcTotals,
    validate: validate,
    hasError: hasError,
    stampSvg: stampSvg,
    stampTextOf: stampTextOf,
    sheetHtml: sheetHtml,
    shareText: shareText,
    saveArchive: saveArchive,
    loadArchive: loadArchive
  };
});

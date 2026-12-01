import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const TM = require('../assets/core.js');

const SAMPLE = (id = 'shop') => TM.sampleState(id);
// 예시 값에 필수 항목이 모두 들어 있도록 보정
const ready = (id = 'shop') => {
  const s = SAMPLE(id);
  s.biz.email = s.biz.email || 'help@example.kr';
  s.biz.phone = s.biz.phone || '02-1234-5678';
  return s;
};

const articles = (doc) => doc.blocks.filter((b) => b.t === 'art');

test('상수: 문서 3종 · 업종 4종 · 수집 항목 · 위탁 업체 · 보유 기간', () => {
  assert.deepEqual(TM.DOC_LIST, ['privacy', 'terms', 'commerce']);
  for (const id of TM.DOC_LIST) {
    assert.equal(TM.DOC_TYPES[id].id, id);
    assert.ok(TM.DOC_TYPES[id].name.length > 2);
  }
  assert.deepEqual(TM.PRESETS.map((p) => p.id), ['shop', 'saas', 'digital', 'offline']);
  for (const p of TM.PRESETS) {
    assert.ok(p.name && p.emoji && p.kind);
    assert.ok(p.defaults.items.length >= 4, p.id + ' 기본 수집 항목');
    assert.ok(p.adds.length >= 3, p.id + ' 업종 특징');
    assert.ok(TM.RETENTIONS.some((r) => r.id === p.defaults.retention), p.id + ' 보유 기간 기본값');
  }
  assert.deepEqual(TM.ITEMS.map((i) => i.id), ['name', 'phone', 'email', 'addr', 'pay', 'log', 'pw', 'order', 'biz']);
  for (const item of TM.ITEMS) assert.ok(item.purpose.length > 5, item.id + ' 수집 목적');
  const kinds = new Set(TM.PARTNERS.map((p) => p.kind));
  assert.deepEqual([...kinds].sort(), ['entrust', 'provide']);
  assert.ok(TM.PARTNERS.some((p) => p.id === 'courier'));
  assert.ok(TM.PARTNERS.some((p) => p.id === 'pg'));
  assert.ok(TM.RETENTIONS.some((r) => r.id === 'legal'));
});

test('정규화: 잘못된 값은 기본값으로, 상한·중복·형식 정리', () => {
  const s = TM.normalizeState({
    preset: 'nope',
    date: '2026/12/01',
    docs: {},
    biz: { name: '  가게  이름  ', owner: '홍길동', bizNo: '1248100998', phone: '01012345678' },
    privacy: { items: ['name', 'name', '없는항목', 'pay'], retention: 'bogus', customYears: 99 },
    commerce: { withdrawDays: 3 }
  });
  assert.equal(s.preset, 'shop');
  assert.equal(s.date, TM.todayISO());
  assert.equal(s.docs.privacy, true, '문서를 모두 끄면 개인정보처리방침이 남는다');
  assert.equal(s.biz.name, '가게 이름');
  assert.equal(s.biz.bizNo, '124-81-00998');
  assert.equal(s.biz.phone, '010-1234-5678');
  assert.deepEqual(s.privacy.items, ['name', 'pay']);
  assert.equal(s.privacy.retention, 'legal');
  assert.equal(s.privacy.customYears, 10, '1~10년으로 자른다');
  assert.equal(s.commerce.withdrawDays, 7, '청약철회는 7일 미만 불가');
  assert.equal(s.terms.paid, true);
});

test('프리셋 4종: 업종마다 조항·수집 항목·위탁·유료 여부가 다르다', () => {
  const shop = TM.applyPreset(TM.blankState(), 'shop');
  const saas = TM.applyPreset(TM.blankState(), 'saas');
  const digital = TM.applyPreset(TM.blankState(), 'digital');
  const offline = TM.applyPreset(TM.blankState(), 'offline');

  assert.ok(shop.privacy.items.includes('addr'));
  assert.equal(shop.privacy.retention, 'legal');
  assert.equal(shop.privacy.partners.courier.on, true);
  assert.equal(shop.terms.paid, true);

  assert.equal(saas.privacy.items.includes('addr'), false);
  assert.equal(saas.privacy.retention, 'withdraw');
  assert.equal(saas.privacy.partners.courier.on, false);
  assert.equal(saas.privacy.partners.pg.on, true);
  assert.equal(saas.commerce.delivery, '해당 없음(즉시 제공)');

  assert.equal(digital.commerce.digitalNoRefund, true);
  assert.equal(digital.privacy.partners.email.on, true);

  assert.equal(offline.terms.paid, false);
  assert.equal(offline.privacy.retention, 'year3');
  assert.equal(offline.commerce.delivery, '매장 수령');
});

test('예시 값: 업종별 예시가 채워지고 사업자번호 검증을 통과한다', () => {
  for (const p of TM.PRESETS) {
    const s = TM.sampleState(p.id);
    assert.equal(s.sample, true);
    assert.ok(s.biz.name.length > 1, p.id + ' 상호');
    assert.ok(TM.bizNoValid(s.biz.bizNo), p.id + ' 사업자등록번호 체크섬');
    assert.ok(TM.emailValid(s.biz.email), p.id + ' 이메일');
    const errors = TM.validate(s).filter((w) => w.level === 'error');
    assert.deepEqual(errors.map((e) => e.message), [], p.id + ' 필수 항목');
  }
});

test('문서 3종 생성: 골격과 조문 번호가 순서대로 매겨진다', () => {
  const docs = TM.buildDocs(ready());
  for (const id of TM.DOC_LIST) {
    const doc = docs[id];
    assert.equal(doc.id, id);
    assert.equal(doc.name, TM.DOC_TYPES[id].name);
    assert.equal(doc.title, doc.name);
    assert.ok(doc.lead.length > 30, id + ' 머리말');
    assert.ok(doc.meta.length >= 2, id + ' 메타');
    assert.ok(articles(doc).length >= 8, id + ' 조문 수');
    const nos = articles(doc).map((b) => b.no);
    assert.deepEqual(nos, articles(doc).map((_, i) => '제' + (i + 1) + '조'), id + ' 조문 번호');
    for (const b of doc.blocks) {
      assert.ok(['art', 'p', 'table', 'bylaw'].includes(b.t), id + ' 블록 종류 ' + b.t);
      if (b.t === 'art') {
        assert.ok(b.title.length > 0);
        assert.ok(Array.isArray(b.paras) && Array.isArray(b.items));
      }
    }
    assert.ok(doc.blocks.some((b) => b.t === 'bylaw'), id + ' 부칙');
    assert.ok(doc.ctx.name, id + ' 문서 맥락');
  }
  assert.ok(articles(docs.privacy).length >= 10);
  assert.ok(articles(docs.terms).length >= 17);
  assert.ok(articles(docs.commerce).length >= 7);
});

test('문서 선택: 끈 문서는 만들지 않고, 최소 1종은 남긴다', () => {
  const s = ready();
  s.docs = { privacy: true, terms: false, commerce: false };
  const docs = TM.buildDocs(s);
  assert.ok(docs.privacy);
  assert.equal(docs.terms, null);
  assert.equal(docs.commerce, null);
  assert.deepEqual(TM.activeDocs(s).map((d) => d.id), ['privacy']);

  const none = TM.normalizeState(Object.assign({}, s, { docs: { privacy: false, terms: false, commerce: false } }));
  assert.equal(TM.activeDocs(none).length, 1);
});

test('개인정보처리방침: 선택한 수집 항목만 표에 들어가고 목적·보유 기간이 붙는다', () => {
  const s = ready();
  s.privacy.items = ['name', 'phone', 'addr'];
  s.privacy.retention = 'year3';
  const doc = TM.buildDocs(s).privacy;
  const text = TM.renderText(doc, s);

  assert.match(text, /이름/);
  assert.match(text, /휴대전화번호/);
  assert.match(text, /주소\(배송지\)/);
  assert.equal(text.includes('결제 정보(카드사'), false, '선택하지 않은 결제 정보는 빠진다');
  assert.match(text, /주소\(배송지\) \| 재화의 배송, 방문 서비스 제공 \| 3년/);
  assert.equal(text.includes('법정 보존 기간(아래 표)'), false);
  assert.match(text, /보유 기간: 수집일로부터 3년/);
  assert.equal(text.includes('개인정보 자동 수집 장치의 설치·운영 및 거부'), false, '접속 기록을 고르지 않으면 쿠키 조항이 없다');

  const art = articles(doc).find((b) => b.title.startsWith('처리하는 개인정보'));
  assert.ok(art && art.table, '수집 항목 표');
  assert.deepEqual(art.table.head, ['수집 항목', '수집 목적', '보유 기간']);
  assert.equal(art.table.rows.length, 3);
});

test('개인정보처리방침: 법정 보존·직접 입력 보유 기간', () => {
  const legal = ready();
  legal.privacy.retention = 'legal';
  legal.privacy.items = ['name', 'order', 'pay'];
  const legalText = TM.renderText(TM.buildDocs(legal).privacy, legal);
  assert.match(legalText, /전자상거래법 법정 보존 기간/);
  assert.match(legalText, /계약 또는 청약철회 등에 관한 기록 \| 5년/);
  assert.match(legalText, /표시·광고에 관한 기록 \| 6개월/);
  assert.match(legalText, /주문·상담 기록 \| .* \| 법정 보존 기간\(아래 표\)/);

  const custom = ready();
  custom.privacy.retention = 'custom';
  custom.privacy.customYears = 4;
  const customText = TM.renderText(TM.buildDocs(custom).privacy, custom);
  assert.match(customText, /보유 기간: 수집일로부터 4년/);
});

test('개인정보처리방침: 제3자 제공과 처리 위탁을 구분해 표로 만든다', () => {
  const s = ready();
  s.privacy.items = ['name', 'phone', 'email', 'addr', 'pay', 'log'];
  s.privacy.partners = {
    courier: { on: true, company: 'CJ대한통운' },
    pg: { on: true, company: '토스페이먼츠' },
    sms: { on: false, company: '문자나라' },
    email: { on: false, company: '스티비' },
    hosting: { on: false, company: '가비아' },
    cs: { on: false, company: '채널톡' },
    affiliate: { on: true, company: '(주)제휴사' }
  };
  const doc = TM.buildDocs(s).privacy;
  const text = TM.renderText(doc, s);
  assert.match(text, /제3자에게 제공합니다/);
  assert.match(text, /받는 자 \| 제공 목적 \| 제공 항목 \| 보유 기간/);
  assert.match(text, /\(주\)제휴사 \| 이벤트 공동 진행 및 경품 발송 \| 이름, 휴대전화번호/);
  assert.match(text, /수탁업체 \| 위탁 업무 \| 개인정보 항목/);
  assert.match(text, /CJ대한통운 \| 상품 배송 및 배송 조회/);
  assert.match(text, /토스페이먼츠 \| 결제 승인·취소·환불 처리/);
  assert.equal(text.includes('문자나라'), false, '체크하지 않은 업체는 빠진다');
  assert.match(text, /위탁 계약 시 개인정보 보호 관련 법령의 준수/);
});

test('개인정보처리방침: 위탁이 없으면 없다고 밝히고, 보호책임자는 대표자로 채운다', () => {
  const s = ready();
  for (const p of TM.PARTNERS) s.privacy.partners[p.id] = { on: false, company: '' };
  const text = TM.renderText(TM.buildDocs(s).privacy, s);
  assert.match(text, /현재 개인정보 처리 업무를 외부에 위탁하지 않고 있습니다/);
  assert.match(text, /제3자에게 제공합니다/);
  assert.equal(text.includes('수탁업체 | 위탁 업무'), false);
  // 제3자 제공도 없으면 동의·법령 근거 조항으로 대체
  // 제휴사까지 모두 끄면 제3자 제공 조항이 기본 문구로 바뀐다
  assert.match(text, /정보주체의 동의, 법률의 특별한 규정 등 「개인정보 보호법」 제17조/);
  assert.match(text, new RegExp('최민지 \\| 개인정보 보호책임자 \\| '));

  const withProvide = ready();
  withProvide.privacy.partners.affiliate = { on: true, company: '(주)제휴사' };
  const withProvideText = TM.renderText(TM.buildDocs(withProvide).privacy, withProvide);
  assert.match(withProvideText, /제3자에게 제공합니다/);
  assert.equal(withProvideText.includes('정보주체의 동의, 법률의 특별한 규정 등 「개인정보 보호법」 제17조'), false, '제공 표가 있으면 대체 조항은 없다');

  const officer = ready();
  officer.privacy.officer = '김보호';
  assert.match(TM.renderText(TM.buildDocs(officer).privacy, officer), /김보호 \| 개인정보 보호책임자/);
});

test('이용약관: 업종별 정의·조항이 달라지고, 유료 여부로 결제 조항이 붙는다', () => {
  const shopState = ready('shop');
  const saasState = ready('saas');
  saasState.terms.autoRenew = true;
  const digitalState = ready('digital');
  const offlineState = ready('offline');
  const shop = TM.renderText(TM.buildDocs(shopState).terms, shopState);
  const saas = TM.renderText(TM.buildDocs(saasState).terms, saasState);
  const digital = TM.renderText(TM.buildDocs(digitalState).terms, digitalState);
  const offline = TM.renderText(TM.buildDocs(offlineState).terms, offlineState);

  assert.match(shop, /"재화"란/);
  assert.match(shop, /유료 서비스 및 결제/);
  assert.match(shop, /청약철회 및 환불/);

  assert.match(saas, /"유료 서비스"란/);
  assert.match(saas, /자동으로 갱신/);
  assert.match(saas, /구독/);

  assert.match(digital, /"콘텐츠"란/);
  assert.match(digital, /제3자에게 판매·배포·공유/);

  assert.match(offline, /"예약"이란/);
  assert.equal(offline.includes('유료 서비스 및 결제'), false, '무료 매장은 결제 조항 없음');
  assert.equal(offline.includes('청약철회 및 환불'), false);

  for (const text of [shop, saas, digital, offline]) {
    assert.match(text, /제1조 \(목적\)/);
    assert.match(text, /준거법 및 재판관할/);
    assert.match(text, /대한민국 법률에 따라/);
  }
});

test('이용약관: 자동 갱신을 끄면 갱신 조항이 빠진다', () => {
  const s = ready('saas');
  s.terms.autoRenew = false;
  const text = TM.renderText(TM.buildDocs(s).terms, s);
  assert.equal(text.includes('자동으로 갱신'), false);
  s.terms.autoRenew = true;
  assert.match(TM.renderText(TM.buildDocs(s).terms, s), /자동으로 갱신/);
});

test('교환·환불·배송 규정: 업종별 배송·제공 방식과 청약철회 제한', () => {
  const shopState = ready('shop');
  shopState.commerce.withdrawDays = 14;
  const shop = TM.renderText(TM.buildDocs(shopState).commerce, shopState);
  assert.match(shop, /제2조 \(배송\)/);
  assert.match(shop, /배송 방법: 택배/);
  assert.match(shop, /배송 기간: 결제 확인일로부터 2~3영업일/);
  assert.match(shop, /배송 비용: 3,000원/);
  assert.match(shop, /무료 배송 기준: 50,000원 이상/);
  assert.match(shop, /14일 이내/);
  assert.match(shop, /사업자등록번호/);
  assert.match(shop, /통신판매업 신고번호/);
  assert.equal(shop.includes('디지털 콘텐츠의 제공이 시작된 경우'), false, '쇼핑몰은 디지털 제한 없음');

  const digitalState = ready('digital');
  digitalState.commerce.digitalNoRefund = true;
  const digital = TM.renderText(TM.buildDocs(digitalState).commerce, digitalState);
  assert.match(digital, /제2조 \(콘텐츠의 제공 방법\)/);
  assert.match(digital, /배송이 이루어지지 않는 무형의 디지털 콘텐츠/);
  assert.match(digital, /다운로드 링크의 유효기간은 제공일로부터 30일/);
  assert.match(digital, /디지털 콘텐츠의 제공이 시작된 경우/);
  assert.match(digital, /구매 전에 이를 확인한 경우에 한하여/);

  const noLimit = ready('digital');
  noLimit.commerce.digitalNoRefund = false;
  const noLimitText = TM.renderText(TM.buildDocs(noLimit).commerce, noLimit);
  assert.equal(noLimitText.includes('제공이 시작된 경우 (다운로드 또는 열람을 시작한 때)'), false);
  assert.equal(noLimitText.includes('구매 전에 이를 확인한 경우에 한하여'), false);

  const saasState = ready('saas');
  const saas = TM.renderText(TM.buildDocs(saasState).commerce, saasState);
  assert.match(saas, /제2조 \(서비스의 제공 방법\)/);
  assert.match(saas, /결제 완료 즉시 이용 가능/);
  assert.match(saas, /일할 계산하여 환불/);

  const offlineState = ready('offline');
  const offline = TM.renderText(TM.buildDocs(offlineState).commerce, offlineState);
  assert.match(offline, /제2조 \(이용 방법 및 예약\)/);
  assert.match(offline, /노쇼/);
  assert.match(offline, /방문일 1일 전까지 무료/);
});

test('업종별 문구: 목적·청약철회·환급이 파는 것에 맞게 바뀐다', () => {
  const shopState = ready('shop');
  const shopPrivacy = TM.renderText(TM.buildDocs(shopState).privacy, shopState);
  assert.match(shopPrivacy, /재화·서비스 제공: 주문 처리, 결제, 배송/);

  const digitalState = ready('digital');
  const digitalPrivacy = TM.renderText(TM.buildDocs(digitalState).privacy, digitalState);
  assert.match(digitalPrivacy, /콘텐츠 제공: 결제, 다운로드 링크·수강 계정 발급/);
  const digitalCommerce = TM.renderText(TM.buildDocs(digitalState).commerce, digitalState);
  assert.match(digitalCommerce, /콘텐츠의 제공이 시작된 날\(다운로드 링크를 받은 날\)부터 7일 이내/);
  assert.equal(digitalCommerce.includes('재화를 공급받은 날부터 7일'), false);
  assert.match(digitalCommerce, /청약철회 의사를 확인한 날로부터 3영업일 이내에 대금을 환급/);
  assert.match(digitalCommerce, /위약금 등 소비자가 부담하여야 하는 비용/);

  const saasState = ready('saas');
  const saasCommerce = TM.renderText(TM.buildDocs(saasState).commerce, saasState);
  assert.match(saasCommerce, /유료 서비스의 이용이 시작된 날부터 7일 이내/);

  const shopTerms = TM.renderText(TM.buildDocs(shopState).terms, shopState);
  assert.match(shopTerms, /재화의 청약철회·교환·환불은 「교환·환불·배송 규정」에서 정한 바에 따릅니다/);
});

test('보유 기간 표: 법정 보존을 골라도 회원 정보는 탈퇴 시까지로 적는다', () => {
  const s = ready();
  s.privacy.retention = 'legal';
  s.privacy.items = ['name', 'phone', 'pay', 'order', 'log'];
  const text = TM.renderText(TM.buildDocs(s).privacy, s);
  assert.match(text, /\| 이름 \| .* \| 회원 탈퇴 시까지 \|/);
  assert.match(text, /\| 휴대전화번호 \| .* \| 회원 탈퇴 시까지 \|/);
  assert.match(text, /\| 결제 정보\(카드사·승인번호 등\) \| .* \| 법정 보존 기간\(아래 표\) \|/);
  assert.match(text, /\| 주문·상담 기록 \| .* \| 법정 보존 기간\(아래 표\) \|/);
  assert.match(text, /\| 접속 기록\(IP·기기 정보·방문 일시\) \| .* \| 3개월 \|/);
});

test('검증: 온라인 판매 업종이면 통신판매업 신고번호를 권고한다', () => {
  for (const id of ['shop', 'saas', 'digital']) {
    const s = ready(id);
    s.biz.mailOrder = '';
    assert.ok(TM.validate(s).some((w) => w.level === 'warn' && w.field === 'biz.mailOrder'), id);
  }
  const offline = ready('offline');
  offline.biz.mailOrder = '';
  assert.equal(TM.validate(offline).some((w) => w.field === 'biz.mailOrder'), false);
});

test('법적 가드: 모든 문서 형식에 참고용 초안·전문가 확인 안내가 들어간다', () => {
  const s = ready();
  const docs = TM.buildDocs(s);
  for (const id of TM.DOC_LIST) {
    const doc = docs[id];
    for (const out of [TM.renderText(doc, s), TM.renderMarkdown(doc, s), TM.renderHtml(doc, s), TM.renderStandalone(doc, s)]) {
      assert.ok(out.includes('법률 자문이 아닙니다'), id + ' 면책 문구');
      assert.ok(out.includes('전문가와 확인하세요'), id + ' 전문가 확인');
    }
    assert.ok(TM.renderHtml(doc, s).includes('서버로 전송·저장되지 않으며'), id + ' 서버 미저장 안내');
  }
  assert.match(TM.DISCLAIMER, /참고용 초안/);
});

test('XSS: 입력값은 HTML·단독 HTML에서 모두 이스케이프된다', () => {
  const s = ready();
  s.biz.name = '<script>alert("x")</script>';
  s.biz.service = '<img src=x onerror=alert(1)>';
  s.biz.addr = '"><svg onload=alert(1)> | 서울';
  s.privacy.partners.courier = { on: true, company: '<b>CJ</b>' };
  s.privacy.items = ['name', 'addr'];
  const docs = TM.buildDocs(s);
  for (const id of TM.DOC_LIST) {
    const html = TM.renderHtml(docs[id], s);
    const standalone = TM.renderStandalone(docs[id], s);
    for (const out of [html, standalone]) {
      assert.equal(out.includes('<script>alert'), false, id + ' script 주입');
      assert.equal(out.includes('<img src=x'), false, id + ' img 주입');
      assert.equal(out.includes('<svg onload'), false, id + ' svg 주입');
    }
    assert.match(html, /&lt;script&gt;alert\(&quot;x&quot;\)&lt;\/script&gt;/);
  }
  const privacy = TM.renderHtml(docs.privacy, s);
  assert.equal(privacy.includes('<b>CJ</b>'), false, '위탁 업체명 이스케이프');
  assert.match(privacy, /&lt;b&gt;CJ&lt;\/b&gt;/);
  // 일반 텍스트는 붙여넣기용이므로 원문을 유지한다
  assert.match(TM.renderText(docs.privacy, s), /<script>alert/);
  // 마크다운 표 구분자 이스케이프
  const md = TM.renderMarkdown(docs.commerce, s);
  assert.ok(md.includes('\\|'), '표 안의 | 이스케이프');
});

test('검증: 누락 필드·형식 오류는 error, 보완 권장은 warn', () => {
  const empty = TM.blankState();
  const errors = TM.validate(empty).filter((w) => w.level === 'error').map((w) => w.field);
  assert.ok(errors.includes('biz.name'));
  assert.ok(errors.includes('biz.owner'));
  assert.ok(errors.includes('biz.email'));
  assert.ok(errors.includes('biz.phone'));

  const badEmail = ready();
  badEmail.biz.email = 'not-an-email';
  assert.ok(TM.validate(badEmail).some((w) => w.level === 'error' && w.field === 'biz.email'));

  const shortPhone = ready();
  shortPhone.biz.phone = '123';
  assert.ok(TM.validate(shortPhone).some((w) => w.level === 'error' && w.field === 'biz.phone'));

  const noItems = ready();
  noItems.privacy.items = [];
  assert.ok(TM.validate(noItems).some((w) => w.level === 'error' && w.field === 'privacy.items'));

  const badBizNo = ready();
  badBizNo.biz.bizNo = '124-81-00997';
  assert.ok(TM.validate(badBizNo).some((w) => w.level === 'warn' && w.field === 'biz.bizNo'));

  const shop = ready('shop');
  shop.biz.mailOrder = '';
  assert.ok(TM.validate(shop).some((w) => w.level === 'warn' && w.field === 'biz.mailOrder'));

  const partner = ready();
  partner.privacy.partners.affiliate = { on: true, company: '' };
  assert.ok(TM.validate(partner).some((w) => w.level === 'warn' && w.field === 'partner.affiliate'));

  const payNoPg = ready();
  payNoPg.privacy.partners.pg = { on: false, company: '' };
  assert.ok(TM.validate(payNoPg).some((w) => w.level === 'warn' && w.field === 'partner.pg'));

  const digital = ready('digital');
  digital.commerce.digitalNoRefund = true;
  assert.ok(TM.validate(digital).some((w) => w.level === 'warn' && w.field === 'commerce.digitalNoRefund'));

  const sample = TM.sampleState('shop');
  assert.equal(TM.validate(sample).filter((w) => w.level === 'error').length, 0);
  assert.equal(TM.hasErrors(TM.validate(sample)), false);
  assert.equal(TM.hasErrors(TM.validate(empty)), true);
});

test('일반 텍스트: 제목·시행일·조문·면책이 순서대로 들어가고 HTML 태그가 없다', () => {
  const s = ready();
  const text = TM.renderText(TM.buildDocs(s).privacy, s);
  const lines = text.split('\n');
  assert.equal(lines[0], '개인정보처리방침');
  assert.equal(lines[1], '하루상회');
  assert.match(lines[2], /^시행일: \d{4}년 \d{1,2}월 \d{1,2}일$/);
  assert.match(text, /제1조 \(목적\)/);
  assert.match(text, /^ {2}1\. 회원 가입 및 관리/m);
  assert.match(text, /부칙/);
  assert.match(text, /법률 자문이 아닙니다/);
  assert.equal(/<\/?(p|div|span|h1)>/.test(text), false, 'HTML 태그 없음');
  assert.ok(text.trim().endsWith('.') || text.trim().endsWith('다.'), '문서가 문장으로 끝난다');
});

test('마크다운: 제목·인용·표·강조가 문법에 맞게 나온다', () => {
  const s = ready();
  const md = TM.renderMarkdown(TM.buildDocs(s).privacy, s);
  assert.match(md, /^# 개인정보처리방침/);
  assert.match(md, /^> 하루상회\(이하/m);
  assert.match(md, /^## 제1조 \(목적\)$/m);
  assert.match(md, /^\| 수집 항목 \| 수집 목적 \| 보유 기간 \|$/m);
  assert.match(md, /^\| --- \| --- \| --- \|$/m);
  assert.match(md, /시행일 \d{4}년/);
  assert.match(md, /^\*\*하루상회\*\* /m);
  assert.match(md, /^\*본 문서는 .*초안입니다/m);
  assert.match(md, /^\*본 생성기는 .*법률 자문이 아닙니다/m);
  assert.equal(md.includes('<p>'), false);
});

test('HTML 코드: 스타일 포함 조각이고 표·면책·시행일이 들어간다', () => {
  const s = ready();
  const html = TM.renderHtml(TM.buildDocs(s).commerce, s);
  assert.match(html, /^<article class="ykw-doc" data-doc="commerce">/);
  assert.match(html, /<style>/);
  assert.match(html, /\.ykw-doc/);
  assert.match(html, /<h1 class="ykw-title">교환·환불·배송 규정<\/h1>/);
  assert.match(html, /<table>/);
  assert.match(html, /<th scope="col">/);
  assert.match(html, /class="ykw-disclaimer"/);
  assert.match(html, /124-81-00998/);
  assert.equal(/<script/i.test(html.replace(/alert/g, '')), false, '스크립트 없음');
});

test('단독 HTML: 완결된 문서이고 외부 의존성이 없다', () => {
  const s = ready();
  const docs = TM.buildDocs(s);
  for (const id of TM.DOC_LIST) {
    const html = TM.renderStandalone(docs[id], s);
    assert.match(html, /^<!DOCTYPE html>/);
    assert.match(html, /<html lang="ko">/);
    assert.match(html, /<meta charset="utf-8">/);
    assert.match(html, /<meta name="viewport"/);
    assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
    assert.match(html, new RegExp('<title>' + TM.DOC_TYPES[id].name + ' — 하루상회</title>'));
    assert.match(html, /@media print/);
    assert.match(html, /@page\{size:A4/);
    assert.match(html, /법률 자문이 아닙니다/);
    assert.equal(/<link[^>]+href="https?:/.test(html), false, id + ' 외부 CSS 없음');
    assert.equal(/<script/.test(html), false, id + ' 스크립트 없음');
    assert.equal(/src="https?:/.test(html), false, id + ' 외부 리소스 없음');
  }
});

test('3종 합본 HTML: 세 문서가 한 파일에 순서대로 들어간다', () => {
  const s = ready();
  const docs = TM.activeDocs(s);
  const html = TM.renderStandaloneAll(docs, s);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.deepEqual(docs.map((d) => d.id), ['privacy', 'terms', 'commerce']);
  const positions = ['개인정보처리방침', '서비스 이용약관', '교환·환불·배송 규정'].map((name) => html.indexOf('<h1 class="ykw-title">' + name));
  assert.ok(positions.every((p) => p > 0), '세 문서 제목');
  assert.ok(positions[0] < positions[1] && positions[1] < positions[2], '문서 순서');
  assert.match(html, /break-before:page/);
});

test('문서 통계·파일명·날짜·번호 형식', () => {
  const s = ready();
  const doc = TM.buildDocs(s).privacy;
  const stats = TM.docStats(doc);
  assert.ok(stats.articles >= 10);
  assert.ok(stats.chars > 1500);
  assert.equal(TM.fileName(doc, s), '약관한장_개인정보처리방침_하루상회.html');
  assert.equal(TM.allFileName(s), '약관한장_3종합본_하루상회.html');
  assert.equal(TM.fileName(doc, TM.blankState()), '약관한장_개인정보처리방침_내사업.html');

  const weird = ready();
  weird.biz.name = '하루/상회: "*?<>|';
  assert.equal(TM.fileName(doc, weird), '약관한장_개인정보처리방침_하루상회.html');

  assert.equal(TM.formatDateKo('2026-12-01'), '2026년 12월 1일');
  assert.equal(TM.formatDateKo('nope'), '');
  assert.equal(TM.formatBizNo('1248100998'), '124-81-00998');
  assert.equal(TM.formatPhone('01012345678'), '010-1234-5678');
  assert.equal(TM.formatPhone('0212345678'), '02-1234-5678');
  assert.equal(TM.emailValid('a@b.co'), true);
  assert.equal(TM.emailValid('a@b'), false);
  assert.equal(TM.bizNoValid('124-81-00998'), true);
  assert.equal(TM.bizNoValid('124-81-00997'), false);
  assert.equal(TM.bizNoValid('123'), false);
  assert.ok(TM.todayISO().match(/^\d{4}-\d{2}-\d{2}$/));
});

test('빈 상태에서도 문서가 만들어지고 (미입력) 안내가 나온다', () => {
  const empty = TM.blankState();
  empty.privacy.items = ['name', 'email'];
  const docs = TM.buildDocs(empty);
  const text = TM.renderText(docs.commerce, empty);
  assert.match(text, /\(상호 미입력\)|\(미입력\)/);
  assert.match(text, /법률 자문이 아닙니다/);
  assert.ok(articles(docs.privacy).length >= 8);
  assert.equal(TM.renderText(docs.privacy, empty).includes('처리하는 개인정보의 항목'), true);
});

test('문서 머리말은 상태 없이 렌더링해도 처음 만든 상호·시행일을 유지한다', () => {
  const s = ready();
  const doc = TM.buildDocs(s).privacy;
  const text = TM.renderText(doc);
  assert.equal(text.split('\n')[1], '하루상회');
  assert.match(text.split('\n')[2], /^시행일: 2026년/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const QM = require('../assets/core.js');

/* ------------------------------------------------------------------ 한글 금액 */

test('한글 금액: 기본 단위와 0·10·100 처리', () => {
  assert.equal(QM.numberToKorean(0), '영');
  assert.equal(QM.numberToKorean(1), '일');
  assert.equal(QM.numberToKorean(10), '일십');
  assert.equal(QM.numberToKorean(15), '일십오');
  assert.equal(QM.numberToKorean(100), '일백');
  assert.equal(QM.numberToKorean(105), '일백오');
  assert.equal(QM.numberToKorean(1004), '일천사');
  assert.equal(QM.numberToKorean(10000), '일만');
  assert.equal(QM.numberToKorean(10001), '일만일');
});

test('한글 금액: 만·억·조 자리와 금액 표기', () => {
  assert.equal(QM.numberToKorean(120000), '일십이만');
  assert.equal(QM.numberToKorean(1234567), '일백이십삼만사천오백육십칠');
  assert.equal(QM.numberToKorean(1000000), '일백만');
  assert.equal(QM.numberToKorean(100000000), '일억');
  assert.equal(QM.numberToKorean(1200000000000), '일조이천억');
  assert.equal(QM.amountInKorean(3135000), '일금 삼백일십삼만오천원정');
  assert.equal(QM.amountInKorean(0), '일금 영원정');
  assert.equal(QM.amountInKoreanWithNumber(967000), '일금 구십육만칠천원정(967,000원)');
});

test('숫자 표기: 천 단위 쉼표와 원 표기', () => {
  assert.equal(QM.formatNumber(0), '0');
  assert.equal(QM.formatNumber(1234567), '1,234,567');
  assert.equal(QM.formatNumber(-1234567), '-1,234,567');
  assert.equal(QM.formatNumber(999.6), '1,000', '원 단위 반올림');
  assert.equal(QM.won(2400000), '2,400,000원');
});

test('입력값 파싱: 쉼표·원·공백이 섞여도 숫자로 읽는다', () => {
  assert.equal(QM.num('1,200,000원'), 1200000);
  assert.equal(QM.num(' 350,000 '), 350000);
  assert.equal(QM.num(''), 0);
  assert.equal(QM.num('abc'), 0);
  assert.equal(QM.num('1.5'), 1.5);
  assert.equal(QM.num(null), 0);
  assert.equal(QM.num(-5000), -5000);
});

/* ---------------------------------------------------------------- 사업자번호 */

test('사업자번호: 형식·검증 숫자', () => {
  assert.equal(QM.formatBizNo('1248100998'), '124-81-00998');
  assert.equal(QM.formatBizNo('124-81-00998'), '124-81-00998');
  assert.equal(QM.formatBizNo('123'), '123');
  assert.equal(QM.formatBizNo('12345'), '123-45');
  assert.equal(QM.formatBizNo('12345678901234'), '123-45-67890', '10자리까지만');
  assert.equal(QM.isValidBizNo('124-81-00998'), true, '삼성전자 번호');
  assert.equal(QM.isValidBizNo('123-45-67891'), true);
  assert.equal(QM.isValidBizNo('123-45-67890'), false, '체크 숫자 불일치');
  assert.equal(QM.isValidBizNo('1234'), false);
  assert.equal(QM.isValidBizNo(''), false);
});

test('전화번호: 010·지역번호에 맞춰 끊는다', () => {
  assert.equal(QM.formatPhone('01023456789'), '010-2345-6789');
  assert.equal(QM.formatPhone('0212345678'), '02-1234-5678');
  assert.equal(QM.formatPhone('010-2345-6789'), '010-2345-6789');
});

/* --------------------------------------------------------------------- 날짜 */

test('날짜: 오늘·더하기·한글 표기·과거 판정', () => {
  assert.match(QM.todayISO(), /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(QM.todayISO(new Date(2026, 0, 5)), '2026-01-05');
  assert.equal(QM.addDaysISO('2026-12-25', 7), '2027-01-01');
  assert.equal(QM.addDaysISO('2026-02-27', 2), '2026-03-01');
  assert.equal(QM.dateKor('2026-12-01'), '2026년 12월 1일');
  assert.equal(QM.dateKor(''), '');
  assert.equal(QM.isoFromText('2026-12-15까지'), '2026-12-15');
  assert.equal(QM.isPastDate('2026-11-30까지', '2026-12-01'), true);
  assert.equal(QM.isPastDate('2026-12-15까지', '2026-12-01'), false);
  assert.equal(QM.isPastDate('협의', '2026-12-01'), false);
});

/* --------------------------------------------------------------------- 계산 */

const one = (price, qty) => [{ name: '항목', spec: '', qty: qty === undefined ? 1 : qty, price }];

test('계산: 부가세 10% 별도', () => {
  const c = QM.calcTotals(one(1000000), 'separate');
  assert.equal(c.supply, 1000000);
  assert.equal(c.vat, 100000);
  assert.equal(c.total, 1100000);
  assert.equal(c.net, 1100000);
  assert.equal(c.deduction, 0);
  assert.equal(c.count, 1);
});

test('계산: 부가세 포함이면 총액에서 공급가액을 되돌린다', () => {
  const c = QM.calcTotals(one(1000000), 'included');
  assert.equal(c.total, 1000000);
  assert.equal(c.supply, 909091);
  assert.equal(c.vat, 90909);
  assert.equal(c.supply + c.vat, c.total, '공급가액+세액=총액');
});

test('계산: 3.3% 원천징수 (소득세 3% + 지방소득세 0.3%)', () => {
  const c = QM.calcTotals(one(1000000), 'withholding');
  assert.equal(c.total, 1000000);
  assert.equal(c.vat, 0);
  assert.equal(c.withholding.income, 30000);
  assert.equal(c.withholding.local, 3000);
  assert.equal(c.deduction, 33000);
  assert.equal(c.net, 967000);
});

test('계산: 3.3%는 원 미만을 버린다', () => {
  const c = QM.calcTotals(one(33333), 'withholding');
  assert.equal(c.withholding.income, 999, 'floor(999.99)');
  assert.equal(c.withholding.local, 99, 'floor(99.9)');
  assert.equal(c.net, 33333 - 999 - 99);
});

test('계산: 품목 여러 개 · 소수 수량 · 합계 일치', () => {
  const items = [
    { name: '로고', spec: '시안 2종', qty: 1, price: 1200000 },
    { name: '패키지', spec: 'A4', qty: 3, price: 250000 },
    { name: '영상', spec: '60초', qty: 1.5, price: 600000 }
  ];
  const sep = QM.calcTotals(items, 'separate');
  assert.equal(sep.supply, 1200000 + 750000 + 900000);
  assert.equal(sep.vat, 120000 + 75000 + 90000);
  assert.equal(sep.total, sep.supply + sep.vat);
  assert.equal(sep.count, 3);

  const inc = QM.calcTotals(items, 'included');
  assert.equal(inc.total, 2850000);
  assert.equal(inc.supply + inc.vat, inc.total);
  assert.equal(inc.lines.every((l) => l.supply + l.vat === l.total), true);
});

test('계산: 빈 줄은 무시하고 음수(할인)도 계산한다', () => {
  const items = [
    { name: '개발', spec: '', qty: 1, price: 3000000 },
    { name: '', spec: '', qty: 1, price: 0 },
    { name: '재계약 할인', spec: '', qty: 1, price: -300000 }
  ];
  const c = QM.calcTotals(items, 'separate');
  assert.equal(c.count, 2);
  assert.equal(c.supply, 2700000);
  assert.equal(c.vat, 300000 - 30000);
  assert.equal(c.total, 2970000);
});

test('계산: 품목이 없으면 모두 0', () => {
  const c = QM.calcTotals([], 'separate');
  assert.deepEqual([c.supply, c.vat, c.total, c.count, c.net], [0, 0, 0, 0, 0]);
  const c2 = QM.calcTotals([{ name: '', spec: '', qty: 1, price: 0 }], 'withholding');
  assert.equal(c2.total, 0);
  assert.equal(c2.net, 0);
});

test('계산: 업종 샘플 금액이 문서와 맞는다', () => {
  const design = QM.calcTotals(QM.presetById('design').items, 'separate');
  assert.equal(design.total, 3135000);

  const consult = QM.calcTotals(QM.presetById('consult').items, 'withholding');
  assert.equal(consult.total, 2450000);
  assert.equal(consult.deduction, 80850);
  assert.equal(consult.net, 2369150);

  const marketing = QM.calcTotals(QM.presetById('marketing').items, 'included');
  assert.equal(marketing.total, 1820000);
  assert.equal(marketing.supply, 1654545);
});

/* --------------------------------------------------------------------- 검증 */

test('검증: 빈 문서는 품목 오류를 낸다', () => {
  const doc = QM.newDoc('quote', '2026-12-01');
  const list = QM.validate(doc, { today: '2026-12-01' });
  assert.equal(QM.hasError(list), true);
  assert.ok(list.some((w) => w.level === 'error' && /품목/.test(w.message)));
  assert.ok(list.some((w) => /대표자명/.test(w.message)));
});

test('검증: 지난 유효기간·잘못된 사업자번호는 경고', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  doc.supplier.bizNo = '123-45-67890';
  doc.extra = '2026-11-01까지';
  const list = QM.validate(doc, { today: '2026-12-01' });
  assert.equal(QM.hasError(list), false);
  assert.ok(list.some((w) => w.field === 'supplier.bizNo' && /검증 숫자/.test(w.message)));
  assert.ok(list.some((w) => w.field === 'extra' && /유효기간이 지난/.test(w.message)));
});

test('검증: 품명이 빈 품목은 오류', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  doc.items.push({ name: '', spec: '', qty: 1, price: 50000 });
  const list = QM.validate(doc, { today: '2026-12-01' });
  assert.equal(QM.hasError(list), true);
  assert.ok(list.some((w) => /품명이 비어/.test(w.message)));
});

test('검증: 품목이 많거나 비고가 길면 한 장 인쇄 경고', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  while (doc.items.length < 9) doc.items.push({ name: '추가 품목', spec: '', qty: 1, price: 10000 });
  doc.note = '가'.repeat(201);
  const list = QM.validate(doc, { today: '2026-12-01' });
  assert.equal(QM.hasError(list), false);
  assert.ok(list.some((w) => /A4 한 장을 넘길 수/.test(w.message)));
  assert.ok(list.some((w) => w.field === 'note' && /비고가 깁니다/.test(w.message)));
});

/* --------------------------------------------------------------------- 정규화 */

test('정규화: 모르는 값은 기본값으로, 품목은 상한까지', () => {
  const many = [];
  for (let i = 0; i < 60; i++) many.push({ name: '품목' + i, qty: 1, price: 1000 });
  const doc = QM.normalizeDoc({ type: 'weird', taxMode: 'weird', items: many, stamp: { shape: 'triangle', color: 'red' } });
  assert.equal(doc.type, 'quote');
  assert.equal(doc.taxMode, 'separate');
  assert.equal(doc.items.length, QM.MAX_ITEMS_HARD);
  assert.equal(doc.stamp.shape, 'circle');
  assert.equal(doc.stamp.color, '#c2261f');
  assert.equal(doc.v, QM.VERSION);
});

test('정규화: 품목이 없으면 빈 줄 하나를 만든다', () => {
  const doc = QM.normalizeDoc({ type: 'invoice' });
  assert.equal(doc.items.length, 1);
  assert.equal(doc.items[0].name, '');
  assert.equal(doc.type, 'invoice');
});

test('샘플 문서: 업종 4종 모두 품목·상호·비고가 채워진다', () => {
  assert.equal(QM.PRESETS.length, 4);
  for (const id of ['design', 'dev', 'marketing', 'consult']) {
    const doc = QM.sampleDoc(id, '2026-12-01');
    assert.equal(doc.preset, id);
    assert.ok(doc.items.length >= 3, id + ' 품목 3개 이상');
    assert.ok(doc.supplier.name.length > 0);
    assert.ok(doc.client.name.length > 0);
    assert.ok(doc.note.length > 0);
    assert.equal(doc.sample, true);
    assert.match(doc.extra, /까지$/, id + ' 유효기간은 날짜');
    assert.equal(QM.isValidBizNo(doc.supplier.bizNo), true, id + ' 사업자번호 검증 통과');
    assert.equal(QM.validate(doc, { today: '2026-12-01' }).length, 0, id + ' 경고 없음');
  }
  assert.equal(QM.sampleDoc('consult', '2026-12-01').taxMode, 'withholding');
  assert.equal(QM.sampleDoc('marketing', '2026-12-01').taxMode, 'included');
});

/* --------------------------------------------------------------------- 직인 */

test('직인: 원형은 글자를 세로로, 사각은 가로로 그린다', () => {
  const circle = QM.stampSvg({ text: '김봄', shape: 'circle' });
  assert.match(circle, /^<svg class="stamp__svg"/);
  assert.equal((circle.match(/<circle/g) || []).length, 2, '겹 테두리 2개');
  assert.equal((circle.match(/<text/g) || []).length, 2, '글자 2개');
  assert.match(circle, />김</);
  assert.match(circle, /aria-label="직인 김봄"/);

  const square = QM.stampSvg({ text: '스튜디오봄', shape: 'square' });
  assert.equal((square.match(/<rect/g) || []).length, 2);
  assert.equal((square.match(/<text/g) || []).length, 1, '사각은 한 줄');
  assert.match(square, />스튜디오봄</);
});

test('직인: 글자가 없으면 그리지 않고, HTML은 이스케이프한다', () => {
  assert.equal(QM.stampSvg({ text: '   ' }), '');
  assert.equal(QM.stampSvg({}), '');
  const evil = QM.stampSvg({ text: '<b>' });
  assert.equal(evil.includes('<b>'), false);
  assert.match(evil, /&lt;b&gt;/);
  assert.equal((evil.match(/<text/g) || []).length, 3, '한 글자씩');
});

test('직인: 대표자명이 없으면 상호로, 둘 다 없으면 비운다', () => {
  const doc = QM.newDoc('quote', '2026-12-01');
  doc.supplier.name = '스튜디오 봄';
  assert.equal(QM.stampTextOf(doc), '스튜디오 봄');
  doc.supplier.owner = '김봄';
  assert.equal(QM.stampTextOf(doc), '김봄');
  doc.stamp.text = '직인글자';
  assert.equal(QM.stampTextOf(doc), '직인글자');
});

/* ---------------------------------------------------------------- 문서 HTML */

test('문서 HTML: 견적서 표준 요소가 모두 있다', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  const c = QM.calcTotals(doc.items, doc.taxMode);
  const html = QM.sheetHtml(doc, c);

  assert.match(html, /<article class="sheet" data-type="quote" data-tax="separate"/);
  assert.match(html, /<h2 class="sheet__type">견적서<\/h2>/);
  assert.match(html, /QUOTATION/);
  assert.match(html, /견적일자/);
  assert.match(html, /유효기간/);
  assert.match(html, /공급자/);
  assert.match(html, /받는 곳/);
  assert.match(html, /사업자번호/);
  assert.match(html, /입금계좌/);
  assert.match(html, /<table class="sheet__items">/);
  assert.match(html, /품명/);
  assert.match(html, /규격/);
  assert.match(html, /공급가액/);
  assert.match(html, /세액/);
  assert.match(html, /일금 삼백일십삼만오천원정/);
  assert.match(html, /스튜디오 봄/);
  assert.match(html, /시안 2종 · 수정 2회/);
  assert.match(html, /위와 같이 견적합니다/);
  assert.match(html, /2026년 12월 1일/);
  assert.match(html, /stamp__svg/);
  assert.match(html, /예시 값입니다/);
});

test('문서 HTML: 문서 종류에 따라 제목·날짜 항목이 바뀐다', () => {
  const base = QM.sampleDoc('dev', '2026-12-01');
  const inv = QM.normalizeDoc(Object.assign({}, base, { type: 'invoice', docNo: 'I-20261201-01' }));
  const html = QM.sheetHtml(inv, QM.calcTotals(inv.items, inv.taxMode));
  assert.match(html, /<h2 class="sheet__type">청구서<\/h2>/);
  assert.match(html, /청구일자/);
  assert.match(html, /입금기한/);
  assert.match(html, /INVOICE/);
  assert.match(html, /위 금액을 청구합니다/);
  assert.match(html, /I-20261201-01/);

  const st = QM.normalizeDoc(Object.assign({}, base, { type: 'statement' }));
  const html2 = QM.sheetHtml(st, QM.calcTotals(st.items, st.taxMode));
  assert.match(html2, /거래명세서/);
  assert.match(html2, /거래일자/);
  assert.match(html2, /거래조건/);
});

test('문서 HTML: 3.3% 모드는 세액 열 대신 금액 열과 공제 내역을 쓴다', () => {
  const doc = QM.sampleDoc('consult', '2026-12-01');
  const html = QM.sheetHtml(doc, QM.calcTotals(doc.items, doc.taxMode));
  assert.equal(html.includes('>세액<'), false, '세액 열 없음');
  assert.match(html, />금액</);
  assert.match(html, /소득세 \(3%\)/);
  assert.match(html, /지방소득세 \(0\.3%\)/);
  assert.match(html, /실지급액/);
  assert.match(html, /2,369,150/);
  assert.match(html, /실지급액 일금 이백삼십육만구천일백오십원정/, '실지급액 한글 표기');
  assert.match(html, /원천징수 3\.3% 공제/);
});

test('문서 HTML: 부가세 포함 모드는 합계가 단가 합계와 같다', () => {
  const doc = QM.sampleDoc('marketing', '2026-12-01');
  const c = QM.calcTotals(doc.items, doc.taxMode);
  const html = QM.sheetHtml(doc, c);
  assert.match(html, /부가세 \(10% 포함\)/);
  assert.match(html, /1,654,545/, '공급가액');
  assert.match(html, /165,455/, '부가세');
  assert.match(html, /1,820,000/, '합계');
  assert.match(html, /부가세 포함\(10%\)/);
});

test('문서 HTML: 사용자가 넣은 HTML은 실행되지 않는다', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  doc.title = '<script>alert(1)</script>';
  doc.items[0].name = '<img src=x onerror="alert(1)">';
  doc.note = '<b>굵게</b>';
  doc.footer = '</article><script>bad()</script>';
  doc.client.name = '"><svg onload=alert(1)>';
  doc.stamp.text = '<i>';
  const html = QM.sheetHtml(doc, QM.calcTotals(doc.items, doc.taxMode));
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('<svg onload'), false);
  assert.equal(html.includes('<b>굵게</b>'), false);
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(html, /&lt;b&gt;굵게&lt;\/b&gt;/);
});

test('문서 HTML: 직인을 끄면 자리만 남고, 품목이 없으면 안내 줄', () => {
  const doc = QM.newDoc('quote', '2026-12-01');
  doc.supplier.name = '내 상호';
  doc.supplier.owner = '김봄';
  doc.stamp.show = false;
  const html = QM.sheetHtml(doc, QM.calcTotals(doc.items, doc.taxMode));
  assert.equal(html.includes('stamp__svg'), false);
  assert.match(html, /sheet__stamp--empty/);
  assert.match(html, /품목을 입력하면 이 자리에 표가 만들어집니다/);
  assert.match(html, /일금 영원정/);
});

/* ---------------------------------------------------------------- 공유 문구 */

test('공유 문구: 견적서 합계·유효기간이 들어간다', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  const text = QM.shareText(doc);
  assert.match(text, /^\[견적서\] 브랜드 디자인·영상 제작 견적/);
  assert.match(text, /보내는 곳: 스튜디오 봄 김봄/);
  assert.match(text, /받는 곳: \(주\)온도커피/);
  assert.match(text, /내용: 브랜드 로고 디자인 외 2건/);
  assert.match(text, /합계금액: 3,135,000원 \(부가세 별도\)/);
  assert.match(text, /유효기간: 2026-12-16까지/);
  assert.match(text, /첨부한 견적서 파일\(PDF\)/);
});

test('공유 문구: 청구서는 계좌, 3.3%는 실지급액을 알려 준다', () => {
  const doc = QM.sampleDoc('consult', '2026-12-01');
  doc.type = 'invoice';
  const text = QM.shareText(doc);
  assert.match(text, /^\[청구서\]/);
  assert.match(text, /청구금액: 2,450,000원/);
  assert.match(text, /원천징수 3\.3%: -80,850원/);
  assert.match(text, /실지급액: 2,369,150원/);
  assert.match(text, /입금 계좌: 하나은행/);
  assert.match(text, /입금기한:/);
});

/* ------------------------------------------------------------- 저장·복원 */

test('JSON: 저장 → 복원 왕복에서 값이 그대로다', () => {
  const doc = QM.sampleDoc('design', '2026-12-01');
  doc.note = '따옴표 "와 \'줄바꿈\'\n그리고 한글';
  const text = QM.saveArchive(doc, '2026-12-01T11:00:00.000Z');
  const parsed = JSON.parse(text);
  assert.equal(parsed.app, 'docuhanjang');
  assert.equal(parsed.v, QM.VERSION);
  assert.equal(parsed.savedAt, '2026-12-01T11:00:00.000Z');

  const back = QM.loadArchive(text);
  assert.equal(back.title, doc.title);
  assert.equal(back.note, doc.note);
  assert.equal(back.items.length, doc.items.length);
  assert.equal(back.items[0].price, doc.items[0].price);
  assert.equal(back.supplier.bizNo, doc.supplier.bizNo);
});

test('JSON: 잘못된 입력은 이유를 알려 주고 거부한다', () => {
  assert.throws(() => QM.loadArchive('안녕하세요'), /JSON 형식이 아닙니다/);
  assert.throws(() => QM.loadArchive('{"v":1}'), /문서 데이터를 찾지 못했습니다/);
  assert.throws(() => QM.loadArchive('{"v":99,"doc":{"items":[]}}'), /더 새로운 버전/);
  assert.throws(() => QM.loadArchive('{"v":1,"doc":{"items":[{"name":"","price":0}]}}'), /품목이 비어 있는/);
});

/* ---------------------------------------------------------------- 문서번호 */

test('문서번호: 종류별 접두어와 날짜', () => {
  assert.equal(QM.makeDocNo('quote', '2026-12-01', 1), 'Q-20261201-01');
  assert.equal(QM.makeDocNo('statement', '2026-12-01', 3), 'S-20261201-03');
  assert.equal(QM.makeDocNo('invoice', '2026-01-05'), 'I-20260105-01');
  assert.match(QM.newDoc('quote').docNo, /^Q-\d{8}-01$/);
});

/* ------------------------------------------------------------------ 이스케이프 */

test('이스케이프: 다섯 문자를 모두 바꾼다', () => {
  assert.equal(QM.escapeHtml('<a href="x">&\'</a>'), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  assert.equal(QM.escapeHtml(null), '');
  assert.equal(QM.escapeHtml(123), '123');
});

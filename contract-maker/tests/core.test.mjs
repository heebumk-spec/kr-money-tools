import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const CM = require('../assets/core.js');

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

test('문서 4종이 정의되어 있다', () => {
  assert.deepEqual(CM.DOC_LIST, ['freelance', 'consent', 'nda', 'staff']);
  for (const id of CM.DOC_LIST) {
    const t = CM.DOC_TYPES[id];
    assert.equal(t.id, id);
    assert.ok(t.name.length > 4);
    assert.ok(t.latin.length > 4);
    assert.ok(t.roleA && t.roleB && t.signA && t.signB);
  }
  assert.equal(CM.PRESETS.length, 4);
  for (const p of CM.PRESETS) {
    assert.equal(p.adds.length, 3, p.id + ': 강조 3개');
    assert.ok(CM.DOC_TYPES[p.id], p.id + ': 문서 타입과 연결');
  }
});

test('빈 상태: 문서·당사자·서명이 초기화되어 있다', () => {
  const s = CM.blankState();
  assert.equal(s.type, 'freelance');
  assert.deepEqual(s.partyA, { name: '', owner: '', bizNo: '', addr: '', phone: '', email: '' });
  assert.equal(s.sig.a, '');
  assert.equal(s.sig.shape, 'circle');
  assert.equal(s.sig.stampA.on, false);
  assert.equal(s.freelance.depositRate, 30);
  assert.equal(s.consent.useMonths, 12);
  assert.equal(s.nda.years, 3);
  assert.equal(s.staff.hoursPerDay, 8);
  assert.match(s.date, /^\d{4}-\d{2}-\d{2}$/);
});

test('상태 정규화: 값 범위를 자르고 이상한 서명은 버린다', () => {
  const s = CM.normalizeState({
    type: 'hack',
    date: '2026-13-99',
    partyA: { name: 'x'.repeat(200), phone: '01012345678', bizNo: '1248100998' },
    sig: {
      a: 'javascript:alert(1)',
      b: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
      shape: 'triangle',
      color: 'red',
      stampA: { on: 1, text: 'y'.repeat(40) }
    },
    freelance: { total: -500, depositRate: 250, revisions: 99, delayRate: 12, copyright: 'zzz' },
    consent: { channels: ['instagram', 'nope', 'instagram'], useMonths: 0 },
    nda: { years: 99 },
    staff: { hoursPerDay: 40, payType: 'monthly', insurance: 'gold' }
  });
  assert.equal(s.type, 'freelance', '알 수 없는 타입은 기본값');
  assert.equal(s.date, CM.blankState().date, '잘못된 날짜는 오늘');
  assert.equal(s.partyA.name.length, 60);
  assert.equal(s.partyA.bizNo, '124-81-00998');
  assert.equal(s.sig.a, '', 'javascript: 서명 거부');
  assert.equal(s.sig.b, '', 'svg data URL 거부');
  assert.equal(s.sig.shape, 'circle');
  assert.equal(s.sig.color, '#b3342c');
  assert.equal(s.sig.stampA.on, true);
  assert.equal(s.sig.stampA.text.length, 12);
  assert.equal(s.freelance.total, 0);
  assert.equal(s.freelance.depositRate, 100);
  assert.equal(s.freelance.revisions, 10);
  assert.equal(s.freelance.copyright, 'a');
  assert.deepEqual(s.consent.channels, ['instagram'], '중복·미지원 채널 제거');
  assert.equal(s.consent.useMonths, 1);
  assert.equal(s.nda.years, 20);
  assert.equal(s.staff.hoursPerDay, 16);
  assert.equal(s.staff.payType, 'hourly');
  assert.equal(s.staff.insurance, 'none');
});

test('png 서명만 통과한다', () => {
  assert.equal(CM.signatureUrl(PNG), PNG);
  assert.equal(CM.signatureUrl('  ' + PNG + '  '), PNG);
  assert.equal(CM.signatureUrl('data:image/png;base64,@@@'), '');
  assert.equal(CM.signatureUrl('https://evil.example/x.png'), '');
  assert.equal(CM.signatureUrl('data:image/png;base64,' + 'A'.repeat(400001)), '');
});

test('숫자·금액 표기', () => {
  assert.equal(CM.formatNumber(0), '0');
  assert.equal(CM.formatNumber(1234567), '1,234,567');
  assert.equal(CM.formatNumber(-9000), '-9,000');
  assert.equal(CM.won(3000000), '3,000,000원');
  assert.equal(CM.moneyInput('3,000,000원'), 3000000);
  assert.equal(CM.moneyInput(-10), 0);
  assert.equal(CM.numberToKorean(0), '영');
  assert.equal(CM.numberToKorean(1000), '천');
  assert.equal(CM.numberToKorean(10000), '일만');
  assert.equal(CM.numberToKorean(12345), '일만이천삼백사십오');
  assert.equal(CM.numberToKorean(3000000), '삼백만');
  assert.equal(CM.numberToKorean(100000000), '일억');
  assert.equal(CM.amountInKorean(3000000), '일금 삼백만원정');
});

test('사업자번호·전화번호·이메일 형식', () => {
  assert.equal(CM.formatBizNo('1248100998'), '124-81-00998');
  assert.equal(CM.formatBizNo('123'), '123');
  assert.equal(CM.bizNoValid('124-81-00998'), true);
  assert.equal(CM.bizNoValid('124-81-00997'), false);
  assert.equal(CM.formatPhone('01023456789'), '010-2345-6789');
  assert.equal(CM.formatPhone('0212345678'), '02-1234-5678');
  assert.equal(CM.formatPhone('0311234567'), '031-123-4567');
  assert.equal(CM.emailValid('a@b.co'), true);
  assert.equal(CM.emailValid('a@b'), false);
});

test('날짜 계산: 일·월 더하기와 월말 보정', () => {
  assert.equal(CM.addDaysISO('2026-12-02', 14), '2026-12-16');
  assert.equal(CM.addDaysISO('2026-12-31', 1), '2027-01-01');
  assert.equal(CM.addMonthsISO('2026-12-02', 12), '2027-12-02');
  assert.equal(CM.addMonthsISO('2026-01-31', 1), '2026-02-28');
  assert.equal(CM.addMonthsISO('2024-01-31', 1), '2024-02-29');
  assert.equal(CM.addMonthsISO('2026-13-01', 1), '');
  assert.equal(CM.formatDateKo('2026-12-02'), '2026년 12월 2일');
  assert.equal(CM.formatDateDot('2026-12-02'), '2026. 12. 2.');
  assert.equal(CM.weekdayKo('2026-12-02'), '수요일');
});

test('외주 대금 분할과 지체상금', () => {
  const pay = CM.freelancePay(3000000, 30);
  assert.deepEqual(pay, { total: 3000000, rate: 30, deposit: 900000, balance: 2100000, balanceRate: 70 });
  const odd = CM.freelancePay(1000000, 33);
  assert.equal(odd.deposit + odd.balance, odd.total, '선금+잔금 = 총액');
  assert.equal(CM.freelancePay(0, 30).deposit, 0);
  const d = CM.delayInfo(3000000, 0.1, 10);
  assert.equal(d.perDay, 3000);
  assert.equal(d.max, 300000);
  assert.equal(d.perDay3, 9000);
});

test('3.3% 원천징수와 스태프 급여', () => {
  const wh = CM.withholding(288000);
  assert.equal(wh.income, 8640);
  assert.equal(wh.local, 864);
  assert.equal(wh.tax, 9504);
  assert.equal(wh.net, 278496);

  const hourly = CM.staffPay('hourly', 12000, 8, 3);
  assert.equal(hourly.hours, 24);
  assert.equal(hourly.gross, 288000);
  const daily = CM.staffPay('daily', 100000, 8, 2);
  assert.equal(daily.gross, 200000);
  assert.equal(CM.staffPay('hourly', 0, 8, 3).gross, 0);
});

test('휴게시간 기준 (근로기준법 제54조)', () => {
  assert.equal(CM.breakMinutesFor(8), 60);
  assert.equal(CM.breakMinutesFor(10), 60);
  assert.equal(CM.breakMinutesFor(5), 30);
  assert.equal(CM.breakMinutesFor(3), 0);
});

test('프리셋 전환은 문서 조건만 바꾸고 당사자는 유지한다', () => {
  let s = CM.sampleState('freelance');
  s.consent.channels = ['ad'];
  const next = CM.applyPreset(s, 'consent');
  assert.equal(next.type, 'consent');
  assert.equal(next.partyA.name, s.partyA.name, '갑 정보 유지');
  assert.equal(next.partyB.name, s.partyB.name, '을 정보 유지');
  assert.deepEqual(next.consent.channels, ['instagram', 'blog'], '기본값으로 초기화');
  assert.equal(next.sample, false);
});

test('샘플 상태: 4종 모두 계약서가 만들어지고 예시 표시가 켜진다', () => {
  for (const id of CM.DOC_LIST) {
    const s = CM.sampleState(id);
    assert.equal(s.type, id);
    assert.equal(s.sample, true);
    assert.ok(s.partyA.name.length > 1 && s.partyB.name.length > 1);
    const doc = CM.buildDoc(s);
    assert.ok(doc.blocks.length >= 7, id + ': 조항 블록 7개 이상');
    assert.ok(doc.title.length > 3);
    assert.ok(doc.lead.length > 10);
    const st = CM.docStats(doc);
    assert.ok(st.articles >= 6, id + ': 조항 6개 이상');
    assert.ok(st.chars > 500, id + ': 글자 500자 이상');
  }
});

test('외주 계약서: 조항·금액·당사자가 모두 들어간다', () => {
  const s = CM.sampleState('freelance');
  const doc = CM.buildDoc(s);
  const text = CM.renderText(doc, s);
  assert.match(text, /용역 계약서/);
  assert.match(text, /제1조 \(계약의 목적\)/);
  assert.match(text, /하루브랜드 주식회사/);
  assert.match(text, /김서연\(프리랜서\)/);
  assert.match(text, /총 대금은 3,000,000원 \(일금 삼백만원정\)/);
  assert.match(text, /선금 30% 900,000원/);
  assert.match(text, /잔금 70% 2,100,000원/);
  assert.match(text, /지연 1일당 총 대금의 0.1%\(3,000원\)/);
  assert.match(text, /상한 300,000원|10%\(300,000원\)/);
  assert.match(text, /저작권은 대금이 완납된 때에 갑에게 이전/);
  assert.match(text, /서명 없음/);
});

test('외주 계약서: 저작권·NDA 옵션이 조항을 바꾼다', () => {
  const s = CM.sampleState('freelance');
  s.freelance.copyright = 'b';
  let text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /저작권은 을이 보유/);
  assert.match(text, /사용권\(비독점\)/);
  s.freelance.copyright = 'joint';
  text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /공동으로 소유/);
  s.freelance.nda = false;
  text = CM.renderText(CM.buildDoc(s), s);
  assert.equal(text.includes('(비밀유지)'), false, 'NDA를 끄면 조항이 빠진다');
});

test('촬영 동의서: 채널·기간·종료일·보상이 계산된다', () => {
  const s = CM.sampleState('consent');
  const doc = CM.buildDoc(s);
  const text = CM.renderText(doc, s);
  assert.match(text, /초상권 및 콘텐츠 활용 동의서/);
  assert.match(text, /인스타그램, 유튜브·릴스, 블로그·티스토리, 홈페이지·스마트스토어/);
  assert.match(text, /촬영일로부터 12개월 \(종료일 2027년 \d+월 \d+일\)/);
  assert.match(text, /원고료·촬영비/);
  assert.match(text, /300,000원/);
  assert.match(text, /색보정·자막 등 편집/);
  assert.match(text, /7일 이내에 게시물 삭제/);
  assert.match(text, /개인정보/);
  assert.equal(text.includes('미성년자'), false, '미성년자 꺼짐');
  s.consent.minor = true;
  assert.match(CM.renderText(CM.buildDoc(s), s), /법정대리인/);
});

test('NDA: 위약금·실제 손해 모드가 바뀐다', () => {
  let s = CM.sampleState('nda');
  let text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /비밀유지서약서/);
  assert.match(text, /비밀유지 의무는 이 계약 체결일부터 3년간/);
  assert.match(text, /그 실제 손해를 배상한다/);
  assert.match(text, /7일 이내에 비밀정보와 그 사본을 반환/);
  s.nda.penaltyMode = 'fixed';
  s.nda.penaltyAmount = 10000000;
  text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /위약금 10,000,000원 \(일금 천만원정\)/);
  assert.match(text, /민법.*제398조|「민법」 제398조/);
});

test('스태프 확인서: 급여·공제·휴게·최저임금 경고', () => {
  const s = CM.sampleState('staff');
  const text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /단기 스태프 근무 확인서/);
  assert.match(text, /시급 12,000원/);
  assert.match(text, /예상 급여는 288,000원 \(일금 이십팔만팔천원정\)/);
  assert.match(text, /실지급액은 278,496원/);
  assert.match(text, /휴게시간 60분/);
  assert.match(text, /근로기준법.*제54조|「근로기준법」 제54조/);
  assert.match(text, /근로계약서를 대신하지 않는다/);

  const low = CM.sampleState('staff');
  low.staff.payAmount = 9000;
  const warns = CM.validate(low);
  assert.ok(warns.some((w) => w.level === 'error' && /최저임금/.test(w.message)), '최저임금 미만 오류');

  const noBreak = CM.sampleState('staff');
  noBreak.staff.breakMinutes = 0;
  assert.ok(CM.validate(noBreak).some((w) => /휴게/.test(w.message) && w.level === 'warn'));
});

test('검증: 필수 항목 누락을 잡는다', () => {
  const s = CM.blankState();
  const list = CM.validate(s);
  assert.ok(CM.hasErrors(list));
  const fields = list.filter((w) => w.level === 'error').map((w) => w.field);
  assert.ok(fields.includes('partyA.name'));
  assert.ok(fields.includes('partyB.name'));
  assert.ok(fields.includes('freelance.jobTitle'));
  assert.ok(fields.includes('freelance.total'));
  assert.ok(list.some((w) => w.field === 'sig.a' && w.level === 'warn'), '서명 없음 경고');
  assert.equal(CM.hasErrors([]), false);
});

test('검증: 과도한 조건에 경고를 낸다', () => {
  const s = CM.sampleState('freelance');
  s.freelance.delayRate = 1.5;
  s.freelance.revisions = 8;
  s.freelance.depositRate = 100;
  const msgs = CM.validate(s).map((w) => w.message).join(' / ');
  assert.match(msgs, /지체상금/);
  assert.match(msgs, /무상 수정/);
  assert.match(msgs, /잔금\(검수 후 지급\)이 없습니다/);

  const n = CM.sampleState('nda');
  n.nda.penaltyMode = 'fixed';
  n.nda.penaltyAmount = 0;
  assert.ok(CM.validate(n).some((w) => w.level === 'error'));
});

test('HTML 렌더: 입력값을 이스케이프하고 서명 이미지를 넣는다', () => {
  const s = CM.sampleState('freelance');
  s.partyA.name = '<script>alert(1)</script>';
  s.freelance.scope = '"><img src=x onerror=alert(1)>';
  let html = CM.renderHtml(CM.buildDoc(s), s);
  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('onerror=alert(1)>'), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /class="chg-doc"/);
  assert.match(html, /법률 자문이 아닙니다/);
  assert.match(html, /\(서명\)/);

  s.sig.a = PNG;
  html = CM.renderHtml(CM.buildDoc(s), s);
  assert.ok(html.includes('src="' + PNG + '"'), '서명 이미지가 들어간다');
  assert.match(html, /alt="갑 \(발주처\) 서명"/);
});

test('직인 SVG: 원형·사각·이스케이프', () => {
  const circle = CM.stampSvg({ text: '김서연', shape: 'circle', color: '#b3342c', size: 74 });
  assert.match(circle, /^<svg /);
  assert.match(circle, /<circle /);
  assert.match(circle, /김/);
  assert.match(circle, /width="74"/);
  const square = CM.stampSvg({ text: '하루브랜드', shape: 'square' });
  assert.match(square, /<rect /);
  assert.equal(CM.stampSvg({ text: '' }), '', '글자 없으면 직인 없음');
  const evil = CM.stampSvg({ text: '<b>"x"</b>', shape: 'circle' });
  assert.equal(evil.includes('<b>'), false);
  assert.match(evil, /&lt;b&gt;/);
  assert.match(evil, /stroke="#b3342c"/, '기본 인주색');
});

test('직인을 켜면 서명 자리에 SVG가 들어간다', () => {
  const s = CM.sampleState('nda');
  s.sig.stampA.on = true;
  const html = CM.renderHtml(CM.buildDoc(s), s);
  assert.match(html, /chg-stamp__svg/);
  assert.match(html, /aria-label="직인 최민지"/);
  assert.match(CM.renderText(CM.buildDoc(s), s), /갑 하루브랜드 주식회사 : \(직인\)/);
});

test('단독 HTML: A4 인쇄용 머리·본문·서명·고지를 모두 담는다', () => {
  const s = CM.sampleState('freelance');
  s.sig.a = PNG;
  const doc = CM.buildDoc(s);
  const html = CM.renderStandalone(doc, s);
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<html lang="ko">/);
  assert.match(html, /@page\{size:A4;margin:16mm 15mm;\}/);
  assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(html, /data:image\/png;base64/);
  assert.match(html, /법률 자문이 아닙니다/);
  assert.match(html, /서명한장/);
  assert.ok(html.length > 6000);
});

test('텍스트 렌더: 서명 상태와 고지가 들어간다', () => {
  const s = CM.sampleState('consent');
  s.sig.b = PNG;
  const text = CM.renderText(CM.buildDoc(s), s);
  assert.match(text, /^초상권 및 콘텐츠 활용 동의서/);
  assert.match(text, /갑 하루스튜디오/);
  assert.match(text, /을 이도현 : \(손글씨 서명 첨부\)/);
  assert.match(text, /서버로 전송·저장되지 않으며/);
  assert.equal(text.includes('<'), false, '텍스트에는 태그가 없다');
});

test('요약: 문서별 핵심 숫자를 만든다', () => {
  const f = CM.summaryOf(CM.sampleState('freelance'));
  assert.deepEqual(f.lines.map((l) => l[0]), ['총 대금', '선금 30%', '잔금 70%', '지체상금 1일']);
  assert.equal(f.lines[1][1], '900,000원');
  const c = CM.summaryOf(CM.sampleState('consent'));
  assert.equal(c.lines[0][1], '4곳');
  assert.equal(c.lines[1][1], '12개월');
  const n = CM.summaryOf(CM.sampleState('nda'));
  assert.equal(n.lines[0][1], '3년');
  const st = CM.summaryOf(CM.sampleState('staff'));
  assert.equal(st.lines[2][1], '288,000원');
});

test('파일 이름: 문서·상호를 쓰고 위험 문자를 지운다', () => {
  const s = CM.sampleState('freelance');
  assert.equal(CM.fileName(CM.buildDoc(s), s), '서명한장_외주계약서_하루브랜드주식회사.html');
  s.partyA.name = 'a/b:c*d?';
  assert.equal(CM.fileName(CM.buildDoc(s), s), '서명한장_외주계약서_abcd.html');
  s.partyA.name = '';
  assert.match(CM.fileName(CM.buildDoc(s), s), /내문서\.html$/);
});

test('랜딩 데모: compact 렌더는 앞 조항과 서명만 남긴다', () => {
  const s = CM.sampleState('freelance');
  const full = CM.renderHtml(CM.buildDoc(s), s);
  const compact = CM.renderHtml(CM.buildDoc(s), s, { demo: true, compact: 4 });
  assert.ok(compact.length < full.length);
  assert.match(compact, /제3조/);
  assert.equal(compact.includes('제9조'), false, '뒤 조항은 생략');
  assert.match(compact, /이하 조항 \d+개 생략/);
  assert.match(compact, /chg-sign__demo/);
  assert.match(compact, /예시 서명/);
  assert.match(compact, /chg-sign__party/);
});

test('알 수 없는 문서 타입은 외주 계약서로 안전하게 떨어진다', () => {
  const s = CM.normalizeState({ type: 'unknown', partyA: { name: 'A' }, partyB: { name: 'B' } });
  const doc = CM.buildDoc(s);
  assert.equal(doc.id, 'freelance');
  assert.ok(doc.blocks.length > 5);
});

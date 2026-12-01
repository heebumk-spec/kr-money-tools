import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const JD = require('../assets/core.js');

const KINDS = ['text', 'long', 'url', 'date'];
const b64url = (text) => Buffer.from(text, 'utf8').toString('base64')
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function sampleForm(extra = {}) {
  return JD.normalizeForm(Object.assign({
    title: '홈페이지 제작 자료 요청',
    studio: '민트디자인',
    client: '김민수',
    due: '2026-12-10',
    note: '사진은 카톡으로 보내 주세요.',
    items: [
      { id: 'logo', label: '로고 파일', hint: 'AI·PNG 파일명을 적어 주세요.', required: true, kind: 'text' },
      { id: 'intro', label: '회사·서비스 소개글', hint: '3~5문장', required: true, kind: 'long' },
      { id: 'ref', label: '레퍼런스 사이트', required: false, kind: 'url' }
    ]
  }, extra));
}

const sampleAnswers = {
  logo: 'logo_final.ai (카톡 전송)',
  intro: '동네 카페 예약 서비스입니다.\n3문장으로 정리했습니다.',
  ref: 'https://example.com'
};

/* ---------------------------------------------------------------- 상수·프리셋 */

test('상수: 버전·무료 한도·입력 방식·코드 접두사', () => {
  assert.equal(JD.VERSION, 1);
  assert.equal(JD.FREE_ITEM_LIMIT, 10);
  assert.equal(JD.MAX_ITEMS, 30);
  assert.equal(JD.CODE_PREFIX, 'JD1.');
  assert.deepEqual(JD.KINDS.map((k) => k.id), KINDS);
  assert.equal(JD.MAX_ANSWER, 5000);
});

test('프리셋: 업종 4종이 모두 있고 항목·필수가 채워져 있다', () => {
  assert.equal(JD.PRESETS.length, 4);
  assert.deepEqual(JD.PRESETS.map((p) => p.id), ['web', 'video', 'tax', 'consult']);
  for (const preset of JD.PRESETS) {
    assert.ok(preset.name.length >= 4, preset.id + ' 이름');
    assert.ok(preset.tag.length >= 2, preset.id + ' 태그');
    assert.ok(preset.desc.length >= 20, preset.id + ' 설명');
    assert.ok(preset.items.length >= 5, preset.id + ' 항목 수');
    const required = preset.items.filter((it) => it.required);
    assert.ok(required.length >= 2, preset.id + ' 필수 항목');
    for (const item of preset.items) {
      assert.ok(item.label.length >= 2, preset.id + ' 항목 이름');
      assert.ok(KINDS.includes(item.kind), preset.id + ' 입력 방식: ' + item.kind);
    }
  }
});

test('프리셋: 세무 요청에는 민감정보 금지 안내가 들어 있다', () => {
  const tax = JD.preset('tax');
  const hints = tax.items.map((it) => it.hint).join(' ');
  assert.match(hints, /비밀번호/);
  assert.match(hints, /주민등록번호/);
});

test('프리셋: 알 수 없는 id는 첫 프리셋으로 대체된다', () => {
  assert.equal(JD.preset('nope'), null);
  assert.equal(JD.fromPreset('nope').title, JD.PRESETS[0].title);
  assert.equal(JD.fromPreset('video').title, '영상·카드뉴스 제작 자료 요청');
});

test('프리셋: 모든 항목이 정규화 후에도 살아 있다', () => {
  for (const preset of JD.PRESETS) {
    const form = JD.fromPreset(preset.id);
    assert.equal(form.items.length, preset.items.length, preset.id);
    assert.ok(form.items.every((it) => it.id && it.label), preset.id + ' id/label');
  }
});

/* ---------------------------------------------------------------- 정규화 */

test('정규화: 길이 제한·공백 항목 제외·마감일 검사', () => {
  const form = JD.normalizeForm({
    title: '  ' + '가'.repeat(200) + '  ',
    studio: 'x'.repeat(200),
    due: '2026-02-31',
    items: [
      { label: '  정상 항목  ', hint: '힌트', required: true, kind: 'long' },
      { label: '   ', required: true },
      { label: '두 번째', kind: '이상한값' }
    ]
  });
  assert.equal(form.title.length, JD.LIMITS.title);
  assert.equal(form.studio.length, JD.LIMITS.studio);
  assert.equal(form.due, '', '없는 날짜는 버린다');
  assert.equal(form.items.length, 2, '빈 이름 항목은 빠진다');
  assert.equal(form.items[0].label, '정상 항목');
  assert.equal(form.items[1].kind, 'text', '알 수 없는 입력 방식은 한 줄');
});

test('정규화: 항목 수 상한과 id 중복 처리', () => {
  const items = Array.from({ length: 40 }, (_, i) => ({ id: 'same', label: '항목' + i }));
  const form = JD.normalizeForm({ items });
  assert.equal(form.items.length, JD.MAX_ITEMS);
  assert.equal(new Set(form.items.map((it) => it.id)).size, JD.MAX_ITEMS, 'id는 유일');
});

test('정규화: 유효한 마감일은 유지된다', () => {
  assert.equal(JD.normalizeForm({ due: '2027-02-28' }).due, '2027-02-28');
});

test('무료 한도: 9개는 추가 가능, 10개부터 불가', () => {
  assert.equal(JD.canAddItem(0), true);
  assert.equal(JD.canAddItem(9), true);
  assert.equal(JD.canAddItem(10), false);
  assert.equal(JD.canAddItem(11), false);
});

/* ---------------------------------------------------------------- 답변 상태 */

test('답변 상태: 0% → 50% → 100%와 필수 미입력', () => {
  const form = sampleForm();
  const none = JD.answerState(form, {});
  assert.equal(none.percent, 0);
  assert.equal(none.filledCount, 0);
  assert.equal(none.missingRequired.length, 2);
  assert.equal(none.complete, false);

  const half = JD.answerState(form, { logo: 'logo.ai' });
  assert.equal(half.percent, 33);
  assert.equal(half.filledRequired, 1);
  assert.equal(half.requiredCount, 2);

  const all = JD.answerState(form, sampleAnswers);
  assert.equal(all.percent, 100);
  assert.equal(all.complete, true);
  assert.equal(all.missingRequired.length, 0);
});

test('답변 상태: 선택 항목이 비어도 필수만 채우면 완료', () => {
  const form = sampleForm();
  const state = JD.answerState(form, { logo: 'a', intro: 'b' });
  assert.equal(state.complete, true);
  assert.equal(state.percent, 67);
  assert.equal(state.filledRequired, 2);
});

test('답변 상태: 공백만 쓴 답은 미입력으로 본다', () => {
  const form = sampleForm();
  const state = JD.answerState(form, { logo: '   ', intro: '\n\t ' });
  assert.equal(state.filledCount, 0);
  assert.equal(state.missingRequired.length, 2);
});

/* ---------------------------------------------------------------- 검증 */

test('검증: 필수·동의·이름이 모두 없으면 막고 이유를 알려 준다', () => {
  const form = sampleForm();
  const r = JD.validate(form, {}, { consent: false, name: '' });
  assert.equal(r.ok, false);
  assert.equal(r.needConsent, true);
  assert.equal(r.needName, true);
  assert.deepEqual(r.missingRequired, ['로고 파일', '회사·서비스 소개글']);
  assert.equal(r.errors.length, 3);
});

test('검증: 모두 채우면 통과', () => {
  const r = JD.validate(sampleForm(), sampleAnswers, { consent: true, name: '김민수' });
  assert.equal(r.ok, true);
  assert.equal(r.errors.length, 0);
});

test('검증: 링크 항목이 주소 형식이 아니면 경고만 남긴다', () => {
  const form = sampleForm();
  const r = JD.validate(form, Object.assign({}, sampleAnswers, { ref: '그냥 메모' }), { consent: true, name: '김민수' });
  assert.equal(r.ok, true, '경고는 제출을 막지 않는다');
  assert.equal(r.warnings.length, 1);
  assert.match(r.warnings[0], /레퍼런스 사이트/);
  assert.equal(JD.isLikelyUrl('https://a.com'), true);
  assert.equal(JD.isLikelyUrl('www.a.com'), true);
  assert.equal(JD.isLikelyUrl('a.com'), false);
});

/* ---------------------------------------------------------------- 문자열·XSS */

test('XSS: HTML 특수문자를 모두 막는다', () => {
  const out = JD.escapeHtml('<script>alert("x")</script> & \'quote\'');
  assert.equal(out.includes('<'), false);
  assert.equal(out.includes('>'), false);
  assert.match(out, /&lt;script&gt;/);
  assert.match(out, /&quot;/);
  assert.match(out, /&#39;/);
  assert.match(out, /&amp;/);
});

test('한 줄 요약: 줄바꿈을 합치고 길면 말줄임', () => {
  assert.equal(JD.oneLine('a\nb\r\nc  d'), 'a b c d');
  const long = JD.oneLine('가'.repeat(200), 20);
  assert.equal(long.length, 20);
  assert.ok(long.endsWith('…'));
});

test('파일명: 경로 문자를 지우고 공백은 하이픈', () => {
  assert.equal(JD.safeFileName(' 홈페이지/제작:자료 *?"<>| '), '홈페이지제작자료');
  assert.equal(JD.safeFileName('   ', '자료담'), '자료담');
  assert.equal(JD.safeFileName('A B'), 'A-B');
});

/* ---------------------------------------------------------------- 링크 인코딩 */

test('수집 링크: 한글·이모지·줄바꿈이 왕복한다', () => {
  const form = JD.normalizeForm({
    title: '사주 상담 신청 🍀',
    studio: '운명상담소',
    client: '이서연',
    due: '2027-01-05',
    note: '질문은 3개까지.\n두 번째 줄입니다.',
    items: [
      { label: '생년월일', hint: '예: 1990-05-15 (양력) ✓', required: true, kind: 'text' },
      { label: '질문지', hint: '최대 3개\n줄바꿈 가능', required: true, kind: 'long' }
    ]
  });
  const token = JD.encodeForm(form);
  assert.match(token, /^[A-Za-z0-9_-]+$/, 'base64url 문자만');
  assert.equal(token.includes('='), false, '패딩 없음');
  assert.deepEqual(JD.decodeForm(token), form);
});

test('수집 링크: d= 접두사와 전체 URL도 읽는다', () => {
  const form = sampleForm();
  const token = JD.encodeForm(form);
  assert.deepEqual(JD.decodeForm('d=' + token), form);
  assert.deepEqual(JD.decodeForm('#d=' + token), form);
  const url = JD.buildFillUrl('https://x.test/client-intake/fill.html', form);
  assert.match(url, /^https:\/\/x\.test\/client-intake\/fill\.html#d=/);
  assert.deepEqual(JD.decodeForm(JD.extractToken(url)), form);
});

test('수집 링크: 깨진 값·버전 불일치·빈 항목은 거부', () => {
  assert.equal(JD.decodeForm(''), null);
  assert.equal(JD.decodeForm(null), null);
  assert.equal(JD.decodeForm('abc'), null);
  assert.equal(JD.decodeForm('%%%%'), null);
  assert.equal(JD.decodeForm(b64url(JSON.stringify({ v: 99, i: [] }))), null);
  assert.equal(JD.decodeForm(b64url(JSON.stringify({ v: 1, i: [] }))), null);
  const token = JD.encodeForm(sampleForm());
  assert.equal(JD.decodeForm(token.slice(0, token.length - 8)), null, '잘린 링크');
});

test('토큰 추출: 링크·d=·코드에서 값만 뽑는다', () => {
  assert.equal(JD.extractToken('https://x/fill.html#d=abc123'), 'abc123');
  assert.equal(JD.extractToken('fill.html?d=abc123'), 'abc123');
  assert.equal(JD.extractToken('d=abc123'), 'abc123');
  assert.equal(JD.extractToken('JD1.xyz'), 'JD1.xyz');
  assert.equal(JD.extractToken(''), '');
});

/* ---------------------------------------------------------------- 제출 패키지 */

test('패키지: 코드로 만들고 그대로 되읽는다', () => {
  const form = sampleForm();
  const code = JD.makePackage(form, sampleAnswers, {
    consent: true, name: '김민수', contact: '카톡 minsu', submittedAt: '2026-12-01T11:12:00.000Z'
  });
  assert.match(code, /^JD1\.[A-Za-z0-9_-]+$/);

  const pkg = JD.parsePackage(code);
  assert.ok(pkg);
  assert.equal(pkg.form.title, '홈페이지 제작 자료 요청');
  assert.equal(pkg.form.studio, '민트디자인');
  assert.equal(pkg.form.due, '2026-12-10');
  assert.equal(pkg.consent, true);
  assert.deepEqual(pkg.who, { name: '김민수', contact: '카톡 minsu' });
  assert.equal(pkg.answers.logo, sampleAnswers.logo);
  assert.equal(pkg.answers.intro, sampleAnswers.intro);
  assert.equal(pkg.state.percent, 100);
  assert.equal(pkg.when, '2026-12-01 20:12');
});

test('패키지: 이름 없는 항목은 담기지 않는다', () => {
  const form = JD.normalizeForm({
    title: '테스트',
    items: [
      { id: 'a', label: '항목 A', required: true },
      { id: 'b', label: '  ' },
      { id: 'c', label: '항목 C' }
    ]
  });
  const pkg = JD.parsePackage(JD.makePackage(form, { a: '값', b: '빈 항목 값', c: '' }, { consent: true, name: 'x' }));
  assert.deepEqual(pkg.form.items.map((it) => it.label), ['항목 A', '항목 C']);
  assert.equal(pkg.answers.b, undefined, '빈 항목 답은 버린다');
  assert.equal(pkg.state.missingRequired.length, 0);
});

test('패키지: 카톡에서 줄이 바뀌거나 따옴표가 붙어도 읽는다', () => {
  const code = JD.makePackage(sampleForm(), sampleAnswers, { consent: true, name: '김민수', submittedAt: '2026-12-01T00:00:00.000Z' });
  const broken = code.slice(0, 30) + '\n' + code.slice(30, 60) + '\n' + code.slice(60);
  assert.ok(JD.parsePackage(broken), '줄바꿈 섞임');
  assert.ok(JD.parsePackage(' "' + code + '" '), '따옴표');
  assert.ok(JD.parsePackage('자료 보냅니다\n\n' + code + '\n감사합니다'));
});

test('패키지: JSON 파일·객체·code 래퍼도 읽는다', () => {
  const form = sampleForm();
  const code = JD.makePackage(form, sampleAnswers, { consent: true, name: '김민수', submittedAt: '2026-12-01T00:00:00.000Z' });
  const pretty = JD.packageToJSON(JD.parsePackage(code));
  const fromJson = JD.parsePackage(pretty);
  assert.ok(fromJson);
  assert.equal(fromJson.answers.logo, sampleAnswers.logo);
  assert.equal(fromJson.form.items.length, 3);

  assert.ok(JD.parsePackage(JD.parsePackage(code)), '이미 푼 객체');
  assert.ok(JD.parsePackage(JSON.stringify({ code })), 'code 래퍼');
});

test('패키지: 잘못된 값·버전·빈 항목은 거부', () => {
  assert.equal(JD.parsePackage(''), null);
  assert.equal(JD.parsePackage('그냥 텍스트'), null);
  assert.equal(JD.parsePackage('JD1.%%%%'), null);
  assert.equal(JD.parsePackage('{}'), null);
  assert.equal(JD.parsePackage(JSON.stringify({ v: 1, form: { items: [] }, answers: {} })), null);
  assert.equal(JD.parsePackage(JSON.stringify({ v: 2, form: { items: [{ label: 'a' }] }, answers: {} })), null);
  const tampered = 'JD1.' + b64url(JSON.stringify({ v: 1, form: { items: [] }, answers: {} }));
  assert.equal(JD.parsePackage(tampered), null);
});

test('패키지: 긴 답변은 상한에서 잘리고 왕복한다', () => {
  const form = JD.normalizeForm({ title: 'T', items: [{ id: 'a', label: '메모', kind: 'long', required: true }] });
  const code = JD.makePackage(form, { a: '가'.repeat(9000) }, { consent: true, name: 'n', submittedAt: '2026-12-01T00:00:00.000Z' });
  const pkg = JD.parsePackage(code);
  assert.equal(pkg.answers.a.length, JD.MAX_ANSWER);
});

/* ---------------------------------------------------------------- 문서 */

test('Markdown: 표·미입력·누락 필수·이스케이프', () => {
  const form = JD.normalizeForm({
    title: '세무 자료 요청',
    studio: '한결세무',
    client: '박사장',
    due: '2026-12-20',
    note: '경비는 카드 내역으로.',
    items: [
      { id: 'a', label: '매출|자료', required: true, kind: 'long' },
      { id: 'b', label: '경비 내역', required: true, kind: 'long' },
      { id: 'c', label: '3.3% 수입', required: false, kind: 'text' }
    ]
  });
  const code = JD.makePackage(form, { a: '1억\n2천만원' }, { consent: true, name: '박사장', submittedAt: '2026-12-01T00:00:00.000Z' });
  const md = JD.packageToMarkdown(code);
  assert.match(md, /^# 세무 자료 요청/);
  assert.match(md, /- 보낸 곳: 한결세무/);
  assert.match(md, /- 작성자: 박사장/);
  assert.match(md, /- 진행: 필수 1\/2/);
  assert.match(md, /- 자료 전달 동의: 예/);
  assert.match(md, /매출\\\|자료/, '파이프 이스케이프');
  assert.match(md, /1억<br>2천만원/, '줄바꿈은 <br>');
  assert.match(md, /미입력\(필수\)/);
  assert.match(md, /## 아직 받지 못한 필수 항목/);
  assert.match(md, /- 경비 내역/);
  assert.match(md, /\| # \| 항목 \| 구분 \| 상태 \| 내용 \|/);
  assert.equal((md.match(/^\| \d+ \|/gm) || []).length, 3, '행 3개');
});

test('텍스트 요약: 카톡에 보낼 한 덩어리', () => {
  const code = JD.makePackage(sampleForm(), sampleAnswers, {
    consent: true, name: '김민수', contact: '카톡 minsu', submittedAt: '2026-12-01T11:12:00.000Z'
  });
  const text = JD.packageToText(JD.parsePackage(code), { code });
  assert.match(text, /^\[자료담\] 홈페이지 제작 자료 요청 도착/);
  assert.match(text, /작성자: 김민수 \/ 카톡 minsu/);
  assert.match(text, /필수 2\/2/);
  assert.match(text, /• 로고 파일: logo_final\.ai/);
  assert.ok(text.includes(code), '코드 포함');
  assert.equal(text.includes('\n\n\n'), false, '빈 줄 3개 없음');
});

test('카톡·메일 문구: 링크·마감·필수 개수가 들어간다', () => {
  const form = sampleForm();
  const url = 'https://x.test/fill.html#d=abc';
  const kakao = JD.requestMessage(form, url, 'kakao');
  assert.match(kakao, /^\[자료담\]/);
  assert.match(kakao, /김민수님/);
  assert.ok(kakao.includes(url));
  assert.match(kakao, /필요한 자료 2개/);
  assert.match(kakao, /2026-12-10/);

  const mail = JD.requestMessage(form, url, 'mail');
  assert.match(mail, /^제목: \[홈페이지 제작 자료 요청\]/);
  assert.match(mail, /▶ 자료 작성 링크: https:\/\/x\.test/);
  assert.match(mail, /▶ 항목: 필수 2개 \/ 전체 3개/);
  assert.match(mail, /민트디자인/);
});

test('날짜: KST 표기·D-day·마감 지남', () => {
  assert.equal(JD.formatDateTime('2026-12-01T11:12:00.000Z'), '2026-12-01 20:12');
  assert.equal(JD.formatDateTime('2026-12-31T15:05:00.000Z'), '2027-01-01 00:05');
  assert.match(JD.formatDateTime(''), /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
  assert.equal(JD.formatDateTime('이상한 값'), '');

  assert.equal(JD.dday('2026-12-10', '2026-12-01').label, 'D-9');
  assert.equal(JD.dday('2026-12-01', '2026-12-01').label, 'D-DAY');
  const over = JD.dday('2026-11-28', '2026-12-01');
  assert.equal(over.label, 'D+3 마감 지남');
  assert.equal(over.overdue, true);
  assert.equal(JD.dday('', '2026-12-01').label, '');
  assert.equal(JD.daysUntil('2027-01-01', '2026-12-01'), 31);
});

test('날짜: 존재하지 않는 날짜는 거부', () => {
  assert.equal(JD.parseDateOnly('2026-02-30'), null);
  assert.equal(JD.parseDateOnly('2026-13-01'), null);
  assert.equal(JD.parseDateOnly('2026-1-1'), null);
  assert.equal(JD.parseDateOnly('2026-02-28'), Date.UTC(2026, 1, 28));
});

test('해시: 같은 입력은 같은 값, 다른 입력은 다른 값', () => {
  assert.equal(JD.hash('abc'), JD.hash('abc'));
  assert.notEqual(JD.hash('abc'), JD.hash('abd'));
  assert.match(JD.hash('링크'), /^[0-9a-z]+$/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const I = require(path.join(ROOT, 'assets/core.js'));

const TODAY = '2026-12-02';
const unfold = (ics) => ics.replace(/\r\n[ \t]/g, '');

/* ------------------------------------------------------------------ 상수·프리셋 */

test('초대장 4종: 팝업·클래스·세미나·파티', () => {
  assert.deepEqual(I.KINDS.map((k) => k.id), ['popup', 'class', 'seminar', 'party']);
  for (const k of I.KINDS) {
    for (const key of ['name', 'short', 'tag', 'desc', 'itemsTitle', 'cta', 'scheduleLabel', 'venueLabel']) {
      assert.ok(k[key] && k[key].length > 1, k.id + '.' + key);
    }
  }
  assert.equal(I.kindOf('nope').id, 'popup');
});

test('디자인 테마 5종과 색상 변수', () => {
  assert.equal(I.THEMES.length, 5);
  assert.deepEqual(I.THEMES.map((t) => t.id), ['cream', 'dark', 'green', 'coral', 'sky']);
  for (const t of I.THEMES) {
    for (const key of ['bg', 'ink', 'muted', 'card', 'line', 'accent', 'accentInk', 'chip', 'hero']) {
      assert.match(t[key], /^#[0-9a-fA-F]{6}$/, t.id + '.' + key);
    }
  }
  assert.equal(I.themeOf('nope').id, 'cream');
});

test('실무 프리셋 4종은 종류별 샘플이 채워져 있다', () => {
  assert.equal(I.PRESETS.length, 4);
  for (const p of I.PRESETS) {
    const s = I.presetState(p.id);
    assert.equal(s.kind, p.kind);
    assert.ok(s.title.length > 3, p.id + ' title');
    assert.match(s.startDate, /^\d{4}-\d{2}-\d{2}$/, p.id + ' date');
    assert.ok(s.venue.length > 1, p.id + ' venue');
    assert.ok(s.items.filter((it) => it.label || it.text).length >= 3, p.id + ' items');
    assert.ok(I.THEMES.some((t) => t.id === s.theme), p.id + ' theme');
  }
  assert.equal(I.presetOf('nope'), null);
  assert.ok(I.isPresetState(I.presetState('party')));
  const edited = I.presetState('party');
  edited.title = '다른 제목';
  assert.equal(I.isPresetState(edited), false);
});

/* ------------------------------------------------------------------ 정규화 */

test('normalizeState: 기본값·길이 제한·잘못된 값 거절', () => {
  const blank = I.blankState();
  assert.equal(blank.items.length, 4);
  const s = I.normalizeState({
    kind: 'hack', theme: 'neon',
    title: '  제목  ', startDate: '2026-13-01', startTime: '25:00',
    items: [{ label: 'a', text: 'b' }, null, 'x'],
    unknown: 'dropped'
  });
  assert.equal(s.kind, 'popup');
  assert.equal(s.theme, 'cream');
  assert.equal(s.title, '제목');
  assert.equal(s.startDate, '');
  assert.equal(s.startTime, '');
  assert.equal(s.items.length, 4);
  assert.deepEqual(s.items[0], { label: 'a', text: 'b' });
  assert.equal(s.unknown, undefined);
  const long = I.normalizeState({ title: '가'.repeat(200), note: '줄\n바꿈' });
  assert.equal(long.title.length, I.LIMIT.title);
  assert.equal(long.note, '줄 바꿈');
});

test('normalizeState는 멱등이다', () => {
  for (const p of I.PRESETS) {
    const once = I.normalizeState(I.presetState(p.id));
    const twice = I.normalizeState(once);
    assert.equal(I.packText(once), I.packText(twice));
  }
});

/* ------------------------------------------------------------------ 링크 인코딩 */

test('packText ↔ unpackText 왕복', () => {
  for (const p of I.PRESETS) {
    const s = I.presetState(p.id);
    const back = I.unpackText(I.packText(s));
    assert.equal(I.packText(back), I.packText(s), p.id);
  }
});

test('공유 링크 IV1. 인코딩·디코딩 왕복', () => {
  for (const p of I.PRESETS) {
    const s = I.presetState(p.id);
    const code = I.encodeInvite(s);
    assert.ok(code.startsWith(I.URL_PREFIX), p.id + ' prefix');
    assert.match(code.slice(I.URL_PREFIX.length), /^[A-Za-z0-9_-]+$/, p.id + ' base64url');
    const out = I.decodeInvite(code);
    assert.equal(out.ok, true, out.error);
    assert.equal(I.packText(out.state), I.packText(s), p.id + ' round-trip');
  }
});

test('링크 길이는 프리셋 기준 1,100자 이하다', () => {
  for (const p of I.PRESETS) {
    const n = I.encodeInvite(I.presetState(p.id)).length;
    assert.ok(n > 100 && n <= 1100, p.id + ' ' + n);
  }
});

test('전체 URL·쿼리에서 코드만 뽑아 해독한다', () => {
  const code = I.encodeInvite(I.presetState('popup'));
  const url = 'https://heebumk-spec.github.io/kr-money-tools/invite-maker/view.html?d=' + code + '&utm_source=kakao#top';
  assert.equal(I.extractCode(url), code);
  assert.equal(I.extractCode('  ' + code + '  '), code);
  const out = I.decodeInvite(url);
  assert.equal(out.ok, true);
  assert.equal(out.state.title, I.presetState('popup').title);
});

test('손상·위조 링크는 안전하게 거절한다', () => {
  const code = I.encodeInvite(I.presetState('class'));
  const cases = ['', 'IV1.', 'IV1.@@@', 'hello', 'IV2.abc', code.slice(0, code.length - 12), 'IV1.' + 'A'.repeat(40)];
  for (const c of cases) {
    const out = I.decodeInvite(c);
    assert.equal(out.ok, false, c.slice(0, 24));
    assert.ok(out.error.length > 3, 'error message');
    assert.equal(out.state, null);
  }
});

test('shareUrl: 폴더·스튜디오·뷰 주소를 모두 view.html로 만든다', () => {
  const s = I.presetState('party');
  const code = I.encodeInvite(s);
  assert.equal(I.shareUrl('', s), 'view.html?d=' + code);
  assert.equal(I.shareUrl('https://x.test/invite-maker/', s), 'https://x.test/invite-maker/view.html?d=' + code);
  assert.equal(I.shareUrl('https://x.test/invite-maker/studio.html', s), 'https://x.test/invite-maker/view.html?d=' + code);
  assert.equal(I.shareUrl('https://x.test/invite-maker/view.html?d=old', s), 'https://x.test/invite-maker/view.html?d=' + code);
});

test('링크 길이 안내 단계', () => {
  assert.equal(I.urlHint('IV1.' + 'A'.repeat(100)).level, 'ok');
  assert.equal(I.urlHint('IV1.' + 'A'.repeat(1200)).level, 'warn');
  assert.equal(I.urlHint('IV1.' + 'A'.repeat(2000)).level, 'over');
});

/* ------------------------------------------------------------------ LZ 압축 */

test('LZ 압축은 임의 바이트를 손실 없이 되돌린다', () => {
  let seed = 20261202;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (let t = 0; t < 60; t += 1) {
    const n = Math.floor(rnd() * 1200);
    const arr = new Uint8Array(n);
    for (let i = 0; i < n; i += 1) arr[i] = Math.floor(rnd() * 256);
    const back = I.lzDecompress(I.lzCompress(arr));
    assert.equal(back.length, arr.length);
    for (let i = 0; i < n; i += 1) assert.equal(back[i], arr[i]);
  }
});

test('빈 데이터·반복 데이터 압축', () => {
  assert.equal(I.lzDecompress(I.lzCompress(new Uint8Array(0))).length, 0);
  const rep = new Uint8Array(300);
  for (let i = 0; i < rep.length; i += 1) rep[i] = i % 7;
  const packed = I.lzCompress(rep);
  assert.ok(packed.length < rep.length / 2, packed.length + ' vs 300');
  assert.deepEqual(Array.from(I.lzDecompress(packed)), Array.from(rep));
});

/* ------------------------------------------------------------------ 날짜·디데이 */

test('날짜 표기와 요일', () => {
  assert.equal(I.weekdayKo('2026-12-05'), '토');
  assert.equal(I.formatDateKo('2026-12-05'), '2026. 12. 5. (토)');
  assert.equal(I.todayISO(new Date(2026, 11, 2)), '2026-12-02');
});

test('기간 표기: 하루·여러 날·시간', () => {
  const s = I.presetState('class');
  assert.equal(I.dateRangeText(s), '2026. 12. 12. (토) · 14:00–17:00');
  const popup = I.presetState('popup');
  assert.equal(I.dateRangeText(popup), '2026. 12. 5. (토) – 12. 21. (월) · 11:00–21:00');
  assert.equal(I.dateRangeText(I.blankState()), '');
});

test('D-day: 예정·당일·진행 중·종료', () => {
  const s = I.presetState('popup');
  assert.equal(I.ddayOf(s, '2026-12-02').label, 'D-3');
  assert.equal(I.ddayOf(s, '2026-12-05').label, 'D-DAY');
  assert.equal(I.ddayOf(s, '2026-12-10').label, '진행 중');
  assert.equal(I.ddayOf(s, '2026-12-21').phase, 'ongoing');
  assert.equal(I.ddayOf(s, '2027-01-02').label, '종료');
  assert.equal(I.ddayOf(I.blankState(), TODAY).phase, 'none');
});

/* ------------------------------------------------------------------ 표시 문자열 */

test('주소·계좌·참가비 문자열', () => {
  const popup = I.presetState('popup');
  assert.equal(I.addressText(popup), '무드 성수 쇼룸 · 서울 성동구 연무장길 42 · 1층 102호');
  assert.equal(I.copyText(popup, 'venue'), '무드 성수 쇼룸 1층 102호');
  const party = I.presetState('party');
  assert.equal(I.accountText(party), '국민은행 123-45-678901 (지우)');
  assert.equal(I.copyText(party, 'account'), '국민은행 123-45-678901 (지우)');
  assert.equal(I.priceLine(party), '회비 30,000원 · 12명 · 초대 전용');
});

/* ------------------------------------------------------------------ 검증 */

test('검증: 필수값과 URL 안전성', () => {
  const empty = I.validate(I.blankState());
  assert.equal(I.hasErrors(empty), true);
  assert.ok(empty.some((x) => x.field === 'title' && x.level === 'error'));
  assert.ok(empty.some((x) => x.field === 'startDate' && x.level === 'error'));

  const ok = I.validate(I.presetState('seminar'));
  assert.equal(I.hasErrors(ok), false);

  const bad = I.validate(Object.assign(I.presetState('class'), {
    startDate: '2026-12-20', endDate: '2026-12-10', reserveUrl: 'javascript:alert(1)'
  }));
  assert.ok(bad.some((x) => x.field === 'endDate' && x.level === 'error'));
  assert.ok(bad.some((x) => x.field === 'reserveUrl' && x.level === 'error'));

  const half = I.validate(Object.assign(I.presetState('party'), { account: '', holder: '' }));
  assert.ok(half.some((x) => x.field === 'account' && x.level === 'warning'));
});

test('검증: 지난 날짜는 안내만 하고 막지 않는다', () => {
  const past = I.validate(I.presetState('popup'));
  assert.ok(past.some((x) => x.level === 'info' && /지난 날짜/.test(x.message)) === false);
  const old = I.validate(Object.assign(I.presetState('popup'), { startDate: '2020-01-01', endDate: '2020-01-02' }));
  assert.ok(old.some((x) => /지난 날짜/.test(x.message)));
  assert.equal(I.hasErrors(old), false);
});

/* ------------------------------------------------------------------ 캘린더 */

test('ICS: 일정·장소·요약이 규격대로 들어간다', () => {
  const s = I.presetState('class');
  const ics = I.buildICS(s, 'https://x.test/view.html?d=IV1.abc', new Date('2026-12-02T03:04:05Z'));
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.endsWith('END:VCALENDAR\r\n'));
  assert.ok(ics.includes('DTSTART:20261212T140000'));
  assert.ok(ics.includes('DTEND:20261212T170000'));
  assert.ok(ics.includes('DTSTAMP:20261202T030405Z'));
  assert.ok(ics.includes('SUMMARY:원데이 도자기 클래스'));
  assert.ok(unfold(ics).includes('LOCATION:스튜디오 모래 · 서울 성동구 성수이로7길 18 · 2층'));
  assert.ok(ics.includes('URL:https://x.test/view.html?d=IV1.abc'));
  const same = I.buildICS(s, '', new Date('2026-12-02T03:04:05Z'));
  assert.equal(same.split('UID:')[1].split('\r\n')[0], ics.split('UID:')[1].split('\r\n')[0], 'UID 안정적');
});

test('ICS: 쉼표·줄바꿈 이스케이프와 75바이트 폴딩', () => {
  const s = Object.assign(I.presetState('party'), {
    title: '파티, 저녁; 함께', note: '회비는 30,000원\n계좌로 부탁드립니다. '.repeat(3)
  });
  const ics = I.buildICS(s, '', new Date('2026-12-02T00:00:00Z'));
  const flat = unfold(ics);
  assert.ok(flat.includes('SUMMARY:파티\\, 저녁\\; 함께'));
  assert.ok(flat.includes('회비는 30\\,000원 계좌로'));
  for (const line of ics.split('\r\n')) {
    assert.ok(Buffer.byteLength(line, 'utf8') <= 75, 'line: ' + line.slice(0, 30) + ' (' + Buffer.byteLength(line, 'utf8') + ')');
  }
});

test('ICS: 시간이 없으면 종일 일정, 날짜가 없으면 빈 문자열', () => {
  const allDay = I.buildICS(Object.assign(I.blankState(), { title: '하루 행사', startDate: '2026-12-24' }), '', new Date('2026-12-02T00:00:00Z'));
  assert.ok(allDay.includes('DTSTART;VALUE=DATE:20261224'));
  assert.ok(allDay.includes('DTEND;VALUE=DATE:20261225'));
  assert.equal(I.buildICS(I.blankState(), ''), '');
});

test('ICS 데이터 URI는 text/calendar다', () => {
  const uri = I.icsDataUri(I.buildICS(I.presetState('popup'), ''));
  assert.ok(uri.startsWith('data:text/calendar;charset=utf-8,'));
  assert.equal(decodeURIComponent(uri.split(',')[1]).startsWith('BEGIN:VCALENDAR'), true);
});

/* ------------------------------------------------------------------ QR */

test('QR 행렬: 크기·파인더·타이밍·다크 모듈 규격', () => {
  const qr = I.qrMatrix('https://x.test/view.html?d=' + I.encodeInvite(I.presetState('popup')), { ecc: 'L' });
  assert.equal(qr.size, qr.version * 4 + 17);
  assert.equal(qr.matrix.length, qr.size);
  assert.equal(qr.matrix[0].length, qr.size);
  assert.equal(qr.matrix[4 * qr.version + 9][8], 1, '다크 모듈');
  for (const [oy, ox] of [[0, 0], [0, qr.size - 7], [qr.size - 7, 0]]) {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        assert.equal(qr.matrix[oy + r][ox + c], edge || center ? 1 : 0, 'finder ' + oy + ',' + ox);
      }
    }
  }
  for (let i = 8; i < qr.size - 8; i += 1) {
    assert.equal(qr.matrix[6][i], i % 2 === 0 ? 1 : 0, 'timing row ' + i);
  }
});

test('QR SVG: 외부 요청 없이 인라인으로 그린다', () => {
  const svg = I.qrSvg('https://x.test/view.html?d=IV1.abc', { ecc: 'M' });
  assert.ok(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"'));
  assert.ok(svg.includes('<rect width='));
  assert.ok(svg.includes('<path d="M'));
  assert.equal(/https?:\/\/(?!www\.w3\.org)/.test(svg), false, '외부 URL 없음');
});

test('QR 용량 초과는 예외로 알린다', () => {
  assert.throws(() => I.qrMatrix('a'.repeat(4000), { ecc: 'H' }), /용량/);
});

/* ------------------------------------------------------------------ 카드 렌더 */

test('카드: 종류·테마·디데이·핵심 정보가 들어간다', () => {
  const html = I.renderCard(I.presetState('popup'), { today: TODAY, qrText: 'https://x.test/v' });
  assert.match(html, /class="inv inv--kind-popup inv--th-cream"/);
  assert.match(html, /data-inv-kind="popup"/);
  assert.match(html, /data-inv-theme="cream"/);
  assert.match(html, /D-3/);
  assert.match(html, /무드 팝업 스토어 오픈/);
  assert.match(html, /2026\. 12\. 5\. \(토\) – 12\. 21\. \(월\) · 11:00–21:00/);
  assert.match(html, /무드 성수 쇼룸/);
  assert.match(html, /서울 성동구 연무장길 42/);
  assert.match(html, /오픈 20% 할인/);
  assert.match(html, /data-copy="address"/);
  assert.match(html, /사전 예약하기/);
  assert.match(html, /https:\/\/forms\.gle\/mood-popup/);
  assert.match(html, /<svg/);
  assert.match(html, /서버에 저장되지 않습니다/);
});

test('카드: 계좌·드레스코드·문의·QR은 있을 때만', () => {
  const party = I.renderCard(I.presetState('party'), { today: TODAY, qrText: 'https://x.test/v' });
  assert.match(party, /회비 계좌/);
  assert.match(party, /국민은행 123-45-678901/);
  assert.match(party, /data-copy="account"/);
  assert.match(party, /드레스코드/);
  const popup = I.renderCard(I.presetState('popup'), { today: TODAY });
  assert.equal(popup.includes('inv__qr'), false, 'qrText 없으면 QR 없음');
  assert.equal(popup.includes('회비 계좌'), false);
});

test('카드: XSS·위험 링크를 막는다', () => {
  const s = Object.assign(I.presetState('seminar'), {
    title: '<img src=x onerror=alert(1)>',
    subtitle: '" onmouseover="alert(2)',
    venue: '<script>alert(3)</script>',
    note: '</p><script>alert(4)</script>',
    items: [{ label: '<b>x</b>', text: '"><svg onload=alert(5)>' }],
    reserveUrl: 'javascript:alert(6)',
    mapUrl: ' data:text/html,<script>alert(7)</script>'
  });
  const html = I.renderCard(s, { today: TODAY, qrText: 'https://x.test/v' });
  assert.equal(html.includes('<script'), false);
  assert.equal(html.includes('<img'), false);
  assert.equal(html.includes('javascript:'), false);
  assert.equal(html.includes('<svg onload'), false);
  assert.equal(html.includes('<b>x</b>'), false);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(html.includes('&quot; onmouseover=&quot;'));
});

test('카드: interactive=false면 복사 버튼을 빼고 지도 링크는 남긴다', () => {
  const s = Object.assign(I.presetState('popup'), { mapUrl: 'https://map.naver.com/p/entry/x' });
  const html = I.renderCard(s, { today: TODAY, interactive: false });
  assert.equal(html.includes('data-copy'), false);
  assert.ok(html.includes('지도 열기'));
  assert.ok(html.includes('https://map.naver.com/p/entry/x'));
});

/* ------------------------------------------------------------------ 단독 HTML */

test('단독 HTML: 자기완결·인쇄·캘린더 링크', () => {
  const s = I.presetState('class');
  const html = I.renderStandalone(s, { url: 'https://x.test/view.html?d=IV1.abc' });
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /<meta name="viewport"/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.match(html, /<style>/);
  assert.match(html, /data:text\/calendar/);
  assert.match(html, /원데이 도자기 클래스/);
  assert.match(html, /window\.print/);
  assert.equal(/<script src=/.test(html), false, '외부 스크립트 없음');
  assert.equal(/<link[^>]+stylesheet/.test(html), false, '외부 CSS 없음');
  assert.equal(/https:\/\/cdn\./.test(html), false, 'CDN 없음');
});

test('파일 이름은 제목에서 안전하게 만든다', () => {
  assert.equal(I.fileName({ title: '무드 팝업/스토어: 오픈?' }, 'html'), '초대한장_무드팝업스토어오픈.html');
  assert.equal(I.fileName({ title: '' }, 'ics'), '초대한장_초대장.ics');
  assert.ok(I.fileName({ title: '가'.repeat(80) }).length <= 40);
});

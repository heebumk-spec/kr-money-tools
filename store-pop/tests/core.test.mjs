import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const SP = require('../assets/core.js');

const rowsOf = (qr) => qr.matrix.map((row) => row.join('')).join('\n');
const sha = (text) => crypto.createHash('sha256').update(text).digest('hex');

/* WIFI 표준 문자열을 다시 필드로 푸는 검증용 파서 (이스케이프 규칙 확인) */
function parseWifi(text) {
  const body = text.replace(/^WIFI:/, '').replace(/;;$/, ';');
  const out = {};
  let field = '';
  let value = '';
  let inValue = false;
  const flush = () => {
    if (!field) return;
    out[field] = value;
    field = '';
    value = '';
  };
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '\\' && i + 1 < body.length) {
      const next = body[i + 1];
      value += next === 'n' ? '\n' : next;
      i += 1;
      continue;
    }
    if (ch === ';') { flush(); inValue = false; continue; }
    if (ch === ':' && !inValue) { inValue = true; continue; }
    if (inValue) value += ch;
    else field += ch;
  }
  flush();
  return out;
}

/* --------------------------------------------------------------- 상수 */

test('상수: 템플릿 4종 · 테마 5종 · 판형 3종 · 업종 예시 4종', () => {
  assert.deepEqual(SP.TEMPLATES.map((t) => t.id), ['combo', 'wifi', 'pay', 'event']);
  for (const t of SP.TEMPLATES) {
    assert.ok(t.name.length > 4, t.id + ' 이름');
    assert.ok(t.desc.length > 10, t.id + ' 설명');
    assert.ok(t.defaultTitle.length > 2, t.id + ' 기본 제목');
    assert.ok(t.uses.length >= 1, t.id + ' 사용 필드');
  }
  assert.deepEqual(SP.THEMES.map((t) => t.id), ['white', 'kraft', 'dark', 'mint', 'navy']);
  for (const th of SP.THEMES) {
    for (const key of ['bg', 'ink', 'muted', 'card', 'line', 'accent', 'accentInk', 'chip']) {
      assert.match(th[key], /^#[0-9a-f]{6}$/i, th.id + '.' + key);
    }
    assert.ok(th.name.length > 2 && th.desc.length > 5);
  }
  assert.deepEqual(SP.FORMATS.map((f) => f.id), ['a4', 'a5', 'tent']);
  const byId = Object.fromEntries(SP.FORMATS.map((f) => [f.id, f]));
  assert.deepEqual([byId.a4.w, byId.a4.h, byId.a4.fold], [210, 297, false]);
  assert.deepEqual([byId.a5.w, byId.a5.h, byId.a5.fold], [148, 210, false]);
  assert.deepEqual([byId.tent.w, byId.tent.h, byId.tent.fold], [297, 210, true]);
  assert.deepEqual(SP.PRESETS.map((p) => p.id), ['cafe', 'popup', 'salon', 'unmanned']);
  for (const p of SP.PRESETS) {
    assert.ok(SP.TEMPLATES.some((t) => t.id === p.template), p.id + ' 템플릿');
    assert.ok(SP.THEMES.some((t) => t.id === p.theme), p.id + ' 테마');
  }
  assert.match(SP.LEGAL, /서버로 전송/);
  assert.match(SP.LEGAL, /와이파이 비밀번호/);
  assert.match(SP.LEGAL_TOOL, /참고용 무료 웹툴/);
});

/* ----------------------------------------------------------- 와이파이 QR */

test('wifi: 표준 형식 WIFI:T:…;S:…;P:…;; 를 만든다', () => {
  assert.equal(SP.wifiString({ ssid: 'HARU_CAFE', pass: 'haru2026', security: 'WPA' }), 'WIFI:T:WPA;S:HARU_CAFE;P:haru2026;;');
  assert.equal(SP.wifiString({ ssid: 'HARU_CAFE', pass: 'haru2026', security: 'WEP' }), 'WIFI:T:WEP;S:HARU_CAFE;P:haru2026;;');
  assert.equal(SP.wifiString({ ssid: 'GUEST', pass: '', security: 'nopass' }), 'WIFI:T:nopass;S:GUEST;;');
  assert.equal(SP.wifiString({ ssid: 'HARU', pass: 'abcd1234', hidden: true }), 'WIFI:T:WPA;S:HARU;P:abcd1234;H:true;;');
  assert.equal(SP.wifiString({ ssid: 'HARU', pass: 'abcd1234', security: '없는값' }), 'WIFI:T:WPA;S:HARU;P:abcd1234;;');
  assert.equal(SP.wifiString({ ssid: '', pass: '', security: 'WPA' }), 'WIFI:T:WPA;S:;;');
  for (const w of [{ ssid: 'a', pass: 'b' }, { ssid: '', pass: '' }, { ssid: '한글', pass: 'x', hidden: true }]) {
    assert.ok(SP.wifiString(w).endsWith(';;'), '항상 ;; 로 끝난다');
  }
});

test('wifi: 값 안의 \\ ; , : " 와 줄바꿈을 역슬래시로 이스케이프한다', () => {
  assert.equal(SP.wifiEscape('a;b'), 'a\\;b');
  assert.equal(SP.wifiEscape('a,b'), 'a\\,b');
  assert.equal(SP.wifiEscape('a:b'), 'a\\:b');
  assert.equal(SP.wifiEscape('a"b'), 'a\\"b');
  assert.equal(SP.wifiEscape('a\\b'), 'a\\\\b');
  assert.equal(SP.wifiEscape('a\nb'), 'a\\nb');
  assert.equal(SP.wifiEscape('a\r\nb'), 'a\\nb');
  assert.equal(SP.wifiEscape('a\\\\;b'), 'a\\\\\\\\\\;b', '역슬래시를 먼저 이스케이프한다');
  assert.equal(SP.wifiEscape(null), '');
});

test('wifi: 이스케이프한 문자열을 다시 풀면 원래 값이 나온다(왕복)', () => {
  const cases = [
    { ssid: '카페;하루, "테스트":\\', pass: 'p;a,s:s"w\\d' },
    { ssid: 'AI Rich Lab', pass: 'cafe1234' },
    { ssid: '줄바꿈\n이름', pass: 'x' }
  ];
  for (const c of cases) {
    const parsed = parseWifi(SP.wifiString({ ...c, security: 'WPA' }));
    assert.equal(parsed.T, 'WPA');
    assert.equal(parsed.S, c.ssid);
    assert.equal(parsed.P, c.pass);
  }
  const hidden = parseWifi(SP.wifiString({ ssid: 'H', pass: 'p', hidden: true }));
  assert.equal(hidden.H, 'true');
  const open = parseWifi(SP.wifiString({ ssid: 'OPEN', security: 'nopass' }));
  assert.equal(open.T, 'nopass');
  assert.equal(open.P, undefined, '개방형에는 P가 없다');
});

test('wifi: 한글 SSID 바이트 길이를 센다 (UTF-8 기준 32바이트 제한)', () => {
  assert.equal(SP.byteLength('abc'), 3);
  assert.equal(SP.byteLength('카페'), 6);
  assert.equal(SP.byteLength('😀'), 4);
  assert.equal(SP.byteLength(''), 0);
  const state = SP.normalizeState({ template: 'wifi', wifi: { ssid: '가'.repeat(11), pass: 'abcdefgh' } });
  assert.ok(SP.hasErrors(SP.validate(state)), '한글 11자(33바이트)는 오류');
  const ok = SP.normalizeState({ template: 'wifi', wifi: { ssid: '가'.repeat(10), pass: 'abcdefgh' } });
  assert.equal(SP.hasErrors(SP.validate(ok)), false);
});

/* ------------------------------------------------------------------ 주소 */

test('url: 스킴을 붙이고 위험한 스킴은 버린다', () => {
  assert.equal(SP.normalizeUrl('naver.me/haru'), 'https://naver.me/haru');
  assert.equal(SP.normalizeUrl('  https://instagram.com/haru.cafe  '), 'https://instagram.com/haru.cafe');
  assert.equal(SP.normalizeUrl('http://a.b'), 'http://a.b');
  assert.equal(SP.normalizeUrl('mailto:me@example.kr'), 'mailto:me@example.kr');
  assert.equal(SP.normalizeUrl('tel:0212345678'), 'tel:0212345678');
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,<script>x</script>', 'vbscript:msgbox', 'file:///etc/passwd', 'https://', 'http:///', '   ']) {
    assert.equal(SP.normalizeUrl(bad), '', bad + ' 는 거절');
  }
  assert.equal(SP.normalizeUrl('https://a.b/' + 'x'.repeat(600)).length, 500, '500자로 자른다');
  assert.equal(SP.domainOf('https://www.instagram.com/haru.cafe'), 'instagram.com');
  assert.equal(SP.instaHandle('https://instagram.com/haru.cafe'), '@haru.cafe');
  assert.equal(SP.instaHandle('https://naver.me/abc'), 'naver.me');
});

/* ------------------------------------------------------------ 상태 모델 */

test('state: 빈 값·잘못된 값은 기본값으로, 글자 수는 자른다', () => {
  const s = SP.blankState();
  assert.equal(s.template, 'combo');
  assert.equal(s.theme, 'white');
  assert.equal(s.format, 'a4');
  assert.deepEqual(s.wifi, { ssid: '', pass: '', security: 'WPA', hidden: false, showPass: true });

  const n = SP.normalizeState({
    template: '없는템플릿', theme: '핑크', format: 'b5',
    shop: { name: '  가게   이름  ', tagline: 'x'.repeat(200), note: 'y'.repeat(200), phone: '01012345678' },
    wifi: { ssid: 'a'.repeat(80), pass: 'p'.repeat(100), security: 'weird', hidden: 1 },
    links: { review: 'naver.me/x', reviewLabel: '', insta: 'https://instagram.com/a', instaLabel: '' },
    pay: { bank: '국민', account: '123', holder: '', qrKind: 'bogus', url: 'javascript:1', steps: '1줄\n2줄\n\n3줄' },
    event: { title: 't', period: 'p', benefit: 'b', url: 'instagram.com/ev' }
  });
  assert.equal(n.template, 'combo');
  assert.equal(n.theme, 'white');
  assert.equal(n.format, 'a4');
  assert.equal(n.shop.name, '가게 이름');
  assert.equal(n.shop.tagline.length, SP.MAX.tagline);
  assert.equal(n.shop.note.length, SP.MAX.note);
  assert.equal(n.shop.phone, '010-1234-5678');
  assert.equal(n.wifi.ssid.length, SP.MAX.ssid);
  assert.equal(n.wifi.pass.length, SP.MAX.pass);
  assert.equal(n.wifi.security, 'WPA');
  assert.equal(n.wifi.hidden, true);
  assert.equal(n.links.review, 'https://naver.me/x');
  assert.equal(n.links.reviewLabel, '리뷰 남기기');
  assert.equal(n.links.instaLabel, '인스타 팔로우');
  assert.equal(n.pay.qrKind, 'account');
  assert.equal(n.pay.url, '');
  assert.deepEqual(n.pay.steps, ['1줄', '2줄', '3줄']);
  assert.equal(n.event.url, 'https://instagram.com/ev');
  assert.ok(SP.normalizeState(n).shop.name === n.shop.name, '정규화는 멱등');
});

test('state: 전화번호 형식과 이용 안내 줄 수 제한', () => {
  assert.equal(SP.formatPhone('0212345678'), '02-1234-5678');
  assert.equal(SP.formatPhone('01012345678'), '010-1234-5678');
  assert.equal(SP.formatPhone('0311234567'), '031-123-4567');
  assert.equal(SP.formatPhone(''), '');
  const steps = SP.parseSteps('1\n2\n3\n4\n5\n6\n7', []);
  assert.equal(steps.length, 5);
  assert.deepEqual(SP.parseSteps([' a ', '', 'b'], []), ['a', 'b']);
  assert.deepEqual(SP.parseSteps('', ['기본']), ['기본']);
  assert.equal(SP.parseSteps(['x'.repeat(80)], [])[0].length, SP.MAX.stepLen);
});

test('state: 예시·프리셋 상태가 그대로 안내판이 된다', () => {
  for (const id of ['cafe', 'popup', 'salon', 'unmanned']) {
    const s = SP.presetState(id);
    assert.ok(s, id);
    assert.equal(s.sample, true);
    assert.ok(s.shop.name.length > 1, id + ' 상호');
    assert.equal(s.template, SP.presetOf(id).template);
  }
  assert.equal(SP.presetState('nope'), null);
  const combo = SP.sampleState('combo');
  assert.equal(combo.template, 'combo');
  assert.ok(combo.wifi.ssid);
  assert.equal(SP.sampleState('pay').template, 'pay');
  assert.equal(SP.sampleState('event').template, 'event');
  assert.equal(SP.titleOf(SP.blankState()), '와이파이 & 리뷰');
  const custom = SP.normalizeState({ template: 'wifi', title: '무료 와이파이 존' });
  assert.equal(SP.titleOf(custom), '무료 와이파이 존');
});

/* ------------------------------------------------------------ QR 페이로드 */

test('payload: 템플릿마다 담기는 QR이 다르다', () => {
  const cafe = SP.presetState('cafe');
  const combo = SP.qrPayloads(cafe);
  assert.equal(combo.length, 3);
  assert.deepEqual(combo.map((p) => p.key), ['wifi', 'review', 'insta']);
  assert.equal(combo[0].text, SP.wifiString(cafe.wifi));
  assert.equal(combo[1].text, cafe.links.review);
  assert.equal(combo[1].label, '리뷰 남기기');

  const onlyWifi = SP.qrPayloads(SP.normalizeState({ template: 'combo', wifi: { ssid: 'A', pass: 'b' } }));
  assert.equal(onlyWifi.length, 1, '링크가 없으면 와이파이 한 칸');

  const wifi = SP.qrPayloads(SP.normalizeState({ template: 'wifi', wifi: { ssid: 'A', pass: 'b' } }));
  assert.equal(wifi.length, 1);
  assert.equal(wifi[0].kind, 'wifi');

  const pay = SP.qrPayloads(SP.presetState('unmanned'));
  assert.equal(pay.length, 1);
  assert.equal(pay[0].kind, 'account');
  assert.match(pay[0].text, /국민은행 123-45-678901/);
  assert.match(pay[0].text, /예금주 무드스튜디오/);

  const payUrl = SP.qrPayloads(SP.normalizeState({ template: 'pay', pay: { account: '1', qrKind: 'url', url: 'pay.me/x' } }));
  assert.equal(payUrl[0].kind, 'url');
  assert.equal(payUrl[0].text, 'https://pay.me/x');

  const event = SP.qrPayloads(SP.presetState('popup'));
  assert.equal(event[0].kind, 'url');
  assert.equal(event[0].text, 'https://instagram.com/mood.popup');
});

test('payload: 계좌 텍스트는 은행·계좌·예금주를 줄바꿈으로 묶는다', () => {
  assert.equal(SP.accountText({ bank: '국민은행', account: '123-45-678901', holder: '무드' }), '국민은행 123-45-678901\n예금주 무드');
  assert.equal(SP.accountText({ bank: '', account: '123', holder: '' }), '123');
  assert.equal(SP.accountText({}), '');
});

/* ------------------------------------------------------------------ 검증 */

test('validate: 템플릿별 필수 항목과 경고', () => {
  const empty = SP.normalizeState({ template: 'wifi' });
  const wifiList = SP.validate(empty);
  assert.ok(wifiList.some((w) => w.level === 'error' && w.field === 'wifi.ssid'));
  assert.ok(SP.hasErrors(wifiList));

  const shortPass = SP.normalizeState({ template: 'wifi', wifi: { ssid: 'A', pass: 'abc' } });
  assert.ok(SP.validate(shortPass).some((w) => w.level === 'warn' && w.field === 'wifi.pass'));

  const combo = SP.normalizeState({ template: 'combo', wifi: { ssid: 'A', pass: 'abcdefgh' } });
  const comboList = SP.validate(combo);
  assert.ok(comboList.some((w) => w.field === 'links.review' && w.level === 'warn'));
  assert.ok(comboList.some((w) => w.field === 'links.insta' && w.level === 'warn'));
  assert.equal(SP.hasErrors(comboList), false, '링크 없음은 경고일 뿐');

  const pay = SP.normalizeState({ template: 'pay' });
  assert.ok(SP.validate(pay).some((w) => w.level === 'error' && w.field === 'pay.account'));
  const payUrl = SP.normalizeState({ template: 'pay', pay: { account: '1', qrKind: 'url' } });
  assert.ok(SP.validate(payUrl).some((w) => w.level === 'error' && w.field === 'pay.url'));
  assert.ok(SP.validate(payUrl).some((w) => w.level === 'info' && w.field === 'pay.qrKind') === false, '링크 QR은 계좌 안내 문구 없음');

  const event = SP.normalizeState({ template: 'event' });
  assert.ok(SP.validate(event).some((w) => w.level === 'error' && w.field === 'event.url'));

  for (const id of ['cafe', 'popup', 'salon', 'unmanned']) {
    const s = SP.presetState(id);
    assert.equal(SP.hasErrors(SP.validate(s)), false, id + ' 예시는 오류 없음');
  }
  assert.equal(SP.hasErrors([]), false);
});

/* --------------------------------------------------------------------- QR */

test('qr: 와이파이 QR이 표준 크기·구조를 만족한다', () => {
  const text = 'WIFI:T:WPA;S:AI Rich Lab;P:cafe1234;;';
  const qr = SP.qrMatrix(text);
  assert.equal(qr.size, qr.version * 4 + 17);
  assert.equal(qr.matrix.length, qr.size);
  assert.ok(qr.mask >= 0 && qr.mask <= 7);
  const finder = (r0, c0) => {
    for (let r = 0; r < 7; r += 1) {
      for (let c = 0; c < 7; c += 1) {
        const dark = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
        if (qr.matrix[r0 + r][c0 + c] !== (dark ? 1 : 0)) return false;
      }
    }
    return true;
  };
  assert.ok(finder(0, 0) && finder(0, qr.size - 7) && finder(qr.size - 7, 0), '파인더 3개');
  for (let i = 8; i < qr.size - 8; i += 1) {
    assert.equal(qr.matrix[6][i], i % 2 === 0 ? 1 : 0, '타이밍 행');
    assert.equal(qr.matrix[i][6], i % 2 === 0 ? 1 : 0, '타이밍 열');
  }
  assert.equal(qr.matrix[qr.size - 8][8], 1, '다크 모듈');
});

test('qr: 골든 해시 — 인코더 출력이 바뀌면 잡는다', () => {
  const a = SP.qrMatrix('WIFI:T:WPA;S:AI Rich Lab;P:cafe1234;;');
  assert.equal(sha(rowsOf(a)), 'e38f83cfa19176ba6c0a300b2c39821e35628d8c54ef4ad131e73edb54c8bc8b');
  const b = SP.qrMatrix(SP.wifiString({ ssid: '카페 하루', pass: 'hanul2026!', security: 'WPA' }));
  assert.equal(b.version, 3);
  assert.equal(sha(rowsOf(b)), '25efc0ede4817a80cf6e32ac7c5ed3066a36cddc7b96be17aed1d899254d1a19');
  // 같은 입력은 항상 같은 코드(마스크 자동 선택이 결정적)
  assert.equal(rowsOf(SP.qrMatrix('https://instagram.com/haru.cafe')), rowsOf(SP.qrMatrix('https://instagram.com/haru.cafe')));
});

test('qr: 긴 주소·한글도 만들고, 용량을 넘으면 조용히 깨진 코드를 만들지 않는다', () => {
  const long = 'https://example.com/' + 'a'.repeat(400);
  assert.ok(SP.qrMatrix(long).version > 5);
  assert.ok(SP.qrMatrix('WIFI:T:WPA;S:' + '가'.repeat(10) + ';P:1;;').size > 20);
  assert.throws(() => SP.qrMatrix('x'.repeat(3000)), /용량/);
});

test('qrSvg: 인라인 SVG로 그리고 여백·viewBox가 규격대로다', () => {
  const svg = SP.qrSvg('https://instagram.com/haru.cafe');
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);
  assert.match(svg, /shape-rendering="crispEdges"/);
  assert.match(svg, /role="img"/);
  assert.match(svg, /<path d="M/);
  assert.ok(!svg.includes('<script'), '스크립트 없음');
  const qr = SP.qrMatrix('https://instagram.com/haru.cafe');
  assert.ok(svg.includes('viewBox="0 0 ' + (qr.size + 6) + ' ' + (qr.size + 6) + '"'), '기본 여백 3모듈');
  assert.ok(SP.qrSvg('x', { quiet: 0 }).includes('viewBox="0 0 ' + SP.qrMatrix('x').size + ' ' + SP.qrMatrix('x').size + '"'));
  assert.ok(SP.qrMatrix('x').size > 0);
});

/* ----------------------------------------------------------------- 레이아웃 */

test('layout: 판형마다 실제 mm 크기와 아이템이 나온다', () => {
  for (const p of SP.PRESETS) {
    for (const f of SP.FORMATS) {
      const s = SP.presetState(p.id);
      s.format = f.id;
      const L = SP.layout(s);
      assert.equal(L.w, f.w);
      assert.equal(L.h, f.h);
      assert.equal(L.format, f.id);
      assert.ok(L.items.length >= 6, p.id + '/' + f.id + ' 아이템 수');
      for (const it of L.items) {
        if (it.kind === 'fold') continue;
        assert.ok(it.x >= -0.5 && it.y >= -0.5, p.id + '/' + f.id + ' 음수 좌표');
        assert.ok(it.x + it.w <= f.w + 0.5, p.id + '/' + f.id + ' 오른쪽 넘침 ' + it.kind);
        assert.ok(it.y + it.h <= f.h + 0.5, p.id + '/' + f.id + ' 아래 넘침 ' + it.kind + ' ' + (it.text || ''));
      }
      const qrs = L.items.filter((it) => it.kind === 'qr');
      assert.ok(qrs.length >= 1, p.id + '/' + f.id + ' QR');
      for (const q of qrs) assert.ok(q.w >= 18, 'QR 최소 크기 ' + q.w + 'mm');
    }
  }
});

test('layout: 템플릿별 QR 개수와 강조 요소', () => {
  const combo = SP.layout(SP.presetState('cafe'));
  assert.equal(combo.items.filter((i) => i.kind === 'qr').length, 3);
  const texts = combo.items.filter((i) => i.kind === 'text').map((i) => i.text).join(' | ');
  assert.match(texts, /와이파이/);
  assert.match(texts, /리뷰 남기기/);
  assert.match(texts, /인스타 팔로우/);
  assert.match(texts, /HARU_CAFE/);

  const wifi = SP.layout(SP.normalizeState({ template: 'wifi', wifi: { ssid: 'MISO', pass: 'miso1234' } }));
  const wifiQr = wifi.items.filter((i) => i.kind === 'qr')[0];
  assert.ok(wifiQr.w >= 60, '와이파이 단독판 QR은 크다: ' + wifiQr.w);
  const wifiText = wifi.items.filter((i) => i.kind === 'text').map((i) => i.text).join(' | ');
  assert.match(wifiText, /MISO/);
  assert.match(wifiText, /miso1234/);

  const pay = SP.layout(SP.presetState('unmanned'));
  const payText = pay.items.filter((i) => i.kind === 'text').map((i) => i.text).join(' | ');
  assert.match(payText, /123-45-678901/);
  assert.match(payText, /이용 안내/);
  assert.match(payText, /문의 010-0000-0000/);

  const event = SP.layout(SP.presetState('popup'));
  const evText = event.items.filter((i) => i.kind === 'text').map((i) => i.text).join(' | ');
  assert.match(evText, /팔로우하고 10% 할인/);
  assert.match(evText, /2026\.12\.01/);
  assert.ok(event.items.some((i) => i.kind === 'box' && i.fill === 'accent'), '혜택 강조 띠');
});

test('layout: 비밀번호 인쇄를 끄면 비밀번호가 판면에 없다', () => {
  const s = SP.normalizeState({ template: 'wifi', wifi: { ssid: 'MISO', pass: 'miso1234', showPass: false }, shop: { name: '가게' } });
  const text = SP.layout(s).items.filter((i) => i.kind === 'text').map((i) => i.text).join(' | ');
  assert.ok(!text.includes('miso1234'), '판면에 비밀번호 없음');
  assert.match(text, /QR로 자동 입력/);
});

test('layout: 테이블 텐트는 접는 선과 180° 회전한 뒷면을 만든다', () => {
  const s = SP.presetState('cafe');
  s.format = 'tent';
  const L = SP.layout(s);
  const folds = L.items.filter((i) => i.kind === 'fold');
  assert.equal(folds.length, 1);
  assert.equal(folds[0].y, 105);
  const mirrored = L.items.filter((i) => i.mirror);
  const front = L.items.filter((i) => !i.mirror && i.kind !== 'fold' && !i.noMirror);
  assert.equal(mirrored.length, front.length, '앞면과 뒷면 아이템 수가 같다');
  for (const m of mirrored) {
    assert.ok(m.y >= 105 - 0.5, '뒷면은 아래 절반');
    assert.ok(m.y + m.h <= 210 + 0.5);
  }
  assert.ok(L.items.filter((i) => i.kind === 'qr' && i.mirror).length >= 3);
  const a4 = SP.presetState('cafe');
  assert.equal(SP.layout(a4).items.filter((i) => i.kind === 'fold').length, 0, 'A4에는 접는 선 없음');
});

/* ---------------------------------------------------------------- 렌더 */

test('renderBoard: 판형·테마 클래스와 mm 크기, QR 개수가 맞는다', () => {
  const cafe = SP.presetState('cafe');
  const html = SP.renderBoard(cafe);
  assert.match(html, /^<div class="sp-board sp-fmt-a4 sp-th-kraft"/);
  assert.match(html, /width:210mm;height:297mm/);
  assert.equal((html.match(/class="sp-qr"/g) || []).length, 3);
  assert.match(html, /HARU_CAFE/);
  assert.match(html, /<svg /);
  const tent = SP.presetState('cafe');
  tent.format = 'tent';
  const tentHtml = SP.renderBoard(tent);
  assert.match(tentHtml, /sp-fmt-tent/);
  assert.match(tentHtml, /rotate\(180deg\)/, '뒷면은 회전');
  assert.equal((tentHtml.match(/class="sp-qr"/g) || []).length, 6, '앞뒤 3개씩');
});

test('renderBoard: 상호·문구에 HTML이 들어와도 그대로 실행되지 않는다(XSS 방어)', () => {
  const nasty = SP.normalizeState({
    template: 'combo',
    shop: { name: '<img src=x onerror="alert(1)">', tagline: '</div><script>alert(2)</script>', note: '"><svg onload=alert(3)>' },
    wifi: { ssid: '"><script>alert(4)</script>', pass: 'p' },
    links: { review: 'https://a.b/?q="><script>', insta: 'javascript:alert(5)' }
  });
  assert.equal(nasty.links.insta, '', 'javascript URL은 비운다');
  const html = SP.renderBoard(nasty);
  assert.ok(!html.includes('<img src=x'), '상호 이스케이프');
  assert.ok(!html.includes('<script>alert'), '스크립트 태그 없음');
  assert.ok(!html.includes('onerror="alert'), '이벤트 핸들러 문자열은 텍스트로만');
  assert.match(html, /&lt;img src=x/);
  assert.match(html, /&quot;&gt;&lt;script&gt;/);
  const empty = SP.renderBoard(SP.blankState());
  assert.match(empty, /sp-board/, '빈 상태도 판면을 그린다');
});

test('renderBoard: 테마 5종이 CSS 변수로 나온다', () => {
  const css = SP.boardCss();
  for (const th of SP.THEMES) {
    assert.ok(css.includes('.sp-th-' + th.id), th.id);
    assert.ok(css.includes('--sp-bg:' + th.bg), th.id + ' 배경색');
  }
  assert.match(css, /@media print/);
  assert.match(css, /print-color-adjust:exact/);
  assert.ok(!/url\(\s*['"]?http/.test(css), '외부 이미지 요청 없음');
  const html = SP.renderBoard(SP.presetState('unmanned'));
  assert.match(html, /sp-th-dark/);
});

test('pageCss: 판형마다 인쇄 용지 크기를 지정한다', () => {
  assert.equal(SP.pageCss('a4'), '@page{size:210mm 297mm;margin:0}');
  assert.equal(SP.pageCss('a5'), '@page{size:148mm 210mm;margin:0}');
  assert.equal(SP.pageCss('tent'), '@page{size:297mm 210mm;margin:0}');
  assert.equal(SP.pageCss('nope'), SP.pageCss('a4'));
});

test('standaloneHtml: 인터넷 없이 열리는 자족 HTML', () => {
  const html = SP.standaloneHtml(SP.presetState('salon'));
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<meta charset="utf-8">/);
  assert.match(html, /<style>/, 'CSS 인라인');
  assert.match(html, /sp-board sp-fmt-a4 sp-th-mint/);
  assert.ok(!/<script/.test(html), '스크립트 없음(인쇄 안내만)');
  assert.ok(!/src="http/.test(html) && !/href="http/.test(html), '외부 리소스 없음');
  assert.match(html, /@page\{size:210mm 297mm/);
  assert.ok(html.length > 4000, '판면이 통째로 들어 있다');
  assert.match(html, /서버로 전송·저장되지 않고/);
  const xss = SP.standaloneHtml(SP.normalizeState({ shop: { name: '</title><script>x</script>' } }));
  assert.ok(!xss.includes('<script>x</script>'));
  assert.match(xss, /&lt;\/title&gt;/);
});

/* ------------------------------------------------------------- 파일 이름 */

test('파일 이름: 판형·템플릿이 들어가고 경로 문자는 지운다', () => {
  const s = SP.presetState('cafe');
  const png = SP.pngFileName(s);
  const html = SP.htmlFileName(s);
  assert.match(png, /\.png$/);
  assert.match(html, /\.html$/);
  assert.match(png, /매장판-카페-하루-3분할-통합판-A4\.png/);
  const nasty = SP.normalizeState({ shop: { name: 'a/b\\c:d*e?f"g<h>i|j' }, template: 'wifi', format: 'a5' });
  const safe = SP.pngFileName(nasty);
  assert.ok(!/[\\/:*?"<>|]/.test(safe), '경로 문자 제거: ' + safe);
  assert.ok(safe.length <= 62);
  assert.equal(SP.safeName(''), 'store-pop');
  assert.equal(SP.safeName('   '), 'store-pop');
});

/* -------------------------------------------------------- 캔버스(PNG) 그리기 */

function fakeCanvas() {
  const ops = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 0, font: '', textAlign: '', textBaseline: '',
    fillRect: (...a) => ops.push(['fillRect', ...a]),
    fillText: (t, x, y) => ops.push(['fillText', t, x, y]),
    measureText: (t) => ({ width: String(t).length * 8 }),
    save() { ops.push(['save']); },
    restore() { ops.push(['restore']); },
    translate: (...a) => ops.push(['translate', ...a]),
    rotate: (...a) => ops.push(['rotate', ...a]),
    beginPath() { ops.push(['beginPath']); },
    closePath() { ops.push(['closePath']); },
    moveTo: (...a) => ops.push(['moveTo', ...a]),
    lineTo: (...a) => ops.push(['lineTo', ...a]),
    quadraticCurveTo: (...a) => ops.push(['quadraticCurveTo', ...a]),
    roundRect: (...a) => ops.push(['roundRect', ...a]),
    fill() { ops.push(['fill']); },
    stroke() { ops.push(['stroke']); },
    setLineDash: (...a) => ops.push(['setLineDash', ...a])
  };
  return { ctx, ops };
}

test('drawBoard: A4는 1240×1754, 텐트는 1754×1240 픽셀', () => {
  const a4 = fakeCanvas();
  const info = SP.drawBoard(a4.ctx, SP.presetState('cafe'));
  assert.equal(info.width, 1240);
  assert.equal(info.height, 1754);
  assert.equal(info.format, 'a4');

  const tent = SP.presetState('cafe');
  tent.format = 'tent';
  const tentCanvas = fakeCanvas();
  const tentInfo = SP.drawBoard(tentCanvas.ctx, tent, { pixelWidth: 1754 });
  assert.equal(tentInfo.width, 1754);
  assert.equal(tentInfo.height, 1240, '텐트는 1754×1240(150dpi)');
  const tentDefault = SP.drawBoard(fakeCanvas().ctx, tent);
  assert.equal(tentDefault.width, 1240, '기본 폭은 1240');
  const a5 = SP.presetState('cafe');
  a5.format = 'a5';
  const a5Info = SP.drawBoard(fakeCanvas().ctx, a5, { pixelWidth: 620 });
  assert.equal(Math.round((a5Info.height / a5Info.width) * 100), Math.round((210 / 148) * 100), 'A5 비율 유지');
});

test('drawBoard: 글자와 QR 모듈을 실제로 그린다', () => {
  const { ctx, ops } = fakeCanvas();
  SP.drawBoard(ctx, SP.presetState('cafe'));
  const texts = ops.filter((o) => o[0] === 'fillText').map((o) => o[1]);
  assert.ok(texts.includes('카페 하루'), '상호');
  assert.ok(texts.some((t) => String(t).includes('와이파이')), '제목');
  assert.ok(texts.includes('HARU_CAFE'), 'SSID');
  const rects = ops.filter((o) => o[0] === 'fillRect');
  assert.ok(rects.length > 300, 'QR 모듈 수준으로 그린다: ' + rects.length);
  const { ctx: tentCtx, ops: tentOps } = fakeCanvas();
  const tent = SP.presetState('cafe');
  tent.format = 'tent';
  SP.drawBoard(tentCtx, tent);
  assert.ok(tentOps.some((o) => o[0] === 'rotate'), '뒷면 회전');
  assert.ok(tentOps.filter((o) => o[0] === 'save').length >= 10, '회전 저장/복원 쌍');
  assert.equal(tentOps.filter((o) => o[0] === 'save').length, tentOps.filter((o) => o[0] === 'restore').length);
});

test('drawBoard: 빈 상태·긴 글자에도 멈추지 않는다', () => {
  const { ctx } = fakeCanvas();
  const empty = SP.drawBoard(ctx, SP.blankState());
  assert.equal(empty.width, 1240);
  const long = SP.normalizeState({
    shop: { name: '아주아주아주긴상호이름테스트가게', tagline: '가'.repeat(90), note: '나'.repeat(120) },
    template: 'wifi', wifi: { ssid: 'a'.repeat(32), pass: 'b'.repeat(63) }
  });
  assert.doesNotThrow(() => SP.drawBoard(fakeCanvas().ctx, long));
});

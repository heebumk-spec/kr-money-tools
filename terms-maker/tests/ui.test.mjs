import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* 브라우저 없이 studio.js / landing.js를 실제로 실행하는 DOM 스텁.
   페이지 HTML의 id를 그대로 만들어 붙이고, 이벤트는 실제처럼 위로 버블링한다. */

let REG = new Map();
let DOWNLOADS = [];

class El {
  constructor(tag, attrs = {}) {
    this.tagName = String(tag).toUpperCase();
    this.attrs = Object.assign({}, attrs);
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.listeners = {};
    this.value = attrs.value === undefined ? '' : attrs.value;
    this.checked = Object.prototype.hasOwnProperty.call(attrs, 'checked');
    this.disabled = Object.prototype.hasOwnProperty.call(attrs, 'disabled');
    this.hidden = Object.prototype.hasOwnProperty.call(attrs, 'hidden');
    this.className = attrs.class || '';
    this.href = attrs.href || '';
    this.download = attrs.download || '';
    this.type = attrs.type || '';
    this.id = attrs.id || '';
    this.files = [];
    this._text = '';
    this._html = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() {
    if (this.children.length) return this._text + this.children.map((c) => c.textContent).join('');
    if (this._text) return this._text;
    return String(this._html).replace(/<[^>]*>/g, '');
  }
  set innerHTML(v) { this._html = String(v); this.children = []; }
  get innerHTML() { return this._html; }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    if (child.id) REG.set(child.id, child);
    return child;
  }
  removeChild(child) {
    this.children = this.children.filter((c) => c !== child);
    child.parentNode = null;
    return child;
  }
  setAttribute(key, value) {
    this.attrs[key] = String(value);
    if (key === 'id') { this.id = String(value); REG.set(this.id, this); }
    if (key === 'value') this.value = String(value);
    if (key === 'href') this.href = String(value);
    if (key === 'download') this.download = String(value);
    if (key === 'type') this.type = String(value);
    if (key === 'class') this.className = String(value);
  }
  getAttribute(key) {
    return Object.prototype.hasOwnProperty.call(this.attrs, key) ? this.attrs[key] : null;
  }
  removeAttribute(key) { delete this.attrs[key]; }
  hasAttribute(key) { return Object.prototype.hasOwnProperty.call(this.attrs, key); }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  dispatch(type, extra = {}) {
    const event = Object.assign({
      type,
      target: this,
      preventDefault() {},
      stopPropagation() {}
    }, extra);
    let node = this;
    while (node) {
      (node.listeners[type] || []).forEach((fn) => fn(event));
      node = node.parentNode;
    }
    return event;
  }
  click() {
    if (this.tagName === 'A') DOWNLOADS.push({ href: this.href, download: this.download });
    this.dispatch('click');
  }
  remove() {
    if (this.parentNode) this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
  }
  closest(selector) {
    let node = this;
    while (node) {
      if (matches(node, selector)) return node;
      node = node.parentNode;
    }
    return null;
  }
  querySelectorAll(selector) { return queryAll(this, selector); }
  querySelector(selector) { return queryAll(this, selector)[0] || null; }
  focus() { this.focused = true; }
  scrollIntoView() {}
  select() { this.selected = true; }
  setSelectionRange() {}
}

function matchOne(el, selector) {
  const sel = selector.trim();
  if (!sel) return false;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return String(el.className).split(/\s+/).includes(sel.slice(1));
  const m = /^([a-zA-Z]*)\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
  if (m) {
    const tag = m[1];
    const attr = m[2];
    const value = m[3];
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    if (!el.hasAttribute(attr)) return false;
    return value === undefined ? true : String(el.getAttribute(attr)) === value;
  }
  return el.tagName === sel.toUpperCase();
}

function matches(el, selector) {
  return selector.split(',').some((part) => matchOne(el, part));
}

function queryAll(root, selector) {
  const out = [];
  const walk = (node) => {
    for (const child of node.children) {
      if (matches(child, selector)) out.push(child);
      walk(child);
    }
  };
  walk(root);
  return out;
}

const TAGS = 'input|textarea|select|option|canvas|div|p|section|span|article|aside|button|h1|h2|h3|h4|pre|i|b|strong|em|label|a|main|header|footer|nav|ul|ol|li|details|summary|table|thead|tbody|tr|th|td|form|fieldset|legend|small';

function parseAttrs(text) {
  const attrs = {};
  for (const a of text.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
    if (!a[1]) continue;
    attrs[a[1]] = a[2] === undefined ? '' : a[2];
  }
  return attrs;
}

function buildDocument(html) {
  REG = new Map();
  const body = new El('body');
  const doc = {
    readyState: 'complete',
    body,
    fonts: { load: () => Promise.resolve(), addEventListener() {} },
    createElement(tag) { return new El(tag); },
    createTextNode(text) { const el = new El('#text'); el._text = text; return el; },
    getElementById(id) { return REG.get(id) || null; },
    querySelectorAll(selector) { return queryAll(body, selector); },
    querySelector(selector) { return queryAll(body, selector)[0] || null; },
    addEventListener() {},
    execCommand() { return true; }
  };

  const re = new RegExp('<(?:' + TAGS + ')\\b([^>]*?)id="([^"]+)"([^>]*)>', 'g');
  for (const m of html.matchAll(re)) {
    const attrs = Object.assign(parseAttrs(m[1]), parseAttrs(m[3]), { id: m[2] });
    const tag = /^<([a-zA-Z0-9]+)/.exec(m[0])[1];
    const el = new El(tag, attrs);
    body.appendChild(el);
  }
  return doc;
}

function bootstrap(html, scripts, options = {}) {
  const doc = buildDocument(html);
  DOWNLOADS = [];
  global.document = doc;
  global.window = global;
  global.confirm = () => true;
  global.addEventListener = () => {};
  global.removeEventListener = () => {};
  const href = options.href || 'https://heebumk.test/kr-money-tools/terms-maker/studio.html';
  global.location = {
    href,
    hash: options.hash || '',
    search: options.search || '',
    origin: 'https://heebumk.test',
    pathname: new URL(href).pathname
  };
  const store = options.store || new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
  const copied = [];
  Object.defineProperty(global, 'navigator', {
    value: { clipboard: { writeText: (t) => { copied.push(String(t)); return Promise.resolve(); } } },
    configurable: true,
    writable: true
  });
  const blobs = [];
  global.Blob = class {
    constructor(parts, opts) { this.parts = parts; this.type = (opts && opts.type) || ''; blobs.push(this); }
    get text() { return this.parts.join(''); }
  };
  global.URL.createObjectURL = () => 'blob:stub';
  global.URL.revokeObjectURL = () => {};
  let printed = 0;
  global.print = () => { printed += 1; };
  global.scrollTo = () => {};

  delete require.cache[require.resolve('../assets/core.js')];
  global.TM = require('../assets/core.js');
  for (const file of scripts) {
    new Function(read(file))();
  }
  return { doc, store, copied, blobs, downloads: DOWNLOADS, printed: () => printed };
}

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

function studioBoot(options = {}) {
  return bootstrap(read('studio.html'), ['assets/studio.js'], options);
}

function landingBoot(options = {}) {
  return bootstrap(read('index.html'), ['assets/landing.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/terms-maker/'
  }, options));
}

const sheetOf = (doc) => doc.getElementById('docSheet').innerHTML;
const input = (doc, id, value, type = 'input') => {
  const el = doc.getElementById(id);
  el.value = value;
  el.dispatch('input');
  el.dispatch(type);
  return el;
};
const check = (doc, id, checked) => {
  const el = doc.getElementById(id);
  el.checked = checked;
  el.dispatch('change');
  return el;
};

/* --------------------------------------------------------------- 스튜디오 */

test('스튜디오: 부팅하면 문서 3종과 빈 입력 상태로 시작한다', () => {
  const { doc } = studioBoot();

  assert.equal(doc.getElementById('previewDoc').textContent, '개인정보처리방침');
  assert.match(doc.getElementById('previewPreset').textContent, /쇼핑몰/);
  assert.equal(doc.getElementById('docPrivacy').checked, true);
  assert.equal(doc.getElementById('docTerms').checked, true);
  assert.equal(doc.getElementById('docCommerce').checked, true);
  assert.equal(doc.getElementById('tabPrivacy').hidden, false);
  assert.equal(doc.getElementById('tabTerms').hidden, false);
  assert.equal(doc.getElementById('statItems').textContent, '6');
  assert.equal(doc.getElementById('summaryCount').textContent, '3종');

  const sheet = sheetOf(doc);
  assert.match(sheet, /<article class="ykw-doc" data-doc="privacy"/);
  assert.match(sheet, /개인정보처리방침/);
  assert.match(sheet, /제1조/);
  assert.match(sheet, /법률 자문이 아닙니다/);

  assert.match(doc.getElementById('warnList').textContent, /상호\(서비스명\)를 입력하세요/);
  assert.match(doc.getElementById('status').textContent, /상호와 연락처를 입력하면/);
  assert.match(doc.getElementById('previewBox').value, /^개인정보처리방침/);
});

test('스튜디오: 사업자 정보를 넣으면 미리보기와 요약이 따라온다', () => {
  const { doc, store } = studioBoot();

  input(doc, 'bizName', '하루상회');
  assert.match(sheetOf(doc), /하루상회/);
  assert.match(doc.getElementById('summaryNote').textContent, /하루상회/);

  input(doc, 'bizOwner', '최민지');
  input(doc, 'bizEmail', 'help@harusang.kr');
  const phone = input(doc, 'bizPhone', '0212345678', 'change');
  assert.equal(phone.value, '02-1234-5678', '연락처 형식을 맞춘다');

  const bizNo = input(doc, 'bizNo', '1248100998', 'change');
  assert.equal(bizNo.value, '124-81-00998', '사업자번호 형식을 맞춘다');
  doc.getElementById('tabCommerce').dispatch('click');
  assert.match(sheetOf(doc), /124-81-00998/, '사업자 정보 표에 들어간다');
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장됨/);

  const saved = JSON.parse(store.get('tm:state.v1'));
  assert.equal(saved.biz.name, '하루상회');
  assert.equal(saved.biz.bizNo, '124-81-00998');
});

test('스튜디오: 수집 항목을 끄면 표와 통계가 바로 바뀐다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '하루상회');
  assert.match(sheetOf(doc), /이메일 주소/);

  check(doc, 'itemEmail', false);
  assert.equal(sheetOf(doc).includes('이메일 주소'), false, '표에서 빠진다');
  assert.equal(doc.getElementById('statItems').textContent, '5');

  check(doc, 'itemPw', true);
  assert.match(sheetOf(doc), /비밀번호/);
  assert.equal(doc.getElementById('statItems').textContent, '6');
});

test('스튜디오: 보유 기간을 바꾸면 조항과 입력 상태가 바뀐다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '하루상회');

  const select = doc.getElementById('retentionSelect');
  select.value = 'year5';
  select.dispatch('change');
  assert.match(sheetOf(doc), /보유 기간: 수집일로부터 5년/);

  select.value = 'custom';
  select.dispatch('change');
  assert.equal(doc.getElementById('customYears').disabled, false, '직접 입력이 열린다');
  input(doc, 'customYears', '7');
  assert.match(sheetOf(doc), /수집일로부터 7년/);

  select.value = 'legal';
  select.dispatch('change');
  assert.match(sheetOf(doc), /전자상거래법 법정 보존 기간/);
  assert.match(sheetOf(doc), /표시·광고에 관한 기록/);
});

test('스튜디오: 위탁 업체를 체크하면 업체명이 채워지고 표에 들어간다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '하루상회');
  assert.match(sheetOf(doc), /현재 개인정보 처리 업무를 외부에 위탁하지 않고 있습니다/);

  check(doc, 'pCourier', true);
  const company = doc.getElementById('pCourierCompany');
  assert.equal(company.value, 'CJ대한통운', '기본 업체명이 채워진다');
  assert.equal(company.disabled, false);
  assert.match(sheetOf(doc), /CJ대한통운/);
  assert.match(sheetOf(doc), /수탁업체/);

  input(doc, 'pCourierCompany', '우체국택배');
  assert.match(sheetOf(doc), /우체국택배/);

  check(doc, 'pCourier', false);
  assert.equal(doc.getElementById('pCourierCompany').disabled, true);
  assert.equal(sheetOf(doc).includes('우체국택배'), false);
});

test('스튜디오: 문서를 모두 끄려 하면 최소 1종이 남는다', () => {
  const { doc } = studioBoot();
  check(doc, 'docTerms', false);
  check(doc, 'docCommerce', false);
  assert.equal(doc.getElementById('tabTerms').hidden, true);
  assert.equal(doc.getElementById('tabCommerce').hidden, true);

  check(doc, 'docPrivacy', false);
  assert.equal(doc.getElementById('docPrivacy').checked, true, '마지막 문서는 유지');
  assert.match(doc.getElementById('status').textContent, /1개 이상 선택/);
  assert.match(doc.getElementById('summaryCount').textContent, /1종/);
});

test('스튜디오: 탭으로 문서를 바꾸면 미리보기·요약·복사 상자가 바뀐다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '하루상회');

  doc.getElementById('tabCommerce').dispatch('click');
  assert.equal(doc.getElementById('previewDoc').textContent, '교환·환불·배송 규정');
  assert.match(sheetOf(doc), /청약철회/);
  assert.match(doc.getElementById('previewBox').value, /^교환·환불·배송 규정/);
  assert.equal(doc.getElementById('tabCommerce').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('tabPrivacy').getAttribute('aria-pressed'), 'false');

  doc.getElementById('tabTerms').dispatch('click');
  assert.equal(doc.getElementById('previewDoc').textContent, '서비스 이용약관');
  assert.match(sheetOf(doc), /준거법 및 재판관할/);
});

test('스튜디오: 업종 프리셋을 바꾸면 조항과 기본값이 바뀐다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '워크랩');
  input(doc, 'bizOwner', '정하늘');

  doc.getElementById('presetDigital').dispatch('click');
  assert.equal(doc.getElementById('presetDigital').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('presetShop').getAttribute('aria-pressed'), 'false');
  assert.match(doc.getElementById('status').textContent, /디지털 콘텐츠/);
  assert.equal(doc.getElementById('commerceDigitalNoRefund').checked, true, '디지털은 환불 제한 기본');
  assert.equal(doc.getElementById('itemAddr').checked, false, '디지털은 배송지 기본 해제');
  assert.equal(doc.getElementById('bizName').value, '워크랩', '사업자 정보는 유지');
  doc.getElementById('tabCommerce').dispatch('click');
  assert.match(sheetOf(doc), /다운로드 링크/);
  assert.match(sheetOf(doc), /디지털 콘텐츠의 제공이 시작된 경우/);

  doc.getElementById('presetOffline').dispatch('click');
  assert.equal(doc.getElementById('termsPaid').checked, false);
  doc.getElementById('tabTerms').dispatch('click');
  assert.equal(sheetOf(doc).includes('유료 서비스 및 결제'), false);
});

test('스튜디오: 예시로 채우면 예시 배너와 값이 들어온다', () => {
  const { doc } = studioBoot();
  doc.getElementById('btnSample').dispatch('click');

  assert.equal(doc.getElementById('bizName').value, '하루상회');
  assert.equal(doc.getElementById('bizOwner').value, '최민지');
  assert.match(doc.getElementById('status').textContent, /예시 값을 채웠습니다/);
  assert.match(sheetOf(doc), /예시 값으로 만든 미리보기/);
  assert.equal(doc.getElementById('bizNo').value, '124-81-00998');
  assert.equal(doc.getElementById('pCourier').checked, true);
  assert.equal(doc.getElementById('pCourierCompany').value, 'CJ대한통운');
  assert.match(doc.getElementById('warnList').textContent, /예시 값이 들어 있습니다/);
  assert.equal(doc.getElementById('warnList').textContent.includes('⛔'), false, '예시에는 오류가 없다');
});

test('스튜디오: 예시 표시는 내 정보로 바꾸면 사라지고, 문서 선택은 유지된다', () => {
  const { doc } = studioBoot();
  check(doc, 'docTerms', false);
  doc.getElementById('btnSample').dispatch('click');
  assert.match(sheetOf(doc), /예시 값으로 만든 미리보기/);
  assert.equal(doc.getElementById('docTerms').checked, false, '예시를 채워도 문서 선택은 그대로');

  input(doc, 'bizName', '내 가게');
  assert.equal(sheetOf(doc).includes('예시 값으로 만든 미리보기'), false, '상호를 바꾸면 예시 표시가 사라진다');
  assert.match(sheetOf(doc), /내 가게/);
  assert.equal(doc.getElementById('warnList').textContent.includes('예시 값이 들어 있습니다'), false);
});

test('스튜디오: 복사 3형식과 3종 복사', async () => {
  const { doc, copied } = studioBoot();
  doc.getElementById('btnSample').dispatch('click');

  doc.getElementById('btnCopyText').dispatch('click');
  await tick();
  assert.match(copied[0], /^개인정보처리방침\n하루상회/);
  assert.match(doc.getElementById('status').textContent, /일반 텍스트로 복사/);

  doc.getElementById('btnCopyMd').dispatch('click');
  await tick();
  assert.match(copied[1], /^# 개인정보처리방침/);
  assert.match(copied[1], /## 제1조 \(목적\)/);
  assert.match(doc.getElementById('status').textContent, /마크다운/);

  doc.getElementById('btnCopyHtml').dispatch('click');
  await tick();
  assert.match(copied[2], /<article class="ykw-doc" data-doc="privacy">/);
  assert.match(copied[2], /<style>/);
  assert.match(doc.getElementById('status').textContent, /HTML 코드/);

  doc.getElementById('btnCopyAll').dispatch('click');
  await tick();
  const all = copied[3];
  assert.match(all, /개인정보처리방침/);
  assert.match(all, /서비스 이용약관/);
  assert.match(all, /교환·환불·배송 규정/);
  assert.match(doc.getElementById('status').textContent, /3종 문서를 텍스트로 복사/);
});

test('스튜디오: 필수 항목이 비면 인쇄를 막고, 채우면 인쇄한다', () => {
  const { doc, printed } = studioBoot();
  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(printed(), 0, '필수 항목 누락 시 인쇄 차단');
  assert.match(doc.getElementById('status').textContent, /인쇄 전에 필수 항목/);
  assert.equal(doc.getElementById('status').getAttribute('data-kind'), 'error');

  doc.getElementById('btnSample').dispatch('click');
  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(printed(), 1);
  assert.match(doc.getElementById('status').textContent, /인쇄 창을 엽니다/);
});

test('스튜디오: 단독 HTML·3종 합본 다운로드', () => {
  const { doc, downloads, blobs } = studioBoot();
  doc.getElementById('btnSample').dispatch('click');

  doc.getElementById('btnDownloadHtml').dispatch('click');
  assert.equal(downloads.length, 1);
  assert.equal(downloads[0].download, '약관한장_개인정보처리방침_하루상회.html');
  assert.match(blobs[0].type, /text\/html/);
  assert.match(blobs[0].text, /^<!DOCTYPE html>/);
  assert.match(blobs[0].text, /법률 자문이 아닙니다/);

  doc.getElementById('btnDownloadAll').dispatch('click');
  assert.equal(downloads.length, 2);
  assert.equal(downloads[1].download, '약관한장_3종합본_하루상회.html');
  assert.match(blobs[1].text, /서비스 이용약관/);
  assert.match(blobs[1].text, /교환·환불·배송 규정/);
});

test('스튜디오: 새로고침해도 저장된 입력을 복원한다', () => {
  const first = studioBoot();
  input(first.doc, 'bizName', '하루상회');
  input(first.doc, 'bizOwner', '최민지');
  const saved = first.store;

  const second = studioBoot({ store: saved });
  assert.equal(second.doc.getElementById('bizName').value, '하루상회');
  assert.equal(second.doc.getElementById('bizOwner').value, '최민지');
  assert.match(sheetOf(second.doc), /하루상회/);
  assert.match(second.doc.getElementById('status').textContent, /저장된 내용을 불러왔습니다/);
});

test('스튜디오: 입력값의 HTML은 미리보기에서 실행되지 않는다', () => {
  const { doc } = studioBoot();
  input(doc, 'bizName', '<img src=x onerror=alert(1)>');
  input(doc, 'bizOwner', '<script>alert(2)</script>');
  const sheet = sheetOf(doc);
  assert.equal(sheet.includes('<img src=x'), false, 'img 주입 차단');
  assert.equal(sheet.includes('<script>alert(2)</script>'), false, 'script 주입 차단');
  assert.match(sheet, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(sheet, /&lt;script&gt;alert\(2\)&lt;\/script&gt;/);
});

test('스튜디오: 문서마다 조항 수·글자 수·수집 항목 수를 보여 준다', () => {
  const { doc } = studioBoot();
  doc.getElementById('btnSample').dispatch('click');
  assert.ok(Number(doc.getElementById('statArticles').textContent) >= 10);
  assert.ok(Number(doc.getElementById('statChars').textContent.replace(/,/g, '')) > 1500);
  assert.equal(doc.getElementById('statItems').textContent, String(7));

  doc.getElementById('tabCommerce').dispatch('click');
  assert.equal(doc.getElementById('statArticles').textContent, '8');
  assert.match(doc.getElementById('summaryNote').textContent, /교환·환불·배송 규정 1종 기준/);
});

/* ------------------------------------------------------------------ 랜딩 */

test('랜딩: 예시 문서를 그리고 탭을 바꾸면 다른 문서가 나온다', () => {
  const { doc } = landingBoot();
  const sheet = () => doc.getElementById('demoSheet').innerHTML;

  assert.match(sheet(), /개인정보처리방침/);
  assert.match(sheet(), /하루상회/);
  assert.match(sheet(), /제1조/);
  assert.equal((sheet().match(/<section class="ykw-art">/g) || []).length, 3, '앞 3개 조항만 미리보기');
  assert.equal(doc.getElementById('demoPrivacy').getAttribute('aria-pressed'), 'true');

  doc.getElementById('demoTerms').dispatch('click');
  assert.match(sheet(), /서비스 이용약관/);
  assert.equal(doc.getElementById('demoTerms').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('demoPrivacy').getAttribute('aria-pressed'), 'false');

  doc.getElementById('demoCommerce').dispatch('click');
  assert.match(sheet(), /교환·환불·배송 규정/);
  assert.match(sheet(), /청약철회/);
});

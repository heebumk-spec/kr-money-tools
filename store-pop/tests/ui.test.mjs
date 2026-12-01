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
    this.width = 0;
    this.height = 0;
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
  getContext() {
    if (!this._ctx) this._ctx = fakeCtx();
    return this._ctx;
  }
  toBlob(cb, type) { this.blobType = type; cb({ size: 2048, type }); }
  toDataURL() { return 'data:image/png;base64,AAAA'; }
}

function fakeCtx() {
  const ops = [];
  const ctx = {
    fillStyle: '', strokeStyle: '', lineWidth: 0, font: '', textAlign: '', textBaseline: '',
    ops,
    fillRect: (...a) => ops.push(['fillRect', ...a]),
    fillText: (t, x, y) => ops.push(['fillText', t, x, y]),
    measureText: (t) => ({ width: String(t).length * 9 }),
    save() { ops.push(['save']); },
    restore() { ops.push(['restore']); },
    translate: (...a) => ops.push(['translate', ...a]),
    rotate: (...a) => ops.push(['rotate', ...a]),
    beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
    quadraticCurveTo() {}, roundRect() {}, fill() {}, stroke() {}, setLineDash() {}
  };
  return ctx;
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

const TAGS = 'input|textarea|select|option|canvas|div|p|section|span|article|aside|button|h1|h2|h3|h4|pre|i|b|strong|em|label|a|main|header|footer|nav|ul|ol|li|details|summary|table|thead|tbody|tr|th|td|form|fieldset|legend|small|code|style|script';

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
  const href = options.href || 'https://heebumk.test/kr-money-tools/store-pop/studio.html';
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
  global.StorePop = require('../assets/core.js');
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
    href: 'https://heebumk.test/kr-money-tools/store-pop/'
  }, options));
}

const boardOf = (doc) => doc.getElementById('stageInner').innerHTML;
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
const click = (doc, id) => doc.getElementById(id).dispatch('click');
const pressed = (doc, sel) => doc.querySelectorAll(sel).filter((el) => el.getAttribute('aria-pressed') === 'true').map((el) => el.id);

/* --------------------------------------------------------------- 스튜디오 */

test('스튜디오: 부팅하면 빈 상태로 안내판과 경고가 그려진다', () => {
  const { doc } = studioBoot();
  const board = boardOf(doc);
  assert.match(board, /sp-board sp-fmt-a4 sp-th-white/);
  assert.match(board, /width:210mm;height:297mm/);
  assert.match(board, /우리 가게/);
  assert.equal(doc.getElementById('previewTemplate').textContent, '3분할 통합판');
  assert.equal(doc.getElementById('previewFormat').textContent, 'A4 세로');
  assert.match(doc.getElementById('warnList').innerHTML, /와이파이 이름\(SSID\)을 입력하세요/);
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장/);
  assert.equal(doc.getElementById('qrCount').textContent, '1개');
  assert.match(doc.getElementById('boardCss').textContent, /\.sp-board/);
  assert.match(doc.getElementById('printPage').textContent, /@page\{size:210mm 297mm/);
  assert.match(doc.getElementById('status').textContent, /상호와 와이파이 이름을 넣으면/);
  assert.equal(doc.getElementById('cardLinks').hasAttribute('hidden'), false, '콤보는 링크 카드 표시');
  assert.equal(doc.getElementById('cardPay').hasAttribute('hidden'), true, '콤보는 계좌 카드 숨김');
});

test('스튜디오: 예시로 채우면 안내판·QR·저장이 함께 바뀐다', () => {
  const { doc, store } = studioBoot();
  click(doc, 'btnSample');
  const board = boardOf(doc);
  assert.match(board, /카페 하루/);
  assert.match(board, /HARU_CAFE/);
  assert.equal(doc.getElementById('qrCount').textContent, '3개');
  assert.match(doc.getElementById('status').textContent, /예시 값을 채웠습니다/);
  const saved = JSON.parse(store.get('sp:state.v1'));
  assert.equal(saved.shop.name, '카페 하루');
  assert.equal(saved.wifi.ssid, 'HARU_CAFE');
  assert.equal(doc.getElementById('shopName').value, '카페 하루');
});

test('스튜디오: 입력하면 미리보기와 QR 내용이 즉시 따라온다', () => {
  const { doc, store } = studioBoot();
  input(doc, 'shopName', '카페 하루');
  input(doc, 'wifiSsid', 'HARU_CAFE');
  input(doc, 'wifiPass', 'haru2026');
  const board = boardOf(doc);
  assert.match(board, /카페 하루/);
  assert.match(board, /HARU_CAFE/);
  const qrList = doc.getElementById('qrList').textContent;
  assert.match(qrList, /WIFI:T:WPA;S:HARU_CAFE;P:haru2026;;/);
  assert.ok(!doc.getElementById('warnList').innerHTML.includes('SSID)을 입력하세요'), '오류 사라짐');
  assert.equal(doc.getElementById('qrCount').textContent, '1개');
  const saved = JSON.parse(store.get('sp:state.v1'));
  assert.equal(saved.wifi.pass, 'haru2026');
});

test('스튜디오: 전화번호는 자동으로 하이픈이 들어간다', () => {
  const { doc, store } = studioBoot();
  const el = input(doc, 'shopPhone', '0212345678', 'change');
  assert.equal(el.value, '02-1234-5678');
  assert.equal(JSON.parse(store.get('sp:state.v1')).shop.phone, '02-1234-5678');
  doc.getElementById('tplPay').dispatch('click');
  click(doc, 'btnSample');
  assert.match(boardOf(doc), /문의 010-0000-0000/, '계좌 판에는 문의 번호가 들어간다');
});

test('스튜디오: 템플릿을 바꾸면 카드와 QR 구성이 바뀐다', () => {
  const { doc } = studioBoot();
  click(doc, 'btnSample');
  assert.equal(doc.getElementById('qrCount').textContent, '3개');

  doc.getElementById('tplWifi').dispatch('click');
  assert.deepEqual(pressed(doc, '[data-template]'), ['tplWifi']);
  assert.equal(doc.getElementById('cardLinks').hasAttribute('hidden'), true, '와이파이 단독은 링크 숨김');
  assert.equal(doc.getElementById('cardWifi').hasAttribute('hidden'), false);
  assert.equal(doc.getElementById('qrCount').textContent, '1개');
  assert.match(doc.getElementById('boardCss').textContent, /sp-th-/);

  doc.getElementById('tplPay').dispatch('click');
  assert.equal(doc.getElementById('cardPay').hasAttribute('hidden'), false);
  assert.equal(doc.getElementById('cardWifi').hasAttribute('hidden'), true);
  click(doc, 'btnSample');
  assert.match(boardOf(doc), /123-45-678901/);
  assert.match(doc.getElementById('qrList').textContent, /국민은행 123-45-678901/);

  doc.getElementById('tplEvent').dispatch('click');
  assert.equal(doc.getElementById('cardEvent').hasAttribute('hidden'), false);
  click(doc, 'btnSample');
  assert.match(boardOf(doc), /팔로우하고 10% 할인/);
});

test('스튜디오: 테마·판형을 바꾸면 판면 클래스와 인쇄 용지가 바뀐다', () => {
  const { doc } = studioBoot();
  doc.getElementById('themeDark').dispatch('click');
  assert.match(boardOf(doc), /sp-th-dark/);
  assert.equal(doc.getElementById('themeDark').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('themeWhite').getAttribute('aria-pressed'), 'false');
  assert.equal(doc.getElementById('previewTheme').textContent, '다크 바');

  doc.getElementById('fmtTent').dispatch('click');
  assert.match(boardOf(doc), /sp-fmt-tent/);
  assert.match(boardOf(doc), /width:297mm;height:210mm/);
  assert.match(doc.getElementById('printPage').textContent, /@page\{size:297mm 210mm/);
  assert.equal(doc.getElementById('previewFormat').textContent, '테이블 텐트 접이식');
  assert.match(doc.getElementById('printHelp').textContent, /반으로 접어/);

  doc.getElementById('fmtA5').dispatch('click');
  assert.match(doc.getElementById('printPage').textContent, /@page\{size:148mm 210mm/);
});

test('스튜디오: 리뷰·인스타 링크를 넣으면 칸이 늘고 라벨이 바뀐다', () => {
  const { doc } = studioBoot();
  input(doc, 'shopName', '카페 하루');
  input(doc, 'wifiSsid', 'HARU');
  input(doc, 'wifiPass', 'haru2026');
  assert.equal(doc.getElementById('qrCount').textContent, '1개');
  input(doc, 'linkReview', 'naver.me/harucafe');
  assert.equal(doc.getElementById('qrCount').textContent, '2개');
  assert.match(boardOf(doc), /naver\.me/);
  input(doc, 'reviewLabel', '예약하기');
  assert.match(boardOf(doc), /예약하기/);
  input(doc, 'linkInsta', 'https://instagram.com/haru.cafe');
  assert.equal(doc.getElementById('qrCount').textContent, '3개');
  assert.match(boardOf(doc), /@haru\.cafe/);
  // 위험한 링크는 QR이 되지 않는다
  input(doc, 'linkInsta', 'javascript:alert(1)');
  assert.equal(doc.getElementById('qrCount').textContent, '2개');
});

test('스튜디오: 비밀번호 보기 토글과 인쇄 여부', () => {
  const { doc } = studioBoot();
  click(doc, 'btnSample');
  assert.equal(doc.getElementById('wifiPass').type, 'password');
  click(doc, 'btnTogglePass');
  assert.equal(doc.getElementById('wifiPass').type, 'text');
  assert.equal(doc.getElementById('btnTogglePass').getAttribute('aria-pressed'), 'true');
  click(doc, 'btnTogglePass');
  assert.equal(doc.getElementById('wifiPass').type, 'password');

  assert.match(boardOf(doc), /haru2026/);
  check(doc, 'wifiShowPass', false);
  assert.ok(!boardOf(doc).includes('haru2026'), '인쇄 안 함을 고르면 판면에 비밀번호가 없다');
  assert.match(boardOf(doc), /QR로 자동 입력/);
});

test('스튜디오: 인쇄는 필수 항목이 비면 막고, 채우면 연다', () => {
  const booted = studioBoot();
  click(booted.doc, 'btnPrint');
  assert.equal(booted.printed(), 0, 'SSID 없이는 인쇄하지 않는다');
  assert.match(booted.doc.getElementById('status').textContent, /인쇄 전에 채워야 할 항목/);

  input(booted.doc, 'wifiSsid', 'HARU_CAFE');
  input(booted.doc, 'wifiPass', 'haru2026');
  click(booted.doc, 'btnPrint');
  assert.equal(booted.printed(), 1);
  assert.match(booted.doc.getElementById('status').textContent, /인쇄 창을 엽니다/);

  click(booted.doc, 'btnPrintTop');
  assert.equal(booted.printed(), 2, '상단 버튼도 같은 동작');
});

test('스튜디오: PNG 저장은 1240×1754 캔버스로 내려받는다', () => {
  const { doc, downloads } = studioBoot();
  click(doc, 'btnSample');
  click(doc, 'btnPng');
  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /^매장판-카페-하루-.*\.png$/);
  assert.match(doc.getElementById('status').textContent, /PNG\(1240×1754\)로 저장했습니다/);
});

test('스튜디오: 텐트 판형 PNG는 1754×1240으로 저장한다', () => {
  const { doc } = studioBoot();
  click(doc, 'btnSample');
  doc.getElementById('fmtTent').dispatch('click');
  click(doc, 'btnPng');
  assert.match(doc.getElementById('status').textContent, /PNG\(1754×1240\)로 저장했습니다/);
});

test('스튜디오: 단독 HTML 저장은 자족 HTML을 만든다', () => {
  const { doc, downloads, blobs } = studioBoot();
  click(doc, 'btnSample');
  click(doc, 'btnHtml');
  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /\.html$/);
  const html = blobs[0].text;
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /HARU_CAFE/);
  assert.ok(!/<script/.test(html), '스크립트 없는 인쇄용 문서');
});

test('스튜디오: QR 내용 복사가 클립보드로 간다', async () => {
  const { doc, copied } = studioBoot();
  click(doc, 'btnSample');
  const buttons = doc.querySelectorAll('[data-copy]');
  assert.equal(buttons.length, 3);
  buttons[0].dispatch('click');
  assert.equal(copied[0], 'WIFI:T:WPA;S:HARU_CAFE;P:haru2026;;');
  await tick();
  assert.match(doc.getElementById('status').textContent, /QR 내용을 복사했습니다/);
});

test('스튜디오: 주소의 프리셋 링크로 열면 그 샘플로 시작한다', () => {
  const { doc } = studioBoot({ search: '?preset=unmanned' });
  assert.match(boardOf(doc), /무인 스튜디오 무드/);
  assert.match(boardOf(doc), /123-45-678901/);
  assert.equal(doc.getElementById('previewTemplate').textContent, '계좌·무인매장');
  assert.match(doc.getElementById('status').textContent, /링크로 고른 설정/);

  const tent = studioBoot({ search: '?preset=popup&format=tent' });
  assert.match(tent.doc.getElementById('printPage').textContent, /@page\{size:297mm 210mm/);

  const custom = studioBoot({ search: '?template=wifi&theme=navy&format=a5&sample=1' });
  assert.match(boardOf(custom.doc), /sp-th-navy/);
  assert.match(boardOf(custom.doc), /sp-fmt-a5/);
});

test('스튜디오: 브라우저에 저장한 값을 다시 불러온다', () => {
  const store = new Map();
  const first = studioBoot({ store });
  input(first.doc, 'shopName', '살롱 미소');
  input(first.doc, 'wifiSsid', 'MISO_GUEST');
  const saved = JSON.parse(store.get('sp:state.v1'));
  assert.equal(saved.shop.name, '살롱 미소');

  const second = studioBoot({ store });
  assert.match(boardOf(second.doc), /살롱 미소/);
  assert.match(second.doc.getElementById('status').textContent, /저장된 내용을 불러왔습니다/);
});

/* ----------------------------------------------------------------- 랜딩 */

test('랜딩: 업종별 샘플 4종이 판면과 함께 그려진다', () => {
  const { doc } = landingBoot();
  const grid = doc.getElementById('sampleGrid').innerHTML;
  for (const id of ['cafe', 'popup', 'salon', 'unmanned']) {
    assert.match(grid, new RegExp('href="studio.html\\?preset=' + id + '"'), id + ' 시작 링크');
  }
  assert.equal((grid.match(/class="sample__preview"/g) || []).length, 4, '샘플 4개');
  assert.equal((grid.match(/sp-board /g) || []).length, 4, '샘플 판면 4개');
  assert.match(grid, /카페 하루/);
  assert.match(grid, /무인 스튜디오 무드/);
  assert.match(doc.getElementById('boardCss').textContent, /\.sp-board/);
});

test('랜딩: 히어로 데모가 카페로 시작하고 탭을 누르면 바뀐다', () => {
  const { doc } = landingBoot();
  assert.match(doc.getElementById('demoStage').innerHTML, /카페 하루/);
  assert.match(doc.getElementById('demoNote').textContent, /카페 하루/);
  assert.equal(doc.getElementById('demoCafe').getAttribute('aria-pressed'), 'true');

  const popupTab = doc.getElementById('demoPopup');
  popupTab.dispatch('click');
  assert.match(doc.getElementById('demoStage').innerHTML, /무드 팝업/);
  assert.match(doc.getElementById('demoNote').textContent, /팝업/);
  assert.equal(popupTab.getAttribute('aria-pressed'), 'true');

  doc.getElementById('demoUnmanned').dispatch('click');
  assert.match(doc.getElementById('demoStage').innerHTML, /국민은행 123-45-678901/);
});

test('랜딩: 데모 판면은 컨테이너 폭에 맞춰 축소된다', () => {
  const { doc } = landingBoot();
  const stage = doc.getElementById('demoStage').innerHTML;
  const m = /transform:scale\(([0-9.]+)\)/.exec(stage);
  assert.ok(m, 'scale 변환');
  const k = Number(m[1]);
  assert.ok(k > 0.1 && k < 0.6, 'A4를 카드 폭으로 축소: ' + k);
});

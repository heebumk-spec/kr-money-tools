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
   캔버스 2D 컨텍스트와 포인터 이벤트까지 흉내 내 서명 패드를 실제로 그려 본다. */

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

let REG = new Map();
let DOWNLOADS = [];
let DRAW_CALLS = [];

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
    if (this.tagName === 'CANVAS') {
      this.width = Number(attrs.width || 300);
      this.height = Number(attrs.height || 150);
    }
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
  setPointerCapture() {}
  getBoundingClientRect() {
    if (this.tagName === 'CANVAS') return { left: 0, top: 0, width: this.width / 2, height: this.height / 2 };
    return { left: 0, top: 0, width: 500, height: 300 };
  }
  getContext(kind) {
    if (this.tagName !== 'CANVAS' || kind !== '2d') return null;
    const canvas = this;
    if (canvas._ctx) return canvas._ctx;
    const record = (name) => (...args) => { DRAW_CALLS.push({ name, args }); };
    canvas._ctx = {
      canvas,
      lineCap: 'butt',
      lineJoin: 'miter',
      lineWidth: 1,
      strokeStyle: '#000',
      clearRect: record('clearRect'),
      beginPath: record('beginPath'),
      moveTo: record('moveTo'),
      lineTo: record('lineTo'),
      quadraticCurveTo: record('quadraticCurveTo'),
      stroke: record('stroke'),
      drawImage: record('drawImage')
    };
    return canvas._ctx;
  }
  toDataURL() { return PNG; }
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

  const bodyHtml = html.slice(html.indexOf('<body'), html.indexOf('</body>'));
  const stripped = bodyHtml.replace(/<script[\s\S]*?<\/script>/g, '');
  for (const m of stripped.matchAll(/<([a-zA-Z][\w-]*)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*\/?>/g)) {
    const tag = m[1].toLowerCase();
    if (['br', 'meta', 'link', 'body', 'html', 'input'].includes(tag) && tag !== 'input') continue;
    if (!/^(input|textarea|select|option|canvas|div|p|section|span|article|aside|button|h1|h2|h3|h4|pre|i|b|strong|em|label|a|main|header|footer|nav|ul|ol|li|details|summary|table|thead|tbody|tr|th|td|form|fieldset|legend|small|dl|dt|dd)$/.test(tag)) continue;
    const attrs = parseAttrs(m[2] || '');
    const el = new El(tag, attrs);
    body.appendChild(el);
  }
  return doc;
}

function bootstrap(html, scripts, options = {}) {
  const doc = buildDocument(html);
  DOWNLOADS = [];
  DRAW_CALLS = [];
  global.document = doc;
  global.window = global;
  global.confirm = () => true;
  global.addEventListener = () => {};
  global.removeEventListener = () => {};
  const href = options.href || 'https://heebumk.test/kr-money-tools/contract-maker/studio.html';
  global.location = {
    href,
    hash: '',
    search: '',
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
  global.Image = class {
    constructor() { this.onload = null; this.src = ''; }
    set srcValue(v) { this.src = v; }
  };
  let printed = 0;
  global.print = () => { printed += 1; };
  global.scrollTo = () => {};

  delete require.cache[require.resolve('../assets/core.js')];
  global.CM = require('../assets/core.js');
  for (const file of scripts) {
    new Function(read(file))();
  }
  return { doc, store, copied, blobs, downloads: () => DOWNLOADS, printed: () => printed };
}

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

function studioBoot(options = {}) {
  return bootstrap(read('studio.html'), ['assets/studio.js'], options);
}

function landingBoot(options = {}) {
  return bootstrap(read('index.html'), ['assets/landing.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/contract-maker/'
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
const stroke = (doc, id, points) => {
  const canvas = doc.getElementById(id);
  canvas.dispatch('pointerdown', { clientX: points[0][0], clientY: points[0][1], pointerId: 1, button: 0, pointerType: 'pen' });
  for (const [x, y] of points.slice(1)) {
    canvas.dispatch('pointermove', { clientX: x, clientY: y, pointerId: 1, pointerType: 'pen' });
  }
  canvas.dispatch('pointerup', { clientX: points[points.length - 1][0], clientY: points[points.length - 1][1], pointerId: 1, pointerType: 'pen' });
  return canvas;
};

/* --------------------------------------------------------------- 스튜디오 */

test('스튜디오: 부팅하면 외주 계약서 초안과 빈 입력 상태로 시작한다', () => {
  const { doc } = studioBoot();

  assert.equal(doc.getElementById('previewDoc').textContent, '프리랜서 외주·용역 계약서');
  assert.equal(doc.getElementById('typeFreelance').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('statSign').textContent, '0/2');
  assert.equal(doc.getElementById('previewSig').textContent, '서명 전');
  assert.match(doc.getElementById('warnList').textContent, /갑\(발주처·사업자\) 이름을 입력하세요/);
  assert.match(doc.getElementById('status').textContent, /갑·을 이름을 입력하면/);

  const sheet = sheetOf(doc);
  assert.match(sheet, /<article class="chg-doc" data-type="freelance"/);
  assert.match(sheet, /용역 계약서/);
  assert.match(sheet, /제1조/);
  assert.match(sheet, /법률 자문이 아닙니다/);
  assert.match(sheet, /\(서명\)/);
  assert.match(doc.getElementById('previewBox').value, /^용역 계약서/);
  assert.equal(doc.getElementById('summaryCount').textContent, '외주계약서');
});

test('스튜디오: 당사자·대금을 넣으면 미리보기·요약·자동 저장이 따라온다', () => {
  const { doc, store } = studioBoot();

  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'aOwner', '최민지');
  input(doc, 'bName', '김서연');
  const phone = input(doc, 'aPhone', '0212345678', 'change');
  assert.equal(phone.value, '02-1234-5678', '연락처 형식을 맞춘다');
  const bizNo = input(doc, 'aBizNo', '1248100998', 'change');
  assert.equal(bizNo.value, '124-81-00998', '사업자번호 형식을 맞춘다');

  input(doc, 'fTotal', '3000000');
  const sheet = sheetOf(doc);
  assert.match(sheet, /하루브랜드 주식회사/);
  assert.match(sheet, /김서연/);
  assert.match(sheet, /3,000,000원/);
  assert.match(sheet, /일금 삼백만원정/);
  assert.match(doc.getElementById('payNote').textContent, /선금 30% 900,000원 · 잔금 70% 2,100,000원/);
  assert.match(doc.getElementById('summaryNote').textContent, /하루브랜드 주식회사 ↔ 김서연/);
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장됨/);

  const saved = JSON.parse(store.get('cm:state.v1'));
  assert.equal(saved.partyA.name, '하루브랜드 주식회사');
  assert.equal(saved.freelance.total, 3000000);
});

test('스튜디오: 문서 종류를 바꾸면 조항·입력 카드가 바뀌고 당사자는 유지된다', () => {
  const { doc } = studioBoot();
  input(doc, 'aName', '하루스튜디오');
  input(doc, 'bName', '이도현');

  doc.getElementById('typeConsent').dispatch('click');
  assert.equal(doc.getElementById('previewDoc').textContent, '초상권·촬영·체험단 활용 동의서');
  assert.match(sheetOf(doc), /초상권 및 콘텐츠 활용 동의서/);
  assert.match(sheetOf(doc), /하루스튜디오/);
  assert.equal(doc.getElementById('typeConsent').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('typeFreelance').getAttribute('aria-pressed'), 'false');
  assert.match(doc.getElementById('status').textContent, /초상권·촬영·체험단 활용 동의서/);
  const groups = doc.querySelectorAll('[data-group]');
  const visible = groups.filter((g) => !g.hidden).map((g) => g.getAttribute('data-group'));
  assert.deepEqual(visible, ['consent']);

  doc.getElementById('typeNda').dispatch('click');
  assert.equal(doc.getElementById('previewDoc').textContent, '비밀유지서약서(NDA)');
  doc.getElementById('typeStaff').dispatch('click');
  assert.equal(doc.getElementById('previewDoc').textContent, '단기 스태프·행사 지원 확인서');
});

test('스튜디오: 예시 값으로 채우면 샘플 계약서가 만들어진다', () => {
  const { doc, store } = studioBoot();
  doc.getElementById('btnSample').dispatch('click');
  assert.equal(doc.getElementById('aName').value, '하루브랜드 주식회사');
  assert.equal(doc.getElementById('bName').value, '김서연(프리랜서)');
  assert.equal(doc.getElementById('fTotal').value, '3000000');
  assert.match(sheetOf(doc), /일금 삼백만원정/);
  assert.match(sheetOf(doc), /예시 값입니다/);
  assert.match(doc.getElementById('status').textContent, /예시 값을 채웠습니다/);
  assert.equal(JSON.parse(store.get('cm:state.v1')).sample, true);
});

test('스튜디오: 활용 채널을 켜고 끄면 동의서 본문이 바뀐다', () => {
  const { doc } = studioBoot();
  doc.getElementById('typeConsent').dispatch('click');
  input(doc, 'aName', '하루스튜디오');
  input(doc, 'bName', '이도현');
  assert.match(sheetOf(doc), /인스타그램, 블로그·티스토리/);

  check(doc, 'chYoutube', true);
  assert.match(sheetOf(doc), /인스타그램, 유튜브·릴스, 블로그·티스토리/);
  check(doc, 'chInstagram', false);
  assert.match(sheetOf(doc), /유튜브·릴스, 블로그·티스토리/);
  assert.equal(sheetOf(doc).includes('인스타그램,'), false);

  check(doc, 'chBlog', false);
  check(doc, 'chYoutube', false);
  assert.match(doc.getElementById('warnList').textContent, /활용 채널을 1개 이상 고르세요/);
});

test('스튜디오: 서명 패드에 그리면 문서에 서명 이미지가 들어간다', () => {
  const { doc, store } = studioBoot();
  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'bName', '김서연');
  assert.equal(sheetOf(doc).includes('data:image/png'), false);

  stroke(doc, 'sigACanvas', [[20, 40], [60, 30], [100, 60], [150, 35]]);
  assert.ok(DRAW_CALLS.some((c) => c.name === 'quadraticCurveTo' || c.name === 'lineTo'), '캔버스에 선을 그린다');
  assert.match(sheetOf(doc), /data:image\/png;base64/);
  assert.match(sheetOf(doc), /alt="갑 \(발주처\) 서명"/);
  assert.equal(doc.getElementById('statSign').textContent, '1/2');
  assert.equal(doc.getElementById('previewSig').textContent, '서명 1/2');
  assert.match(doc.getElementById('sigAState').textContent, /서명됨/);

  const saved = JSON.parse(store.get('cm:state.v1'));
  assert.ok(saved.sig.a.startsWith('data:image/png;base64,'), '서명이 자동 저장된다');
  assert.equal(saved.sig.b, '');

  stroke(doc, 'sigBCanvas', [[30, 50], [90, 40], [140, 70]]);
  assert.equal(doc.getElementById('statSign').textContent, '2/2');
});

test('스튜디오: 서명 지우기·한 획 되돌리기가 문서에 반영된다', () => {
  const { doc } = studioBoot();
  input(doc, 'aName', 'A');
  input(doc, 'bName', 'B');
  stroke(doc, 'sigACanvas', [[20, 40], [80, 40]]);
  stroke(doc, 'sigACanvas', [[20, 80], [80, 80]]);
  assert.match(sheetOf(doc), /data:image\/png/);

  doc.getElementById('sigAUndo').dispatch('click');
  assert.match(sheetOf(doc), /data:image\/png/, '획이 남아 있으면 서명 유지');
  doc.getElementById('sigAUndo').dispatch('click');
  assert.equal(sheetOf(doc).includes('data:image/png'), false, '모든 획을 지우면 서명 없음');
  assert.equal(doc.getElementById('statSign').textContent, '0/2');

  stroke(doc, 'sigACanvas', [[20, 40], [80, 40]]);
  doc.getElementById('sigAClear').dispatch('click');
  assert.equal(sheetOf(doc).includes('data:image/png'), false);
  assert.match(doc.getElementById('sigAState').textContent, /아직 서명하지 않았습니다/);
});

test('스튜디오: 직인을 켜면 서명 대신 도장이 찍힌다', () => {
  const { doc } = studioBoot();
  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'aOwner', '최민지');
  input(doc, 'bName', '김서연');

  check(doc, 'stampAOn', true);
  assert.match(sheetOf(doc), /chg-stamp__svg/);
  assert.match(sheetOf(doc), /aria-label="직인 최민지"/);
  assert.match(doc.getElementById('sigAState').textContent, /직인으로 대신합니다/);

  input(doc, 'stampAText', '하루인감');
  assert.match(sheetOf(doc), /aria-label="직인 하루인감"/);

  const shape = doc.getElementById('stampShape');
  shape.value = 'square';
  shape.dispatch('change');
  assert.match(sheetOf(doc), /<rect /);

  check(doc, 'stampAOn', false);
  assert.equal(sheetOf(doc).includes('chg-stamp__svg'), false);
});

test('스튜디오: 필수 항목이 비면 인쇄를 막고, 채우면 인쇄한다', () => {
  const first = studioBoot();
  first.doc.getElementById('btnPrint').dispatch('click');
  assert.equal(first.printed(), 0, '인쇄하지 않는다');
  assert.match(first.doc.getElementById('status').textContent, /인쇄 전에 필수 항목/);

  const second = studioBoot();
  const doc = second.doc;
  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'bName', '김서연');
  input(doc, 'fJobTitle', '로고 디자인');
  input(doc, 'fScope', '로고 1종');
  input(doc, 'fTotal', '2000000');
  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(second.printed(), 1, '인쇄 창을 연다');
  assert.match(doc.getElementById('status').textContent, /PDF로 저장/);
});

test('스튜디오: HTML 파일 저장은 서명 이미지까지 포함한 한 파일이다', () => {
  const { doc, blobs, downloads } = studioBoot();
  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'bName', '김서연');
  stroke(doc, 'sigACanvas', [[20, 40], [80, 40]]);

  doc.getElementById('btnDownloadHtml').dispatch('click');
  const files = downloads();
  assert.equal(files.length, 1);
  assert.equal(files[0].download, '서명한장_외주계약서_하루브랜드주식회사.html');
  assert.ok(blobs.length >= 1);
  const html = blobs[blobs.length - 1].text;
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /data:image\/png;base64/);
  assert.match(html, /@page\{size:A4/);
  assert.match(doc.getElementById('status').textContent, /HTML 파일 하나로 저장했습니다/);
});

test('스튜디오: 텍스트 복사는 서명 상태가 적힌 계약서 전문이다', async () => {
  const { doc, copied } = studioBoot();
  input(doc, 'aName', '하루브랜드 주식회사');
  input(doc, 'bName', '김서연');
  stroke(doc, 'sigBCanvas', [[20, 40], [80, 40]]);
  doc.getElementById('btnCopyText').dispatch('click');
  await tick();
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^용역 계약서/);
  assert.match(copied[0], /을 김서연 : \(손글씨 서명 첨부\)/);
});

test('스튜디오: 저장된 내용을 다시 열면 입력값과 서명이 복원된다', () => {
  const first = studioBoot();
  input(first.doc, 'aName', '하루상회');
  input(first.doc, 'bName', '김서연');
  input(first.doc, 'fTotal', '1500000');
  stroke(first.doc, 'sigACanvas', [[20, 40], [80, 40]]);
  const stored = new Map(first.store);

  const second = studioBoot({ store: stored });
  assert.equal(second.doc.getElementById('aName').value, '하루상회');
  assert.equal(second.doc.getElementById('fTotal').value, '1500000');
  assert.equal(second.doc.getElementById('statSign').textContent, '1/2');
  assert.match(sheetOf(second.doc), /data:image\/png;base64/);
  assert.match(second.doc.getElementById('status').textContent, /저장된 내용을 불러왔습니다/);
});

test('스튜디오: 새 문서 시작은 확인 후 저장 내용과 서명을 지운다', () => {
  const { doc, store } = studioBoot();
  input(doc, 'aName', '하루상회');
  input(doc, 'bName', '김서연');
  stroke(doc, 'sigACanvas', [[20, 40], [80, 40]]);

  doc.getElementById('btnNew').dispatch('click');
  assert.equal(doc.getElementById('aName').value, '');
  assert.equal(doc.getElementById('bName').value, '');
  assert.equal(doc.getElementById('statSign').textContent, '0/2');
  assert.equal(sheetOf(doc).includes('data:image/png'), false);
  const saved = JSON.parse(store.get('cm:state.v1'));
  assert.equal(saved.partyA.name, '');
});

test('스튜디오: 확인을 취소하면 새 문서로 넘어가지 않는다', () => {
  const { doc } = studioBoot();
  input(doc, 'aName', '하루상회');
  global.confirm = () => false;
  doc.getElementById('btnNew').dispatch('click');
  assert.equal(doc.getElementById('aName').value, '하루상회');
  global.confirm = () => true;
});

test('스튜디오: 스태프 급여와 최저임금·휴게시간을 점검한다', () => {
  const { doc } = studioBoot();
  doc.getElementById('typeStaff').dispatch('click');
  input(doc, 'aName', '하루이벤트');
  input(doc, 'bName', '박준호');
  input(doc, 'sRole', '행사 지원');
  input(doc, 'sWorkPlace', '성수동 팝업스토어');
  input(doc, 'sDays', '3');
  input(doc, 'sHours', '8');
  input(doc, 'sPayAmount', '12000');

  assert.match(doc.getElementById('staffNote').textContent, /총 24시간 · 예상 급여 288,000원 · 3.3% 공제 후 278,496원/);
  assert.match(sheetOf(doc), /예상 급여는 288,000원/);
  assert.match(sheetOf(doc), /실지급액은 278,496원/);

  const low = studioBoot();
  low.doc.getElementById('typeStaff').dispatch('click');
  input(low.doc, 'aName', '하루이벤트');
  input(low.doc, 'bName', '박준호');
  input(low.doc, 'sRole', '행사 지원');
  input(low.doc, 'sWorkPlace', '성수동');
  input(low.doc, 'sPayAmount', '8000');
  assert.match(low.doc.getElementById('warnList').textContent, /최저임금/);

  input(low.doc, 'sBreak', '0');
  assert.match(low.doc.getElementById('warnList').textContent, /휴게/);
});

test('스튜디오: NDA 위약금·촬영 원고료를 켜면 입력칸이 열린다', () => {
  const { doc } = studioBoot();
  doc.getElementById('typeNda').dispatch('click');
  input(doc, 'aName', '하루브랜드');
  input(doc, 'bName', '김서연');
  input(doc, 'nPurpose', '협업 검토');
  input(doc, 'nSecretScope', '기획안·견단가');
  assert.equal(doc.getElementById('nPenaltyAmount').disabled, true);
  const mode = doc.getElementById('nPenaltyMode');
  mode.value = 'fixed';
  mode.dispatch('change');
  assert.equal(doc.getElementById('nPenaltyAmount').disabled, false);
  input(doc, 'nPenaltyAmount', '10000000');
  assert.match(sheetOf(doc), /위약금 10,000,000원/);

  doc.getElementById('typeConsent').dispatch('click');
  assert.equal(doc.getElementById('cFeeAmount').disabled, true);
  const comp = doc.getElementById('cCompensation');
  comp.value = 'fee';
  comp.dispatch('change');
  assert.equal(doc.getElementById('cFeeAmount').disabled, false);
  input(doc, 'cFeeAmount', '300000');
  assert.match(sheetOf(doc), /원고료·촬영비로 300,000원/);
});

test('스튜디오: 입력값의 HTML은 미리보기에서 이스케이프된다', () => {
  const { doc } = studioBoot();
  input(doc, 'aName', '<img src=x onerror=alert(1)>');
  input(doc, 'bName', '김서연');
  const sheet = sheetOf(doc);
  assert.equal(sheet.includes('<img src=x'), false);
  assert.match(sheet, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

/* ---------------------------------------------------------------- 랜딩 */

test('랜딩: 예시 계약서를 그리고 탭을 바꾸면 다른 문서가 나온다', () => {
  const { doc } = landingBoot();
  const host = doc.getElementById('demoSheet');
  assert.match(host.innerHTML, /용역 계약서/);
  assert.match(host.innerHTML, /하루브랜드 주식회사/);
  assert.match(host.innerHTML, /일금 삼백만원정/);
  assert.match(host.innerHTML, /예시 서명/);
  assert.equal(doc.getElementById('demoFreelance').getAttribute('aria-pressed'), 'true');

  doc.getElementById('demoConsent').dispatch('click');
  assert.match(host.innerHTML, /초상권 및 콘텐츠 활용 동의서/);
  assert.equal(doc.getElementById('demoConsent').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('demoFreelance').getAttribute('aria-pressed'), 'false');

  doc.getElementById('demoNda').dispatch('click');
  assert.match(host.innerHTML, /비밀유지서약서/);
  doc.getElementById('demoStaff').dispatch('click');
  assert.match(host.innerHTML, /단기 스태프 근무 확인서/);
  assert.match(host.innerHTML, /288,000원/);
});

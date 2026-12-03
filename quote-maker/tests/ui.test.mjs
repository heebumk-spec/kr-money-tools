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
  const href = options.href || 'https://heebumk.test/kr-money-tools/quote-maker/studio.html';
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
  global.QM = require('../assets/core.js');
  for (const file of scripts) {
    // eslint-disable-next-line no-new-func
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
    href: 'https://heebumk.test/kr-money-tools/quote-maker/'
  }, options));
}

const sheetOf = (doc) => doc.getElementById('docSheet').innerHTML;
const setInput = (doc, id, value, type = 'input') => {
  const el = doc.getElementById(id);
  el.value = value;
  el.dispatch('change');
  el.dispatch(type);
  return el;
};
const rows = (doc) => doc.querySelectorAll('.item-row');
const rowField = (doc, field, index = 0) =>
  doc.querySelectorAll('input[data-f="' + field + '"]')[index];

/* --------------------------------------------------------------- 스튜디오 */

test('스튜디오: 부팅하면 견적서 · 빈 품목 한 줄 · 문서번호가 만들어진다', () => {
  const { doc } = studioBoot();

  assert.equal(doc.getElementById('previewType').textContent, '견적서');
  assert.equal(doc.getElementById('previewMode').textContent, 'VAT 별도');
  assert.equal(doc.getElementById('dDateLabel').textContent, '견적일자');
  assert.equal(doc.getElementById('dExtraLabel').textContent, '유효기간');
  assert.match(doc.getElementById('dNo').value, /^Q-\d{8}-01$/);
  assert.match(doc.getElementById('dDate').value, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(rows(doc).length, 1);
  assert.equal(doc.getElementById('freeLimitNote').textContent, '무료 플랜 품목 1 / 10개');

  const sheet = sheetOf(doc);
  assert.match(sheet, /<article class="sheet" data-type="quote"/);
  assert.match(sheet, /견적서/);
  assert.match(sheet, /일금 영원정/);
  assert.match(sheet, /품목을 입력하면 이 자리에 표가 만들어집니다/);

  assert.equal(doc.getElementById('summaryCount').textContent, '품목 0건');
  assert.equal(doc.getElementById('summaryKorean').textContent, '일금 영원정');
  assert.match(doc.getElementById('warnList').textContent, /품목을 1개 이상/);
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장됨/);
});

test('스튜디오: 공급자 정보를 넣으면 미리보기와 직인이 따라온다', () => {
  const { doc } = studioBoot();

  setInput(doc, 'sName', '스튜디오 봄');
  assert.match(sheetOf(doc), /스튜디오 봄/);
  assert.match(sheetOf(doc), /aria-label="직인 스튜디오봄"/, '대표자가 없으면 상호로 직인을 만든다');

  setInput(doc, 'sOwner', '김봄');
  assert.match(sheetOf(doc), /aria-label="직인 김봄"/);

  const biz = doc.getElementById('sBizNo');
  biz.value = '1248100998';
  biz.dispatch('change');
  assert.equal(biz.value, '124-81-00998', '입력하면 형식을 맞춰 준다');
  assert.match(sheetOf(doc), /124-81-00998/);
  assert.equal(doc.getElementById('warnList').textContent.includes('검증 숫자가 맞지 않습니다'), false);
  assert.match(doc.getElementById('stampHint').textContent, /직인 글자: 김봄/);
});

test('스튜디오: 품목 수량·단가를 넣으면 금액과 합계가 바로 계산된다', () => {
  const { doc } = studioBoot();

  setInput(doc, 'sName', '내 상호');
  const name = rowField(doc, 'name');
  name.value = '로고 디자인';
  name.dispatch('input');
  const qty = rowField(doc, 'qty');
  qty.value = '2';
  qty.dispatch('input');
  const price = rowField(doc, 'price');
  price.value = '1,200,000';
  price.dispatch('input');

  assert.equal(doc.querySelector('[data-amount="0"]').textContent, '2,400,000원');
  const summary = doc.getElementById('summaryBody').textContent;
  assert.match(summary, /공급가액2,400,000원/);
  assert.match(summary, /부가세\(10%\)240,000원/);
  assert.match(summary, /합계금액2,640,000원/);
  assert.equal(doc.getElementById('summaryKorean').textContent, '일금 이백육십사만원정');
  assert.match(sheetOf(doc), /2,640,000/);
  assert.match(sheetOf(doc), /일금 이백육십사만원정/);
});

test('스튜디오: 문서 종류를 바꾸면 제목·날짜 항목·문서번호가 바뀐다', () => {
  const { doc } = studioBoot();

  doc.getElementById('typeInvoice').dispatch('click');
  assert.equal(doc.getElementById('dDateLabel').textContent, '청구일자');
  assert.equal(doc.getElementById('dExtraLabel').textContent, '입금기한');
  assert.match(doc.getElementById('dNo').value, /^I-\d{8}-01$/);
  assert.equal(doc.getElementById('previewType').textContent, '청구서');
  assert.match(sheetOf(doc), /청구서/);
  assert.match(sheetOf(doc), /INVOICE/);
  assert.match(sheetOf(doc), /위 금액을 청구합니다/);
  assert.equal(doc.getElementById('typeInvoice').getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('typeQuote').getAttribute('aria-pressed'), 'false');

  doc.getElementById('typeStatement').dispatch('click');
  assert.equal(doc.getElementById('dDateLabel').textContent, '거래일자');
  assert.equal(doc.getElementById('dExtraLabel').textContent, '거래조건');
  assert.match(doc.getElementById('dNo').value, /^S-\d{8}-01$/);
  assert.match(sheetOf(doc), /거래명세서/);
});

test('스튜디오: 세무 모드를 바꾸면 합계·요약·미리보기가 함께 바뀐다', () => {
  const { doc } = studioBoot();
  setInput(doc, 'sName', '내 상호');
  const name = rowField(doc, 'name');
  name.value = '개발';
  name.dispatch('input');
  const price = rowField(doc, 'price');
  price.value = '1000000';
  price.dispatch('input');

  doc.getElementById('taxWithholding').dispatch('click');
  assert.equal(doc.getElementById('previewMode').textContent, '3.3%');
  const sum = doc.getElementById('summaryBody').textContent;
  assert.match(sum, /청구금액1,000,000원/);
  assert.match(sum, /소득세 3%-30,000원/);
  assert.match(sum, /지방소득세 0\.3%-3,000원/);
  assert.match(sum, /실지급액967,000원/);
  assert.match(sheetOf(doc), /소득세 \(3%\)/);
  assert.match(sheetOf(doc), /실지급액/);
  assert.equal(sheetOf(doc).includes('>세액<'), false, '3.3%에서는 세액 열 없음');

  doc.getElementById('taxIncluded').dispatch('click');
  assert.match(doc.getElementById('summaryBody').textContent, /공급가액909,091원/);
  assert.match(sheetOf(doc), /부가세 \(10% 포함\)/);

  doc.getElementById('taxSeparate').dispatch('click');
  assert.match(doc.getElementById('summaryBody').textContent, /합계금액1,100,000원/);
});

test('스튜디오: 업종 샘플을 누르면 품목·상호·비고가 채워지고 예시 표시가 뜬다', () => {
  const { doc } = studioBoot();

  doc.getElementById('presetConsult').dispatch('click');
  assert.equal(rows(doc).length, 3);
  assert.equal(doc.getElementById('dTitle').value, '기업 교육·1:1 컨설팅 견적');
  assert.equal(doc.getElementById('sName').value, '워크랩');
  assert.equal(doc.getElementById('rName').value, '한빛테크');
  assert.match(doc.getElementById('dNote').value, /3\.3% 원천징수/);
  assert.match(doc.getElementById('dExtra').value, /까지$/);
  assert.equal(doc.getElementById('taxWithholding').getAttribute('aria-pressed'), 'true');
  assert.match(doc.getElementById('summaryBody').textContent, /실지급액2,369,150원/);
  assert.match(sheetOf(doc), /예시 값입니다/);
  assert.equal(doc.getElementById('presetConsult').getAttribute('aria-pressed'), 'true');

  setInput(doc, 'sName', '내 강의 브랜드');
  assert.equal(sheetOf(doc).includes('예시 값입니다'), false, '내 정보로 바꾸면 예시 표시가 사라진다');
  assert.equal(doc.getElementById('presetConsult').getAttribute('aria-pressed'), 'false');
});

test('스튜디오: 품목 추가·삭제·순서 변경과 무료 한도', () => {
  const { doc } = studioBoot();
  const add = doc.getElementById('btnAddItem');

  for (let i = 0; i < 9; i++) add.dispatch('click');
  assert.equal(rows(doc).length, 10);
  assert.equal(add.disabled, true);
  assert.match(doc.getElementById('freeLimitNote').textContent, /품목 10개까지/);

  add.dispatch('click');
  assert.equal(rows(doc).length, 10, '한도에서는 늘지 않는다');
  assert.match(doc.getElementById('status').textContent, /무료 플랜은 품목 10개까지/);

  doc.querySelectorAll('button[data-act="del"]')[0].dispatch('click');
  assert.equal(rows(doc).length, 9);

  const first = rowField(doc, 'name', 0);
  first.value = 'A 항목';
  first.dispatch('input');
  const second = rowField(doc, 'name', 1);
  second.value = 'B 항목';
  second.dispatch('input');

  doc.querySelectorAll('button[data-act="down"]')[0].dispatch('click');
  assert.equal(rowField(doc, 'name', 0).value, 'B 항목');
  assert.equal(rowField(doc, 'name', 1).value, 'A 항목');
  doc.querySelectorAll('button[data-act="up"]')[1].dispatch('click');
  assert.equal(rowField(doc, 'name', 0).value, 'A 항목');
});

test('스튜디오: 새로고침해도 작성 중인 문서가 남는다', () => {
  const store = new Map();
  const first = studioBoot({ store });
  setInput(first.doc, 'sName', '저장된 상호');
  setInput(first.doc, 'dTitle', '저장된 제목');
  first.doc.getElementById('btnAddItem').dispatch('click');
  const name = rowField(first.doc, 'name');
  name.value = '첫 품목';
  name.dispatch('input');

  const second = studioBoot({ store });
  assert.equal(second.doc.getElementById('sName').value, '저장된 상호');
  assert.equal(second.doc.getElementById('dTitle').value, '저장된 제목');
  assert.equal(rows(second.doc).length, 2);
  assert.equal(rowField(second.doc, 'name').value, '첫 품목');
  assert.match(sheetOf(second.doc), /저장된 상호/);
});

test('스튜디오: JSON 저장 → 붙여넣기 복원, 잘못된 입력은 이유를 보여 준다', async () => {
  const { doc, downloads, blobs } = studioBoot();
  doc.getElementById('presetDesign').dispatch('click');

  doc.getElementById('btnSaveJson').dispatch('click');
  await tick();
  const file = downloads[downloads.length - 1];
  assert.match(file.download, /\.json$/);
  const text = blobs[blobs.length - 1].text;
  const parsed = JSON.parse(text);
  assert.equal(parsed.app, 'docuhanjang');
  assert.equal(parsed.doc.items.length, 3);

  doc.getElementById('btnNewDoc').dispatch('click');
  assert.equal(doc.getElementById('sName').value, '');
  assert.equal(rows(doc).length, 1);

  doc.getElementById('jsonInput').value = text;
  doc.getElementById('btnImport').dispatch('click');
  assert.equal(doc.getElementById('sName').value, '스튜디오 봄');
  assert.equal(rows(doc).length, 3);
  assert.match(doc.getElementById('importStatus').textContent, /^불러왔습니다/);

  doc.getElementById('jsonInput').value = '그냥 텍스트';
  doc.getElementById('btnImport').dispatch('click');
  assert.match(doc.getElementById('importStatus').textContent, /JSON 형식이 아닙니다/);
  assert.equal(doc.getElementById('status').getAttribute('data-kind'), 'error');
});

test('스튜디오: 카톡 문구 복사 · 인쇄(PDF) 차단과 실행', async () => {
  const { doc, copied, printed } = studioBoot();

  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(printed(), 0, '품목이 없으면 인쇄하지 않는다');
  assert.match(doc.getElementById('status').textContent, /오류를 먼저/);

  setInput(doc, 'sName', '스튜디오 봄');
  const name = rowField(doc, 'name');
  name.value = '로고 디자인';
  name.dispatch('input');
  const price = rowField(doc, 'price');
  price.value = '1000000';
  price.dispatch('input');

  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(printed(), 1);
  assert.match(doc.getElementById('status').textContent, /PDF/);

  doc.getElementById('btnCopyKakao').dispatch('click');
  await tick();
  assert.match(copied[0], /^\[견적서\]/);
  assert.match(copied[0], /합계금액: 1,100,000원/);
  assert.match(doc.getElementById('status').textContent, /복사했습니다/);
  assert.equal(doc.getElementById('kakaoPreview').value, copied[0], '복사한 문구가 상자에도 보인다');
});

test('스튜디오: 사용자가 넣은 HTML은 미리보기에서 실행되지 않는다', () => {
  const { doc } = studioBoot();
  const name = rowField(doc, 'name');
  name.value = '<img src=x onerror="alert(1)">';
  name.dispatch('input');
  setInput(doc, 'dTitle', '<script>alert(9)</script>');

  const sheet = sheetOf(doc);
  assert.equal(sheet.includes('<img'), false);
  assert.equal(sheet.includes('<script'), false);
  assert.match(sheet, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(sheet, /&lt;script&gt;alert\(9\)&lt;\/script&gt;/);
});

test('스튜디오: 직인 표시·모양·글자를 바꾼다', () => {
  const { doc } = studioBoot();
  setInput(doc, 'sOwner', '김봄');
  const show = doc.getElementById('stampShow');

  show.checked = false;
  show.dispatch('change');
  assert.equal(sheetOf(doc).includes('stamp__svg'), false);
  assert.match(sheetOf(doc), /sheet__stamp--empty/);

  show.checked = true;
  show.dispatch('change');
  assert.match(sheetOf(doc), /stamp__svg/);

  const shape = doc.getElementById('stampShape');
  shape.value = 'square';
  shape.dispatch('change');
  assert.match(sheetOf(doc), /<rect/);

  const text = doc.getElementById('stampText');
  text.value = '스튜디오봄';
  text.dispatch('input');
  assert.match(sheetOf(doc), /aria-label="직인 스튜디오봄"/);
});

test('스튜디오: 유효기간 빠른 선택이 오늘 기준 날짜를 채운다', () => {
  const { doc } = studioBoot();
  const QM = require('../assets/core.js');
  doc.getElementById('days15').dispatch('click');
  const expected = QM.addDaysISO(doc.getElementById('dDate').value, 15) + '까지';
  assert.equal(doc.getElementById('dExtra').value, expected);
  assert.match(sheetOf(doc), new RegExp(expected.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
});

test('스튜디오: 새 문서는 저장된 내용을 비우고 같은 종류로 다시 시작한다', () => {
  const { doc } = studioBoot();
  doc.getElementById('typeInvoice').dispatch('click');
  doc.getElementById('presetDesign').dispatch('click');
  assert.ok(doc.getElementById('sName').value.length > 0);

  doc.getElementById('btnNewDoc').dispatch('click');
  assert.equal(doc.getElementById('sName').value, '');
  assert.equal(doc.getElementById('dTitle').value, '');
  assert.equal(rows(doc).length, 1);
  assert.match(doc.getElementById('dNo').value, /^I-\d{8}-01$/, '종류는 유지');
  assert.match(doc.getElementById('status').textContent, /새 문서/);
});

test('스튜디오: #p= 주소로 업종 샘플을 바로 연다', () => {
  const { doc } = studioBoot({ hash: '#p=dev', href: 'https://heebumk.test/kr-money-tools/quote-maker/studio.html#p=dev' });
  assert.equal(doc.getElementById('dTitle').value, '쇼핑몰 리뉴얼 개발 견적');
  assert.equal(rows(doc).length, 4);
  assert.equal(doc.getElementById('presetDev').getAttribute('aria-pressed'), 'true');
  assert.match(sheetOf(doc), /예시 값입니다/);
});

/* ------------------------------------------------------------------ 랜딩 */

test('랜딩: 예시 문서가 견적서로 그려지고, 탭으로 3종을 바꾼다', () => {
  const { doc } = landingBoot();
  const demo = doc.getElementById('demoSheet');

  assert.match(demo.innerHTML, /<article class="sheet" data-type="quote"/);
  assert.match(demo.innerHTML, /견적서/);
  assert.match(demo.innerHTML, /일금 삼백일십삼만오천원정/);
  assert.equal(doc.getElementById('demoQuote').getAttribute('aria-pressed'), 'true');

  doc.getElementById('demoInvoice').dispatch('click');
  assert.match(doc.getElementById('demoSheet').innerHTML, /청구서/);
  assert.match(doc.getElementById('demoSheet').innerHTML, /입금기한/);
  assert.equal(doc.getElementById('demoQuote').getAttribute('aria-pressed'), 'false');

  doc.getElementById('demoStatement').dispatch('click');
  assert.match(doc.getElementById('demoSheet').innerHTML, /거래명세서/);
  assert.match(doc.getElementById('demoSheet').innerHTML, /거래일자/);
});

test('랜딩: 세무 비교 카드 3장에 계산된 숫자가 나온다', () => {
  const { doc } = landingBoot();
  const html = doc.getElementById('taxCards').innerHTML;
  assert.equal((html.match(/class="tax-card"/g) || []).length, 3);
  assert.match(html, /부가세 10% 별도/);
  assert.match(html, /1,100,000원/);
  assert.match(html, /909,091원/);
  assert.match(html, /967,000원/);
  assert.match(html, /단가 1,000,000원 기준/);
});

test('랜딩: 업종 샘플 카드 4개와 시작 링크(#p=)', () => {
  const { doc } = landingBoot();
  const html = doc.getElementById('presetList').innerHTML;
  assert.equal((html.match(/class="preset"/g) || []).length, 4);
  for (const id of ['design', 'dev', 'marketing', 'consult']) {
    assert.ok(html.includes('href="studio.html#p=' + id + '"'), id + ' 링크');
  }
  assert.match(html, /디자인·영상 외주/);
  assert.match(html, /3,135,000원/);
  assert.match(html, /2,369,150원/, '3.3% 샘플은 실지급액');
});

test('랜딩: 프로 플랜은 크몽 주문 링크로 이어진다', () => {
  const { doc } = landingBoot();
  assert.equal(doc.getElementById('proWaitBtn'), null, '준비 중 버튼은 없다');
  const link = doc.querySelector('#pricing a[href="https://kmong.com/gig/888328"]');
  assert.ok(link, '크몽 주문 링크');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* 브라우저 없이 landing.js / studio.js / view.js 를 실제로 실행하는 DOM 스텁.
   페이지 HTML이 가진 id를 그대로 등록하고, 이벤트는 실제처럼 위로 버블링합니다. */

let REG = new Map();
let DOWNLOADS = [];

class El {
  constructor(tag, attrs = {}) {
    this.tagName = String(tag).toUpperCase();
    this.attrs = Object.assign({}, attrs);
    this.children = [];
    this.parentNode = null;
    this.listeners = { input: [], change: [], click: [], blur: [], focus: [], DOMContentLoaded: [] };
    this.style = {};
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
    var self = this;
    this.classList = {
      add(name) {
        var parts = String(self.className).split(/\s+/).filter(Boolean);
        if (!parts.includes(name)) parts.push(name);
        self.className = parts.join(' ');
      },
      remove(name) {
        self.className = String(self.className).split(/\s+/).filter((c) => c && c !== name).join(' ');
      },
      contains(name) {
        return String(self.className).split(/\s+/).includes(name);
      }
    };
  }
  set className(v) {
    this._class = String(v);
    this.attrs.class = String(v);
  }
  get className() { return this._class || ''; }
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
    if (child.id) REG.delete(child.id);
  }
  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }
  setAttribute(key, value) {
    this.attrs[key] = String(value);
    if (key === 'id') { this.id = String(value); REG.set(this.id, this); }
    if (key === 'value') this.value = String(value);
    if (key === 'href') this.href = String(value);
    if (key === 'download') this.download = String(value);
    if (key === 'type') this.type = String(value);
    if (key === 'class') this._class = String(value);
    if (key === 'disabled') this.disabled = true;
    if (key === 'checked') this.checked = true;
  }
  getAttribute(key) {
    return Object.prototype.hasOwnProperty.call(this.attrs, key) ? this.attrs[key] : null;
  }
  removeAttribute(key) { delete this.attrs[key]; }
  hasAttribute(key) { return Object.prototype.hasOwnProperty.call(this.attrs, key); }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  removeEventListener(type, fn) {
    this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn);
  }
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
    if (this.tagName === 'A' && this.href) DOWNLOADS.push({ href: this.href, download: this.download });
    this.dispatch('click');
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
  blur() { this.focused = false; this.dispatch('blur'); }
  select() { this.selected = true; }
  setSelectionRange() {}
  getContext() {
    const calls = { fillRect: 0, fillText: [], fill: 0 };
    this.ctxCalls = calls;
    return {
      fillStyle: '#000',
      font: '',
      textAlign: 'left',
      fillRect() { calls.fillRect += 1; },
      fillText(text) { calls.fillText.push(String(text)); },
      beginPath() {},
      moveTo() {},
      lineTo() {},
      quadraticCurveTo() {},
      closePath() {},
      roundRect() {},
      fill() { calls.fill += 1; },
      measureText(text) { return { width: String(text).length * 10 }; }
    };
  }
  toDataURL() { return 'data:image/png;base64,stub'; }
}

function matchOne(el, selector) {
  const sel = selector.trim();
  if (!sel) return false;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return String(el.className).split(/\s+/).includes(sel.slice(1));
  const attrOnly = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
  if (attrOnly) {
    if (!el.hasAttribute(attrOnly[1])) return false;
    return attrOnly[2] === undefined ? true : String(el.getAttribute(attrOnly[1])) === attrOnly[2];
  }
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

const TAGS = 'input|textarea|select|option|canvas|div|p|section|span|article|aside|button|h1|h2|h3|h4|pre|i|b|strong|em|label|a|main|header|footer|nav|ul|ol|li|details|summary|table|thead|tbody|tr|th|td|form|fieldset|legend|small|meta|link|template';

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
  global.confirm = options.confirm ? () => options.confirm : () => true;
  global.addEventListener = () => {};
  global.removeEventListener = () => {};
  const href = options.href || 'https://heebumk.test/kr-money-tools/link-hub/studio.html';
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
    text() { return Promise.resolve(this.parts.join('')); }
  };
  global.URL.createObjectURL = () => 'blob:stub';
  global.URL.revokeObjectURL = () => {};
  global.fetch = () => Promise.resolve({ ok: true, text: () => Promise.resolve(read('assets/hub.css')) });
  global.print = () => {};

  for (const file of scripts) {
    // eslint-disable-next-line no-new-func
    new Function(read(file))();
  }
  return { doc, store, copied, blobs, downloads: DOWNLOADS };
}

const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));

const studioBoot = (options = {}) => bootstrap(read('studio.html'), ['assets/core.js', 'assets/hub-css.js', 'assets/studio.js'], options);
const landingBoot = (options = {}) => bootstrap(read('index.html'), ['assets/core.js', 'assets/landing.js'], Object.assign({
  href: 'https://heebumk.test/kr-money-tools/link-hub/'
}, options));
const viewBoot = (options = {}) => bootstrap(read('view.html'), ['assets/core.js', 'assets/view.js'], Object.assign({
  href: 'https://heebumk.test/kr-money-tools/link-hub/view.html'
}, options));

const setInput = (doc, id, value, type = 'input') => {
  const el = doc.getElementById(id);
  el.value = value;
  el.dispatch(type);
  return el;
};
const blocks = (doc) => doc.querySelectorAll('.block');
const blockField = (doc, field, index = 0) => doc.querySelectorAll('[data-f="' + field + '"]')[index];
const preview = (doc) => doc.getElementById('previewHub').innerHTML;
const shareInput = (doc) => doc.getElementById('shareUrl').value;

/* --------------------------------------------------------------- 랜딩 */

test('랜딩: 예시 허브·테마 6종·예시 QR·예시 링크가 만들어진다', () => {
  const { doc } = landingBoot();
  const hub = doc.getElementById('demoHub');
  assert.match(hub.innerHTML, /data-theme="green"/);
  assert.match(hub.innerHTML, /부자아빠80/);
  assert.match(hub.innerHTML, /hub__card/);
  assert.match(hub.innerHTML, /hub__icon/);

  assert.equal(doc.getElementById('demoThemes').querySelectorAll('button[data-theme]').length, 6);
  assert.equal(doc.getElementById('themeCards').querySelectorAll('button[data-theme]').length, 6);

  const qr = doc.getElementById('demoQr');
  assert.ok(qr.width > 100, 'QR 캔버스 크기');
  assert.match(doc.getElementById('demoViewLink').getAttribute('href'), /view\.html\?d=ML1\./);
  assert.match(doc.getElementById('demoUrlLength').textContent, /^[\d,]+자$/);
});

test('랜딩: 테마 버튼을 누르면 미리보기와 예시 링크가 함께 바뀐다', () => {
  const { doc } = landingBoot();
  const before = doc.getElementById('demoViewLink').getAttribute('href');
  doc.getElementById('demoThemes').querySelectorAll('button[data-theme]')[1].dispatch('click');
  assert.match(doc.getElementById('demoHub').innerHTML, /data-theme="dark"/);
  assert.notEqual(doc.getElementById('demoViewLink').getAttribute('href'), before);
  assert.equal(doc.getElementById('demoThemes').querySelectorAll('button[data-theme]')[1].getAttribute('aria-pressed'), 'true');
});

test('랜딩: 프로 플랜은 크몽 주문 링크로 이어진다', () => {
  const { doc } = landingBoot();
  assert.equal(doc.getElementById('proWaitBtn'), null, '준비 중 버튼은 없다');
  const link = doc.querySelector('#pricing a[href="https://kmong.com/gig/888347"]');
  assert.ok(link, '크몽 주문 링크');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.equal(link.getAttribute('rel'), 'noopener noreferrer');
});

/* ------------------------------------------------------------- 스튜디오 */

test('스튜디오: 처음 열면 예시로 채워지고 공유 주소·QR이 바로 준비된다', () => {
  const { doc } = studioBoot();
  assert.equal(doc.getElementById('pName').value, '부자아빠80');
  assert.equal(doc.getElementById('pHandle').value, '@heebumk80');
  assert.match(preview(doc), /부자아빠80/);
  assert.equal(blocks(doc).length, 8);
  assert.equal(doc.getElementById('blockCount').textContent, '8');
  assert.equal(doc.getElementById('previewThemeName').textContent, '그린 머니');
  assert.match(shareInput(doc), /^https:\/\/heebumk\.test\/kr-money-tools\/link-hub\/view\.html\?d=ML1\./);
  assert.match(doc.getElementById('shareLength').textContent, /^[\d,]+자$/);
  assert.ok(doc.getElementById('qrCanvas').width > 100, 'QR 캔버스');
  assert.equal(doc.getElementById('btnQrPng').disabled, false);
  assert.match(doc.getElementById('warnList').textContent, /제휴 링크 고지|SNS 아이콘|아이디/);
  assert.equal(doc.getElementById('saveStatus').textContent, '예시로 시작 · 자동 저장', '첫 방문 안내');
});

test('스튜디오: 이름·소개를 고치면 미리보기와 공유 주소가 따라 바뀐다', () => {
  const { doc } = studioBoot();
  const before = shareInput(doc);
  setInput(doc, 'pName', '내 브랜드');
  setInput(doc, 'pBio', '한 줄 소개입니다');
  assert.match(preview(doc), /내 브랜드/);
  assert.match(preview(doc), /한 줄 소개입니다/);
  assert.notEqual(shareInput(doc), before);
  assert.equal(doc.getElementById('bioCount').textContent, '9');
});

test('스튜디오: 테마·아바타를 바꾸면 미리보기에 즉시 반영된다', () => {
  const { doc } = studioBoot();
  const themeButtons = doc.getElementById('themeGrid').querySelectorAll('button[data-theme]');
  themeButtons[4].dispatch('click');
  assert.match(preview(doc), /data-theme="coral"/);
  assert.equal(doc.getElementById('previewThemeName').textContent, '코랄 크리에이터');

  const emojiButtons = doc.getElementById('avatarGrid').querySelectorAll('button');
  emojiButtons[3].dispatch('click');
  assert.match(preview(doc), /🛍️/);
  const pressed = doc.getElementById('avatarGrid').querySelectorAll('button').filter((b) => b.getAttribute('aria-pressed') === 'true');
  assert.equal(pressed.length, 1);
  assert.equal(pressed[0].textContent, '🛍️');

  const colorButtons = doc.getElementById('avatarColors').querySelectorAll('button');
  colorButtons[2].dispatch('click');
  assert.match(preview(doc), /--av:#b45309/);
});

test('스튜디오: 링크 블록을 추가하고 입력하면 카드가 만들어진다', () => {
  const { doc } = studioBoot();
  doc.getElementById('addLink').dispatch('click');
  assert.equal(blocks(doc).length, 9);

  const last = blocks(doc)[8];
  const title = last.querySelector('input[data-f="t"]');
  title.value = '유튜브 채널';
  title.dispatch('input');
  const url = last.querySelector('input[data-f="u"]');
  url.value = 'youtube.com/@heebumk';
  url.dispatch('input');

  assert.match(preview(doc), /유튜브 채널/);
  assert.match(preview(doc), /href="https:\/\/youtube\.com\/@heebumk"/);
});

test('스튜디오: 상품 카드의 가격은 콤마로 표시되고 정가는 취소선이 된다', () => {
  const { doc } = studioBoot();
  doc.getElementById('addProduct').dispatch('click');
  const card = blocks(doc)[8];
  const title = card.querySelector('input[data-f="t"]');
  title.value = '전자책'; title.dispatch('input');
  const url = card.querySelector('input[data-f="u"]');
  url.value = 'https://example.com/ebook'; url.dispatch('input');
  const price = card.querySelector('input[data-f="p"]');
  price.value = '29000'; price.dispatch('input');
  const original = card.querySelector('input[data-f="op"]');
  original.value = '49000'; original.dispatch('input');

  assert.match(preview(doc), /29,000원/);
  assert.match(preview(doc), /49,000원/);
  assert.match(preview(doc), /hub__price-was/);

  price.dispatch('blur');
  assert.equal(price.value, '29,000', '포커스가 빠지면 콤마 표기');
});

test('스튜디오: 제휴 체크를 켜면 미리보기에 대가성 고지가 붙는다', () => {
  const { doc } = studioBoot();
  const check = blockField(doc, 'af');
  check.checked = true;
  check.dispatch('change');
  assert.match(preview(doc), /표시된 제휴 링크로 구매하면 일정 수수료/);
});

test('스튜디오: 블록 순서 바꾸기·복제·삭제', () => {
  const { doc } = studioBoot();
  const firstTitle = blockField(doc, 't', 0).value;
  const secondTitle = blockField(doc, 't', 1).value;

  blocks(doc)[0].querySelector('button[data-act="down"]').dispatch('click');
  assert.equal(blockField(doc, 't', 1).value, firstTitle);
  assert.equal(blockField(doc, 't', 0).value, secondTitle);

  assert.equal(blocks(doc)[0].querySelector('button[data-act="up"]').disabled, true, '첫 블록은 위로 못 감');
  blocks(doc)[1].querySelector('button[data-act="up"]').dispatch('click');
  assert.equal(blockField(doc, 't', 0).value, firstTitle);

  blocks(doc)[0].querySelector('button[data-act="copy"]').dispatch('click');
  assert.equal(blocks(doc).length, 9);
  assert.equal(blockField(doc, 't', 1).value, firstTitle);

  blocks(doc)[1].querySelector('button[data-act="del"]').dispatch('click');
  assert.equal(blocks(doc).length, 8);
  assert.match(doc.getElementById('toast').textContent, /삭제했습니다/);
});

test('스튜디오: 무료 한도 20개에서 추가 버튼이 잠긴다', () => {
  const { doc } = studioBoot();
  const add = doc.getElementById('addLink');
  for (let i = 0; i < 12; i++) add.dispatch('click');
  assert.equal(blocks(doc).length, 20);
  assert.equal(add.disabled, true);

  add.dispatch('click');
  assert.equal(blocks(doc).length, 20);
  assert.match(doc.getElementById('toast').textContent, /20개까지/);
});

test('스튜디오: 오류가 있으면 점검 목록에 표시된다', () => {
  const { doc } = studioBoot();
  const url = blockField(doc, 'u', 0);
  url.value = 'javascript:alert(1)';
  url.dispatch('input');
  const warn = doc.getElementById('warnList').textContent;
  assert.match(warn, /주소를 확인해 주세요/);
  assert.match(preview(doc), /주소를 확인해 주세요/);
});

test('스튜디오: 공유 주소 복사', async () => {
  const { doc, copied } = studioBoot();
  doc.getElementById('btnCopyUrl').dispatch('click');
  await tick(10);
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^https:\/\/heebumk\.test\/.*view\.html\?d=ML1\./);
  assert.match(doc.getElementById('toast').textContent, /복사했습니다/);
});

test('스튜디오: QR PNG 내려받기', () => {
  const { doc, downloads } = studioBoot();
  doc.getElementById('btnQrPng').dispatch('click');
  const qr = downloads.find((d) => d.download === 'moalink-qr.png');
  assert.ok(qr, 'QR 다운로드');
  assert.match(qr.href, /^data:image\/png/);
  assert.match(doc.getElementById('toast').textContent, /QR코드 PNG/);
});

test('스튜디오: A4 포스터 PNG 내려받기', () => {
  const { doc, downloads } = studioBoot();
  doc.getElementById('btnPosterPng').dispatch('click');
  const poster = downloads.find((d) => d.download === 'moalink-poster.png');
  assert.ok(poster, '포스터 다운로드');
  assert.match(doc.getElementById('toast').textContent, /포스터 PNG/);
});

test('스튜디오: 단독 HTML 내보내기 — 스타일 인라인·정적 문서', () => {
  const { doc, downloads, blobs } = studioBoot();
  doc.getElementById('btnExportHtml').dispatch('click');
  const file = downloads.find((d) => d.download === 'moalink-page.html');
  assert.ok(file, 'HTML 다운로드');
  assert.equal(blobs.length, 1);
  const html = blobs[0].parts.join('');
  assert.match(html, /^<!DOCTYPE html>/);
  assert.match(html, /<style>\n[\s\S]*\.hub\[data-theme="green"\]/);
  assert.match(html, /부자아빠80/);
  assert.match(html, /data-block="0"/);
  assert.equal(/<script/i.test(html), false, '스크립트 없는 정적 문서');
});

test('스튜디오: 새로고침해도 초안이 남는다', async () => {
  const store = new Map();
  const first = studioBoot({ store });
  setInput(first.doc, 'pName', '저장된 브랜드');
  await tick(520);
  assert.ok(store.has('moalink.draft.v1'));
  assert.match(first.doc.getElementById('saveStatus').textContent, /자동 저장됨/);

  const second = studioBoot({ store });
  assert.equal(second.doc.getElementById('pName').value, '저장된 브랜드');
});

test('스튜디오: ?sample=1 은 저장된 초안보다 예시를 우선한다', () => {
  const store = new Map();
  store.set('moalink.draft.v1', JSON.stringify({ model: { n: '저장된 이름', l: [] } }));
  const { doc } = studioBoot({ store, search: '?sample=1' });
  assert.equal(doc.getElementById('pName').value, '부자아빠80');
});

test('스튜디오: 새로 시작은 확인 후 빈 페이지로 만들고 저장된 초안을 지운다', async () => {
  const store = new Map();
  const { doc } = studioBoot({ store, confirm: true });
  doc.getElementById('btnReset').dispatch('click');
  assert.equal(blocks(doc).length, 0);
  assert.equal(doc.getElementById('pName').value, '');
  assert.match(preview(doc), /내 이름/);
  assert.equal(store.has('moalink.draft.v1'), false);
  assert.match(doc.getElementById('warnList').textContent, /링크를 하나 이상/);
});

test('스튜디오: 예시 채우기 버튼으로 되돌린다', () => {
  const { doc } = studioBoot({ confirm: true });
  setInput(doc, 'pName', '지운 이름');
  doc.getElementById('btnReset').dispatch('click');
  assert.equal(blocks(doc).length, 0);
  doc.getElementById('btnSample').dispatch('click');
  assert.equal(blocks(doc).length, 8);
  assert.equal(doc.getElementById('pName').value, '부자아빠80');
});

test('스튜디오: 모바일 화면 전환 버튼', () => {
  const { doc } = studioBoot();
  doc.getElementById('mobilePreview').dispatch('click');
  assert.equal(doc.getElementById('previewCol').hidden, false);
  assert.equal(doc.getElementById('editorCol').hidden, true);
  assert.equal(doc.getElementById('mobilePreview').getAttribute('aria-pressed'), 'true');
  doc.getElementById('mobileEdit').dispatch('click');
  assert.equal(doc.getElementById('editorCol').hidden, false);
  assert.equal(doc.getElementById('previewCol').hidden, true);
});

test('스튜디오: 공유 주소가 2,000자를 넘으면 경고하고 QR 버튼을 잠근다', () => {
  const { doc } = studioBoot();
  for (let i = 0; i < 12; i++) doc.getElementById('addLink').dispatch('click');
  const list = doc.querySelectorAll('.block');
  for (let i = 8; i < list.length; i++) {
    const title = list[i].querySelector('input[data-f="t"]');
    title.value = '아주 긴 제목 ' + i + ' ' + '가'.repeat(25);
    title.dispatch('input');
    const url = list[i].querySelector('input[data-f="u"]');
    url.value = 'https://example.com/' + 'long-url-segment-'.repeat(12) + i;
    url.dispatch('input');
  }
  const url = shareInput(doc);
  assert.ok(url.length > 2000, '주소 길이 ' + url.length);
  assert.match(doc.getElementById('warnList').textContent, /2,000자|잘릴 수 있어/);
  if (url.length > 2200) {
    assert.equal(doc.getElementById('btnQrPng').disabled, true);
    assert.match(doc.getElementById('qrNote').textContent, /QR에 담기 어렵습니다/);
  }
});

/* ------------------------------------------------------------------ 공유 */

test('공유 페이지: 주소를 풀어 렌더링하고 제목을 바꾼다', () => {
  const M = require('../assets/core.js');
  const code = M.encode(M.sampleModel());
  const { doc } = viewBoot({ search: '?d=' + code });
  assert.equal(doc.getElementById('viewError').hidden, true);
  const html = doc.getElementById('hubMount').innerHTML;
  assert.match(html, /부자아빠80/);
  assert.match(html, /hub__card/);
  assert.match(html, /data-block="0"/);
  assert.equal(global.document.title, '부자아빠80 | 모아링크');
  assert.equal(doc.getElementById('viewStatsWrap').hidden, true);
});

test('공유 페이지: 링크를 누르면 이 브라우저에만 클릭이 기록된다', () => {
  const M = require('../assets/core.js');
  const code = M.encode(M.sampleModel());
  const { doc, store } = viewBoot({ search: '?d=' + code });
  // 스텁은 innerHTML을 문자열로만 보관하므로, 실제 클릭 대상 앵커를 흉내 내 만든다
  const mount = doc.getElementById('hubMount');
  const anchor = doc.createElement('a');
  anchor.setAttribute('data-block', '1');
  anchor.setAttribute('href', 'https://example.com/x');
  mount.appendChild(anchor);
  anchor.dispatch('click');
  const saved = store.get(M.clickKey(code));
  assert.ok(saved, '저장됨');
  assert.equal(JSON.parse(saved)['1'], 1);
  assert.equal(doc.getElementById('viewStatsWrap').hidden, false);
  assert.match(doc.getElementById('statsBody').textContent, /1/);
});

test('공유 페이지: 깨진 주소는 오류 안내로 대체한다', () => {
  const { doc } = viewBoot({ search: '?d=ML1.@@@@' });
  assert.equal(doc.getElementById('viewError').hidden, false);
  assert.match(doc.getElementById('viewErrorMessage').textContent, /쓸 수 없는 글자|손상|읽지 못/);
  assert.equal(global.document.title, '링크를 열 수 없습니다 | 모아링크');
});

test('공유 페이지: d 파라미터가 없으면 안내한다', () => {
  const { doc } = viewBoot({ search: '' });
  assert.equal(doc.getElementById('viewError').hidden, false);
  assert.match(doc.getElementById('viewErrorMessage').textContent, /데이터\(d\)가 없습니다/);
});

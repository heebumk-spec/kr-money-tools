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
  global.Invite = require('../assets/core.js');
  for (const file of scripts) {
    new Function(read(file))();
  }
  return { doc, store, copied, blobs, downloads: DOWNLOADS, printed: () => printed };
}

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));

/* --------------------------------------------------------------- 공유 초대장 */

function viewBoot(options = {}) {
  return bootstrap(read('view.html'), ['assets/view.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/invite-maker/view.html',
    search: ''
  }, options));
}

const core = () => global.Invite || require('../assets/core.js');

function shareOptions(kind = 'popup', tweak = {}) {
  const state = Object.assign(core().presetState(kind), tweak);
  const code = core().encodeInvite(state);
  return {
    code,
    state,
    options: {
      href: 'https://heebumk.test/kr-money-tools/invite-maker/view.html?d=' + code,
      search: '?d=' + code
    }
  };
}

test('공유 초대장: 링크를 해독해 카드·QR·제목을 그린다', () => {
  const { code, state, options } = shareOptions('class');
  const { doc } = viewBoot(options);
  const root = doc.getElementById('inviteRoot').innerHTML;
  assert.match(root, /inv--kind-class/);
  assert.match(root, /원데이 도자기 클래스/);
  assert.match(root, /<svg/);
  assert.equal(doc.getElementById('inviteRoot').hasAttribute('hidden'), false);
  assert.equal(doc.getElementById('errorBox').hasAttribute('hidden'), true);
  assert.match(doc.title, /원데이 도자기 클래스 · 초대장/);
  assert.match(doc.getElementById('qrBox').innerHTML, /<svg/);
  assert.equal(doc.getElementById('btnEdit').getAttribute('href'), 'studio.html?d=' + code);
});

test('공유 초대장: 링크가 없으면 오류 화면과 스튜디오 안내를 보여준다', () => {
  const { doc } = viewBoot();
  assert.match(doc.getElementById('inviteRoot').innerHTML, /^$/);
  assert.equal(doc.getElementById('inviteRoot').hasAttribute('hidden'), true);
  assert.equal(doc.getElementById('errorBox').hasAttribute('hidden'), false);
  assert.equal(doc.getElementById('viewBar').hasAttribute('hidden'), true);
  assert.match(doc.getElementById('errorMsg').textContent, /링크/);
});

test('공유 초대장: 손상된 링크는 이유를 알려준다', () => {
  const { code } = shareOptions('party');
  const broken = code.slice(0, code.length - 10);
  const { doc } = viewBoot({
    href: 'https://heebumk.test/kr-money-tools/invite-maker/view.html?d=' + broken,
    search: '?d=' + broken
  });
  assert.equal(doc.getElementById('errorBox').hasAttribute('hidden'), false);
  assert.match(doc.getElementById('errorMsg').textContent, /손상|잘렸/);
});

test('공유 초대장: QR 패널은 버튼으로 열고 닫는다', () => {
  const { options } = shareOptions('popup');
  const { doc } = viewBoot(options);
  const panel = doc.getElementById('qrPanel');
  assert.equal(panel.hasAttribute('hidden'), true);
  doc.getElementById('btnQr').dispatch('click');
  assert.equal(panel.hasAttribute('hidden'), false);
  doc.getElementById('btnQr').dispatch('click');
  assert.equal(panel.hasAttribute('hidden'), true);
});

test('공유 초대장: 링크 복사·캘린더 저장·인쇄', () => {
  const { options } = shareOptions('seminar');
  const { doc, copied, downloads, blobs, printed } = viewBoot(options);
  doc.getElementById('btnCopyLink').dispatch('click');
  assert.equal(copied.length, 1);
  assert.match(copied[0], /view\.html\?d=IV1\./);

  doc.getElementById('btnIcs').dispatch('click');
  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /\.ics$/);
  assert.ok(blobs[blobs.length - 1].text.includes('SUMMARY:2027 부동산·세금 전망 세미나'));

  doc.getElementById('btnPrint').dispatch('click');
  assert.equal(printed(), 1);
});

test('공유 초대장: 날짜가 없는 초대장은 캘린더를 만들지 않는다', () => {
  const blank = global.Invite.blankState();
  blank.title = '날짜 없는 모임';
  const code = global.Invite.encodeInvite(blank);
  const { doc, downloads } = viewBoot({
    href: 'https://heebumk.test/kr-money-tools/invite-maker/view.html?d=' + code,
    search: '?d=' + code
  });
  doc.getElementById('btnIcs').dispatch('click');
  assert.equal(downloads.length, 0);
  assert.match(doc.getElementById('viewPolicy').textContent, /날짜가 없어/);
});

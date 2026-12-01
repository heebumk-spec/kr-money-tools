import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

/* 브라우저 없이 studio.js / landing.js를 실제로 실행하는 DOM 스텁.
   - studio.html의 id·data-group·data-download를 그대로 만들어 붙인다.
   - canvas는 core.js의 렌더 파이프라인을 그대로 태우는 스텁 ctx를 돌려준다. */

let REG = new Map();
const DOWNLOADS = [];

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

class El {
  constructor(tag, attrs = {}) {
    this.tagName = tag.toUpperCase();
    this.attrs = { ...attrs };
    this.children = [];
    this.parentNode = null;
    this.style = {};
    this.listeners = {};
    this.value = '';
    this.checked = false;
    this.hidden = false;
    this.className = attrs.class || '';
    this._text = '';
    this._html = '';
    this.width = 0;
    this.height = 0;
    this.downloads = [];
    this.id = attrs.id || '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(v) { this._html = String(v); }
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
  }
  getAttribute(key) { return Object.prototype.hasOwnProperty.call(this.attrs, key) ? this.attrs[key] : null; }
  removeAttribute(key) { delete this.attrs[key]; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  dispatch(type, extra = {}) {
    const event = { type, target: this, ...extra };
    let node = this;
    while (node) {
      (node.listeners[type] || []).forEach((fn) => fn(event));
      node = node.parentNode;
    }
    return event;
  }
  click() {
    if (this.tagName === 'A') {
      const record = { href: this.href, download: this.download };
      this.downloads.push(record);
      DOWNLOADS.push(record);
    }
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
  getContext() { return makeCtx().ctx; }
  toDataURL() { return 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUg=='; }
  set classListValue(v) { this.className = v; }
}

function matchOne(el, selector) {
  const sel = selector.trim();
  if (!sel) return false;
  if (sel.startsWith('#')) return el.id === sel.slice(1);
  if (sel.startsWith('.')) return String(el.className).split(/\s+/).includes(sel.slice(1));
  const m = /^([a-zA-Z]*)\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
  if (m) {
    const [, tag, attr, value] = m;
    if (tag && el.tagName !== tag.toUpperCase()) return false;
    if (!(attr in el.attrs)) return false;
    return value === undefined ? true : String(el.attrs[attr]) === value;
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

function makeCtx() {
  const calls = [];
  const state = { font: '10px sans-serif', fillStyle: '#000' };
  const ctx = {
    calls,
    get font() { return state.font; },
    set font(v) { state.font = v; },
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, textAlign: 'left',
    textBaseline: 'alphabetic', globalAlpha: 1, lineCap: 'butt', lineJoin: 'miter',
    save() {}, restore() {}, clearRect() {}, fillRect() {}, beginPath() {}, closePath() {},
    moveTo() {}, lineTo() {}, arcTo() {}, arc() {}, fill() {}, stroke() {},
    createLinearGradient() { return { addColorStop() {} }; },
    measureText(text) {
      const m = /(\d+(?:\.\d+)?)px/.exec(state.font);
      return { width: (text || '').length * (m ? Number(m[1]) : 10) * 0.9 };
    },
    fillText(text, x, y) { calls.push({ text, x, y }); }
  };
  return { ctx, calls };
}

function buildDocument(pages) {
  REG = new Map();
  const registry = REG;
  const body = new El('body');
  const doc = {
    readyState: 'complete',
    registry,
    body,
    fonts: { load: () => Promise.resolve(), addEventListener() {} },
    createElement(tag) { return new El(tag); },
    createTextNode(text) { return new El('#text', { text }); },
    getElementById(id) { return registry.get(id) || null; },
    querySelectorAll(selector) { return queryAll(body, selector); },
    querySelector(selector) { return queryAll(body, selector)[0] || null; },
    addEventListener() {},
    execCommand() { return true; }
  };
  doc.registry = registry;

  for (const { html, withValues } of pages) {
    // id가 붙은 입력·컨테이너 요소
    for (const m of html.matchAll(/<(input|textarea|select|canvas|div|p|section|span|article|button|h1|h2)\b([^>]*?)id="([^"]+)"([^>]*)>/g)) {
      const tag = m[1];
      const attrs = {};
      for (const a of (m[2] + ' ' + m[4]).matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
        if (a[1]) attrs[a[1]] = a[2] === undefined ? '' : a[2];
      }
      attrs.id = m[3];
      const el = new El(tag, attrs);
      if (withValues && tag === 'input' && attrs.type === 'checkbox') el.checked = false;
      body.appendChild(el);
    }
    // data-group / data-download만 있는 요소
    for (const m of html.matchAll(/data-group="([^"]+)"([^>]*)>/g)) {
      const el = new El('div', { 'data-group': m[1] });
      el.hidden = /hidden/.test(m[2]);
      body.appendChild(el);
    }
    for (const m of html.matchAll(/data-download="([^"]+)"([^>]*)>/g)) {
      body.appendChild(new El('button', { 'data-download': m[1], type: 'button' }));
    }
  }
  return doc;
}

function bootstrap(pages, scriptFiles) {
  const doc = buildDocument(pages.map((html) => ({ html, withValues: true })));
  global.document = doc;
  global.window = global;
  global.addEventListener = () => {};
  global.removeEventListener = () => {};
  global.location = { hash: '', search: '', origin: 'https://heebuk.test', pathname: '/card-maker/studio.html' };
  const store = new Map();
  global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear()
  };
  global.history = { replaceState() {} };
  // Node 21+ 에서 navigator는 getter-only 전역이라 defineProperty로 교체합니다
  Object.defineProperty(global, 'navigator', {
    value: { clipboard: { writeText: () => Promise.resolve() } },
    configurable: true,
    writable: true
  });
  global.confirm = () => true;
  const blobs = [];
  global.Blob = class {
    constructor(parts, opts) { this.parts = parts; this.opts = opts; blobs.push(this); this.size = parts.join('').length; }
  };
  global.URL.createObjectURL = () => 'blob:stub';
  global.URL.revokeObjectURL = () => {};

  delete require.cache[require.resolve('../assets/core.js')];
  require('../assets/core.js');
  for (const file of scriptFiles) {
    // eslint-disable-next-line no-new-func
    new Function(read(file))();
  }
  return { doc, store, blobs };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test('스튜디오: 부팅하면 폼이 채워지고 4장이 규격 크기로 그려진다', async () => {
  const { doc } = bootstrap([read('studio.html')], ['assets/studio.js']);
  await sleep(60);

  assert.equal(doc.getElementById('fTitle').value.startsWith('월세 세액공제'), true, '제목 기본값');
  assert.equal(doc.getElementById('fCta').value, '3초 만에 계산하기');
  assert.equal(doc.getElementById('fWatermark').checked, true);

  const sizes = { insta: [1080, 1080], thumb: [1280, 720], shop: [1000, 1000], og: [1200, 630] };
  for (const [slot, [w, h]] of Object.entries(sizes)) {
    const canvas = doc.getElementById('cv-' + slot);
    assert.equal(canvas.width, w, slot + ' width');
    assert.equal(canvas.height, h, slot + ' height');
    assert.equal(canvas.attrs['data-format'], slot);
    assert.equal(canvas.attrs['data-overflow'], '0', slot + ' 넘침 없음');
  }
  assert.match(doc.getElementById('status').textContent, /준비됨/);
});

test('스튜디오: 레이아웃·테마 버튼이 생성되고 클릭하면 입력 그룹이 바뀐다', async () => {
  const { doc } = bootstrap([read('studio.html')], ['assets/studio.js']);
  await sleep(40);
  const layouts = doc.querySelectorAll('button[data-layout]');
  const themes = doc.querySelectorAll('button[data-theme]');
  assert.equal(layouts.length, 4);
  assert.equal(themes.length, 6);

  const compareBtn = layouts.find((b) => b.getAttribute('data-layout') === 'compare');
  compareBtn.dispatch('click');
  await sleep(140);

  const groups = doc.querySelectorAll('[data-group]');
  const hiddenOf = (name) => groups.find((g) => g.getAttribute('data-group') === name).hidden;
  assert.equal(hiddenOf('compare'), false, '비교 입력 표시');
  assert.equal(hiddenOf('metric'), true, '숫자 입력 숨김');
  assert.equal(compareBtn.getAttribute('aria-pressed'), 'true');

  const emerald = themes.find((b) => b.getAttribute('data-theme') === 'emerald');
  emerald.dispatch('click');
  await sleep(140);
  assert.equal(emerald.getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('status').textContent.length > 0, true);
});

test('스튜디오: 문구를 고치면 카운터·미리보기가 따라온다', async () => {
  const { doc } = bootstrap([read('studio.html')], ['assets/studio.js']);
  await sleep(40);
  const title = doc.getElementById('fTitle');
  title.value = '새 제목입니다';
  title.dispatch('input');
  await sleep(150);
  assert.equal(doc.getElementById('cTitle').textContent, '7/60');
  assert.equal(doc.getElementById('cv-insta').attrs['data-overflow'], '0');

  const rating = doc.getElementById('fRating');
  rating.value = '99';
  rating.dispatch('input');
  await sleep(150);
  assert.equal(doc.getElementById('cv-insta').attrs['data-overflow'], '0', '범위 밖 별점도 안전');
});

test('스튜디오: 개별 PNG·전체 PNG·ZIP 저장이 파일명을 만든다', async () => {
  const { doc, blobs } = bootstrap([read('studio.html')], ['assets/studio.js']);
  await sleep(40);

  const btn = doc.querySelectorAll('[data-download]').find((b) => b.getAttribute('data-download') === 'thumb');
  btn.dispatch('click');
  const allDownloads = DOWNLOADS.splice(0, DOWNLOADS.length);
  assert.ok(allDownloads.some((d) => /\.png$/.test(d.download)), 'PNG 파일명');
  assert.ok(allDownloads[0].download.includes('썸네일') === false, '파일명은 제목+규격');
  assert.match(allDownloads[0].download, /-thumb\.png$/);

  doc.getElementById('btnAll').dispatch('click');
  await sleep(2300);

  doc.getElementById('btnZip').dispatch('click');
  assert.equal(blobs.length, 1, 'ZIP Blob 생성');
  assert.equal(blobs[0].opts.type, 'application/zip');
  const zipBytes = blobs[0].parts[0];
  assert.ok(zipBytes.length > 100, 'ZIP 바이트');
  assert.equal(String.fromCharCode(zipBytes[0], zipBytes[1]), 'PK');
});

test('스튜디오: 공유 링크·되돌리기가 동작한다', async () => {
  const { doc } = bootstrap([read('studio.html')], ['assets/studio.js']);
  await sleep(40);
  doc.getElementById('btnShare').dispatch('click');
  await sleep(20);
  assert.match(doc.getElementById('status').textContent, /공유 링크/);

  const reset = doc.getElementById('btnReset');
  reset.dispatch('click');
  await sleep(30);
  assert.equal(doc.getElementById('fTitle').value, '월세 세액공제, 이번 달에 챙기세요');
});

test('랜딩: 예시 카드 4종·테마 칩·팔레트가 그려진다', async () => {
  const { doc } = bootstrap([read('index.html')], ['assets/landing.js']);
  await sleep(60);
  for (const id of ['heroSample', 'sampleInsta', 'sampleThumb', 'sampleShop', 'sampleOg']) {
    const canvas = doc.getElementById(id);
    assert.ok(canvas.width > 0 && canvas.height > 0, id + ' 그려짐');
  }
  assert.equal(doc.getElementById('heroThemes').children.length, 6, '테마 칩 6개');
  const layoutCards = doc.getElementById('layoutSamples').children;
  assert.equal(layoutCards.length, 4, '레이아웃 카드 4개');
  for (const card of layoutCards) {
    const canvas = card.children.find((c) => c.tagName === 'CANVAS');
    assert.ok(canvas && canvas.width > 0, '레이아웃 카드 캔버스');
  }
  assert.equal(doc.getElementById('paletteList').children.length, 6, '팔레트 6개');

  const chips = doc.getElementById('heroThemes').children;
  const before = doc.getElementById('heroSample').attrs['data-format'] || 'none';
  chips[3].dispatch('click');
  await sleep(20);
  assert.equal(chips[3].getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('heroSample').width > 0, true, '테마 변경 후에도 그려짐');
  assert.ok(before);
});

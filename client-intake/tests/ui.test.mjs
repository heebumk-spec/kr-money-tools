import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/* 브라우저 없이 studio.js / fill.js / landing.js를 실제로 실행하는 DOM 스텁.
   페이지 HTML의 id·class·속성을 그대로 만들어 붙이고, 이벤트는 실제처럼 위로 버블링한다. */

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
    this._text = '';
    this._html = '';
    this.width = 0;
    this.height = 0;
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
    if (this.tagName === 'A') {
      const record = { href: this.href, download: this.download };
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

const TAGS = 'input|textarea|select|canvas|div|p|section|span|article|button|h1|h2|h3|h4|pre|i|b|strong|label|a|main|header|footer|nav|ul|li|details|summary|table|thead|tbody|tr|th|td|form';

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
  const href = options.href || 'https://heebumk.test/kr-money-tools/client-intake/studio.html';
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
  require('../assets/core.js');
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

function makeForm() {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();
  doc.getElementById('fDue').value = '2026-12-10';
  doc.getElementById('fDue').dispatch('change');
  const token = JD.extractToken(doc.getElementById('linkOut').value);
  return { JD, form: JD.decodeForm(token), token };
}

function byId(doc, id) {
  return doc.querySelectorAll('[data-id]').find((el) =>
    (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.getAttribute('data-id') === id);
}

/* ------------------------------------------------------------------ 스튜디오 */

test('스튜디오: 부팅하면 프리셋 4개·항목 7개·수집 링크가 만들어진다', () => {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();

  assert.equal(doc.querySelectorAll('button[data-preset]').length, 4);
  assert.equal(doc.querySelectorAll('.item-row').length, 7);
  assert.equal(doc.getElementById('fTitle').value, '홈페이지 제작 자료 요청');
  assert.equal(doc.getElementById('fStudio').value, '', '보내는 곳은 비워 두고 직접 적게 한다');
  assert.equal(doc.getElementById('cTitle').textContent, '13/80');

  const url = doc.getElementById('linkOut').value;
  assert.match(url, /^https:\/\/heebumk\.test\/kr-money-tools\/client-intake\/fill\.html#d=/);
  const form = JD.decodeForm(JD.extractToken(url));
  assert.equal(form.title, '홈페이지 제작 자료 요청');
  assert.equal(form.items.length, 7);
  assert.equal(form.items[0].label, '로고 파일');
  assert.equal(form.items[0].required, true);

  assert.match(doc.getElementById('linkMeta').textContent, /항목 7개 · 필수 4개/);
  assert.match(doc.getElementById('msgPreview').textContent, /^\[자료담\]/);
  assert.equal(doc.getElementById('btnPreview').getAttribute('href'), url);
});

test('스튜디오: 프리셋을 바꾸면 항목·제목·링크가 함께 바뀐다', () => {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();
  const tax = doc.querySelectorAll('button[data-preset]').find((b) => b.getAttribute('data-preset') === 'tax');
  tax.dispatch('click');

  assert.equal(tax.getAttribute('aria-pressed'), 'true');
  assert.equal(doc.getElementById('fTitle').value, '종합소득세 신고 자료 요청');
  assert.equal(doc.querySelectorAll('.item-row').length, 7);
  const form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.title, '종합소득세 신고 자료 요청');
  assert.ok(form.items.some((it) => it.label === '사업자등록증 사본'));
  assert.equal(form.items.find((it) => it.label === '홈택스 조회 가능 여부').hint.includes('비밀번호'), true);
});

test('스튜디오: 항목 추가·이름·필수·순서·삭제가 링크에 반영된다', () => {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();

  doc.getElementById('btnAddItem').dispatch('click');
  assert.equal(doc.querySelectorAll('.item-row').length, 8);

  const labels = doc.querySelectorAll('input[data-act="label"]');
  labels[7].value = '추가 항목';
  labels[7].dispatch('input');
  const reqs = doc.querySelectorAll('input[data-act="req"]');
  reqs[7].checked = true;
  reqs[7].dispatch('change');

  let form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.items.length, 8);
  assert.equal(form.items[7].label, '추가 항목');
  assert.equal(form.items[7].required, true);

  const hints = doc.querySelectorAll('input[data-act="hint"]');
  hints[7].value = '예: 파일명만';
  hints[7].dispatch('input');
  form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.items[7].hint, '예: 파일명만');

  const kinds = doc.querySelectorAll('select[data-act="kind"]');
  kinds[7].value = 'long';
  kinds[7].dispatch('change');
  form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.items[7].kind, 'long');

  doc.querySelectorAll('button[data-act="down"]')[0].dispatch('click');
  form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.items[0].label, '회사·서비스 소개글');
  assert.equal(form.items[1].label, '로고 파일');

  doc.querySelectorAll('button[data-act="del"]')[0].dispatch('click');
  assert.equal(doc.querySelectorAll('.item-row').length, 7);
  form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  assert.equal(form.items[0].label, '로고 파일');
});

test('스튜디오: 무료 한도 10개에서 추가가 막힌다', () => {
  const { doc } = studioBoot();
  for (let i = 0; i < 3; i++) doc.getElementById('btnAddItem').dispatch('click');
  assert.equal(doc.querySelectorAll('.item-row').length, 10);
  assert.equal(doc.getElementById('btnAddItem').disabled, true);
  assert.match(doc.getElementById('freeLimitNote').textContent, /한도\(10개\)/);

  doc.getElementById('btnAddItem').dispatch('click');
  assert.equal(doc.querySelectorAll('.item-row').length, 10, '더 늘지 않는다');
  assert.match(doc.getElementById('status').textContent, /무료 플랜은 항목 10개까지/);
});

test('스튜디오: 이름을 비운 항목은 링크에서 빠지고 경고가 뜬다', () => {
  const { doc } = studioBoot();
  doc.getElementById('btnAddItem').dispatch('click');
  assert.match(doc.getElementById('status').textContent, /이름이 빈 항목 1개/);
  assert.match(doc.getElementById('linkMeta').textContent, /항목 7개/);
});

test('스튜디오: 링크·카톡·메일 문구 복사', async () => {
  const { doc, copied } = studioBoot();
  const url = doc.getElementById('linkOut').value;

  doc.getElementById('btnCopyLink').dispatch('click');
  await tick();
  assert.equal(copied[0], url);

  doc.getElementById('btnCopyKakao').dispatch('click');
  await tick();
  assert.match(copied[1], /^\[자료담\] 홈페이지 제작 자료 요청/);
  assert.ok(copied[1].includes(url));
  assert.match(doc.getElementById('status').textContent, /카톡 문구를 복사/);

  doc.getElementById('btnCopyMail').dispatch('click');
  await tick();
  assert.match(copied[2], /^제목: \[홈페이지 제작 자료 요청\]/);
});

test('스튜디오: 받은 코드를 표로 그리고 필수 누락을 표시한다', () => {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();
  const form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  const code = JD.makePackage(form, {
    [form.items[0].id]: 'logo_final.ai (카톡 전송)',
    [form.items[1].id]: '동네 카페 예약 서비스입니다.'
  }, { consent: true, name: '김민수', contact: '카톡 minsu', submittedAt: '2026-12-01T11:12:00.000Z' });

  doc.getElementById('inboxInput').value = code;
  doc.getElementById('btnLoadInbox').dispatch('click');

  const html = doc.getElementById('inboxResult').innerHTML;
  assert.match(html, /class="doc"/);
  assert.match(html, /김민수/);
  assert.match(html, /카톡 minsu/);
  assert.match(html, /logo_final\.ai/);
  assert.match(html, /2026-12-01 20:12/);
  assert.match(html, /필수 2\/4/);
  assert.match(html, /data-missing="1"/);
  assert.match(html, /아직 받지 못한 필수 항목 2개/);
  assert.match(doc.getElementById('inboxStatus').textContent, /불러왔습니다 · 필수 2\/4/);
  assert.equal(doc.getElementById('inboxStatus').getAttribute('data-kind'), 'warn');
});

test('스튜디오: 제출 코드에 섞인 HTML은 이스케이프된다', () => {
  const JD = require('../assets/core.js');
  const { doc } = studioBoot();
  const evil = '<img src=x onerror="alert(1)">';
  const form = JD.normalizeForm({
    title: '<script>alert(1)</script>',
    items: [{ id: 'a', label: evil, required: true }, { id: 'b', label: '정상', required: false }]
  });
  const code = JD.makePackage(form, { a: '<b>값</b>', b: '' }, { consent: true, name: '<i>이름</i>' });
  doc.getElementById('inboxInput').value = code;
  doc.getElementById('btnLoadInbox').dispatch('click');

  const html = doc.getElementById('inboxResult').innerHTML;
  assert.equal(html.includes('<img'), false, 'img 태그 실행 불가');
  assert.equal(html.includes('<script'), false, 'script 태그 실행 불가');
  assert.match(html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.match(html, /&lt;b&gt;값&lt;\/b&gt;/);
});

test('스튜디오: 잘못된 코드는 이유를 알려 주고 표를 그리지 않는다', () => {
  const { doc } = studioBoot();
  doc.getElementById('inboxInput').value = '안녕하세요 코드입니다';
  doc.getElementById('btnLoadInbox').dispatch('click');
  assert.equal(doc.getElementById('inboxStatus').getAttribute('data-kind'), 'error');
  assert.match(doc.getElementById('inboxStatus').textContent, /읽지 못했습니다/);
  assert.equal(doc.getElementById('inboxResult').innerHTML, '');
});

test('스튜디오: Markdown 저장·인쇄·비우기', async () => {
  const JD = require('../assets/core.js');
  const { doc, downloads, blobs, printed } = studioBoot();
  const form = JD.decodeForm(JD.extractToken(doc.getElementById('linkOut').value));
  const code = JD.makePackage(form, { [form.items[0].id]: 'logo.ai' }, { consent: true, name: '김민수' });

  doc.getElementById('btnInboxPrint').dispatch('click');
  assert.equal(printed(), 0, '자료 없이 인쇄하지 않는다');

  doc.getElementById('inboxInput').value = code;
  doc.getElementById('btnLoadInbox').dispatch('click');
  doc.getElementById('btnInboxPrint').dispatch('click');
  assert.equal(printed(), 1);

  doc.getElementById('btnInboxMd').dispatch('click');
  await tick();
  const md = downloads[downloads.length - 1];
  assert.match(md.download, /\.md$/);
  assert.ok(md.download.includes('홈페이지'));
  assert.match(blobs[blobs.length - 1].text, /\| # \| 항목 \| 구분 \| 상태 \| 내용 \|/);
  assert.equal(blobs[blobs.length - 1].type.startsWith('text/markdown'), true);

  doc.getElementById('btnInboxReset').dispatch('click');
  assert.equal(doc.getElementById('inboxStatus').textContent, '');
  assert.equal(doc.getElementById('inboxResult').children.length, 1);
  assert.equal(doc.getElementById('inboxResult').children[0].className, 'doc__empty');
});

test('스튜디오: 새로고침해도 작성 중인 요청서가 남는다', () => {
  const store = new Map();
  const first = studioBoot({ store });
  first.doc.getElementById('fTitle').value = '저장된 제목';
  first.doc.getElementById('fTitle').dispatch('input');
  first.doc.getElementById('btnAddItem').dispatch('click');
  const added = first.doc.querySelectorAll('input[data-act="label"]')[7];
  added.value = '마지막 항목';
  added.dispatch('input');

  const second = studioBoot({ store });
  assert.equal(second.doc.getElementById('fTitle').value, '저장된 제목');
  assert.equal(second.doc.querySelectorAll('.item-row').length, 8);
  assert.equal(second.doc.querySelectorAll('input[data-act="label"]')[7].value, '마지막 항목');
  assert.match(second.doc.getElementById('linkOut').value, /#d=/);
});

test('스튜디오: #p= 프리셋 주소로 바로 열 수 있다', () => {
  const { doc } = studioBoot({ hash: '#p=consult' });
  assert.equal(doc.getElementById('fTitle').value, '상담 신청 자료 요청');
  assert.equal(doc.querySelectorAll('.item-row').length, 7);
  const pressed = doc.querySelectorAll('button[data-preset]').filter((b) => b.getAttribute('aria-pressed') === 'true');
  assert.equal(pressed.length, 1);
  assert.equal(pressed[0].getAttribute('data-preset'), 'consult');
});

/* ------------------------------------------------------------------ 작성 화면 */

function fillBoot(token, options = {}) {
  return bootstrap(read('fill.html'), ['assets/fill.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/client-intake/fill.html' + (token ? '#d=' + token : ''),
    hash: token ? '#d=' + token : ''
  }, options));
}

function fillInputs(doc) {
  return doc.querySelectorAll('[data-id]').filter((el) => el.tagName === 'INPUT' || el.tagName === 'TEXTAREA');
}

test('작성 화면: 링크의 항목이 그려지고 진행률이 0%에서 시작한다', () => {
  const { JD, token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc } = fillBoot(token);

  assert.equal(doc.getElementById('loadError').hidden, true);
  assert.equal(doc.getElementById('fillWrap').hidden, false);
  assert.equal(doc.getElementById('resultCard').hidden, true);
  assert.equal(doc.getElementById('fTitle').textContent, '홈페이지 제작 자료 요청');
  assert.equal(doc.getElementById('fStudio').textContent, '담당자');
  assert.equal(doc.getElementById('itemList').children.length, form.items.length);
  assert.equal(doc.getElementById('progressPct').textContent, '0%');
  assert.match(doc.getElementById('progressText').textContent, /^필수 0\/4 · 전체 0\/7$/);
  assert.equal(doc.getElementById('progressBar').getAttribute('aria-valuenow'), '0');
  assert.match(doc.getElementById('fChips').textContent, /마감 2026-12-10/);
  assert.equal(fillInputs(doc).length, form.items.filter((it) => it.label).length);
});

test('작성 화면: 입력하면 진행률과 카드 상태가 따라온다', () => {
  const { JD, token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc } = fillBoot(token);
  const input = byId(doc, form.items[0].id);

  input.value = 'logo_final.ai';
  input.dispatch('input');

  assert.equal(doc.getElementById('progressPct').textContent, '14%');
  assert.match(doc.getElementById('progressText').textContent, /필수 1\/4 · 전체 1\/7/);
  assert.equal(doc.getElementById('progressBar').getAttribute('aria-valuenow'), '14');
});

test('작성 화면: 필수·동의가 비면 제출을 막고 이유를 보여 준다', () => {
  const { doc } = fillBoot(makeForm().token);
  doc.getElementById('btnSubmit').dispatch('click');

  assert.equal(doc.getElementById('resultCard').hidden, true);
  assert.match(doc.getElementById('errors').className, /is-open/);
  assert.match(doc.getElementById('errors').innerHTML, /필수 항목 4개가 비어 있습니다/);
  assert.match(doc.getElementById('errors').innerHTML, /작성자 이름을 적어 주세요/);
  assert.match(doc.getElementById('errors').innerHTML, /자료 전달 동의에 체크/);

  const cards = doc.getElementById('itemList').children;
  assert.equal(cards[0].getAttribute('data-missing'), '1');
  assert.equal(cards[3].getAttribute('data-missing'), '0', '선택 항목은 표시하지 않는다');
});

test('작성 화면: 필수를 채우고 동의하면 JD1 코드가 나온다', async () => {
  const JD = require('../assets/core.js');
  const { token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc } = fillBoot(token);

  for (const item of form.items) {
    const el = byId(doc, item.id);
    el.value = '답변: ' + item.label;
    el.dispatch('input');
  }
  doc.getElementById('whoName').value = '김민수';
  doc.getElementById('whoContact').value = '카톡 minsu';
  doc.getElementById('consent').checked = true;
  doc.getElementById('consent').dispatch('change');

  assert.equal(doc.getElementById('progressPct').textContent, '100%');
  doc.getElementById('btnSubmit').dispatch('click');

  assert.equal(doc.getElementById('fillWrap').hidden, true);
  assert.equal(doc.getElementById('resultCard').hidden, false);
  assert.equal(doc.getElementById('errors').className, 'errors');

  const code = doc.getElementById('resultCode').value;
  assert.match(code, /^JD1\./);
  const pkg = JD.parsePackage(code);
  assert.equal(pkg.consent, true);
  assert.equal(pkg.who.name, '김민수');
  assert.equal(pkg.form.items.length, 7);
  assert.equal(pkg.state.percent, 100);
  assert.match(doc.getElementById('resultStats').textContent, /필수 4\/4 완료/);

  doc.getElementById('btnCopyCode').dispatch('click');
  await tick();
  assert.equal(doc.getElementById('resultStatus').textContent.includes('복사'), true);
});

test('작성 화면: 선택 항목이 비어 있어도 필수만 채우면 제출된다', () => {
  const JD = require('../assets/core.js');
  const { token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc } = fillBoot(token);

  for (const item of form.items.filter((it) => it.required)) {
    const el = byId(doc, item.id);
    el.value = '필수 답변';
    el.dispatch('input');
  }
  doc.getElementById('whoName').value = '김민수';
  doc.getElementById('consent').checked = true;
  doc.getElementById('btnSubmit').dispatch('click');

  assert.equal(doc.getElementById('resultCard').hidden, false);
  const pkg = JD.parsePackage(doc.getElementById('resultCode').value);
  assert.equal(pkg.state.complete, true);
  assert.equal(pkg.state.filledCount, 4);
  assert.equal(pkg.state.total, 7);
});

test('작성 화면: JSON·텍스트 파일 저장과 요약 복사', async () => {
  const JD = require('../assets/core.js');
  const { token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc, downloads, blobs, copied } = fillBoot(token);

  for (const item of form.items) {
    const el = byId(doc, item.id);
    el.value = '값';
    el.dispatch('input');
  }
  doc.getElementById('whoName').value = '김민수';
  doc.getElementById('consent').checked = true;
  doc.getElementById('btnSubmit').dispatch('click');
  const code = doc.getElementById('resultCode').value;

  doc.getElementById('btnDownloadJson').dispatch('click');
  await tick();
  const json = downloads[downloads.length - 1];
  assert.match(json.download, /\.json$/);
  const parsed = JSON.parse(blobs[blobs.length - 1].text);
  assert.equal(parsed.v, 1);
  assert.equal(parsed.form.items.length, 7);

  doc.getElementById('btnDownloadText').dispatch('click');
  await tick();
  assert.match(downloads[downloads.length - 1].download, /\.txt$/);
  assert.ok(blobs[blobs.length - 1].text.includes(code));

  doc.getElementById('btnCopySummary').dispatch('click');
  await tick();
  assert.match(copied[copied.length - 1], /^\[자료담\]/);
  assert.ok(copied[copied.length - 1].includes(code));
});

test('작성 화면: 내용 수정으로 돌아가면 입력이 남아 있다', () => {
  const JD = require('../assets/core.js');
  const { token } = makeForm();
  const form = JD.decodeForm(token);
  const { doc } = fillBoot(token);

  for (const item of form.items) {
    const el = byId(doc, item.id);
    el.value = '값 ' + item.id;
    el.dispatch('input');
  }
  doc.getElementById('whoName').value = '김민수';
  doc.getElementById('consent').checked = true;
  doc.getElementById('btnSubmit').dispatch('click');
  doc.getElementById('btnEdit').dispatch('click');

  assert.equal(doc.getElementById('fillWrap').hidden, false);
  assert.equal(doc.getElementById('resultCard').hidden, true);
  assert.equal(doc.getElementById('progressPct').textContent, '100%');
});

test('작성 화면: 같은 링크를 다시 열면 작성 중이던 답이 살아 있다', () => {
  const store = new Map();
  const { token } = makeForm();
  const JD = require('../assets/core.js');
  const form = JD.decodeForm(token);

  const first = fillBoot(token, { store });
  const el = byId(first.doc, form.items[1].id);
  el.value = '임시 저장한 소개글';
  el.dispatch('input');
  first.doc.getElementById('whoName').value = '이서연';
  first.doc.getElementById('whoName').dispatch('input');

  const second = fillBoot(token, { store });
  const again = byId(second.doc, form.items[1].id);
  assert.equal(again.value, '임시 저장한 소개글');
  assert.equal(second.doc.getElementById('whoName').value, '이서연');
  assert.equal(second.doc.getElementById('progressPct').textContent, '14%');
});

test('작성 화면: 깨진 링크는 안내만 보여 준다', () => {
  const { doc } = fillBoot('broken-token');
  assert.equal(doc.getElementById('loadError').hidden, false);
  assert.equal(doc.getElementById('fillWrap').hidden, true);
  assert.equal(doc.getElementById('resultCard').hidden, true);
});

test('작성 화면: 링크 없이 열면 안내만 보여 준다', () => {
  const { doc } = bootstrap(read('fill.html'), ['assets/fill.js'], {
    href: 'https://heebumk.test/kr-money-tools/client-intake/fill.html'
  });
  assert.equal(doc.getElementById('loadError').hidden, false);
});

/* ------------------------------------------------------------------ 랜딩 */

test('랜딩: 프리셋 카드 4개가 항목·필수·시작 링크와 함께 그려진다', () => {
  const { doc } = bootstrap(read('index.html'), ['assets/landing.js'], {
    href: 'https://heebumk.test/kr-money-tools/client-intake/'
  });
  const cards = doc.getElementById('presetList').children;
  assert.equal(cards.length, 4);
  const ids = cards.map((c) => c.getAttribute('data-preset'));
  assert.deepEqual(ids, ['web', 'video', 'tax', 'consult']);

  for (const card of cards) {
    const id = card.getAttribute('data-preset');
    const link = card.querySelector('a');
    assert.equal(link.getAttribute('href'), 'studio.html#p=' + id);
    assert.ok(card.querySelectorAll('li').length >= 5, id + ' 항목 목록');
    assert.match(card.textContent, /항목 \d+개 · 필수 \d+개/);
  }
  const required = cards[2].querySelectorAll('li[data-req="1"]');
  assert.ok(required.length >= 2, '세무 프리셋 필수 표시');
});

test('랜딩: 예시 채우기·되돌리기', () => {
  const { doc } = bootstrap(read('index.html'), ['assets/landing.js'], {
    href: 'https://heebumk.test/kr-money-tools/client-intake/'
  });
  assert.equal(doc.getElementById('demoList').children.length, 4);
  assert.equal(doc.getElementById('demoBar').style.width, '50%');
  assert.match(doc.getElementById('demoCode').textContent, /50%/);

  doc.getElementById('demoFill').dispatch('click');
  assert.equal(doc.getElementById('demoBar').style.width, '100%');
  assert.match(doc.getElementById('demoCode').textContent, /^JD1\./);
  assert.equal(doc.querySelectorAll('.mock__item').filter((el) => el.getAttribute('data-done') === '1').length, 4);

  doc.getElementById('demoReset').dispatch('click');
  assert.equal(doc.getElementById('demoBar').style.width, '50%');
  assert.equal(doc.querySelectorAll('.mock__item').filter((el) => el.getAttribute('data-done') === '1').length, 2);
});

test('랜딩: 프로 CTA는 크몽 주문 링크로 나간다', () => {
  const { doc } = bootstrap(read('index.html'), ['assets/landing.js'], {
    href: 'https://heebumk.test/kr-money-tools/client-intake/'
  });
  assert.equal(doc.getElementById('proWaitBtn'), null, '준비 중 버튼 없음');
  const links = doc.querySelectorAll('a').filter((a) => a.getAttribute('href') === 'https://kmong.com/gig/887264');
  assert.equal(links.length, 1, '크몽 주문 링크');
  const link = doc.getElementById('kmongCta');
  assert.ok(link, '크몽 주문 링크');
  assert.equal(link.tagName, 'A');
  assert.equal(link.getAttribute('href'), 'https://kmong.com/gig/887264');
  assert.equal(link.getAttribute('target'), '_blank');
  assert.match(link.getAttribute('rel'), /noopener/);
});

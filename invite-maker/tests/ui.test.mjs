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
/* --------------------------------------------------------------- 스튜디오 */

function studioBoot(options = {}) {
  return bootstrap(read('studio.html'), ['assets/studio.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/invite-maker/studio.html'
  }, options));
}

function landingBoot(options = {}) {
  return bootstrap(read('index.html'), ['assets/landing.js'], Object.assign({
    href: 'https://heebumk.test/kr-money-tools/invite-maker/'
  }, options));
}

const stageOf = (doc) => doc.getElementById('previewStage').innerHTML;
const input = (doc, id, value) => {
  const el = doc.getElementById(id);
  el.value = value;
  el.dispatch('input');
  el.dispatch('change');
  return el;
};
const click = (doc, id) => doc.getElementById(id).dispatch('click');
const pressed = (doc, sel) => doc.querySelectorAll(sel).filter((el) => el.getAttribute('aria-pressed') === 'true').map((el) => el.id);
const decoded = (doc) => {
  const href = doc.getElementById('shareLink').value;
  const code = href.split('d=')[1];
  return { href, code, out: global.Invite.decodeInvite(code) };
};

test('스튜디오: 부팅하면 팝업 예시·미리보기·공유 링크·QR이 만들어진다', () => {
  const { doc, copied } = studioBoot();
  const stage = stageOf(doc);
  assert.match(stage, /inv--kind-popup/);
  assert.match(stage, /inv--th-cream/);
  assert.match(stage, /무드 팝업 스토어 오픈/);
  assert.match(stage, /D-3|D-DAY|진행 중|종료/);
  assert.equal(doc.getElementById('previewKind').textContent, '팝업스토어');
  assert.equal(doc.getElementById('previewTheme').textContent, '에디토리얼 크림');
  assert.equal(doc.getElementById('fTitle').value, '무드 팝업 스토어 오픈');
  assert.equal(doc.getElementById('fStartDate').value, '2026-12-05');
  assert.match(doc.getElementById('shareLink').value, /^https:\/\/heebumk\.test\/kr-money-tools\/invite-maker\/view\.html\?d=IV1\./);
  assert.match(doc.getElementById('linkLen').textContent, /^\d+자$/);
  assert.match(doc.getElementById('qrBox').innerHTML, /<svg/);
  assert.match(doc.getElementById('cardCss').textContent, /\.inv\{/);
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장/);
  assert.match(doc.getElementById('status').textContent, /공유할 준비가 됐습니다/);
  assert.equal(copied.length, 0);
});

test('스튜디오: 제목을 고치면 미리보기와 공유 링크가 함께 바뀐다', () => {
  const { doc } = studioBoot();
  const before = decoded(doc).code;
  input(doc, 'fTitle', '크리스마스 마켓 오픈');
  const after = decoded(doc);
  assert.equal(after.out.ok, true);
  assert.equal(after.out.state.title, '크리스마스 마켓 오픈');
  assert.notEqual(after.code, before);
  assert.match(stageOf(doc), /크리스마스 마켓 오픈/);
});

test('스튜디오: 종류를 바꾸면 예시를 불러오고, 고친 뒤에는 내용을 지킨다', () => {
  const { doc } = studioBoot();
  click(doc, 'kindClass');
  assert.equal(doc.getElementById('fTitle').value, '원데이 도자기 클래스');
  assert.equal(doc.getElementById('previewKind').textContent, '원데이 클래스');
  assert.match(stageOf(doc), /inv--kind-class/);
  assert.match(stageOf(doc), /준비물 &amp; 커리큘럼|준비물 & 커리큘럼/);
  assert.ok(pressed(doc, '[data-kind]').includes('kindClass'));

  input(doc, 'fTitle', '내가 만든 클래스');
  click(doc, 'kindSeminar');
  assert.equal(doc.getElementById('fTitle').value, '내가 만든 클래스', '내용은 유지');
  assert.match(stageOf(doc), /inv--kind-seminar/);
  assert.match(doc.getElementById('status').textContent, /내용은 그대로/);
});

test('스튜디오: 테마를 고르면 카드 클래스가 바뀐다', () => {
  const { doc } = studioBoot();
  click(doc, 'themeDark');
  assert.match(stageOf(doc), /inv--th-dark/);
  assert.equal(doc.getElementById('previewTheme').textContent, '모던 다크');
  assert.ok(pressed(doc, '[data-theme]').includes('themeDark'));
  click(doc, 'themeSky');
  assert.match(stageOf(doc), /inv--th-sky/);
});

test('스튜디오: 예시로 채우기·새로 만들기', () => {
  const { doc } = studioBoot();
  input(doc, 'fTitle', '임시 제목');
  click(doc, 'btnSample');
  assert.equal(doc.getElementById('fTitle').value, '무드 팝업 스토어 오픈');
  click(doc, 'btnNew');
  assert.equal(doc.getElementById('fTitle').value, '무드 팝업 스토어 오픈');
  assert.match(doc.getElementById('status').textContent, /새 초대장/);
});

test('스튜디오: 날짜·시간·장소 입력이 카드에 반영된다', () => {
  const { doc } = bootWithBlank();
  input(doc, 'fTitle', '테스트 모임');
  input(doc, 'fStartDate', '2027-01-09');
  input(doc, 'fStartTime', '19:00');
  input(doc, 'fEndDate', '2027-01-09');
  input(doc, 'fEndTime', '21:00');
  input(doc, 'fVenue', '테스트 홀');
  input(doc, 'fAddress', '서울 중구 세종대로 1');
  const stage = stageOf(doc);
  assert.match(stage, /2027\. 1\. 9\. \(토\) · 19:00–21:00/);
  assert.match(stage, /테스트 홀/);
  assert.match(stage, /서울 중구 세종대로 1/);
  assert.equal(doc.getElementById('previewDday').textContent, global.Invite.ddayOf(global.Invite.normalizeState({ startDate: '2027-01-09', endDate: '2027-01-09', title: 'x' })).label);
});

function bootWithBlank() {
  const I = global.Invite;
  const blank = I.blankState();
  blank.title = '';
  return studioBoot({ store: new Map([['inv:state.v1', JSON.stringify(blank)]]) });
}

test('스튜디오: 항목 4줄·계좌·드레스코드가 카드에 들어간다', () => {
  const { doc } = studioBoot();
  click(doc, 'kindParty');
  input(doc, 'itemText1', '첫 번째 순서');
  input(doc, 'fBank', '신한은행');
  input(doc, 'fAccount', '110-123-456789');
  input(doc, 'fHolder', '김초대');
  const stage = stageOf(doc);
  assert.match(stage, /첫 번째 순서/);
  assert.match(stage, /신한은행 110-123-456789/);
  assert.match(stage, /김초대/);
  assert.match(stage, /data-copy="account"/);
});

test('스튜디오: 공유 링크 복사는 클립보드에 전체 URL을 넣는다', () => {
  const { doc, copied } = studioBoot();
  click(doc, 'btnCopyLink');
  assert.equal(copied.length, 1);
  assert.match(copied[0], /^https:\/\/heebumk\.test\/kr-money-tools\/invite-maker\/view\.html\?d=IV1\./);
  assert.match(doc.getElementById('status').textContent, /복사/);
});

test('스튜디오: 캘린더(.ics)와 단독 HTML을 내려받는다', async () => {
  const { doc, downloads, blobs } = studioBoot();
  click(doc, 'btnIcs');
  assert.equal(downloads.length, 1);
  assert.match(downloads[0].download, /^초대한장_.*\.ics$/);
  assert.ok(blobs[blobs.length - 1].text.startsWith('BEGIN:VCALENDAR'));

  click(doc, 'btnHtml');
  assert.equal(downloads.length, 2);
  assert.match(downloads[1].download, /\.html$/);
  const html = blobs[blobs.length - 1].text;
  assert.ok(html.startsWith('<!DOCTYPE html>'));
  assert.match(html, /무드 팝업 스토어 오픈/);
  assert.match(html, /data:text\/calendar/);
});

test('스튜디오: 인쇄 버튼은 window.print를 부른다', () => {
  const { doc, printed } = studioBoot();
  click(doc, 'btnPrint');
  assert.equal(printed(), 1);
});

test('스튜디오: 자동 저장과 복원', async () => {
  const { doc, store } = studioBoot();
  input(doc, 'fTitle', '저장되는 제목');
  await tick(600);
  assert.ok(store.has('inv:state.v1'));
  assert.match(store.get('inv:state.v1'), /저장되는 제목/);
  assert.match(doc.getElementById('saveStatus').textContent, /자동 저장됨/);

  const saved = { ...JSON.parse(store.get('inv:state.v1')) };
  const again = studioBoot({ store: new Map([['inv:state.v1', JSON.stringify(saved)]]) });
  assert.equal(again.doc.getElementById('fTitle').value, '저장되는 제목');
  assert.match(stageOf(again.doc), /저장되는 제목/);
});

test('스튜디오: 검증 오류가 목록과 상태줄에 나온다', () => {
  const { doc } = bootWithBlank();
  assert.match(doc.getElementById('warnList').innerHTML, /data-level="error"/);
  assert.match(doc.getElementById('warnList').innerHTML, /초대장 제목을 입력하세요/);
  assert.equal(doc.getElementById('status').getAttribute('data-kind'), 'error');
  assert.match(doc.getElementById('warnCount').textContent, /\d+개/);

  input(doc, 'fTitle', '제목 채움');
  input(doc, 'fStartDate', '2027-02-20');
  input(doc, 'fEndDate', '2027-02-10');
  assert.match(doc.getElementById('warnList').innerHTML, /종료일이 시작일보다 빠릅니다/);
});

test('스튜디오: 위험한 링크는 오류로 잡는다', () => {
  const { doc } = studioBoot();
  input(doc, 'fReserveUrl', 'javascript:alert(1)');
  assert.match(doc.getElementById('warnList').innerHTML, /http:\/\/ 또는 https:\/\//);
  assert.equal(stageOf(doc).includes('javascript:'), false);
});

test('스튜디오: ?d= 링크로 들어오면 그 초대장을 불러온다', () => {
  const I = global.Invite;
  const shared = I.presetState('seminar');
  shared.title = '공유된 세미나';
  const code = I.encodeInvite(shared);
  const { doc } = studioBoot({ search: '?d=' + code });
  assert.equal(doc.getElementById('fTitle').value, '공유된 세미나');
  assert.match(stageOf(doc), /공유된 세미나/);
  assert.match(doc.getElementById('status').textContent, /공유 링크의 초대장/);
});

/* ------------------------------------------------------------------ 랜딩 */

test('랜딩: 데모 카드·탭·테마·샘플 링크가 그려진다', () => {
  const { doc } = landingBoot();
  const stage = doc.getElementById('demoStage').innerHTML;
  assert.match(stage, /inv--kind-popup/);
  assert.match(stage, /무드 팝업 스토어 오픈/);
  assert.match(stage, /<svg/);
  assert.match(doc.getElementById('cardCss').textContent, /\.inv\{/);
  assert.match(doc.getElementById('demoLink').href, /^view\.html\?d=IV1\./);
  assert.match(doc.getElementById('themeSwatches').innerHTML, /data-demo-theme="cream"/);
  assert.equal((doc.getElementById('themeSwatches').innerHTML.match(/data-demo-theme=/g) || []).length, 5);
  assert.match(doc.getElementById('themeDemoStage').innerHTML, /inv--th-cream/);
  assert.ok(pressed(doc, '[data-demo-kind]').includes('demoPopup'));
});

test('랜딩: 탭을 누르면 그 종류의 샘플로 바뀐다', () => {
  const { doc } = landingBoot();
  click(doc, 'demoClass');
  assert.match(doc.getElementById('demoStage').innerHTML, /원데이 도자기 클래스/);
  assert.match(doc.getElementById('demoStage').innerHTML, /inv--kind-class/);
  assert.ok(pressed(doc, '[data-demo-kind]').includes('demoClass'));
  click(doc, 'demoParty');
  assert.match(doc.getElementById('demoStage').innerHTML, /송년 프라이빗 파티/);
  assert.match(doc.getElementById('demoLink').href, /^view\.html\?d=IV1\./);
});

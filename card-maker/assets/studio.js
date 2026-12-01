/* 카드공방 스튜디오 — 입력 · 실시간 4장 미리보기 · PNG/ZIP 내보내기 */
(function () {
  'use strict';

  var CM = window.CM;
  var STORAGE_KEY = 'cardgongbang.studio.v1';
  var $ = function (id) { return document.getElementById(id); };

  var ui = { layout: 'number', theme: 'dark-gold', shopVariant: 'shop' };
  var state = null;
  var renderTimer = null;
  var saveTimer = null;
  var busy = false;

  var SLOT_FORMAT = { insta: 'insta', thumb: 'thumb', shop: 'shop', og: 'og' };

  /* ------------------------------------------------------------ 초기 상태 */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function initialSpec() {
    var hash = location.hash.replace(/^#/, '');
    var m = /(?:^|&)d=([^&]+)/.exec(hash) || /[?&]d=([^&]+)/.exec(location.search);
    if (m) {
      var fromHash = CM.decodeSpec(decodeURIComponent(m[1]));
      if (fromHash) return fromHash;
    }
    try {
      var saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        var parsed = CM.decodeSpec(saved);
        if (parsed) return parsed;
      }
    } catch (e) { /* 저장소 차단 환경 */ }
    return clone(CM.DEFAULT_SPEC);
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, CM.encodeSpec(state));
    } catch (e) { /* 무시 */ }
  }

  /* ---------------------------------------------------------------- 폼 반영 */

  function val(id) {
    var el = $(id);
    return el ? el.value : '';
  }

  function readForm() {
    return {
      v: CM.VERSION,
      layout: ui.layout,
      theme: ui.theme,
      title: val('fTitle'),
      subtitle: val('fSubtitle'),
      badge: val('fBadge'),
      cta: val('fCta'),
      watermark: $('fWatermark').checked,
      metric: { value: val('fMetricValue'), label: val('fMetricLabel') },
      compare: { before: val('fBefore'), after: val('fAfter'), caption: val('fCompareCaption') },
      checklist: { items: [val('fItem1'), val('fItem2'), val('fItem3')] },
      product: {
        price: val('fPrice'),
        was: val('fWas'),
        quote: val('fQuote'),
        rating: val('fRating')
      }
    };
  }

  function writeForm(spec) {
    var s = CM.normalizeSpec(spec);
    $('fTitle').value = s.title;
    $('fSubtitle').value = s.subtitle;
    $('fBadge').value = s.badge;
    $('fCta').value = s.cta;
    $('fMetricValue').value = s.metric.value;
    $('fMetricLabel').value = s.metric.label;
    $('fBefore').value = s.compare.before;
    $('fAfter').value = s.compare.after;
    $('fCompareCaption').value = s.compare.caption;
    $('fItem1').value = s.checklist.items[0];
    $('fItem2').value = s.checklist.items[1];
    $('fItem3').value = s.checklist.items[2];
    $('fPrice').value = s.product.price;
    $('fWas').value = s.product.was;
    $('fQuote').value = s.product.quote;
    $('fRating').value = s.product.rating ? String(s.product.rating) : '';
    $('fWatermark').checked = s.watermark;
    ui.layout = s.layout;
    ui.theme = s.theme;
    syncSegments();
  }

  /* -------------------------------------------------------------- 컨트롤 생성 */

  function buildLayoutTabs() {
    var host = $('layoutTabs');
    host.textContent = '';
    CM.LAYOUTS.forEach(function (layout) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-layout', layout.id);
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = layout.name;
      var small = document.createElement('small');
      small.textContent = layout.desc;
      btn.appendChild(small);
      host.appendChild(btn);
    });
    host.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-layout]');
      if (!btn) return;
      ui.layout = btn.getAttribute('data-layout');
      syncSegments();
      onChange();
    });
  }

  function buildThemes() {
    var host = $('themeGrid');
    host.textContent = '';
    CM.THEMES.forEach(function (th) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme';
      btn.setAttribute('data-theme', th.id);
      btn.setAttribute('aria-pressed', 'false');
      btn.innerHTML =
        '<span class="theme__swatch" style="background:linear-gradient(135deg,' +
        CM.escapeHtml(th.bg) + ',' + CM.escapeHtml(th.bgAlt || th.bg) + ');color:' + CM.escapeHtml(th.accent) +
        '"></span><span class="theme__name">' + CM.escapeHtml(th.name) + '</span>';
      host.appendChild(btn);
    });
    host.addEventListener('click', function (event) {
      var btn = event.target.closest('button[data-theme]');
      if (!btn) return;
      ui.theme = btn.getAttribute('data-theme');
      syncSegments();
      onChange();
    });
  }

  function syncSegments() {
    var tabs = $('layoutTabs').querySelectorAll('button[data-layout]');
    Array.prototype.forEach.call(tabs, function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-layout') === ui.layout ? 'true' : 'false');
    });
    var themes = $('themeGrid').querySelectorAll('button[data-theme]');
    Array.prototype.forEach.call(themes, function (btn) {
      btn.setAttribute('aria-pressed', btn.getAttribute('data-theme') === ui.theme ? 'true' : 'false');
    });
    var groups = document.querySelectorAll('[data-group]');
    Array.prototype.forEach.call(groups, function (group) {
      group.hidden = group.getAttribute('data-group') !== ui.layout;
    });
  }

  /* ---------------------------------------------------------------- 카운터 */

  var COUNTERS = [
    ['fTitle', 'cTitle', 'title'],
    ['fSubtitle', 'cSubtitle', 'subtitle'],
    ['fBadge', 'cBadge', 'badge'],
    ['fCta', 'cCta', 'cta'],
    ['fMetricValue', 'cMetricValue', 'metricValue'],
    ['fMetricLabel', 'cMetricLabel', 'metricLabel'],
    ['fBefore', 'cBefore', 'compare'],
    ['fAfter', 'cAfter', 'compare'],
    ['fCompareCaption', 'cCompareCaption', 'compareCaption'],
    ['fItem1', 'cItem1', 'item'],
    ['fItem2', 'cItem2', 'item'],
    ['fItem3', 'cItem3', 'item'],
    ['fPrice', 'cPrice', 'price'],
    ['fWas', 'cWas', 'price'],
    ['fQuote', 'cQuote', 'quote']
  ];

  function updateCounters() {
    COUNTERS.forEach(function (row) {
      var input = $(row[0]);
      var out = $(row[1]);
      if (!input || !out) return;
      var limit = CM.LIMITS[row[2]];
      var len = Array.from(input.value.replace(/\s+/g, ' ').trim()).length;
      out.textContent = len + '/' + limit;
      out.style.color = len > limit ? '#b45309' : '';
    });
  }

  /* ---------------------------------------------------------------- 렌더 */

  function slotFormat(slotId) {
    if (slotId === 'shop') return ui.shopVariant;
    return SLOT_FORMAT[slotId] || 'insta';
  }

  function render() {
    var spec = CM.normalizeSpec(state);
    CM.SLOTS.forEach(function (slot) {
      var fmt = CM.format(slotFormat(slot.id));
      var canvas = $('cv-' + slot.id);
      if (!canvas) return;
      var layout = CM.paint(canvas, spec, fmt);
      var meta = $('meta-' + slot.id);
      if (meta) {
        meta.textContent = fmt.w + ' × ' + fmt.h + (layout.overflow ? ' · 내용이 많아 자동 축소' : '');
      }
    });
    var shopName = $('shopSlotName');
    if (shopName) shopName.textContent = CM.format(ui.shopVariant).name;
    var count = $('exportCount');
    if (count) count.textContent = CM.SLOTS.length + '장';
  }

  function scheduleRender() {
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(render, 90);
  }

  function setStatus(message, kind) {
    var el = $('status');
    if (!el) return;
    el.textContent = message;
    if (kind) el.setAttribute('data-kind', kind);
    else el.removeAttribute('data-kind');
  }

  function onChange() {
    state = readForm();
    updateCounters();
    scheduleRender();
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(saveState, 500);
  }

  /* ---------------------------------------------------------------- 다운로드 */

  function safeSlug() {
    var s = CM.normalizeSpec(state);
    return CM.safeFileName(s.title, '카드공방');
  }

  function downloadSlot(slotId) {
    var spec = CM.normalizeSpec(state);
    var fmt = CM.format(slotFormat(slotId));
    var canvas = $('cv-' + slotId);
    if (!canvas) return null;
    var url = canvas.toDataURL('image/png');
    var name = CM.fileName(spec, fmt);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    return name;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  async function downloadAll() {
    if (busy) return;
    busy = true;
    var buttons = document.querySelectorAll('#btnAll, #btnZip, [data-download]');
    Array.prototype.forEach.call(buttons, function (b) { b.disabled = true; });
    try {
      for (var i = 0; i < CM.SLOTS.length; i++) {
        var name = downloadSlot(CM.SLOTS[i].id);
        setStatus('저장 ' + (i + 1) + '/' + CM.SLOTS.length + ' · ' + name);
        await sleep(520);
      }
      setStatus('4장 저장 완료 · 막히면 ZIP을 쓰세요');
    } finally {
      busy = false;
      Array.prototype.forEach.call(buttons, function (b) { b.disabled = false; });
    }
  }

  function downloadZip() {
    var spec = CM.normalizeSpec(state);
    var files = CM.SLOTS.map(function (slot) {
      var fmt = CM.format(slotFormat(slot.id));
      var canvas = $('cv-' + slot.id);
      return { name: CM.fileName(spec, fmt), data: CM.dataUrlToBytes(canvas.toDataURL('image/png')) };
    });
    var zip = CM.zipStore(files, new Date());
    var blob = new Blob([zip], { type: 'application/zip' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = safeSlug() + '-카드공방.zip';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    setStatus('ZIP 저장 완료 (' + files.length + '장, ' + Math.round(zip.length / 1024) + 'KB)');
  }

  function shareLink() {
    var token = CM.encodeSpec(state);
    var base = location.origin + location.pathname;
    var url = base + '#d=' + token;
    history.replaceState(null, '', '#d=' + token);
    var done = function () { setStatus('공유 링크를 복사했습니다'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { setStatus('주소창의 링크를 복사하세요', 'warn'); });
    } else {
      var ta = document.createElement('textarea');
      ta.value = url;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { setStatus('주소창의 링크를 복사하세요', 'warn'); }
      ta.remove();
    }
  }

  function resetAll() {
    if (!window.confirm('입력한 내용을 지우고 예시 카드로 돌아갈까요?')) return;
    state = clone(CM.DEFAULT_SPEC);
    writeForm(state);
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* 무시 */ }
    history.replaceState(null, '', location.pathname);
    updateCounters();
    render();
    setStatus('예시 카드로 되돌렸습니다');
  }

  /* ------------------------------------------------------------------ 폰트 */

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    return Promise.all([
      document.fonts.load('500 100px "Pretendard Variable"'),
      document.fonts.load('700 100px "Pretendard Variable"'),
      document.fonts.load('800 100px "Pretendard Variable"')
    ]).catch(function () { /* 시스템 폰트로 대체 */ });
  }

  /* ------------------------------------------------------------------ 시작 */

  function bind() {
    var ids = ['fTitle', 'fSubtitle', 'fBadge', 'fCta', 'fMetricValue', 'fMetricLabel',
      'fBefore', 'fAfter', 'fCompareCaption', 'fItem1', 'fItem2', 'fItem3',
      'fPrice', 'fWas', 'fQuote', 'fRating'];
    ids.forEach(function (id) {
      var el = $(id);
      if (el) el.addEventListener('input', onChange);
    });
    $('fWatermark').addEventListener('change', onChange);
    $('fShopVariant').addEventListener('change', function () {
      ui.shopVariant = $('fShopVariant').value === 'shopBanner' ? 'shopBanner' : 'shop';
      render();
      setStatus('쇼핑몰 칸을 ' + CM.format(ui.shopVariant).name + '로 바꿨습니다');
    });

    var downloads = document.querySelectorAll('[data-download]');
    Array.prototype.forEach.call(downloads, function (btn) {
      btn.addEventListener('click', function () {
        var slot = btn.getAttribute('data-download');
        var name = downloadSlot(slot);
        setStatus('저장: ' + name);
      });
    });

    $('btnAll').addEventListener('click', downloadAll);
    $('btnZip').addEventListener('click', downloadZip);
    $('btnShare').addEventListener('click', shareLink);
    $('btnReset').addEventListener('click', resetAll);

    window.addEventListener('hashchange', function () {
      var token = /(?:^|&)d=([^&]+)/.exec(location.hash.replace(/^#/, ''));
      if (!token) return;
      var spec = CM.decodeSpec(decodeURIComponent(token[1]));
      if (!spec) return;
      state = spec;
      writeForm(spec);
      updateCounters();
      render();
      setStatus('공유 링크의 설정을 불러왔습니다');
    });
  }

  function boot() {
    buildLayoutTabs();
    buildThemes();
    state = CM.normalizeSpec(initialSpec());
    writeForm(state);
    bind();
    updateCounters();
    render();
    setStatus('준비됨 · 입력하면 바로 반영됩니다');
    ensureFonts().then(function () { render(); });
    if (document.fonts && document.fonts.addEventListener) {
      document.fonts.addEventListener('loadingdone', function () { render(); });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

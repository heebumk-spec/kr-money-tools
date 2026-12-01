/* 모아링크 스튜디오 — 프로필·테마·블록 편집, 실시간 미리보기, 공유/QR/포스터/HTML */
(function () {
  'use strict';

  var M = window.Moalink;
  var STORE_KEY = 'moalink.draft.v1';

  function $(id) { return document.getElementById(id); }

  var stateFirstRun = false;
  var state = { model: initialModel(), firstRun: false };

  /* ------------------------------------------------------------- 초기값 */

  function initialModel() {
    var params = null;
    try { params = new URLSearchParams(window.location.search || ''); } catch (e) { params = null; }
    if (params && params.get('sample') === '1') return M.sampleModel();
    try {
      var raw = window.localStorage.getItem(STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && parsed.model) return M.normalizeModel(parsed.model);
      }
    } catch (e) { /* 저장소를 못 쓰면 예시로 시작 */ }
    stateFirstRun = true;
    return M.sampleModel();
  }

  /* -------------------------------------------------------------- 도구 */

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === 'text') node.textContent = attrs[key];
        else if (key === 'class') node.className = attrs[key];
        else if (key === 'style') node.setAttribute('style', attrs[key]);
        else if (attrs[key] === null || attrs[key] === undefined || attrs[key] === false) return;
        else node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  function field(labelText, input, hint) {
    var wrap = el('div', { class: 'field' });
    var label = el('label', { for: input.id, text: labelText });
    wrap.appendChild(label);
    wrap.appendChild(input);
    if (hint) wrap.appendChild(el('span', { class: 'field__hint', text: hint }));
    return wrap;
  }

  function textInput(id, value, placeholder, opts) {
    var o = opts || {};
    var input = el('input', {
      class: 'input',
      id: id,
      type: 'text',
      value: value || '',
      placeholder: placeholder || '',
      maxlength: String(o.maxlength || 120),
      autocomplete: 'off'
    });
    if (o.inputmode) input.setAttribute('inputmode', o.inputmode);
    if (o.ariaLabel) input.setAttribute('aria-label', o.ariaLabel);
    return input;
  }

  var toastTimer = null;
  function toast(message) {
    var box = $('toast');
    if (!box) return;
    box.textContent = message;
    box.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.classList.remove('is-on'); }, 2600);
  }

  var saveTimer = null;
  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify({ savedAt: Date.now(), model: state.model }));
        var d = new Date();
        var hh = String(d.getHours()).padStart(2, '0');
        var mm = String(d.getMinutes()).padStart(2, '0');
        setText('saveStatus', '자동 저장됨 · ' + hh + ':' + mm);
      } catch (e) {
        setText('saveStatus', '저장 공간을 쓸 수 없습니다');
      }
    }, 400);
  }

  function setText(id, text) {
    var node = $(id);
    if (node) node.textContent = text;
  }

  var shareTimer = null;
  function scheduleShare() {
    renderShareSummary();
    if (shareTimer) clearTimeout(shareTimer);
    shareTimer = setTimeout(drawShareQr, 220);
  }

  function sync(options) {
    var opt = options || {};
    renderPreview();
    renderWarnings();
    scheduleShare();
    scheduleSave();
    if (opt.blocks) renderBlocks();
  }

  /* ------------------------------------------------------------ 프로필 */

  function renderProfile() {
    var m = state.model;
    var name = $('pName');
    var handle = $('pHandle');
    var bio = $('pBio');
    if (name) name.value = m.n;
    if (handle) handle.value = m.h;
    if (bio) bio.value = m.b;
    setText('bioCount', String(m.b.length));
    renderAvatarPickers();
  }

  function renderAvatarPickers() {
    var m = state.model;
    var grid = $('avatarGrid');
    var colors = $('avatarColors');
    if (!grid || !colors) return;
    grid.innerHTML = '';
    colors.innerHTML = '';

    M.AVATAR_EMOJIS.forEach(function (emoji) {
      var btn = el('button', {
        type: 'button',
        class: 'emoji-btn',
        'aria-label': '아바타 ' + emoji,
        'aria-pressed': m.av.e === emoji ? 'true' : 'false',
        text: emoji
      });
      btn.addEventListener('click', function () {
        state.model.av.e = emoji;
        renderAvatarPickers();
        sync();
      });
      grid.appendChild(btn);
    });

    M.AVATAR_COLORS.forEach(function (color) {
      var btn = el('button', {
        type: 'button',
        class: 'color-btn',
        'aria-label': '아바타 색 ' + color,
        'aria-pressed': m.av.c.toLowerCase() === color.toLowerCase() ? 'true' : 'false',
        style: 'background:' + color
      });
      btn.addEventListener('click', function () {
        state.model.av.c = color;
        renderAvatarPickers();
        sync();
      });
      colors.appendChild(btn);
    });
  }

  /* -------------------------------------------------------------- 테마 */

  function renderThemes() {
    var grid = $('themeGrid');
    if (!grid) return;
    grid.innerHTML = '';
    M.THEMES.forEach(function (theme) {
      var card = el('button', {
        type: 'button',
        class: 'theme-card',
        'data-theme': theme.id,
        'aria-pressed': state.model.t === theme.id ? 'true' : 'false',
        'aria-label': theme.name + ' 테마'
      });

      var swatch = el('span', { class: 'theme-card__swatch', style: 'background:' + theme.bg });
      swatch.appendChild(el('span', { class: 'theme-card__dot', style: 'background:' + theme.accent }));
      swatch.appendChild(el('span', { class: 'theme-card__dot', style: 'background:' + theme.ink + ';opacity:.35' }));

      card.appendChild(swatch);
      card.appendChild(el('span', { class: 'theme-card__name', text: theme.name }));
      card.appendChild(el('span', { class: 'theme-card__desc', text: theme.desc }));
      card.addEventListener('click', function () {
        state.model.t = theme.id;
        renderThemes();
        sync();
      });
      grid.appendChild(card);
    });
  }

  /* -------------------------------------------------------------- 블록 */

  function renderBlocks() {
    var list = $('blockList');
    if (!list) return;
    list.innerHTML = '';
    setText('blockCount', String(state.model.l.length));

    if (!state.model.l.length) {
      list.appendChild(el('p', {
        class: 'empty-note',
        text: '아직 링크가 없습니다. 위 버튼으로 일반 링크·상품 카드·SNS 아이콘을 추가해 보세요.'
      }));
    }

    state.model.l.forEach(function (block, idx) {
      list.appendChild(blockCard(block, idx));
    });

    var full = state.model.l.length >= M.MAX_BLOCKS;
    ['addLink', 'addPromo', 'addProduct', 'addSocial'].forEach(function (id) {
      var btn = $(id);
      if (btn) btn.disabled = full;
    });
  }

  function blockCard(block, idx) {
    var card = el('div', { class: 'block', 'data-idx': String(idx), 'data-kind': block.k });

    var head = el('div', { class: 'block__head' });
    head.appendChild(el('span', { class: 'block__kind', text: M.KIND_NAME[block.k] || block.k }));
    head.appendChild(el('span', { class: 'block__idx', text: String(idx + 1) }));

    var tools = el('div', { class: 'block__tools' });
    tools.appendChild(toolButton('up', '↑', '위로', idx === 0));
    tools.appendChild(toolButton('down', '↓', '아래로', idx === state.model.l.length - 1));
    tools.appendChild(toolButton('copy', '⧉', '복제'));
    tools.appendChild(toolButton('del', '✕', '삭제', false, 'icon-btn--del'));
    head.appendChild(tools);
    card.appendChild(head);

    if (block.k === 'social') {
      var row = el('div', { class: 'field-row' });

      var select = el('select', { class: 'select', 'data-f': 's', 'aria-label': (idx + 1) + '번 SNS 종류' });
      M.PLATFORMS.forEach(function (p) {
        var opt = el('option', { value: p.id, text: p.name });
        if (block.s === p.id) opt.setAttribute('selected', 'selected');
        select.appendChild(opt);
      });
      var selectField = el('div', { class: 'field' });
      selectField.appendChild(el('label', { for: 'sns' + idx, text: 'SNS 종류' }));
      select.id = 'sns' + idx;
      selectField.appendChild(select);
      row.appendChild(selectField);

      var urlField = el('div', { class: 'field' });
      var urlId = 'snsUrl' + idx;
      urlField.appendChild(el('label', { for: urlId, text: '주소' }));
      urlField.appendChild(textInput(urlId, block.u, 'https://…', { maxlength: 500, inputmode: 'url' }));
      urlField.querySelector('input').setAttribute('data-f', 'u');
      row.appendChild(urlField);
      card.appendChild(row);

      var nameWrap = el('div', { class: 'field' });
      var nameId = 'snsName' + idx;
      nameWrap.appendChild(el('label', { for: nameId, text: '표시 이름 (비우면 기본 이름)' }));
      nameWrap.appendChild(textInput(nameId, block.t, '예: 유튜브', { maxlength: 24 }));
      nameWrap.querySelector('input').setAttribute('data-f', 't');
      card.appendChild(nameWrap);
      return card;
    }

    var titleWrap = el('div', { class: 'field' });
    var titleId = 'bTitle' + idx;
    titleWrap.appendChild(el('label', { for: titleId, text: block.k === 'product' ? '상품 이름' : '제목' }));
    titleWrap.appendChild(textInput(titleId, block.t, block.k === 'product' ? '예: 월현금흐름 시뮬레이터' : '예: 오늘의 시장 브리핑', { maxlength: 40 }));
    titleWrap.querySelector('input').setAttribute('data-f', 't');
    card.appendChild(titleWrap);

    var urlWrap = el('div', { class: 'field' });
    var urlId2 = 'bUrl' + idx;
    urlWrap.appendChild(el('label', { for: urlId2, text: '링크 주소' }));
    urlWrap.appendChild(textInput(urlId2, block.u, 'https://…', { maxlength: 500, inputmode: 'url' }));
    urlWrap.querySelector('input').setAttribute('data-f', 'u');
    card.appendChild(urlWrap);

    if (block.k === 'product') {
      var priceRow = el('div', { class: 'field-row field-row--3' });

      var priceField = el('div', { class: 'field' });
      var priceId = 'bPrice' + idx;
      priceField.appendChild(el('label', { for: priceId, text: '판매가(원)' }));
      priceField.appendChild(textInput(priceId, block.p ? M.formatNumber(block.p) : '', '29,900', { inputmode: 'numeric', maxlength: 12 }));
      priceField.querySelector('input').setAttribute('data-f', 'p');
      priceRow.appendChild(priceField);

      var listField = el('div', { class: 'field' });
      var listId = 'bList' + idx;
      listField.appendChild(el('label', { for: listId, text: '정가(원, 선택)' }));
      listField.appendChild(textInput(listId, block.op ? M.formatNumber(block.op) : '', '39,000', { inputmode: 'numeric', maxlength: 12 }));
      listField.querySelector('input').setAttribute('data-f', 'op');
      priceRow.appendChild(listField);

      var emojiField = el('div', { class: 'field' });
      var emojiId = 'bEmoji' + idx;
      emojiField.appendChild(el('label', { for: emojiId, text: '썸네일 이모지' }));
      emojiField.appendChild(textInput(emojiId, block.e, '🛍️', { maxlength: 8 }));
      emojiField.querySelector('input').setAttribute('data-f', 'e');
      priceRow.appendChild(emojiField);

      card.appendChild(priceRow);
    }

    var descWrap = el('div', { class: 'field' });
    var descId = 'bDesc' + idx;
    descWrap.appendChild(el('label', { for: descId, text: '한 줄 설명 (선택)' }));
    descWrap.appendChild(textInput(descId, block.d, '짧게 설명하면 클릭이 늘어납니다', { maxlength: 60 }));
    descWrap.querySelector('input').setAttribute('data-f', 'd');
    card.appendChild(descWrap);

    var bottomRow = el('div', { class: 'field-row' });

    var badgeField = el('div', { class: 'field' });
    var badgeId = 'bBadge' + idx;
    badgeField.appendChild(el('label', { for: badgeId, text: '배지 문구 (선택)' }));
    badgeField.appendChild(textInput(badgeId, block.bg, block.k === 'promo' ? '한정' : 'NEW · BEST', { maxlength: 12 }));
    badgeField.querySelector('input').setAttribute('data-f', 'bg');
    bottomRow.appendChild(badgeField);

    if (block.k === 'product') {
      var afField = el('div', { class: 'field' });
      afField.appendChild(el('span', { class: 'label', text: '제휴 링크 여부' }));
      var label = el('label', { class: 'switch' });
      var check = el('input', { type: 'checkbox', 'data-f': 'af', 'aria-label': (idx + 1) + '번 상품 제휴 링크 여부' });
      if (block.af) check.setAttribute('checked', 'checked');
      check.checked = !!block.af;
      label.appendChild(check);
      label.appendChild(document.createTextNode('제휴 링크 (대가성 고지 자동 표시)'));
      afField.appendChild(label);
      bottomRow.appendChild(afField);
    }

    card.appendChild(bottomRow);
    return card;
  }

  function toolButton(act, glyph, label, disabled, extraClass) {
    var btn = el('button', {
      type: 'button',
      class: 'icon-btn' + (extraClass ? ' ' + extraClass : ''),
      'data-act': act,
      'aria-label': label,
      title: label,
      text: glyph
    });
    if (disabled) btn.disabled = true;
    return btn;
  }

  /* ---------------------------------------------------------- 블록 이벤트 */

  function blockIndexOf(node) {
    var card = node && node.closest ? node.closest('.block') : null;
    if (!card) return -1;
    return Number(card.getAttribute('data-idx'));
  }

  function onBlockInput(event) {
    var target = event.target;
    if (!target || !target.getAttribute) return;
    var key = target.getAttribute('data-f');
    if (!key) return;
    var idx = blockIndexOf(target);
    if (idx < 0 || !state.model.l[idx]) return;
    var block = state.model.l[idx];

    if (key === 'p' || key === 'op') {
      block[key] = M.num(target.value);
    } else if (key === 'af') {
      block.af = !!target.checked;
      renderPreview();
    } else if (key === 's') {
      block.s = target.value;
      renderPreview();
    } else {
      block[key] = target.value;
    }
    sync();
  }

  function onBlockBlur(event) {
    var target = event.target;
    if (!target || !target.getAttribute) return;
    var key = target.getAttribute('data-f');
    if (key !== 'p' && key !== 'op') return;
    var idx = blockIndexOf(target);
    if (idx < 0 || !state.model.l[idx]) return;
    var value = state.model.l[idx][key];
    target.value = value ? M.formatNumber(value) : '';
  }

  function onBlockClick(event) {
    var target = event.target;
    var btn = target && target.closest ? target.closest('button[data-act]') : null;
    if (!btn) return;
    var idx = blockIndexOf(btn);
    if (idx < 0) return;
    var act = btn.getAttribute('data-act');
    var list = state.model.l;

    if (act === 'del') {
      var removed = list[idx];
      list.splice(idx, 1);
      renderBlocks();
      sync();
      toast((M.KIND_NAME[removed.k] || '블록') + '을(를) 삭제했습니다.');
      return;
    }
    if (act === 'copy') {
      if (list.length >= M.MAX_BLOCKS) { toast('무료 버전은 링크 ' + M.MAX_BLOCKS + '개까지입니다.'); return; }
      list.splice(idx + 1, 0, M.normalizeBlock(JSON.parse(JSON.stringify(list[idx]))));
      renderBlocks();
      sync();
      return;
    }
    if (act === 'up' && idx > 0) {
      var a = list[idx - 1];
      list[idx - 1] = list[idx];
      list[idx] = a;
      renderBlocks();
      sync();
      return;
    }
    if (act === 'down' && idx < list.length - 1) {
      var b = list[idx + 1];
      list[idx + 1] = list[idx];
      list[idx] = b;
      renderBlocks();
      sync();
    }
  }

  /* ------------------------------------------------------------ 미리보기 */

  function renderPreview() {
    var hub = $('previewHub');
    if (hub) hub.innerHTML = M.renderHub(state.model);
    setText('previewThemeName', M.themeOf(state.model).name);
  }

  /* -------------------------------------------------------- 공유·내려받기 */

  function viewBase() {
    try { return new URL('view.html', window.location.href).toString(); } catch (e) { return 'view.html'; }
  }

  function currentUrl() {
    return M.shareUrl(viewBase(), state.model);
  }

  function renderShareSummary() {
    var url = currentUrl();
    var input = $('shareUrl');
    if (input) input.value = url;
    setText('shareLength', M.formatNumber(url.length) + '자');
    var open = $('btnOpenView');
    if (open) open.setAttribute('href', url);

    var qrFits = url.length <= 2200;
    var qrBtn = $('btnQrPng');
    var posterBtn = $('btnPosterPng');
    if (qrBtn) qrBtn.disabled = !qrFits;
    if (posterBtn) posterBtn.disabled = !qrFits;
    if (!qrFits) setText('qrNote', '주소가 길어 QR에 담기 어렵습니다 — 링크·설명을 줄여 주세요');
    else setText('qrNote', 'QR 4모듈 여백 포함 · 휴대폰 카메라로 인식');
  }

  function drawShareQr() {
    var canvas = $('qrCanvas');
    if (!canvas) return;
    var url = currentUrl();
    if (url.length > 2200) return;
    try {
      M.drawQr(canvas, url, { pixelSize: 200, ecc: 'M' });
    } catch (e) {
      setText('qrNote', 'QR을 만들지 못했습니다 — 링크를 줄여 주세요');
    }
  }

  function copyShareUrl() {
    var url = $('shareUrl');
    var value = url ? url.value : currentUrl();
    function done() { toast('공유 주소를 복사했습니다. 프로필에 붙여 넣으세요.'); }
    function fallback() {
      try {
        url.select();
        document.execCommand('copy');
        done();
      } catch (e) {
        toast('복사가 막혔습니다. 주소를 길게 눌러 직접 복사해 주세요.');
      }
    }
    if (window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText) {
      window.navigator.clipboard.writeText(value).then(done, fallback);
    } else {
      fallback();
    }
  }

  function downloadDataUrl(filename, dataUrl) {
    var a = document.createElement('a');
    a.href = dataUrl;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    if (a.parentNode) a.parentNode.removeChild(a);
  }

  function downloadQrPng() {
    var url = currentUrl();
    if (url.length > 2200) { toast('주소가 길어 QR을 만들 수 없습니다.'); return; }
    var canvas = document.createElement('canvas');
    M.drawQr(canvas, url, { pixelSize: 1024, ecc: 'M' });
    downloadDataUrl('moalink-qr.png', canvas.toDataURL('image/png'));
    toast('QR코드 PNG(1024px)를 내려받았습니다.');
  }

  function downloadPosterPng() {
    var url = currentUrl();
    if (url.length > 2200) { toast('주소가 길어 QR 포스터를 만들 수 없습니다.'); return; }
    var canvas = document.createElement('canvas');
    M.drawPoster(canvas, state.model, url);
    downloadDataUrl('moalink-poster.png', canvas.toDataURL('image/png'));
    toast('A4 포스터 PNG를 내려받았습니다.');
  }

  function exportHtml() {
    var btn = $('btnExportHtml');
    if (btn) btn.disabled = true;
    var finish = function () { if (btn) btn.disabled = false; };

    function write(css) {
      var html = M.standaloneHtml(state.model, css, { homeUrl: viewBase() });
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var url = window.URL.createObjectURL(blob);
      downloadDataUrl('moalink-page.html', url);
      setTimeout(function () { window.URL.revokeObjectURL(url); }, 4000);
      toast('단독 HTML 파일을 내려받았습니다. 블로그·서버에 올려 쓰세요.');
      finish();
    }

    if (window.MOALINK_CSS) { write(window.MOALINK_CSS); return; }
    fetch('assets/hub.css').then(function (res) {
      if (!res.ok) throw new Error('CSS 응답 ' + res.status);
      return res.text();
    }).then(write).catch(function () {
      toast('스타일 파일을 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.');
      finish();
    });
  }

  /* -------------------------------------------------------------- 점검 */

  function renderWarnings() {
    var list = $('warnList');
    if (!list) return;
    list.innerHTML = '';
    var url = currentUrl();
    var issues = M.validate(state.model, { urlLength: url.length });

    if (!issues.length) {
      list.appendChild(el('li', { class: 'is-ok', text: '✓ 저장·공유할 준비가 됐습니다. 주소를 복사해 프로필에 붙이세요.' }));
      return;
    }
    issues.forEach(function (issue) {
      list.appendChild(el('li', { class: 'is-' + issue.level, text: issue.message }));
    });
  }

  /* -------------------------------------------------------------- 시작 */

  function addBlock(kind) {
    if (state.model.l.length >= M.MAX_BLOCKS) {
      toast('무료 버전은 링크 ' + M.MAX_BLOCKS + '개까지입니다.');
      return;
    }
    state.model.l.push(M.blankBlock(kind));
    renderBlocks();
    sync();
    var cards = $('blockList').querySelectorAll('.block');
    var last = cards[cards.length - 1];
    var input = last && last.querySelector('input[data-f="t"]');
    if (input && input.focus) input.focus();
  }

  function fillAndRenderAll() {
    renderProfile();
    renderThemes();
    renderBlocks();
    sync();
  }

  function boot() {
    state.firstRun = stateFirstRun;
    fillAndRenderAll();
    drawShareQr();

    var name = $('pName');
    if (name) name.addEventListener('input', function () { state.model.n = name.value; setText('bioCount', state.model.b.length); sync(); });

    var handle = $('pHandle');
    if (handle) handle.addEventListener('input', function () { state.model.h = handle.value; sync(); });

    var bio = $('pBio');
    if (bio) bio.addEventListener('input', function () {
      state.model.b = bio.value;
      setText('bioCount', String(bio.value.length));
      sync();
    });

    var list = $('blockList');
    if (list) {
      list.addEventListener('input', onBlockInput);
      list.addEventListener('change', onBlockInput);
      list.addEventListener('blur', onBlockBlur, true);
      list.addEventListener('click', onBlockClick);
    }

    bind('addLink', function () { addBlock('link'); });
    bind('addPromo', function () { addBlock('promo'); });
    bind('addProduct', function () { addBlock('product'); });
    bind('addSocial', function () { addBlock('social'); });
    bind('btnCopyUrl', copyShareUrl);
    bind('btnQrPng', downloadQrPng);
    bind('btnPosterPng', downloadPosterPng);
    bind('btnExportHtml', exportHtml);

    bind('btnSample', function () {
      state.model = M.sampleModel();
      fillAndRenderAll();
      toast('예시 데이터를 채웠습니다. 내 정보로 바꿔 보세요.');
    });

    bind('btnReset', function () {
      var ok = true;
      if (typeof window.confirm === 'function') {
        ok = window.confirm('작성 중인 내용을 지우고 빈 페이지로 시작할까요?');
      }
      if (!ok) return;
      state.model = M.blankModel();
      try { window.localStorage.removeItem(STORE_KEY); } catch (e) { /* 무시 */ }
      fillAndRenderAll();
      toast('빈 페이지로 시작합니다.');
    });

    bind('mobileEdit', function () { setMobileView('edit'); });
    bind('mobilePreview', function () { setMobileView('preview'); });

    setText('saveStatus', state.firstRun ? '예시로 시작 · 자동 저장' : '자동 저장 준비');
  }

  function bind(id, fn) {
    var node = $(id);
    if (node) node.addEventListener('click', fn);
  }

  function setMobileView(view) {
    var editor = $('editorCol');
    var preview = $('previewCol');
    var editBtn = $('mobileEdit');
    var previewBtn = $('mobilePreview');
    if (editor) editor.hidden = view === 'preview';
    if (preview) preview.hidden = view === 'edit';
    if (editBtn) editBtn.setAttribute('aria-pressed', view === 'edit' ? 'true' : 'false');
    if (previewBtn) previewBtn.setAttribute('aria-pressed', view === 'preview' ? 'true' : 'false');
    sync();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

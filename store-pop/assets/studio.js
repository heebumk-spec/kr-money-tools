/* 매장판 스튜디오 — 입력 폼 ↔ 안내판 미리보기 · 인쇄 · PNG · 단독 HTML */
(function () {
  'use strict';

  var SP = window.StorePop;
  var KEY = 'sp:state.v1';
  var $ = function (id) { return document.getElementById(id); };

  var state = null;
  var copied = 0;

  /* ------------------------------------------------------------- 저장 */

  function loadStored() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return SP.normalizeState(parsed);
    } catch (e) {
      return null;
    }
  }

  function save() {
    try {
      if (window.localStorage) window.localStorage.setItem(KEY, JSON.stringify(state));
      var now = new Date();
      setText('saveStatus', '자동 저장됨 · ' + ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2));
    } catch (e) {
      setText('saveStatus', '자동 저장을 쓰지 못했습니다(시크릿 모드 등)');
    }
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function setHtml(id, html) {
    var el = $(id);
    if (el) el.innerHTML = html;
  }

  function setStatus(message, kind) {
    var el = $('status');
    if (!el) return;
    el.textContent = message || '';
    if (kind) el.setAttribute('data-kind', kind);
    else el.removeAttribute('data-kind');
  }

  /* ----------------------------------------------------------- 경로 접근 */

  function setPath(path, value) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length - 1; i += 1) {
      if (!node[parts[i]] || typeof node[parts[i]] !== 'object') node[parts[i]] = {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = value;
  }

  /* ------------------------------------------------------------- 렌더 */

  function renderAll() {
    state = SP.normalizeState(state);
    renderControls();
    renderBoard();
    renderQrList();
    renderWarnings();
    renderMeta();
  }

  function renderBoard() {
    var host = $('stageInner');
    if (host) host.innerHTML = SP.renderBoard(state);
    var printHost = $('printArea');
    if (printHost) printHost.innerHTML = SP.renderBoard(state);
    var css = $('boardCss');
    if (css) css.textContent = SP.boardCss();
    var page = $('printPage');
    if (page) page.textContent = SP.pageCss(state.format);
    fitStage();
  }

  function renderMeta() {
    var tpl = SP.templateOf(state.template);
    var th = SP.themeOf(state.theme);
    var fmt = SP.formatOf(state.format);
    setText('previewTemplate', tpl.short);
    setText('previewTheme', th.name);
    setText('previewFormat', fmt.name);
    setText('formatHint', fmt.name + ' · ' + fmt.desc);
    setText('templateHint', tpl.desc);
    var help = $('printHelp');
    if (help) {
      help.textContent = '인쇄 창에서 용지를 ' + fmt.name.replace(/\s.*$/, '') +
        '로, 여백을 “없음”으로 두면 그대로 나옵니다. ' +
        (fmt.id === 'tent' ? 'A4 가로 한 장을 반으로 접어 세우면 2면 텐트가 됩니다. ' : '') +
        '“PDF로 저장”을 고르면 파일로 받을 수 있습니다.';
    }
  }

  function renderControls() {
    var inputs = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < inputs.length; i += 1) {
      var el = inputs[i];
      var path = el.getAttribute('data-bind');
      var value = getPath(path);
      if (el.type === 'checkbox') el.checked = !!value;
      else if (path === 'pay.steps') el.value = (value || []).join('\n');
      else el.value = value === undefined || value === null ? '' : String(value);
    }

    var tplBtns = document.querySelectorAll('[data-template]');
    for (var t = 0; t < tplBtns.length; t += 1) {
      tplBtns[t].setAttribute('aria-pressed', tplBtns[t].getAttribute('data-template') === state.template ? 'true' : 'false');
    }
    var themeBtns = document.querySelectorAll('[data-theme]');
    for (var th = 0; th < themeBtns.length; th += 1) {
      themeBtns[th].setAttribute('aria-pressed', themeBtns[th].getAttribute('data-theme') === state.theme ? 'true' : 'false');
    }
    var fmtBtns = document.querySelectorAll('[data-format]');
    for (var f = 0; f < fmtBtns.length; f += 1) {
      fmtBtns[f].setAttribute('aria-pressed', fmtBtns[f].getAttribute('data-format') === state.format ? 'true' : 'false');
    }

    var uses = SP.templateOf(state.template).uses;
    toggle('cardWifi', uses.indexOf('wifi') !== -1);
    toggle('cardLinks', uses.indexOf('links') !== -1);
    toggle('cardPay', uses.indexOf('pay') !== -1);
    toggle('cardEvent', uses.indexOf('event') !== -1);

    var pass = $('wifiPass');
    if (pass) pass.type = passShown ? 'text' : 'password';
    var toggleBtn = $('btnTogglePass');
    if (toggleBtn) toggleBtn.setAttribute('aria-pressed', passShown ? 'true' : 'false');
  }

  function toggle(id, on) {
    var el = $(id);
    if (!el) return;
    if (on) el.removeAttribute('hidden');
    else el.setAttribute('hidden', 'hidden');
  }

  function getPath(path) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length; i += 1) {
      if (!node || typeof node !== 'object') return '';
      node = node[parts[i]];
    }
    return node;
  }

  var passShown = false;

  function renderQrList() {
    var payloads = SP.qrPayloads(state);
    setText('qrCount', payloads.length + '개');
    var host = $('qrList');
    if (!host) return;
    host.innerHTML = '';
    for (var i = 0; i < payloads.length; i += 1) {
      var p = payloads[i];
      var row = document.createElement('div');
      row.setAttribute('class', 'qrrow');
      var head = document.createElement('div');
      head.setAttribute('class', 'qrrow__head');
      var label = document.createElement('b');
      label.textContent = p.label;
      var btn = document.createElement('button');
      btn.setAttribute('type', 'button');
      btn.setAttribute('class', 'btn btn--ghost btn--sm');
      btn.setAttribute('data-copy', String(i));
      btn.textContent = '복사';
      head.appendChild(label);
      head.appendChild(btn);
      var code = document.createElement('code');
      code.setAttribute('class', 'qrrow__text');
      code.textContent = p.text || '(비어 있음 — 입력하면 QR이 만들어집니다)';
      row.appendChild(head);
      row.appendChild(code);
      host.appendChild(row);
    }
  }

  function renderWarnings() {
    var list = SP.validate(state);
    var errors = 0, warns = 0;
    var html = [];
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      if (item.level === 'error') errors += 1;
      if (item.level === 'warn') warns += 1;
      html.push('<p class="hint hint--' + item.level + '">' + SP.escapeHtml(item.message) + '</p>');
    }
    setText('warnCount', errors ? errors + '개 오류' : warns ? warns + '개 확인' : '이상 없음');
    setHtml('warnList', html.join('') || '<p class="hint hint--ok">필수 항목이 모두 채워졌습니다. 인쇄해도 좋습니다.</p>');
  }

  /* --------------------------------------------------------- 미리보기 크기 */

  function fitStage() {
    var stage = $('stage');
    var inner = $('stageInner');
    if (!stage || !inner) return;
    var fmt = SP.formatOf(state.format);
    var mm = 96 / 25.4;
    var boardW = fmt.w * mm;
    var boardH = fmt.h * mm;
    var avail = (stage.clientWidth || 560) - 28;
    var scale = Math.min(1, avail / boardW);
    inner.style.width = boardW + 'px';
    inner.style.height = boardH + 'px';
    inner.style.transformOrigin = 'top left';
    inner.style.transform = 'scale(' + scale + ')';
    stage.style.height = Math.round(boardH * scale + 20) + 'px';
  }

  /* -------------------------------------------------------------- 입력 */

  function onInput(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    var bind = el.getAttribute('data-bind');
    if (!bind) return;
    var value = el.type === 'checkbox' ? !!el.checked : el.value;
    if (bind === 'shop.phone') {
      value = SP.formatPhone(el.value);
      el.value = value;
    }
    if (bind === 'pay.steps') value = SP.parseSteps(el.value, []);
    setPath(bind, value);
    if (bind.indexOf('shop.') === 0 || bind === 'title') state.sample = false;
    afterEdit();
  }

  function onCheck(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    var bind = el.getAttribute('data-bind');
    if (!bind) return;
    if (el.type === 'checkbox') setPath(bind, !!el.checked);
    else if (el.tagName === 'SELECT') setPath(bind, bind === 'pay.qrKind' && el.value !== 'url' ? 'account' : el.value);
    else return;
    afterEdit();
  }

  function afterEdit() {
    save();
    renderAll();
    setStatus('', '');
  }

  /* -------------------------------------------------------------- 클릭 */

  function onClick(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var tpl = el.getAttribute('data-template');
    if (tpl) {
      state.template = SP.templateOf(tpl).id;
      save();
      renderAll();
      setStatus('“' + SP.templateOf(tpl).short + '” 템플릿으로 바꿨습니다.', 'ok');
      return;
    }

    var theme = el.getAttribute('data-theme');
    if (theme) {
      state.theme = SP.themeOf(theme).id;
      save();
      renderAll();
      setStatus(SP.themeOf(theme).name + ' 테마를 적용했습니다.', 'ok');
      return;
    }

    var fmt = el.getAttribute('data-format');
    if (fmt) {
      state.format = SP.formatOf(fmt).id;
      save();
      renderAll();
      setStatus(SP.formatOf(fmt).name + ' 판형으로 바꿨습니다.', 'ok');
      return;
    }

    var copyKey = el.getAttribute('data-copy');
    if (copyKey !== null && copyKey !== undefined) {
      copyQr(Number(copyKey));
      return;
    }

    switch (el.id) {
      case 'btnSample': applySample(); break;
      case 'btnTogglePass': togglePass(); break;
      case 'btnPrint':
      case 'btnPrintTop': doPrint(); break;
      case 'btnPng': exportPng(); break;
      case 'btnHtml': exportHtml(); break;
      default: break;
    }
  }

  function togglePass() {
    passShown = !passShown;
    var pass = $('wifiPass');
    if (pass) pass.type = passShown ? 'text' : 'password';
    var btn = $('btnTogglePass');
    if (btn) {
      btn.setAttribute('aria-pressed', passShown ? 'true' : 'false');
      btn.textContent = passShown ? '숨기기' : '보기';
    }
  }

  function applySample() {
    state = SP.sampleState(state.template);
    save();
    renderAll();
    setStatus('예시 값을 채웠습니다. 상호와 와이파이 이름을 내 매장 값으로 바꾸면 그대로 쓸 수 있습니다.', 'ok');
  }

  /* -------------------------------------------------------------- 복사 */

  function copyText(text, done) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        return;
      }
    } catch (e) { /* fallback */ }
    try {
      var area = document.createElement('textarea');
      area.value = text;
      document.body.appendChild(area);
      area.select();
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(area);
      done(!!ok);
    } catch (e2) {
      done(false);
    }
  }

  function copyQr(index) {
    var payloads = SP.qrPayloads(state);
    var p = payloads[index];
    if (!p || !p.text) {
      setStatus('복사할 내용이 없습니다. 먼저 값을 입력하세요.', 'warn');
      return;
    }
    copyText(p.text, function (ok) {
      copied += ok ? 1 : 0;
      setStatus(ok ? p.label + ' QR 내용을 복사했습니다.' : '복사가 차단되었습니다. 오른쪽 내용을 직접 선택해 복사하세요.', ok ? 'ok' : 'warn');
    });
  }

  /* ------------------------------------------------------------ 내보내기 */

  function downloadBlob(blob, name) {
    try {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) {
      return false;
    }
  }

  function exportHtml() {
    var ok = downloadBlob(new Blob([SP.standaloneHtml(state)], { type: 'text/html;charset=utf-8' }), SP.htmlFileName(state));
    setStatus(ok ? '단독 HTML 파일을 저장했습니다. 브라우저에서 열어 인쇄하면 PDF가 됩니다.' : '파일 저장이 차단되었습니다.', ok ? 'ok' : 'error');
  }

  function exportPng() {
    var info = SP.layout(state);
    // A4/A5는 1240×1754(150dpi), 가로 텐트는 1754×1240 — 판형 폭 기준 같은 해상도
    var px = SP.formatOf(state.format).fold ? 1754 : 1240;
    var canvas = document.createElement('canvas');
    canvas.width = px;
    canvas.height = Math.round(info.h * (px / info.w));
    var ctx = canvas.getContext && canvas.getContext('2d');
    if (!ctx) {
      setStatus('이 브라우저에서는 PNG를 만들 수 없습니다. 인쇄에서 “PDF로 저장”을 이용하세요.', 'warn');
      return;
    }
    SP.drawBoard(ctx, state, { pixelWidth: px });
    var name = SP.pngFileName(state);
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(function (blob) {
        var ok = blob ? downloadBlob(blob, name) : false;
        setStatus(ok ? 'PNG(' + canvas.width + '×' + canvas.height + ')로 저장했습니다.' : 'PNG 저장이 차단되었습니다.', ok ? 'ok' : 'error');
      }, 'image/png');
    } else {
      var ok = downloadBlob(new Blob([canvas.toDataURL('image/png')], { type: 'image/png' }), name);
      setStatus(ok ? 'PNG로 저장했습니다.' : 'PNG 저장이 차단되었습니다.', ok ? 'ok' : 'error');
    }
  }

  function doPrint() {
    var list = SP.validate(state);
    if (SP.hasErrors(list)) {
      var first = null;
      for (var i = 0; i < list.length; i += 1) if (list[i].level === 'error') { first = list[i]; break; }
      setStatus('인쇄 전에 채워야 할 항목이 있습니다 — ' + (first ? first.message : ''), 'error');
      return;
    }
    var page = $('printPage');
    if (page) page.textContent = SP.pageCss(state.format);
    renderBoard();
    setStatus('인쇄 창을 엽니다. 용지 “' + SP.formatOf(state.format).name.replace(/\s.*$/, '') + '”, 여백 “없음”으로 두세요.', 'ok');
    try { window.print(); } catch (e) { setStatus('이 브라우저에서는 인쇄 창을 열 수 없습니다.', 'error'); }
  }

  /* -------------------------------------------------------------- 부팅 */

  function fromQuery() {
    var search = (window.location && window.location.search) || '';
    if (!search) return null;
    var params = {};
    var parts = search.replace(/^\?/, '').split('&');
    for (var i = 0; i < parts.length; i += 1) {
      if (!parts[i]) continue;
      var kv = parts[i].split('=');
      params[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || '');
    }
    if (params.preset) {
      var preset = SP.presetState(params.preset);
      if (preset) {
        if (params.format) preset.format = SP.formatOf(params.format).id;
        return preset;
      }
    }
    if (!params.template && !params.theme && !params.format && params.sample !== '1') return null;
    var s = SP.blankState();
    if (params.template) s.template = SP.templateOf(params.template).id;
    if (params.sample === '1') s = SP.sampleState(s.template);
    if (params.theme) s.theme = SP.themeOf(params.theme).id;
    if (params.format) s.format = SP.formatOf(params.format).id;
    return s;
  }

  function boot() {
    var initial = fromQuery();
    state = initial || loadStored() || SP.blankState();
    state = SP.normalizeState(state);
    setText('saveStatus', '자동 저장 켜짐');
    renderAll();

    if (initial) setStatus('링크로 고른 설정을 불러왔습니다. 값을 바꾸면 바로 반영됩니다.', 'ok');
    else if (loadStored()) setStatus('이 브라우저에 저장된 내용을 불러왔습니다.', 'ok');
    else setStatus('상호와 와이파이 이름을 넣으면 QR 안내판이 바로 완성됩니다. 먼저 둘러보려면 “예시로 채워 보기”를 누르세요.', '');

    if (document.body) {
      document.body.addEventListener('input', onInput);
      document.body.addEventListener('change', onCheck);
      document.body.addEventListener('click', onClick);
    }
    if (window.addEventListener) window.addEventListener('resize', fitStage);
  }

  boot();
})();

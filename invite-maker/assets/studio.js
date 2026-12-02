/* 초대한장 스튜디오 — 입력 폼 ↔ 초대장 미리보기 · 공유 링크 · QR · 캘린더 · 단독 HTML */
(function () {
  'use strict';

  var I = window.Invite;
  if (!I) return;
  var KEY = 'inv:state.v1';
  var $ = function (id) { return document.getElementById(id); };

  var state = null;
  var saveTimer = null;
  var qrTimer = null;
  var copied = 0;

  /* --------------------------------------------------------------- 저장 */

  function loadStored() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return I.normalizeState(parsed);
    } catch (e) {
      return null;
    }
  }

  function save() {
    try {
      if (window.localStorage) window.localStorage.setItem(KEY, JSON.stringify(I.normalizeState(state)));
      var now = new Date();
      setText('saveStatus', '자동 저장됨 · ' + ('0' + now.getHours()).slice(-2) + ':' + ('0' + now.getMinutes()).slice(-2));
    } catch (e) {
      setText('saveStatus', '자동 저장을 쓰지 못했습니다(시크릿 모드 등)');
    }
  }

  function scheduleSave() {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }

  function setText(id, text) {
    var el = $(id);
    if (el) el.textContent = text;
  }

  function setStatus(message, kind) {
    var el = $('status');
    if (!el) return;
    el.textContent = message || '';
    if (kind) el.setAttribute('data-kind', kind);
    else el.removeAttribute('data-kind');
  }

  /* ----------------------------------------------------------- 경로 접근 */

  function getPath(path) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length; i++) {
      if (node === undefined || node === null) return '';
      node = node[parts[i]];
    }
    return node === undefined || node === null ? '' : node;
  }

  function setPath(path, value) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length - 1; i++) {
      var key = parts[i];
      if (!node[key] || typeof node[key] !== 'object') {
        node[key] = /^\d+$/.test(parts[i + 1]) ? [] : {};
      }
      node = node[key];
    }
    node[parts[parts.length - 1]] = value;
  }

  /* ------------------------------------------------------------- 공유 링크 */

  function baseUrl() {
    var loc = window.location || {};
    var origin = loc.origin || '';
    var path = loc.pathname || '/studio.html';
    if (!origin) return '';
    return origin + path.replace(/[^/]*$/, '');
  }

  function shareLink() {
    return baseUrl() + 'view.html?d=' + I.encodeInvite(state);
  }

  /* --------------------------------------------------------------- 렌더 */

  function renderPreview(immediateQr) {
    var link = shareLink();
    var stage = $('previewStage');
    if (stage) stage.innerHTML = I.renderCard(state, { qrText: link, interactive: true });
    var css = $('cardCss');
    if (css) css.textContent = I.cardCss();

    var input = $('shareLink');
    if (input) input.value = link;
    setText('linkLen', link.length + '자');
    var hint = I.urlHint(link);
    var hintEl = $('linkHint');
    if (hintEl) {
      hintEl.textContent = hint.text;
      hintEl.className = hint.level === 'ok' ? 'is-ok' : (hint.level === 'warn' ? 'is-warn' : 'is-over');
    }
    if (qrTimer) clearTimeout(qrTimer);
    if (immediateQr) renderQr(link);
    else qrTimer = setTimeout(function () { renderQr(link); }, 160);
    renderMeta();
    renderWarnings();
  }

  function renderQr(link) {
    var qr = $('qrBox');
    if (!qr) return;
    try {
      qr.innerHTML = I.qrSvg(link, { ecc: 'L', quiet: 2 });
    } catch (e) {
      qr.innerHTML = '<div class="muted" style="font-size:10.5px;text-align:center;padding:8px 2px">링크가 너무 길어 QR을 만들 수 없습니다</div>';
    }
  }

  function renderMeta() {
    var kind = I.kindOf(state.kind);
    var theme = I.themeOf(state.theme);
    var dd = I.ddayOf(state);
    setText('previewKind', kind.short);
    setText('previewTheme', theme.name);
    setText('previewDday', dd.label);
    var kinds = document.querySelectorAll('[data-kind]');
    for (var i = 0; i < kinds.length; i++) {
      kinds[i].setAttribute('aria-pressed', kinds[i].getAttribute('data-kind') === state.kind ? 'true' : 'false');
    }
    var themes = document.querySelectorAll('[data-theme]');
    for (var j = 0; j < themes.length; j++) {
      themes[j].setAttribute('aria-pressed', themes[j].getAttribute('data-theme') === state.theme ? 'true' : 'false');
    }
  }

  function renderWarnings() {
    var list = I.validate(state);
    var host = $('warnList');
    if (host) {
      var html = [];
      for (var i = 0; i < list.length; i++) {
        var mark = list[i].level === 'error' ? '!' : (list[i].level === 'warning' ? '△' : '·');
        html.push('<li data-level="' + list[i].level + '"><b>' + mark + '</b><span>' + I.escapeHtml(list[i].message) + '</span></li>');
      }
      host.innerHTML = html.join('');
    }
    setText('warnCount', list.length ? list.length + '개' : '0개');
    if (I.hasErrors(list)) {
      setStatus(list.filter(function (x) { return x.level === 'error'; })[0].message, 'error');
    } else {
      setStatus('공유할 준비가 됐습니다. 링크를 복사해 카톡·문자로 보내세요.', 'ok');
    }
  }

  function syncControls() {
    var inputs = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < inputs.length; i++) {
      var el = inputs[i];
      var value = getPath(el.getAttribute('data-bind'));
      el.value = value === undefined || value === null ? '' : String(value);
    }
  }

  /* ------------------------------------------------------------- 동작 */

  function copy(text, message) {
    if (!text) return;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(String(text));
      copied += 1;
      setStatus(message || '복사했습니다.', 'ok');
      return;
    }
    var ta = document.createElement('textarea');
    ta.value = String(text);
    document.body.appendChild(ta);
    try {
      if (ta.select) ta.select();
      document.execCommand('copy');
      setStatus(message || '복사했습니다.', 'ok');
    } catch (e) {
      setStatus('복사하지 못했습니다. 링크를 직접 선택해 주세요.', 'error');
    }
    if (ta.remove) ta.remove();
  }

  function downloadFile(name, content, type) {
    try {
      var blob = new Blob([content], { type: type || 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
    } catch (e) {
      setStatus('파일을 만들지 못했습니다. 브라우저를 바꿔 다시 시도해 주세요.', 'error');
    }
  }

  function switchKind(id) {
    if (!I.presetOf(id)) return;
    var keep = !I.isPresetState(state) && (state.title || state.venue || state.address);
    var message;
    if (keep) {
      state.kind = id;
      message = '내용은 그대로 두고 초대장 종류만 바꿨습니다. 항목 이름이 새 종류에 맞게 바뀝니다.';
    } else {
      state = I.presetState(id);
      message = '“' + I.kindOf(id).short + '” 예시를 불러왔습니다. 필요한 부분만 고치세요.';
    }
    syncControls();
    renderPreview();
    setStatus(message, 'ok');
    save();
  }

  function applySample() {
    state = I.presetState(state.kind);
    syncControls();
    renderPreview();
    save();
    setStatus('예시 내용을 불러왔습니다. 그대로 고쳐 쓰세요.', 'ok');
  }

  function resetAll() {
    if (typeof window.confirm === 'function' && !window.confirm('입력한 내용을 지우고 예시로 되돌릴까요?')) return;
    state = I.presetState('popup');
    try { if (window.localStorage) window.localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
    syncControls();
    renderPreview();
    setStatus('새 초대장으로 시작합니다.', 'ok');
  }

  /* ------------------------------------------------------------- 이벤트 */

  function onInput(e) {
    var el = e.target;
    var path = el && el.getAttribute ? el.getAttribute('data-bind') : null;
    if (!path) return;
    setPath(path, el.value);
    scheduleSave();
    renderPreview();
  }

  function onClick(e) {
    var el = e.target;
    if (!el || !el.closest) return;

    var kindBtn = el.closest('[data-kind]');
    if (kindBtn && kindBtn.getAttribute('data-kind')) {
      switchKind(kindBtn.getAttribute('data-kind'));
      return;
    }

    var themeBtn = el.closest('[data-theme]');
    if (themeBtn) {
      var id = themeBtn.getAttribute('data-theme');
      if (I.themeOf(id).id === id) {
        state.theme = id;
        renderPreview();
        save();
        setStatus('디자인을 바꿨습니다.', 'ok');
      }
      return;
    }

    var copyBtn = el.closest('[data-copy]');
    if (copyBtn) {
      var which = copyBtn.getAttribute('data-copy');
      copy(I.copyText(state, which), which === 'account' ? '계좌번호를 복사했습니다.' : '주소를 복사했습니다.');
      return;
    }

    var byId = el.getAttribute('id');
    if (byId === 'btnSample') { applySample(); return; }
    if (byId === 'btnCopyLink') { copy(shareLink(), '공유 링크를 복사했습니다. 카톡에 붙여 넣으세요.'); return; }
    if (byId === 'btnPrint') {
      if (typeof window.print === 'function') window.print();
      return;
    }
    if (byId === 'btnIcs') {
      var ics = I.buildICS(state, shareLink());
      if (!ics) { setStatus('날짜를 먼저 넣으면 캘린더 파일을 만들 수 있습니다.', 'error'); return; }
      downloadFile(I.fileName(state, 'ics'), ics, 'text/calendar;charset=utf-8');
      setStatus('캘린더 파일(.ics)을 내려받았습니다. 열면 일정에 바로 등록됩니다.', 'ok');
      return;
    }
    if (byId === 'btnHtml') {
      downloadFile(I.fileName(state, 'html'), I.renderStandalone(state, { url: shareLink() }), 'text/html;charset=utf-8');
      setStatus('단독 HTML 파일을 내려받았습니다. 파일 하나로 열리고 인쇄도 됩니다.', 'ok');
      return;
    }
    if (byId === 'btnNew') { resetAll(); return; }
  }

  function boot() {
    var fromUrl = null;
    try {
      var m = /[?&]d=(IV1\.[A-Za-z0-9_-]+)/.exec((window.location && window.location.search) || '');
      if (m) {
        var decoded = I.decodeInvite(m[1]);
        if (decoded.ok) fromUrl = decoded.state;
      }
    } catch (e) { /* ignore */ }
    state = fromUrl || loadStored() || I.presetState('popup');
    setText('saveStatus', '자동 저장 켜짐 · 이 브라우저에만');
    syncControls();
    renderPreview(true);
    if (fromUrl) setStatus('공유 링크의 초대장을 불러왔습니다. 고친 뒤 새 링크로 다시 공유하세요.', 'ok');
    if (document.body) {
      document.body.addEventListener('input', onInput);
      document.body.addEventListener('change', onInput);
      document.body.addEventListener('click', onClick);
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

/* 약관한장 스튜디오 — 입력 폼 ↔ 문서 미리보기 · 복사 · 인쇄 · 내보내기 */
(function () {
  'use strict';

  var TM = window.TM;
  var KEY = 'tm:state.v1';
  var $ = function (id) { return document.getElementById(id); };

  var state = null;
  var currentDoc = 'privacy';
  var active = [];

  /* ------------------------------------------------------------- 상태 */

  function loadStored() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.biz) return null;
      return TM.normalizeState(parsed);
    } catch (e) {
      return null;
    }
  }

  function save() {
    try {
      state = TM.normalizeState(state);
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

  function setStatus(message, kind) {
    var el = $('status');
    if (!el) return;
    el.textContent = message || '';
    if (kind) el.setAttribute('data-kind', kind);
    else el.removeAttribute('data-kind');
  }

  /* ----------------------------------------------------------- 경로 설정 */

  function setPath(path, value) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length - 1; i += 1) {
      if (!node[parts[i]] || typeof node[parts[i]] !== 'object') node[parts[i]] = {};
      node = node[parts[i]];
    }
    node[parts[parts.length - 1]] = value;
  }

  function getPath(path) {
    var parts = String(path).split('.');
    var node = state;
    for (var i = 0; i < parts.length; i += 1) {
      if (!node || typeof node !== 'object') return '';
      node = node[parts[i]];
    }
    return node === undefined || node === null ? '' : node;
  }

  /* ------------------------------------------------------------- 렌더 */

  function renderAll() {
    active = TM.activeDocs(state);
    var ids = active.map(function (d) { return d.id; });
    if (ids.indexOf(currentDoc) === -1) currentDoc = ids.length ? ids[0] : 'privacy';
    renderTabs();
    renderDoc();
    renderSummary();
    renderWarnings();
    renderPreviewBox();
    renderChips();
  }

  function renderTabs() {
    var tabs = [{ id: 'privacy', el: 'tabPrivacy' }, { id: 'terms', el: 'tabTerms' }, { id: 'commerce', el: 'tabCommerce' }];
    for (var i = 0; i < tabs.length; i += 1) {
      var btn = $(tabs[i].el);
      if (!btn) continue;
      var on = !!state.docs[tabs[i].id];
      btn.hidden = !on;
      btn.setAttribute('aria-pressed', tabs[i].id === currentDoc ? 'true' : 'false');
    }
  }

  function currentDocObj() {
    for (var i = 0; i < active.length; i += 1) if (active[i].id === currentDoc) return active[i];
    return active[0] || null;
  }

  function renderDoc() {
    var doc = currentDocObj();
    var host = $('docSheet');
    if (!host) return;
    if (!doc) {
      host.innerHTML = '<article class="ykw-doc"><div class="ykw-banner">문서를 1개 이상 선택하세요.</div></article>';
      setText('previewDoc', '문서 없음');
      return;
    }
    host.innerHTML = TM.renderHtml(doc, state, { sample: !!state.sample });
    setText('previewDoc', doc.name);
    var preset = TM.presetById(state.preset);
    setText('previewPreset', preset ? preset.emoji + ' ' + preset.name.split('·')[0] : '');
  }

  function renderSummary() {
    var doc = currentDocObj();
    setText('summaryCount', active.length + '종');
    if (!doc) {
      setText('statArticles', '0');
      setText('statChars', '0');
      setText('statItems', '0');
      return;
    }
    var st = TM.docStats(doc);
    setText('statArticles', st.articles);
    setText('statChars', st.chars.toLocaleString('ko-KR'));
    setText('statItems', state.privacy.items.length);
    var name = (state.biz.name || '').trim();
    setText('summaryNote', name
      ? name + ' · ' + TM.formatDateKo(state.date) + ' 시행 · ' + doc.name + ' 1종 기준'
      : '상호·연락처를 입력하면 문서가 완성됩니다.');
  }

  function renderWarnings() {
    var list = TM.validate(state);
    var host = $('warnList');
    if (!host) return;
    var errors = list.filter(function (w) { return w.level === 'error'; });
    var warns = list.filter(function (w) { return w.level === 'warn'; });
    setText('warnCount', list.length ? list.length + '건' : '이상 없음');
    if (!list.length) {
      host.innerHTML = '<p class="hint hint--ok">모든 필수 항목이 채워졌습니다. 인쇄하거나 복사해서 쓰세요.</p>';
      return;
    }
    host.innerHTML = list.map(function (w) {
      var mark = w.level === 'error' ? '⛔ ' : (w.level === 'warn' ? '· ' : 'ⓘ ');
      return '<p class="hint hint--' + (w.level === 'error' ? 'error' : (w.level === 'warn' ? 'warn' : 'ok')) + '">' +
        mark + TM.escapeHtml(w.message) + '</p>';
    }).join('');
    if (errors.length) setStatus('필수 항목 ' + errors.length + '개를 채워 주세요.', 'error');
  }

  function renderPreviewBox() {
    var doc = currentDocObj();
    var box = $('previewBox');
    if (box) box.value = doc ? TM.renderText(doc, state) : '';
  }

  function renderChips() {
    var chips = document.querySelectorAll('[data-preset]');
    for (var i = 0; i < chips.length; i += 1) {
      if (chips[i].tagName !== 'BUTTON') continue;
      chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-preset') === state.preset ? 'true' : 'false');
    }
  }

  /** 폼 전체를 상태 값으로 맞춘다 (불러오기·프리셋·예시 때) */
  function renderControls() {
    var bound = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < bound.length; i += 1) {
      var el = bound[i];
      var value = getPath(el.getAttribute('data-bind'));
      if (el.type === 'checkbox') el.checked = !!value;
      else el.value = value === '' || value === null ? '' : String(value);
    }
    var items = document.querySelectorAll('[data-item]');
    for (var j = 0; j < items.length; j += 1) {
      items[j].checked = state.privacy.items.indexOf(items[j].getAttribute('data-item')) !== -1;
    }
    var docs = document.querySelectorAll('[data-doc]');
    for (var k = 0; k < docs.length; k += 1) {
      docs[k].checked = !!state.docs[docs[k].getAttribute('data-doc')];
    }
    for (var p = 0; p < TM.PARTNERS.length; p += 1) {
      var pn = TM.PARTNERS[p];
      var conf = state.privacy.partners[pn.id] || { on: false, company: '' };
      var box = document.querySelector('[data-partner="' + pn.id + '"]');
      if (box) box.checked = !!conf.on;
      var input = document.querySelector('[data-partner-company="' + pn.id + '"]');
      if (input) {
        input.value = conf.company || '';
        input.disabled = !conf.on;
      }
    }
    var custom = $('customYears');
    if (custom) custom.disabled = state.privacy.retention !== 'custom';
    var renew = $('termsAutoRenew');
    if (renew) renew.disabled = !state.terms.paid;
    renderChips();
  }

  function afterEdit() {
    save();
    renderAll();
  }

  /* ------------------------------------------------------------- 입력 */

  function onInput(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    var bind = el.getAttribute('data-bind');
    if (bind) {
      var value = el.type === 'checkbox' ? !!el.checked : el.value;
      if (bind === 'privacy.customYears') value = Math.max(1, Math.min(10, Number(String(value).replace(/[^0-9]/g, '')) || 1));
      if (bind === 'commerce.withdrawDays') value = Number(value) || 7;
      setPath(bind, value);
      if (bind.indexOf('biz.') === 0) state.sample = false;
      afterEdit();
      return;
    }
    var company = el.getAttribute('data-partner-company');
    if (company) {
      if (!state.privacy.partners[company]) state.privacy.partners[company] = { on: false, company: '' };
      state.privacy.partners[company].company = el.value;
      state.privacy.partners[company].on = true;
      var box = document.querySelector('[data-partner="' + company + '"]');
      if (box && !box.checked) box.checked = true;
      afterEdit();
    }
  }

  function onChange(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var docKey = el.getAttribute('data-doc');
    if (docKey) {
      var next = {};
      var any = false;
      for (var i = 0; i < TM.DOC_LIST.length; i += 1) {
        var id = TM.DOC_LIST[i];
        next[id] = id === docKey ? !!el.checked : !!state.docs[id];
        if (next[id]) any = true;
      }
      if (!any) {
        next[docKey] = true;
        el.checked = true;
      }
      state.docs = next;
      afterEdit();
      if (!any) setStatus('문서는 1개 이상 선택해야 합니다.', 'warn');
      return;
    }

    var itemKey = el.getAttribute('data-item');
    if (itemKey) {
      var list = state.privacy.items.slice();
      var at = list.indexOf(itemKey);
      if (el.checked && at === -1) list.push(itemKey);
      if (!el.checked && at !== -1) list.splice(at, 1);
      state.privacy.items = list;
      afterEdit();
      return;
    }

    var partnerKey = el.getAttribute('data-partner');
    if (partnerKey) {
      if (!state.privacy.partners[partnerKey]) state.privacy.partners[partnerKey] = { on: false, company: '' };
      state.privacy.partners[partnerKey].on = !!el.checked;
      var input = document.querySelector('[data-partner-company="' + partnerKey + '"]');
      if (input) input.disabled = !el.checked;
      if (el.checked && input && !input.value) {
        var def = TM.partnerById(partnerKey);
        if (def && def.company) {
          input.value = def.company;
          state.privacy.partners[partnerKey].company = def.company;
        }
      }
      afterEdit();
      return;
    }

    var bind = el.getAttribute('data-bind');
    if (bind) {
      var value = el.type === 'checkbox' ? !!el.checked : el.value;
      if (bind === 'biz.bizNo') {
        value = TM.formatBizNo(el.value);
        el.value = value;
      }
      if (bind === 'biz.phone') {
        value = TM.formatPhone(el.value);
        el.value = value;
      }
      if (bind === 'privacy.customYears') {
        value = Math.max(1, Math.min(10, Number(String(el.value).replace(/[^0-9]/g, '')) || 1));
        el.value = String(value);
      }
      if (bind === 'commerce.withdrawDays') value = Number(el.value) || 7;
      setPath(bind, value);
      if (bind === 'privacy.retention') {
        var custom = $('customYears');
        if (custom) custom.disabled = value !== 'custom';
      }
      if (bind === 'terms.paid') {
        var renew = $('termsAutoRenew');
        if (renew) renew.disabled = !value;
        if (!value) {
          renew.checked = false;
          state.terms.autoRenew = false;
        }
      }
      if (bind === 'commerce.digitalNoRefund') {
        setStatus(value ? '디지털 상품은 열람 후 환불이 제한됩니다. 구매 전에 상품 상세에도 같은 내용을 표시하세요.' : '', value ? 'warn' : '');
      }
      if (bind.indexOf('biz.') === 0) state.sample = false;
      afterEdit();
    }
  }

  /* ------------------------------------------------------------- 클릭 */

  function onClick(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var preset = el.getAttribute('data-preset');
    if (preset) {
      applyPreset(preset);
      return;
    }

    var tab = el.getAttribute('data-tab');
    if (tab) {
      if (!state.docs[tab] || tab === currentDoc) return;
      currentDoc = tab;
      renderTabs();
      renderDoc();
      renderSummary();
      renderPreviewBox();
      setStatus('', '');
      var preview = $('preview');
      if (preview && preview.scrollIntoView) preview.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    switch (el.id) {
      case 'btnSample': applySample(); break;
      case 'btnPrint': doPrint(); break;
      case 'btnCopyText': copyCurrent('text'); break;
      case 'btnCopyMd': copyCurrent('md'); break;
      case 'btnCopyHtml': copyCurrent('html'); break;
      case 'btnDownloadHtml': downloadCurrent(); break;
      case 'btnDownloadAll': downloadAll(); break;
      case 'btnCopyAll': copyAll(); break;
      default: break;
    }
  }

  function applyPreset(id) {
    var preset = TM.presetById(id);
    if (!preset) return;
    state = TM.applyPreset(state, id);
    renderControls();
    afterEdit();
    setStatus('“' + preset.name + '”에 맞는 조항과 기본값으로 바꿨습니다. 상호·연락처는 그대로 둡니다.', 'ok');
  }

  function applySample() {
    var keepDocs = state.docs;
    state = TM.sampleState(state.preset);
    state.docs = keepDocs;
    renderControls();
    afterEdit();
    setStatus('예시 값을 채웠습니다. 상호·연락처를 내 정보로 바꾸면 예시 표시가 사라집니다.', 'ok');
  }

  /* ------------------------------------------------------------- 도구 */

  function copyText(text, done) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        return;
      }
    } catch (e) { /* 아래 fallback */ }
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

  function copyCurrent(kind) {
    var doc = currentDocObj();
    if (!doc) {
      setStatus('문서를 1개 이상 선택하세요.', 'error');
      return;
    }
    var text = kind === 'md' ? TM.renderMarkdown(doc, state)
      : kind === 'html' ? TM.renderHtml(doc, state, { sample: state.sample })
        : TM.renderText(doc, state);
    copyText(text, function (ok) {
      setStatus(ok
        ? doc.name + '을(를) ' + (kind === 'md' ? '마크다운' : kind === 'html' ? 'HTML 코드' : '일반 텍스트') + '로 복사했습니다.'
        : '복사가 차단되었습니다. 아래 “복사해서 붙일 곳”에서 직접 선택해 복사하세요.', ok ? 'ok' : 'warn');
      if (ok) {
        var box = $('previewBox');
        if (box) box.value = text;
      }
    });
  }

  function copyAll() {
    if (!active.length) return;
    var chunks = active.map(function (doc) { return TM.renderText(doc, state); });
    var text = chunks.join('\n' + '─'.repeat(24) + '\n\n');
    copyText(text, function (ok) {
      setStatus(ok ? active.length + '종 문서를 텍스트로 복사했습니다.' : '복사가 차단되었습니다. 각 문서를 열어 직접 복사하세요.', ok ? 'ok' : 'warn');
    });
  }

  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'text/html;charset=utf-8' });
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

  function downloadCurrent() {
    var doc = currentDocObj();
    if (!doc) return;
    var ok = download(TM.fileName(doc, state), TM.renderStandalone(doc, state));
    setStatus(ok ? doc.name + '를 HTML 파일로 저장했습니다. 브라우저에서 열어 인쇄하면 PDF가 됩니다.' : '파일 저장이 차단되었습니다.', ok ? 'ok' : 'error');
  }

  function downloadAll() {
    if (!active.length) return;
    var ok = download(TM.allFileName(state), TM.renderStandaloneAll(active, state));
    setStatus(ok ? active.length + '종을 한 파일로 저장했습니다.' : '파일 저장이 차단되었습니다.', ok ? 'ok' : 'error');
  }

  function doPrint() {
    var list = TM.validate(state);
    if (TM.hasErrors(list)) {
      var first = list.filter(function (w) { return w.level === 'error'; })[0];
      setStatus('인쇄 전에 필수 항목을 채워 주세요 — ' + (first ? first.message : ''), 'error');
      return;
    }
    setStatus('인쇄 창을 엽니다. “PDF로 저장”을 고르면 A4 문서가 됩니다.', 'ok');
    try { window.print(); } catch (e) { setStatus('이 브라우저에서는 인쇄를 열 수 없습니다.', 'error'); }
  }

  /* ------------------------------------------------------------- 부팅 */

  function boot() {
    state = loadStored() || TM.blankState();
    if (!state.biz.name) currentDoc = 'privacy';
    renderControls();
    renderAll();
    if (!state.biz.name) setStatus('상호와 연락처를 입력하면 문서 3종이 바로 완성됩니다. 예시로 먼저 둘러보려면 “예시 값으로 채워 보기”를 누르세요.', '');
    else setStatus('이 브라우저에 저장된 내용을 불러왔습니다.', 'ok');

    if (document.body) {
      document.body.addEventListener('input', onInput);
      document.body.addEventListener('change', onChange);
      document.body.addEventListener('click', onClick);
    }
  }

  boot();
})();

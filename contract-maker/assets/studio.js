/* 서명한장 스튜디오 — 입력 폼 ↔ 계약서 미리보기 · 서명 패드 · 인쇄 · 내보내기 */
(function () {
  'use strict';

  var CM = window.CM;
  var KEY = 'cm:state.v1';
  var $ = function (id) { return document.getElementById(id); };

  var state = null;
  var pads = { a: null, b: null };

  /* ------------------------------------------------------------ 저장 */

  function loadStored() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return null;
      return CM.normalizeState(parsed);
    } catch (e) {
      return null;
    }
  }

  function save() {
    try {
      state = CM.normalizeState(state);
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

  /* ---------------------------------------------------------- 경로 접근 */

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

  /* ------------------------------------------------------------ 렌더 */

  function renderAll() {
    renderTypeChips();
    renderDoc();
    renderSummary();
    renderWarnings();
    renderPreviewBox();
    renderSignatureState();
    renderPayNotes();
  }

  function renderTypeChips() {
    var chips = document.querySelectorAll('[data-type]');
    for (var i = 0; i < chips.length; i += 1) {
      if (chips[i].tagName !== 'BUTTON') continue;
      chips[i].setAttribute('aria-pressed', chips[i].getAttribute('data-type') === state.type ? 'true' : 'false');
    }
    var groups = document.querySelectorAll('[data-group]');
    for (var g = 0; g < groups.length; g += 1) {
      groups[g].hidden = groups[g].getAttribute('data-group') !== state.type;
    }
    var t = CM.typeById(state.type);
    if (t) {
      setText('roleALabel', t.roleA);
      setText('roleBLabel', t.roleB);
      setText('sigALabel', t.roleA.replace(/\(.*\)$/, '').replace(/\(갑\)|\(을\)/, ''));
      setText('sigBLabel', t.roleB.replace(/\(.*\)$/, '').replace(/\(갑\)|\(을\)/, ''));
    }
  }

  function renderDoc() {
    var host = $('docSheet');
    if (!host) return;
    var doc = CM.buildDoc(state);
    host.innerHTML = CM.renderHtml(doc, state);
    setText('previewDoc', doc.name);
    var sigCount = (state.sig.a ? 1 : 0) + (state.sig.b ? 1 : 0);
    setText('previewSig', sigCount ? '서명 ' + sigCount + '/2' : '서명 전');
  }

  function renderSummary() {
    var doc = CM.buildDoc(state);
    var st = CM.docStats(doc);
    setText('statArticles', st.articles);
    setText('statChars', st.chars.toLocaleString('ko-KR'));
    var sigCount = (state.sig.a ? 1 : 0) + (state.sig.b ? 1 : 0);
    setText('statSign', sigCount + '/2');
    setText('summaryCount', CM.typeById(state.type) ? CM.typeById(state.type).short : '초안');

    var lines = CM.summaryOf(state).lines;
    var host = $('summaryLines');
    if (host) {
      host.innerHTML = lines.map(function (row) {
        return '<div><dt>' + CM.escapeHtml(row[0]) + '</dt><dd>' + CM.escapeHtml(String(row[1])) + '</dd></div>';
      }).join('');
    }
    var aName = (state.partyA.name || '').trim();
    var bName = (state.partyB.name || '').trim();
    setText('summaryNote', aName || bName
      ? (aName || '갑') + ' ↔ ' + (bName || '을') + ' · ' + CM.formatDateKo(state.date)
      : '당사자와 조건을 입력하면 문서가 완성됩니다.');
  }

  function renderWarnings() {
    var list = CM.validate(state);
    var host = $('warnList');
    if (!host) return;
    setText('warnCount', list.length ? list.length + '건' : '이상 없음');
    if (!list.length) {
      host.innerHTML = '<p class="hint hint--ok">모든 필수 항목이 채워졌습니다. 인쇄하거나 HTML로 저장하세요.</p>';
      return;
    }
    host.innerHTML = list.map(function (w) {
      var mark = w.level === 'error' ? '⛔ ' : (w.level === 'warn' ? '· ' : 'ⓘ ');
      var kind = w.level === 'error' ? 'error' : (w.level === 'warn' ? 'warn' : 'ok');
      return '<p class="hint hint--' + kind + '">' + mark + CM.escapeHtml(w.message) + '</p>';
    }).join('');
  }

  function renderPreviewBox() {
    var box = $('previewBox');
    if (box) box.value = CM.renderText(CM.buildDoc(state), state);
  }

  function renderPayNotes() {
    var f = state.freelance;
    if (f.total > 0) {
      var pay = CM.freelancePay(f.total, f.depositRate);
      var delay = CM.delayInfo(f.total, f.delayRate, f.delayCap);
      setText('payNote', '선금 ' + pay.rate + '% ' + CM.won(pay.deposit) + ' · 잔금 ' + pay.balanceRate + '% ' + CM.won(pay.balance) +
        ' · 지체상금 1일 ' + CM.won(delay.perDay) + ' (상한 ' + CM.won(delay.max) + ')');
    } else {
      setText('payNote', '대금을 입력하면 선금·잔금과 지체상금이 계산됩니다.');
    }
    var st = state.staff;
    if (st.payAmount > 0) {
      var payS = CM.staffPay(st.payType, st.payAmount, st.hoursPerDay, st.days);
      if (st.insurance === 'four') {
        setText('staffNote', '총 ' + (st.payType === 'hourly' ? payS.hours + '시간' : payS.days + '일') + ' · 예상 급여 ' + CM.won(payS.gross) + ' (4대보험 가입)');
      } else {
        var wh = CM.withholding(payS.gross);
        setText('staffNote', '총 ' + (st.payType === 'hourly' ? payS.hours + '시간' : payS.days + '일') + ' · 예상 급여 ' + CM.won(payS.gross) +
          ' · 3.3% 공제 후 ' + CM.won(wh.net) + ' (소득세 ' + CM.won(wh.income) + ' + 지방소득세 ' + CM.won(wh.local) + ')');
      }
    } else {
      setText('staffNote', '시급·시간을 입력하면 예상 급여가 계산됩니다.');
    }
  }

  function renderSignatureState() {
    setText('sigAState', state.sig.a ? '서명됨 — 지우면 문서에서도 사라집니다.' : (state.sig.stampA.on ? '직인으로 대신합니다.' : '아직 서명하지 않았습니다.'));
    setText('sigBState', state.sig.b ? '서명됨 — 지우면 문서에서도 사라집니다.' : (state.sig.stampB.on ? '직인으로 대신합니다.' : '아직 서명하지 않았습니다.'));
    var a = $('stampAText');
    if (a && document.activeElement !== a) a.value = state.sig.stampA.text || '';
    var b = $('stampBText');
    if (b && document.activeElement !== b) b.value = state.sig.stampB.text || '';
    var aOn = $('stampAOn');
    if (aOn) aOn.checked = !!state.sig.stampA.on;
    var bOn = $('stampBOn');
    if (bOn) bOn.checked = !!state.sig.stampB.on;
  }

  /** 폼 전체를 상태 값으로 맞춘다 (불러오기·문서 전환·예시) */
  function renderControls() {
    var bound = document.querySelectorAll('[data-bind]');
    for (var i = 0; i < bound.length; i += 1) {
      var el = bound[i];
      var value = getPath(el.getAttribute('data-bind'));
      if (el.type === 'checkbox') el.checked = !!value;
      else el.value = value === '' || value === null || value === undefined ? '' : String(value);
    }
    var chans = document.querySelectorAll('[data-channel]');
    for (var j = 0; j < chans.length; j += 1) {
      chans[j].checked = state.consent.channels.indexOf(chans[j].getAttribute('data-channel')) !== -1;
    }
    var fee = $('cFeeAmount');
    if (fee) fee.disabled = state.consent.compensation !== 'fee';
    var pen = $('nPenaltyAmount');
    if (pen) pen.disabled = state.nda.penaltyMode !== 'fixed';
    renderTypeChips();
    renderSignatureState();
  }

  function afterEdit() {
    save();
    renderAll();
  }

  /* ------------------------------------------------------------ 입력 */

  function onInput(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var bind = el.getAttribute('data-bind');
    if (bind) {
      if (bind === 'sig.color') return;
      var value = el.type === 'checkbox' ? !!el.checked : el.value;
      setPath(bind, value);
      if (bind.indexOf('partyA.') === 0 || bind.indexOf('partyB.') === 0) state.sample = false;
      afterEdit();
      return;
    }

    var stampText = el.getAttribute('data-stamp-text');
    if (stampText) {
      state.sig[stampText === 'a' ? 'stampA' : 'stampB'].text = el.value;
      afterEdit();
    }
  }

  function onChange(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var channel = el.getAttribute('data-channel');
    if (channel) {
      var list = state.consent.channels.slice();
      var at = list.indexOf(channel);
      if (el.checked && at === -1) list.push(channel);
      if (!el.checked && at !== -1) list.splice(at, 1);
      state.consent.channels = list;
      afterEdit();
      return;
    }

    var stamp = el.getAttribute('data-stamp');
    if (stamp) {
      var key = stamp === 'a' ? 'stampA' : 'stampB';
      state.sig[key].on = !!el.checked;
      afterEdit();
      return;
    }

    var bind = el.getAttribute('data-bind');
    if (!bind) return;
    var value = el.type === 'checkbox' ? !!el.checked : el.value;

    if (bind === 'partyA.bizNo' || bind === 'partyB.bizNo') {
      value = CM.formatBizNo(el.value);
      el.value = value;
    }
    if (bind === 'partyA.phone' || bind === 'partyB.phone') {
      value = CM.formatPhone(el.value);
      el.value = value;
    }
    if (bind === 'sig.shape' || bind === 'sig.color') {
      setPath(bind, el.value);
      afterEdit();
      return;
    }

    setPath(bind, value);

    if (bind === 'consent.compensation') {
      var fee = $('cFeeAmount');
      if (fee) fee.disabled = value !== 'fee';
    }
    if (bind === 'nda.penaltyMode') {
      var pen = $('nPenaltyAmount');
      if (pen) pen.disabled = value !== 'fixed';
    }
    if (bind === 'freelance.depositRate') {
      // 선금 비율을 바꾸면 잔금 비율은 문서에서 자동으로 반대값이 됩니다.
    }
    if (bind.indexOf('partyA.') === 0 || bind.indexOf('partyB.') === 0) state.sample = false;
    afterEdit();
  }

  /* --------------------------------------------------------- 서명 패드 */

  function setupPad(key) {
    var canvas = $(key === 'a' ? 'sigACanvas' : 'sigBCanvas');
    if (!canvas) return;
    var pad = {
      key: key,
      canvas: canvas,
      strokes: [],
      current: null,
      ctx: null,
      dirty: false
    };
    try {
      pad.ctx = canvas.getContext ? canvas.getContext('2d') : null;
    } catch (e) {
      pad.ctx = null;
    }
    if (pad.ctx) {
      pad.ctx.lineCap = 'round';
      pad.ctx.lineJoin = 'round';
      pad.ctx.strokeStyle = '#16203a';
      pad.ctx.lineWidth = 3.2;
    }
    canvas.addEventListener('pointerdown', function (ev) { padDown(pad, ev); });
    canvas.addEventListener('pointermove', function (ev) { padMove(pad, ev); });
    canvas.addEventListener('pointerup', function (ev) { padUp(pad, ev); });
    canvas.addEventListener('pointerleave', function (ev) { padUp(pad, ev); });
    canvas.addEventListener('pointercancel', function (ev) { padUp(pad, ev); });
    pads[key] = pad;
    drawPad(pad);
  }

  function padPoint(pad, ev) {
    var canvas = pad.canvas;
    var rect = canvas.getBoundingClientRect ? canvas.getBoundingClientRect() : { left: 0, top: 0, width: canvas.width, height: canvas.height };
    var w = rect.width || canvas.width;
    var h = rect.height || canvas.height;
    return {
      x: (ev.clientX - rect.left) * (canvas.width / w),
      y: (ev.clientY - rect.top) * (canvas.height / h)
    };
  }

  function padDown(pad, ev) {
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    if (ev.preventDefault) ev.preventDefault();
    if (pad.canvas.setPointerCapture && ev.pointerId !== undefined) {
      try { pad.canvas.setPointerCapture(ev.pointerId); } catch (e) { /* 무시 */ }
    }
    var p = padPoint(pad, ev);
    pad.current = [p];
    pad.strokes.push(pad.current);
    pad.dirty = true;
    drawPad(pad);
  }

  function padMove(pad, ev) {
    if (!pad.current) return;
    if (ev.preventDefault) ev.preventDefault();
    pad.current.push(padPoint(pad, ev));
    drawPad(pad);
  }

  function padUp(pad, ev) {
    if (!pad.current) return;
    pad.current = null;
    storeSignature(pad);
  }

  function drawPad(pad) {
    var ctx = pad.ctx;
    if (!ctx || !pad.canvas) return;
    ctx.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
    for (var i = 0; i < pad.strokes.length; i += 1) {
      var pts = pad.strokes[i];
      if (!pts.length) continue;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      if (pts.length === 1) {
        ctx.lineTo(pts[0].x + 0.1, pts[0].y + 0.1);
      } else {
        for (var j = 1; j < pts.length - 1; j += 1) {
          var midX = (pts[j].x + pts[j + 1].x) / 2;
          var midY = (pts[j].y + pts[j + 1].y) / 2;
          ctx.quadraticCurveTo(pts[j].x, pts[j].y, midX, midY);
        }
        ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      }
      ctx.stroke();
    }
  }

  /** 그린 획의 여백을 잘라 서명 PNG를 만든다. 실패하면 캔버스 전체를 쓴다. */
  function signatureImage(pad) {
    var pts = [];
    for (var i = 0; i < pad.strokes.length; i += 1) {
      for (var j = 0; j < pad.strokes[i].length; j += 1) pts.push(pad.strokes[i][j]);
    }
    if (!pts.length) return '';
    var minX = pts[0].x, maxX = pts[0].x, minY = pts[0].y, maxY = pts[0].y;
    for (var k = 1; k < pts.length; k += 1) {
      minX = Math.min(minX, pts[k].x); maxX = Math.max(maxX, pts[k].x);
      minY = Math.min(minY, pts[k].y); maxY = Math.max(maxY, pts[k].y);
    }
    var padPx = 10;
    minX = Math.max(0, minX - padPx);
    minY = Math.max(0, minY - padPx);
    maxX = Math.min(pad.canvas.width, maxX + padPx);
    maxY = Math.min(pad.canvas.height, maxY + padPx);
    var w = Math.max(1, Math.round(maxX - minX));
    var h = Math.max(1, Math.round(maxY - minY));
    try {
      var out = document.createElement('canvas');
      if (!out || !out.getContext) throw new Error('canvas 없음');
      out.width = w;
      out.height = h;
      var ctx = out.getContext('2d');
      if (!ctx) throw new Error('2d 없음');
      ctx.drawImage(pad.canvas, minX, minY, w, h, 0, 0, w, h);
      return out.toDataURL('image/png');
    } catch (e) {
      return pad.canvas.toDataURL ? pad.canvas.toDataURL('image/png') : '';
    }
  }

  function storeSignature(pad) {
    if (!pad.dirty) return;
    var url = '';
    try {
      url = signatureImage(pad);
    } catch (e) {
      url = '';
    }
    state.sig[pad.key] = CM.signatureUrl(url);
    afterEdit();
  }

  function clearPad(pad) {
    pad.strokes = [];
    pad.current = null;
    pad.dirty = false;
    state.sig[pad.key] = '';
    drawPad(pad);
    afterEdit();
  }

  function undoPad(pad) {
    pad.strokes.pop();
    pad.current = null;
    drawPad(pad);
    if (pad.strokes.length) {
      pad.dirty = true;
      storeSignature(pad);
    } else {
      pad.dirty = false;
      state.sig[pad.key] = '';
      afterEdit();
    }
  }

  function loadSignatureToPad(pad, url) {
    if (!pad || !pad.ctx || !url) return;
    var img = typeof Image === 'function' ? new Image() : null;
    if (img) {
      img.onload = function () {
        pad.ctx.clearRect(0, 0, pad.canvas.width, pad.canvas.height);
        pad.ctx.drawImage(img, 0, 0, pad.canvas.width, pad.canvas.height);
      };
      img.src = url;
      pad.dirty = true;
    }
  }

  /* ------------------------------------------------------------ 클릭 */

  function onClick(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;

    var type = el.getAttribute('data-type');
    if (type && el.tagName === 'BUTTON') {
      if (type === state.type) return;
      switchType(type);
      return;
    }

    var padAct = el.getAttribute('data-pad-act');
    if (padAct) {
      var pad = pads[el.getAttribute('data-pad')];
      if (!pad) return;
      if (padAct === 'clear') clearPad(pad);
      if (padAct === 'undo') undoPad(pad);
      return;
    }

    switch (el.id) {
      case 'btnSample': applySample(); break;
      case 'btnNew': startNew(); break;
      case 'btnPrint': case 'btnPrint2': doPrint(); break;
      case 'btnCopyText': case 'btnCopyAll': copyText(); break;
      case 'btnDownloadHtml': case 'btnDownload2': downloadCurrent(); break;
      default: break;
    }
  }

  function switchType(type) {
    var t = CM.typeById(type);
    if (!t) return;
    state = CM.applyPreset(state, type);
    renderControls();
    afterEdit();
    setStatus('“' + t.name + '”로 바꿨습니다. 당사자 정보는 그대로 두었습니다.', 'ok');
  }

  function applySample() {
    var keepA = state.sig.a;
    var keepB = state.sig.b;
    state = CM.sampleState(state.type);
    state.sig.a = keepA;
    state.sig.b = keepB;
    renderControls();
    afterEdit();
    setStatus('예시 값을 채웠습니다. 이름·금액을 내 정보로 바꾸면 예시 표시가 사라집니다.', 'ok');
  }

  function startNew() {
    var ok = true;
    try {
      if (typeof window.confirm === 'function') ok = window.confirm('이 브라우저에 저장된 내용을 지우고 새 문서를 시작할까요?');
    } catch (e) { ok = true; }
    if (!ok) return;
    state = CM.blankState();
    for (var key in pads) {
      if (!pads[key]) continue;
      pads[key].strokes = [];
      pads[key].dirty = false;
      drawPad(pads[key]);
    }
    renderControls();
    afterEdit();
    setStatus('새 문서를 시작했습니다.', 'ok');
  }

  /* ------------------------------------------------------------ 도구 */

  function copyToClipboard(text, done) {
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

  function copyText() {
    var text = CM.renderText(CM.buildDoc(state), state);
    copyToClipboard(text, function (ok) {
      setStatus(ok ? '계약서 전문을 텍스트로 복사했습니다. 카톡·메일에 붙여 넣어 확인받으세요.' : '복사가 차단되었습니다. 아래 “카톡·메일로 보낼 초안”에서 직접 선택해 복사하세요.', ok ? 'ok' : 'warn');
      var box = $('previewBox');
      if (ok && box) box.value = text;
    });
  }

  function download(name, text) {
    try {
      var blob = new Blob([text], { type: 'text/html;charset=utf-8' });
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
    var doc = CM.buildDoc(state);
    var ok = download(CM.fileName(doc, state), CM.renderStandalone(doc, state));
    setStatus(ok
      ? doc.name + '를 HTML 파일 하나로 저장했습니다. 서명 이미지까지 들어 있어 그대로 열어 인쇄하거나 상대방에게 보낼 수 있습니다.'
      : '파일 저장이 차단되었습니다.', ok ? 'ok' : 'error');
  }

  function doPrint() {
    var list = CM.validate(state);
    if (CM.hasErrors(list)) {
      var first = list.filter(function (w) { return w.level === 'error'; })[0];
      setStatus('인쇄 전에 필수 항목을 채워 주세요 — ' + (first ? first.message : ''), 'error');
      return;
    }
    setStatus('인쇄 창을 엽니다. “PDF로 저장”을 고르면 A4 계약서가 됩니다.', 'ok');
    try { window.print(); } catch (e) { setStatus('이 브라우저에서는 인쇄를 열 수 없습니다.', 'error'); }
  }

  /* ------------------------------------------------------------ 부팅 */

  function boot() {
    state = loadStored() || CM.blankState();
    setupPad('a');
    setupPad('b');
    renderControls();
    renderAll();
    loadSignatureToPad(pads.a, state.sig.a);
    loadSignatureToPad(pads.b, state.sig.b);

    if (!state.partyA.name && !state.partyB.name) {
      setStatus('갑·을 이름을 입력하면 계약서가 바로 완성됩니다. 먼저 둘러보려면 “예시 값으로 채워 보기”를 누르세요.', '');
    } else {
      setStatus('이 브라우저에 저장된 내용을 불러왔습니다.', 'ok');
    }

    if (document.body) {
      document.body.addEventListener('input', onInput);
      document.body.addEventListener('change', onChange);
      document.body.addEventListener('click', onClick);
    }
  }

  boot();
})();

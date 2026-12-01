/* 자료담 작성 화면 — 진행률 · 필수 검증 · 동의 · 제출 코드/파일 생성 */
(function () {
  'use strict';

  var JD = window.JD;
  var $ = function (id) { return document.getElementById(id); };
  var STORE = 'jaryodam.fill.';

  var form = null;
  var token = '';
  var answers = {};
  var lastPkg = null;
  var cards = {};

  /* ------------------------------------------------------------- 저장 */

  function storeKey() { return STORE + JD.hash(token); }

  function saveDraft() {
    try {
      localStorage.setItem(storeKey(), JSON.stringify({
        a: answers,
        n: $('whoName') ? $('whoName').value : '',
        c: $('whoContact') ? $('whoContact').value : '',
        k: $('consent') ? $('consent').checked : false
      }));
    } catch (e) { /* 저장소 차단 환경 */ }
  }

  function restoreDraft() {
    try {
      var raw = localStorage.getItem(storeKey());
      if (!raw) return null;
      var obj = JSON.parse(raw);
      return obj && typeof obj === 'object' ? obj : null;
    } catch (e) {
      return null;
    }
  }

  /* ------------------------------------------------------------- 헤더 */

  function renderHead() {
    var stats = JD.formStats(form);
    $('fTitle').textContent = form.title || '자료 요청';
    $('fStudio').textContent = form.studio || '담당자';
    $('consentStudio').textContent = form.studio || '담당자';

    var sub = [];
    if (form.client) sub.push(form.client + '님');
    sub.push('필수 ' + stats.required + '개 · 전체 ' + stats.total + '개');
    sub.push('약 3분');
    $('fSub').textContent = sub.join(' · ');

    var chips = $('fChips');
    chips.textContent = '';
    var chip = document.createElement('span');
    chip.className = 'chip-s';
    chip.textContent = '항목 ' + stats.total + '개';
    chips.appendChild(chip);

    var req = document.createElement('span');
    req.className = 'chip-s';
    req.textContent = '필수 ' + stats.required + '개';
    chips.appendChild(req);

    if (form.due) {
      var dd = JD.dday(form.due, JD.todayStamp());
      var due = document.createElement('span');
      due.className = 'chip-s';
      due.setAttribute('data-kind', dd.overdue ? 'over' : 'due');
      due.textContent = '마감 ' + form.due + ' · ' + dd.label;
      chips.appendChild(due);
    }

    if (form.note) {
      $('fillNote').hidden = false;
      $('fillNoteText').textContent = form.note;
    }

    $('itemSummary').textContent = '항목 ' + stats.total + '개 · 필수 ' + stats.required + '개' +
      (form.note ? ' · 안내 메모 있음' : '');
  }

  /* ------------------------------------------------------------- 항목 */

  function controlFor(item, index) {
    var input;
    if (item.kind === 'long') {
      input = document.createElement('textarea');
      input.rows = 4;
    } else {
      input = document.createElement('input');
      input.type = item.kind === 'url' ? 'url' : (item.kind === 'date' ? 'date' : 'text');
    }
    input.value = answers[item.id] || '';
    input.setAttribute('data-id', item.id);
    input.id = 'a-' + item.id;
    input.setAttribute('aria-label', (index + 1) + '. ' + item.label);
    if (item.kind === 'url') input.placeholder = 'https://…';
    else if (item.kind === 'date') { /* 날짜 선택 */ }
    else input.placeholder = item.hint ? '예: ' + JD.oneLine(item.hint, 40) : '입력';
    input.addEventListener('input', function () {
      answers[item.id] = input.value;
      var card = cards[item.id];
      if (card && JD.clean(input.value, JD.MAX_ANSWER)) card.setAttribute('data-missing', '0');
      updateProgress();
      saveDraft();
    });
    input.addEventListener('change', function () {
      answers[item.id] = input.value;
      updateProgress();
      saveDraft();
    });
    return input;
  }

  function renderItems() {
    var host = $('itemList');
    host.textContent = '';
    cards = {};
    form.items.forEach(function (item, index) {
      var card = document.createElement('div');
      card.className = 'qcard';
      card.setAttribute('data-id', item.id);
      card.setAttribute('data-missing', '0');
      cards[item.id] = card;

      var top = document.createElement('div');
      top.className = 'qcard__top';
      var no = document.createElement('span');
      no.className = 'qcard__no';
      no.textContent = String(index + 1) + '.';
      var h3 = document.createElement('h3');
      h3.textContent = item.label;
      top.appendChild(no);
      top.appendChild(h3);
      if (item.required) {
        var tag = document.createElement('span');
        tag.className = 'pill pill--miss';
        tag.textContent = '필수';
        top.appendChild(tag);
      }
      card.appendChild(top);

      if (item.hint) {
        var hint = document.createElement('p');
        hint.className = 'qcard__hint';
        hint.textContent = item.hint;
        card.appendChild(hint);
      }

      card.appendChild(controlFor(item, index));

      var err = document.createElement('p');
      err.className = 'qcard__err';
      err.textContent = '필수 항목입니다. 내용을 적어 주세요.';
      card.appendChild(err);

      host.appendChild(card);
    });
  }

  /* ------------------------------------------------------------- 진행률 */

  function updateProgress() {
    var state = JD.answerState(form, answers);
    var pct = state.percent;
    var fill = $('progressFill');
    if (fill) fill.style.width = pct + '%';
    var bar = $('progressBar');
    if (bar) bar.setAttribute('aria-valuenow', String(pct));
    $('progressPct').textContent = pct + '%';
    $('progressText').textContent = '필수 ' + state.filledRequired + '/' + state.requiredCount +
      ' · 전체 ' + state.filledCount + '/' + state.total;
    return state;
  }

  /* ------------------------------------------------------------- 오류 */

  function showErrors(result) {
    var box = $('errors');
    var lines = [];
    if (result.needName) lines.push('작성자 이름을 적어 주세요.');
    if (result.missingRequired.length) {
      lines.push('필수 항목 ' + result.missingRequired.length + '개가 비어 있습니다: ' +
        result.missingRequired.join(', '));
    }
    if (result.needConsent) lines.push('자료 전달 동의에 체크해 주세요.');
    result.warnings.forEach(function (w) { lines.push('확인: ' + w); });

    box.innerHTML = '<strong>보내기 전에 확인해 주세요</strong><ul>' +
      lines.map(function (line) { return '<li>' + JD.escapeHtml(line) + '</li>'; }).join('') + '</ul>';
    box.className = 'errors is-open';
  }

  function clearErrors() {
    var box = $('errors');
    box.textContent = '';
    box.className = 'errors';
  }

  function markMissing(labels) {
    form.items.forEach(function (item) {
      var card = cards[item.id];
      if (!card) return;
      var missing = item.required && labels.indexOf(item.label) >= 0 && !JD.clean(answers[item.id], JD.MAX_ANSWER);
      card.setAttribute('data-missing', missing ? '1' : '0');
    });
  }

  function focusFirstMissing() {
    for (var i = 0; i < form.items.length; i++) {
      var item = form.items[i];
      if (item.required && !JD.clean(answers[item.id], JD.MAX_ANSWER)) {
        var el = $('a-' + item.id);
        if (el && el.focus) { el.focus(); if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
        return;
      }
    }
    if (!$('whoName').value && $('whoName').focus) $('whoName').focus();
  }

  /* ------------------------------------------------------------- 제출 */

  function submit() {
    var result = JD.validate(form, answers, {
      consent: $('consent').checked,
      name: $('whoName').value
    });
    if (!result.ok) {
      markMissing(result.missingRequired);
      showErrors(result);
      focusFirstMissing();
      return false;
    }
    clearErrors();
    var code = JD.makePackage(form, answers, {
      consent: true,
      name: $('whoName').value,
      contact: $('whoContact').value
    });
    lastPkg = JD.parsePackage(code);
    if (!lastPkg) {
      showErrors({ needName: false, missingRequired: [], needConsent: false, warnings: ['코드를 만들지 못했습니다. 내용을 줄이고 다시 시도해 주세요.'] });
      return false;
    }
    showResult(code);
    return true;
  }

  function showResult(code) {
    $('resultCode').value = code;
    var s = lastPkg.state;
    var host = $('resultStats');
    host.textContent = '';
    [
      '필수 ' + s.filledRequired + '/' + s.requiredCount + ' 완료',
      '전체 ' + s.filledCount + '/' + s.total,
      '제출 ' + lastPkg.when
    ].forEach(function (text, i) {
      var chip = document.createElement('span');
      chip.className = 'chip-s';
      if (i === 0) chip.setAttribute('data-kind', 'due');
      chip.textContent = text;
      host.appendChild(chip);
    });

    $('fillWrap').hidden = true;
    $('resultCard').hidden = false;
    $('resultStatus').textContent = '';
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }

  /* ------------------------------------------------------------- 복사·저장 */

  function fallbackCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      if (area.select) area.select();
      if (document.execCommand) document.execCommand('copy');
      area.remove();
    } catch (e) { /* 무시 */ }
  }

  function copyText(text, message) {
    if (!text) return;
    var done = function () { $('resultStatus').textContent = message; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else {
      fallbackCopy(text);
      done();
    }
  }

  function downloadText(name, text, mime) {
    try {
      var blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return true;
    } catch (e) {
      $('resultStatus').textContent = '파일을 만들지 못했습니다. 브라우저를 확인해 주세요.';
      return false;
    }
  }

  function baseName() {
    return '자료담-' + JD.safeFileName(form.title, '자료') + '-' + JD.fileStamp();
  }

  /* ------------------------------------------------------------- 시작 */

  function bind() {
    $('whoName').addEventListener('input', function () { saveDraft(); });
    $('whoContact').addEventListener('input', function () { saveDraft(); });
    $('consent').addEventListener('change', function () { saveDraft(); });
    $('btnSubmit').addEventListener('click', submit);

    $('btnCopyCode').addEventListener('click', function () {
      copyText($('resultCode').value, '코드를 복사했습니다. 담당자에게 그대로 보내 주세요.');
    });
    $('btnCopySummary').addEventListener('click', function () {
      if (!lastPkg) return;
      copyText(JD.packageToText(lastPkg, { code: $('resultCode').value }), '카톡용 요약과 코드를 복사했습니다.');
    });
    $('btnDownloadJson').addEventListener('click', function () {
      if (!lastPkg) return;
      var json = JD.packageToJSON(lastPkg);
      if (downloadText(baseName() + '.json', json, 'application/json')) {
        $('resultStatus').textContent = 'JSON 파일을 저장했습니다. 코드 대신 이 파일을 보내도 됩니다.';
      }
    });
    $('btnDownloadText').addEventListener('click', function () {
      if (!lastPkg) return;
      if (downloadText(baseName() + '.txt', JD.packageToText(lastPkg, { code: $('resultCode').value }), 'text/plain')) {
        $('resultStatus').textContent = '텍스트 요약을 저장했습니다.';
      }
    });
    $('btnEdit').addEventListener('click', function () {
      $('resultCard').hidden = true;
      $('fillWrap').hidden = false;
      updateProgress();
      if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
    });
  }

  function init() {
    token = JD.extractToken((location.hash || '') + (location.search || ''));
    form = JD.decodeForm(token);
    if (!form) {
      $('loadError').hidden = false;
      $('fillWrap').hidden = true;
      $('resultCard').hidden = true;
      return;
    }
    var draft = restoreDraft();
    if (draft && draft.a && typeof draft.a === 'object') answers = draft.a;
    if (draft && draft.n) $('whoName').value = draft.n;
    else if (form.client) $('whoName').value = form.client;
    if (draft && draft.c) $('whoContact').value = draft.c;
    if (draft && draft.k) $('consent').checked = true;

    renderHead();
    renderItems();
    bind();
    updateProgress();
    $('fillWrap').hidden = false;
    $('loadError').hidden = true;
  }

  if (document.readyState && document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

/* 자료담 스튜디오 — 요청서 편집 · 수집 링크 · 카톡/메일 문구 · 받은 자료 정리 */
(function () {
  'use strict';

  var JD = window.JD;
  var STORE_KEY = 'jaryodam.studio.v1';
  var $ = function (id) { return document.getElementById(id); };

  var items = [];
  var presetId = 'web';
  var presetBtns = {};
  var dirty = false;
  var lastPkg = null;

  /* ------------------------------------------------------------- 공통 */

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function setStatus(message, kind, el) {
    var target = el || $('status');
    if (!target) return;
    target.textContent = message || '';
    if (kind) target.setAttribute('data-kind', kind);
    else target.removeAttribute('data-kind');
  }

  function findPresetItems(id) {
    var p = JD.preset(id);
    return p.items.map(function (it, i) {
      return {
        id: 'q' + (i + 1) + JD.hash(id + i).slice(0, 3),
        label: it.label, hint: it.hint, required: it.required === true, kind: it.kind || 'text'
      };
    });
  }

  function applyPreset(id) {
    var p = JD.preset(id);
    if (!p) return;
    presetId = id;
    items = findPresetItems(id);
    if ($('fTitle')) $('fTitle').value = p.title;
    dirty = false;
  }

  function readForm() {
    return {
      v: JD.VERSION,
      title: $('fTitle') ? $('fTitle').value : '',
      studio: $('fStudio') ? $('fStudio').value : '',
      client: $('fClient') ? $('fClient').value : '',
      due: $('fDue') ? $('fDue').value : '',
      note: $('fNote') ? $('fNote').value : '',
      items: items.map(function (it) {
        return { id: it.id, label: it.label, hint: it.hint, required: it.required, kind: it.kind };
      })
    };
  }

  function writeForm(form) {
    var f = JD.normalizeForm(form);
    $('fTitle').value = f.title;
    $('fStudio').value = f.studio;
    $('fClient').value = f.client;
    $('fDue').value = f.due;
    $('fNote').value = f.note;
    items = f.items.map(function (it) { return clone(it); });
  }

  function fillBase() {
    var href = '';
    try { href = String(location.href || ''); } catch (e) { href = ''; }
    if (!href) {
      var origin = (typeof location !== 'undefined' && location.origin) ? location.origin : 'https://heebumk-spec.github.io';
      var path = (typeof location !== 'undefined' && location.pathname) ? location.pathname : '/client-intake/studio.html';
      href = origin + path;
    }
    return href.replace(/studio\.html.*$/, '').replace(/index\.html.*$/, '') + 'fill.html';
  }

  /* ------------------------------------------------------------- 저장 */

  function save(form) {
    try { localStorage.setItem(STORE_KEY, JD.encodeForm(form)); } catch (e) { /* 저장소 차단 환경 */ }
  }

  function restore() {
    try {
      var saved = localStorage.getItem(STORE_KEY);
      var form = saved ? JD.decodeForm(saved) : null;
      if (!form) return false;
      writeForm(form);
      presetId = '';
      return true;
    } catch (e) {
      return false;
    }
  }

  /* ------------------------------------------------------------- 프리셋 */

  function renderPresets() {
    var host = $('presetList');
    if (!host) return;
    host.textContent = '';
    presetBtns = {};
    JD.PRESETS.forEach(function (p) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'preset-btn';
      btn.setAttribute('data-preset', p.id);
      btn.setAttribute('aria-pressed', p.id === presetId ? 'true' : 'false');
      presetBtns[p.id] = btn;
      btn.textContent = p.name;
      var small = document.createElement('small');
      small.textContent = p.tag + ' · 항목 ' + p.items.length + '개';
      btn.appendChild(small);
      btn.addEventListener('click', function () {
        if (items.some(function (it) { return JD.clean(it.label, 80); })) {
          if (typeof confirm === 'function' && !confirm('지금 항목을 ' + p.name + ' 프리셋으로 바꿀까요? 수정한 내용은 사라집니다.')) return;
        }
        applyPreset(p.id);
        syncPresets();
        renderItems();
        updateAll();
        setStatus(p.name + ' 프리셋을 불러왔습니다.');
      });
      host.appendChild(btn);
    });
  }

  function syncPresets() {
    Object.keys(presetBtns).forEach(function (id) {
      presetBtns[id].setAttribute('aria-pressed', id === presetId ? 'true' : 'false');
    });
  }

  /* ------------------------------------------------------------- 항목 편집 */

  function buildRow(item, index) {
    var row = document.createElement('div');
    row.className = 'item-row';
    row.setAttribute('data-id', item.id);

    var no = document.createElement('div');
    no.className = 'item-row__no';
    no.textContent = String(index + 1);

    var main = document.createElement('div');
    main.className = 'item-row__main';

    var label = document.createElement('input');
    label.type = 'text';
    label.maxLength = JD.LIMITS.label;
    label.value = item.label || '';
    label.placeholder = '항목 이름 (예: 사업자등록증 사본)';
    label.setAttribute('aria-label', (index + 1) + '번 항목 이름');
    label.setAttribute('data-act', 'label');
    label.addEventListener('input', function () { item.label = label.value; updateAll(); });

    var hint = document.createElement('input');
    hint.type = 'text';
    hint.maxLength = JD.LIMITS.hint;
    hint.value = item.hint || '';
    hint.placeholder = '예시·안내 문구 (선택) — 예: 카톡으로 파일 보내고 파일명만 적어 주세요';
    hint.setAttribute('aria-label', (index + 1) + '번 항목 안내 문구');
    hint.setAttribute('data-act', 'hint');
    hint.addEventListener('input', function () { item.hint = hint.value; updateAll(); });

    var meta = document.createElement('div');
    meta.className = 'item-row__meta';

    var kind = document.createElement('select');
    kind.setAttribute('aria-label', (index + 1) + '번 항목 입력 방식');
    kind.setAttribute('data-act', 'kind');
    JD.KINDS.forEach(function (k) {
      var opt = document.createElement('option');
      opt.value = k.id;
      opt.textContent = k.name;
      kind.appendChild(opt);
    });
    kind.value = item.kind || 'text';
    kind.addEventListener('change', function () { item.kind = kind.value; updateAll(); });

    var reqWrap = document.createElement('label');
    reqWrap.className = 'req-toggle';
    var req = document.createElement('input');
    req.type = 'checkbox';
    req.checked = item.required === true;
    req.setAttribute('data-act', 'req');
    req.addEventListener('change', function () { item.required = req.checked; updateAll(); });
    var reqText = document.createElement('span');
    reqText.textContent = '필수';
    reqWrap.appendChild(req);
    reqWrap.appendChild(reqText);

    var actions = document.createElement('div');
    actions.className = 'item-row__actions';

    var up = document.createElement('button');
    up.type = 'button';
    up.className = 'icon-btn';
    up.setAttribute('data-act', 'up');
    up.setAttribute('aria-label', (index + 1) + '번 항목 위로');
    up.textContent = '↑';
    up.addEventListener('click', function () { moveItem(index, -1); });

    var down = document.createElement('button');
    down.type = 'button';
    down.className = 'icon-btn';
    down.setAttribute('data-act', 'down');
    down.setAttribute('aria-label', (index + 1) + '번 항목 아래로');
    down.textContent = '↓';
    down.addEventListener('click', function () { moveItem(index, 1); });

    var del = document.createElement('button');
    del.type = 'button';
    del.className = 'icon-btn';
    del.setAttribute('data-act', 'del');
    del.setAttribute('aria-label', (index + 1) + '번 항목 삭제');
    del.textContent = '×';
    del.addEventListener('click', function () {
      items.splice(index, 1);
      renderItems();
      updateAll();
      setStatus('항목을 삭제했습니다.');
    });

    actions.appendChild(up);
    actions.appendChild(down);
    actions.appendChild(del);
    meta.appendChild(kind);
    meta.appendChild(reqWrap);
    meta.appendChild(actions);
    main.appendChild(label);
    main.appendChild(hint);
    main.appendChild(meta);
    row.appendChild(no);
    row.appendChild(main);
    return row;
  }

  function moveItem(index, delta) {
    var to = index + delta;
    if (to < 0 || to >= items.length) return;
    var moved = items.splice(index, 1)[0];
    items.splice(to, 0, moved);
    renderItems();
    updateAll();
  }

  function renderItems() {
    var host = $('itemList');
    if (!host) return;
    host.textContent = '';
    items.forEach(function (item, index) {
      host.appendChild(buildRow(item, index));
    });
  }

  function updateCounts(form) {
    var stats = JD.formStats(form);
    $('itemCount').textContent = items.length + ' / ' + JD.FREE_ITEM_LIMIT;
    $('cTitle').textContent = JD.clean(form.title, 80).length + '/' + JD.LIMITS.title;
    $('cNote').textContent = JD.clean(form.note, 500).length + '/' + JD.LIMITS.note;

    var atLimit = !JD.canAddItem(items.length);
    $('btnAddItem').disabled = atLimit;
    $('freeLimitNote').textContent = atLimit
      ? '무료 플랜 한도(10개)입니다. 프로 플랜에서 무제한으로 열립니다.'
      : '무료 플랜은 항목 ' + JD.FREE_ITEM_LIMIT + '개까지 · 지금 ' + stats.total + '개 사용';

    var blank = items.length - stats.total;
    setStatus(
      blank > 0
        ? '이름이 빈 항목 ' + blank + '개는 링크에서 빠집니다.'
        : '항목 ' + stats.total + '개 · 필수 ' + stats.required + '개 준비됨',
      blank > 0 ? 'warn' : null
    );
  }

  /* ------------------------------------------------------------- 미리보기 */

  function renderPreview(form) {
    var host = $('formPreview');
    if (!host) return;
    host.textContent = '';

    var head = document.createElement('div');
    head.className = 'pv-head';
    var title = document.createElement('strong');
    title.textContent = form.title || '자료 요청';
    var sub = document.createElement('span');
    var bits = [];
    if (form.studio) bits.push(form.studio);
    if (form.client) bits.push(form.client + '님');
    if (form.due) bits.push('마감 ' + form.due + ' (' + JD.dday(form.due, JD.todayStamp()).label + ')');
    bits.push('필수 ' + JD.formStats(form).required + '개');
    sub.textContent = bits.join(' · ');
    head.appendChild(title);
    head.appendChild(sub);
    host.appendChild(head);

    form.items.forEach(function (it, index) {
      var row = document.createElement('div');
      row.className = 'pv-item';
      var no = document.createElement('span');
      no.className = 'pv-item__no';
      no.textContent = String(index + 1);
      var body = document.createElement('div');
      var name = document.createElement('b');
      name.textContent = it.label || '(이름 없는 항목 · 링크에서 빠짐)';
      if (it.required) {
        var req = document.createElement('span');
        req.className = 'req';
        req.textContent = '필수';
        name.appendChild(req);
      }
      body.appendChild(name);
      if (it.hint) {
        var hint = document.createElement('small');
        hint.textContent = it.hint;
        body.appendChild(hint);
      }
      row.appendChild(no);
      row.appendChild(body);
      host.appendChild(row);
    });

    if (!form.items.length) {
      var empty = document.createElement('p');
      empty.className = 'small muted';
      empty.textContent = '항목을 1개 이상 넣어 주세요.';
      host.appendChild(empty);
    }
  }

  /* ------------------------------------------------------------- 링크 */

  function updateLink(form) {
    var url = JD.buildFillUrl(fillBase(), form);
    var stats = JD.formStats(form);
    $('linkOut').value = stats.total ? url : '';
    $('btnPreview').setAttribute('href', stats.total ? url : 'fill.html');
    $('msgPreview').textContent = JD.requestMessage(form, stats.total ? url : '', 'kakao');

    var warn = null;
    if (!stats.total) warn = 'link';
    else if (url.length > 3000) warn = 'long';

    if (warn === 'link') {
      $('linkMeta').textContent = '항목을 1개 이상 넣어 주세요';
    } else if (warn === 'long') {
      $('linkMeta').textContent = '항목 ' + stats.total + '개 · 링크 ' + url.length + '자 (길어서 일부 앱에서 잘릴 수 있음)';
    } else {
      $('linkMeta').textContent = '항목 ' + stats.total + '개 · 필수 ' + stats.required + '개 · 링크 ' + url.length + '자';
    }
    if (warn) $('linkMeta').setAttribute('data-kind', 'warn');
    else $('linkMeta').removeAttribute('data-kind');
    return url;
  }

  function updateAll() {
    var form = readForm();
    updateCounts(form);
    renderPreview(form);
    updateLink(form);
    save(form);
  }

  /* ------------------------------------------------------------- 복사·저장 */

  function fallbackCopy(text) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', 'readonly');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      if (area.select) area.select();
      if (document.execCommand) document.execCommand('copy');
      area.remove();
    } catch (e) { /* 무시 */ }
  }

  function copyText(text, message) {
    if (!text) {
      setStatus('복사할 내용이 없습니다. 항목을 먼저 넣어 주세요.', 'warn');
      return Promise.resolve(false);
    }
    var done = function () { setStatus(message || '복사했습니다.'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { done(); return true; }, function () {
        fallbackCopy(text);
        done();
        return true;
      });
    }
    fallbackCopy(text);
    done();
    return Promise.resolve(true);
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
      setStatus('다운로드를 만들지 못했습니다. 브라우저를 확인해 주세요.', 'error');
      return false;
    }
  }

  /* ------------------------------------------------------------- 수거함 */

  function renderDoc(pkg) {
    var s = pkg.state;
    var esc = JD.escapeHtml;
    var due = pkg.form.due ? ' · 마감 ' + esc(pkg.form.due) + ' (' + esc(JD.dday(pkg.form.due, JD.todayStamp()).label) + ')' : '';
    var html = '';
    html += '<div class="doc" id="printDoc">';
    html += '<div class="doc__head">';
    html += '<h3>' + esc(pkg.form.title || '자료 정리') + '</h3>';
    html += '<div class="doc__meta">';
    if (pkg.who.name) html += '<span>작성자 ' + esc(pkg.who.name) + (pkg.who.contact ? ' (' + esc(pkg.who.contact) + ')' : '') + '</span>';
    if (pkg.form.studio) html += '<span>보낸 곳 ' + esc(pkg.form.studio) + '</span>';
    if (pkg.form.client) html += '<span>의뢰인 ' + esc(pkg.form.client) + '</span>';
    html += '<span>제출 ' + esc(pkg.when || '-') + due + '</span>';
    html += '<span>필수 ' + s.filledRequired + '/' + s.requiredCount + ' · 전체 ' + s.filledCount + '/' + s.total + ' (' + s.percent + '%)</span>';
    html += '<span>동의 ' + (pkg.consent ? '예' : '아니오') + '</span>';
    html += '</div></div>';
    html += '<table><thead><tr><th class="no">#</th><th>항목</th><th>구분</th><th>상태</th><th>내용</th></tr></thead><tbody>';
    s.rows.forEach(function (row, i) {
      var pill = row.filled ? '<span class="pill pill--ok">완료</span>'
        : (row.required ? '<span class="pill pill--miss">미입력</span>' : '<span class="pill pill--opt">선택</span>');
      html += '<tr data-missing="' + (row.required && !row.filled ? '1' : '0') + '">';
      html += '<td class="no">' + (i + 1) + '</td>';
      html += '<td>' + esc(row.label) + '</td>';
      html += '<td>' + (row.required ? '필수' : '선택') + '</td>';
      html += '<td>' + pill + '</td>';
      html += '<td class="content">' + (row.filled ? esc(row.value) : '<span class="muted">—</span>') + '</td>';
      html += '</tr>';
    });
    html += '</tbody></table>';
    if (s.missingRequired.length) {
      html += '<div class="doc__missing"><strong>아직 받지 못한 필수 항목 ' + s.missingRequired.length + '개</strong>' +
        s.missingRequired.map(function (r) { return esc(r.label); }).join(' · ') + '</div>';
    }
    if (pkg.form.note) {
      html += '<div class="doc__meta" style="padding:10px 16px;border-top:1px solid var(--line)"><span>요청 메모: ' + esc(pkg.form.note) + '</span></div>';
    }
    html += '</div>';
    $('inboxResult').innerHTML = html;
  }

  function loadInbox() {
    var text = $('inboxInput').value;
    if (!JD.clean(text, 4000)) {
      setStatus('코드를 먼저 붙여넣어 주세요.', 'warn', $('inboxStatus'));
      return null;
    }
    var pkg = JD.parsePackage(text);
    if (!pkg) {
      setStatus('코드를 읽지 못했습니다. JD1로 시작하는 코드 전체를 복사했는지 확인해 주세요.', 'error', $('inboxStatus'));
      return null;
    }
    lastPkg = pkg;
    renderDoc(pkg);
    var missing = pkg.state.missingRequired.length;
    setStatus(
      '불러왔습니다 · 필수 ' + pkg.state.filledRequired + '/' + pkg.state.requiredCount + ' 완료' +
      (missing ? ' · 미입력 ' + missing + '개' : ' · 모든 필수 항목 도착'),
      missing ? 'warn' : null,
      $('inboxStatus')
    );
    return pkg;
  }

  /* ------------------------------------------------------------- 바인딩 */

  function bindMeta() {
    ['fTitle', 'fStudio', 'fClient', 'fDue', 'fNote'].forEach(function (id) {
      var el = $(id);
      if (!el) return;
      el.addEventListener('input', function () { dirty = true; updateAll(); });
      el.addEventListener('change', function () { dirty = true; updateAll(); });
    });
  }

  function bindTools() {
    $('btnAddItem').addEventListener('click', function () {
      if (!JD.canAddItem(items.length)) {
        setStatus('무료 플랜은 항목 ' + JD.FREE_ITEM_LIMIT + '개까지입니다. 프로 플랜(오픈 준비 중)에서 무제한이 열립니다.', 'warn');
        return;
      }
      items.push({ id: JD.uid('q'), label: '', hint: '', required: false, kind: 'text' });
      renderItems();
      updateAll();
      if (!items.some(function (it) { return !JD.clean(it.label, JD.LIMITS.label); })) {
        setStatus('항목을 추가했습니다.');
      }
    });

    $('btnCopyLink').addEventListener('click', function () {
      if (!JD.formStats(readForm()).total) {
        setStatus('항목을 1개 이상 넣어 주세요.', 'warn');
        return;
      }
      copyText($('linkOut').value, '수집 링크를 복사했습니다. 카톡·메일에 붙여넣으세요.');
    });
    $('btnCopyKakao').addEventListener('click', function () {
      if (!JD.formStats(readForm()).total) {
        setStatus('항목을 1개 이상 넣어 주세요.', 'warn');
        return;
      }
      var form = readForm();
      copyText(JD.requestMessage(form, $('linkOut').value, 'kakao'), '카톡 문구를 복사했습니다.');
    });
    $('btnCopyMail').addEventListener('click', function () {
      if (!JD.formStats(readForm()).total) {
        setStatus('항목을 1개 이상 넣어 주세요.', 'warn');
        return;
      }
      var form = readForm();
      copyText(JD.requestMessage(form, $('linkOut').value, 'mail'), '메일 문구를 복사했습니다.');
    });

    $('btnLoadInbox').addEventListener('click', loadInbox);

    $('btnInboxPrint').addEventListener('click', function () {
      if (!lastPkg) { setStatus('먼저 자료를 불러와 주세요.', 'warn', $('inboxStatus')); return; }
      if (typeof window.print === 'function') window.print();
    });

    $('btnInboxMd').addEventListener('click', function () {
      if (!lastPkg) { setStatus('먼저 자료를 불러와 주세요.', 'warn', $('inboxStatus')); return; }
      var name = JD.safeFileName(lastPkg.form.title, '자료담') + '-' + JD.fileStamp() + '.md';
      if (downloadText(name, JD.packageToMarkdown(lastPkg), 'text/markdown')) {
        setStatus('Markdown 파일을 저장했습니다.', null, $('inboxStatus'));
      }
    });

    $('btnInboxReset').addEventListener('click', function () {
      lastPkg = null;
      $('inboxInput').value = '';
      $('inboxResult').textContent = '';
      var empty = document.createElement('div');
      empty.className = 'doc__empty';
      empty.textContent = '아직 불러온 자료가 없습니다. 위에 코드를 붙여넣고 불러오기를 눌러 주세요.';
      $('inboxResult').appendChild(empty);
      setStatus('', null, $('inboxStatus'));
    });
  }

  /* ------------------------------------------------------------- 시작 */

  function init() {
    var m = /[#&]p=([a-z]+)/.exec(location.hash || '');
    var restored = false;
    if (m && JD.preset(m[1])) {
      applyPreset(m[1]);
      restored = true;
    } else {
      restored = restore();
    }
    if (!restored) applyPreset('web');

    renderPresets();
    bindMeta();
    renderItems();
    bindTools();
    updateAll();
    if (!lastPkg) setStatus('항목을 다듬고 링크를 복사해 의뢰인에게 보내세요.');
  }

  if (document.readyState && document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

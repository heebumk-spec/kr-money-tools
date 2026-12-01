/* 문서한장 스튜디오 — 편집 폼 ↔ 미리보기 · 저장 · 내보내기 */
(function () {
  'use strict';

  var QM = window.QM;
  var KEY = 'qm:doc.v1';
  var $ = function (id) { return document.getElementById(id); };

  var doc = null;
  var totals = null;

  /* ------------------------------------------------------------- 상태 */

  function loadStored() {
    try {
      var raw = window.localStorage && window.localStorage.getItem(KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) return null;
      return QM.normalizeDoc(parsed);
    } catch (e) {
      return null;
    }
  }

  function save() {
    try {
      if (window.localStorage) window.localStorage.setItem(KEY, JSON.stringify(doc));
      var now = new Date();
      var hh = ('0' + now.getHours()).slice(-2);
      var mm = ('0' + now.getMinutes()).slice(-2);
      setText('saveStatus', '자동 저장됨 · ' + hh + ':' + mm);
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

  /* ------------------------------------------------------------- 렌더 */

  function renderAll() {
    totals = QM.calcTotals(doc.items, doc.taxMode);
    renderSheet();
    renderSummary();
    renderWarnings();
    renderChips();
    renderKakao();
  }

  function renderSheet() {
    var host = $('docSheet');
    if (host) host.innerHTML = QM.sheetHtml(doc, totals);
    setText('previewType', (QM.DOC_TYPES[doc.type] || QM.DOC_TYPES.quote).name);
    setText('previewMode', (QM.TAX_MODES[doc.taxMode] || QM.TAX_MODES.separate).short);
  }

  function renderSummary() {
    var c = totals;
    var rows = [];
    if (c.mode === 'withholding') {
      rows.push(['청구금액', QM.won(c.total), '']);
      rows.push(['소득세 3%', '-' + QM.won(c.withholding.income), 'minus']);
      rows.push(['지방소득세 0.3%', '-' + QM.won(c.withholding.local), 'minus']);
      rows.push(['실지급액', QM.won(c.net), 'strong']);
    } else {
      rows.push(['공급가액', QM.won(c.supply), '']);
      rows.push([c.mode === 'included' ? '부가세(포함)' : '부가세(10%)', QM.won(c.vat), '']);
      rows.push(['합계금액', QM.won(c.total), 'strong']);
    }
    var html = rows.map(function (r) {
      return '<div class="sumrow' + (r[2] ? ' sumrow--' + r[2] : '') + '"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>';
    }).join('');
    var host = $('summaryBody');
    if (host) host.innerHTML = html;
    setText('summaryKorean', QM.amountInKorean(c.total));
    setText('summaryCount', '품목 ' + c.count + '건');
  }

  function renderWarnings() {
    var list = QM.validate(doc);
    var host = $('warnList');
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<p class="hint hint--ok">확인할 항목이 없습니다. 이대로 인쇄하거나 PDF로 저장하세요.</p>';
      setText('warnCount', '');
      return;
    }
    host.innerHTML = list.map(function (w) {
      return '<p class="hint hint--' + (w.level === 'error' ? 'error' : 'warn') + '">' +
        (w.level === 'error' ? '⛔ ' : '· ') + QM.escapeHtml(w.message) + '</p>';
    }).join('');
    setText('warnCount', list.length + '건');
  }

  function renderChips() {
    var typeButtons = document.querySelectorAll('[data-type]');
    for (var i = 0; i < typeButtons.length; i++) {
      var el = typeButtons[i];
      if (el.tagName !== 'BUTTON') continue;
      el.setAttribute('aria-pressed', el.getAttribute('data-type') === doc.type ? 'true' : 'false');
    }
    var taxButtons = document.querySelectorAll('[data-tax]');
    for (var j = 0; j < taxButtons.length; j++) {
      var tb = taxButtons[j];
      if (tb.tagName !== 'BUTTON') continue;
      tb.setAttribute('aria-pressed', tb.getAttribute('data-tax') === doc.taxMode ? 'true' : 'false');
    }
    var presetButtons = document.querySelectorAll('[data-preset]');
    for (var k = 0; k < presetButtons.length; k++) {
      var pb = presetButtons[k];
      if (pb.tagName !== 'BUTTON') continue;
      pb.setAttribute('aria-pressed', doc.sample === true && doc.preset === pb.getAttribute('data-preset') ? 'true' : 'false');
    }
    var t = QM.DOC_TYPES[doc.type] || QM.DOC_TYPES.quote;
    setText('dDateLabel', t.dateLabel);
    setText('dExtraLabel', t.extraLabel);
    var extraInput = $('dExtra');
    if (extraInput) extraInput.setAttribute('placeholder', t.extraPlaceholder);
    var mode = QM.TAX_MODES[doc.taxMode] || QM.TAX_MODES.separate;
    setText('taxDesc', mode.desc);
    setText('stampHint', QM.stampTextOf(doc) ? '직인 글자: ' + QM.stampTextOf(doc) : '대표자명을 입력하면 직인이 만들어집니다.');
  }

  function renderKakao() {
    var el = $('kakaoPreview');
    if (el) el.value = QM.shareText(doc, totals);
  }

  function renderItems() {
    var host = $('itemRows');
    if (!host) return;
    host.innerHTML = '';
    doc.items.forEach(function (item, index) {
      host.appendChild(buildRow(item, index));
    });
    var atLimit = doc.items.length >= QM.MAX_ITEMS;
    var addBtn = $('btnAddItem');
    if (addBtn) addBtn.disabled = atLimit;
    setText('freeLimitNote', atLimit
      ? '무료 플랜은 품목 ' + QM.MAX_ITEMS + '개까지입니다. 더 필요한 양식은 프로(오픈 준비 중)에서 안내합니다.'
      : '무료 플랜 품목 ' + doc.items.length + ' / ' + QM.MAX_ITEMS + '개');
  }

  function buildRow(item, index) {
    var row = document.createElement('div');
    row.className = 'item-row';
    row.setAttribute('data-row', String(index));

    var no = document.createElement('span');
    no.className = 'item-row__no';
    no.textContent = String(index + 1);
    row.appendChild(no);

    var main = document.createElement('div');
    main.className = 'item-row__main';

    var name = document.createElement('input');
    name.className = 'item-row__name';
    name.type = 'text';
    name.value = item.name;
    name.setAttribute('data-f', 'name');
    name.setAttribute('data-i', String(index));
    name.setAttribute('placeholder', '품명 (예: 브랜드 로고 디자인)');
    name.setAttribute('aria-label', (index + 1) + '번째 품명');
    main.appendChild(name);

    var spec = document.createElement('input');
    spec.className = 'item-row__spec';
    spec.type = 'text';
    spec.value = item.spec;
    spec.setAttribute('data-f', 'spec');
    spec.setAttribute('data-i', String(index));
    spec.setAttribute('placeholder', '규격·비고 (예: 시안 2종)');
    spec.setAttribute('aria-label', (index + 1) + '번째 규격');
    main.appendChild(spec);

    row.appendChild(main);

    var nums = document.createElement('div');
    nums.className = 'item-row__nums';

    var qty = document.createElement('input');
    qty.className = 'item-row__qty';
    qty.type = 'number';
    qty.setAttribute('min', '0');
    qty.setAttribute('step', '1');
    qty.value = String(item.qty);
    qty.setAttribute('data-f', 'qty');
    qty.setAttribute('data-i', String(index));
    qty.setAttribute('aria-label', (index + 1) + '번째 수량');
    nums.appendChild(qty);

    var times = document.createElement('span');
    times.className = 'item-row__times';
    times.textContent = '×';
    nums.appendChild(times);

    var price = document.createElement('input');
    price.className = 'item-row__price';
    price.type = 'text';
    price.setAttribute('inputmode', 'numeric');
    price.value = QM.formatNumber(item.price);
    price.setAttribute('data-f', 'price');
    price.setAttribute('data-i', String(index));
    price.setAttribute('aria-label', (index + 1) + '번째 단가');
    nums.appendChild(price);

    row.appendChild(nums);

    var amount = document.createElement('span');
    amount.className = 'item-row__amount';
    amount.setAttribute('data-amount', String(index));
    amount.textContent = QM.won(Math.round(QM.num(item.qty) * QM.num(item.price)));
    row.appendChild(amount);

    var acts = document.createElement('div');
    acts.className = 'item-row__acts';
    var mkBtn = function (act, label, title) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'icon-btn';
      b.textContent = label;
      b.setAttribute('data-act', act);
      b.setAttribute('data-i', String(index));
      b.setAttribute('title', title);
      b.setAttribute('aria-label', title);
      return b;
    };
    acts.appendChild(mkBtn('up', '↑', '위로'));
    acts.appendChild(mkBtn('down', '↓', '아래로'));
    acts.appendChild(mkBtn('del', '✕', '삭제'));
    row.appendChild(acts);

    return row;
  }

  function syncFields() {
    var fields = [
      ['sName', doc.supplier, 'name'], ['sOwner', doc.supplier, 'owner'], ['sBizNo', doc.supplier, 'bizNo'],
      ['sPhone', doc.supplier, 'phone'], ['sAddr', doc.supplier, 'addr'], ['sAccount', doc.supplier, 'account'],
      ['rName', doc.client, 'name'], ['rOwner', doc.client, 'owner'], ['rBizNo', doc.client, 'bizNo'], ['rAddr', doc.client, 'addr'],
      ['dNo', doc, 'docNo'], ['dTitle', doc, 'title'], ['dDate', doc, 'date'], ['dExtra', doc, 'extra'],
      ['dNote', doc, 'note'], ['dFooter', doc, 'footer']
    ];
    fields.forEach(function (f) {
      var el = $(f[0]);
      if (el) el.value = f[1][f[2]] === undefined || f[1][f[2]] === null ? '' : String(f[1][f[2]]);
    });
    var show = $('stampShow');
    if (show) show.checked = doc.stamp.show !== false;
    var shape = $('stampShape');
    if (shape) shape.value = doc.stamp.shape;
    var stampText = $('stampText');
    if (stampText) stampText.value = doc.stamp.text || '';
  }

  /* ------------------------------------------------------------- 동작 */

  var FIELD_MAP = {
    sName: ['supplier', 'name'], sOwner: ['supplier', 'owner'], sBizNo: ['supplier', 'bizNo'],
    sPhone: ['supplier', 'phone'], sAddr: ['supplier', 'addr'], sAccount: ['supplier', 'account'],
    rName: ['client', 'name'], rOwner: ['client', 'owner'], rBizNo: ['client', 'bizNo'], rAddr: ['client', 'addr'],
    dNo: [null, 'docNo'], dTitle: [null, 'title'], dDate: [null, 'date'], dExtra: [null, 'extra'],
    dNote: [null, 'note'], dFooter: [null, 'footer']
  };

  function bindFields() {
    Object.keys(FIELD_MAP).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      var target = FIELD_MAP[id];
      el.addEventListener('input', function () {
        var value = el.value;
        if (target[0]) {
          doc[target[0]][target[1]] = value;
          if (doc.sample) { doc.sample = false; }
        } else {
          doc[target[1]] = value;
        }
        afterEdit();
      });
      el.addEventListener('change', function () {
        if (id === 'sBizNo' || id === 'rBizNo') {
          var formatted = QM.formatBizNo(el.value);
          el.value = formatted;
          doc[target[0]][target[1]] = formatted;
          afterEdit();
        }
        if (id === 'sPhone' || id === 'rPhone') {
          el.value = QM.formatPhone(el.value);
        }
      });
    });

    var show = $('stampShow');
    if (show) show.addEventListener('change', function () {
      doc.stamp.show = !!show.checked;
      afterEdit();
    });
    var shape = $('stampShape');
    if (shape) shape.addEventListener('change', function () {
      doc.stamp.shape = shape.value === 'square' ? 'square' : 'circle';
      afterEdit();
    });
    var stampText = $('stampText');
    if (stampText) stampText.addEventListener('input', function () {
      doc.stamp.text = stampText.value.slice(0, 8);
      afterEdit();
    });
  }

  function bindTypeAndTax() {
    document.querySelectorAll('button[data-type]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-type');
        if (!QM.DOC_TYPES[next] || next === doc.type) return;
        doc.type = next;
        doc.docNo = QM.makeDocNo(next, doc.date || QM.todayISO(), 1);
        doc.footer = QM.DOC_TYPES[next].footer;
        if (next === 'quote' && !doc.stamp.text) doc.stamp.text = QM.stampTextOf(doc);
        syncFields();
        afterEdit();
        setStatus(QM.DOC_TYPES[next].name + '로 바꿨습니다. 문서번호도 새로 만들었습니다.');
      });
    });
    document.querySelectorAll('button[data-tax]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = btn.getAttribute('data-tax');
        if (!QM.TAX_MODES[next] || next === doc.taxMode) return;
        doc.taxMode = next;
        afterEdit();
        setStatus(QM.TAX_MODES[next].name + '으로 계산했습니다 — ' + QM.TAX_MODES[next].desc);
      });
    });
    document.querySelectorAll('button[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        applyPreset(btn.getAttribute('data-preset'));
      });
    });
    document.querySelectorAll('button[data-days]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var days = Number(btn.getAttribute('data-days'));
        var base = /^\d{4}-\d{2}-\d{2}$/.test(doc.date) ? doc.date : QM.todayISO();
        doc.extra = QM.addDaysISO(base, days) + '까지';
        syncFields();
        afterEdit();
        setStatus('유효기간을 ' + doc.extra + '로 채웠습니다.');
      });
    });
  }

  function applyPreset(id) {
    var preset = QM.presetById(id);
    var sample = QM.sampleDoc(id, doc.date || QM.todayISO());
    doc.title = sample.title;
    doc.supplier = sample.supplier;
    doc.client = sample.client;
    doc.items = sample.items;
    doc.note = sample.note;
    doc.extra = sample.extra;
    doc.stamp = sample.stamp;
    doc.taxMode = preset.taxMode || 'separate';
    doc.sample = true;
    doc.preset = preset.id;
    syncFields();
    renderItems();
    afterEdit();
    setStatus('“' + preset.name + '” 예시를 채웠습니다. 상호·금액을 내 것으로 바꾸면 예시 표시가 사라집니다.');
  }

  function bindItems() {
    var host = $('itemRows');
    if (!host) return;

    host.addEventListener('input', function (event) {
      var el = event.target;
      var field = el.getAttribute && el.getAttribute('data-f');
      if (!field) return;
      var index = Number(el.getAttribute('data-i'));
      var item = doc.items[index];
      if (!item) return;
      if (field === 'name' || field === 'spec') {
        item[field] = el.value;
      } else {
        item[field] = QM.num(el.value);
      }
      var amountEl = host.querySelector('[data-amount="' + index + '"]');
      if (amountEl) amountEl.textContent = QM.won(Math.round(QM.num(item.qty) * QM.num(item.price)));
      totals = QM.calcTotals(doc.items, doc.taxMode);
      renderSheet();
      renderSummary();
      renderWarnings();
      renderKakao();
      save();
    });

    host.addEventListener('change', function (event) {
      var el = event.target;
      var field = el.getAttribute && el.getAttribute('data-f');
      if (field === 'price') el.value = QM.formatNumber(QM.num(el.value));
      if (field === 'qty') el.value = String(QM.num(el.value));
    });

    host.addEventListener('click', function (event) {
      var el = event.target;
      var act = el.getAttribute && el.getAttribute('data-act');
      if (!act) return;
      var index = Number(el.getAttribute('data-i'));
      if (act === 'del') {
        if (doc.items.length <= 1) {
          doc.items = [QM.blankItem()];
          setStatus('마지막 품목은 지우지 않고 내용만 비웠습니다.');
        } else {
          doc.items.splice(index, 1);
          setStatus('품목을 삭제했습니다.');
        }
      } else if (act === 'up' && index > 0) {
        var moved = doc.items.splice(index, 1)[0];
        doc.items.splice(index - 1, 0, moved);
      } else if (act === 'down' && index < doc.items.length - 1) {
        var movedDown = doc.items.splice(index, 1)[0];
        doc.items.splice(index + 1, 0, movedDown);
      } else {
        return;
      }
      renderItems();
      afterEdit();
    });

    var add = $('btnAddItem');
    if (add) add.addEventListener('click', function () {
      if (doc.items.length >= QM.MAX_ITEMS) {
        setStatus('무료 플랜은 품목 ' + QM.MAX_ITEMS + '개까지입니다. 회사 양식·자동화는 프로(오픈 준비 중)에서 안내합니다.', 'warn');
        return;
      }
      doc.items.push(QM.blankItem());
      renderItems();
      afterEdit();
    });
  }

  function afterEdit() {
    totals = QM.calcTotals(doc.items, doc.taxMode);
    renderSheet();
    renderSummary();
    renderWarnings();
    renderKakao();
    renderChips();
    save();
  }

  /* ------------------------------------------------------------- 도구 */

  function copyText(text, done) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { done(true); }, function () { done(false); });
        return;
      }
    } catch (e) { /* 아래 fallback */ }
    done(false);
  }

  function download(name, text, mime) {
    try {
      var blob = new Blob([text], { type: mime || 'application/json;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = name;
      if (document.body && document.body.appendChild) document.body.appendChild(a);
      a.click();
      if (a.parentNode && a.parentNode.removeChild) a.parentNode.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (e) {
      setStatus('파일을 만들지 못했습니다. 브라우저를 새로 고친 뒤 다시 시도해 주세요.', 'error');
    }
  }

  function safeFileName(ext) {
    var t = QM.DOC_TYPES[doc.type] || QM.DOC_TYPES.quote;
    var base = (doc.title || (doc.supplier.name ? doc.supplier.name + ' ' + t.name : t.name))
      .replace(/[\\/:*?"<>|\n\r]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40);
    return base + '_' + (doc.date || QM.todayISO()).replace(/-/g, '') + '.' + ext;
  }

  function bindTools() {
    var print = $('btnPrint');
    if (print) print.addEventListener('click', function () {
      var list = QM.validate(doc);
      if (QM.hasError(list)) {
        setStatus('오류를 먼저 고쳐 주세요 — ' + list.filter(function (w) { return w.level === 'error'; })[0].message, 'error');
        return;
      }
      setStatus('인쇄 창에서 “PDF로 저장”을 고르면 PDF 파일이 됩니다.');
      try { window.print(); } catch (e) { /* 인쇄 미지원 환경 */ }
    });

    var copy = $('btnCopyKakao');
    if (copy) copy.addEventListener('click', function () {
      var text = QM.shareText(doc, totals);
      copyText(text, function (ok) {
        setStatus(ok ? '카톡·메일용 문구를 복사했습니다.' : '복사가 막혀 있습니다. 아래 문구 상자를 길게 눌러 직접 복사해 주세요.', ok ? 'ok' : 'warn');
      });
    });

    var saveJson = $('btnSaveJson');
    if (saveJson) saveJson.addEventListener('click', function () {
      download(safeFileName('json'), QM.saveArchive(doc), 'application/json;charset=utf-8');
      setStatus('문서를 JSON으로 내려받았습니다. 다음에 붙여넣으면 그대로 복원됩니다.', 'ok');
    });

    var importBtn = $('btnImport');
    if (importBtn) importBtn.addEventListener('click', function () {
      var input = $('jsonInput');
      if (!input) return;
      try {
        var loaded = QM.loadArchive(input.value);
        doc = loaded;
        doc.sample = false;
        syncFields();
        renderItems();
        afterEdit();
        setText('importStatus', '불러왔습니다 · ' + (QM.DOC_TYPES[doc.type] || QM.DOC_TYPES.quote).name + ' · 품목 ' + QM.activeItems(doc.items).length + '건');
        setStatus('저장해 둔 문서를 복원했습니다.', 'ok');
      } catch (e) {
        setText('importStatus', e.message);
        setStatus(e.message, 'error');
      }
      var st = $('importStatus');
      if (st) st.setAttribute('data-kind', 'info');
    });

    var importOpen = $('btnImportOpen');
    if (importOpen) importOpen.addEventListener('click', function () {
      var panel = $('importPanel');
      if (!panel) return;
      panel.hidden = !panel.hidden;
      importOpen.setAttribute('aria-expanded', panel.hidden ? 'false' : 'true');
    });

    var newBtn = $('btnNewDoc');
    if (newBtn) newBtn.addEventListener('click', function () {
      var ok = true;
      try { ok = window.confirm('작성 중인 내용을 지우고 새 문서를 만듭니다. 계속할까요?'); } catch (e) { ok = true; }
      if (!ok) return;
      doc = QM.newDoc(doc.type, QM.todayISO());
      syncFields();
      renderItems();
      afterEdit();
      setStatus('새 문서를 만들었습니다.');
    });

    var file = $('jsonFile');
    if (file) file.addEventListener('change', function () {
      var f = file.files && file.files[0];
      if (!f) return;
      try {
        var reader = new FileReader();
        reader.onload = function () {
          var input = $('jsonInput');
          if (input) input.value = String(reader.result);
          var btn = $('btnImport');
          if (btn) btn.dispatchEvent(new Event('click'));
        };
        reader.readAsText(f);
      } catch (e) {
        setStatus('파일을 읽지 못했습니다. 파일 내용을 아래 상자에 붙여넣어 주세요.', 'warn');
      }
    });

  }

  /* ------------------------------------------------------------- 시작 */

  function boot() {
    var stored = loadStored();
    doc = stored || QM.newDoc('quote');
    if (!doc.docNo) doc.docNo = QM.makeDocNo(doc.type, doc.date || QM.todayISO(), 1);
    bindTypeAndTax();
    bindFields();
    bindItems();
    bindTools();
    syncFields();
    renderItems();
    var hash = '';
    try { hash = String(window.location.hash || ''); } catch (e) { hash = ''; }
    var wanted = /#p=([a-z]+)/.exec(hash);
    if (!stored && wanted && QM.presetById(wanted[1]).id === wanted[1]) {
      applyPreset(wanted[1]);
    } else {
      afterEdit();
    }
    setStatus('왼쪽에서 내용을 고치면 오른쪽 미리보기가 바로 바뀝니다.');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();

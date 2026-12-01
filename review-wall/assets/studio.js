/* 후기담 스튜디오 — 편집 · 실시간 미리보기 · 코드 내보내기 */
(function () {
  'use strict';

  var STORAGE_KEY = 'hugidam.studio.v1';
  var state = loadInitialState();
  var saveTimer = null;
  var previewTimer = null;
  var activeExport = 'link';

  /* ------------------------------------------------------------- 상태 */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function today() {
    return new Date().toISOString().slice(0, 10);
  }

  function blankReview() {
    return {
      id: HD.uid('r'),
      name: '',
      rating: 5,
      chips: [],
      body: '',
      date: today(),
      consent: false,
      hidden: false
    };
  }

  function loadInitialState() {
    var hash = location.hash.replace(/^#/, '');
    var match = /(?:^|&)d=([^&]+)/.exec(hash) || /[?&]d=([^&]+)/.exec(location.search);
    if (match) {
      var fromHash = HD.decode(decodeURIComponent(match[1]));
      if (fromHash) return withDefaults(fromHash);
    }
    var params = new URLSearchParams(location.search);
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        var parsed = JSON.parse(stored);
        if (parsed && Array.isArray(parsed.reviews)) return withDefaults(parsed);
      }
    } catch (err) { /* 저장소를 못 쓰면 샘플로 시작 */ }

    var sample = withDefaults(clone(HD.SAMPLE));
    sample.reviews.forEach(function (review) { review.hidden = false; });
    if (params.get('plan') === 'standard') {
      sample.plan = 'standard';
      sample.watermark = false;
    }
    return sample;
  }

  // 편집 상태는 동의·숨김 여부를 그대로 들고 있어야 하므로 sanitize를 통과시키지 않습니다.
  function withDefaults(raw) {
    var cfg = HD.sanitize(raw);
    var reviews = (Array.isArray(raw.reviews) ? raw.reviews : []).slice(0, HD.MAX_REVIEWS).map(function (review, index) {
      var item = review && typeof review === 'object' ? review : {};
      var hidden = item.hidden === true;
      var consent = item.consent === true;
      return {
        id: typeof item.id === 'string' && item.id ? item.id : HD.uid('r'),
        name: typeof item.name === 'string' ? item.name.slice(0, 24) : '',
        rating: Math.max(0, Math.min(5, Math.round(Number(item.rating) || 0))),
        chips: Array.isArray(item.chips) ? item.chips.filter(function (c) { return typeof c === 'string'; }).slice(0, 5) : [],
        body: typeof item.body === 'string' ? item.body.slice(0, 600) : '',
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || '')) ? item.date : '',
        consent: consent,
        hidden: hidden
      };
    });
    // sanitize가 걸러낸 빈 후기까지 편집 목록에는 남겨 둡니다(작성 중인 후기).
    if (!reviews.length && cfg.reviews.length) {
      reviews = cfg.reviews.map(function (review) {
        return Object.assign({}, review, { hidden: review.hidden === true });
      });
    }
    return {
      seller: cfg.seller,
      product: cfg.product,
      headline: cfg.headline,
      accent: cfg.accent,
      layout: cfg.layout,
      plan: cfg.plan,
      watermark: cfg.watermark,
      ask: typeof raw.ask === 'string' ? raw.ask.slice(0, 120) : '',
      reviews: reviews
    };
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      var now = new Date();
      document.getElementById('saveState').textContent = '저장됨 ' +
        String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    } catch (err) {
      document.getElementById('saveState').textContent = '저장할 수 없음 (브라우저 저장소 차단)';
    }
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }

  function currentCfg() {
    return {
      seller: state.seller,
      product: state.product,
      headline: state.headline,
      accent: state.accent,
      layout: state.layout,
      plan: state.plan,
      watermark: state.watermark,
      reviews: state.reviews
    };
  }

  /* ------------------------------------------------------------- DOM */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function toast(message) {
    var node = document.getElementById('toast');
    node.textContent = message;
    node.classList.add('is-on');
    clearTimeout(node._timer);
    node._timer = setTimeout(function () { node.classList.remove('is-on'); }, 1900);
  }

  function copyText(text, message) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast(message); }, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); toast(message); }
      catch (err) { toast('복사가 안 됐어요. 코드를 직접 선택해 복사해 주세요.'); }
      area.remove();
    }
  }

  /* ------------------------------------------------------- 설정 입력 */

  function bindSettings() {
    bindInput('sellerInput', 'seller', 40);
    bindInput('productInput', 'product', 60);
    bindInput('headlineInput', 'headline', 90);
    bindInput('askInput', 'ask', 120);

    var accent = document.getElementById('accentInput');
    accent.addEventListener('input', function () {
      state.accent = accent.value;
      schedulePreview();
      scheduleSave();
    });

    document.getElementById('planSeg').addEventListener('click', function (e) {
      var button = e.target.closest('[data-plan]');
      if (!button) return;
      state.plan = button.dataset.plan;
      state.watermark = state.plan === 'free';
      document.getElementById('wmToggle').checked = state.watermark;
      document.getElementById('wmToggle').disabled = state.plan === 'free';
      setSegActive('planSeg', 'plan', state.plan);
      document.getElementById('planHint').textContent = state.plan === 'free'
        ? '무료: 후기 10개까지 · 워터마크'
        : '스탠다드: 후기 무제한 · 워터마크 제거';
      document.getElementById('watermarkNotice').hidden = state.plan !== 'free';
      schedulePreview();
      scheduleSave();
    });

    document.getElementById('wmToggle').addEventListener('change', function (e) {
      state.watermark = e.target.checked;
      schedulePreview();
      scheduleSave();
    });

    document.getElementById('layoutSeg').addEventListener('click', function (e) {
      var button = e.target.closest('[data-layout]');
      if (!button) return;
      state.layout = button.dataset.layout;
      setSegActive('layoutSeg', 'layout', state.layout);
      schedulePreview();
      scheduleSave();
    });

    document.getElementById('deviceSeg').addEventListener('click', function (e) {
      var button = e.target.closest('[data-device]');
      if (!button) return;
      setSegActive('deviceSeg', 'device', button.dataset.device);
      document.getElementById('previewFrame').classList.toggle('is-mobile', button.dataset.device === 'mobile');
      schedulePreview();
    });

    document.getElementById('exportSeg').addEventListener('click', function (e) {
      var button = e.target.closest('[data-export]');
      if (!button) return;
      activeExport = button.dataset.export;
      setSegActive('exportSeg', 'export', activeExport);
      updateExports();
    });

    document.getElementById('copyExportBtn').addEventListener('click', function () {
      copyText(document.getElementById('exportBox').value, '복사했어요. 붙여넣을 곳에 넣어 주세요.');
    });

    document.getElementById('collectBtn').addEventListener('click', function () {
      var url = HD.buildCollectUrl(location.href, {
        seller: state.seller,
        product: state.product,
        accent: state.accent,
        chips: HD.CHIPS,
        ask: state.ask
      });
      copyText(url, '수집 링크를 복사했어요. 카톡으로 보내 보세요.');
      document.getElementById('collectOpen').href = url;
    });

    document.getElementById('addReviewBtn').addEventListener('click', function () {
      var review = blankReview();
      state.reviews.unshift(review);
      renderEditor();
      schedulePreview();
      scheduleSave();
      var first = document.querySelector('[data-review-id="' + review.id + '"] textarea');
      if (first) { first.focus(); first.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    });

    document.getElementById('pasteCodeBtn').addEventListener('click', openPasteDialog);

    document.getElementById('exportJsonBtn').addEventListener('click', function () {
      var blob = new Blob([JSON.stringify(currentCfg(), null, 2)], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hugidam-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      toast('JSON 파일로 저장했어요.');
    });

    document.getElementById('importFile').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        try {
          var parsed = JSON.parse(String(reader.result));
          state = withDefaults(parsed);
          hydrateSettings();
          renderEditor();
          schedulePreview();
          save();
          toast('불러왔어요.');
        } catch (err) {
          toast('JSON 파일을 읽을 수 없어요.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('resetBtn').addEventListener('click', function () {
      if (!confirm('지금 작업을 지우고 샘플 후기로 되돌릴까요? (내려받지 않은 내용은 사라집니다)')) return;
      state = withDefaults(clone(HD.SAMPLE));
      state.reviews.forEach(function (review) { review.hidden = false; });
      hydrateSettings();
      renderEditor();
      schedulePreview();
      save();
      toast('샘플로 되돌렸어요.');
    });
  }

  function bindInput(id, key, max) {
    var input = document.getElementById(id);
    input.addEventListener('input', function () {
      state[key] = input.value.slice(0, max);
      schedulePreview();
      scheduleSave();
    });
  }

  function setSegActive(containerId, dataKey, value) {
    var buttons = document.getElementById(containerId).querySelectorAll('[data-' + dataKey + ']');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('is-on', buttons[i].dataset[dataKey] === value);
    }
  }

  function hydrateSettings() {
    document.getElementById('sellerInput').value = state.seller || '';
    document.getElementById('productInput').value = state.product || '';
    document.getElementById('headlineInput').value = state.headline || '';
    document.getElementById('askInput').value = state.ask || '';
    document.getElementById('accentInput').value = state.accent;
    document.getElementById('wmToggle').checked = state.watermark;
    document.getElementById('wmToggle').disabled = state.plan === 'free';
    document.getElementById('planHint').textContent = state.plan === 'free'
      ? '무료: 후기 10개까지 · 워터마크'
      : '스탠다드: 후기 무제한 · 워터마크 제거';
    document.getElementById('watermarkNotice').hidden = state.plan !== 'free';
    setSegActive('planSeg', 'plan', state.plan);
    setSegActive('layoutSeg', 'layout', state.layout);
  }

  /* ------------------------------------------------------- 후기 편집 */

  function renderEditor() {
    var list = document.getElementById('reviewList');
    list.innerHTML = '';
    state.reviews.forEach(function (review, index) {
      list.appendChild(makeReviewItem(review, index));
    });
    document.getElementById('reviewCount').textContent = state.reviews.length + '개';
    if (!state.reviews.length) {
      var empty = el('p', 'hint', '아직 후기가 없습니다. “+ 후기 추가”를 누르거나, 수집 링크로 받은 후기 코드를 붙여넣으세요.');
      list.appendChild(empty);
    }
  }

  function makeReviewItem(review, index) {
    var item = el('div', 'review-item' + (review.consent ? '' : ' is-off'));
    item.dataset.reviewId = review.id;

    var head = el('div', 'review-item__head');
    head.appendChild(el('span', 'review-item__index', '후기 ' + (index + 1)));
    if (review.hidden) head.appendChild(el('span', 'tag tag--warn', '숨김'));
    if (!review.consent) head.appendChild(el('span', 'tag tag--warn', '동의 전'));

    var tools = el('div', 'review-item__tools');
    tools.appendChild(iconButton('↑', '위로 이동', function () { moveReview(index, -1); }));
    tools.appendChild(iconButton('↓', '아래로 이동', function () { moveReview(index, 1); }));
    tools.appendChild(iconButton(review.hidden ? '◌' : '◉', review.hidden ? '다시 표시' : '숨기기', function () {
      review.hidden = !review.hidden;
      renderEditor();
      schedulePreview();
      scheduleSave();
    }));
    tools.appendChild(iconButton('✕', '삭제', function () {
      if (!confirm('이 후기를 삭제할까요?')) return;
      state.reviews = state.reviews.filter(function (r) { return r.id !== review.id; });
      renderEditor();
      schedulePreview();
      scheduleSave();
    }, true));
    head.appendChild(tools);
    item.appendChild(head);

    // 별점
    var starField = el('div', 'field');
    starField.appendChild(el('span', 'field-label', '별점'));
    var picker = el('div', 'star-picker');
    picker.setAttribute('role', 'group');
    picker.setAttribute('aria-label', '별점');
    for (var s = 1; s <= 5; s++) {
      (function (value) {
        var button = el('button', picker.childElementCount + 1 <= review.rating ? 'is-on' : '', '★');
        button.type = 'button';
        button.setAttribute('aria-label', value + '점');
        button.addEventListener('click', function () {
          review.rating = value;
          syncStars(picker, value);
          schedulePreview();
          scheduleSave();
        });
        picker.appendChild(button);
      })(s);
    }
    starField.appendChild(picker);
    item.appendChild(starField);

    // 작성자 · 날짜
    var row = el('div', 'field-row');
    row.appendChild(textField('작성자', review.name, 24, '예: 김서연 / 김○○', function (value) {
      review.name = value;
      schedulePreview();
      scheduleSave();
    }));
    var dateWrap = el('div', 'field');
    var dateLabel = el('label', '', '날짜');
    var dateInput = document.createElement('input');
    dateInput.type = 'date';
    dateInput.value = review.date || '';
    dateInput.addEventListener('input', function () {
      review.date = dateInput.value;
      schedulePreview();
      scheduleSave();
    });
    dateWrap.appendChild(dateLabel);
    dateWrap.appendChild(dateInput);
    row.appendChild(dateWrap);
    item.appendChild(row);

    // 칩
    var chipField = el('div', 'field');
    chipField.appendChild(el('span', 'field-label', '좋았던 점 칩'));
    var chipRow = el('div', 'chip-picker');
    var options = HD.CHIPS.concat(review.chips.filter(function (c) { return HD.CHIPS.indexOf(c) < 0; }));
    options.forEach(function (chip) {
      var button = el('button', 'chip-pick' + (review.chips.indexOf(chip) >= 0 ? ' is-on' : ''), '#' + chip);
      button.type = 'button';
      button.addEventListener('click', function () {
        var at = review.chips.indexOf(chip);
        if (at >= 0) review.chips.splice(at, 1);
        else if (review.chips.length < 5) review.chips.push(chip);
        button.classList.toggle('is-on', review.chips.indexOf(chip) >= 0);
        schedulePreview();
        scheduleSave();
      });
      chipRow.appendChild(button);
    });
    chipField.appendChild(chipRow);
    item.appendChild(chipField);

    // 본문
    var bodyField = el('div', 'field');
    var bodyLabel = el('label', '', '후기 내용');
    var body = document.createElement('textarea');
    body.value = review.body;
    body.maxLength = 600;
    body.placeholder = '고객이 남긴 후기를 붙여넣으세요.';
    body.addEventListener('input', function () {
      review.body = body.value;
      schedulePreview();
      scheduleSave();
    });
    bodyField.appendChild(bodyLabel);
    bodyField.appendChild(body);
    item.appendChild(bodyField);

    // 동의
    var consentRow = el('div', 'consent-row' + (review.consent ? '' : ' is-warn'));
    var checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = 'consent-' + review.id;
    checkbox.checked = review.consent;
    var label = document.createElement('label');
    label.htmlFor = checkbox.id;
    label.textContent = '작성자가 후기·이름 공개에 동의했습니다 (PIPA)';
    checkbox.addEventListener('change', function () {
      review.consent = checkbox.checked;
      item.classList.toggle('is-off', !review.consent);
      consentRow.classList.toggle('is-warn', !review.consent);
      renderEditor();
      schedulePreview();
      scheduleSave();
    });
    consentRow.appendChild(checkbox);
    consentRow.appendChild(label);
    item.appendChild(consentRow);

    return item;
  }

  function textField(labelText, value, maxLength, placeholder, onChange) {
    var wrap = el('div', 'field');
    wrap.appendChild(el('label', '', labelText));
    var input = document.createElement('input');
    input.type = 'text';
    input.value = value || '';
    input.maxLength = maxLength;
    input.placeholder = placeholder || '';
    input.addEventListener('input', function () {
      onChange(input.value);
    });
    wrap.appendChild(input);
    return wrap;
  }

  function iconButton(symbol, label, onClick, danger) {
    var button = el('button', 'icon-btn' + (danger ? ' icon-btn--danger' : ''), symbol);
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.addEventListener('click', onClick);
    return button;
  }

  function syncStars(container, value) {
    for (var i = 0; i < container.children.length; i++) {
      container.children[i].classList.toggle('is-on', i < value);
    }
  }

  function moveReview(index, delta) {
    var target = index + delta;
    if (target < 0 || target >= state.reviews.length) return;
    var moved = state.reviews.splice(index, 1)[0];
    state.reviews.splice(target, 0, moved);
    renderEditor();
    schedulePreview();
    scheduleSave();
  }

  /* --------------------------------------------------------- 미리보기 */

  function schedulePreview() {
    clearTimeout(previewTimer);
    previewTimer = setTimeout(renderPreview, 120);
  }

  function renderPreview() {
    var cfg = HD.sanitize(currentCfg());
    var host = document.getElementById('previewHost');
    host.innerHTML = HD.render(cfg, {
      href: HD.buildUrl(location.href, 'view.html', cfg),
      ctaHref: 'index.html'
    });
    HD.bindCarousel(host);

    var visible = HD.visibleReviews(cfg);
    var agg = HD.aggregate(visible);
    var chars = visible.reduce(function (sum, review) { return sum + review.body.length; }, 0);
    document.getElementById('statCount').textContent = String(visible.length);
    document.getElementById('statAvg').textContent = agg.count ? agg.average.toFixed(1) + ' / 5' : '—';
    document.getElementById('statChars').textContent = String(chars);
    document.getElementById('statPlan').textContent = cfg.plan === 'standard' ? '스탠다드' : '무료';

    updateExports(cfg);
  }

  /* ------------------------------------------------------------ 내보내기 */

  function updateExports(cfgArg) {
    var cfg = cfgArg || HD.sanitize(currentCfg());
    var viewUrl = HD.buildUrl(location.href, 'view.html', cfg);
    var widgetUrl = HD.buildUrl(location.href, 'widget.html', cfg);
    var host = document.getElementById('previewHost');
    var measured = host ? Math.round(host.getBoundingClientRect().height) + 48 : 480;
    var height = cfg.layout === 'badge' ? 110 : Math.max(360, measured);

    var box = document.getElementById('exportBox');
    var hint = document.getElementById('exportHint');
    var open = document.getElementById('openExportLink');

    if (activeExport === 'link') {
      box.value = viewUrl;
      hint.textContent = '상품 설명·프로필·노션에 붙이세요.';
      open.href = viewUrl;
      open.textContent = '후기 페이지 열기';
      open.hidden = false;
    } else if (activeExport === 'iframe') {
      box.value = HD.iframeSnippet(widgetUrl, height);
      hint.textContent = 'HTML 편집이 되는 곳(티스토리·워드프레스·홈페이지)에 붙이세요.';
      open.href = widgetUrl;
      open.textContent = '위젯만 열기';
      open.hidden = false;
    } else if (activeExport === 'auto') {
      box.value = HD.autoIframeSnippet(widgetUrl, height);
      hint.textContent = '내용에 맞춰 높이가 자동으로 늘어납니다. (권장)';
      open.href = widgetUrl;
      open.textContent = '위젯만 열기';
      open.hidden = false;
    } else {
      box.value = HD.badgeSnippet(viewUrl, cfg);
      hint.textContent = 'iframe이 막히는 곳(네이버 블로그·스마트스토어)에 HTML로 붙이세요.';
      open.href = viewUrl;
      open.textContent = '후기 페이지 열기';
      open.hidden = false;
    }
  }

  /* ------------------------------------------------------- 코드 붙여넣기 */

  function openPasteDialog() {
    if (document.getElementById('pasteDialog')) {
      document.getElementById('pasteDialog').showModal();
      return;
    }
    var dialog = document.createElement('dialog');
    dialog.id = 'pasteDialog';
    dialog.style.cssText = 'max-width:560px;width:calc(100% - 32px);border:1px solid #e2e8f0;border-radius:18px;padding:22px;font-family:inherit';

    var title = el('h2', '', '후기 코드 붙여넣기');
    title.style.cssText = 'font-size:17px;margin:0 0 6px';
    var desc = el('p', 'hint', '고객이 보내온 “HD1.”로 시작하는 코드를 붙여넣으면 후기 목록에 추가됩니다.');
    desc.style.marginBottom = '12px';

    var area = document.createElement('textarea');
    area.placeholder = 'HD1.eyJ...';
    area.style.cssText = 'width:100%;min-height:110px;padding:10px;border:1px solid #e2e8f0;border-radius:10px;font-family:ui-monospace,Menlo,monospace;font-size:12px';
    area.id = 'pasteArea';

    var error = el('p', '', '');
    error.style.cssText = 'color:#b91c1c;font-size:13px;margin:8px 0 0;display:none';

    var row = el('div', '');
    row.style.cssText = 'display:flex;gap:8px;justify-content:flex-end;margin-top:14px';
    var cancel = el('button', 'btn btn--ghost btn--sm', '닫기');
    cancel.type = 'button';
    cancel.addEventListener('click', function () { dialog.close(); });
    var add = el('button', 'btn btn--primary btn--sm', '후기 추가');
    add.type = 'button';
    add.addEventListener('click', function () {
      var review = HD.decodeReview(area.value);
      if (!review) {
        error.textContent = '코드를 읽을 수 없어요. “HD1.”로 시작하는 전체 코드인지 확인해 주세요.';
        error.style.display = 'block';
        return;
      }
      state.reviews.unshift(review);
      renderEditor();
      schedulePreview();
      scheduleSave();
      dialog.close();
      toast('후기를 추가했어요. 동의 항목을 확인해 주세요.');
    });
    row.appendChild(cancel);
    row.appendChild(add);

    dialog.appendChild(title);
    dialog.appendChild(desc);
    dialog.appendChild(area);
    dialog.appendChild(error);
    dialog.appendChild(row);
    document.body.appendChild(dialog);
    dialog.showModal();
    area.focus();
  }

  /* ------------------------------------------------------------- 시작 */

  hydrateSettings();
  renderEditor();
  renderPreview();
  bindSettings();
  document.getElementById('collectOpen').href = HD.buildCollectUrl(location.href, {
    seller: state.seller,
    product: state.product,
    accent: state.accent,
    chips: HD.CHIPS,
    ask: state.ask
  });
})();

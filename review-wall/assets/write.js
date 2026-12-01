/* 후기 수집 폼 — 고객이 후기를 쓰고 '후기 코드'를 판매자에게 보냅니다 */
(function () {
  'use strict';

  var cfg = readConfig();
  var state = { rating: 0, chips: [], name: '', body: '' };

  function readConfig() {
    var hash = location.hash.replace(/^#/, '');
    var match = /(?:^|&)c=([^&]+)/.exec(hash) || /[?&]c=([^&]+)/.exec(location.search);
    var parsed = match ? HD.decodeCollect(decodeURIComponent(match[1])) : null;
    if (parsed) return parsed;
    // 링크 설정이 없으면 기본값으로도 쓸 수 있게 (직접 열었을 때)
    return { seller: '후기담', product: '', accent: HD.DEFAULT_ACCENT, chips: HD.CHIPS.slice(0, 8), ask: '' };
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function toast(message) {
    var node = el('div', 'toast', message);
    document.body.appendChild(node);
    requestAnimationFrame(function () { node.classList.add('is-on'); });
    setTimeout(function () {
      node.classList.remove('is-on');
      setTimeout(function () { node.remove(); }, 250);
    }, 1800);
  }

  function initHeader() {
    var line = [cfg.seller, cfg.product].filter(Boolean).join(' · ');
    document.getElementById('sellerLine').textContent = line || '후기담';
    if (cfg.ask) {
      document.getElementById('askTitle').textContent = cfg.ask;
    } else {
      document.getElementById('askTitle').textContent = cfg.seller + ' 후기 남기기';
    }
    document.title = '후기 남기기 · ' + cfg.seller;
  }

  function initStars() {
    var row = document.getElementById('starRow');
    for (var i = 1; i <= 5; i++) {
      (function (value) {
        var button = el('button', '', '★');
        button.type = 'button';
        button.setAttribute('aria-label', value + '점');
        button.addEventListener('click', function () {
          state.rating = value;
          paintStars();
        });
        button.addEventListener('mouseenter', function () { paintStars(value); });
        button.addEventListener('mouseleave', function () { paintStars(); });
        row.appendChild(button);
      })(i);
    }
    row.addEventListener('mouseleave', function () { paintStars(); });
  }

  function paintStars(hover) {
    var buttons = document.getElementById('starRow').children;
    var shown = hover || state.rating;
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].classList.toggle('is-on', i < shown);
    }
  }

  function initChips() {
    var row = document.getElementById('chipRow');
    var chips = cfg.chips && cfg.chips.length ? cfg.chips : HD.CHIPS;
    chips.forEach(function (chip) {
      var button = el('button', 'chip-pick', '#' + chip);
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      button.addEventListener('click', function () {
        var index = state.chips.indexOf(chip);
        if (index >= 0) state.chips.splice(index, 1);
        else if (state.chips.length < 5) state.chips.push(chip);
        button.classList.toggle('is-on', state.chips.indexOf(chip) >= 0);
        button.setAttribute('aria-pressed', String(state.chips.indexOf(chip) >= 0));
      });
      row.appendChild(button);
    });
  }

  function showError(message) {
    var node = document.getElementById('errorText');
    node.textContent = message;
    node.classList.add('is-on');
  }

  function clearError() {
    document.getElementById('errorText').classList.remove('is-on');
  }

  function collect() {
    state.name = document.getElementById('nameInput').value.trim();
    state.body = document.getElementById('bodyInput').value.trim();
  }

  function validate() {
    if (!state.rating) return '별점을 선택해 주세요.';
    if (state.body.length < 5) return '후기 내용을 5자 이상 적어 주세요.';
    if (!document.getElementById('consentInput').checked) return '후기 공개 동의에 체크해 주세요.';
    return '';
  }

  function makeReview() {
    return {
      id: HD.uid('r'),
      name: state.name || '익명',
      rating: state.rating,
      chips: state.chips.slice(),
      body: state.body,
      date: new Date().toISOString().slice(0, 10),
      consent: true
    };
  }

  function showResult(review) {
    var code = HD.encodeReview(review);
    document.getElementById('formArea').hidden = true;
    document.getElementById('resultArea').hidden = false;
    document.getElementById('codeBox').value = code;
    var previewCfg = HD.sanitize({
      seller: cfg.seller,
      product: cfg.product,
      accent: cfg.accent,
      plan: 'standard',
      watermark: false,
      reviews: [review]
    });
    document.getElementById('previewCard').innerHTML = HD.renderWall(previewCfg);
    document.getElementById('resultArea').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function bind() {
    document.getElementById('bodyInput').addEventListener('input', function (e) {
      document.getElementById('bodyCount').textContent = String(e.target.value.length);
    });
    document.getElementById('consentInput').addEventListener('change', function (e) {
      document.getElementById('consentRow').classList.toggle('is-warn', !e.target.checked);
      clearError();
    });
    document.getElementById('submitBtn').addEventListener('click', function () {
      collect();
      var message = validate();
      if (message) { showError(message); return; }
      clearError();
      showResult(makeReview());
    });
    document.getElementById('copyCode').addEventListener('click', function () {
      copyText(document.getElementById('codeBox').value, '후기 코드를 복사했어요. 판매자에게 붙여넣어 보내 주세요.');
    });
    document.getElementById('shareCode').addEventListener('click', function () {
      var code = document.getElementById('codeBox').value;
      var text = '후기 남겼습니다!\n후기 코드:\n' + code;
      if (navigator.share) {
        navigator.share({ title: cfg.seller + ' 후기', text: text }).catch(function () {});
      } else {
        copyText(code, '공유 기능이 없어 코드를 복사했어요.');
      }
    });
    document.getElementById('editAgain').addEventListener('click', function () {
      document.getElementById('resultArea').hidden = true;
      document.getElementById('formArea').hidden = false;
    });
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
      catch (err) { toast('복사가 안 되면 코드를 길게 눌러 복사해 주세요.'); }
      area.remove();
    }
  }

  initHeader();
  initStars();
  initChips();
  bind();
})();

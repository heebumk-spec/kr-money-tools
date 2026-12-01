/* 모아링크 랜딩 — 테마 미리보기와 예시 QR */
(function () {
  'use strict';

  var M = window.Moalink;
  var model = M.sampleModel();

  var demoHub = document.getElementById('demoHub');
  var demoThemes = document.getElementById('demoThemes');
  var themeCards = document.getElementById('themeCards');
  var demoQr = document.getElementById('demoQr');
  var demoUrlLength = document.getElementById('demoUrlLength');
  var demoViewLink = document.getElementById('demoViewLink');
  var proWaitBtn = document.getElementById('proWaitBtn');

  var activeTheme = model.t;

  function currentModel() {
    var copy = M.cloneModel(model);
    copy.t = activeTheme;
    return copy;
  }

  function viewBase() {
    try {
      return new URL('view.html', window.location.href).toString();
    } catch (e) {
      return 'view.html';
    }
  }

  function applyTheme(id) {
    activeTheme = M.THEMES.some(function (t) { return t.id === id; }) ? id : 'minimal';
    var buttons = demoThemes.querySelectorAll('button[data-theme]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', buttons[i].getAttribute('data-theme') === activeTheme ? 'true' : 'false');
    }
    render();
  }

  function render() {
    var m = currentModel();
    demoHub.innerHTML = M.renderHub(m);

    var url = M.shareUrl(viewBase(), m);
    if (demoViewLink) demoViewLink.setAttribute('href', url);
    if (demoUrlLength) demoUrlLength.textContent = M.formatNumber(url.length) + '자';

    if (demoQr) {
      try {
        M.drawQr(demoQr, url, { pixelSize: 240, ecc: 'M' });
      } catch (e) {
        demoQr.hidden = true;
      }
    }
  }

  function themeSwatch(theme) {
    var wrap = document.createElement('button');
    wrap.type = 'button';
    wrap.className = 'theme-card';
    wrap.setAttribute('data-theme', theme.id);
    wrap.setAttribute('aria-pressed', theme.id === activeTheme ? 'true' : 'false');
    wrap.setAttribute('aria-label', theme.name + ' 테마로 미리보기');

    var swatch = document.createElement('span');
    swatch.className = 'theme-card__swatch';
    swatch.style.background = theme.bg;

    var dot1 = document.createElement('span');
    dot1.className = 'theme-card__dot';
    dot1.style.background = theme.accent;

    var dot2 = document.createElement('span');
    dot2.className = 'theme-card__dot';
    dot2.style.background = theme.ink;
    dot2.style.opacity = '.35';

    swatch.appendChild(dot1);
    swatch.appendChild(dot2);

    var name = document.createElement('span');
    name.className = 'theme-card__name';
    name.textContent = theme.name;

    var desc = document.createElement('span');
    desc.className = 'theme-card__desc';
    desc.textContent = theme.desc;

    wrap.appendChild(swatch);
    wrap.appendChild(name);
    wrap.appendChild(desc);
    wrap.addEventListener('click', function () { applyTheme(theme.id); });
    return wrap;
  }

  M.THEMES.forEach(function (theme) {
    if (demoThemes) demoThemes.appendChild(themeSwatch(theme));
    if (themeCards) themeCards.appendChild(themeSwatch(theme));
  });

  if (proWaitBtn) {
    proWaitBtn.addEventListener('click', function () {
      showToast('프로 플랜은 준비 중입니다. 무료 기능은 전부 지금 쓸 수 있어요.');
    });
  }

  var toastTimer = null;
  function showToast(message) {
    var el = document.getElementById('toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('is-on');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2600);
  }

  applyTheme(activeTheme);
})();

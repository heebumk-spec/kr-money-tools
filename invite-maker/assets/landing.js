/* 초대한장 랜딩 — 4종 샘플 미리보기 · 테마 전환 · 공유 링크 */
(function () {
  'use strict';

  var I = window.Invite;
  if (!I) return;
  var $ = function (id) { return document.getElementById(id); };

  var kind = 'popup';
  var theme = 'cream';

  function baseUrl() {
    var loc = window.location || {};
    var origin = loc.origin || '';
    var path = loc.pathname || '/';
    if (!origin) return '';
    return origin + path.replace(/[^/]*$/, '');
  }

  function currentState() {
    var s = I.presetState(kind);
    s.theme = theme;
    return s;
  }

  function render() {
    var style = $('cardCss');
    if (style) style.textContent = I.cardCss();
    var state = currentState();
    var code = I.encodeInvite(state);
    var host = $('demoStage');
    if (host) {
      host.innerHTML = I.renderCard(state, {
        interactive: false,
        qrText: baseUrl() + 'view.html?d=' + code,
        today: I.todayISO()
      });
    }
    var alt = $('themeDemoStage');
    if (alt) alt.innerHTML = I.renderCard(state, { interactive: false, today: I.todayISO() });
    var link = $('demoLink');
    if (link) link.setAttribute('href', 'view.html?d=' + code);
    var tabs = document.querySelectorAll('[data-demo-kind]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute('aria-pressed', tabs[i].getAttribute('data-demo-kind') === kind ? 'true' : 'false');
    }
    var swatches = document.querySelectorAll('[data-demo-theme]');
    for (var j = 0; j < swatches.length; j++) {
      swatches[j].setAttribute('aria-pressed', swatches[j].getAttribute('data-demo-theme') === theme ? 'true' : 'false');
    }
  }

  function renderThemes() {
    var host = $('themeSwatches');
    if (!host) return;
    var html = [];
    for (var i = 0; i < I.THEMES.length; i++) {
      var t = I.THEMES[i];
      html.push('<button type="button" class="theme-card" data-demo-theme="' + t.id + '" aria-pressed="' +
        (t.id === theme ? 'true' : 'false') + '"><span class="theme-card__swatch">' +
        '<i style="background:' + t.bg + '"></i><i style="background:' + t.hero + '"></i><i style="background:' + t.accent + '"></i>' +
        '</span><span class="theme-card__body"><b>' + I.escapeHtml(t.name) + '</b><span>' + I.escapeHtml(t.desc) + '</span></span></button>');
    }
    host.innerHTML = html.join('');
  }

  function onClick(e) {
    var tab = e.target.closest ? e.target.closest('[data-demo-kind]') : null;
    if (tab) {
      kind = tab.getAttribute('data-demo-kind');
      render();
      return;
    }
    var swatch = e.target.closest ? e.target.closest('[data-demo-theme]') : null;
    if (swatch) {
      theme = swatch.getAttribute('data-demo-theme');
      render();
    }
  }

  function bind() {
    var host = document.body || document;
    if (host && host.addEventListener) host.addEventListener('click', onClick);
  }

  function boot() {
    renderThemes();
    render();
    bind();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

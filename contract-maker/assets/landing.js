/* 서명한장 랜딩 — 문서 4종 예시 미리보기 탭 */
(function () {
  'use strict';

  var CM = window.CM;
  var current = 'freelance';

  function $(id) { return document.getElementById(id); }

  function render() {
    var host = $('demoSheet');
    if (!host) return;
    var state = CM.sampleState(current);
    var doc = CM.buildDoc(state);
    host.innerHTML = CM.renderHtml(doc, state, { demo: true, compact: 4 });
    var tabs = document.querySelectorAll('[data-demo]');
    for (var i = 0; i < tabs.length; i += 1) {
      if (tabs[i].tagName !== 'BUTTON') continue;
      tabs[i].setAttribute('aria-pressed', tabs[i].getAttribute('data-demo') === current ? 'true' : 'false');
    }
  }

  function bind() {
    document.body.addEventListener('click', function (event) {
      var el = event.target;
      if (!el || !el.getAttribute) return;
      var type = el.getAttribute('data-demo');
      if (!type || el.tagName !== 'BUTTON' || type === current) return;
      current = type;
      render();
    });
  }

  function boot() {
    render();
    if (document.body) bind();
  }

  boot();
})();

/* 약관한장 랜딩 — 문서 예시 미리보기 탭 */
(function () {
  'use strict';

  var TM = window.TM;
  var current = 'privacy';
  var demoState = null;
  var demoDocs = null;

  function trimDoc(doc) {
    return {
      id: doc.id,
      name: doc.name,
      title: doc.title,
      latin: doc.latin,
      ctx: doc.ctx,
      meta: doc.meta,
      lead: doc.lead,
      blocks: doc.blocks.slice(0, 3)
    };
  }

  function render() {
    if (!demoState) {
      demoState = TM.sampleState('shop');
      demoDocs = TM.buildDocs(demoState);
    }
    var host = document.getElementById('demoSheet');
    if (!host) return;
    var doc = demoDocs[current];
    if (!doc) return;
    host.innerHTML = TM.renderHtml(trimDoc(doc), demoState);
    var tabs = document.querySelectorAll('[data-demo]');
    for (var i = 0; i < tabs.length; i += 1) {
      tabs[i].setAttribute('aria-pressed', tabs[i].getAttribute('data-demo') === current ? 'true' : 'false');
    }
  }

  function bind() {
    var tabs = document.querySelectorAll('[data-demo]');
    for (var i = 0; i < tabs.length; i += 1) {
      (function (btn) {
        btn.addEventListener('click', function () {
          var next = btn.getAttribute('data-demo');
          if (!next || next === current) return;
          current = next;
          render();
        });
      })(tabs[i]);
    }
  }

  render();
  bind();
})();

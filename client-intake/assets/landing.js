/* 자료담 랜딩 — 프리셋 카드 · 작성 예시 데모 */
(function () {
  'use strict';

  var JD = window.JD;
  var $ = function (id) { return document.getElementById(id); };

  var DEMO = [
    { label: '로고 파일', note: 'logo_final.ai (카톡 전송)', done: true },
    { label: '회사·서비스 소개글', note: '동네 카페 예약 서비스. 3문장.', done: true },
    { label: '레퍼런스 사이트', note: '마음에 드는 사이트 3개', done: false },
    { label: '희망 오픈일', note: '2026-12-10', done: false }
  ];

  var demoState = DEMO.map(function (d) { return d.done; });

  function renderPresets() {
    var host = $('presetList');
    if (!host) return;
    host.textContent = '';
    JD.PRESETS.forEach(function (p) {
      var card = document.createElement('article');
      card.className = 'card';
      card.setAttribute('data-preset', p.id);

      var tag = document.createElement('span');
      tag.className = 'card__tag';
      tag.textContent = p.tag;

      var h3 = document.createElement('h3');
      h3.textContent = p.name;

      var desc = document.createElement('p');
      desc.textContent = p.desc;

      var list = document.createElement('ul');
      list.className = 'card__list';
      p.items.slice(0, 5).forEach(function (it) {
        var li = document.createElement('li');
        li.textContent = it.label;
        li.setAttribute('data-req', it.required ? '1' : '0');
        list.appendChild(li);
      });

      var required = p.items.filter(function (it) { return it.required; }).length;
      var foot = document.createElement('div');
      foot.className = 'card__foot';
      var count = document.createElement('span');
      count.className = 'card__count';
      count.textContent = '항목 ' + p.items.length + '개 · 필수 ' + required + '개';
      var link = document.createElement('a');
      link.className = 'btn btn--soft btn--sm';
      link.setAttribute('href', 'studio.html#p=' + p.id);
      link.textContent = '이 프리셋으로';
      foot.appendChild(count);
      foot.appendChild(link);

      card.appendChild(tag);
      card.appendChild(h3);
      card.appendChild(desc);
      card.appendChild(list);
      card.appendChild(foot);
      host.appendChild(card);
    });
  }

  function renderDemo() {
    var host = $('demoList');
    if (host) {
      host.textContent = '';
      DEMO.forEach(function (d, i) {
        var row = document.createElement('div');
        row.className = 'mock__item';
        row.setAttribute('data-done', demoState[i] ? '1' : '0');
        var dot = document.createElement('span');
        dot.className = 'mock__dot';
        var body = document.createElement('span');
        var b = document.createElement('b');
        b.textContent = d.label;
        var small = document.createElement('small');
        small.textContent = demoState[i] ? d.note : '필수 · ' + (d.label === '희망 오픈일' ? '날짜 선택' : '입력 대기');
        body.appendChild(b);
        body.appendChild(small);
        row.appendChild(dot);
        row.appendChild(body);
        host.appendChild(row);
      });
    }
    var done = demoState.filter(Boolean).length;
    var pct = Math.round((done / demoState.length) * 100);
    if ($('demoBar')) $('demoBar').style.width = pct + '%';
    if ($('demoCode')) {
      $('demoCode').textContent = pct === 100
        ? 'JD1.eyJ2IjoxLCJmb3JtIjp7InRpdGxlIjoi7ZmI… ← 이 코드를 담당자에게'
        : '작성을 마치면 JD1 코드가 나옵니다 · ' + pct + '%';
    }
  }

  function init() {
    renderPresets();
    renderDemo();

    if ($('demoFill')) {
      $('demoFill').addEventListener('click', function () {
        demoState = demoState.map(function () { return true; });
        renderDemo();
      });
    }
    if ($('demoReset')) {
      $('demoReset').addEventListener('click', function () {
        demoState = DEMO.map(function (d) { return d.done; });
        renderDemo();
      });
    }
    if ($('proWaitBtn')) {
      $('proWaitBtn').addEventListener('click', function () {
        $('proWaitBtn').textContent = '오픈 준비 중입니다 · 준비되면 이 자리에 안내가 표시됩니다';
      });
    }
  }

  if (document.readyState && document.readyState !== 'loading') init();
  else document.addEventListener('DOMContentLoaded', init);
})();

/* 모아링크 공유 페이지 — ML1.… 주소를 풀어 렌더링하고 클릭 수를 로컬에 남깁니다 */
(function () {
  'use strict';

  var M = window.Moalink;
  var mount = document.getElementById('hubMount');
  var errorBox = document.getElementById('viewError');
  var errorMsg = document.getElementById('viewErrorMessage');
  var statsWrap = document.getElementById('viewStatsWrap');
  var statsBody = document.getElementById('statsBody');

  var code = '';
  var model = null;

  function param(name) {
    var search = window.location.search || '';
    var match = new RegExp('[?&]' + name + '=([^&#]*)').exec(search);
    if (!match) return '';
    try {
      return decodeURIComponent(match[1]);
    } catch (e) {
      return match[1];
    }
  }

  function showError(message) {
    if (mount) mount.innerHTML = '';
    if (errorMsg) errorMsg.textContent = message;
    if (errorBox) errorBox.hidden = false;
    if (statsWrap) statsWrap.hidden = true;
    document.title = '링크를 열 수 없습니다 | 모아링크';
  }

  function blockTitle(index) {
    var block = model && model.l[index];
    if (!block) return '#' + (index + 1);
    if (block.k === 'social') {
      var platform = M.PLATFORMS.filter(function (p) { return p.id === block.s; })[0];
      return (block.t || (platform ? platform.name : 'SNS')) + ' (SNS)';
    }
    return block.t || ('링크 ' + (index + 1));
  }

  function renderStats() {
    if (!statsWrap || !statsBody || !code) return;
    var counts = M.readClicks(window.localStorage, code);
    var total = M.totalClicks(counts);
    statsBody.innerHTML = '';
    var rows = 0;
    Object.keys(counts).forEach(function (key) {
      var tr = document.createElement('tr');
      var th = document.createElement('td');
      th.textContent = blockTitle(Number(key));
      var td = document.createElement('td');
      td.textContent = String(counts[key]);
      tr.appendChild(th);
      tr.appendChild(td);
      statsBody.appendChild(tr);
      rows += 1;
    });
    if (!rows) {
      var empty = document.createElement('tr');
      var cell = document.createElement('td');
      cell.setAttribute('colspan', '2');
      cell.textContent = '아직 이 브라우저에서 누른 클릭이 없습니다.';
      empty.appendChild(cell);
      statsBody.appendChild(empty);
    }
    if (total > 0) statsWrap.hidden = false;
  }

  function onClick(event) {
    var target = event.target;
    var anchor = target && target.closest ? target.closest('[data-block]') : null;
    if (!anchor) return;
    var index = anchor.getAttribute('data-block');
    if (index === null) return;
    try {
      M.recordClick(window.localStorage, code, Number(index));
    } catch (e) { /* 기록 실패해도 링크는 열린다 */ }
    renderStats();
  }

  function boot() {
    code = param('d');
    if (!code) {
      showError('공유 주소에 데이터(d)가 없습니다. 링크를 전체 복사해 다시 열어 주세요.');
      return;
    }
    try {
      model = M.decode(code);
    } catch (e) {
      showError(e && e.message ? e.message : '공유 주소를 읽지 못했습니다.');
      return;
    }

    mount.innerHTML = M.renderHub(model);
    var name = M.trimStr(model.n);
    if (name) document.title = name + ' | 모아링크';
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', M.trimStr(model.b) || (name || '내 링크') + '의 링크 모음');

    if (mount.addEventListener) mount.addEventListener('click', onClick, true);
    renderStats();
  }

  boot();
})();

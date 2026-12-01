/* 공개 후기 페이지 — 칩 필터 · 정렬 포함 */
(function () {
  'use strict';

  var isDemo = false;
  var cfg = readCfg();
  var activeChip = '';
  var sortMode = 'recent';

  function readCfg() {
    var hash = location.hash.replace(/^#/, '');
    var match = /(?:^|&)d=([^&]+)/.exec(hash) || /[?&]d=([^&]+)/.exec(location.search);
    if (match) {
      var decoded = HD.decode(decodeURIComponent(match[1]));
      if (decoded) return decoded;
    }
    isDemo = true;
    return HD.sanitize(HD.SAMPLE);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function esc(value) {
    return HD.escapeHtml(value);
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

  function head() {
    var title = cfg.headline || '고객 후기';
    var sub = [cfg.seller, cfg.product].filter(Boolean).join(' · ');
    var all = HD.visibleReviews(cfg);
    var agg = HD.aggregate(all);
    var host = document.getElementById('pageHead');
    host.innerHTML =
      (sub ? '<p class="hd-eyebrow" style="margin-bottom:6px">' + esc(sub) + '</p>' : '') +
      '<h1 style="font-size:26px;font-weight:800;letter-spacing:-0.03em;margin:0 0 10px">' + esc(title) + '</h1>' +
      '<div class="hd-summary" style="margin-bottom:4px">' +
      '<span class="hd-score" style="font-size:30px">' + (agg.count ? agg.average.toFixed(1) : '—') + '</span>' +
      HD.starsHtml(agg.rounded) +
      '<span class="hd-count">후기 ' + agg.count + '개' + (cfg.sample ? ' · 데모 데이터' : '') + '</span>' +
      '</div>';
    document.title = title + ' · ' + (cfg.seller || '후기담');
    if (isDemo) {
      document.getElementById('demoBanner').innerHTML =
        '<div class="notice notice--warn" style="margin-bottom:16px">' +
        '지금 보고 있는 후기는 <strong>데모용 예시 데이터</strong>입니다(실제 구매자 후기가 아닙니다). ' +
        '<a href="studio.html" style="color:inherit">내 후기로 만들기 →</a></div>';
    }
  }

  function toolbar() {
    var host = document.getElementById('toolbar');
    host.innerHTML = '';
    var all = HD.visibleReviews(cfg);
    var counts = {};
    all.forEach(function (review) {
      (review.chips || []).forEach(function (chip) { counts[chip] = (counts[chip] || 0) + 1; });
    });

    var total = el('button', 'filter-chip' + (activeChip ? '' : ' is-on'), '전체 ' + all.length);
    total.type = 'button';
    total.addEventListener('click', function () { activeChip = ''; paint(); });
    host.appendChild(total);

    Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 6).forEach(function (chip) {
      var button = el('button', 'filter-chip' + (activeChip === chip ? ' is-on' : ''), '#' + chip + ' ' + counts[chip]);
      button.type = 'button';
      button.addEventListener('click', function () {
        activeChip = activeChip === chip ? '' : chip;
        paint();
      });
      host.appendChild(button);
    });

    var select = document.createElement('select');
    select.setAttribute('aria-label', '정렬');
    [['recent', '최신순'], ['rating', '별점 높은순'], ['oldest', '오래된순']].forEach(function (pair) {
      var option = document.createElement('option');
      option.value = pair[0];
      option.textContent = pair[1];
      option.selected = pair[0] === sortMode;
      select.appendChild(option);
    });
    select.addEventListener('change', function () {
      sortMode = select.value;
      paint();
    });
    host.appendChild(select);
  }

  function paint() {
    var host = document.getElementById('grid');
    var list = HD.visibleReviews(cfg).slice();
    if (activeChip) {
      list = list.filter(function (review) {
        return (review.chips || []).indexOf(activeChip) >= 0;
      });
    }
    if (sortMode === 'rating') {
      list.sort(function (a, b) { return b.rating - a.rating; });
    } else if (sortMode === 'oldest') {
      list.sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    } else {
      list.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    }

    host.innerHTML = list.length
      ? list.map(function (review) { return HD.cardHtml(review, cfg); }).join('')
      : '<p class="hd-empty" style="grid-column:1/-1">조건에 맞는 후기가 없습니다.</p>';

    toolbar();

    var total = HD.totalReviews(cfg);
    var note = document.getElementById('planNote');
    note.innerHTML = '';
    if (cfg.plan !== 'standard' && total > HD.FREE_LIMIT) {
      note.innerHTML = '<p class="hd-plan-note">무료 플랜은 최근 후기 ' + HD.FREE_LIMIT + '개까지 표시됩니다. ' +
        '스탠다드(월 9,900원)에서 ' + total + '개 전체를 공개할 수 있어요.</p>';
    }
  }

  document.getElementById('copyLinkBtn').addEventListener('click', function () {
    var text = location.href;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { toast('링크를 복사했어요.'); }, fallback);
    } else {
      fallback();
    }
    function fallback() {
      var area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.left = '-9999px';
      document.body.appendChild(area);
      area.select();
      try { document.execCommand('copy'); toast('링크를 복사했어요.'); }
      catch (err) { toast('주소창의 링크를 복사해 주세요.'); }
      area.remove();
    }
  });

  head();
  paint();
})();

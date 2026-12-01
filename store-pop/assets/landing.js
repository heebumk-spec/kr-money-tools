/* 매장판 랜딩 — 업종별 샘플 안내판 미리보기 */
(function () {
  'use strict';

  var SP = window.StorePop;
  var $ = function (id) { return document.getElementById(id); };
  var MM = 96 / 25.4;
  var current = 'cafe';

  var NOTES = {
    cafe: '카페 하루 · 3분할 통합판(A4) — 실제 인쇄 결과 그대로',
    popup: '무드 팝업 · 이벤트 QR(A4) — 혜택 띠 + 응모 QR',
    salon: '살롱 미소 · 3분할 통합판(A4) — 예약 QR + 와이파이',
    unmanned: '무인 스튜디오 · 계좌 안내판(A4) — 다크 테마'
  };

  var SAMPLE_COPY = {
    cafe: {
      kicker: '카페',
      title: '☕ 카페 — 와이파이 + 리뷰판',
      body: '한 장에 와이파이·리뷰 이벤트·인스타를 담았습니다. 손님은 찍고 싶은 QR만 고르면 됩니다.',
      bullets: ['표준 WIFI QR + 리뷰 QR + 인스타 QR', '리뷰 작성 시 아메리카노 1잔 이벤트 문구', '크래프트 종이 테마 · A4']
    },
    popup: {
      kicker: '팝업스토어',
      title: '🛍️ 팝업스토어 — SNS + 결제 안내판',
      body: '팔로우 이벤트를 색 띠로 강조하고, 아래에 현장 계좌이체 안내를 넣었습니다. 기간이 지나면 QR만 바꾸면 됩니다.',
      bullets: ['혜택 문구 강조 띠', '인스타 응모 QR + 기간 표시', '현장 결제·계좌 안내 문구', '화이트 테마 · A4']
    },
    salon: {
      kicker: '미용실',
      title: '💇 미용실 — 예약 + 와이파이판',
      body: '리뷰 칸을 “예약하기”로 바꿔 네이버 예약 QR을 넣었습니다. 대기 시간에 와이파이도 함께 안내됩니다.',
      bullets: ['예약 QR + 와이파이 QR + 인스타 QR', '예약 지연 안내 문구', '파스텔 민트 테마 · A4']
    },
    unmanned: {
      kicker: '무인매장',
      title: '🏪 무인매장 — 계좌 + 이용안내판',
      body: '입금 계좌를 가장 크게, 이용 순서를 번호로 정리했습니다. 문의 전화와 안내 문구까지 한 장에 들어갑니다.',
      bullets: ['계좌번호 큰 글씨 + 계좌 QR', '이용 안내 3단계', '문의 전화 · 안내 문구', '다크 바 테마 · A4']
    }
  };

  function scaled(state, widthPx) {
    var fmt = SP.formatOf(state.format);
    var boardW = fmt.w * MM;
    var boardH = fmt.h * MM;
    var k = widthPx / boardW;
    return '<div class="board-scaler" style="width:' + Math.round(boardW * k) + 'px;height:' + Math.round(boardH * k) + 'px;overflow:hidden">' +
      '<div style="transform:scale(' + (Math.round(k * 10000) / 10000) + ');transform-origin:top left;width:' + Math.round(boardW) + 'px;height:' + Math.round(boardH) + 'px">' +
      SP.renderBoard(state, { demo: true }) + '</div></div>';
  }

  function renderDemo(id) {
    var preset = SP.presetState(id);
    if (!preset) return;
    current = id;
    var stage = $('demoStage');
    if (stage) {
      stage.style.height = Math.round(SP.formatOf(preset.format).h * MM * (Math.min(1, ((stage.clientWidth || 420) - 4) / (SP.formatOf(preset.format).w * MM)))) + 'px';
      stage.innerHTML = scaled(preset, Math.max(200, (stage.clientWidth || 420) - 4));
    }
    var note = $('demoNote');
    if (note) note.textContent = NOTES[id] || '';
    var tabs = document.querySelectorAll('[data-preset]');
    for (var i = 0; i < tabs.length; i += 1) {
      tabs[i].setAttribute('aria-pressed', tabs[i].getAttribute('data-preset') === id ? 'true' : 'false');
    }
  }

  function renderSamples() {
    var host = $('sampleGrid');
    if (!host) return;
    var html = [];
    for (var i = 0; i < SP.PRESETS.length; i += 1) {
      var preset = SP.PRESETS[i];
      var state = SP.presetState(preset.id);
      var copy = SAMPLE_COPY[preset.id] || { kicker: preset.name, title: preset.name, body: preset.blurb, bullets: [] };
      var list = '';
      for (var b = 0; b < copy.bullets.length; b += 1) list += '<li>' + SP.escapeHtml(copy.bullets[b]) + '</li>';
      html.push('<article class="sample" data-sample="' + preset.id + '">' +
        '<div class="sample__preview"><div class="sample__stage">' + scaled(state, 152) + '</div></div>' +
        '<div class="sample__body">' +
        '<p class="sample__kicker">업종 샘플 · ' + SP.escapeHtml(copy.kicker) + '</p>' +
        '<h3>' + SP.escapeHtml(copy.title) + '</h3>' +
        '<p>' + SP.escapeHtml(copy.body) + '</p>' +
        '<ul class="sample__list">' + list + '</ul>' +
        '<div class="sample__cta">' +
        '<a class="btn btn--primary btn--sm" href="studio.html?preset=' + preset.id + '">이 샘플로 시작</a>' +
        '<a class="btn btn--ghost btn--sm" href="studio.html?preset=' + preset.id + '&amp;format=tent">텐트로 만들기</a>' +
        '</div></div></article>');
    }
    host.innerHTML = html.join('');
  }

  function onClick(event) {
    var el = event.target;
    if (!el || !el.getAttribute) return;
    var preset = el.getAttribute('data-preset');
    if (preset) {
      renderDemo(preset);
      return;
    }
  }

  function boot() {
    var css = $('boardCss');
    if (css) css.textContent = SP.boardCss();
    renderSamples();
    renderDemo(current);
    if (document.body) document.body.addEventListener('click', onClick);
    if (window.addEventListener) {
      window.addEventListener('resize', function () { renderDemo(current); });
    }
  }

  boot();
})();

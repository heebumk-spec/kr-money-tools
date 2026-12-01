/* 카드공방 랜딩 — 예시 카드를 실제 엔진으로 그린다 (이미지 파일 없음) */
(function () {
  'use strict';

  var CM = window.CM;
  var $ = function (id) { return document.getElementById(id); };

  var SAMPLES = [
    { layout: 'number', theme: 'dark-gold', title: '월세 세액공제, 이번 달에 챙기세요', badge: '2026 연말정산', metric: { value: '최대 102만원', label: '연간 돌려받는 세금' }, cta: '3초 만에 계산하기' },
    { layout: 'compare', theme: 'clean-white', title: '전세 vs 월세, 3년이면 얼마 차이?', badge: '손익분기', subtitle: '이자·보증료·기회비용까지 넣은 실제 비교', compare: { before: '월 45만원', after: '월 33만원', caption: '전세대출 3억·연 4% 기준' }, cta: '내 조건으로 계산' },
    { layout: 'checklist', theme: 'emerald', title: '환급받기 전에 확인할 3가지', badge: '체크리스트', checklist: { items: ['총급여 5,500만원 이하 확인', '계약서·주민등록등본 준비', '홈택스 3분 신고'] }, cta: '신고하러 가기' },
    { layout: 'product', theme: 'commerce-red', title: '정산 템플릿, 오늘만 이 가격', badge: '오늘의 특가', product: { price: '9,900원', was: '29,000원', quote: '"정산 실수 3년치를 한 번에 잡았습니다."', rating: 4.8 }, cta: '장바구니 담기' }
  ];

  function specOf(sample, overrides) {
    var base = JSON.parse(JSON.stringify(CM.DEFAULT_SPEC));
    var merged = Object.assign(base, sample, overrides || {});
    return CM.normalizeSpec(merged);
  }

  function paintFit(canvas, spec, formatId, width) {
    if (!canvas) return;
    try {
      CM.paintFit(canvas, spec, formatId, width);
    } catch (e) {
      /* canvas 미지원 환경은 조용히 넘어간다 */
    }
  }

  /* ---------------------------------------------------------------- 히어로 */

  var heroTheme = 'dark-gold';

  function heroSpec() {
    return specOf(SAMPLES[0], { theme: heroTheme });
  }

  function renderHero() {
    paintFit($('heroSample'), heroSpec(), 'insta', 560);
  }

  function buildThemeChips() {
    var host = $('heroThemes');
    if (!host) return;
    host.textContent = '';
    CM.THEMES.forEach(function (th) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.setAttribute('aria-pressed', th.id === heroTheme ? 'true' : 'false');
      btn.innerHTML = '<span class="chip__dot" style="background:' + CM.escapeHtml(th.accent) + '"></span>' +
        CM.escapeHtml(th.name);
      btn.addEventListener('click', function () {
        heroTheme = th.id;
        Array.prototype.forEach.call(host.querySelectorAll('.chip'), function (other) {
          other.setAttribute('aria-pressed', other === btn ? 'true' : 'false');
        });
        renderHero();
      });
      host.appendChild(btn);
    });
  }

  /* -------------------------------------------------------- 규격별 샘플 */

  function renderFormatSamples() {
    var spec = specOf(SAMPLES[0]);
    paintFit($('sampleInsta'), spec, 'insta', 300);
    paintFit($('sampleThumb'), spec, 'thumb', 300);
    paintFit($('sampleShop'), spec, 'shop', 300);
    paintFit($('sampleOg'), spec, 'og', 300);
  }

  /* ------------------------------------------------------- 레이아웃 카드 */

  function renderLayoutCards() {
    var host = $('layoutSamples');
    if (!host) return;
    host.textContent = '';
    SAMPLES.forEach(function (sample) {
      var layout = CM.LAYOUTS.filter(function (l) { return l.id === sample.layout; })[0];
      var card = document.createElement('article');
      card.className = 'tile';

      var canvas = document.createElement('canvas');
      canvas.className = 'sample';
      canvas.width = 300;
      canvas.height = 300;
      canvas.setAttribute('role', 'img');
      canvas.setAttribute('aria-label', layout.name + ' 예시 카드');
      card.appendChild(canvas);

      var h3 = document.createElement('h3');
      h3.textContent = layout.name;
      card.appendChild(h3);

      var p = document.createElement('p');
      p.textContent = layout.desc;
      card.appendChild(p);

      host.appendChild(card);
      paintFit(canvas, specOf(sample), 'insta', 300);
    });
  }

  /* ----------------------------------------------------------- 테마 목록 */

  function renderPalette() {
    var host = $('paletteList');
    if (!host) return;
    host.textContent = '';
    CM.THEMES.forEach(function (th, index) {
      var card = document.createElement('article');
      card.className = 'tile';

      var swatch = document.createElement('div');
      swatch.style.height = '64px';
      swatch.style.borderRadius = '10px';
      swatch.style.marginBottom = '10px';
      swatch.style.background = 'linear-gradient(135deg,' + th.bg + ',' + (th.bgAlt || th.bg) + ')';
      swatch.style.border = '1px solid rgba(15,23,42,0.08)';
      swatch.style.display = 'flex';
      swatch.style.alignItems = 'center';
      swatch.style.justifyContent = 'space-between';
      swatch.style.padding = '0 12px';

      var inkSwatch = document.createElement('span');
      inkSwatch.style.width = '46px';
      inkSwatch.style.height = '10px';
      inkSwatch.style.borderRadius = '999px';
      inkSwatch.style.background = th.ink;
      inkSwatch.style.opacity = '0.9';

      var accentSwatch = document.createElement('span');
      accentSwatch.style.width = '26px';
      accentSwatch.style.height = '26px';
      accentSwatch.style.borderRadius = '8px';
      accentSwatch.style.background = th.accent;

      swatch.appendChild(inkSwatch);
      swatch.appendChild(accentSwatch);
      card.appendChild(swatch);

      var h3 = document.createElement('h3');
      h3.textContent = th.name;
      card.appendChild(h3);

      var p = document.createElement('p');
      p.textContent = th.tag;
      card.appendChild(p);

      host.appendChild(card);
    });
  }

  function boot() {
    buildThemeChips();
    renderHero();
    renderFormatSamples();
    renderLayoutCards();
    renderPalette();

    if (document.fonts && document.fonts.load) {
      Promise.all([
        document.fonts.load('800 100px "Pretendard Variable"'),
        document.fonts.load('500 100px "Pretendard Variable"')
      ]).catch(function () { /* 시스템 폰트로 대체 */ }).then(function () {
        renderHero();
        renderFormatSamples();
        renderLayoutCards();
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

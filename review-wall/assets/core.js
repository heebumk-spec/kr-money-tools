/*!
 * 후기담 (Hugidam) core — 인코딩 · 검증 · 렌더링
 * 서버 없이 동작하는 후기 위젯: 설정 전체를 URL 해시(#d=...)에 담아 공유합니다.
 * 브라우저(window.HD)와 Node(module.exports) 양쪽에서 씁니다.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.HD = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VERSION = 1;
  var MAX_REVIEWS = 200;
  var FREE_LIMIT = 10;
  var DEFAULT_ACCENT = '#4f46e5';

  var CHIPS = [
    '설명이 자세해요',
    '답장이 빨라요',
    '실무에 바로 써요',
    '친절하고 편해요',
    '자료가 알차요',
    '가성비가 좋아요',
    '시간이 절약돼요',
    '다시 살래요'
  ];

  /* ---------------------------------------------------------------- 샘플 */

  var SAMPLE = {
    v: 1,
    seller: 'AI Rich Lab',
    product: '크몽 전자책 · 프롬프트 템플릿',
    headline: '수강생이 남긴 후기',
    accent: '#4f46e5',
    layout: 'grid',
    plan: 'free',
    watermark: true,
    sample: true,
    reviews: [
      {
        id: 's1',
        name: '김서연',
        rating: 5,
        chips: ['설명이 자세해요', '실무에 바로 써요'],
        body: '프롬프트 템플릿만 복사해서 바로 썼는데, 반나절 걸리던 보고서 초안이 20분 만에 끝났어요. 초보자도 따라할 수 있게 설명이 친절합니다.',
        date: '2026-11-18',
        consent: true
      },
      {
        id: 's2',
        name: '박준호',
        rating: 5,
        chips: ['자료가 알차요', '가성비가 좋아요'],
        body: '가격은 부담 없는데 구성은 유료 강의급이에요. 엑셀 자동화 파트는 회사에서 바로 적용했습니다.',
        date: '2026-11-12',
        consent: true
      },
      {
        id: 's3',
        name: '이하늘',
        rating: 4,
        chips: ['답장이 빨라요'],
        body: '질문을 남겼더니 당일에 답을 주셨어요. 다만 예시가 조금 더 많았으면 좋겠습니다.',
        date: '2026-11-05',
        consent: true
      },
      {
        id: 's4',
        name: '최민지',
        rating: 5,
        chips: ['시간이 절약돼요', '다시 살래요'],
        body: '블로그 글 쓰는 데 3시간 걸리던 게 40분으로 줄었어요. 템플릿 구조가 그대로 잡혀 있어서 편합니다.',
        date: '2026-10-29',
        consent: true
      },
      {
        id: 's5',
        name: '정우성',
        rating: 5,
        chips: ['실무에 바로 써요'],
        body: '강의 들을 시간이 없어서 전자책으로 샀는데, 필요한 부분만 골라 읽을 수 있어서 좋았어요.',
        date: '2026-10-21',
        consent: true
      },
      {
        id: 's6',
        name: '한지원',
        rating: 4,
        chips: ['친절하고 편해요', '자료가 알차요'],
        body: '결제하고 바로 메일로 받았습니다. PDF에 목차 링크가 있어서 원하는 장을 빨리 찾을 수 있어요.',
        date: '2026-10-14',
        consent: true
      }
    ]
  };

  /* ------------------------------------------------------------- 유틸리티 */

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 제어문자 제거 + 길이 제한. 빈 값이면 fallback.
  function clampStr(value, max, fallback) {
    if (typeof value !== 'string') return fallback;
    var cleaned = value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
    if (!cleaned) return fallback;
    return cleaned.length > max ? cleaned.slice(0, max) : cleaned;
  }

  function uid(prefix) {
    return (prefix || 'r') + Math.random().toString(36).slice(2, 9);
  }

  function hueFromString(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 360;
    return h;
  }

  /* --------------------------------------------------------- base64url */

  function utf8ToBinary(str) {
    var bytes = new TextEncoder().encode(str);
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i]);
    return out;
  }

  function binaryToUtf8(binary) {
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function toBase64Url(text) {
    var b64 = btoa(utf8ToBinary(text));
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(encoded) {
    var b64 = String(encoded).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return binaryToUtf8(atob(b64));
  }

  function encode(cfg) {
    return toBase64Url(JSON.stringify(sanitize(cfg)));
  }

  // 잘못된 문자열이면 null. 예외를 밖으로 던지지 않습니다.
  function decode(encoded) {
    if (!encoded || typeof encoded !== 'string') return null;
    try {
      var json = fromBase64Url(encoded.trim());
      var parsed = JSON.parse(json);
      if (!parsed || typeof parsed !== 'object') return null;
      return sanitize(parsed);
    } catch (err) {
      return null;
    }
  }

  /* ------------------------------------------------------------ 검증 */

  function sanitize(input) {
    var src = input && typeof input === 'object' ? input : {};
    var cfg = {
      v: VERSION,
      seller: clampStr(src.seller, 40, '내 브랜드'),
      product: clampStr(src.product, 60, ''),
      headline: clampStr(src.headline, 90, ''),
      accent: /^#[0-9a-fA-F]{6}$/.test(String(src.accent || '')) ? String(src.accent).toLowerCase() : DEFAULT_ACCENT,
      layout: ['grid', 'carousel', 'badge'].indexOf(src.layout) >= 0 ? src.layout : 'grid',
      plan: src.plan === 'standard' ? 'standard' : 'free',
      watermark: src.watermark === false && src.plan === 'standard' ? false : true,
      sample: src.sample === true,
      reviews: []
    };

    var list = Array.isArray(src.reviews) ? src.reviews.slice(0, MAX_REVIEWS) : [];
    var seen = {};
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || typeof r !== 'object') continue;
      // PIPA: 수집·공개 동의가 확인된 후기만 노출합니다.
      if (r.consent !== true) continue;
      var body = clampStr(r.body, 600, '');
      if (!body) continue;

      var rating = Math.round(Number(r.rating));
      if (!isFinite(rating)) rating = 0;
      rating = Math.max(0, Math.min(5, rating));

      var chips = [];
      if (Array.isArray(r.chips)) {
        for (var c = 0; c < r.chips.length && chips.length < 5; c++) {
          var chip = clampStr(r.chips[c], 20, '');
          if (chip && chips.indexOf(chip) < 0) chips.push(chip);
        }
      }

      var id = clampStr(r.id, 40, '');
      if (!id || seen[id]) id = uid('r');
      seen[id] = true;

      cfg.reviews.push({
        id: id,
        name: clampStr(r.name, 24, '익명'),
        rating: rating,
        chips: chips,
        body: body,
        date: /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || '')) ? String(r.date) : '',
        consent: true,
        hidden: r.hidden === true
      });
    }
    return cfg;
  }

  /* -------------------------------------------------------- 집계·표시 */

  function visibleReviews(cfg) {
    var list = (cfg && Array.isArray(cfg.reviews) ? cfg.reviews : []).filter(function (r) {
      return r && r.consent === true && !r.hidden;
    });
    if (cfg && cfg.plan !== 'standard' && list.length > FREE_LIMIT) {
      return list.slice(0, FREE_LIMIT);
    }
    return list;
  }

  function totalReviews(cfg) {
    return (cfg && Array.isArray(cfg.reviews) ? cfg.reviews : []).filter(function (r) {
      return r && r.consent === true && !r.hidden;
    }).length;
  }

  function aggregate(reviews) {
    var list = Array.isArray(reviews) ? reviews : [];
    if (!list.length) return { count: 0, average: 0, rounded: 0, distribution: [0, 0, 0, 0, 0] };
    var sum = 0;
    var dist = [0, 0, 0, 0, 0];
    for (var i = 0; i < list.length; i++) {
      var rating = Math.max(0, Math.min(5, Math.round(Number(list[i].rating) || 0)));
      sum += rating;
      if (rating >= 1) dist[rating - 1]++;
    }
    var avg = sum / list.length;
    return {
      count: list.length,
      average: Math.round(avg * 10) / 10,
      rounded: Math.round(avg),
      distribution: dist
    };
  }

  function starsHtml(rating, extraClass) {
    var full = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    var out = '';
    for (var i = 1; i <= 5; i++) {
      out += '<span class="hd-star' + (i <= full ? ' is-on' : '') + '">★</span>';
    }
    return '<span class="hd-stars ' + (extraClass || '') + '" role="img" aria-label="별점 5점 중 ' + full + '점">' + out + '</span>';
  }

  function starsText(rating) {
    var full = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
    return '★★★★★'.slice(0, full) + '☆☆☆☆☆'.slice(0, 5 - full);
  }

  function formatDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(iso || ''))) return '';
    return iso.slice(0, 4) + '.' + iso.slice(5, 7) + '.' + iso.slice(8, 10);
  }

  function bodyHtml(text) {
    return escapeHtml(text).replace(/\r?\n/g, '<br>');
  }

  /* ------------------------------------------------------------ 렌더 */

  function cardHtml(review, cfg) {
    var hue = hueFromString(review.name || '?');
    var initial = escapeHtml(String(review.name || '익명').slice(0, 1));
    var chips = (review.chips || [])
      .map(function (chip) {
        return '<li class="hd-chip">#' + escapeHtml(chip) + '</li>';
      })
      .join('');
    var date = formatDate(review.date);
    return (
      '<article class="hd-card">' +
      '<div class="hd-card__top">' +
      '<span class="hd-avatar" aria-hidden="true" style="background:hsl(' + hue + ',70%,92%);color:hsl(' + hue + ',45%,32%)">' + initial + '</span>' +
      '<div class="hd-card__who"><strong class="hd-name">' + escapeHtml(review.name) + '</strong>' +
      starsHtml(review.rating) +
      '</div>' +
      '</div>' +
      '<p class="hd-body">' + bodyHtml(review.body) + '</p>' +
      (chips ? '<ul class="hd-chips">' + chips + '</ul>' : '') +
      (date ? '<div class="hd-card__foot"><time datetime="' + escapeHtml(review.date) + '">' + date + '</time></div>' : '') +
      '</article>'
    );
  }

  function summaryHtml(agg) {
    if (!agg.count) return '<p class="hd-empty">아직 공개된 후기가 없습니다.</p>';
    return (
      '<div class="hd-summary">' +
      '<span class="hd-score">' + agg.average.toFixed(1) + '</span>' +
      starsHtml(agg.rounded) +
      '<span class="hd-count">후기 ' + agg.count + '개</span>' +
      '</div>'
    );
  }

  function watermarkHtml(cfg, href) {
    if (cfg.watermark === false) return '';
    var label = '후기담으로 수집 · 무료로 만들기';
    if (href) {
      return '<a class="hd-watermark" href="' + escapeHtml(href) + '" target="_blank" rel="noopener">' + escapeHtml(label) + '</a>';
    }
    return '<span class="hd-watermark">' + escapeHtml(label) + '</span>';
  }

  function planNoteHtml(cfg, total) {
    if (cfg.plan === 'standard' || total <= FREE_LIMIT) return '';
    return (
      '<p class="hd-plan-note">무료 플랜은 최근 후기 ' + FREE_LIMIT + '개까지 표시됩니다. ' +
      '스탠다드(월 9,900원)에서 ' + total + '개 전체를 공개할 수 있어요.</p>'
    );
  }

  function headHtml(cfg) {
    var title = cfg.headline || '고객 후기';
    var sub = [cfg.seller, cfg.product].filter(Boolean).join(' · ');
    return (
      '<header class="hd-head">' +
      (sub ? '<p class="hd-eyebrow">' + escapeHtml(sub) + '</p>' : '') +
      '<h2 class="hd-title">' + escapeHtml(title) + '</h2>' +
      '</header>'
    );
  }

  function renderWall(cfg, opts) {
    var options = opts || {};
    var list = visibleReviews(cfg);
    var agg = aggregate(list);
    var cards = list.map(function (review) {
      return cardHtml(review, cfg);
    }).join('');
    return (
      '<section class="hd-wall" data-hd-layout="grid" style="--hd-accent:' + escapeHtml(cfg.accent) + '">' +
      headHtml(cfg) +
      summaryHtml(agg) +
      (cards ? '<div class="hd-grid">' + cards + '</div>' : '<p class="hd-empty">아직 공개된 후기가 없습니다.</p>') +
      planNoteHtml(cfg, totalReviews(cfg)) +
      watermarkHtml(cfg, options.ctaHref) +
      '</section>'
    );
  }

  function renderCarousel(cfg, opts) {
    var options = opts || {};
    var list = visibleReviews(cfg);
    var agg = aggregate(list);
    var slides = list.map(function (review) {
      return '<div class="hd-slide">' + cardHtml(review, cfg) + '</div>';
    }).join('');
    return (
      '<section class="hd-wall hd-wall--carousel" data-hd-layout="carousel" style="--hd-accent:' + escapeHtml(cfg.accent) + '">' +
      headHtml(cfg) +
      summaryHtml(agg) +
      (list.length
        ? '<div class="hd-carousel" data-hd-carousel>' +
          '<button class="hd-nav hd-nav--prev" type="button" aria-label="이전 후기">‹</button>' +
          '<div class="hd-carousel__track" tabindex="0">' + slides + '</div>' +
          '<button class="hd-nav hd-nav--next" type="button" aria-label="다음 후기">›</button>' +
          '<div class="hd-dots" data-hd-dots></div>' +
          '</div>'
        : '<p class="hd-empty">아직 공개된 후기가 없습니다.</p>') +
      planNoteHtml(cfg, totalReviews(cfg)) +
      watermarkHtml(cfg, options.ctaHref) +
      '</section>'
    );
  }

  function renderBadge(cfg, opts) {
    var options = opts || {};
    var list = visibleReviews(cfg);
    var agg = aggregate(list);
    var href = options.href || '';
    var tag = href ? 'a' : 'div';
    var attrs = href ? ' href="' + escapeHtml(href) + '" target="_blank" rel="noopener"' : '';
    var label = agg.count ? '후기 ' + agg.count + '개 보기' : '후기 모음';
    return (
      '<' + tag + ' class="hd-badge" style="--hd-accent:' + escapeHtml(cfg.accent) + '"' + attrs + '>' +
      '<span class="hd-badge__stars" aria-hidden="true">' + starsText(agg.average) + '</span>' +
      '<strong class="hd-badge__score">' + (agg.count ? agg.average.toFixed(1) : '—') + '</strong>' +
      '<span class="hd-badge__meta">' + escapeHtml(label) + '</span>' +
      '</' + tag + '>'
    );
  }

  function render(cfg, opts) {
    var layout = cfg && cfg.layout;
    if (layout === 'carousel') return renderCarousel(cfg, opts);
    if (layout === 'badge') return renderBadge(cfg, opts);
    return renderWall(cfg, opts);
  }

  /* --------------------------------------------------- URL · 스니펫 */

  // 기준 페이지(base)에서 후기담 설정을 담은 공유 URL을 만듭니다.
  function buildUrl(baseHref, page, cfg) {
    var url;
    try {
      url = new URL(page, baseHref || 'https://heebumk-spec.github.io/kr-money-tools/review-wall/');
    } catch (err) {
      return page + '#d=' + encode(cfg);
    }
    url.hash = 'd=' + encode(cfg);
    return url.href;
  }

  function iframeSnippet(src, height) {
    var h = Math.max(120, Math.round(Number(height) || 520));
    return (
      '<iframe src="' + escapeHtml(src) + '" title="고객 후기" loading="lazy" ' +
      'style="width:100%;max-width:100%;border:0;height:' + h + 'px" ' +
      'scrolling="no"></iframe>'
    );
  }

  function autoIframeSnippet(src, height) {
    var h = Math.max(120, Math.round(Number(height) || 520));
    return (
      '<!-- 후기담 위젯: 높이가 내용에 맞춰 자동으로 늘어납니다 -->\n' +
      '<div data-hugidam-widget></div>\n' +
      '<script>\n' +
      '(function () {\n' +
      '  var host = document.currentScript.previousElementSibling;\n' +
      '  var f = document.createElement("iframe");\n' +
      '  f.src = ' + JSON.stringify(src) + ';\n' +
      '  f.title = "고객 후기";\n' +
      '  f.loading = "lazy";\n' +
      '  f.scrolling = "no";\n' +
      '  f.style.cssText = "width:100%;border:0;height:' + h + 'px";\n' +
      '  host.appendChild(f);\n' +
      '  window.addEventListener("message", function (e) {\n' +
      '    if (e.source !== f.contentWindow || !e.data || e.data.type !== "hugidam:height") return;\n' +
      '    f.style.height = Math.max(120, Math.ceil(e.data.height) + 8) + "px";\n' +
      '  });\n' +
      '})();\n' +
      '<\\/script>'
    );
  }

  // iframe을 막는 채널(네이버 블로그·스마트스토어 등)용 링크 배지. 인라인 스타일만 사용합니다.
  function badgeSnippet(href, cfg) {
    var list = visibleReviews(cfg);
    var agg = aggregate(list);
    var score = agg.count ? agg.average.toFixed(1) : '—';
    var meta = agg.count ? '후기 ' + agg.count + '개' : '후기 모음';
    return (
      '<a href="' + escapeHtml(href) + '" target="_blank" rel="noopener" ' +
      'style="display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border:1px solid #e5e7eb;' +
      'border-radius:12px;background:#fff;text-decoration:none;font-family:system-ui,-apple-system,\'Apple SD Gothic Neo\',sans-serif;' +
      'color:#111827;font-size:14px;line-height:1">' +
      '<span style="color:#f59e0b;letter-spacing:1px">' + starsText(agg.average) + '</span>' +
      '<strong>' + score + '</strong>' +
      '<span style="color:#6b7280">' + escapeHtml(meta) + ' 보기</span>' +
      '</a>'
    );
  }

  /* ------------------------------------------ 수집 링크 · 후기 코드 */

  // 판매자가 고객에게 보내는 수집 링크 (서버 없이 폼 설정을 링크에 담음)
  function buildCollectUrl(baseHref, cfg) {
    var payload = {
      v: VERSION,
      seller: cfg.seller,
      product: cfg.product,
      accent: cfg.accent,
      chips: (cfg.chips || CHIPS).slice(0, 8),
      ask: clampStr(cfg.ask, 120, '')
    };
    var url;
    try {
      url = new URL('write.html', baseHref || 'https://heebumk-spec.github.io/kr-money-tools/review-wall/');
    } catch (err) {
      return 'write.html#c=' + toBase64Url(JSON.stringify(payload));
    }
    url.hash = 'c=' + toBase64Url(JSON.stringify(payload));
    return url.href;
  }

  function decodeCollect(encoded) {
    if (!encoded) return null;
    try {
      var parsed = JSON.parse(fromBase64Url(String(encoded).trim()));
      if (!parsed || typeof parsed !== 'object') return null;
      return {
        v: VERSION,
        seller: clampStr(parsed.seller, 40, '판매자'),
        product: clampStr(parsed.product, 60, ''),
        accent: /^#[0-9a-fA-F]{6}$/.test(String(parsed.accent || '')) ? String(parsed.accent).toLowerCase() : DEFAULT_ACCENT,
        chips: Array.isArray(parsed.chips)
          ? parsed.chips.map(function (c) { return clampStr(c, 20, ''); }).filter(Boolean).slice(0, 8)
          : CHIPS.slice(0, 8),
        ask: clampStr(parsed.ask, 120, '')
      };
    } catch (err) {
      return null;
    }
  }

  // 고객이 쓴 후기를 판매자에게 건네는 코드 (HD1.xxxx)
  var CODE_PREFIX = 'HD1.';

  function encodeReview(review) {
    var r = sanitize({
      seller: 'x',
      reviews: [{
        name: review && review.name,
        rating: review && review.rating,
        chips: review && review.chips,
        body: review && review.body,
        date: review && review.date,
        consent: true
      }]
    }).reviews[0];
    if (!r) return '';
    var payload = {
      n: r.name,
      r: r.rating,
      c: r.chips,
      b: r.body,
      d: r.date || new Date().toISOString().slice(0, 10)
    };
    return CODE_PREFIX + toBase64Url(JSON.stringify(payload));
  }

  function decodeReview(code) {
    if (!code || typeof code !== 'string') return null;
    var raw = code.trim().replace(/\s+/g, '');
    if (raw.indexOf(CODE_PREFIX) !== 0) return null;
    try {
      var parsed = JSON.parse(fromBase64Url(raw.slice(CODE_PREFIX.length)));
      if (!parsed || typeof parsed !== 'object') return null;
      var reviewed = sanitize({
        seller: 'x',
        reviews: [{
          name: parsed.n,
          rating: parsed.r,
          chips: parsed.c,
          body: parsed.b,
          date: parsed.d,
          consent: true
        }]
      }).reviews[0];
      if (!reviewed) return null;
      reviewed.id = uid('r');
      return reviewed;
    } catch (err) {
      return null;
    }
  }

  /* ------------------------------------------------- 캐러셀 인터랙션 */

  function bindCarousel(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var roots = scope.querySelectorAll('[data-hd-carousel]');
    for (var i = 0; i < roots.length; i++) initCarousel(roots[i]);
  }

  function initCarousel(rootEl) {
    if (rootEl.dataset.hdBound === '1') return;
    rootEl.dataset.hdBound = '1';
    var track = rootEl.querySelector('.hd-carousel__track');
    var dots = rootEl.querySelector('[data-hd-dots]');
    var slides = rootEl.querySelectorAll('.hd-slide');
    if (!track || !slides.length) return;

    for (var i = 0; i < slides.length; i++) {
      var dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'hd-dot';
      dot.setAttribute('aria-label', (i + 1) + '번째 후기');
      (function (index) {
        dot.addEventListener('click', function () {
          scrollToIndex(index);
        });
      })(i);
      if (dots) dots.appendChild(dot);
    }

    function current() {
      var w = slides[0].getBoundingClientRect().width + 16;
      return w > 0 ? Math.round(track.scrollLeft / w) : 0;
    }

    function syncDots() {
      if (!dots) return;
      var idx = current();
      var nodes = dots.children;
      for (var j = 0; j < nodes.length; j++) {
        nodes[j].classList.toggle('is-on', j === idx);
      }
    }

    function scrollToIndex(index) {
      var clamped = Math.max(0, Math.min(slides.length - 1, index));
      var w = slides[0].getBoundingClientRect().width + 16;
      track.scrollTo({ left: w * clamped, behavior: 'smooth' });
    }

    var prev = rootEl.querySelector('.hd-nav--prev');
    var next = rootEl.querySelector('.hd-nav--next');
    if (prev) prev.addEventListener('click', function () { scrollToIndex(current() - 1); });
    if (next) next.addEventListener('click', function () { scrollToIndex(current() + 1); });
    track.addEventListener('scroll', function () {
      window.clearTimeout(track._hdTimer);
      track._hdTimer = window.setTimeout(syncDots, 80);
    });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') { e.preventDefault(); scrollToIndex(current() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); scrollToIndex(current() - 1); }
    });
    syncDots();
  }

  return {
    VERSION: VERSION,
    MAX_REVIEWS: MAX_REVIEWS,
    FREE_LIMIT: FREE_LIMIT,
    DEFAULT_ACCENT: DEFAULT_ACCENT,
    CHIPS: CHIPS,
    SAMPLE: SAMPLE,
    escapeHtml: escapeHtml,
    sanitize: sanitize,
    encode: encode,
    decode: decode,
    toBase64Url: toBase64Url,
    fromBase64Url: fromBase64Url,
    uid: uid,
    visibleReviews: visibleReviews,
    totalReviews: totalReviews,
    aggregate: aggregate,
    starsHtml: starsHtml,
    starsText: starsText,
    formatDate: formatDate,
    cardHtml: cardHtml,
    renderWall: renderWall,
    renderCarousel: renderCarousel,
    renderBadge: renderBadge,
    render: render,
    buildCollectUrl: buildCollectUrl,
    decodeCollect: decodeCollect,
    encodeReview: encodeReview,
    decodeReview: decodeReview,
    CODE_PREFIX: CODE_PREFIX,
    buildUrl: buildUrl,
    iframeSnippet: iframeSnippet,
    autoIframeSnippet: autoIframeSnippet,
    badgeSnippet: badgeSnippet,
    bindCarousel: bindCarousel
  };
});

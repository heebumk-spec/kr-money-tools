/* 문서한장 랜딩 — 예시 문서 · 세무 비교 · 업종 샘플 카드 */
(function () {
  'use strict';

  var QM = window.QM;
  var $ = function (id) { return document.getElementById(id); };

  /* ------------------------------------------------------ 예시 문서 */

  function buildDemo(type) {
    var doc = QM.sampleDoc('design');
    doc.sample = true;
    doc.type = type;
    doc.docNo = QM.makeDocNo(type, doc.date, 1);
    doc.footer = QM.DOC_TYPES[type].footer;
    if (type === 'statement') {
      doc.title = '브랜드 디자인·영상 납품 내역';
      doc.extra = '현금';
    } else if (type === 'invoice') {
      doc.title = '브랜드 디자인·영상 대금 청구';
      doc.extra = QM.addDaysISO(doc.date, 7) + '까지';
    }
    return doc;
  }

  function renderDemo(type) {
    var host = $('demoSheet');
    if (!host) return;
    var doc = buildDemo(type);
    host.innerHTML = QM.sheetHtml(doc, QM.calcTotals(doc.items, doc.taxMode));
    var tabs = document.querySelectorAll('[data-demo-type]');
    for (var i = 0; i < tabs.length; i++) {
      tabs[i].setAttribute('aria-pressed', tabs[i].getAttribute('data-demo-type') === type ? 'true' : 'false');
    }
  }

  function bindDemo() {
    var tabs = document.querySelectorAll('[data-demo-type]');
    for (var i = 0; i < tabs.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () { renderDemo(btn.getAttribute('data-demo-type')); });
      })(tabs[i]);
    }
    renderDemo('quote');
  }

  /* ------------------------------------------------------ 세무 비교 */

  function taxRows(mode, c) {
    if (mode === 'withholding') {
      return [
        ['청구금액(공급가액)', QM.won(c.total)],
        ['소득세 3%', '-' + QM.won(c.withholding.income)],
        ['지방소득세 0.3%', '-' + QM.won(c.withholding.local)],
        ['실수령액', QM.won(c.net)]
      ];
    }
    if (mode === 'included') {
      return [
        ['단가 합계(부가세 포함)', QM.won(c.total)],
        ['공급가액', QM.won(c.supply)],
        ['부가세 10%', QM.won(c.vat)],
        ['받는 금액', QM.won(c.total)]
      ];
    }
    return [
      ['공급가액', QM.won(c.supply)],
      ['부가세 10%', QM.won(c.vat)],
      ['받는 금액', QM.won(c.total)]
    ];
  }

  function renderTaxCards() {
    var host = $('taxCards');
    if (!host) return;
    var base = [{ name: '디자인 외주 1건', spec: '', qty: 1, price: 1000000 }];
    var html = QM.TAX_LIST.map(function (mode) {
      var t = QM.TAX_MODES[mode];
      var c = QM.calcTotals(base, mode);
      var rows = taxRows(mode, c).map(function (r, idx, arr) {
        return '<div class="tax-line' + (idx === arr.length - 1 ? ' tax-line--sum' : '') + '"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>';
      }).join('');
      return '<article class="tax-card" data-tax="' + mode + '">' +
        '<h3>' + QM.escapeHtml(t.name) + '</h3>' +
        '<p class="tax-card__for">' + QM.escapeHtml(t.desc) + '</p>' +
        '<div class="tax-lines">' + rows + '</div>' +
        '<p class="tax-card__base">단가 1,000,000원 기준</p>' +
        '</article>';
    }).join('');
    host.innerHTML = html;
  }

  /* ------------------------------------------------------ 업종 샘플 */

  function renderPresets() {
    var host = $('presetList');
    if (!host) return;
    var html = QM.PRESETS.map(function (p) {
      var c = QM.calcTotals(p.items, p.taxMode);
      var items = p.items.map(function (it) {
        return '<li><span>' + QM.escapeHtml(it.name) + '</span><b>' + QM.won(Math.round(it.qty * it.price)) + '</b></li>';
      }).join('');
      return '<article class="preset" data-preset="' + p.id + '">' +
        '<header class="preset__head"><span class="preset__emoji" aria-hidden="true">' + p.emoji + '</span>' +
        '<h3>' + QM.escapeHtml(p.name) + '</h3></header>' +
        '<p class="preset__title">' + QM.escapeHtml(p.title) + '</p>' +
        '<ul class="preset__items">' + items + '</ul>' +
        '<p class="preset__sum">' + c.count + '품목 · 합계 ' + QM.won(c.total) +
          (p.taxMode === 'withholding' ? ' · 실수령 ' + QM.won(c.net) : '') +
          ' <span>(' + QM.escapeHtml(QM.TAX_MODES[p.taxMode].short) + ')</span></p>' +
        '<a class="btn btn--soft btn--block" href="studio.html#p=' + p.id + '">이 업종 예시로 시작</a>' +
        '</article>';
    }).join('');
    host.innerHTML = html;
  }

  /* ------------------------------------------------------ 기타 */

  function bindPro() {
    var btn = $('proWaitBtn');
    if (!btn) return;
    btn.addEventListener('click', function () {
      btn.textContent = '오픈 준비 중 — 크몽 상점 심사 후 안내드립니다';
    });
  }

  function boot() {
    bindDemo();
    renderTaxCards();
    renderPresets();
    bindPro();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

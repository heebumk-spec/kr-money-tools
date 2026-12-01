/* 연봉 실수령액 페이지 UI */
var sYear = 2027;

function numOf(id) {
  var el = document.getElementById(id);
  return Number(String(el.value).replace(/[^0-9.]/g, '')) || 0;
}
function setNum(id, v) {
  document.getElementById(id).value = String(v);
  render();
}
function won(n) { return Math.round(n).toLocaleString('ko-KR'); }
function comma(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function pickYear(y) {
  sYear = y;
  var btns = document.querySelectorAll('#sYearSeg button');
  for (var i = 0; i < btns.length; i++) {
    btns[i].setAttribute('aria-pressed', String(Number(btns[i].getAttribute('data-year')) === y));
  }
  render();
}

function currentOpt() {
  return {
    annualGross: numOf('sAnnual') * 10000,
    nonTaxMonthly: numOf('sNonTax') * 10000,
    family: Number(document.getElementById('sFamily').value),
    year: sYear,
    eiUp: document.getElementById('sEiUp').checked
  };
}

function render() {
  var opt = currentOpt();
  var r = salCalc(opt);
  var y = SAL.years[r.year];
  document.getElementById('sYearNote').textContent = y.label + ' 근로자 부담 기준';

  var warn = '';
  if (opt.annualGross <= 0) {
    warn = '<div class="notice warn">연봉을 입력하면 결과가 바로 계산됩니다.</div>';
  }

  var html = warn + '<div class="result">' +
    '<p class="rlabel">월 실수령액 (세후, ' + r.year + '년 기준)</p>' +
    '<p class="rnum">' + won(r.monthlyNet) + '<small>원</small></p>' +
    '<p class="rsub">세전 월급 ' + won(r.monthlyGross) + '원 − 공제 ' + won(r.monthlyDeduct) + '원 · 연 실수령 ' + won(r.annualNet) + '원</p>' +
    '</div>';

  html += '<div class="metrics">' +
    metric('월 4대보험', won(r.insuranceTotal) + '원', '소득의 ' + (r.insuranceRate * 100).toFixed(1) + '%') +
    metric('월 소득세+지방세', won(r.monthlyTax + r.monthlyLocal) + '원', '연 ' + won(r.annualTax) + '원') +
    metric('공제 총액(월)', won(r.monthlyDeduct) + '원', '실효 부담률 ' + (r.effectiveRate * 100).toFixed(1) + '%') +
    metric('연 실수령', won(r.annualNet) + '원', '보너스·상여 제외') +
    '</div>';

  html += '<div class="card"><h2>공제 내역</h2><p class="sub">' + r.year + '년 근로자 부담분·세액으로 계산했습니다.</p><ul class="break">' +
    row('세전 월급', won(r.monthlyGross) + '원') +
    row('비과세(월)', '−' + won(opt.nonTaxMonthly) + '원') +
    row('국민연금 (기준소득월액 ' + won(r.ins.base) + '원 × ' + (r.year === 2027 ? '5.0' : '4.75') + '%)', '−' + won(r.ins.np) + '원') +
    row('건강보험 (3.595%)', '−' + won(r.ins.hi) + '원') +
    row('장기요양보험 (건보료 × ' + (r.year === 2027 ? '13.90' : '13.14') + '%)', '−' + won(r.ins.ltc) + '원') +
    row('고용보험 (' + (r.ins.eiRate * 100).toFixed(2) + '%)', '−' + won(r.ins.ei) + '원') +
    row('소득세 (월)', '−' + won(r.monthlyTax) + '원') +
    row('지방소득세 (소득세의 10%)', '−' + won(r.monthlyLocal) + '원') +
    '<li class="total"><span class="k">월 실수령액</span><span class="v pos">' + won(r.monthlyNet) + '원</span></li>' +
    '</ul></div>';

  html += '<div class="card"><h2>소득세 계산 과정</h2><p class="sub">연말정산 기준으로 연간 세액을 구한 뒤 12로 나눴습니다.</p><ul class="break">' +
    row('총급여 (연봉 − 비과세)', won(r.grossSalary) + '원') +
    row('근로소득공제', '−' + won(r.earnedDed) + '원') +
    row('기본공제 (' + opt.family + '명 × 150만원)', '−' + won(r.personal) + '원') +
    row('연금보험료공제 (국민연금 연간)', '−' + won(r.pensionDed) + '원') +
    row('특별소득공제 (건강·장기요양·고용보험료)', '−' + won(r.specialDed) + '원') +
    row('과세표준', won(r.taxBase) + '원') +
    row('산출세액 (기본세율)', won(r.calcTax) + '원') +
    row('근로소득세액공제', '−' + won(r.credit) + '원') +
    '<li class="total"><span class="k">연간 결정세액</span><span class="v">' + won(r.decidedTax) + '원</span></li>' +
    '</ul>' +
    '<div class="actions"><button class="btn" onclick="copyResult()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'severance.html\'">퇴직금도 계산 →</button></div></div>';

  document.getElementById('sOut').innerHTML = html;
  renderTable(opt);
}

function metric(k, v, s) {
  return '<div class="metric"><p class="mk">' + k + '</p><p class="mv">' + v + '</p><p class="ms">' + s + '</p></div>';
}
function row(k, v) {
  return '<li><span class="k">' + k + '</span><span class="v">' + v + '</span></li>';
}

function renderTable(opt) {
  var list = [2400, 3000, 3500, 4000, 4500, 5000, 6000, 7000, 8000, 10000];
  var tb = document.querySelector('#sTable tbody');
  var html = '';
  for (var i = 0; i < list.length; i++) {
    var o = { annualGross: list[i] * 10000, nonTaxMonthly: opt.nonTaxMonthly, family: opt.family, year: opt.year, eiUp: opt.eiUp };
    var r = salCalc(o);
    var hi = Math.abs(list[i] * 10000 - opt.annualGross) < 1 ? ' class="hi"' : '';
    html += '<tr' + hi + '><td><a href="javascript:void(0)" onclick="setNum(\'sAnnual\',' + list[i] + ')">' +
      (list[i] >= 10000 ? '1억원' : won(list[i]) + '만원') + '</a></td>' +
      '<td class="num">' + won(r.insuranceTotal) + '</td>' +
      '<td class="num">' + won(r.monthlyTax + r.monthlyLocal) + '</td>' +
      '<td class="num"><b>' + won(r.monthlyNet) + '</b></td>' +
      '<td class="num">' + won(r.annualNet) + '</td></tr>';
  }
  tb.innerHTML = html;
}

function copyResult() {
  var r = salCalc(currentOpt());
  var txt = '[2027 연봉 실수령액]\n세전 연봉 ' + won(currentOpt().annualGross) + '원\n' +
    '월 실수령 ' + won(r.monthlyNet) + '원\n4대보험 ' + won(r.insuranceTotal) + '원\n' +
    '소득세+지방세 ' + won(r.monthlyTax + r.monthlyLocal) + '원\n' +
    '연 실수령 ' + won(r.annualNet) + '원\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

document.getElementById('sAnnual').addEventListener('input', function () { comma(this); render(); });
document.getElementById('sNonTax').addEventListener('input', function () { comma(this); render(); });
document.getElementById('sFamily').addEventListener('change', render);
render();

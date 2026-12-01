/* 주담대 DSR 페이지 UI */
var lState = { region: 'metro', sector: 'bank' };

function wonL(n) { return Math.round(n).toLocaleString('ko-KR'); }
function setL(id, v) { document.getElementById(id).value = wonL(v); renderLoan(); }
function commaL(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function numL(id) {
  var v = String(document.getElementById(id).value).replace(/[^0-9.]/g, '');
  return v ? Number(v) : 0;
}
function pickL(group, v) {
  lState[group === 'lRegion' ? 'region' : 'sector'] = v;
  var btns = document.querySelectorAll('#' + group + ' button');
  for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', String(btns[i].getAttribute('data-v') === v));
  renderLoan();
}

function renderLoan() {
  var income = numL('lIncome') * 10000;
  var existing = numL('lExisting') * 10000;
  var price = numL('lPrice') * 10000;
  var principal = numL('lPrincipal') * 10000;
  var rate = (Number(document.getElementById('lRate').value) || 0) / 100;
  var years = Number(document.getElementById('lYears').value);
  var method = document.getElementById('lMethod').value;

  var opt = {
    income: income, existingAnnual: existing, principal: principal, rate: rate,
    years: years, method: method, region: lState.region, sector: lState.sector, kind: 'mortgage'
  };
  var d = loanDsr(opt);
  var limit = LOAN.dsrLimit[lState.sector];
  var maxP = loanMaxPrincipal(opt);

  var acq = loanAcqTax({
    price: price,
    houses: Number(document.getElementById('lHouses').value),
    regulated: document.getElementById('lReg').value,
    over85: document.getElementById('lOver85').checked,
    firstHome: document.getElementById('lFirst').checked
  });

  var over = d.dsrStress > limit;
  var html = '<div class="result' + (over ? ' warn' : '') + '">' +
    '<p class="rlabel">스트레스 DSR <span class="pill ' + (over ? 'red' : 'green') + '">' + (over ? '한도 초과' : '한도 내') + '</span></p>' +
    '<p class="rnum">' + (d.dsrStress * 100).toFixed(1) + '<small>%</small></p>' +
    '<p class="rsub">한도 ' + (limit * 100).toFixed(0) + '% · 실제 금리 ' + (rate * 100).toFixed(2) + '% + 스트레스 ' + (d.stressAdd * 100).toFixed(2) + '%p = ' + (d.stressedRate * 100).toFixed(2) + '%</p>' +
    '</div>';

  html += '<div class="metrics">' +
    '<div class="metric"><p class="mk">월 상환액 (실제 금리)</p><p class="mv">' + wonL(d.monthly) + '원</p><p class="ms">' + years + '년 ' + methodName(method) + '</p></div>' +
    '<div class="metric"><p class="mk">스트레스 적용 월 상환액</p><p class="mv">' + wonL(d.stressMonthly) + '원</p><p class="ms">DSR 산정 기준</p></div>' +
    '<div class="metric"><p class="mk">DSR (실제 금리)</p><p class="mv">' + (d.dsr * 100).toFixed(1) + '%</p><p class="ms">연 원리금 ' + wonL(d.yearRepay) + '원</p></div>' +
    '<div class="metric"><p class="mk">DSR 한도 내 최대 대출</p><p class="mv">' + wonL(maxP) + '원</p><p class="ms">스트레스 기준</p></div>' +
    '</div>';

  html += '<div class="card"><h2>상환 계획</h2><ul class="break">' +
    '<li><span class="k">대출금액</span><span class="v">' + wonL(principal) + '원</span></li>' +
    '<li><span class="k">총 이자 (' + years + '년)</span><span class="v">' + wonL(d.totalInterest) + '원</span></li>' +
    '<li><span class="k">총 상환액</span><span class="v">' + wonL(principal + d.totalInterest) + '원</span></li>' +
    '<li><span class="k">연간 원리금 (DSR 분자)</span><span class="v">' + wonL(d.yearRepay) + '원</span></li>' +
    '<li><span class="k">기존 대출 연 원리금</span><span class="v">' + wonL(existing) + '원</span></li>' +
    '<li><span class="k">스트레스 기준 연간 원리금</span><span class="v">' + wonL(d.yearRepayStress + existing) + '원</span></li>' +
    '<li class="total"><span class="k">DSR</span><span class="v ' + (over ? 'neg' : 'pos') + '">' + (d.dsrStress * 100).toFixed(1) + '% / 한도 ' + (limit * 100).toFixed(0) + '%</span></li>' +
    '</ul>';
  if (over) {
    html += '<div class="notice warn" style="margin-top:12px"><b>DSR 한도를 초과했습니다.</b> 대출금액을 ' + wonL(Math.max(0, principal - maxP)) + '원 줄이거나, 기간을 늘리거나, 기존 대출을 먼저 상환해야 합니다.</div>';
  }
  html += '</div>';

  html += '<div class="card"><h2>취득세</h2><p class="sub">취득가액 ' + wonL(price) + '원 · ' + houseName() + '</p><ul class="break">' +
    '<li><span class="k">적용 취득세율' + (acq.heavy ? ' <span class="pill red">중과</span>' : '') + '</span><span class="v">' + (acq.rate * 100).toFixed(2) + '%</span></li>' +
    '<li><span class="k">취득세</span><span class="v">' + wonL(acq.tax) + '원</span></li>' +
    '<li><span class="k">지방교육세</span><span class="v">' + wonL(acq.edu) + '원</span></li>' +
    '<li><span class="k">농어촌특별세</span><span class="v">' + wonL(acq.farm) + '원</span></li>' +
    (acq.cut > 0 ? '<li><span class="k">생애최초 감면</span><span class="v pos">−' + wonL(acq.cut) + '원</span></li>' : '') +
    '<li class="total"><span class="k">취득세 합계</span><span class="v">' + wonL(acq.total) + '원</span></li>' +
    '</ul></div>';

  var need = price + acq.total - principal;
  html += '<div class="card"><h2>내가 준비할 현금</h2><ul class="break">' +
    '<li><span class="k">취득가액</span><span class="v">' + wonL(price) + '원</span></li>' +
    '<li><span class="k">취득세 등</span><span class="v">+' + wonL(acq.total) + '원</span></li>' +
    '<li><span class="k">대출</span><span class="v neg">−' + wonL(principal) + '원</span></li>' +
    '<li class="total"><span class="k">필요 자기자금</span><span class="v">' + wonL(need) + '원</span></li>' +
    '</ul><p class="lede-note">중개보수·법무사 비용·이사비·인테리어는 포함하지 않았습니다(보통 취득가액의 1~2%).</p>' +
    '<div class="actions"><button class="btn" onclick="copyLoan()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'rent-vs-jeonse.html\'">전세 vs 월세 비교 →</button></div></div>';

  document.getElementById('lOut').innerHTML = html;
}

function methodName(m) {
  return m === 'principal' ? '원금균등' : (m === 'interest' ? '만기일시' : '원리금균등');
}
function houseName() {
  var h = Number(document.getElementById('lHouses').value);
  var reg = document.getElementById('lReg').value === 'yes' ? '조정대상지역' : '비조정지역';
  return h + '주택 · ' + reg + (document.getElementById('lOver85').checked ? ' · 85㎡ 초과' : ' · 85㎡ 이하');
}

function copyLoan() {
  var d = loanDsr({
    income: numL('lIncome') * 10000, existingAnnual: numL('lExisting') * 10000,
    principal: numL('lPrincipal') * 10000, rate: (Number(document.getElementById('lRate').value) || 0) / 100,
    years: Number(document.getElementById('lYears').value), method: document.getElementById('lMethod').value,
    region: lState.region, sector: lState.sector
  });
  var txt = '[주담대 DSR]\n월 상환 ' + wonL(d.monthly) + '원\n스트레스 DSR ' + (d.dsrStress * 100).toFixed(1) + '%\n' +
    '총 이자 ' + wonL(d.totalInterest) + '원\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

['lIncome', 'lExisting', 'lPrice', 'lPrincipal'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', function () { commaL(this); renderLoan(); });
});
['lRate', 'lYears', 'lMethod', 'lHouses', 'lReg', 'lOver85', 'lFirst'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', renderLoan);
  document.getElementById(id).addEventListener('change', renderLoan);
});
renderLoan();

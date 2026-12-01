/* 전세 vs 월세 페이지 UI */
function wonR(n) { return Math.round(n).toLocaleString('ko-KR'); }
function setR(id, v) { document.getElementById(id).value = wonR(v); renderRvj(); }
function commaR(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function numR(id) {
  var v = String(document.getElementById(id).value).replace(/[^0-9.]/g, '');
  return v ? Number(v) : 0;
}

function renderRvj() {
  var opt = {
    deposit: numR('rDeposit') * 10000,
    loanAmount: numR('rLoan') * 10000,
    loanRate: (Number(document.getElementById('rLoanRate').value) || 0) / 100,
    guaranteeRate: (Number(document.getElementById('rGuarantee').value) || 0) / 100,
    includeEquity: document.getElementById('rIncludeEquity').checked,
    equityRate: (Number(document.getElementById('rEquityRate').value) || 0) / 100,
    monthly: numR('rMonthly') * 10000,
    gross: numR('rGross') * 10000,
    youth: document.getElementById('rYouth').checked,
    reform: document.getElementById('rReform').checked,
    years: Number(document.getElementById('rYears').value)
  };
  var c = rvjCompare(opt);
  var j = c.jeonse, r = c.rent;

  var cheaperName = c.cheaper === 'jeonse' ? '전세' : (c.cheaper === 'rent' ? '월세' : '동일');
  var html = '<div class="result">' +
    '<p class="rlabel">연간 ' + wonR(c.diffAnnual) + '원 · 월 ' + wonR(c.diffMonthly) + '원 차이</p>' +
    '<p class="rnum">' + cheaperName + '가 유리<small>' + (c.cheaper === 'same' ? '' : ' (연 ' + wonR(c.diffAnnual) + '원)') + '</small></p>' +
    '<p class="rsub">' + c.years + '년 거주하면 누적 ' + wonR(c.diffTotal) + '원 차이 · 손익분기 월세 ' + wonR(c.bepMonthly) + '원/월</p>' +
    '</div>';

  html += '<div class="compare">' +
    '<div class="card"><h2>전세</h2><p class="sub">보증금 ' + wonR(opt.deposit) + '만원 · 대출 ' + wonR(j.loan) + '만원</p><ul class="break">' +
    '<li><span class="k">전세대출 이자</span><span class="v">' + wonR(j.interest) + '</span></li>' +
    '<li><span class="k">보증료</span><span class="v">' + wonR(j.guarantee) + '</span></li>' +
    '<li><span class="k">자기자본 기회비용</span><span class="v">' + wonR(j.opportunity) + '</span></li>' +
    '<li class="total"><span class="k">연 순부담</span><span class="v">' + wonR(j.net) + '</span></li>' +
    '<li><span class="k">월 환산</span><span class="v">' + wonR(c.jeonseMonthly) + '</span></li>' +
    '</ul></div>' +
    '<div class="card"><h2>월세</h2><p class="sub">월 ' + wonR(opt.monthly) + '만원 · 세액공제 ' + (r.detail.rate * 100) + '%</p><ul class="break">' +
    '<li><span class="k">연 월세</span><span class="v">' + wonR(r.grossAnnual) + '</span></li>' +
    '<li><span class="k">세액공제 환급</span><span class="v pos">−' + wonR(r.credit) + '</span></li>' +
    '<li><span class="k">공제 대상 월세</span><span class="v">' + wonR(r.detail.base) + '</span></li>' +
    '<li class="total"><span class="k">연 순부담</span><span class="v">' + wonR(r.net) + '</span></li>' +
    '<li><span class="k">월 환산</span><span class="v">' + wonR(c.rentMonthly) + '</span></li>' +
    '</ul></div>' +
    '</div>';

  html += '<div class="card"><h2>거주기간별 누적 차이</h2><div class="tblwrap"><table class="tbl">' +
    '<thead><tr><th>기간</th><th class="num">전세 누적</th><th class="num">월세 누적(순)</th><th class="num">차이</th></tr></thead><tbody>';
  var list = [1, 2, 3, 5, 10];
  for (var i = 0; i < list.length; i++) {
    var y = list[i];
    var jt = j.net * y, rt = r.net * y;
    html += '<tr><td>' + y + '년</td><td class="num">' + wonR(jt) + '</td><td class="num">' + wonR(rt) + '</td>' +
      '<td class="num"><b>' + wonR(Math.abs(jt - rt)) + '</b><br><span style="font-size:11px;color:#6b7280">' + (jt > rt ? '월세 유리' : '전세 유리') + '</span></td></tr>';
  }
  html += '</tbody></table></div>' +
    '<p class="lede-note">※ 세액공제는 매년 같은 조건으로 받는다고 가정했습니다. 총급여가 8,000만원을 넘으면 월세 세액공제 대상이 아닙니다.</p></div>';

  if (!r.detail.eligible) {
    html += '<div class="notice warn"><b>총급여가 8,000만원을 넘어 월세 세액공제 대상이 아닙니다.</b> 월세에는 공제 없이 월세 전액이 비용으로 들어갑니다.</div>';
  }

  var conv = rvjConversionRate(opt.monthly, opt.deposit, Math.max(0, opt.deposit - j.loan));
  html += '<div class="card"><h2>참고: 전월세 전환율</h2><p class="sub">전세보증금 ' + wonR(opt.deposit) + '만원과 월세 ' + wonR(opt.monthly) + '만원을 같은 조건으로 볼 때</p>' +
    '<ul class="break"><li><span class="k">보증금 차액</span><span class="v">' + wonR(Math.max(0, opt.deposit - j.loan)) + '만원</span></li>' +
    '<li><span class="k">연 월세</span><span class="v">' + wonR(opt.monthly * 12) + '만원</span></li>' +
    '<li class="total"><span class="k">전환율</span><span class="v">' + (conv * 100).toFixed(2) + '%</span></li></ul>' +
    '<p class="lede-note">법정 전월세 전환율 상한(한국은행 기준금리 + 2%p)을 넘으면 임차인이 이의를 제기할 수 있습니다.</p>' +
    '<div class="actions"><button class="btn" onclick="copyRvj()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'loan-dsr.html\'">주담대로 비교 →</button></div></div>';

  document.getElementById('rOut').innerHTML = html;
}

function copyRvj() {
  var opt = {
    deposit: numR('rDeposit') * 10000, loanAmount: numR('rLoan') * 10000,
    loanRate: (Number(document.getElementById('rLoanRate').value) || 0) / 100,
    guaranteeRate: (Number(document.getElementById('rGuarantee').value) || 0) / 100,
    includeEquity: document.getElementById('rIncludeEquity').checked,
    equityRate: (Number(document.getElementById('rEquityRate').value) || 0) / 100,
    monthly: numR('rMonthly') * 10000, gross: numR('rGross') * 10000,
    youth: document.getElementById('rYouth').checked, reform: document.getElementById('rReform').checked,
    years: Number(document.getElementById('rYears').value)
  };
  var c = rvjCompare(opt);
  var txt = '[전세 vs 월세]\n전세 연 비용 ' + wonR(c.jeonse.net) + '원\n월세 연 순부담 ' + wonR(c.rent.net) + '원\n' +
    (c.cheaper === 'jeonse' ? '전세' : '월세') + '가 연 ' + wonR(c.diffAnnual) + '원 유리\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

['rDeposit', 'rLoan', 'rMonthly', 'rGross'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', function () { commaR(this); renderRvj(); });
});
['rLoanRate', 'rGuarantee', 'rEquityRate', 'rYears', 'rIncludeEquity', 'rYouth', 'rReform'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', renderRvj);
  document.getElementById(id).addEventListener('change', renderRvj);
});
renderRvj();

/* 실업급여 페이지 UI */
function wonU(n) { return Math.round(n).toLocaleString('ko-KR'); }
function setU(id, v) { document.getElementById(id).value = wonU(v); renderUne(); }
function commaU(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function numU(id) {
  var v = String(document.getElementById(id).value).replace(/[^0-9]/g, '');
  return v ? Number(v) : 0;
}

function renderUne() {
  var age = Number(document.getElementById('uAge').value) || 0;
  var hours = Number(document.getElementById('uHours').value) || 8;
  var yrs = uneYears(document.getElementById('uYears').value, document.getElementById('uMonths').value);
  var disabled = document.getElementById('uDisabled').checked;
  var wage = numU('uWage');
  var period = Number(document.getElementById('uPeriod').value) || 91;
  var next = document.getElementById('uNext').checked;
  var year = next ? 2027 : 2026;

  var r = uneCalc({ monthlyWage: wage, periodDays: period, hours: hours, insuredYears: yrs, age: age, disabled: disabled, year: year });
  var b = r.base;

  var appliedTxt = b.applied === 'upper' || b.applied === 'lower-over-cap'
    ? '상한액 적용' : (b.applied === 'lower' ? '하한액 적용' : '평균임금의 60%');
  var appliedCls = (b.applied === 'upper' || b.applied === 'lower-over-cap') ? 'red' : (b.applied === 'lower' ? 'gray' : 'green');

  var html = '<div class="result' + (b.applied === 'upper' || b.applied === 'lower-over-cap' ? ' warn' : '') + '">' +
    '<p class="rlabel">1일 구직급여일액 <span class="pill ' + appliedCls + '">' + appliedTxt + '</span></p>' +
    '<p class="rnum">' + wonU(b.daily) + '<small>원</small></p>' +
    '<p class="rsub">' + r.days + '일 수급 → 총 ' + wonU(r.total) + '원 (세전)</p>' +
    '</div>';

  html += '<div class="metrics">' +
    '<div class="metric"><p class="mk">소정급여일수</p><p class="mv">' + r.days + '일</p><p class="ms">' + (age >= 50 || disabled ? '50세 이상·장애인' : '50세 미만') + ' · 가입 ' + yrs.toFixed(1) + '년</p></div>' +
    '<div class="metric ok"><p class="mk">총 예상 수령액</p><p class="mv">' + wonU(r.total) + '원</p><p class="ms">' + wonU(b.daily) + '원 × ' + r.days + '일</p></div>' +
    '<div class="metric"><p class="mk">월 환산(30일)</p><p class="mv">' + wonU(r.monthly30) + '원</p><p class="ms">첫 달은 대기 7일 차감 ' + wonU(r.netFirstMonth) + '원</p></div>' +
    '<div class="metric"><p class="mk">수급기간 한도</p><p class="mv">12개월</p><p class="ms">이직일 다음 날부터</p></div>' +
    '</div>';

  html += '<div class="card"><h2>계산 과정</h2><ul class="break">' +
    '<li><span class="k">이직 전 3개월 임금총액</span><span class="v">' + wonU(wage * 3) + '원</span></li>' +
    '<li><span class="k">기초일액 = 임금총액 ÷ ' + period + '일</span><span class="v">' + wonU(b.baseRaw) + '원' + (b.capped ? ' <span class="pill red">상한 113,500</span>' : '') + '</span></li>' +
    '<li><span class="k">× 60%</span><span class="v">' + wonU(b.raw) + '원</span></li>' +
    '<li><span class="k">상한액 (113,500 × 60%)</span><span class="v">' + wonU(b.upper) + '원</span></li>' +
    '<li><span class="k">하한액 (최저임금 ' + wonU(UNE.minWage[year]) + '원 × ' + hours + '시간 × 80%)</span><span class="v">' + wonU(b.lower) + '원</span></li>' +
    '<li class="total"><span class="k">적용 1일 구직급여일액</span><span class="v">' + wonU(b.daily) + '원</span></li>' +
    '</ul>' +
    '<div class="actions"><button class="btn" onclick="copyUne()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'severance.html\'">퇴직금도 계산 →</button></div></div>';

  if (next) {
    html += '<div class="notice warn"><b>2027년 이직자 참고:</b> 최저임금이 시급 10,700원으로 올라 하한액이 68,480원이 되고, 이는 현행 상한액 68,100원보다 380원 높습니다. 상한액 시행령 개정 전까지는 하한액이 지급되는 것으로 계산했으며, 개정 결과에 따라 금액이 달라질 수 있습니다.</div>';
  }

  document.getElementById('uOut').innerHTML = html;
}

function copyUne() {
  var age = Number(document.getElementById('uAge').value) || 0;
  var hours = Number(document.getElementById('uHours').value) || 8;
  var yrs = uneYears(document.getElementById('uYears').value, document.getElementById('uMonths').value);
  var r = uneCalc({
    monthlyWage: numU('uWage'), periodDays: Number(document.getElementById('uPeriod').value) || 91,
    hours: hours, insuredYears: yrs, age: age, disabled: document.getElementById('uDisabled').checked,
    year: document.getElementById('uNext').checked ? 2027 : 2026
  });
  var txt = '[실업급여 계산]\n1일 ' + wonU(r.base.daily) + '원 × ' + r.days + '일 = ' + wonU(r.total) + '원\n' +
    '(기초일액 ' + wonU(r.base.base) + '원, 하한 ' + wonU(r.base.lower) + '원)\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

document.getElementById('uWage').addEventListener('input', function () { commaU(this); renderUne(); });
['uAge', 'uHours', 'uYears', 'uMonths', 'uPeriod', 'uDisabled', 'uNext'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', renderUne);
  document.getElementById(id).addEventListener('change', renderUne);
});
renderUne();

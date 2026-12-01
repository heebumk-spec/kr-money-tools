/* 퇴직금 페이지 UI */
function wonS(n) { return Math.round(n).toLocaleString('ko-KR'); }
function setRaw(id, v) { document.getElementById(id).value = wonS(v); renderSev(); }
function commaFmt(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function parseRaw(id) {
  var v = String(document.getElementById(id).value).replace(/[^0-9]/g, '');
  return v ? Number(v) : 0;
}
function parseDate(id) {
  var v = document.getElementById(id).value;
  if (!v) return null;
  var p = v.split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function renderSev() {
  var join = parseDate('vJoin'), leave = parseDate('vLeave');
  var out = document.getElementById('vOut');
  if (!join || !leave || leave <= join) {
    document.getElementById('vDays').textContent = '—';
    document.getElementById('vYears').textContent = '—';
    out.innerHTML = '<div class="notice warn">입사일과 퇴사일을 확인해 주세요. 퇴사일이 입사일보다 뒤여야 합니다.</div>';
    return;
  }
  var wage3 = parseRaw('vWage3');
  var bonus = parseRaw('vBonus');
  var annual = parseRaw('vAnnual');
  var period = Number(document.getElementById('vPeriod').value) || sevPeriodDays(leave);
  var direct = parseRaw('vPayDirect');

  var totalWage = wage3 + bonus * 3 / 12 + annual * 3 / 12;
  var r = sevCalc({ join: join, leave: leave, totalWage: totalWage, periodDays: period, payOverride: direct });

  document.getElementById('vDays').textContent = wonS(r.workDays) + '일';
  document.getElementById('vYears').textContent = r.years + '년';

  var html = '';
  if (!r.eligible) {
    html += '<div class="notice warn"><b>재직 1년 미만(' + wonS(r.workDays) + '일)이라 퇴직금 지급 의무가 없습니다.</b> 근로자퇴직급여 보장법 제4조 단서에 따라 계속근로기간 1년 미만은 퇴직급여 적용 대상이 아닙니다. 사규에서 더 주기로 정했다면 그 금액을 직접 입력해 세금만 계산해 보세요.</div>';
  }

  html += '<div class="result">' +
    '<p class="rlabel">세후 퇴직금 실수령액</p>' +
    '<p class="rnum">' + wonS(r.net) + '<small>원</small></p>' +
    '<p class="rsub">퇴직금 ' + wonS(r.severance) + '원 − 퇴직소득세 ' + wonS(r.tax) + '원 − 지방소득세 ' + wonS(r.local) + '원</p>' +
    '</div>';

  html += '<div class="metrics">' +
    '<div class="metric"><p class="mk">1일 평균임금</p><p class="mv">' + wonS(r.avgDaily) + '원</p><p class="ms">3개월 ' + period + '일 기준</p></div>' +
    '<div class="metric"><p class="mk">퇴직금 (세전)</p><p class="mv">' + wonS(r.severance) + '원</p><p class="ms">평균임금 × 30 × ' + wonS(r.workDays) + '/365</p></div>' +
    '<div class="metric"><p class="mk">퇴직소득세 합계</p><p class="mv">' + wonS(r.totalTax) + '원</p><p class="ms">실효세율 ' + (r.effectiveRate * 100).toFixed(2) + '%</p></div>' +
    '<div class="metric"><p class="mk">근속연수</p><p class="mv">' + r.years + '년</p><p class="ms">1년 미만 올림</p></div>' +
    '</div>';

  html += '<div class="card"><h2>퇴직금 계산 과정</h2><ul class="break">' +
    '<li><span class="k">3개월 임금 + 상여·연차수당 3/12</span><span class="v">' + wonS(totalWage) + '원</span></li>' +
    '<li><span class="k">1일 평균임금 (' + period + '일로 나눔)</span><span class="v">' + wonS(r.avgDaily) + '원</span></li>' +
    '<li><span class="k">퇴직금 = 평균임금 × 30 × ' + wonS(r.workDays) + '/365</span><span class="v">' + wonS(r.severance) + '원</span></li>' +
    '</ul></div>';

  html += '<div class="card"><h2>퇴직소득세 계산 과정</h2><p class="sub">연분연승: 1년치로 환산해 세율을 매기고 다시 근속연수만큼 되돌립니다.</p><ul class="break">' +
    '<li><span class="k">퇴직소득금액</span><span class="v">' + wonS(r.severance) + '원</span></li>' +
    '<li><span class="k">근속연수공제 (' + r.years + '년)</span><span class="v">−' + wonS(r.serviceDed) + '원</span></li>' +
    '<li><span class="k">환산급여 ÷' + r.years + '년 × 12</span><span class="v">' + wonS(r.converted) + '원</span></li>' +
    '<li><span class="k">환산급여공제</span><span class="v">−' + wonS(r.convertedDed) + '원</span></li>' +
    '<li><span class="k">과세표준</span><span class="v">' + wonS(r.taxBase) + '원</span></li>' +
    '<li><span class="k">기본세율 산출세액</span><span class="v">' + wonS(r.calcTax) + '원</span></li>' +
    '<li><span class="k">산출세액 ÷ 12 × ' + r.years + '년</span><span class="v">' + wonS(r.tax) + '원</span></li>' +
    '<li><span class="k">지방소득세 (10%)</span><span class="v">' + wonS(r.local) + '원</span></li>' +
    '<li class="total"><span class="k">세후 실수령 퇴직금</span><span class="v pos">' + wonS(r.net) + '원</span></li>' +
    '</ul>' +
    '<div class="actions"><button class="btn" onclick="copySev()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'unemployment.html\'">실업급여도 계산 →</button></div></div>';

  out.innerHTML = html;
}

function copySev() {
  var join = parseDate('vJoin'), leave = parseDate('vLeave');
  var totalWage = parseRaw('vWage3') + parseRaw('vBonus') * 0.25 + parseRaw('vAnnual') * 0.25;
  var period = Number(document.getElementById('vPeriod').value) || sevPeriodDays(leave);
  var r = sevCalc({ join: join, leave: leave, totalWage: totalWage, periodDays: period, payOverride: parseRaw('vPayDirect') });
  var txt = '[퇴직금 계산]\n재직 ' + r.workDays + '일 / 근속 ' + r.years + '년\n퇴직금 ' + wonS(r.severance) + '원\n' +
    '퇴직소득세 ' + wonS(r.tax) + '원 + 지방소득세 ' + wonS(r.local) + '원\n실수령 ' + wonS(r.net) + '원\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

['vJoin', 'vLeave'].forEach(function (id) {
  document.getElementById(id).addEventListener('change', function () {
    var leave = parseDate('vLeave');
    if (leave) document.getElementById('vPeriod').value = sevPeriodDays(leave);
    renderSev();
  });
});
['vWage3', 'vBonus', 'vAnnual', 'vPayDirect'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', function () { commaFmt(this); renderSev(); });
});
document.getElementById('vPeriod').addEventListener('input', renderSev);
(function () {
  var leave = parseDate('vLeave');
  if (leave) document.getElementById('vPeriod').value = sevPeriodDays(leave);
})();
renderSev();

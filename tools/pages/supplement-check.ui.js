/* 영양제 가성비 페이지 UI */
function wonP(n) {
  if (n >= 1000) return Math.round(n).toLocaleString('ko-KR') + '원';
  return (Math.round(n * 10) / 10).toLocaleString('ko-KR') + '원';
}
function commaP(el) {
  var v = String(el.value).replace(/[^0-9]/g, '');
  el.value = v ? Number(v).toLocaleString('ko-KR') : '';
}
function numP(id) {
  var v = String(document.getElementById(id).value).replace(/[^0-9.]/g, '');
  return v ? Number(v) : 0;
}

function product(side) {
  return {
    price: numP(side + 'Price'),
    units: numP(side + 'Units'),
    perServing: numP(side + 'Per'),
    servingsPerDay: numP(side + 'Times'),
    mgPerUnit: numP(side + 'Mg')
  };
}

function renderSup() {
  var kind = document.getElementById('pKind').value;
  var ref = SUP.ref[kind];
  document.getElementById('pUnitLabel').value = ref.unit;
  document.getElementById('aMgUnit').textContent = ref.unit;
  document.getElementById('bMgUnit').textContent = ref.unit;
  document.getElementById('aMg').setAttribute('step', ref.unit === 'CFU' ? '1000000' : (ref.unit === 'μg' ? '1' : '10'));
  document.getElementById('bMg').setAttribute('step', ref.unit === 'CFU' ? '1000000' : (ref.unit === 'μg' ? '1' : '10'));

  var A = product('a'), B = product('b');
  var c = supCompare(A, B);
  var ra = supRefCheck(kind, c.A.mgPerDay);
  var rb = supRefCheck(kind, c.B.mgPerDay);

  var winner = c.cheaper === 'A' ? 'A 제품' : (c.cheaper === 'B' ? 'B 제품' : '동일');
  var html = '<div class="result">' +
    '<p class="rlabel">' + ref.name + ' 1일 비용 차이</p>' +
    '<p class="rnum">' + winner + '</p>' +
    '<p class="rsub">1일 ' + wonP(c.diffDaily) + ' · 월 ' + wonP(c.diffMonthly) + ' · 연 ' + wonP(c.diffYear) + ' 차이' +
    (c.saveRate > 0 ? ' (최대 ' + (c.saveRate * 100).toFixed(0) + '% 절약)' : '') + '</p>' +
    '</div>';

  html += '<div class="tblwrap"><table class="tbl"><thead><tr><th>항목</th><th class="num">A 제품</th><th class="num">B 제품</th></tr></thead><tbody>' +
    row2('가격', wonP(A.price), wonP(B.price)) +
    row2('총 정·캡슐', A.units + '정', B.units + '정') +
    row2('1일 섭취', c.A.dailyUnits + '정', c.B.dailyUnits + '정') +
    row2('총 섭취일', Math.floor(c.A.days) + '일', Math.floor(c.B.days) + '일') +
    row2('<b>1일 비용</b>', '<b>' + wonP(c.A.dailyCost) + '</b>', '<b>' + wonP(c.B.dailyCost) + '</b>') +
    row2('월(30일) 비용', wonP(c.A.cost30), wonP(c.B.cost30)) +
    row2('연 비용', wonP(c.A.cost365), wonP(c.B.cost365)) +
    row2('1정당 가격', wonP(c.A.unitPrice), wonP(c.B.unitPrice)) +
    row2('<b>1,000' + ref.unit + '당 단가</b>', '<b>' + wonP(c.A.costPer1000mg) + '</b>', '<b>' + wonP(c.B.costPer1000mg) + '</b>') +
    row2('1일 섭취 함량', fmtMg(c.A.mgPerDay, ref.unit), fmtMg(c.B.mgPerDay, ref.unit)) +
    '</tbody></table></div>' +
    '<p class="lede-note">1일 비용은 ' + winner + '이 저렴' +
    (c.cheaperPerMg !== c.cheaper ? '하지만, 1,000' + ref.unit + '당 단가는 ' + (c.cheaperPerMg === 'A' ? 'A' : 'B') + ' 제품이 더 쌉니다. 함량이 다르니 1일 섭취량을 함께 보세요.' : '하고 1,000' + ref.unit + '당 단가도 같은 쪽이 유리합니다.') +
    '</p>';

  html += '<div class="card"><h2>1일 섭취량 점검</h2>' +
    '<p class="sub">' + ref.name + ' 참고 섭취 범위: ' + fmtMg(ref.min, ref.unit) + ' ~ ' + fmtMg(ref.max, ref.unit) + '</p>' +
    refBox('A', ra, c.A.mgPerDay, ref.unit) + refBox('B', rb, c.B.mgPerDay, ref.unit) +
    '<p class="lede-note">참고 범위는 식약처 건강기능식품 기능성 원료의 1일 섭취 기준을 일반화한 값입니다. 제품 라벨의 섭취 방법과 개인 건강 상태(질환·복용약)에 따라 달라질 수 있습니다.</p></div>';

  document.getElementById('pOut').innerHTML = html;
}

function fmtMg(v, unit) {
  if (unit === 'CFU') return (v / 100000000).toFixed(1) + '억 CFU';
  if (v >= 1000) return (v / 1000).toLocaleString('ko-KR') + (unit === 'mg' ? 'g' : unit);
  return (Math.round(v * 10) / 10).toLocaleString('ko-KR') + unit;
}
function row2(k, a, b) {
  return '<tr><td>' + k + '</td><td class="num">' + a + '</td><td class="num">' + b + '</td></tr>';
}
function refBox(label, r, mgVal, unit) {
  var txt = r.status === 'ok' ? '참고 범위 안' : (r.status === 'low' ? '참고 범위보다 적음' : '참고 범위보다 많음');
  var cls = r.status === 'ok' ? 'green' : (r.status === 'low' ? 'gray' : 'red');
  var width = Math.min(100, Math.round(r.pctOfMax * 100));
  return '<div class="kv"><span>' + label + ' 제품 1일 섭취량</span><b>' + fmtMg(mgVal, unit) +
    ' <span class="pill ' + cls + '">' + txt + '</span></b></div>' +
    '<div class="bar' + (r.status === 'high' ? ' redbar' : '') + '"><span style="width:' + width + '%"></span></div>' +
    '<p class="lede-note" style="margin:6px 0 14px">참고 최대치의 ' + width + '%</p>';
}

function copySup() {
  var A = product('a'), B = product('b');
  var c = supCompare(A, B);
  var txt = '[영양제 가성비]\nA 1일 ' + wonP(c.A.dailyCost) + ' / 1,000mg당 ' + wonP(c.A.costPer1000mg) + '\n' +
    'B 1일 ' + wonP(c.B.dailyCost) + ' / 1,000mg당 ' + wonP(c.B.costPer1000mg) + '\n' +
    '차이 연 ' + wonP(c.diffYear) + '\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

['aPrice', 'bPrice'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', function () { commaP(this); renderSup(); });
});
['pKind', 'aUnits', 'aPer', 'aTimes', 'aMg', 'bUnits', 'bPer', 'bTimes', 'bMg'].forEach(function (id) {
  document.getElementById(id).addEventListener('input', renderSup);
  document.getElementById(id).addEventListener('change', renderSup);
});
renderSup();

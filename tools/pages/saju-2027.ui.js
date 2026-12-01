/* 2027 만세력 페이지 UI */
function renderSaju() {
  var v = document.getElementById('sBirth').value;
  var out = document.getElementById('jOut');
  if (!v) {
    out.innerHTML = '<div class="notice warn">생년월일을 입력해 주세요.</div>';
    return;
  }
  var p = v.split('-');
  var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
  var noTime = document.getElementById('sNoTime').checked;
  var t = document.getElementById('sTime').value || '12:00';
  var tp = t.split(':');
  var r = sajuAnalyze({ y: y, m: m, d: d, hh: Number(tp[0]), mm: Number(tp[1]), knownTime: !noTime });

  var stem = function (i) { return SAJU.stems[i] + '<br><span style="font-size:13px;font-weight:600">' + SAJU.stemsKo[i] + '</span>'; };
  var branch = function (i) { return SAJU.branches[i] + '<br><span style="font-size:13px;font-weight:600">' + SAJU.branchesKo[i] + '</span>'; };
  var eClass = function (el) {
    return el === '목' ? 'elem-wood' : el === '화' ? 'elem-fire' : el === '토' ? 'elem-earth' : el === '금' ? 'elem-metal' : 'elem-water';
  };

  var html = '<div class="saju-pillar">' +
    pillarBox('연주', r.year, stem, branch) +
    pillarBox('월주', r.month, stem, branch) +
    pillarBox('일주 (나)', r.day, stem, branch) +
    (r.hour ? pillarBox('시주', r.hour, stem, branch) : '<div><p class="pl">시주</p><p class="ph">—</p><p class="pe">모름</p></div>') +
    '</div>';

  html += '<div class="result" style="margin-top:14px">' +
    '<p class="rlabel">일간(나의 중심)</p>' +
    '<p class="rnum">' + SAJU.stems[r.dayStem] + ' <small>' + SAJU.stemsKo[r.dayStem] + ' · ' + r.dayElem + '</small></p>' +
    '<p class="rsub">' + SAJU.branchesKo[r.year.branch] + '띠 · 태어난 해 간지 ' + SAJU.stems[r.year.stem] + SAJU.branches[r.year.branch] + '년' +
    (r.year.year !== y ? ' (입춘 전 출생으로 ' + r.year.year + '년 간지 적용)' : '') + '</p>' +
    '</div>';

  var total = 0;
  for (var k in r.elements) total += r.elements[k];
  html += '<div class="card"><h2>오행 분포</h2><p class="sub">' + (r.hour ? '8글자' : '6글자') + ' 가운데 어떤 기운이 많은지 봅니다.</p>';
  ['목', '화', '토', '금', '수'].forEach(function (el) {
    var c = r.elements[el];
    var pct = total > 0 ? Math.round(c / total * 100) : 0;
    html += '<div class="kv"><span class="' + eClass(el) + '"><b>' + el + '</b></span><b>' + c + '개 · ' + pct + '%</b></div>' +
      '<div class="bar"><span style="width:' + pct + '%"></span></div>';
  });
  var adv = sajuElemAdvice(r.strongest, r.weakest);
  html += '<p class="lede-note" style="margin-top:12px"><b>가장 강한 기운(' + r.strongest + '):</b> ' + adv.strongest + '</p>' +
    '<p class="lede-note"><b>가장 약한 기운(' + r.weakest + '):</b> ' + adv.weakest + '</p></div>';

  var seun = sajuSeunText(r.seun.relation, r.seun.branchRelation);
  html += '<div class="card"><h2>2027 정미(丁未)년 세운</h2>' +
    '<p class="sub">2027년 천간 丁(음화)이 내 일간 ' + SAJU.stems[r.dayStem] + '(' + r.dayElem + ')과 맺는 관계는 <b>' + r.seun.relation + '</b>입니다.</p>' +
    '<div class="metrics">' +
    '<div class="metric"><p class="mk">2027 세운 천간</p><p class="mv">丁 ' + r.seun.relation + '</p><p class="ms">음화 · 계획과 표현의 기운</p></div>' +
    '<div class="metric"><p class="mk">2027 세운 지지</p><p class="mv">未 ' + r.seun.branchRelation + '</p><p class="ms">음토 · 저장과 마무리의 기운</p></div>' +
    '</div>' +
    '<div class="notice info" style="margin-top:12px"><b>재물:</b> ' + seun.money + '</div>' +
    '<div class="notice info" style="margin:0"><b>건강:</b> ' + seun.health + '</div></div>';

  html += '<div class="card"><h2>이 결과를 저장해 두세요</h2>' +
    '<div class="actions"><button class="btn" onclick="copySaju()">결과 복사</button>' +
    '<button class="btn" onclick="location.href=\'salary.html\'">2027 연봉 실수령 계산 →</button></div>' +
    '<p class="lede-note">입력한 생년월일은 서버로 전송되지 않고 이 브라우저에서만 계산됩니다. 저장되지 않습니다.</p></div>';

  out.innerHTML = html;
}

function pillarBox(label, p, stemFn, branchFn) {
  return '<div><p class="pl">' + label + '</p><p class="ph">' + SAJU.stems[p.stem] + SAJU.branches[p.branch] + '</p>' +
    '<p class="pe">' + SAJU.stemsKo[p.stem] + SAJU.branchesKo[p.branch] + '</p></div>';
}

function copySaju() {
  var v = document.getElementById('sBirth').value;
  var p = v.split('-');
  var noTime = document.getElementById('sNoTime').checked;
  var t = (document.getElementById('sTime').value || '12:00').split(':');
  var r = sajuAnalyze({ y: +p[0], m: +p[1], d: +p[2], hh: +t[0], mm: +t[1], knownTime: !noTime });
  var txt = '[사주 4주]\n연주 ' + SAJU.stems[r.year.stem] + SAJU.branches[r.year.branch] +
    ' / 월주 ' + SAJU.stems[r.month.stem] + SAJU.branches[r.month.branch] +
    ' / 일주 ' + SAJU.stems[r.day.stem] + SAJU.branches[r.day.branch] +
    (r.hour ? ' / 시주 ' + SAJU.stems[r.hour.stem] + SAJU.branches[r.hour.branch] : '') +
    '\n일간 ' + SAJU.stemsKo[r.dayStem] + '(' + r.dayElem + ') · 2027 세운 ' + r.seun.relation +
    '\n출처: ' + location.href;
  if (navigator.clipboard) navigator.clipboard.writeText(txt);
  alert('결과를 복사했습니다.');
}

document.getElementById('sBirth').addEventListener('change', renderSaju);
document.getElementById('sTime').addEventListener('change', renderSaju);
renderSaju();

/* ===CALC-CORE-START=== */
/* 퇴직금·퇴직소득세 코어 (2026년 귀속 기준 / 2026-12-01 확인) */
var SEV = {
  /* 근속연수공제 (소득세법 §48①1) */
  serviceDed: [
    [5, function (n) { return 1000000 * n; }, 0],
    [10, function (n) { return 5000000 + 2000000 * (n - 5); }, 0],
    [20, function (n) { return 15000000 + 2500000 * (n - 10); }, 0],
    [Infinity, function (n) { return 40000000 + 3000000 * (n - 20); }, 0]
  ],
  /* 환산급여공제 (소득세법 §48①2, 2023년 개정) */
  convertedDed: [
    [8000000, null],
    [70000000, [8000000, 0.60]],
    [100000000, [45200000, 0.55]],
    [300000000, [61700000, 0.45]],
    [500000000, [151700000, 0.35]],
    [1000000000, [221700000, 0.25]],
    [Infinity, [346700000, 0.20]]
  ],
  brackets: [
    [14000000, 0.06, 0],
    [50000000, 0.15, 1260000],
    [88000000, 0.24, 5760000],
    [150000000, 0.35, 15440000],
    [300000000, 0.38, 19940000],
    [500000000, 0.40, 25940000],
    [1000000000, 0.42, 35940000],
    [Infinity, 0.45, 65940000]
  ],
  localTaxRate: 0.10,
  minServiceDays: 365
};

function sevDaysBetween(a, b) { /* b - a (일) */
  var ms = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  return Math.round(ms / 86400000);
}
function sevAddDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }

/* 재직일수(입사일~퇴사일 양 끝 포함) */
function sevWorkDays(join, leave) { return sevDaysBetween(join, leave) + 1; }

/* 근속연수: 만 나이식 계산 후 남는 기간이 있으면 1년으로 올림 (소득세법 §48①) */
function sevServiceYears(join, leave) {
  var end = sevAddDays(leave, 1); /* 퇴직일까지 근로 제공 → 하루 더 */
  var y = end.getFullYear() - join.getFullYear();
  var m = end.getMonth() - join.getMonth();
  var d = end.getDate() - join.getDate();
  if (d < 0) { m -= 1; }
  if (m < 0) { y -= 1; }
  if (y < 0) y = 0;
  /* 만 y년을 넘는 기간이 남아 있으면 +1 */
  var anniv = new Date(join.getTime());
  anniv.setFullYear(anniv.getFullYear() + y);
  var rest = sevDaysBetween(anniv, end);
  return rest > 0 ? y + 1 : (y === 0 ? 1 : y);
}

/* 평균임금(1일) — 3개월 임금총액 ÷ 그 기간 총일수 */
function sevAvgDailyWage(totalWage, days) {
  if (!days || days <= 0) return 0;
  return totalWage / days;
}

/* 퇴직금 = 1일 평균임금 × 30 × (재직일수 ÷ 365) */
function sevSeverancePay(avgDaily, workDays) {
  if (workDays < SEV.minServiceDays) return 0;
  return Math.floor(avgDaily * 30 * workDays / 365);
}

function sevServiceDeduction(years) {
  for (var i = 0; i < SEV.serviceDed.length; i++) {
    if (years <= SEV.serviceDed[i][0]) return Math.floor(SEV.serviceDed[i][1](years));
  }
  return 0;
}
function sevConvertedDeduction(x) {
  if (x <= 0) return 0;
  if (x <= 8000000) return Math.floor(x);
  for (var i = 1; i < SEV.convertedDed.length; i++) {
    if (x <= SEV.convertedDed[i][0]) {
      var base = SEV.convertedDed[i][1][0], rate = SEV.convertedDed[i][1][1];
      var lower = SEV.convertedDed[i - 1][0];
      return Math.floor(base + (x - (lower === 8000000 ? 8000000 : lower)) * rate);
    }
  }
  return 0;
}
function sevTaxOnBase(base) {
  if (base <= 0) return 0;
  for (var i = 0; i < SEV.brackets.length; i++) {
    if (base <= SEV.brackets[i][0]) return Math.floor(base * SEV.brackets[i][1] - SEV.brackets[i][2]);
  }
  return 0;
}

/* 퇴직소득세 전체 계산 */
function sevCalc(opt) {
  var join = opt.join, leave = opt.leave;
  var workDays = sevWorkDays(join, leave);
  var years = sevServiceYears(join, leave);
  var avgDaily = sevAvgDailyWage(opt.totalWage, opt.periodDays);
  var pay = opt.payOverride > 0 ? Math.floor(opt.payOverride) : sevSeverancePay(avgDaily, workDays);

  var serviceDed = sevServiceDeduction(years);
  var afterService = Math.max(0, pay - Math.min(pay, serviceDed));
  var converted = years > 0 ? Math.floor(afterService / years * 12) : 0;
  var convDed = sevConvertedDeduction(converted);
  var taxBase = Math.max(0, converted - convDed);
  var calcTax = sevTaxOnBase(taxBase);
  var tax = Math.floor(calcTax / 12 * years);
  var local = Math.floor(tax * SEV.localTaxRate);

  return {
    workDays: workDays,
    years: years,
    avgDaily: avgDaily,
    severance: pay,
    serviceDed: serviceDed,
    converted: converted,
    convertedDed: convDed,
    taxBase: taxBase,
    calcTax: calcTax,
    tax: tax,
    local: local,
    totalTax: tax + local,
    net: pay - tax - local,
    effectiveRate: pay > 0 ? (tax + local) / pay : 0,
    eligible: workDays >= SEV.minServiceDays
  };
}

/* 퇴사일 기준 최근 3개월 총일수 (퇴사일 포함, 3개월 전 같은 날 다음 날부터)
   말일 보정: 12/31 → 3개월 전 9/30(9월 말일) → 10/1 시작 → 92일 */
function sevPeriodDays(leave) {
  var y = leave.getFullYear(), m = leave.getMonth() - 3, d = leave.getDate();
  var anchor = new Date(y, m, 1);
  var lastDay = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate();
  var start = new Date(anchor.getFullYear(), anchor.getMonth(), Math.min(d, lastDay));
  start = sevAddDays(start, 1);
  return sevDaysBetween(start, leave) + 1;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SEV: SEV, sevWorkDays: sevWorkDays, sevServiceYears: sevServiceYears,
    sevSeverancePay: sevSeverancePay, sevServiceDeduction: sevServiceDeduction,
    sevConvertedDeduction: sevConvertedDeduction, sevTaxOnBase: sevTaxOnBase,
    sevCalc: sevCalc, sevPeriodDays: sevPeriodDays, sevDaysBetween: sevDaysBetween };
}
/* ===CALC-CORE-END=== */

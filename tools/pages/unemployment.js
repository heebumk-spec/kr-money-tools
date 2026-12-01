/* ===CALC-CORE-START=== */
/* 실업급여(구직급여) 코어 — 2026년 기준 / 2026-12-01 확인 */
var UNE = {
  baseCap: 113500,          /* 급여기초임금일액 상한 (2026.1.1 이후 이직자) */
  dailyCap: 68100,          /* 1일 구직급여 상한 = 113,500 × 60% */
  payRate: 0.60,
  lowerRate: 0.80,          /* 최저구직급여일액 = 최저임금 × 소정근로시간 × 80% */
  waitDays: 7,
  limitMonths: 12,
  minWage: { 2026: 10320, 2027: 10700 },
  /* [피보험기간 상한(년), 50세 미만, 50세 이상 또는 장애인] — 고용보험법 별표1 */
  table: [
    [1, 120, 120],
    [3, 150, 180],
    [5, 180, 210],
    [10, 210, 240],
    [Infinity, 240, 270]
  ]
};

/* 소정급여일수 */
function uneBenefitDays(insuredYears, age, disabled) {
  var senior = (age >= 50) || !!disabled;
  for (var i = 0; i < UNE.table.length; i++) {
    if (insuredYears < UNE.table[i][0] || UNE.table[i][0] === Infinity) {
      return senior ? UNE.table[i][2] : UNE.table[i][1];
    }
  }
  return senior ? 270 : 240;
}

/* 1일 구직급여일액 */
function uneDailyBenefit(monthlyWage, periodDays, hours, year) {
  var y = year === 2027 ? 2027 : 2026;
  var days3m = (periodDays > 0 ? periodDays : 91);   /* 0 나눗셈 방어 */
  var baseRaw = (monthlyWage * 3) / days3m;
  var base = Math.min(baseRaw, UNE.baseCap);
  var capped = baseRaw > UNE.baseCap;
  var raw = base * UNE.payRate;
  var upper = Math.min(Math.floor(UNE.baseCap * UNE.payRate), UNE.dailyCap);
  var lower = Math.floor((UNE.minWage[y] || UNE.minWage[2026]) * (hours || 8) * UNE.lowerRate);
  var daily, applied;
  if (raw >= upper) { daily = upper; applied = 'upper'; }
  else if (raw < lower) { daily = lower; applied = 'lower'; }
  else { daily = Math.floor(raw); applied = 'rate'; }
  /* 2027년처럼 하한이 상한보다 높아지는 해는 하한을 지급 */
  if (applied === 'upper' && lower > daily) { daily = lower; applied = 'lower-over-cap'; }
  return {
    baseRaw: baseRaw, base: base, capped: capped,
    raw: raw, upper: upper, lower: lower,
    daily: daily, applied: applied
  };
}

function uneCalc(opt) {
  var y = opt.year === 2027 ? 2027 : 2026;
  var b = uneDailyBenefit(opt.monthlyWage, opt.periodDays, opt.hours, y);
  var days = uneBenefitDays(opt.insuredYears, opt.age, opt.disabled);
  return {
    year: y,
    base: b,
    days: days,
    total: b.daily * days,
    monthly30: b.daily * 30,
    netFirstMonth: b.daily * Math.max(0, 30 - UNE.waitDays),
    weeks: Math.floor(days / 6),
    waitDays: UNE.waitDays,
    limitMonths: UNE.limitMonths
  };
}

/* 가입기간(년+개월) → 년(소수) */
function uneYears(years, months) {
  return (Number(years) || 0) + (Number(months) || 0) / 12;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { UNE: UNE, uneBenefitDays: uneBenefitDays, uneDailyBenefit: uneDailyBenefit,
    uneCalc: uneCalc, uneYears: uneYears };
}
/* ===CALC-CORE-END=== */

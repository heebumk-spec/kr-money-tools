/* ===CALC-CORE-START=== */
/* 주담대 DSR · 월 상환액 · 취득세 코어 (2026년 하반기 기준 / 2026-12-01 확인) */
var LOAN = {
  /* DSR 규제비율: 은행 40%, 2금융권 50% */
  dsrLimit: { bank: 0.40, nonbank: 0.50 },
  /* 스트레스 DSR 가산금리 (2026년 하반기 운영방안) */
  stress: {
    metro: 0.0300,   /* 수도권·규제지역 주담대: 스트레스 금리 3.0% × 100% */
    local: 0.0075,   /* 지방·비규제지역 주담대: 1.5% × 50% (2026-12-31까지 유예) */
    etc: 0.0150      /* 신용대출·기타대출: 1.5% × 100% */
  },
  acq: {
    educationRate: { low: 0.10, high: 0.40 }, /* 취득세율에 대한 지방교육세 (1~3% 구간 1/10, 중과 0.4%) */
    farmRate: { standard: 0.002, mid: 0.006, heavy: 0.010 },
    firstHomeCut: 2000000,
    firstHomeCutSmall: 3000000,
    firstHomeLimit: 1200000000
  }
};

/* 원리금균등 월 상환액 */
function loanEqualPayment(P, annualRate, months) {
  if (months <= 0) return 0;
  var r = annualRate / 12;
  if (r === 0) return P / months;
  var f = Math.pow(1 + r, months);
  return P * r * f / (f - 1);
}
/* 원금균등 첫 달 상환액 */
function loanEqualPrincipalFirst(P, annualRate, months) {
  if (months <= 0) return 0;
  return P / months + P * annualRate / 12;
}
/* 월 상환액 (상환방식) */
function loanMonthly(P, annualRate, months, method) {
  if (method === 'principal') return loanEqualPrincipalFirst(P, annualRate, months);
  if (method === 'interest') return P * annualRate / 12;
  return loanEqualPayment(P, annualRate, months);
}
/* 1년간 실제 상환한 원리금 합계 (DSR 산정용) */
function loanYearRepay(P, annualRate, months, method) {
  if (months <= 0) return 0;
  if (method === 'principal') {
    var principalPart = P / months, total = 0, remain = P;
    for (var i = 0; i < 12 && i < months; i++) { total += principalPart + remain * annualRate / 12; remain -= principalPart; }
    return total;
  }
  if (method === 'interest') return P * annualRate;
  return loanEqualPayment(P, annualRate, months) * Math.min(12, months);
}
/* 총 이자 */
function loanTotalInterest(P, annualRate, months, method) {
  if (months <= 0) return 0;
  if (method === 'principal') {
    var total = 0, principalPart = P / months, remain = P;
    for (var i = 0; i < months; i++) { total += remain * annualRate / 12; remain -= principalPart; }
    return total;
  }
  if (method === 'interest') return P * annualRate / 12 * months;
  return loanEqualPayment(P, annualRate, months) * months - P;
}

/* 지역 구분 → 스트레스 가산금리 */
function loanStressRate(region, kind) {
  if (kind === 'etc') return LOAN.stress.etc;
  return region === 'local' ? LOAN.stress.local : LOAN.stress.metro;
}

/* DSR 계산: 모든 대출의 연간 원리금상환액 ÷ 연소득 */
function loanDsr(opt) {
  var months = opt.years * 12;
  var stressAdd = loanStressRate(opt.region, opt.kind || 'mortgage');
  var stressedRate = opt.rate + (opt.applyStress === false ? 0 : stressAdd);
  var yearRepay = loanYearRepay(opt.principal, opt.rate, months, opt.method);
  var yearRepayStress = loanYearRepay(opt.principal, stressedRate, months, opt.method);
  var existing = opt.existingAnnual || 0;
  var income = opt.income || 0;
  return {
    months: months,
    monthly: loanMonthly(opt.principal, opt.rate, months, opt.method),
    totalInterest: loanTotalInterest(opt.principal, opt.rate, months, opt.method),
    stressAdd: stressAdd,
    stressedRate: stressedRate,
    stressMonthly: loanMonthly(opt.principal, stressedRate, months, opt.method),
    yearRepay: yearRepay,
    yearRepayStress: yearRepayStress,
    dsr: income > 0 ? (yearRepay + existing) / income : 0,
    dsrStress: income > 0 ? (yearRepayStress + existing) / income : 0,
    existing: existing,
    income: income
  };
}

/* DSR 한도 내 최대 대출금액 (이분탐색) */
function loanMaxPrincipal(opt) {
  var months = opt.years * 12;
  var stressAdd = loanStressRate(opt.region, opt.kind || 'mortgage');
  var stressedRate = opt.rate + stressAdd;
  var limit = (LOAN.dsrLimit[opt.sector] || LOAN.dsrLimit.bank) * opt.income - (opt.existingAnnual || 0);
  if (limit <= 0) return 0;
  var lo = 0, hi = opt.income * 30;
  for (var i = 0; i < 60; i++) {
    var mid = (lo + hi) / 2;
    var pay = loanYearRepay(mid, stressedRate, months, opt.method);
    if (pay <= limit) lo = mid; else hi = mid;
  }
  return Math.floor(lo / 10000) * 10000;
}

/* 취득세율 (지방세법 §11①8, §13의2) */
function loanAcqRate(price, houses, regulated) {
  if (regulated === 'yes' && houses >= 3) return 0.12;
  if (regulated !== 'yes' && houses >= 4) return 0.12;
  if (regulated === 'yes' && houses === 2) return 0.08;
  if (regulated !== 'yes' && houses === 3) return 0.08;
  if (price <= 600000000) return 0.01;
  if (price <= 900000000) {
    var r = (price * 2 / 300000000 - 3) / 100;
    return Math.round(r * 10000) / 10000; /* 소수점 다섯째 자리 반올림 → 넷째 자리 */
  }
  return 0.03;
}

function loanAcqTax(opt) {
  var rate = loanAcqRate(opt.price, opt.houses, opt.regulated);
  var heavy = rate >= 0.08;
  var tax = Math.floor(opt.price * rate);
  var edu = Math.floor(opt.price * (heavy ? 0.004 : rate * 0.10));
  var farm = 0;
  if (opt.over85) {
    farm = Math.floor(opt.price * (heavy ? (rate >= 0.12 ? 0.010 : 0.006) : 0.002));
  }
  var cut = 0;
  if (opt.firstHome && opt.price <= LOAN.acq.firstHomeLimit) {
    /* 기본 200만원. 소형(60㎡ 이하)·인구감소지역은 300만원 별도 요건 → opt.smallCut */
    cut = opt.smallCut ? LOAN.acq.firstHomeCutSmall : LOAN.acq.firstHomeCut;
  }
  var totalBeforeCut = tax + edu + farm;
  var total = Math.max(0, totalBeforeCut - Math.min(cut, totalBeforeCut));
  return {
    rate: rate, heavy: heavy, tax: tax, edu: edu, farm: farm,
    cut: Math.min(cut, totalBeforeCut), totalBeforeCut: totalBeforeCut, total: total,
    effective: opt.price > 0 ? total / opt.price : 0
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { LOAN: LOAN, loanEqualPayment: loanEqualPayment, loanMonthly: loanMonthly,
    loanYearRepay: loanYearRepay, loanTotalInterest: loanTotalInterest,
    loanStressRate: loanStressRate, loanDsr: loanDsr, loanMaxPrincipal: loanMaxPrincipal,
    loanAcqRate: loanAcqRate, loanAcqTax: loanAcqTax };
}
/* ===CALC-CORE-END=== */

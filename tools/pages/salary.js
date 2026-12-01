/* ===CALC-CORE-START=== */
/* 2027 연봉 실수령액 코어 — 2026년 귀속 세법 / 2026-12-01 확인 */
var SAL = {
  /* 연도별 4대보험 근로자 부담 */
  years: {
    2026: { np: 0.0475, hi: 0.03595, ltc: 0.1314, ei: 0.009,
            label: '2026년(국민연금 9.5%·건강 7.19%·장기요양 건보료의 13.14%·고용 1.8%)' },
    2027: { np: 0.0500, hi: 0.03595, ltc: 0.1390, ei: 0.009,
            label: '2027년(국민연금 10.0%·건강 7.19% 동결·장기요양 건보료의 13.90%·고용 1.8%)' }
  },
  /* 국민연금 기준소득월액 상·하한 (2026.7~2027.6 고시) */
  npHigh: 6590000,
  npLow: 410000,
  /* 종합소득세 기본세율 (2023년 귀속~현행, 2027년 정부안에도 과표 조정 없음) */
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
  personalDeduction: 1500000,
  localTaxRate: 0.10,
  minWage: { 2026: 10320, 2027: 10700 }
};

/* 총급여 → 근로소득공제 (소득세법 §47) */
function salEarnedDeduction(gross) {
  var d;
  if (gross <= 5000000) d = gross * 0.70;
  else if (gross <= 15000000) d = 3500000 + (gross - 5000000) * 0.40;
  else if (gross <= 45000000) d = 7500000 + (gross - 15000000) * 0.15;
  else if (gross <= 100000000) d = 12000000 + (gross - 45000000) * 0.05;
  else d = 14750000 + (gross - 100000000) * 0.02;
  return Math.min(Math.floor(d), 20000000, gross);
}

/* 과세표준 → 산출세액 */
function salIncomeTax(base) {
  if (base <= 0) return 0;
  for (var i = 0; i < SAL.brackets.length; i++) {
    var upTo = SAL.brackets[i][0], rate = SAL.brackets[i][1], prog = SAL.brackets[i][2];
    if (base <= upTo) return Math.floor(base * rate - prog);
  }
  return 0;
}

/* 근로소득세액공제 한도 (소득세법 §59②) */
function salCreditLimit(gross) {
  if (gross <= 33000000) return 740000;
  if (gross <= 70000000) return Math.max(660000, Math.floor(740000 - (gross - 33000000) * 0.008));
  if (gross <= 120000000) return Math.max(500000, Math.floor(660000 - (gross - 70000000) * 0.5));
  return Math.max(200000, Math.floor(500000 - (gross - 120000000) * 0.5));
}

/* 근로소득세액공제 (소득세법 §59①) */
function salEarnedCredit(calcTax, gross) {
  if (calcTax <= 0) return 0;
  var raw = calcTax <= 1300000 ? calcTax * 0.55 : 715000 + (calcTax - 1300000) * 0.30;
  return Math.min(Math.floor(raw), salCreditLimit(gross));
}

function salFloor10(x) { return Math.floor(x / 10) * 10; }

/* 월 4대보험료 (근로자 부담). 국민연금·고용보험은 기준소득월액 천원 미만 절사 */
function salInsurance(monthlyTaxable, year, eiUp) {
  var y = SAL.years[year] || SAL.years[2026];
  var base = Math.floor(monthlyTaxable / 1000) * 1000;
  var npBase = Math.min(SAL.npHigh, Math.max(SAL.npLow, base));
  var np = salFloor10(npBase * y.np);
  var hi = salFloor10(monthlyTaxable * y.hi);
  var ltc = salFloor10(hi * y.ltc);
  var eiRate = (year === 2027 && eiUp) ? 0.010 : y.ei;
  var ei = salFloor10(base * eiRate);
  return { base: npBase, np: np, hi: hi, ltc: ltc, ei: ei, eiRate: eiRate,
           total: np + hi + ltc + ei };
}

/* 전체 계산 */
function salCalc(opt) {
  var annual = Math.max(0, opt.annualGross || 0);
  var nonTax = Math.max(0, opt.nonTaxMonthly || 0) * 12;
  var family = Math.max(1, opt.family || 1);
  var year = opt.year === 2027 ? 2027 : 2026;
  var monthlyGross = annual / 12;
  var monthlyTaxable = Math.max(0, monthlyGross - (opt.nonTaxMonthly || 0));
  var grossSalary = Math.max(0, annual - nonTax);            // 총급여(비과세 제외)

  var ins = salInsurance(monthlyTaxable, year, !!opt.eiUp);

  var earnedDed = salEarnedDeduction(grossSalary);
  var personal = SAL.personalDeduction * family;
  var pensionDed = ins.np * 12;
  var specialDed = (ins.hi + ins.ltc + ins.ei) * 12;
  var taxBase = Math.max(0, grossSalary - earnedDed - personal - pensionDed - specialDed);
  var calcTax = salIncomeTax(taxBase);
  var credit = salEarnedCredit(calcTax, grossSalary);
  var decided = Math.max(0, calcTax - credit);

  var monthlyTax = salFloor10(decided / 12);
  var monthlyLocal = salFloor10(monthlyTax * SAL.localTaxRate);
  var monthlyDeduct = ins.total + monthlyTax + monthlyLocal;
  var monthlyNet = monthlyGross - monthlyDeduct;

  return {
    year: year,
    monthlyGross: monthlyGross,
    monthlyTaxable: monthlyTaxable,
    grossSalary: grossSalary,
    ins: ins,
    insuranceTotal: ins.total,
    earnedDed: earnedDed,
    personal: personal,
    pensionDed: pensionDed,
    specialDed: specialDed,
    taxBase: taxBase,
    calcTax: calcTax,
    credit: credit,
    decidedTax: decided,
    monthlyTax: monthlyTax,
    monthlyLocal: monthlyLocal,
    monthlyDeduct: monthlyDeduct,
    monthlyNet: monthlyNet,
    annualNet: monthlyNet * 12,
    annualTax: monthlyTax * 12 + monthlyLocal * 12,
    /* 실효 부담률 */
    effectiveRate: annual > 0 ? (monthlyDeduct * 12) / annual : 0,
    insuranceRate: annual > 0 ? (ins.total * 12) / annual : 0
  };
}

/* 실업급여 하한 계산용 (참고 표시) */
function salMinWageDaily(year, hours) {
  var w = SAL.minWage[year] || SAL.minWage[2026];
  return Math.floor(w * (hours || 8) * 0.8);
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SAL: SAL, salEarnedDeduction: salEarnedDeduction, salIncomeTax: salIncomeTax,
    salCreditLimit: salCreditLimit, salEarnedCredit: salEarnedCredit, salInsurance: salInsurance,
    salCalc: salCalc, salFloor10: salFloor10 };
}
/* ===CALC-CORE-END=== */

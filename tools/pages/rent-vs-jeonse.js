/* ===CALC-CORE-START=== */
/* 전세 vs 월세 손익분기 코어 (2026년 세법 기준 / 2026-12-01 확인) */
var RVJ = {
  rentRateLow: 0.17,        /* 총급여 5,500만원 이하 */
  rentRateHigh: 0.15,       /* 5,500만원 초과 8,000만원 이하 */
  rentSalaryLow: 55000000,
  rentSalaryLimit: 80000000,
  rentCap: 10000000,        /* 현행 공제대상 월세 한도 */
  rentCapReform: 14000000,  /* 2027 개정안(재경위 통과, 본회의 미확정) */
  youthRate: 0.17,          /* 청년 17% (2027~2029 개정안) */
  defaultEquityRate: 0.030
};

/* 월세 세액공제 (연) */
function rvjRentCredit(opt) {
  var annualRent = (opt.monthly || 0) * 12;
  var cap = opt.reform ? RVJ.rentCapReform : RVJ.rentCap;
  var base = Math.min(annualRent, cap);
  var rate;
  if (opt.youth && opt.reform) rate = RVJ.youthRate;
  else rate = (opt.gross <= RVJ.rentSalaryLow) ? RVJ.rentRateLow : RVJ.rentRateHigh;
  if (opt.gross > RVJ.rentSalaryLimit) rate = 0;  /* 공제 대상 아님 */
  return {
    annualRent: annualRent,
    cap: cap,
    base: base,
    rate: rate,
    credit: Math.floor(base * rate),
    eligible: opt.gross <= RVJ.rentSalaryLimit
  };
}

/* 월세 연간 순부담 = 월세 × 12 − 세액공제 */
function rvjRentCost(opt) {
  var c = rvjRentCredit(opt);
  return {
    grossAnnual: c.annualRent,
    credit: c.credit,
    net: c.annualRent - c.credit,
    detail: c
  };
}

/* 전세 연간 순부담 = 전세대출 이자 + 보증료 + 자기자본 기회비용 */
function rvjJeonseCost(opt) {
  var deposit = opt.deposit || 0;
  var loan = Math.min(deposit, opt.loanAmount || 0);
  var equity = Math.max(0, deposit - loan);
  var interest = loan * (opt.loanRate || 0);
  var guarantee = loan * (opt.guaranteeRate || 0);
  var opportunity = opt.includeEquity ? equity * (opt.equityRate != null ? opt.equityRate : RVJ.defaultEquityRate) : 0;
  return {
    deposit: deposit, loan: loan, equity: equity,
    interest: interest, guarantee: guarantee, opportunity: opportunity,
    net: interest + guarantee + opportunity
  };
}

/* 비교 */
function rvjCompare(opt) {
  var rent = rvjRentCost(opt);
  var jeonse = rvjJeonseCost(opt);
  var years = opt.years || 2;
  var diff = rent.net - jeonse.net;      /* 양수면 전세가 유리 */
  var cheaper = diff > 0 ? 'jeonse' : (diff < 0 ? 'rent' : 'same');
  /* 월세 순부담과 같아지는 전세보증금 (전환 손익분기) */
  var monthlyTotal = rent.net / 12;
  var budgetPerYear = monthlyTotal;
  /* 전세 연비용이 월세 순부담과 같아지는 대출금액 */
  var fixed = jeonse.guarantee + jeonse.opportunity - (jeonse.loan * (opt.loanRate || 0) * 0);
  return {
    rent: rent,
    jeonse: jeonse,
    diffAnnual: Math.abs(diff),
    diffMonthly: Math.abs(diff) / 12,
    cheaper: cheaper,
    years: years,
    diffTotal: Math.abs(diff) * years,
    rentMonthly: rent.net / 12,
    jeonseMonthly: jeonse.net / 12,
    /* 전세를 월세로 바꿀 때 손익분기 월세 (= 전세 연비용 ÷ 12) */
    bepMonthly: jeonse.net / 12
  };
}

/* 전월세 전환율 = (월세 × 12) ÷ (전세보증금 − 반전세보증금) */
function rvjConversionRate(monthly, jeonseDeposit, halfDeposit) {
  var gap = (jeonseDeposit || 0) - (halfDeposit || 0);
  if (gap <= 0) return 0;
  return (monthly * 12) / gap;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { RVJ: RVJ, rvjRentCredit: rvjRentCredit, rvjRentCost: rvjRentCost,
    rvjJeonseCost: rvjJeonseCost, rvjCompare: rvjCompare, rvjConversionRate: rvjConversionRate };
}
/* ===CALC-CORE-END=== */

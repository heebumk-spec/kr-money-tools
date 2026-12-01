/* ===CALC-CORE-START=== */
/* 영양제 1일 비용·함량 가성비 코어 */
var SUP = {
  /* 성분별 1일 참고 섭취량 (mg) — 식약처 건강기능식품 기능성 원료 기준을 참고한 일반 범위 */
  ref: {
    collagen: { name: '콜라겐(펩타이드)', min: 1000, max: 3000, unit: 'mg' },
    vitaminC: { name: '비타민C', min: 100, max: 1000, unit: 'mg' },
    omega3: { name: '오메가3(EPA+DHA)', min: 500, max: 2000, unit: 'mg' },
    vitaminD: { name: '비타민D', min: 10, max: 100, unit: 'μg' },
    magnesium: { name: '마그네슘', min: 300, max: 400, unit: 'mg' },
    lutein: { name: '루테인', min: 10, max: 20, unit: 'mg' },
    probiotics: { name: '프로바이오틱스', min: 100000000, max: 1000000000, unit: 'CFU' },
    protein: { name: '단백질', min: 15000, max: 30000, unit: 'mg' }
  }
};

/* 1일 섭취 단위(정·캡슐) 수 */
function supDailyUnits(perServing, servingsPerDay) {
  return Math.max(0, (Number(perServing) || 0) * (Number(servingsPerDay) || 0));
}

/* 제품 하나 계산 */
function supCalc(p) {
  var dailyUnits = supDailyUnits(p.perServing, p.servingsPerDay);
  var totalUnits = Math.max(0, Number(p.units) || 0);
  var price = Math.max(0, Number(p.price) || 0);
  var days = dailyUnits > 0 ? totalUnits / dailyUnits : 0;
  var dailyCost = days > 0 ? price / days : 0;
  var unitPrice = totalUnits > 0 ? price / totalUnits : 0;
  var mgPerDay = dailyUnits * (Number(p.mgPerUnit) || 0);
  var costPer1000mg = mgPerDay > 0 ? dailyCost / mgPerDay * 1000 : 0;
  return {
    dailyUnits: dailyUnits,
    days: days,
    dailyCost: dailyCost,
    cost30: dailyCost * 30,
    cost365: dailyCost * 365,
    unitPrice: unitPrice,
    mgPerDay: mgPerDay,
    costPer1000mg: costPer1000mg,
    totalMg: totalUnits * (Number(p.mgPerUnit) || 0)
  };
}

/* 두 제품 비교: 양수면 A가 더 저렴 */
function supCompare(a, b) {
  var A = supCalc(a), B = supCalc(b);
  var diffDaily = B.dailyCost - A.dailyCost;
  var cheaper = diffDaily > 0 ? 'A' : (diffDaily < 0 ? 'B' : 'same');
  var base = Math.max(A.dailyCost, B.dailyCost);
  return {
    A: A, B: B,
    diffDaily: Math.abs(diffDaily),
    diffMonthly: Math.abs(diffDaily) * 30,
    diffYear: Math.abs(diffDaily) * 365,
    cheaper: cheaper,
    saveRate: base > 0 ? Math.abs(diffDaily) / base : 0,
    /* 1,000mg당 단가 비교 */
    cheaperPerMg: A.costPer1000mg === B.costPer1000mg ? 'same' : (A.costPer1000mg < B.costPer1000mg ? 'A' : 'B')
  };
}

/* 1일 섭취량이 참고 범위 안인지 */
function supRefCheck(kind, mgPerDay) {
  var r = SUP.ref[kind];
  if (!r) return null;
  var pct = r.max > 0 ? mgPerDay / r.max : 0;
  return {
    name: r.name, min: r.min, max: r.max, unit: r.unit,
    status: mgPerDay < r.min ? 'low' : (mgPerDay > r.max ? 'high' : 'ok'),
    pctOfMax: pct
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SUP: SUP, supCalc: supCalc, supCompare: supCompare, supRefCheck: supRefCheck, supDailyUnits: supDailyUnits };
}
/* ===CALC-CORE-END=== */

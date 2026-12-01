#!/usr/bin/env node
/**
 * kr-money-tools 계산 코어 검증 (Node.js)
 * 배포되는 HTML 안의 ===CALC-CORE-START=== ~ ===CALC-CORE-END=== 블록을 실제로 실행해
 * 화면에 나가는 코드 자체를 검증한다. (외부 의존성 0)
 *
 * 실행: node tests/node/run.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..', '..');

let pass = 0, fail = 0;
const failures = [];

function ok(cond, label, detail) {
  if (cond) { pass++; }
  else { fail++; failures.push(label + (detail ? ' :: ' + detail : '')); }
}
function eq(actual, expected, label) {
  ok(actual === expected, label, `expected ${expected}, got ${actual}`);
}
function near(actual, expected, tol, label) {
  ok(Math.abs(actual - expected) <= tol, label, `expected ${expected}±${tol}, got ${actual}`);
}
function group(name, fn) {
  try { fn(); } catch (e) { fail++; failures.push(`[${name}] 예외: ${e.message}`); }
}

/** HTML에서 계산 코어만 뽑아 실행하고, 노출된 이름들을 돌려준다 */
function loadCore(file, exportNames) {
  const html = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const m = html.match(/===CALC-CORE-START===([\s\S]*?)===CALC-CORE-END===/);
  if (!m) throw new Error(file + ': 계산 코어 마커 없음');
  const code = m[1].replace(/^\s*\*\//, '').replace(/\/\*\s*$/, '');
  const ctx = { console, Math, Date, JSON, Number, String, Object, Array, parseInt, parseFloat, isNaN, Infinity, NaN };
  vm.createContext(ctx);
  vm.runInContext(code + '\n;globalThis.__names = {' + exportNames.join(',') + '};', ctx, { filename: file });
  return ctx.__names;
}

/* ============================ salary.html ============================ */
group('salary', () => {
  const S = loadCore('salary.html', [
    'SAL', 'salEarnedDeduction', 'salIncomeTax', 'salCreditLimit', 'salEarnedCredit',
    'salInsurance', 'salCalc', 'salFloor10'
  ]);
  const ins26 = S.salInsurance(3966666, 2026, false);
  eq(ins26.base, 3966000, '국민연금 기준소득월액 천원 절사');
  eq(ins26.np, 188380, '2026 국민연금 4.75% (공표 사례 188,380원)');
  eq(ins26.hi, 142600, '2026 건강보험 3.595% (142,600원)');
  eq(ins26.ltc, 18730, '2026 장기요양 13.14% (18,730원)');
  eq(ins26.ei, 35690, '2026 고용보험 0.9% (35,690원)');
  eq(ins26.total, 385400, '2026 4대보험 합계 385,400원');

  const ins26b = S.salInsurance(3133333, 2026, false);
  eq(ins26b.np, 148810, '2026 연봉 4,000만 국민연금 148,810원');
  eq(ins26b.hi, 112640, '2026 연봉 4,000만 건강보험 112,640원');
  eq(ins26b.ltc, 14800, '2026 연봉 4,000만 장기요양 14,800원');
  eq(ins26b.ei, 28190, '2026 연봉 4,000만 고용보험 28,190원');

  const ins27 = S.salInsurance(3966666, 2027, false);
  eq(ins27.np, 198300, '2027 국민연금 5.0% (198,300원)');
  eq(ins27.hi, 142600, '2027 건강보험 동결 (142,600원)');
  eq(ins27.ltc, 19820, '2027 장기요양 13.90% (19,820원)');
  eq(ins27.ei, 35690, '2027 고용보험 현행 0.9% (35,690원)');
  const ins27up = S.salInsurance(3966666, 2027, true);
  eq(ins27up.ei, 39660, '2027 고용보험 정부안 1.0% (39,660원)');

  eq(S.salInsurance(9000000, 2027, false).base, 6590000, '국민연금 상한 659만원 적용');
  eq(S.salInsurance(9000000, 2027, false).np, 329500, '상한 적용 시 국민연금 329,500원');
  eq(S.salInsurance(1000000, 2027, false).base, 1000000, '하한 이상은 그대로');
  eq(S.salInsurance(300000, 2027, false).base, 410000, '국민연금 하한 41만원');

  eq(S.salEarnedDeduction(30000000), 9750000, '근로소득공제 총급여 3,000만 = 975만');
  eq(S.salEarnedDeduction(50000000), 12250000, '근로소득공제 총급여 5,000만 = 1,225만');
  eq(S.salEarnedDeduction(100000000), 14750000, '근로소득공제 총급여 1억 = 1,475만');
  eq(S.salEarnedDeduction(300000000), 18750000, '근로소득공제 총급여 3억 = 1,875만');
eq(S.salEarnedDeduction(400000000), 20000000, '근로소득공제 한도 2,000만원');
  eq(S.salEarnedDeduction(4000000), 2800000, '근로소득공제 70% 구간');

  eq(S.salIncomeTax(14000000), 840000, '소득세 6% 구간 상단 84만');
  eq(S.salIncomeTax(50000000), 6240000, '소득세 15% 구간 상단 624만');
  eq(S.salIncomeTax(88000000), 15360000, '소득세 24% 구간 상단 1,536만');
  eq(S.salIncomeTax(0), 0, '과세표준 0이면 세액 0');

  eq(S.salCreditLimit(30000000), 740000, '세액공제 한도 총급여 3,000만 74만');
  eq(S.salCreditLimit(40000000), 684000, '세액공제 한도 총급여 4,000만 68.4만');
  eq(S.salCreditLimit(50000000), 660000, '세액공제 한도 총급여 5,000만 66만');
  eq(S.salCreditLimit(80000000), 500000, '세액공제 한도 총급여 8,000만 50만');
  eq(S.salCreditLimit(150000000), 200000, '세액공제 한도 총급여 1.5억 20만');
  eq(S.salEarnedCredit(1000000, 30000000), 550000, '세액공제 55% 구간');
  eq(S.salEarnedCredit(3000000, 50000000), 660000, '세액공제 한도 적용');

  const r = S.salCalc({ annualGross: 50000000, nonTaxMonthly: 200000, family: 1, year: 2026 });
  eq(r.grossSalary, 47600000, '총급여 = 연봉 − 비과세 12개월');
  eq(r.ins.total, 385400, '계산 결과 4대보험 385,400원');
  eq(r.taxBase, 29345200, '과세표준 29,345,200원');
  eq(r.calcTax, 3141780, '산출세액 3,141,780원');
  eq(r.credit, 660000, '근로소득세액공제 660,000원');
  eq(r.decidedTax, 2481780, '결정세액 2,481,780원');
  eq(r.monthlyTax, 206810, '월 소득세(10원 절사) 206,810원');
  eq(r.monthlyLocal, 20680, '월 지방소득세 20,680원');
  near(r.monthlyNet, 3553776.67, 2, '월 실수령 3,553,776원');
  const r2 = S.salCalc({ annualGross: 50000000, nonTaxMonthly: 200000, family: 1, year: 2027 });
  ok(r2.monthlyNet < r.monthlyNet, '2027 실수령이 2026보다 적다(연금·장기요양 인상)');
  ok(r.monthlyNet - r2.monthlyNet > 8000 && r.monthlyNet - r2.monthlyNet < 12000, '2027년 월 감소폭 8,000~12,000원');

  let prev = 0;
  for (let a = 20000000; a <= 200000000; a += 10000000) {
    const x = S.salCalc({ annualGross: a, nonTaxMonthly: 0, family: 1, year: 2027 });
    ok(x.monthlyNet > prev, '연봉 증가 시 실수령 증가 (' + a + ')');
    prev = x.monthlyNet;
  }
  const low = S.salCalc({ annualGross: 24000000, nonTaxMonthly: 200000, family: 1, year: 2027 });
  ok(low.monthlyTax >= 0 && low.monthlyNet > 0, '저소득 구간 음수 없음');
  ok(low.effectiveRate > 0 && low.effectiveRate < 0.2, '실효부담률 0~20%');
});

/* ============================ severance.html ============================ */
group('severance', () => {
  const S = loadCore('severance.html', [
    'sevWorkDays', 'sevServiceYears', 'sevSeverancePay', 'sevServiceDeduction',
    'sevConvertedDeduction', 'sevTaxOnBase', 'sevCalc', 'sevPeriodDays', 'sevDaysBetween'
  ]);
  const D = (s) => { const p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); };

  eq(S.sevServiceYears(D('2015-01-01'), D('2024-12-31')), 10, '근속 2015-01-01~2024-12-31 = 10년');
  eq(S.sevServiceYears(D('2015-01-01'), D('2025-01-01')), 11, '하루 더 근무하면 11년(1년 미만 올림)');
  eq(S.sevServiceYears(D('2019-03-02'), D('2026-12-31')), 8, '근속 7년 10개월 → 8년');
  eq(S.sevServiceYears(D('2026-01-01'), D('2026-06-30')), 1, '6개월 근속은 1년으로');
  eq(S.sevWorkDays(D('2026-01-01'), D('2026-01-31')), 31, '재직일수 양 끝 포함');
  eq(S.sevPeriodDays(D('2026-02-28')), 92, '2026-02-28 기준 최근 3개월 = 92일');
  eq(S.sevPeriodDays(D('2026-12-31')), 92, '2026-12-31 기준 최근 3개월 = 92일(10/1~12/31)');
  eq(S.sevPeriodDays(D('2026-05-31')), 92, '2026-05-31 말일 보정 = 92일(3/1~5/31)');
  eq(S.sevPeriodDays(D('2026-06-15')), 92, '2026-06-15 = 92일(3/16~6/15)');
  eq(S.sevPeriodDays(D('2026-01-31')), 92, '2026-01-31 = 92일(11/1~1/31)');

  eq(S.sevServiceDeduction(3), 3000000, '근속연수공제 3년 = 300만');
  eq(S.sevServiceDeduction(10), 15000000, '근속연수공제 10년 = 1,500만');
  eq(S.sevServiceDeduction(15), 27500000, '근속연수공제 15년 = 2,750만');
  eq(S.sevServiceDeduction(25), 55000000, '근속연수공제 25년 = 5,500만');

  eq(S.sevConvertedDeduction(8000000), 8000000, '환산급여 800만 이하 전액 공제');
  eq(S.sevConvertedDeduction(102000000), 62600000, '환산급여 1억200만 공제 6,260만');
  eq(S.sevConvertedDeduction(47500000), 31700000, '환산급여 4,750만 공제 3,170만');

  eq(S.sevSeverancePay(100000, 730), 6000000, '퇴직금 = 10만×30×730/365 = 600만');
  eq(S.sevSeverancePay(100000, 364), 0, '재직 1년 미만 퇴직금 0원');

  /* 국세청 사례: 근속 10년, 퇴직금 1억 → 퇴직소득세 3,976,250원 */
  const c1 = S.sevCalc({ join: D('2015-01-01'), leave: D('2024-12-31'), totalWage: 0, periodDays: 91, payOverride: 100000000 });
  eq(c1.years, 10, '사례1 근속연수 10년');
  eq(c1.serviceDed, 15000000, '사례1 근속연수공제 1,500만');
  eq(c1.converted, 102000000, '사례1 환산급여 1억200만');
  eq(c1.convertedDed, 62600000, '사례1 환산급여공제 6,260만(6,170만+2,000만×45%)');
  eq(c1.taxBase, 39400000, '사례1 과세표준 3,940만');
  eq(c1.tax, 3875000, '사례1 퇴직소득세 3,875,000원');
  eq(c1.local, 387500, '사례1 지방소득세 387,500원');
  eq(c1.net, 95737500, '사례1 세후 실수령 95,737,500원');

  /* 20년 근속, 퇴직금 119,248,288원 사례 */
  const c2 = S.sevCalc({ join: D('2005-03-01'), leave: D('2025-02-28'), totalWage: 0, periodDays: 91, payOverride: 119248288 });
  eq(c2.years, 20, '사례2 근속 20년');
  near(c2.converted, 47548973, 1, '사례2 환산급여 47,548,973원');
  near(c2.convertedDed, 31729384, 2, '사례2 환산급여공제 31,729,384원');
  near(c2.totalTax, 2040380, 20, '사례2 퇴직소득세+지방 2,040,380원');

  /* 1년 미만 */
  const c3 = S.sevCalc({ join: D('2026-01-01'), leave: D('2026-06-30'), totalWage: 9000000, periodDays: 90, payOverride: 0 });
  eq(c3.eligible, false, '재직 1년 미만은 대상 아님');
  eq(c3.severance, 0, '재직 1년 미만 퇴직금 0원');

  /* 평균임금에 상여 3/12 반영 확인 */
  const c4 = S.sevCalc({ join: D('2015-01-01'), leave: D('2024-12-31'), totalWage: 12000000 + 8000000 * 0.25 + 1000000 * 0.25, periodDays: 90, payOverride: 0 });
  near(c4.avgDaily, 158333.33, 1, '평균임금 15만8,333원(상여·연차 3/12 반영)');
  near(c4.severance, 47539041, 2, '퇴직금 = 평균임금×30×3653/365 = 47,539,041원');

  /* 세금은 항상 퇴직금보다 작다 */
  [30000000, 50000000, 100000000, 300000000, 700000000].forEach(function (pay) {
    const c = S.sevCalc({ join: D('2000-01-01'), leave: D('2024-12-31'), totalWage: 0, periodDays: 91, payOverride: pay });
    ok(c.tax >= 0 && c.tax < pay, '퇴직소득세 범위 (' + pay + ')');
    ok(c.net === pay - c.totalTax, '세후 = 퇴직금 − 총세 (' + pay + ')');
  });
});

/* ============================ unemployment.html ============================ */
group('unemployment', () => {
  const U = loadCore('unemployment.html', ['UNE', 'uneBenefitDays', 'uneDailyBenefit', 'uneCalc', 'uneYears']);

  eq(U.uneBenefitDays(0.5, 34, false), 120, '1년 미만 120일');
  eq(U.uneBenefitDays(2, 34, false), 150, '1~3년·50세 미만 150일');
  eq(U.uneBenefitDays(2, 50, false), 180, '1~3년·50세 이상 180일');
  eq(U.uneBenefitDays(4, 34, false), 180, '3~5년·50세 미만 180일');
  eq(U.uneBenefitDays(4, 50, false), 210, '3~5년·50세 이상 210일');
  eq(U.uneBenefitDays(7, 34, false), 210, '5~10년·50세 미만 210일');
  eq(U.uneBenefitDays(7, 50, false), 240, '5~10년·50세 이상 240일');
  eq(U.uneBenefitDays(12, 34, false), 240, '10년 이상·50세 미만 240일');
  eq(U.uneBenefitDays(12, 50, false), 270, '10년 이상·50세 이상 270일');
  eq(U.uneBenefitDays(12, 40, true), 270, '장애인은 270일');
  eq(U.uneBenefitDays(1, 49, false), 150, '정확히 1년·49세는 1~3년 구간');
  eq(U.uneBenefitDays(1, 50, false), 180, '정확히 1년·50세는 180일');

  const low = U.uneDailyBenefit(3200000, 91, 8, 2026);
  near(low.baseRaw, 105494.5, 1, '기초일액 = 월 320만×3÷91');
  eq(low.lower, 66048, '2026 하한액 66,048원');
  eq(low.daily, 66048, '하한액 적용');
  eq(low.applied, 'lower', '하한 적용 표시');

  const high = U.uneDailyBenefit(5000000, 91, 8, 2026);
  eq(high.base, 113500, '기초일액 상한 113,500원');
  eq(high.daily, 68100, '상한액 68,100원');
  eq(high.applied, 'upper', '상한 적용 표시');

  const mid = U.uneDailyBenefit(3500000, 91, 8, 2026);
  eq(mid.daily, 68100, '월 350만은 상한액 구간');
  const mid2 = U.uneDailyBenefit(3400000, 91, 8, 2026);
  eq(mid2.applied, 'rate', '월 340만은 60% 구간');
  eq(mid2.daily, 67252, '월 340만 1일 67,252원');
  const lowMid = U.uneDailyBenefit(3300000, 91, 8, 2026);
  eq(lowMid.applied, 'lower', '월 330만은 하한 구간');

  const next = U.uneDailyBenefit(3200000, 91, 8, 2027);
  eq(next.lower, 68480, '2027 하한액 68,480원');
  eq(next.daily, 68480, '2027은 하한이 상한을 넘어 하한 지급');

  const partTime = U.uneDailyBenefit(1500000, 91, 4, 2026);
  eq(partTime.lower, 33024, '4시간 근로 하한 33,024원');

  const calc = U.uneCalc({ monthlyWage: 3200000, periodDays: 91, hours: 8, insuredYears: 3.5, age: 34, disabled: false, year: 2026 });
  eq(calc.days, 180, '3.5년·34세 180일');
  eq(calc.total, 66048 * 180, '총액 = 1일액 × 180일');
  eq(calc.netFirstMonth, 66048 * 23, '첫 달은 대기 7일 차감 23일치');
  near(U.uneYears(3, 6), 3.5, 0.0001, '가입기간 년+개월 환산');
});

/* ============================ loan-dsr.html ============================ */
group('loan-dsr', () => {
  const L = loadCore('loan-dsr.html', [
    'LOAN', 'loanEqualPayment', 'loanMonthly', 'loanYearRepay', 'loanTotalInterest',
    'loanStressRate', 'loanDsr', 'loanMaxPrincipal', 'loanAcqRate', 'loanAcqTax'
  ]);
  near(L.loanEqualPayment(300000000, 0.04, 360), 1432251, 500, '3억·4%·30년 원리금균등 1,432,251원');
  eq(L.loanMonthly(120000000, 0.05, 120, 'principal'), 1000000 + 500000, '원금균등 첫 달 = 원금 + 첫 이자');
  eq(L.loanMonthly(120000000, 0.05, 120, 'interest'), 500000, '만기일시 = 이자만');
  near(L.loanTotalInterest(100000000, 0.05, 12, 'interest'), 5000000, 1, '만기일시 1년 이자 500만');

  eq(L.loanStressRate('metro', 'mortgage'), 0.03, '수도권 주담대 스트레스 3.0%p');
  eq(L.loanStressRate('local', 'mortgage'), 0.0075, '지방 주담대 스트레스 0.75%p');
  eq(L.loanStressRate('metro', 'etc'), 0.015, '기타대출 스트레스 1.5%p');

  eq(L.loanAcqRate(500000000, 1, 'no'), 0.01, '5억 1주택 1%');
  eq(L.loanAcqRate(700000000, 1, 'no'), 0.0167, '7억 1주택 1.67%(넷째 자리 반올림)');
  eq(L.loanAcqRate(1000000000, 1, 'no'), 0.03, '10억 1주택 3%');
  eq(L.loanAcqRate(600000000, 1, 'no'), 0.01, '6억 경계 1%');
  eq(L.loanAcqRate(900000000, 1, 'no'), 0.03, '9억 경계 3%');
  eq(L.loanAcqRate(1000000000, 2, 'yes'), 0.08, '조정대상지역 2주택 8%');
  eq(L.loanAcqRate(1000000000, 3, 'no'), 0.08, '비조정 3주택 8%');
  eq(L.loanAcqRate(1000000000, 3, 'yes'), 0.12, '조정 3주택 12%');
  eq(L.loanAcqRate(1000000000, 4, 'no'), 0.12, '비조정 4주택 12%');

  const a1 = L.loanAcqTax({ price: 500000000, houses: 1, regulated: 'no', over85: false, firstHome: false });
  eq(a1.tax, 5000000, '5억 취득세 500만');
  eq(a1.edu, 500000, '5억 지방교육세 50만');
  eq(a1.farm, 0, '85㎡ 이하 농특세 0');
  eq(a1.total, 5500000, '5억 취득세 합계 550만');

  const a2 = L.loanAcqTax({ price: 700000000, houses: 1, regulated: 'no', over85: false, firstHome: false });
  eq(a2.tax, 11690000, '7억 취득세 1,169만');
  eq(a2.edu, 1169000, '7억 지방교육세 116.9만');
  eq(a2.total, 12859000, '7억 합계 1,285.9만');

  const a3 = L.loanAcqTax({ price: 1000000000, houses: 1, regulated: 'no', over85: true, firstHome: false });
  eq(a3.tax, 30000000, '10억 취득세 3,000만');
  eq(a3.edu, 3000000, '10억 지방교육세 300만');
  eq(a3.farm, 2000000, '85㎡ 초과 농특세 200만');
  eq(a3.total, 35000000, '10억 85㎡ 초과 합계 3,500만');

  const a4 = L.loanAcqTax({ price: 1000000000, houses: 2, regulated: 'yes', over85: true, firstHome: false });
  eq(a4.tax, 80000000, '중과 8% 취득세 8,000만');
  eq(a4.edu, 4000000, '중과 지방교육세 400만');
  eq(a4.farm, 6000000, '중과 농특세 600만');
  eq(a4.total, 90000000, '중과 합계 9,000만');

  const a5 = L.loanAcqTax({ price: 500000000, houses: 1, regulated: 'no', over85: false, firstHome: true });
  eq(a5.cut, 2000000, '생애최초 감면 200만');
  eq(a5.total, 3500000, '생애최초 적용 시 350만');
  const a6 = L.loanAcqTax({ price: 1300000000, houses: 1, regulated: 'no', over85: false, firstHome: true });
  eq(a6.cut, 0, '12억 초과는 생애최초 감면 없음');

  const d = L.loanDsr({ income: 60000000, existingAnnual: 0, principal: 420000000, rate: 0.041, years: 30, method: 'equal', region: 'metro', sector: 'bank' });
  near(d.stressedRate, 0.071, 0.0001, '스트레스 금리 합산 7.1%');
  ok(d.dsrStress > d.dsr, '스트레스 DSR이 실제 금리 DSR보다 크다');
  ok(d.monthly > 0 && d.stressMonthly > d.monthly, '스트레스 월 상환액이 더 크다');
  near(d.dsr, d.yearRepay / 60000000, 1e-9, 'DSR = 연 원리금 ÷ 연소득');

  const maxBank = L.loanMaxPrincipal({ income: 60000000, existingAnnual: 0, principal: 0, rate: 0.041, years: 30, method: 'equal', region: 'metro', sector: 'bank' });
  const check = L.loanDsr({ income: 60000000, existingAnnual: 0, principal: maxBank, rate: 0.041, years: 30, method: 'equal', region: 'metro', sector: 'bank' });
  near(check.dsrStress, 0.40, 0.002, '한도 대출의 스트레스 DSR ≈ 40%');
  ok(maxBank < 420000000, 'DSR 40% 한도는 신청 대출액보다 작다');
  const maxNon = L.loanMaxPrincipal({ income: 60000000, existingAnnual: 0, principal: 0, rate: 0.041, years: 30, method: 'equal', region: 'metro', sector: 'nonbank' });
  ok(maxNon > maxBank, '2금융권(50%) 한도가 은행(40%)보다 크다');
  const maxLocal = L.loanMaxPrincipal({ income: 60000000, existingAnnual: 0, principal: 0, rate: 0.041, years: 30, method: 'equal', region: 'local', sector: 'bank' });
  ok(maxLocal > maxBank, '지방(0.75%p) 한도가 수도권(3.0%p)보다 크다');
  eq(L.loanMaxPrincipal({ income: 60000000, existingAnnual: 70000000, principal: 0, rate: 0.041, years: 30, method: 'equal', region: 'metro', sector: 'bank' }), 0, '기존 대출이 소득 한도를 넘으면 신규 한도 0');
});

/* ============================ rent-vs-jeonse.html ============================ */
group('rent-vs-jeonse', () => {
  const R = loadCore('rent-vs-jeonse.html', ['RVJ', 'rvjRentCredit', 'rvjRentCost', 'rvjJeonseCost', 'rvjCompare', 'rvjConversionRate']);

  const c1 = R.rvjRentCredit({ monthly: 800000, gross: 50000000, youth: false, reform: false });
  eq(c1.base, 9600000, '연 월세 960만원은 한도 이내');
  eq(c1.rate, 0.17, '총급여 5,000만 17%');
  eq(c1.credit, 1632000, '월세 80만 세액공제 1,632,000원');

  const c2 = R.rvjRentCredit({ monthly: 1000000, gross: 50000000, youth: false, reform: false });
  eq(c2.base, 10000000, '한도 1,000만원 적용');
  eq(c2.credit, 1700000, '월세 100만 현행 공제 1,700,000원');

  const c3 = R.rvjRentCredit({ monthly: 1000000, gross: 50000000, youth: false, reform: true });
  eq(c3.base, 12000000, '개정안: 연 월세 1,200만원은 한도(1,400만원) 이내');
  eq(c3.credit, 2040000, '개정안 공제 2,040,000원');
  const c3b = R.rvjRentCredit({ monthly: 1300000, gross: 50000000, youth: false, reform: true });
  eq(c3b.base, 14000000, '개정안 한도 1,400만원 적용');
  eq(c3b.credit, 2380000, '개정안 17% 한도 공제 상한 238만원');

  const c4 = R.rvjRentCredit({ monthly: 800000, gross: 60000000, youth: false, reform: false });
  eq(c4.rate, 0.15, '총급여 6,000만 15%');
  eq(c4.credit, 1440000, '총급여 6,000만 공제 1,440,000원');

  const c5 = R.rvjRentCredit({ monthly: 800000, gross: 60000000, youth: true, reform: true });
  eq(c5.rate, 0.17, '청년은 소득 무관 17%(개정안)');

  const c6 = R.rvjRentCredit({ monthly: 800000, gross: 90000000, youth: false, reform: false });
  eq(c6.credit, 0, '총급여 8,000만 초과는 공제 없음');
  eq(c6.eligible, false, '총급여 8,000만 초과 공제 대상 아님');

  const j = R.rvjJeonseCost({ deposit: 300000000, loanAmount: 240000000, loanRate: 0.038, guaranteeRate: 0.001, includeEquity: true, equityRate: 0.03 });
  eq(j.interest, 9120000, '전세대출 이자 912만원');
  eq(j.guarantee, 240000, '보증료 24만원');
  eq(j.opportunity, 1800000, '자기자본 6,000만 기회비용 180만원');
  eq(j.net, 11160000, '전세 연 비용 1,116만원');

  const jNo = R.rvjJeonseCost({ deposit: 300000000, loanAmount: 240000000, loanRate: 0.038, guaranteeRate: 0.001, includeEquity: false, equityRate: 0.03 });
  eq(jNo.net, 9360000, '기회비용 제외 시 936만원');
  eq(jNo.equity, 60000000, '자기자본 = 보증금 − 대출');

  const cmp = R.rvjCompare({ deposit: 300000000, loanAmount: 240000000, loanRate: 0.038, guaranteeRate: 0.001, includeEquity: true, equityRate: 0.03, monthly: 800000, gross: 50000000, youth: false, reform: false, years: 2 });
  eq(cmp.cheaper, 'rent', '전세 연 1,116만 vs 월세 순 796.8만 → 월세가 유리');
  near(cmp.rent.net, 9600000 - 1632000, 1, '월세 연 순부담 796.8만');
  near(cmp.diffAnnual, 11160000 - 7968000, 1, '연 차액 319.2만');
  near(cmp.bepMonthly, 11160000 / 12, 1, '손익분기 월세 93만원');

  near(R.rvjConversionRate(800000, 300000000, 60000000), 0.04, 0.0001, '전환율 4% (월세 80만, 차액 2.4억)');
  eq(R.rvjConversionRate(800000, 300000000, 300000000), 0, '차액 0이면 전환율 0');
});

/* ============================ supplement-check.html ============================ */
group('supplement-check', () => {
  const S = loadCore('supplement-check.html', ['SUP', 'supCalc', 'supCompare', 'supRefCheck', 'supDailyUnits']);

  const A = S.supCalc({ price: 29900, units: 90, perServing: 2, servingsPerDay: 1, mgPerUnit: 500 });
  eq(A.dailyUnits, 2, '1일 섭취 2정');
  eq(A.days, 45, '90정 ÷ 2정 = 45일');
  near(A.dailyCost, 664.44, 0.01, '1일 비용 664.44원');
  near(A.cost30, 29900 / 45 * 30, 0.01, '월 비용');
  near(A.cost365, 29900 / 45 * 365, 0.01, '연 비용');
  eq(A.mgPerDay, 1000, '1일 섭취 1,000mg');
  near(A.costPer1000mg, 664.44, 0.01, '1,000mg당 단가 664.44원');
  near(A.unitPrice, 29900 / 90, 0.01, '1정당 가격');

  const B = S.supCalc({ price: 45000, units: 180, perServing: 2, servingsPerDay: 1, mgPerUnit: 500 });
  eq(B.days, 90, '180정 ÷ 2정 = 90일');
  eq(B.dailyCost, 500, '1일 비용 500원');

  const cmp = S.supCompare(
    { price: 29900, units: 90, perServing: 2, servingsPerDay: 1, mgPerUnit: 500 },
    { price: 45000, units: 180, perServing: 2, servingsPerDay: 1, mgPerUnit: 500 }
  );
  eq(cmp.cheaper, 'B', 'B가 1일 비용 저렴');
  near(cmp.diffDaily, 164.44, 0.01, '1일 차이 164.44원');
  near(cmp.diffYear, (29900 / 45 - 500) * 365, 1, '연 차이');
  eq(cmp.cheaperPerMg, 'B', '1,000mg당 단가도 B가 저렴');

  const cmp2 = S.supCompare(
    { price: 20000, units: 60, perServing: 1, servingsPerDay: 1, mgPerUnit: 1000 },
    { price: 15000, units: 100, perServing: 2, servingsPerDay: 1, mgPerUnit: 300 }
  );
  ok(cmp2.cheaper !== cmp2.cheaperPerMg, '함량이 다르면 1일비용과 mg당 단가 우위가 갈린다');

  eq(S.supRefCheck('collagen', 1000).status, 'ok', '콜라겐 1,000mg는 참고 범위 안');
  eq(S.supRefCheck('collagen', 300).status, 'low', '콜라겐 300mg는 부족');
  eq(S.supRefCheck('collagen', 5000).status, 'high', '콜라겐 5,000mg는 과다');
  near(S.supRefCheck('collagen', 1500).pctOfMax, 0.5, 1e-9, '참고 최대치 대비 50%');
  eq(S.supRefCheck('unknown', 100), null, '없는 성분은 null');
  eq(S.supDailyUnits(3, 2), 6, '1일 섭취 단위 곱셈');
});

/* ============================ saju-2027.html ============================ */
group('saju-2027', () => {
  const S = loadCore('saju-2027.html', [
    'SAJU', 'sajuJdn', 'sajuIndex60', 'sajuYearPillar', 'sajuMonthPillar', 'sajuDayPillar',
    'sajuHourPillar', 'sajuRelation', 'sajuElements', 'sajuAnalyze', 'sajuTermJd', 'sajuJdToDate'
  ]);
  const ko = (p) => S.SAJU.stems[p.stem] + S.SAJU.branches[p.branch];

  eq(ko(S.sajuDayPillar(2026, 12, 1)), '己酉', '일주 2026-12-01 = 己酉 (외부 만세력 대조)');
  eq(ko(S.sajuDayPillar(1990, 5, 15)), '庚辰', '일주 1990-05-15 = 庚辰 (외부 만세력 대조)');
  eq(ko(S.sajuDayPillar(2000, 1, 1)), '戊午', '일주 2000-01-01 = 戊午');
  eq(S.sajuIndex60(S.sajuJdn(2026, 12, 1)), 45, '60갑자 인덱스 45');
  eq(S.sajuIndex60(S.sajuJdn(2026, 12, 2)), 46, '다음 날은 +1');

  eq(ko(S.sajuYearPillar(2026, 12, 1, 12, 0)), '丙午', '연주 2026년 = 丙午');
  eq(ko(S.sajuYearPillar(2027, 1, 15, 12, 0)), '丙午', '2027-01-15는 입춘 전이라 丙午');
  eq(ko(S.sajuYearPillar(2027, 2, 10, 12, 0)), '丁未', '2027-02-10은 정미년');
  eq(ko(S.sajuYearPillar(1990, 5, 15, 12, 0)), '庚午', '연주 1990년 = 庚午');

  const m1 = S.sajuMonthPillar(2026, 12, 1, 12, 0, S.sajuYearPillar(2026, 12, 1, 12, 0).stem);
  eq(ko(m1), '己亥', '월주 2026-12-01 = 己亥');
  const m2 = S.sajuMonthPillar(1990, 5, 15, 12, 0, S.sajuYearPillar(1990, 5, 15, 12, 0).stem);
  eq(ko(m2), '辛巳', '월주 1990-05-15 = 辛巳');

  const h1 = S.sajuHourPillar(7, 30, 6);
  eq(ko(h1), '庚辰', '시주 07:30 (庚일) = 庚辰');
  const h2 = S.sajuHourPillar(0, 30, 0);
  eq(ko(h2), '甲子', '자시·甲일 = 甲子');
  const h3 = S.sajuHourPillar(23, 45, 0);
  eq(S.SAJU.branchesKo[h3.branch], '자', '23:45는 자시');

  eq(S.sajuRelation(6, 3), '정관', '庚일 vs 丁 = 정관');
  eq(S.sajuRelation(0, 0), '비견', '甲 vs 甲 = 비견');
  eq(S.sajuRelation(0, 1), '겁재', '甲 vs 乙 = 겁재');
  eq(S.sajuRelation(0, 2), '식신', '甲 vs 丙 = 식신');
  eq(S.sajuRelation(0, 4), '편재', '甲 vs 戊 = 편재');
  eq(S.sajuRelation(0, 5), '정재', '甲 vs 己 = 정재');
  eq(S.sajuRelation(0, 6), '편관', '甲 vs 庚 = 편관');
  eq(S.sajuRelation(0, 7), '정관', '甲 vs 辛 = 정관');
  eq(S.sajuRelation(0, 8), '편인', '甲 vs 壬 = 편인');
  eq(S.sajuRelation(0, 9), '정인', '甲 vs 癸 = 정인');

  const a = S.sajuAnalyze({ y: 1990, m: 5, d: 15, hh: 7, mm: 30, knownTime: true });
  eq(ko(a.year), '庚午', '분석 연주');
  eq(ko(a.month), '辛巳', '분석 월주');
  eq(ko(a.day), '庚辰', '분석 일주');
  eq(ko(a.hour), '庚辰', '분석 시주');
  eq(a.dayElem, '금', '일간 오행 금');
  eq(a.elements['금'], 4, '금 4개');
  eq(a.elements['화'], 2, '화 2개');
  eq(a.elements['토'], 2, '토 2개');
  eq(a.elements['목'], 0, '목 0개');
  eq(a.seun.relation, '정관', '2027 세운 십성 정관');

  const noTime = S.sajuAnalyze({ y: 1990, m: 5, d: 15, hh: 12, mm: 0, knownTime: false });
  eq(noTime.hour, null, '시각 모르면 시주 없음');
  const sum = Object.keys(noTime.elements).reduce((s, k) => s + noTime.elements[k], 0);
  eq(sum, 6, '시주 없으면 6글자');

  /* 절입 계산이 상식적인 날짜에 오는지 (±2일) */
  const ip = S.sajuJdToDate(S.sajuTermJd(2026, 315));
  eq(ip.getUTCMonth() + 1, 2, '2026 입춘은 2월');
  ok(Math.abs(ip.getUTCDate() - 4) <= 1, '2026 입춘은 2월 3~5일 근처 (실제 ' + ip.toISOString().slice(0, 10) + ')');
  const ds = S.sajuJdToDate(S.sajuTermJd(2026, 255));
  eq(ds.getUTCMonth() + 1, 12, '2026 대설은 12월');
  ok(Math.abs(ds.getUTCDate() - 7) <= 1, '2026 대설은 12월 6~8일 근처 (실제 ' + ds.toISOString().slice(0, 10) + ')');
});

/* ============================ 공통 구조 검사 ============================ */
group('pages', () => {
  const PAGES = ['index.html', 'dividend-tax.html', 'seller-margin.html', 'salary.html', 'severance.html',
    'unemployment.html', 'loan-dsr.html', 'rent-vs-jeonse.html', 'supplement-check.html', 'saju-2027.html'];
  PAGES.forEach(function (f) {
    const html = fs.readFileSync(path.join(ROOT, f), 'utf8');
    ok(/<title>[^<]{10,}<\/title>/.test(html), f + ': title');
    ok(/<meta name="description" content="[^"]{60,}"/.test(html), f + ': description');
    ok(html.indexOf('rel="canonical"') > -1, f + ': canonical');
    ok(html.indexOf('application/ld+json') > -1, f + ': JSON-LD');
    ok(html.indexOf('FAQPage') > -1, f + ': FAQ 구조화 데이터');
    ok((html.match(/class="sitenav-links"/g) || []).length === 1, f + ': 상단 내비게이션 1개');
    const nav = html.slice(html.indexOf('class="sitenav-links"'), html.indexOf('</nav>'));
    PAGES.forEach(function (target) {
      ok(nav.indexOf('href="./' + target + '"') > -1, f + ' → ' + target + ' 링크');
    });
    ok(html.indexOf('<div class="toolgrid">') > -1, f + ': 하단 10종 그리드');
    ok(!/<(?:a|img|script|link)[^>]+(?:href|src)="http:\/\//.test(html), f + ': http 혼용 링크 없음');
    ok(html.indexOf('<script src=') === -1, f + ': 외부 스크립트 없음');
    ok(html.indexOf('rel="stylesheet"') === -1, f + ': 외부 CSS 없음');
    const m = html.match(/===CALC-CORE-START===([\s\S]*?)===CALC-CORE-END===/);
    ok(!!m, f + ': 계산 코어 존재');
    ok(html.indexOf('</html>') > 0, f + ': 문서 닫힘');
    /* 화면에서 쓰는 함수가 코어/UI에 실제로 있는지 (온클릭 오타 방지) */
    const handlers = [...html.matchAll(/on(?:click|change|input)="([A-Za-z_$][\w$]*)\('?/g)].map(x => x[1]);
    handlers.forEach(function (fn) {
      const defined = new RegExp('function\\s+' + fn + '\\b').test(html) ||
        new RegExp('(?:var|let)\\s+' + fn + '\\b').test(html) ||
        html.indexOf(fn + ':') > -1 || html.indexOf(fn + ' =') > -1;
      ok(defined, f + ': 인라인 핸들러 ' + fn + '() 정의됨');
    });
    /* getElementById 대상 id가 문서에 존재 */
    const ids = [...html.matchAll(/getElementById\('([^']+)'\)/g)].map(x => x[1]);
    const seen = new Set(ids);
    seen.forEach(function (id) {
      ok(html.indexOf('id="' + id + '"') > -1, f + ': id ' + id + ' 존재');
    });
  });

  const sm = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  PAGES.forEach(function (f) {
    const url = 'https://heebumk-spec.github.io/kr-money-tools/' + (f === 'index.html' ? '' : f);
    ok(sm.indexOf('<loc>' + url + '</loc>') > -1, 'sitemap: ' + f);
  });
  const locs = (sm.match(/<loc>([^<]+)<\/loc>/g) || []).map(function (m) { return m.slice(5, -6); });
  eq(locs.length, new Set(locs).size, 'sitemap loc 중복 없음 (' + locs.length + '개)');
  ok(locs.every(function (loc) {
    const rel = loc.replace('https://heebumk-spec.github.io/kr-money-tools/', '').replace(/\/$/, '');
    return rel === '' || fs.existsSync(path.join(ROOT, rel)) || fs.existsSync(path.join(ROOT, rel, 'index.html'));
  }), 'sitemap loc 파일 존재');
  ok(locs.indexOf('https://heebumk-spec.github.io/kr-money-tools/link-hub/') > -1, 'sitemap: link-hub');
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  ok(robots.indexOf('Sitemap: https://heebumk-spec.github.io/kr-money-tools/sitemap.xml') > -1, 'robots.txt 사이트맵');
  const supp = fs.readFileSync(path.join(ROOT, 'supplement-check.html'), 'utf8');
  ok(supp.indexOf('https://naver.me/5PWLy0KH') > -1, '제휴 링크 포함');
  ok((supp.match(/광고|제휴/g) || []).length >= 2, '대가성 고지 2곳 이상');
});

/* ============================ 결과 ============================ */
console.log('통과 ' + pass + ' / 실패 ' + fail + (fail ? '' : '  ✅ 수식 오류 0건'));
if (fail) {
  console.log('\n실패 목록:');
  failures.slice(0, 60).forEach((f) => console.log('  - ' + f));
  process.exit(1);
}

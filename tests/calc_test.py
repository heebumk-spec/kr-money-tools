#!/usr/bin/env python3
"""계산 로직 검증 (Python 독립 구현).

index.html 의 계산식과 같은 기준값으로 독립 계산해, 화면·문서에 적은 기대값이
맞는지 확인한다. 실제 배포 페이지의 JS는 배포 후 브라우저에서 따로 검증한다.
실행: python3 tests/calc_test.py
"""
import math

# ---- 기준값 (2026년 귀속) ----
RENT_CAP = 10_000_000
RENT_CAP_REFORM = 14_000_000
RENT_RATE_LOW = 0.17
RENT_RATE_HIGH = 0.15
RENT_SALARY_THRESHOLD = 55_000_000
RENT_SALARY_LIMIT = 80_000_000
LOCAL_TAX = 0.10
BASIC_DEDUCTION = 1_500_000
PENSION_RATE = 0.0475
HEALTH_EMPLOYEE_RATE = 0.03595
STANDARD_CREDIT = 70_000
SIDE_THRESHOLD = 20_000_000
HEALTH_RATE = 0.0719
LTC_RATE = 0.009448
WITHHOLD_TOTAL = 0.033
WITHHOLD_INCOME = 0.03

BRACKETS = [
    (14_000_000, 0.06, 0),
    (50_000_000, 0.15, 1_260_000),
    (88_000_000, 0.24, 5_760_000),
    (150_000_000, 0.35, 15_440_000),
    (300_000_000, 0.38, 19_940_000),
    (500_000_000, 0.40, 25_940_000),
    (1_000_000_000, 0.42, 35_940_000),
    (float("inf"), 0.45, 65_940_000),
]


def tax_on_base(base):
    if base <= 0:
        return 0
    for up_to, rate, prog in BRACKETS:
        if base <= up_to:
            return max(0, round(base * rate - prog))
    return 0


def labor_deduction(gross):
    if gross <= 0:
        return 0
    if gross <= 5_000_000:
        d = gross * 0.70
    elif gross <= 15_000_000:
        d = 3_500_000 + (gross - 5_000_000) * 0.40
    elif gross <= 45_000_000:
        d = 7_500_000 + (gross - 15_000_000) * 0.15
    elif gross <= 100_000_000:
        d = 12_000_000 + (gross - 45_000_000) * 0.05
    else:
        d = 14_750_000 + (gross - 100_000_000) * 0.02
    return min(round(d), 20_000_000)


def labor_credit_limit(gross):
    if gross <= 33_000_000:
        return 740_000
    if gross <= 70_000_000:
        return max(660_000, 740_000 - (gross - 33_000_000) * 0.008)
    if gross <= 120_000_000:
        return max(500_000, 660_000 - (gross - 70_000_000) * 0.5)
    return max(200_000, 500_000 - (gross - 120_000_000) * 0.5)


def labor_credit_amount(tax):
    if tax <= 0:
        return 0
    return tax * 0.55 if tax <= 1_300_000 else 715_000 + (tax - 1_300_000) * 0.30


def rent_credit(gross, annual_rent, youth=False):
    in_scope = 0 < gross <= RENT_SALARY_LIMIT
    rate = 0 if not in_scope else (RENT_RATE_LOW if gross <= RENT_SALARY_THRESHOLD else RENT_RATE_HIGH)
    eligible = min(max(0, annual_rent), RENT_CAP)
    credit = round(eligible * rate)
    rate_reform = 0 if not in_scope else (0.17 if (gross <= RENT_SALARY_THRESHOLD or youth) else 0.15)
    eligible_reform = min(max(0, annual_rent), RENT_CAP_REFORM)
    credit_reform = round(eligible_reform * rate_reform)
    return dict(
        in_scope=in_scope, rate=rate, eligible=eligible, credit=credit,
        credit_local=round(credit * (1 + LOCAL_TAX)),
        rate_reform=rate_reform, credit_reform=credit_reform,
        credit_reform_local=round(credit_reform * (1 + LOCAL_TAX)),
        extra=credit_reform - credit,
    )


def deductions(gross, dependents=0):
    basic = BASIC_DEDUCTION * (1 + max(0, dependents))
    pension = round(gross * PENSION_RATE)
    health = round(gross * HEALTH_EMPLOYEE_RATE)
    return basic + pension + health


def n_job(gross, monthly_side, months=12, expense_ratio=0.0, dependents=0):
    annual_revenue = monthly_side * months
    side_income = round(annual_revenue * (1 - expense_ratio))
    labor_income = max(0, gross - labor_deduction(gross))
    ded = deductions(gross, dependents)

    base_a = max(0, labor_income - ded)
    tax_a = tax_on_base(base_a)
    credit = min(round(labor_credit_amount(tax_a)), round(labor_credit_limit(gross)))
    standard = STANDARD_CREDIT if gross > 0 else 0
    due_a = max(0, tax_a - credit - standard)

    base_b = max(0, labor_income + side_income - ded)
    tax_b = tax_on_base(base_b)
    due_b = max(0, tax_b - credit - standard)

    tax_delta = due_b - due_a
    local_delta = round(tax_delta * LOCAL_TAX)
    withheld = round(annual_revenue * WITHHOLD_TOTAL)
    withheld_income = round(annual_revenue * WITHHOLD_INCOME)
    additional = tax_delta + local_delta - withheld

    excess = max(0, side_income - SIDE_THRESHOLD)
    monthly_health = excess / 12 * HEALTH_RATE if excess > 0 else 0
    monthly_ltc = monthly_health * (LTC_RATE / HEALTH_RATE)
    annual_health = (monthly_health + monthly_ltc) * 12

    marginal = 0.06
    for up_to, rate, _ in BRACKETS:
        if base_b <= up_to:
            marginal = rate
            break

    burden = additional + annual_health
    return dict(
        annual_revenue=annual_revenue, side_income=side_income, labor_income=labor_income,
        ded=ded, base_a=base_a, tax_a=tax_a, credit=credit, due_a=due_a,
        base_b=base_b, tax_b=tax_b, due_b=due_b,
        tax_delta=tax_delta, local_delta=local_delta, withheld=withheld,
        withheld_income=withheld_income, additional=additional,
        marginal=marginal, health_excess=excess,
        monthly_health=round(monthly_health), monthly_ltc=round(monthly_ltc),
        monthly_total=round(monthly_health + monthly_ltc),
        annual_health=round(annual_health), burden=round(burden),
        burden_rate=(burden / annual_revenue if annual_revenue else 0),
    )


passed = failed = 0


def check(name, actual, expected, tol=1):
    global passed, failed
    if isinstance(expected, bool):
        ok = actual == expected
    elif isinstance(expected, (int, float)) and not isinstance(actual, bool):
        ok = abs(actual - expected) <= tol
    else:
        ok = actual == expected
    if ok:
        passed += 1
        print(f"  ✓ {name}: {actual}")
    else:
        failed += 1
        print(f"  ✗ {name}: 실제 {actual} / 기대 {expected}")


print("\n[1] 근로소득공제 (소득세법 §47)")
check("총급여 3,380만 → 1,032만", labor_deduction(33_800_000), 10_320_000)
check("총급여 3,000만 → 975만", labor_deduction(30_000_000), 9_750_000)
check("총급여 5,200만 → 1,235만", labor_deduction(52_000_000), 12_350_000)
check("총급여 6,000만 → 1,275만", labor_deduction(60_000_000), 12_750_000)
check("총급여 1억2천만 → 1,515만", labor_deduction(120_000_000), 15_150_000)
check("총급여 4억 → 한도 2,000만", labor_deduction(400_000_000), 20_000_000)

print("\n[2] 종합소득세 기본세율 (소득세법 §55)")
check("과표 1,365만 → 819,000", tax_on_base(13_650_000), 819_000)
check("과표 2,000만 → 1,740,000", tax_on_base(20_000_000), 1_740_000)
check("과표 5,000만 → 6,240,000", tax_on_base(50_000_000), 6_240_000)
check("과표 6,000만 → 8,640,000", tax_on_base(60_000_000), 8_640_000)
check("과표 1억 → 19,560,000", tax_on_base(100_000_000), 19_560_000)
check("과표 3억 → 94,060,000", tax_on_base(300_000_000), 94_060_000)
check("과표 0 → 0", tax_on_base(0), 0)

print("\n[3] 근로소득세액공제 한도 (소득세법 §59②)")
check("총급여 3,000만 → 74만", labor_credit_limit(30_000_000), 740_000)
check("총급여 3,300만 → 74만", labor_credit_limit(33_000_000), 740_000)
check("총급여 3,600만 → 71.6만", labor_credit_limit(36_000_000), 716_000)
check("총급여 4,300만 → 66만", labor_credit_limit(43_000_000), 660_000)
check("총급여 5,200만 → 66만", labor_credit_limit(52_000_000), 660_000)
check("총급여 7,032만 → 50만", labor_credit_limit(70_320_000), 500_000)
check("총급여 8,000만 → 50만", labor_credit_limit(80_000_000), 500_000)

print("\n[4] 월세 세액공제 (조특법 §95의2)")
a = rent_credit(52_000_000, 6_000_000)
check("총급여 5,200만·월세 50만×12 → 17%", a["rate"], 0.17)
check("  공제대상 월세 600만", a["eligible"], 6_000_000)
check("  세액공제 102만", a["credit"], 1_020_000)
check("  지방세 포함 112.2만", a["credit_local"], 1_122_000)
check("  개정안도 102만(한도 미달)", a["credit_reform"], 1_020_000)

b = rent_credit(60_000_000, 6_000_000)
check("총급여 6,000만 → 15%", b["rate"], 0.15)
check("  세액공제 90만", b["credit"], 900_000)
check("  개정안(비청년) 90만", b["credit_reform"], 900_000)

c = rent_credit(85_000_000, 6_000_000)
check("총급여 8,500만 → 대상 아님", c["credit"], 0)
check("  공제율 0", c["rate"], 0)

d = rent_credit(70_000_000, 15_000_000, youth=True)
check("총급여 7,000만·월세 1,250만 → 현행 15%", d["rate"], 0.15)
check("  현행 한도 1,000만 → 150만", d["credit"], 1_500_000)
check("  개정안 청년 17%·1,400만 → 238만", d["credit_reform"], 2_380_000)
check("  증가분 88만", d["extra"], 880_000)

e = rent_credit(70_000_000, 15_000_000)
check("같은 조건 비청년 개정안 → 210만", e["credit_reform"], 2_100_000)

print("\n[5] N잡 (본업 5,200만 · 부업 월 100만×12)")
n = n_job(52_000_000, 1_000_000)
check("근로소득금액 3,965만", n["labor_income"], 39_650_000)
check("소득공제 합계 5,839,400", n["ded"], 5_839_400)
check("본업만 과표 33,810,600", n["base_a"], 33_810_600)
check("본업만 산출세액 3,811,590", n["tax_a"], 3_811_590)
check("근로세액공제 66만", n["credit"], 660_000)
check("본업만 결정세액 3,081,590", n["due_a"], 3_081_590)
check("합산 과표 45,810,600", n["base_b"], 45_810_600)
check("합산 산출세액 5,611,590", n["tax_b"], 5_611_590)
check("합산 결정세액 4,881,590", n["due_b"], 4_881_590)
check("국세 차액 1,800,000", n["tax_delta"], 1_800_000)
check("지방세 차액 180,000", n["local_delta"], 180_000)
check("3.3% 기납부 396,000", n["withheld"], 396_000)
check("5월 추가납부 1,584,000", n["additional"], 1_584_000)
check("한계세율 15%", n["marginal"], 0.15)
check("건보 초과분 0", n["health_excess"], 0)
check("건보 추가 0", n["annual_health"], 0)
check("부담률 13.2%", round(n["burden_rate"] * 1000) / 10, 13.2)

print("\n[6] N잡 부업 3,000만 (건보료 문턱 초과)")
h = n_job(52_000_000, 2_500_000)
check("부업 연 수입 3,000만", h["annual_revenue"], 30_000_000)
check("합산 과표 63,810,600", h["base_b"], 63_810_600)
check("합산 산출세액 9,554,544", h["tax_b"], 9_554_544)
check("국세 차액 5,742,954", h["tax_delta"], 5_742_954)
check("5월 추가납부 5,327,249", h["additional"], 5_327_249)
check("건보 초과분 1,000만", h["health_excess"], 10_000_000)
check("월 건보 59,917", h["monthly_health"], 59_917)
check("월 장기요양 7,873", h["monthly_ltc"], 7_873)
check("월 합계 67,790", h["monthly_total"], 67_790)
check("연 건보+요양 813,480", h["annual_health"], 813_480)
check("월 합계×12 = 연 합계 (화면 일치)", h["monthly_total"] * 12, h["annual_health"])

print("\n[7] 소액 부업 (본업 3,600만 · 부업 월 30만)")
s = n_job(36_000_000, 300_000)
print(f"  본업만 {s['due_a']:,} / 합산 {s['due_b']:,} / 기납부 {s['withheld']:,} / 결과 {s['additional']:,}")
check("근로세액공제 한도 71.6만 적용", s["credit"], 716_000)
check("본업만 결정세액 1,080,870", s["due_a"], 1_080_870)
check("합산 결정세액 1,620,870", s["due_b"], 1_620_870)
check("국세 차액 540,000", s["tax_delta"], 540_000)
check("기납부 118,800", s["withheld"], 118_800)
check("추가납부 475,200 (3.3% < 6% 최저세율)", s["additional"], 475_200)

print("\n[8] 경비율 60% (본업 5,200만 · 부업 월 100만)")
x = n_job(52_000_000, 1_000_000, expense_ratio=0.6)
check("부업 소득금액 480만", x["side_income"], 4_800_000)
check("국세 차액 720,000 → 480만의 15%", x["tax_delta"], 720_000)
check("추가납부 396,000", x["additional"], 396_000)

print("\n[9] 부양가족 2명")
y = n_job(52_000_000, 1_000_000, dependents=2)
check("소득공제 8,839,400", y["ded"], 8_839_400)
check("본업만 결정세액 2,631,590", y["due_a"], 2_631_590)

print(f"\n결과: {passed} 통과 / {failed} 실패")
raise SystemExit(0 if failed == 0 else 1)

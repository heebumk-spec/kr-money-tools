#!/usr/bin/env python3
"""2호·3호 계산기 수식 검증 — 배당·해외주식 양도세 / 셀러 마진·부가세.

세 단계로 확인한다.

  [A] 독립 구현(Python) ↔ 손으로 계산한 기대값        (금액 오차 0원)
  [B] 배포 HTML의 계산 코어(JS)를 실제 실행 ↔ 같은 기대값 (금액 오차 0원)
  [C] 국세청 공개 계산 사례 재현으로 계산 구조 검증

[B]는 dukpy(Duktape)로 HTML 안의 `===CALC-CORE-START===`~`END` 블록을 그대로
실행하므로, 화면에 배포되는 코드 자체를 검사한다(dukpy 없으면 건너뜀).

실행: python3 tests/calc_test2.py
"""
import json
import math
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WON = 0          # 금액 허용 오차: 0원
RATIO = 1e-12    # 비율은 표시 정밀도(0.1%)보다 훨씬 낮은 수준에서 비교

passed = failed = 0
section = ""


def head(title):
    global section
    section = title
    print("\n" + title)


def check(name, actual, expected, tol=WON):
    global passed, failed
    if isinstance(expected, (int, float)) and not isinstance(expected, bool):
        ok = abs(actual - expected) <= tol
    else:
        ok = actual == expected
    if ok:
        passed += 1
        print(f"  ✓ {name}: {actual}")
    else:
        failed += 1
        print(f"  ✗ {name}: 실제 {actual} / 기대 {expected}")


def jround(x):
    """JavaScript Math.round — .5는 항상 올림 (Python round의 짝수 반올림과 다름)."""
    return math.floor(x + 0.5)


def core_of(file_name):
    html = (ROOT / file_name).read_text(encoding="utf-8")
    m = re.search(r"/\* ===CALC-CORE-START=== \*/(.*?)/\* ===CALC-CORE-END=== \*/", html, re.S)
    if not m:
        raise SystemExit(f"{file_name}: CALC-CORE 마커를 찾을 수 없습니다")
    return m.group(1)


def policy_of(core):
    m = re.search(r"var POLICY = \{(.*?)\n\};", core, re.S)
    return {k: float(v) for k, v in re.findall(r"(\w+)\s*:\s*([0-9.]+)", m.group(1))}


# =====================================================================
# [A] 독립 구현 — 배당 / 금융소득종합과세
# =====================================================================
DIV_CORE = core_of("dividend-tax.html")
SELLER_CORE = core_of("seller-margin.html")
DIV_POLICY = policy_of(DIV_CORE)
SELLER_POLICY = policy_of(SELLER_CORE)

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

HIGH_DIV_BRACKETS = [
    (20_000_000, 0.14, 0),
    (300_000_000, 0.20, 1_200_000),
    (5_000_000_000, 0.25, 16_200_000),
    (float("inf"), 0.30, 266_200_000),
]


def tax_on_base(base):
    if base <= 0:
        return 0
    for up_to, rate, prog in BRACKETS:
        if base <= up_to:
            return max(0, jround(base * rate - prog))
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
    return min(jround(d), 20_000_000)


def other_income_net(gross, dependents):
    g = max(0, gross or 0)
    labor_income = max(0, g - labor_deduction(g))
    basic = 1_500_000 * (1 + max(0, dependents or 0))
    pension = jround(g * 0.0475)
    health = jround(g * 0.03595)
    deduction = basic + pension + health
    return {
        "laborIncome": labor_income,
        "deduction": deduction,
        "net": max(0, labor_income - deduction),
    }


def separate_dividend_tax(amount):
    if amount <= 0:
        return 0
    for up_to, rate, prog in HIGH_DIV_BRACKETS:
        if amount <= up_to:
            return max(0, jround(amount * rate - prog))
    return 0


def fin_calc(year="2027", interest=0, dividend=0, highDiv=0, useSeparate=False,
             salary=0, dependents=0):
    gross_up_rate = 0.10 if year == "2026" else 0.11
    interest = max(0, interest)
    dividend = max(0, dividend)
    high_div = min(max(0, highDiv), dividend)
    split_base = high_div if useSeparate else 0

    fin_total = interest + dividend
    fin_assess = fin_total - split_base
    over = max(0, fin_assess - 20_000_000)
    other = other_income_net(salary, dependents)

    normal_div = dividend - split_base
    interest_fill = min(interest, 20_000_000)
    remain = max(0, 20_000_000 - interest_fill)
    div_in_base = max(0, min(normal_div - remain, over))
    gross_up = jround(div_in_base * gross_up_rate)

    taxed = over > 0
    base1 = tax1 = tax2 = assessed = 0
    other_tax = tax_on_base(other["net"])   # 본업(다른 소득)분 산출세액 — 이미 정산됨
    if taxed:
        base1 = max(0, over + gross_up + other["net"])
        tax1 = tax_on_base(base1) + jround(20_000_000 * 0.14)
        tax2 = jround(fin_assess * 0.14) + other_tax
        assessed = max(tax1, tax2)

    div_credit = min(gross_up, max(0, assessed - tax2)) if taxed else 0
    fin_income_tax = max(0, assessed - div_credit - other_tax) if taxed else jround(fin_assess * 0.14)
    sep_tax = separate_dividend_tax(split_base)

    income_tax = fin_income_tax + sep_tax
    local_tax = jround(income_tax * 0.10)
    total_tax = income_tax + local_tax

    withheld_income = jround(fin_total * 0.14)
    withheld_local = jround(withheld_income * 0.10)
    withheld = withheld_income + withheld_local

    return {
        "year": year,
        "grossUpRate": gross_up_rate,
        "finTotal": fin_total,
        "finAssess": fin_assess,
        "over": over,
        "taxed": taxed,
        "divInBase": div_in_base,
        "grossUpAmt": gross_up,
        "otherNet": other["net"],
        "base1": base1,
        "tax1": tax1,
        "tax2": tax2,
        "assessed": assessed,
        "divCredit": div_credit,
        "otherTax": other_tax,
        "finIncomeTax": fin_income_tax,
        "sepTax": sep_tax,
        "incomeTax": income_tax,
        "localTax": local_tax,
        "totalTax": total_tax,
        "withheld": withheld,
        "extra": total_tax - withheld,
        "netTotal": fin_total - total_tax,
        "effRate": (total_tax / fin_total) if fin_total else 0,
    }


def overseas_calc(proceeds=0, cost=0, expense=0, other=0):
    proceeds = max(0, proceeds)
    cost = max(0, cost)
    expense = max(0, expense)
    gain = proceeds - cost - expense + other
    taxable = max(0, gain - 2_500_000)
    income_tax = jround(taxable * 0.20)
    local_tax = jround(income_tax * 0.10)
    total = income_tax + local_tax
    return {
        "gain": gain,
        "credit": max(0, min(gain, 2_500_000)),
        "taxable": taxable,
        "incomeTax": income_tax,
        "localTax": local_tax,
        "totalTax": total,
        "netGain": gain - total,
        "effRate": (total / gain) if gain > 0 else 0,
    }


# =====================================================================
# [A] 독립 구현 — 셀러 마진 / 부가세
# =====================================================================
def seller_calc(price=0, cost=0, ship=0, ads=0, saleFeeRate=0, orderFeeRate=0,
                vatType="general", simpleRate=0.15, monthlyQty=0):
    price = max(0, price)
    cost = max(0, cost)
    ship = max(0, ship)
    ads = max(0, ads)
    sale_fee_rate = max(0, saleFeeRate)
    order_fee_rate = max(0, orderFeeRate)
    qty = max(0, monthlyQty)

    sale_fee = jround(price * sale_fee_rate)
    sale_fee_vat = jround(sale_fee * 0.10)
    order_fee = jround(price * order_fee_rate)
    fee_total = sale_fee + sale_fee_vat + order_fee

    supply = jround(price / 1.10)
    sales_vat = price - supply
    purchase_vat = jround((cost + ship + ads + order_fee) * 0.10 / 1.10) + sale_fee_vat

    annual_sales = price * qty * 12
    simple_computed = jround(price * simpleRate * 0.10)
    simple_credit = jround((cost + ship + ads + fee_total) * 0.005)
    simple_exempt = 0 < annual_sales < 48_000_000

    if vatType == "general":
        vat_pay = max(0, sales_vat - purchase_vat)
    elif vatType == "simple":
        vat_pay = 0 if simple_exempt else max(0, simple_computed - simple_credit)
    else:
        vat_pay = 0

    net_profit = price - cost - ship - ads - fee_total - vat_pay
    contribution = price - cost - ship - fee_total - vat_pay
    bep_roas = price / contribution if contribution > 0 else 0
    roas = price / ads if ads > 0 else 0
    proportional = (fee_total + vat_pay) / price if price else 0
    bep_price = math.ceil((cost + ship + ads) / (1 - proportional)) if proportional < 1 else 0

    return {
        "saleFee": sale_fee,
        "saleFeeVat": sale_fee_vat,
        "orderFee": order_fee,
        "feeTotal": fee_total,
        "salesVat": sales_vat,
        "purchaseVat": purchase_vat,
        "vatPay": vat_pay,
        "simpleComputed": simple_computed,
        "simpleCredit": simple_credit,
        "annualSales": annual_sales,
        "netProfit": net_profit,
        "marginRate": (net_profit / price) if price else 0,
        "contribution": contribution,
        "bepRoas": bep_roas,
        "roas": roas,
        "settlement": price - fee_total,
        "bepPrice": bep_price,
        "monthlyProfit": net_profit * qty,
    }


def vat_calc(type="general", monthlySales=0, monthlyPurchase=0, simpleRate=0.15):
    sales = max(0, monthlySales)
    purchase = max(0, monthlyPurchase)
    annual_sales = sales * 12
    sales_vat = sales - jround(sales / 1.10)
    purchase_vat = purchase - jround(purchase / 1.10)
    simple_computed = jround(sales * simpleRate * 0.10)
    simple_credit = jround(purchase * 0.005)
    exempt = 0 < annual_sales < 48_000_000

    if type == "general":
        payable = max(0, sales_vat - purchase_vat)
    elif type == "simple":
        payable = 0 if exempt else max(0, simple_computed - simple_credit)
    else:
        payable = 0

    return {
        "salesVat": sales_vat,
        "purchaseVat": purchase_vat,
        "simpleComputed": simple_computed,
        "simpleCredit": simple_credit,
        "payable": payable,
        "annualSales": annual_sales,
        "effectiveRate": (payable / sales) if sales else 0,
        "exempt": exempt,
    }


# =====================================================================
# [A] 기대값 (손계산) — 금액은 원 단위까지 일치해야 한다
# =====================================================================
DIV_CASES = [
    # (제목, 인자, 기대값 dict)
    ("배당 500만 · 이자 0 → 원천징수로 종결",
     dict(interest=0, dividend=5_000_000, salary=0),
     dict(taxed=False, finTotal=5_000_000, over=0, totalTax=770_000, withheld=770_000,
          extra=0, netTotal=4_230_000, grossUpAmt=0, divCredit=0)),

    ("이자 500만 + 배당 2,000만 · 총급여 6,000만 (2027)",
     dict(interest=5_000_000, dividend=20_000_000, salary=60_000_000),
     dict(taxed=True, over=5_000_000, divInBase=5_000_000, grossUpAmt=550_000,
          otherNet=40_743_000, base1=46_293_000, tax1=8_483_950, tax2=8_351_450,
          assessed=8_483_950, divCredit=132_500, otherTax=4_851_450,
          finIncomeTax=3_500_000, incomeTax=3_500_000,
          localTax=350_000, totalTax=3_850_000, withheld=3_850_000,
          extra=0, netTotal=21_150_000)),

    ("같은 조건 2026년 귀속 → 배당가산 10%",
     dict(year="2026", interest=5_000_000, dividend=20_000_000, salary=60_000_000),
     dict(grossUpRate=0.10, grossUpAmt=500_000, tax1=8_476_450, assessed=8_476_450,
          divCredit=125_000, finIncomeTax=3_500_000, totalTax=3_850_000, extra=0)),

    ("고배당 3,000만 분리과세 신청 (2천만 초과 구간 20%)",
     dict(year="2027", interest=0, dividend=30_000_000, highDiv=30_000_000,
          useSeparate=True, salary=60_000_000),
     dict(taxed=False, finAssess=0, sepTax=4_800_000, incomeTax=4_800_000,
          localTax=480_000, totalTax=5_280_000, withheld=4_620_000, extra=660_000)),

    ("같은 고배당을 신청하지 않으면 종합과세",
     dict(year="2027", interest=0, dividend=30_000_000, highDiv=30_000_000,
          useSeparate=False, salary=60_000_000),
     dict(taxed=True, over=10_000_000, divInBase=10_000_000, grossUpAmt=1_100_000,
          tax1=9_482_320, tax2=9_051_450, divCredit=430_870,
          finIncomeTax=4_200_000, totalTax=4_620_000, extra=0)),

    ("총급여 3억 + 고배당 3,000만 → 종합과세 쪽 세금",
     dict(year="2027", interest=0, dividend=30_000_000, highDiv=30_000_000,
          useSeparate=False, salary=300_000_000),
     dict(tax1=83_869_700, tax2=81_051_700, assessed=83_869_700, divCredit=1_100_000,
          otherTax=76_851_700, finIncomeTax=5_918_000, totalTax=6_509_800,
          extra=1_889_800)),

    ("총급여 3억 + 고배당 3,000만 → 분리과세가 유리",
     dict(year="2027", interest=0, dividend=30_000_000, highDiv=30_000_000,
          useSeparate=True, salary=300_000_000),
     dict(finAssess=0, sepTax=4_800_000, totalTax=5_280_000, extra=660_000)),

    ("이자만 3,000만 (배당 0) → 배당가산 없음",
     dict(year="2027", interest=30_000_000, dividend=0, salary=0),
     dict(taxed=True, over=10_000_000, divInBase=0, grossUpAmt=0,
          tax1=3_400_000, tax2=4_200_000, assessed=4_200_000, divCredit=0,
          totalTax=4_620_000, extra=0)),
]

OVER_CASES = [
    ("매도 4,000만 · 취득 3,000만 → 250만 공제 후 22%",
     dict(proceeds=40_000_000, cost=30_000_000),
     dict(gain=10_000_000, taxable=7_500_000, incomeTax=1_500_000, localTax=150_000,
          totalTax=1_650_000, netGain=8_350_000)),
    ("양도차익 250만 이하 → 세금 0",
     dict(proceeds=22_000_000, cost=20_000_000),
     dict(gain=2_000_000, taxable=0, totalTax=0, netGain=2_000_000)),
    ("다른 종목 손실 800만 통산 → 세금 0",
     dict(proceeds=40_000_000, cost=30_000_000, other=-8_000_000),
     dict(gain=2_000_000, taxable=0, totalTax=0)),
]

SELLER_CASES = [
    ("쿠팡 패션 10.5% · 일반과세자 · 29,900원",
     dict(price=29_900, cost=12_000, ship=3_000, ads=3_000,
          saleFeeRate=0.105, orderFeeRate=0, vatType="general", monthlyQty=300),
     dict(saleFee=3_140, saleFeeVat=314, feeTotal=3_454, salesVat=2_718,
          purchaseVat=1_950, vatPay=768, netProfit=7_678, settlement=26_446,
          monthlyProfit=2_303_400)),

    ("스마트스토어 영세등급 · 일반 유입 · 같은 상품",
     dict(price=29_900, cost=12_000, ship=3_000, ads=3_000,
          saleFeeRate=0.0273, orderFeeRate=0.01947, vatType="general", monthlyQty=300),
     dict(saleFee=816, saleFeeVat=82, orderFee=582, feeTotal=1_480,
          purchaseVat=1_771, vatPay=947, netProfit=9_473)),

    ("쿠팡 10.5% · 간이과세(소매 15%) · 연 매출 1억 넘음",
     dict(price=29_900, cost=12_000, ship=3_000, ads=3_000,
          saleFeeRate=0.105, vatType="simple", simpleRate=0.15, monthlyQty=300),
     dict(simpleComputed=449, simpleCredit=107, vatPay=342, netProfit=8_104,
          annualSales=107_640_000)),

    ("간이과세 · 월 10건(연 358만) → 4,800만 미만 면제",
     dict(price=29_900, cost=12_000, ship=3_000, ads=3_000,
          saleFeeRate=0.105, vatType="simple", simpleRate=0.15, monthlyQty=10),
     dict(vatPay=0, netProfit=8_446, annualSales=3_588_000)),

    ("9,900원 판매 → 건당 손실 · 손익분기 판매가",
     dict(price=9_900, cost=6_000, ship=3_000, ads=1_000,
          saleFeeRate=0.105, vatType="general", monthlyQty=100),
     dict(saleFee=1_040, saleFeeVat=104, feeTotal=1_144, vatPay=0,
          netProfit=-1_244, contribution=-244, bepRoas=0, bepPrice=11_307)),
]

VAT_CASES = [
    ("일반과세자 · 월 매출 1,000만 / 매입 500만",
     dict(type="general", monthlySales=10_000_000, monthlyPurchase=5_000_000),
     dict(salesVat=909_091, purchaseVat=454_545, payable=454_546, annualSales=120_000_000)),

    ("간이과세 소매 15% · 월 매출 1,000만 / 매입 500만",
     dict(type="simple", monthlySales=10_000_000, monthlyPurchase=5_000_000, simpleRate=0.15),
     dict(simpleComputed=150_000, simpleCredit=25_000, payable=125_000)),

    ("간이과세 · 월 매출 300만 → 4,800만 미만 면제",
     dict(type="simple", monthlySales=3_000_000, monthlyPurchase=1_000_000, simpleRate=0.15),
     dict(exempt=True, payable=0, annualSales=36_000_000)),

    ("면세사업자 → 부가세 0",
     dict(type="exempt", monthlySales=10_000_000, monthlyPurchase=5_000_000),
     dict(payable=0)),
]


# =====================================================================
# [B] 배포 HTML의 JS 코어 실행
# =====================================================================
def js_runner(core):
    try:
        import dukpy
    except ImportError:
        return None

    def run(fn, kwargs, mapping=None):
        src = core + "\nvar __out = " + fn + "(" + json.dumps(kwargs) + ");\nJSON.stringify(__out);"
        raw = dukpy.evaljs(src)
        obj = json.loads(raw)
        # JS 객체의 중첩 필드를 Python 기대값 이름에 맞춰 평탄화
        if isinstance(obj.get("other"), dict):
            obj["otherNet"] = obj["other"].get("net", 0)
        if "withheldTotal" in obj:
            obj["withheld"] = obj["withheldTotal"]
        if mapping:
            return {k: obj.get(v, 0) for k, v in mapping.items()}
        return obj

    return run


def compare_block(title, rows, expected_fields):
    """rows: [(구현, 결과dict)] 형태로 이미 계산된 값 비교."""
    for field, expected in expected_fields.items():
        actuals = {name: vals.get(field) for name, vals in rows}
        values = list(actuals.values())
        tol = RATIO if field in ("marginRate", "effRate", "bepRoas", "roas", "grossUpRate") else WON
        ok = all(v is not None and abs(v - expected) <= tol for v in values)
        if ok:
            print(f"  ✓ {title} · {field} = {expected}")
        else:
            print(f"  ✗ {title} · {field}: 기대 {expected} / 실제 {actuals}")


def main():
    global passed, failed

    # ---------- 기준값 일치 ----------
    head("[0] HTML 기준값 ↔ 검증 기준값")
    check("금융소득종합과세 기준 2,000만", DIV_POLICY["finThreshold"], 20_000_000)
    check("원천징수 소득세율 14%", DIV_POLICY["finStandardRate"], 0.14)
    check("배당가산 2027 11%", DIV_POLICY["grossUp2027"], 0.11)
    check("배당가산 2026 10%", DIV_POLICY["grossUp2026"], 0.10)
    check("양도 기본공제 250만", DIV_POLICY["capGainCredit"], 2_500_000)
    check("양도세율 20%", DIV_POLICY["capGainRate"], 0.20)
    check("부가세율 10%", SELLER_POLICY["vatRate"], 0.10)
    check("간이과세 기준 1억 400만", SELLER_POLICY["simpleThreshold"], 104_000_000)
    check("간이과세 납부면제 4,800만", SELLER_POLICY["simpleExempt"], 48_000_000)
    check("간이 매입공제 0.5%", SELLER_POLICY["simplePurchaseCredit"], 0.005)

    # ---------- [A] Python 독립 구현 ----------
    head("[A-1] 배당·금융소득종합과세 (Python 독립 구현)")
    for title, kwargs, expected in DIV_CASES:
        result = fin_calc(**kwargs)
        print(f"  · {title}")
        for field, value in expected.items():
            tol = RATIO if field in ("grossUpRate", "effRate") else WON
            check(f"    {field}", result[field], value, tol)

    head("[A-2] 해외주식 양도소득세 (Python 독립 구현)")
    for title, kwargs, expected in OVER_CASES:
        result = overseas_calc(**kwargs)
        print(f"  · {title}")
        for field, value in expected.items():
            check(f"    {field}", result[field], value)

    head("[A-3] 셀러 순수익·마진 (Python 독립 구현)")
    for title, kwargs, expected in SELLER_CASES:
        result = seller_calc(**kwargs)
        print(f"  · {title}")
        for field, value in expected.items():
            tol = RATIO if field in ("marginRate", "bepRoas", "roas") else WON
            check(f"    {field}", result[field], value, tol)

    head("[A-4] 부가세 일반·간이 (Python 독립 구현)")
    for title, kwargs, expected in VAT_CASES:
        result = vat_calc(**kwargs)
        print(f"  · {title}")
        for field, value in expected.items():
            check(f"    {field}", result[field], value)

    # ---------- [B] 배포 JS 실행 ----------
    head("[B] 배포 HTML의 계산 코어(JS) 실행 검증")
    div_js = js_runner(DIV_CORE)
    seller_js = js_runner(SELLER_CORE)

    if div_js is None or seller_js is None:
        print("  - dukpy 미설치로 건너뜀 (pip install dukpy)")
    else:
        mismatch = 0
        for title, kwargs, expected in DIV_CASES:
            for fn in ("finCalc", "overseasCalc"):
                pass
            out = div_js("finCalc", kwargs)
            for field, value in expected.items():
                tol = RATIO if field in ("grossUpRate", "effRate") else WON
                actual = out.get(field)
                if actual is None or abs(actual - value) > tol:
                    mismatch += 1
                    print(f"  ✗ JS finCalc · {title} · {field}: 기대 {value} / 실제 {actual}")
        check("finCalc 6개 케이스 × 전 항목 오차 0", mismatch, 0)

        mismatch = 0
        for title, kwargs, expected in OVER_CASES:
            out = div_js("overseasCalc", kwargs)
            for field, value in expected.items():
                actual = out.get(field)
                if actual is None or abs(actual - value) > WON:
                    mismatch += 1
                    print(f"  ✗ JS overseasCalc · {title} · {field}: 기대 {value} / 실제 {actual}")
        check("overseasCalc 3개 케이스 오차 0", mismatch, 0)

        mismatch = 0
        for title, kwargs, expected in SELLER_CASES:
            out = seller_js("sellerCalc", kwargs)
            for field, value in expected.items():
                tol = RATIO if field in ("marginRate", "bepRoas", "roas") else WON
                actual = out.get(field)
                if actual is None or abs(actual - value) > tol:
                    mismatch += 1
                    print(f"  ✗ JS sellerCalc · {title} · {field}: 기대 {value} / 실제 {actual}")
        check("sellerCalc 5개 케이스 오차 0", mismatch, 0)

        mismatch = 0
        for title, kwargs, expected in VAT_CASES:
            out = seller_js("vatCalc", kwargs)
            for field, value in expected.items():
                actual = out.get(field)
                if actual is None or abs(actual - value) > WON:
                    mismatch += 1
                    print(f"  ✗ JS vatCalc · {title} · {field}: 기대 {value} / 실제 {actual}")
        check("vatCalc 4개 케이스 오차 0", mismatch, 0)

    # ---------- [C] 국세청 공개 사례 ----------
    head("[C] 국세청 금융소득 종합과세 공개 사례 재현 (구조 검증)")
    # 이자 2,000만(14%) + 비영업대금 이익 1,000만(25%) + 비상장 배당 3,000만(가산)
    # + 사업소득금액 5,000만, 종합소득공제 510만 → 산출세액·배당세액공제
    fin_total = 60_000_000
    over = fin_total - 20_000_000
    gross_up = jround(30_000_000 * 0.10)
    base1 = over + gross_up + 50_000_000 - 5_100_000
    tax1 = tax_on_base(base1) + jround(20_000_000 * 0.14)
    tax2 = tax_on_base(50_000_000 - 5_100_000) + jround(10_000_000 * 0.25) + jround(50_000_000 * 0.14)
    assessed = max(tax1, tax2)
    credit = min(gross_up, max(0, assessed - tax2))

    check("① 종합과세방식 산출세액 18,136,000", tax1, 18_136_000)
    check("② 분리과세방식 산출세액 14,975,000", tax2, 14_975_000)
    check("적용 산출세액 18,136,000", assessed, 18_136_000)
    check("배당세액공제 3,000,000", credit, 3_000_000)

    print(f"\n결과: {passed} 통과 / {failed} 실패")
    return 0 if failed == 0 else 1


if __name__ == "__main__":
    sys.exit(main())

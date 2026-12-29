---
name: portfolio-rebalance-planner
description: Use when the user wants to rebalance an investment portfolio to target weights or asset allocation, or asks what to buy or sell to get back to target. Takes holdings (tickers, accounts, quantities, prices, cost basis or unrealized gain/loss) and target percentages, then computes drift, trades, tax impact and a before/after snapshot.
allowed-tools: Read
---

# Portfolio Rebalance Planner

Turn a pasted holdings list (or CSV) and target allocation into an exact, tax-aware rebalancing plan: drift per position, buy/sell amounts per account, estimated tax cost, and a copy-paste order sheet.

## Inputs

Collect these from the user's message or an attached file. Only ask for what is missing and cannot be inferred.

1. **Holdings** — for each position: ticker or name, quantity (or market value), current price, account (e.g. Taxable / IRA / 401(k) / ISA), and, where the account is taxable, unrealized gain/loss (or cost basis and holding period long/short). Cash per account is a position too.
2. **Target** — target weights by ticker or by asset class (e.g. 60% US equity / 30% international / 10% bonds). If weights do not sum to 100%, normalize them and say so.
3. **Constraints (optional, use sensible defaults when absent)**
   - Drift band: only trade a position when its drift exceeds ±2% of portfolio (default ±2%).
   - Minimum trade: skip trades below $500 (default).
   - Cash reserve: keep $X or X% uninvested (default 0%).
   - No-sell list, whole-share only / fractional allowed, per-trade commission, FX rate for mixed currencies, account restrictions (e.g. bonds only in 401(k)).
   - Tax rates: long-term capital gains 15%, short-term at ordinary income (ask if unknown; default 22%), state tax 0% unless stated. Tax-advantaged accounts are tax-free to rebalance.
4. **Assumptions to state**: prices are the ones the user gave; no slippage; fractional shares allowed unless stated.

## Method

1. **Snapshot**: portfolio value = sum of position values + cash. Compute each position's value, current weight, target value = target weight × portfolio value, drift ($ and percentage points).
2. **Pick trades**
   - Positions above target are sell candidates; below target are buy candidates.
   - Prefer rebalancing with new cash and in tax-advantaged accounts first; in taxable accounts, sell the highest cost-basis lots first (long-term before short-term) and prefer harvesting losses.
   - Use a matching algorithm: sort sells by drift descending (largest overweight first) and buys by drift descending (largest underweight first), pair them until the amount is exhausted. Never sell more than the overweight amount, never buy more than the underweight amount.
   - If a sell would trigger short-term gains, flag it and offer an alternative (rebalance with new contributions, or spread over months).
   - Apply the drift band: positions within the band are not traded (unless needed to fund a buy that exceeds the minimum trade).
   - Round to whole shares if the user said so, and respect minimum trade size (skip the trade and note it).
3. **Verify the plan** — this step is mandatory:
   - Sum of sells + cash used = sum of buys + cash left (to the cent).
   - After weights = (value ± trade) / new total; list residual drift.
   - Cash never goes negative in any account.
   - Every trade respects the drift band, minimum trade and no-sell list.
   - If a constraint makes a perfect rebalance impossible, return the closest feasible plan and state the residual drift.
4. **Tax cost estimate** (taxable accounts only): realized gain = sale amount × (unrealized gain / current value); tax = long-term gains × LT rate + short-term gains × ST rate (+ state rate). Show the formula and the numbers.
5. **Output** in the exact structure below. Use tables. Show currency symbols and round money to 2 decimals, percentages to 2 decimals.

## Output format

```
## 1. Snapshot
| Ticker | Class | Account | Value | Current % | Target % | Drift (pp) |
|---|---|---|---|---|---|---|

Drift (pp) = current % − target % (positive = overweight). Portfolio total: $X | Cash: $Y

## 2. Trades
| # | Account | Action | Ticker | Shares | Amount | Why |
|---|---|---|---|---|---|---|

## 3. Tax & cost notes
- Realized gain/loss and estimated tax per sell (show gain/loss ratio used)
- Commissions and minimum-trade skips

## 4. Before / after
| Ticker | Before % | After % | After value |
|---|---|---|---|

Residual drift: max ±X.XX pp

## 5. Order sheet (copy-paste)
SELL 15.52 VTI @ $250.00 ≈ $3,880.00 (Taxable)
BUY 148 VXUS @ $60.00 = $8,880.00 (Taxable)
```

Close with one short line: "This is an educational plan, not financial advice; verify prices and tax rates before trading." Never claim to place orders — the skill is read-only and only produces a plan.

## Edge cases

- **Missing prices**: ask for the price or use the value the user gave directly; never invent a price.
- **Ticker spans multiple accounts** (e.g. VTI in both 401(k) and Roth): aggregate by ticker for weights, but split the trades per account (sell in the tax-advantaged account first).
- **Target by asset class, not ticker**: map each holding to a class; split class buys across that class's holdings proportionally to their existing value (or equally if none exists) and state the split rule.
- **Overlapping classes** (e.g. total-world ETF mixed with US ETF): assign the fund to one class and warn that overlap may skew the allocation.
- **Negative cash or margin debt**: treat debt as negative cash and pay it down before buying.
- **Tiny portfolios / minimum trade larger than drift**: report "no trades needed within your band" rather than forcing a trade.
- **No target given**: ask for it; never choose an allocation for the user.
- **Multiple currencies**: convert to one reporting currency with the FX rate the user gives and note it.
- **Concentration risk**: if any single position is >25% after rebalancing, add a one-line risk note.

## Worked example

Holdings: VTI 120 sh @ $250 (Taxable, unrealized gain $4,000) = $30,000; VXUS 90 sh @ $60 (Taxable, loss $500) = $5,400; BND 100 sh @ $72 (IRA) = $7,200; cash $5,000. Total $47,600.
Target: VTI 55%, VXUS 30%, BND 15% → $26,180 / $14,280 / $7,140.
Drift (current − target): VTI +8.03 pp (overweight), VXUS −18.66 pp (underweight), BND +0.13 pp (in band).
Plan: sell VTI 15.52 sh = $3,880 (Taxable) + use $5,000 cash → buy VXUS 148 sh = $8,880 (sells + cash = buys = $8,880).
Tax: gain ratio 4,000 / 30,000 = 13.33% → realized gain $517.33 → LT tax 15% = $77.60.
After: VTI 54.87% (drift −0.13 pp), VXUS 30.00% (0.00 pp), BND 15.13% (+0.13 pp), cash $0; residual drift ≤ 0.13 pp.

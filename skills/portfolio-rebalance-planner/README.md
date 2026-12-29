# Portfolio Rebalance Planner — Claude Skill

A Claude skill that turns your holdings list and target allocation into an exact, tax-aware
rebalancing plan: drift per position, sell/buy trades per account, tax estimate, before/after
weights and a copy-paste order sheet.

## What's inside

- `SKILL.md` — the skill definition (method, verification rules, output format, edge cases,
  worked example). Works with Claude Code, Claude.ai Projects, or any Claude setup that
  supports Skills / project instructions.

## How to use

1. **Claude Code / Agent Skills:** copy the `portfolio-rebalance-planner` folder (containing
   `SKILL.md`) into your skills directory, e.g. `~/.claude/skills/portfolio-rebalance-planner/`.
2. **Claude.ai Project:** open the Project → Project instructions → paste the contents of
   `SKILL.md`, or attach `SKILL.md` to the project knowledge.
3. **Any chat:** paste `SKILL.md` into the conversation, then paste your holdings and targets.

Example prompt:

> Rebalance my portfolio to target: VTI 55%, VXUS 30%, BND 15%.
> Holdings: VTI 120 sh @ $250 (Taxable, unrealized gain $4,000); VXUS 90 sh @ $60 (Taxable, loss $500);
> BND 100 sh @ $72 (IRA); cash $5,000.

## What you get back

- A snapshot table: current %, target %, drift in percentage points
- Trades per account (largest overweight sold first, largest underweight bought first)
- Tax notes: realized gain/loss and long- vs short-term estimate (taxable accounts only)
- Before/after weights with residual drift
- A copy-paste order sheet

Defaults: ±2% drift band, $500 minimum trade, long-term gains 15%, short-term at ordinary
income. Handles multi-account portfolios (taxable / IRA / 401(k) / ISA), asset-class targets,
multiple currencies, no-sell lists and whole-share rounding.

The skill is read-only: it never places orders. Educational planning tool, not financial advice.

License: personal and internal business use. Do not resell or redistribute the skill itself.

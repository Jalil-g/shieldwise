"""
Validate the fitted model against a held-out set of firms with known real quotes.

The bar: at least 14 of 18 predicted premiums within +/-25% of the real quote.

Usage:
  python validate.py                          # uses data/holdout.json
  python validate.py --holdout path.json      # explicit path
  python validate.py --model multipliers.json # by default reads multipliers.json,
                                              # falling back to benchmarks.json
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEFAULT_MODEL = HERE / "multipliers.json"
FALLBACK_MODEL = HERE / "benchmarks.json"
DEFAULT_HOLDOUT = HERE / "data" / "holdout.json"


def band_of(value, bands):
    for b in bands:
        if b["max"] is None or value <= b["max"]:
            return b["key"]
    return bands[-1]["key"]


def predict(firm: dict, model: dict) -> float:
    line = firm["line"]
    L = model["lines"][line]
    base = L["baseline"]["price_annual_usd"]
    m = L["multipliers"]
    bands = model["bands"]

    mult = 1.0
    mult *= m["industry"].get(firm["industry"], 1.0)
    mult *= m["revenue_band"].get(band_of(firm["revenue_usd"], bands["revenue_usd"]), 1.0)
    mult *= m.get("employees_band", {}).get(band_of(firm["employees"], bands["employees"]), 1.0)

    claims = firm.get("claims_last_5y", 0)
    claims_key = "none" if claims == 0 else "one_claim" if claims == 1 else "two_plus_claims"
    mult *= m["claims_history"].get(claims_key, 1.0)

    if line == "cyber":
        mult *= m["data_sensitivity"].get(firm.get("data_sensitivity", "pii_only"), 1.0)
        for c in firm.get("security_controls", []):
            mult *= m["security_controls"].get(c, 1.0)
    else:  # tech_eo
        mult *= m.get("contracts_profile", {}).get(firm.get("contracts_profile", "capped_liability"), 1.0)
        mult *= m.get("sla_commitments", {}).get(firm.get("sla_commitments", "standard_99_9"), 1.0)
        for c in firm.get("risk_controls", []):
            mult *= m.get("risk_controls", {}).get(c, 1.0)

    return base * mult


def industry_only_guess(firm: dict, model: dict) -> float:
    """Simple comparator: industry baseline price, no firm-specific adjustment."""
    L = model["lines"][firm["line"]]
    return L["baseline"]["price_annual_usd"] * L["multipliers"]["industry"].get(firm["industry"], 1.0)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--holdout", type=Path, default=DEFAULT_HOLDOUT)
    ap.add_argument("--model", type=Path, default=DEFAULT_MODEL)
    args = ap.parse_args()

    model_path = args.model if args.model.exists() else FALLBACK_MODEL
    if model_path != args.model:
        print(f"[info] {args.model} not found, using {model_path} as model.", file=sys.stderr)
    model = json.loads(model_path.read_text())

    if not args.holdout.exists():
        print(f"[err] holdout file not found: {args.holdout}", file=sys.stderr)
        sys.exit(2)
    holdout = json.loads(args.holdout.read_text())
    firms = [f for f in holdout["firms"] if f.get("real_quote_annual_usd") is not None]
    if not firms:
        print("[err] No firms with a real_quote_annual_usd filled in.", file=sys.stderr)
        sys.exit(2)

    print(f"Model: {model_path.name}   |   Firms with real quotes: {len(firms)}")
    print("-" * 80)
    header = f"{'ID':<5} {'LINE':<9} {'REAL':>8} {'OURS':>8} {'ERR%':>7} {'HIT':>4}   {'INDUSTRY-ONLY':>14} {'ERR%':>7} {'HIT':>4}"
    print(header)
    print("-" * 80)

    ours_hits = 0
    guess_hits = 0

    for f in firms:
        real = float(f["real_quote_annual_usd"])
        ours = predict(f, model)
        guess = industry_only_guess(f, model)
        ours_err = (ours - real) / real * 100.0
        guess_err = (guess - real) / real * 100.0
        ours_hit = abs(ours_err) <= 25.0
        guess_hit = abs(guess_err) <= 25.0
        if ours_hit:
            ours_hits += 1
        if guess_hit:
            guess_hits += 1
        print(
            f"{f['id']:<5} {f['line']:<9} {real:>8.0f} {ours:>8.0f} {ours_err:>+6.1f}% {'  ✓' if ours_hit else '  ✗':>4}   "
            f"{guess:>14.0f} {guess_err:>+6.1f}% {'  ✓' if guess_hit else '  ✗':>4}"
        )

    print("-" * 80)
    bar = 14
    total = len(firms)
    verdict = "BAR MET" if ours_hits >= bar else "BAR MISSED"
    print(f"Ours within +/-25%:          {ours_hits:>2} / {total}   ({verdict}, bar: >= {bar})")
    print(f"Industry-only guess:         {guess_hits:>2} / {total}")
    print(f"Lift vs guess:               {ours_hits - guess_hits:+d} more hits")


if __name__ == "__main__":
    main()

"""
Fit factor multipliers from a quotes CSV (the method on the Experiment 3 slide).

  1. For each quote source (site/carrier), find its baseline row: the firm that
     matches benchmarks.json's baseline exactly.
  2. Every other row from that source should change exactly ONE factor.
     Its multiplier = row price / that source's baseline price.
     (Comparing within one source cancels out carrier-level price differences.)
  3. Average each factor's multiplier across sources (geometric mean).
  4. Baseline price = average of all baseline rows.
  5. Write multipliers.json for validate.py and the app.

Rows that change more than one factor are skipped with a warning.
Rows from a source with no baseline row are skipped with a warning.

Usage:
  python fit_multipliers.py                 # reads data/quotes.csv
  python fit_multipliers.py --csv path.csv
"""

from __future__ import annotations

import argparse
import csv
import json
import math
import sys
from collections import defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
BENCHMARKS = HERE / "benchmarks.json"
DEFAULT_CSV = HERE / "data" / "quotes.csv"
OUT = HERE / "multipliers.json"

CONTROL_KEY = {"cyber": "security_controls", "tech_eo": "risk_controls"}


def band_of(value, bands):
    for b in bands:
        if b["max"] is None or value <= b["max"]:
            return b["key"]
    return bands[-1]["key"]


def claims_key(n: int) -> str:
    return "none" if n == 0 else "one_claim" if n == 1 else "two_plus_claims"


def profile_of_row(row: dict, bench: dict) -> dict:
    line = row["line"]
    bands = bench["bands"]
    prof = {
        "industry": row["industry"],
        "revenue_band": band_of(float(row["revenue_usd"]), bands["revenue_usd"]),
        "employees_band": band_of(int(row["employees"]), bands["employees"]),
        "claims_history": claims_key(int(row.get("claims_last_5y") or 0)),
        "controls": frozenset(c.strip() for c in (row.get("security_controls") or "").split("|") if c.strip()),
    }
    if line == "cyber":
        prof["data_sensitivity"] = row.get("data_sensitivity") or "pii_only"
    else:
        cp = (row.get("contracts_profile") or "").strip()
        if not cp:  # fall back to deriving it from the count of uncapped contracts
            n = int(row.get("uncapped_liability_contracts") or 0)
            cp = "capped_liability" if n == 0 else "some_uncapped" if n <= 2 else "mostly_uncapped"
        prof["contracts_profile"] = cp
        prof["sla_commitments"] = (row.get("sla_commitments") or "standard_99_9").strip()
    return prof


def baseline_profile(bench: dict, line: str) -> dict:
    b = bench["lines"][line]["baseline"]
    bands = bench["bands"]
    prof = {
        "industry": b["industry"],
        "revenue_band": band_of(b["revenue_usd"], bands["revenue_usd"]),
        "employees_band": band_of(b["employees"], bands["employees"]),
        "claims_history": "none",
        "controls": frozenset(),
    }
    if line == "cyber":
        prof["data_sensitivity"] = b["data_sensitivity"]
    else:
        prof["contracts_profile"] = b.get("contracts_profile", "capped_liability")
        prof["sla_commitments"] = b.get("sla_commitments", "standard_99_9")
    return prof


def diff_keys(a: dict, b: dict) -> list[str]:
    return [k for k in a if a[k] != b[k]]


def geomean(xs):
    return math.exp(sum(math.log(x) for x in xs) / len(xs))


def fit(csv_path: Path, bench: dict) -> dict:
    rows = list(csv.DictReader(csv_path.open()))
    by_line_source: dict[tuple, list] = defaultdict(list)
    for r in rows:
        by_line_source[(r["line"], r["source"])].append(r)

    out_lines = {}
    counts = {}
    skipped = 0
    for line in sorted({r["line"] for r in rows}):
        base_prof = baseline_profile(bench, line)
        ratios: dict[str, dict[str, list[float]]] = defaultdict(lambda: defaultdict(list))
        baseline_prices = []
        used = 0
        for (ln, source), group in by_line_source.items():
            if ln != line:
                continue
            profs = [(r, profile_of_row(r, bench)) for r in group]
            bases = [float(r["annual_premium_usd"]) for r, p in profs if not diff_keys(p, base_prof)]
            if not bases:
                print(f"[warn] {line}/{source}: no baseline row, skipping its {len(group)} rows", file=sys.stderr)
                skipped += len(group)
                continue
            base = sum(bases) / len(bases)
            baseline_prices.extend(bases)
            used += len(bases)
            for r, p in profs:
                d = diff_keys(p, base_prof)
                if not d:
                    continue
                if len(d) > 1:
                    print(f"[warn] skipping {r['quote_id']}: changes {', '.join(d)} (isolate ONE factor)", file=sys.stderr)
                    skipped += 1
                    continue
                factor = d[0]
                ratio = float(r["annual_premium_usd"]) / base
                if factor == "controls":
                    added = p["controls"] - base_prof["controls"]
                    per = ratio ** (1.0 / len(added))
                    for c in added:
                        ratios[CONTROL_KEY[line]][c].append(per)
                else:
                    ratios[factor][p[factor]].append(ratio)
                used += 1

        L = json.loads(json.dumps(bench["lines"][line]))
        if baseline_prices:
            L["baseline"]["price_annual_usd"] = round(sum(baseline_prices) / len(baseline_prices))
        fitted = 0
        for factor, by_val in ratios.items():
            if factor not in L["multipliers"]:
                print(f"[warn] {line}: factor '{factor}' not in benchmarks, ignored", file=sys.stderr)
                continue
            for val, rs in by_val.items():
                L["multipliers"][factor][val] = round(geomean(rs), 3)
                fitted += 1
        out_lines[line] = L
        counts[line] = {"rows_used": used, "multipliers_fitted": fitted}

    return {
        "_meta": {
            "version": "0.3.0-fitted",
            "fitted_from": csv_path.name,
            "counts": counts,
            "rows_skipped": skipped,
            "note": "Multipliers not seen in the CSV keep their benchmarks.json starter values.",
        },
        "lines": out_lines,
        "bands": bench["bands"],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--csv", type=Path, default=DEFAULT_CSV)
    args = ap.parse_args()
    bench = json.loads(BENCHMARKS.read_text())
    if not args.csv.exists():
        print(f"[err] No quotes file at {args.csv}. Copy data/quotes_template.csv to data/quotes.csv first.", file=sys.stderr)
        sys.exit(2)
    fitted = fit(args.csv, bench)
    OUT.write_text(json.dumps(fitted, indent=2))
    print(f"[ok] Wrote {OUT.name}")
    for line, c in fitted["_meta"]["counts"].items():
        print(f"     {line}: {c['rows_used']} rows used, {c['multipliers_fitted']} multipliers fitted, "
              f"baseline ${fitted['lines'][line]['baseline']['price_annual_usd']:,}/yr")
    if fitted["_meta"]["rows_skipped"]:
        print(f"     {fitted['_meta']['rows_skipped']} rows skipped (see warnings above)")


if __name__ == "__main__":
    main()

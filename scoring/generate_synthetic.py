"""
Generate SYNTHETIC quote data so the scoring pipeline can be built and demoed
before real quotes are collected.

!!! These are not real insurance quotes. Do not report results from this data
!!! as Experiment 3 results. Replace data/quotes.csv and data/holdout.json with
!!! real quotes before filling in the slide.

How prices are made (the hidden "market"):
  * Baseline premiums are anchored to published small-business averages:
    cyber ~$1,500-1,800/yr at a $1M limit, Tech E&O ~$1,300-1,400/yr for
    small software firms.
  * Factor effects are similar to, but deliberately NOT the same as,
    benchmarks.json, so fitting has something to learn.
  * Interaction effects the multiplicative model cannot capture (e.g. a
    healthtech firm holding health data is cheaper than industry x data
    would suggest).
  * Simulated carriers price differently (+/- 8%); the hold-out set also uses
    a carrier never seen in quotes.csv.
  * Lognormal noise (sigma = 0.12) on every quote, chosen before running
    validation and not tuned afterwards.

Usage:  python generate_synthetic.py      (fixed seed, so output is reproducible)
Writes: data/quotes.csv, data/holdout.json
"""

from __future__ import annotations

import csv
import json
import math
import random
from pathlib import Path

HERE = Path(__file__).resolve().parent
SEED = 518
NOISE_SIGMA = 0.12
rng = random.Random(SEED)

CARRIERS = {"carrier_A": 1.00, "carrier_B": 0.92, "carrier_C": 1.08, "carrier_E": 0.97}
QUOTE_SITES = ["carrier_A", "carrier_B", "carrier_C", "carrier_E"]  # 4 sites: see simulate_design.py
HOLDOUT_CARRIERS = {"carrier_A": 1.00, "carrier_B": 0.92, "carrier_D": 1.05}  # D never appears in quotes.csv

MARKET = {
    "cyber": {
        "base": 1550,
        "industry": {"saas_b2b": 1.0, "saas_consumer": 1.2, "ecommerce": 1.3, "fintech": 1.8, "healthtech": 2.3,
                     "edtech": 1.05, "restaurant": 0.6, "professional_services": 0.9, "manufacturing": 0.75,
                     "retail_brick_mortar": 0.85, "nonprofit": 0.7},
        "revenue_band": {"under_500k": 0.72, "500k_to_2m": 1.0, "2m_to_10m": 1.55, "10m_to_50m": 2.3, "over_50m": 3.4},
        "employees_band": {"1_9": 0.85, "10_24": 1.0, "25_49": 1.25, "50_99": 1.55, "100_plus": 2.0},
        "data_sensitivity": {"none": 0.6, "pii_only": 1.0, "financial": 1.5, "health": 1.9, "government_regulated": 2.5},
        "claims_history": {"none": 1.0, "one_claim": 1.6, "two_plus_claims": 2.4},
        "controls": {"mfa_everywhere": 0.86, "backups_tested_annually": 0.94, "incident_response_plan": 0.96,
                     "soc2_type_i": 0.93, "soc2_type_ii": 0.84, "iso27001": 0.88, "pen_test_annual": 0.95,
                     "siem_monitoring": 0.96, "edr_deployed": 0.95},
    },
    "tech_eo": {
        "base": 1400,
        "industry": {"saas_b2b": 1.0, "saas_consumer": 0.8, "fintech": 1.75, "healthtech": 2.0, "edtech": 0.9,
                     "it_services": 1.15, "consulting": 1.2, "mobile_apps": 0.85},
        "revenue_band": {"under_500k": 0.7, "500k_to_2m": 1.0, "2m_to_10m": 1.6, "10m_to_50m": 2.6, "over_50m": 3.9},
        "employees_band": {"1_9": 0.9, "10_24": 1.0, "25_49": 1.15, "50_99": 1.35, "100_plus": 1.6},
        "contracts_profile": {"no_enterprise_contracts": 0.7, "capped_liability": 1.0, "some_uncapped": 1.5,
                              "mostly_uncapped": 2.0},
        "sla_commitments": {"no_sla": 0.88, "standard_99_9": 1.0, "strict_99_95_plus": 1.35},
        "claims_history": {"none": 1.0, "one_claim": 1.6, "two_plus_claims": 2.4},
        "controls": {"qa_pipeline": 0.94, "staged_rollouts": 0.95, "incident_review_process": 0.96,
                     "contract_review_counsel": 0.93},
    },
}

REV_BANDS = [("under_500k", 500_000), ("500k_to_2m", 2_000_000), ("2m_to_10m", 10_000_000),
             ("10m_to_50m", 50_000_000), ("over_50m", None)]
EMP_BANDS = [("1_9", 9), ("10_24", 24), ("25_49", 49), ("50_99", 99), ("100_plus", None)]


def band(v, bands):
    for k, mx in bands:
        if mx is None or v <= mx:
            return k
    return bands[-1][0]


def claims_key(n):
    return "none" if n == 0 else "one_claim" if n == 1 else "two_plus_claims"


def true_price(f: dict, carrier_factor: float) -> int:
    M = MARKET[f["line"]]
    p = M["base"] * carrier_factor
    p *= M["industry"][f["industry"]]
    p *= M["revenue_band"][band(f["revenue_usd"], REV_BANDS)]
    p *= M["employees_band"][band(f["employees"], EMP_BANDS)]
    p *= M["claims_history"][claims_key(f["claims_last_5y"])]
    ctrls = f.get("controls", [])
    for c in ctrls:
        p *= M["controls"][c]
    if f["line"] == "cyber":
        p *= M["data_sensitivity"][f["data_sensitivity"]]
        # interactions the model can't see
        if f["industry"] == "healthtech" and f["data_sensitivity"] == "health":
            p *= 0.85
        if f["industry"] == "fintech" and f["data_sensitivity"] == "financial":
            p *= 0.88
        if band(f["employees"], EMP_BANDS) in ("50_99", "100_plus") and band(f["revenue_usd"], REV_BANDS) in ("10m_to_50m", "over_50m"):
            p *= 0.92
    else:
        p *= M["contracts_profile"][f["contracts_profile"]]
        p *= M["sla_commitments"][f["sla_commitments"]]
        if f["contracts_profile"] == "mostly_uncapped" and f["sla_commitments"] == "strict_99_95_plus":
            p *= 1.1
    if len(ctrls) > 3:  # diminishing returns on stacking controls
        p *= 1.05
    p *= math.exp(rng.gauss(0, NOISE_SIGMA))
    return int(round(p / 10) * 10)


BASE = {
    "cyber": dict(line="cyber", industry="saas_b2b", employees=10, revenue_usd=1_000_000,
                  data_sensitivity="pii_only", claims_last_5y=0, controls=[]),
    "tech_eo": dict(line="tech_eo", industry="saas_b2b", employees=10, revenue_usd=1_000_000,
                    contracts_profile="capped_liability", sla_commitments="standard_99_9", claims_last_5y=0, controls=[]),
}

# One-factor-at-a-time variations (each value crosses a band boundary)
VARIATIONS = {
    "cyber": [
        ("industry", v) for v in ["fintech", "healthtech", "ecommerce", "restaurant", "saas_consumer"]
    ] + [("revenue_usd", v) for v in [300_000, 5_000_000, 20_000_000]]
      + [("employees", v) for v in [5, 35, 70]]
      + [("data_sensitivity", v) for v in ["none", "financial", "health"]]
      + [("claims_last_5y", v) for v in [1, 2]]
      + [("controls", [v]) for v in ["mfa_everywhere", "backups_tested_annually", "soc2_type_ii", "pen_test_annual", "edr_deployed"]],
    "tech_eo": [
        ("industry", v) for v in ["fintech", "healthtech", "consulting", "saas_consumer"]
    ] + [("revenue_usd", v) for v in [300_000, 5_000_000, 20_000_000]]
      + [("employees", v) for v in [5, 35]]
      + [("contracts_profile", v) for v in ["no_enterprise_contracts", "some_uncapped", "mostly_uncapped"]]
      + [("sla_commitments", v) for v in ["no_sla", "strict_99_95_plus"]]
      + [("claims_last_5y", v) for v in [1]]
      + [("controls", [v]) for v in ["qa_pipeline", "staged_rollouts", "contract_review_counsel"]],
}

FIELDS = ["quote_id", "collected_at", "source", "line", "industry", "employees", "revenue_usd", "data_sensitivity",
          "claims_last_5y", "uncapped_liability_contracts", "contracts_profile", "sla_commitments",
          "security_controls", "state", "limit_usd", "deductible_usd", "annual_premium_usd", "notes"]


def to_row(qid, source, f, price, note):
    return {
        "quote_id": qid, "collected_at": "synthetic", "source": f"synthetic:{source}", "line": f["line"],
        "industry": f["industry"], "employees": f["employees"], "revenue_usd": f["revenue_usd"],
        "data_sensitivity": f.get("data_sensitivity", ""), "claims_last_5y": f["claims_last_5y"],
        "uncapped_liability_contracts": "", "contracts_profile": f.get("contracts_profile", ""),
        "sla_commitments": f.get("sla_commitments", ""), "security_controls": "|".join(f.get("controls", [])),
        "state": "NY", "limit_usd": 1_000_000, "deductible_usd": 10_000 if f["line"] == "cyber" else 2_500,
        "annual_premium_usd": price, "notes": f"SYNTHETIC - not a real quote. {note}",
    }


def make_quotes():
    rows, n = [], 0
    for line in ("cyber", "tech_eo"):
        for carrier in QUOTE_SITES:
            cf = CARRIERS[carrier]
            n += 1
            rows.append(to_row(f"S{n:03d}", carrier, BASE[line], true_price(BASE[line], cf), "Baseline firm"))
            for key, val in VARIATIONS[line]:
                f = {**BASE[line], key: val}
                n += 1
                rows.append(to_row(f"S{n:03d}", carrier, f, true_price(f, cf), f"Changed {key} only"))
    return rows


def random_firm(line):
    if line == "cyber":
        ind = rng.choice(["saas_b2b", "saas_b2b", "fintech", "healthtech", "ecommerce", "saas_consumer", "edtech", "professional_services"])
        data = {"fintech": "financial", "healthtech": "health", "ecommerce": "financial"}.get(ind) or rng.choice(["pii_only", "pii_only", "none", "financial"])
        ctrls = rng.sample(list(MARKET["cyber"]["controls"]), rng.choice([0, 1, 2, 2, 3, 4]))
        return dict(line="cyber", industry=ind, employees=rng.choice([4, 8, 15, 22, 30, 45, 60, 85, 120]),
                    revenue_usd=rng.choice([400_000, 900_000, 1_500_000, 3_400_000, 6_000_000, 12_000_000, 25_000_000]),
                    data_sensitivity=data, claims_last_5y=rng.choice([0, 0, 0, 0, 1, 2]), controls=ctrls)
    ind = rng.choice(["saas_b2b", "saas_b2b", "fintech", "healthtech", "consulting", "it_services", "mobile_apps"])
    return dict(line="tech_eo", industry=ind, employees=rng.choice([5, 12, 22, 35, 60]),
                revenue_usd=rng.choice([600_000, 1_800_000, 3_400_000, 7_000_000, 15_000_000]),
                contracts_profile=rng.choice(["no_enterprise_contracts", "capped_liability", "some_uncapped", "mostly_uncapped"]),
                sla_commitments=rng.choice(["no_sla", "standard_99_9", "standard_99_9", "strict_99_95_plus"]),
                claims_last_5y=rng.choice([0, 0, 0, 1]),
                controls=rng.sample(list(MARKET["tech_eo"]["controls"]), rng.choice([0, 1, 2])))


def make_holdout():
    firms = []
    for i, line in enumerate(["cyber"] * 12 + ["tech_eo"] * 6, start=1):
        f = random_firm(line)
        carrier = rng.choice(list(HOLDOUT_CARRIERS))
        price = true_price(f, HOLDOUT_CARRIERS[carrier])
        out = {"id": f"H{i:02d}", "line": line, "industry": f["industry"], "employees": f["employees"],
               "revenue_usd": f["revenue_usd"], "claims_last_5y": f["claims_last_5y"]}
        if line == "cyber":
            out["data_sensitivity"] = f["data_sensitivity"]
            out["security_controls"] = f["controls"]
        else:
            out["contracts_profile"] = f["contracts_profile"]
            out["sla_commitments"] = f["sla_commitments"]
            out["risk_controls"] = f["controls"]
        out["real_quote_annual_usd"] = price
        out["real_quote_source"] = f"SYNTHETIC:{carrier} - not a real quote"
        firms.append(out)
    return {
        "_meta": {
            "description": "SYNTHETIC hold-out set (18 firms). Not real quotes. Replace before reporting Experiment 3.",
            "bar": "At least 14 of 18 predicted premiums within +/-25% of the quote.",
            "generator": f"generate_synthetic.py, seed {SEED}, noise sigma {NOISE_SIGMA}",
        },
        "firms": firms,
    }


def main():
    quotes = make_quotes()
    with (HERE / "data" / "quotes.csv").open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(quotes)
    (HERE / "data" / "holdout.json").write_text(json.dumps(make_holdout(), indent=2))
    print(f"[ok] Wrote data/quotes.csv ({len(quotes)} synthetic quotes) and data/holdout.json (18 synthetic firms)")
    print("     SYNTHETIC DATA - for building and demoing only, not for the Experiment 3 result.")


if __name__ == "__main__":
    main()

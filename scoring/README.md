# ShieldWise risk scoring

A one-factor-at-a-time multiplicative model that predicts annual insurance
premiums for a firm, used to drive the ShieldWise risk scores.

## The model

```
predicted_premium = baseline_price × m_industry × m_revenue × m_employees
                                   × m_data_sensitivity × m_claims
                                   × ∏ m_security_controls
```

Each `m_*` is a multiplier learned from quote data where that single factor was
varied against a known baseline firm.

## Files

| File | What it is |
|---|---|
| `benchmarks.json` | Starter multipliers from published industry benchmarks. Used until real quotes are collected. |
| `data/quotes_template.csv` | Template CSV for the quote data your team collects. Rename to `quotes.csv` to use. |
| `data/holdout_template.json` | 18-firm hold-out template. Rename to `holdout.json` and fill in real quotes. |
| `fit_multipliers.py` | Fits multipliers from `data/quotes.csv` → `multipliers.json`. |
| `validate.py` | Runs the 18-firm hold-out, reports hit rate vs the ±25% bar. |
| `generate_synthetic.py` | Writes labeled synthetic quotes for building/demoing. |
| `simulate_design.py` | Simulates how many quote sites the experiment needs. |
| `multipliers.json` | **Generated.** The fitted model, read by both `validate.py` and `src/lib/riskScore.ts`. |

## Workflow

### 1. Collect quote data

Open `data/quotes_template.csv`, save a copy as `data/quotes.csv`, then fill it
in. **One factor must change per row** relative to the baseline, otherwise the
multiplier isolation breaks. The script warns and skips rows with multiple
changes.

Target: **at least 30–40 rows per line** (`cyber`, `tech_eo`) for a usable fit.

Suggested sources (public no-login quote forms):
- hiscox.com (cyber + Tech E&O for US SMB)
- nextinsurance.com (cyber, limited coverage lines)
- coverwallet.com (aggregator — multiple carriers per request)
- insureon.com (aggregator — US SMB focused)

Respect each site's ToS: slow down (1 request every 5+ seconds if you script it)
and never republish raw quotes verbatim.

### 2. Fit multipliers

```bash
cd scoring
python fit_multipliers.py
```

Writes `scoring/multipliers.json` — your fitted model. Unchanged multipliers
inherit the benchmark starter values. The TypeScript app and `validate.py` both
pick this up automatically.

### 3. Validate

Collect 18 hold-out firms your model has never seen. For each, record the real
market quote. Save to `data/holdout.json` (template provided).

```bash
python validate.py
```

Output:

```
ID    LINE      REAL     OURS    ERR%  HIT   INDUSTRY-ONLY   ERR%  HIT
H01   cyber     1950     1820   -6.7%   ✓             1500  -23.1%  ✓
H02   cyber     5200     4810   -7.5%   ✓             2550  -51.0%  ✗
...
Ours within +/-25%:          15 / 18   (BAR MET, bar: >= 14)
Industry-only guess:          7 / 18
Lift vs guess:               +8 more hits
```

### 4. Point the React app at the fitted model (optional)

`src/lib/riskScore.ts` imports `scoring/benchmarks.json` by default. To use
your fitted multipliers once they exist, change line 1:

```ts
import model from '../../scoring/multipliers.json';
```

## Synthetic data (for building and demoing only)

`generate_synthetic.py` writes `data/quotes.csv` (164 quotes from 4 simulated
sites) and `data/holdout.json` (18 firms). Every row is labeled SYNTHETIC.
Prices come from a hidden "market" anchored to published averages (cyber
~$1,500-1,800/yr, Tech E&O ~$1,300-1,400/yr) with interaction effects,
carrier-to-carrier differences and random noise the model can't see.

**Do not report results from synthetic data as Experiment 3 results.**
Overwrite both files with real quotes before filling in the slide.

```bash
python generate_synthetic.py   # writes synthetic data (overwrites quotes.csv / holdout.json!)
python fit_multipliers.py
python validate.py
```

### What the simulation taught us about collecting real data

`simulate_design.py` runs the whole experiment 30 times per design:

| Quote sites | Quotes | Avg hits /18 | Met 14/18 bar | Industry-only |
|---|---|---|---|---|
| 2 | 82 | 9.5 | 5 of 30 | 3.1 |
| 3 | 123 | 11.3 | 6 of 30 | 3.5 |
| 4 | 164 | 11.7 | 10 of 30 | 3.3 |
| 5 | 205 | 12.7 | 13 of 30 | 3.2 |

Every multiplier is divided by the same baseline quote, so noise in that one
number gets multiplied into every factor a firm has. More sites (each with its
own baseline) averages that out. Aim for **at least 4 sites**. These numbers
depend on the noise assumed in the generator; real quotes may differ.

## Factor keys reference

Keys match `benchmarks.json`. Spellings must be exact.

- **industry**: `saas_b2b`, `saas_consumer`, `ecommerce`, `fintech`, `healthtech`, `edtech`, `restaurant`, `retail_brick_mortar`, `professional_services`, `manufacturing`, `nonprofit`, `it_services`, `consulting`, `mobile_apps`
- **data_sensitivity** (cyber): `none`, `pii_only`, `financial`, `health`, `government_regulated`
- **security_controls** (cyber): `mfa_everywhere`, `backups_tested_annually`, `incident_response_plan`, `soc2_type_i`, `soc2_type_ii`, `iso27001`, `pen_test_annual`, `siem_monitoring`, `edr_deployed`
- **contracts_profile** (Tech E&O): `no_enterprise_contracts`, `capped_liability`, `some_uncapped`, `mostly_uncapped`
- **sla_commitments** (Tech E&O): `no_sla`, `standard_99_9`, `strict_99_95_plus`
- **risk_controls** (Tech E&O): `qa_pipeline`, `staged_rollouts`, `incident_review_process`, `contract_review_counsel`

## Why multiplicative?

Interpretable. Every component on the final slide can be labeled: *"×1.8 for being
cybersecurity-adjacent, ×1.5 for $5M revenue, ×1.3 for health data → 3.5× baseline."*
Linear-in-log models are the right tool when you want to communicate *why* a
score moved, not just what it is.

A gradient boosted model would almost certainly beat this on raw accuracy, but
it can't be defended to a judge in 30 seconds, and it can't drive the
*"pay ×1.4 because you store financial data"* storytelling in the Learn page.

"""
How many quote sites do we need?  Simulates the whole experiment many times on
synthetic data (generate_synthetic.py's hidden market) and reports how often the
model meets the 14/18 bar for 2-5 quote sites.

This tests the DATA-COLLECTION DESIGN, not the real market: the answer depends on
the noise level assumed in generate_synthetic.py (NOISE_SIGMA). Real quotes may
be noisier or cleaner.

Usage:  python simulate_design.py [runs]     (default 30 runs per design)
"""
import contextlib, csv, importlib.util, io, json, random, statistics, sys, tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent

def load(name):
    s = importlib.util.spec_from_file_location(name, HERE / f"{name}.py")
    m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m

g, fm, v = load("generate_synthetic"), load("fit_multipliers"), load("validate")
bench = json.loads((HERE / "benchmarks.json").read_text())
SITES = {"carrier_A": 1.00, "carrier_B": 0.92, "carrier_C": 1.08, "carrier_E": 0.97, "carrier_F": 1.04}

def run(n_sites, seed, tmp):
    g.rng = random.Random(seed)
    rows, n = [], 0
    for line in ("cyber", "tech_eo"):
        for c in list(SITES)[:n_sites]:
            n += 1; rows.append(g.to_row(f"S{n}", c, g.BASE[line], g.true_price(g.BASE[line], SITES[c]), ""))
            for k, val in g.VARIATIONS[line]:
                f = {**g.BASE[line], k: val}; n += 1
                rows.append(g.to_row(f"S{n}", c, f, g.true_price(f, SITES[c]), ""))
    with tmp.open("w", newline="") as fh:
        w = csv.DictWriter(fh, fieldnames=g.FIELDS); w.writeheader(); w.writerows(rows)
    with contextlib.redirect_stderr(io.StringIO()):
        model = fm.fit(tmp, bench)
    hold = g.make_holdout()["firms"]
    hits = sum(abs(v.predict(f, model) / f["real_quote_annual_usd"] - 1) <= 0.25 for f in hold)
    guess = sum(abs(v.industry_only_guess(f, model) / f["real_quote_annual_usd"] - 1) <= 0.25 for f in hold)
    return hits, guess, len(rows)

def main():
    runs = int(sys.argv[1]) if len(sys.argv) > 1 else 30
    tmp = Path(tempfile.mkdtemp()) / "q.csv"
    print(f"Noise sigma {g.NOISE_SIGMA}, {runs} runs per design\n")
    print(f"{'sites':>5} {'quotes':>7} {'avg hits/18':>12} {'runs >=14':>10} {'industry-only':>14}")
    for ns in (2, 3, 4, 5):
        res = [run(ns, 1000 + s, tmp) for s in range(runs)]
        h = [r[0] for r in res]
        print(f"{ns:>5} {res[0][2]:>7} {statistics.mean(h):>12.1f} {sum(x >= 14 for x in h):>6}/{runs} "
              f"{statistics.mean(r[1] for r in res):>14.1f}")

if __name__ == "__main__":
    main()

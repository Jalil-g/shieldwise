/**
 * Risk scoring — predicts an annual premium for a firm using a multiplicative
 * factor model. Mirrors scoring/validate.py so UI predictions match the Python
 * validation harness.
 *
 * Data: the fitted model in multipliers.json, written by scoring/fit_multipliers.py.
 * Factors the fit didn't cover keep their benchmarks.json starter values.
 */

import model from '../../scoring/multipliers.json';

export type Line = 'cyber' | 'tech_eo';

export interface Firm {
  line: Line;
  industry: string;
  employees: number;
  revenue_usd: number;
  claims_last_5y: number;
  /** Cyber only */
  data_sensitivity?: string;
  /** Cyber only */
  security_controls?: string[];
  /** Tech E&O only */
  contracts_profile?: string;
  /** Tech E&O only */
  sla_commitments?: string;
  /** Tech E&O only */
  risk_controls?: string[];
}

export interface ScoreBreakdown {
  predicted_annual_usd: number;
  baseline_usd: number;
  total_multiplier: number;
  components: {label: string; factor: string; value: string; multiplier: number}[];
}

type Band = {key: string; max: number | null};

function bandOf(value: number, bands: Band[]): string {
  for (const b of bands) {
    if (b.max === null || value <= b.max) return b.key;
  }
  return bands[bands.length - 1].key;
}

function mul(x: number): string {
  return `×${x.toFixed(2)}`;
}

export function scoreFirm(firm: Firm): ScoreBreakdown {
  const line = (model.lines as Record<string, {baseline: {price_annual_usd: number}; multipliers: Record<string, Record<string, number>>}>)[firm.line];
  if (!line) throw new Error(`Unknown insurance line: ${firm.line}`);
  const base = line.baseline.price_annual_usd as number;
  const mults = line.multipliers as Record<string, Record<string, number>>;
  const bands = model.bands as Record<string, Band[]>;

  const components: ScoreBreakdown['components'] = [];
  let total = 1.0;

  function apply(label: string, factor: string, value: string) {
    const m = mults[factor]?.[value] ?? 1.0;
    components.push({label, factor, value, multiplier: m});
    total *= m;
  }

  apply('Industry', 'industry', firm.industry);
  apply('Revenue', 'revenue_band', bandOf(firm.revenue_usd, bands.revenue_usd));
  apply('Employees', 'employees_band', bandOf(firm.employees, bands.employees));

  const claimsKey =
    firm.claims_last_5y === 0 ? 'none' : firm.claims_last_5y === 1 ? 'one_claim' : 'two_plus_claims';
  apply('Claims history', 'claims_history', claimsKey);

  if (firm.line === 'cyber') {
    apply('Data sensitivity', 'data_sensitivity', firm.data_sensitivity ?? 'pii_only');
    for (const c of firm.security_controls ?? []) {
      apply('Security control', 'security_controls', c);
    }
  } else {
    apply('Contracts', 'contracts_profile', firm.contracts_profile ?? 'capped_liability');
    apply('SLA', 'sla_commitments', firm.sla_commitments ?? 'standard_99_9');
    for (const c of firm.risk_controls ?? []) {
      apply('Risk control', 'risk_controls', c);
    }
  }

  return {
    predicted_annual_usd: Math.round(base * total),
    baseline_usd: base,
    total_multiplier: total,
    components,
  };
}

/** Convenience: format the breakdown as a short human-readable string. */
export function explainScore(s: ScoreBreakdown): string {
  const parts = s.components
    .filter(c => Math.abs(c.multiplier - 1.0) > 0.01)
    .map(c => `${c.label} ${mul(c.multiplier)}`);
  return `$${s.baseline_usd.toLocaleString()} baseline × ${parts.join(' × ')} = $${s.predicted_annual_usd.toLocaleString()}/yr`;
}

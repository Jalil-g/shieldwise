/**
 * Turns a persona (plus the actions the user has marked done) into the Firm
 * profile that riskScore.ts prices. This is the bridge between the app's demo
 * data and the scoring model in /scoring.
 */
import type {Persona} from '../data/types';
import type {Firm, Line} from './riskScore';

/** Risk-category ids in the app that map to a priced insurance line. */
export const LINE_FOR_CATEGORY: Record<string, Line> = {cyber: 'cyber', eo: 'tech_eo'};

type Base = Omit<Firm, 'employees' | 'revenue_usd'>;

/** Pricing facts per persona, taken from the persona's drivers in src/data. */
const PROFILES: Record<string, Partial<Record<Line, Base>>> = {
  saas: {
    // Northwind: personal data for ~140K shoppers, SOC 2 Type I done, no MFA, untested backups.
    cyber: {line: 'cyber', industry: 'saas_b2b', claims_last_5y: 0, data_sensitivity: 'pii_only', security_controls: ['soc2_type_i']},
    // Northwind: 99.9% uptime promises, two contracts with no liability cap.
    tech_eo: {
      line: 'tech_eo', industry: 'saas_b2b', claims_last_5y: 0,
      contracts_profile: 'some_uncapped', sla_commitments: 'standard_99_9', risk_controls: [],
    },
  },
  restaurant: {
    // Saffron & Salt: terminals encrypt cards, hosted checkout, so personal data only.
    cyber: {line: 'cyber', industry: 'restaurant', claims_last_5y: 0, data_sensitivity: 'pii_only', security_controls: []},
  },
};

/** App actions that change a pricing factor once marked done. Keyed persona:action. */
const ACTION_EFFECTS: Record<string, {line: Line; apply: (f: Firm) => Firm}> = {
  'saas:mfa': {line: 'cyber', apply: f => ({...f, security_controls: [...(f.security_controls ?? []), 'mfa_everywhere']})},
  'saas:backups': {line: 'cyber', apply: f => ({...f, security_controls: [...(f.security_controls ?? []), 'backups_tested_annually']})},
  'saas:caps': {line: 'tech_eo', apply: f => ({...f, contracts_profile: 'capped_liability'})},
};

/** "$3.4M ARR" -> 3_400_000, "$850K revenue" -> 850_000 */
export function parseRevenue(s: string): number {
  const m = s.match(/\$\s*([\d.]+)\s*([KkMmBb])?/);
  if (!m) return 1_000_000;
  const n = parseFloat(m[1]);
  const unit = (m[2] || '').toUpperCase();
  return Math.round(n * (unit === 'B' ? 1e9 : unit === 'M' ? 1e6 : unit === 'K' ? 1e3 : 1));
}

/** The firm as it stands, with every done action applied. Null if this persona/line isn't priced. */
export function firmFor(persona: Persona, line: Line, done: Set<string>): Firm | null {
  const base = PROFILES[persona.id]?.[line];
  if (!base) return null;
  let firm: Firm = {
    ...base,
    security_controls: base.security_controls ? [...base.security_controls] : undefined,
    risk_controls: base.risk_controls ? [...base.risk_controls] : undefined,
    employees: persona.business.employees,
    revenue_usd: parseRevenue(persona.business.revenue),
  };
  for (const id of done) {
    const eff = ACTION_EFFECTS[`${persona.id}:${id}`];
    if (eff && eff.line === line) firm = eff.apply(firm);
  }
  return firm;
}

/** Action ids (for this persona and line) that move the price. */
export function pricedActions(persona: Persona, line: Line): string[] {
  return Object.entries(ACTION_EFFECTS)
    .filter(([k, e]) => k.startsWith(persona.id + ':') && e.line === line)
    .map(([k]) => k.split(':')[1]);
}

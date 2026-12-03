import {ArrowDown, ArrowUp, Calculator} from 'lucide-react';
import {useApp} from '../state';
import {useTween} from './viz';
import {scoreFirm, type ScoreBreakdown} from '../lib/riskScore';
import {LINE_FOR_CATEGORY, firmFor, pricedActions} from '../lib/firmProfile';

const LABELS: Record<string, Record<string, string>> = {
  industry: {
    saas_b2b: 'B2B SaaS', saas_consumer: 'Consumer software', ecommerce: 'E-commerce', fintech: 'Fintech',
    healthtech: 'Health tech', edtech: 'Ed tech', restaurant: 'Restaurant', retail_brick_mortar: 'Retail store',
    professional_services: 'Professional services', manufacturing: 'Manufacturing', nonprofit: 'Nonprofit',
    it_services: 'IT services', consulting: 'Consulting', mobile_apps: 'Mobile apps',
  },
  revenue_band: {
    under_500k: 'Under $500K revenue', '500k_to_2m': '$500K–$2M revenue', '2m_to_10m': '$2M–$10M revenue',
    '10m_to_50m': '$10M–$50M revenue', over_50m: 'Over $50M revenue',
  },
  employees_band: {'1_9': '1–9 staff', '10_24': '10–24 staff', '25_49': '25–49 staff', '50_99': '50–99 staff', '100_plus': '100+ staff'},
  data_sensitivity: {
    none: 'No customer data', pii_only: 'Customer personal data', financial: 'Financial data', health: 'Health data',
    government_regulated: 'Regulated data',
  },
  claims_history: {none: 'No past claims', one_claim: 'One past claim', two_plus_claims: 'Two or more past claims'},
  security_controls: {
    mfa_everywhere: 'Multi-factor sign-in everywhere', backups_tested_annually: 'Backups tested this year',
    incident_response_plan: 'Incident response plan', soc2_type_i: 'SOC 2 Type I', soc2_type_ii: 'SOC 2 Type II',
    iso27001: 'ISO 27001', pen_test_annual: 'Annual pen test', siem_monitoring: 'Security monitoring', edr_deployed: 'Endpoint protection',
  },
  contracts_profile: {
    no_enterprise_contracts: 'No enterprise contracts', capped_liability: 'Liability capped in contracts',
    some_uncapped: 'Some contracts with uncapped liability', mostly_uncapped: 'Mostly uncapped contracts',
  },
  sla_commitments: {no_sla: 'No uptime promise', standard_99_9: '99.9% uptime promise', strict_99_95_plus: '99.95%+ uptime promise'},
  risk_controls: {
    qa_pipeline: 'QA pipeline', staged_rollouts: 'Staged rollouts', incident_review_process: 'Incident reviews',
    contract_review_counsel: 'Lawyer reviews contracts',
  },
};

const labelFor = (factor: string, value: string) => LABELS[factor]?.[value] ?? value.replace(/_/g, ' ');
const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');

export function PremiumEstimate({categoryId}: {categoryId: string}) {
  const {persona, done} = useApp();
  const line = LINE_FOR_CATEGORY[categoryId];
  const now = line ? firmFor(persona, line, done) : null;
  const before = line ? firmFor(persona, line, new Set()) : null;
  const est: ScoreBreakdown | null = now ? scoreFirm(now) : null;
  const shown = useTween(est?.predicted_annual_usd ?? 0);
  if (!line || !est || !before) return null;

  const start = scoreFirm(before).predicted_annual_usd;
  const saved = start - est.predicted_annual_usd;
  const movers = pricedActions(persona, line).filter(id => !done.has(id));
  const rows = est.components.filter(c => Math.abs(c.multiplier - 1) > 0.005);
  const productName = line === 'cyber' ? 'cyber insurance' : 'Tech E&O';

  return (
    <section className="pe-card" aria-labelledby="pe-h">
      <div className="pe-head">
        <span className="pe-ic" aria-hidden="true"><Calculator size={18} /></span>
        <div>
          <h3 id="pe-h" className="pe-title">What {productName} would likely cost you</h3>
          <p className="pe-sub">Estimate for a $1M limit, from our pricing model (sample quotes)</p>
        </div>
        <div className="pe-price" aria-live="polite">
          <b>{money(shown)}</b>
          <small>/yr</small>
        </div>
      </div>

      {saved > 0 && (
        <p className="pe-saved">
          <ArrowDown size={14} aria-hidden="true" /> {money(saved)}/yr less than before the actions you’ve marked done
        </p>
      )}

      <ol className="pe-rows" aria-label="How the estimate is built">
        <li className="pe-row pe-base">
          <span>Typical 10-person software company, $1M revenue</span>
          <span className="pe-m">{money(est.baseline_usd)}</span>
        </li>
        {rows.map((c, i) => {
          const up = c.multiplier > 1;
          return (
            <li key={c.factor + c.value + i} className="pe-row">
              <span className="pe-lbl">
                {up ? (
                  <ArrowUp size={14} className="pe-up" aria-label="raises price" />
                ) : (
                  <ArrowDown size={14} className="pe-down" aria-label="lowers price" />
                )}
                {labelFor(c.factor, c.value)}
              </span>
              <span className={`pe-m ${up ? 'pe-up' : 'pe-down'}`}>×{c.multiplier.toFixed(2)}</span>
            </li>
          );
        })}
        <li className="pe-row pe-total">
          <span>Estimated premium</span>
          <span className="pe-m">{money(est.predicted_annual_usd)}/yr</span>
        </li>
      </ol>

      {movers.length > 0 && (
        <p className="pe-hint">
          Mark an action above as done to see how much it would knock off this price.
        </p>
      )}
    </section>
  );
}

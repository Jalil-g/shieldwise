import {useEffect, useMemo, useRef, useState} from 'react';
import {Dialog} from '@astryxdesign/core/Dialog';
import {ArrowRight, BadgeCheck, Briefcase, Check as CheckIcon, ChevronDown, FileText, FileUp, HardHat, Home as HomeIcon, Lock, Search as SearchIcon, Sparkles as SparklesIcon, Target, Trophy, Users, X as XIcon} from 'lucide-react';
import {useApp} from '../state';

/* ====================================================================== */
/* Types & data                                                            */
/* ====================================================================== */

type MustHave = {key: string; label: string; hint: string; rec: boolean};
type Quote = {
  id: string;
  carrier: string;
  rating: 'A+' | 'A' | 'A-' | 'B++';
  base: number;
  maxLimit: number;
  deds: number[];
  f: Record<string, 0 | 1>;
  claims: number;
  bind: number;
  hl: string;
  cav?: string;
  current?: boolean;
  onlyStates?: string[];
};
type Product = {
  id: string;
  name: string;
  icon: 'lock' | 'users' | 'home' | 'helmet' | 'briefcase';
  tone: string;
  limits: number[];
  defaultLimit: number;
  refLimit: number;
  deductibles: number[];
  defaultDeductible: number;
  refDeductible: number;
  mustHaves: MustHave[];
  quotes: Quote[];
  factor?: number;
};

const PRODUCTS: Product[] = [
  {
    id: 'cyber', name: 'Cyber + Tech E&O', icon: 'lock', tone: 'var(--pink)',
    limits: [250000, 500000, 1000000, 2000000, 3000000, 5000000], defaultLimit: 1000000, refLimit: 1000000,
    deductibles: [5000, 10000, 25000], defaultDeductible: 10000, refDeductible: 10000,
    mustHaves: [
      {key: 'ransom', label: 'Ransomware covered to the full limit', hint: 'No smaller cap on ransom and extortion', rec: true},
      {key: 'eo', label: 'Includes Tech E&O', hint: 'Pays if a bug or outage costs a client money', rec: true},
      {key: 'dbi', label: 'Pays if your cloud provider goes down', hint: 'Dependent business interruption', rec: false},
      {key: 'monthly', label: 'Monthly payments', hint: 'Spread the premium', rec: false},
    ],
    quotes: [
      {id: 'ledgerline', carrier: 'Ledgerline', rating: 'A', base: 4380, maxLimit: 5000000, deds: [5000, 10000, 25000], f: {ransom: 1, eo: 1, dbi: 1, monthly: 1}, claims: 12, bind: 2, hl: 'Cyber and E&O share one limit, so a claim under either reduces what remains for both.', cav: 'Needs multi-factor sign-in in place before it binds.'},
      {id: 'northstar', carrier: 'Northstar Specialty', rating: 'A', base: 3260, maxLimit: 2000000, deds: [10000, 25000], f: {ransom: 0, eo: 0, dbi: 1, monthly: 1}, claims: 16, bind: 1, hl: 'Cheapest way to raise the cyber limit.', cav: 'Ransomware capped at $250K, and there’s no E&O.'},
      {id: 'meridian', carrier: 'Meridian Re', rating: 'A+', base: 5640, maxLimit: 5000000, deds: [5000, 10000, 25000], f: {ransom: 1, eo: 1, dbi: 1, monthly: 0}, claims: 9, bind: 3, hl: 'Strongest insurer and the fastest claims payments in this set.', cav: 'Annual payment only.'},
      {id: 'harbor', carrier: 'Harbor Mutual', rating: 'A-', base: 3890, maxLimit: 1000000, deds: [5000, 10000], f: {ransom: 1, eo: 1, dbi: 0, monthly: 1}, claims: 18, bind: 2, hl: 'Adds onto the BOP you already hold, so there’s one renewal date to remember.', cav: 'Tops out at a $1M limit.'},
      {id: 'cobalt', carrier: 'Cobalt Specialty', rating: 'A-', base: 3120, maxLimit: 1000000, deds: [5000, 10000], f: {ransom: 0, eo: 0, dbi: 0, monthly: 1}, claims: 21, bind: 0, hl: 'Renewing with your current insurer is the least paperwork.', cav: 'Keeps the $50K ransomware cap and still no E&O.', current: true},
      {id: 'brightwell', carrier: 'Brightwell Digital', rating: 'B++', base: 2740, maxLimit: 1000000, deds: [10000, 25000], f: {ransom: 1, eo: 1, dbi: 0, monthly: 1}, claims: 25, bind: 1, hl: 'Lowest price that still meets both recommended must-haves.', cav: 'Newer insurer with a lower financial-strength grade.'},
    ],
  },
  {
    id: 'epl', name: 'Employment practices (EPLI)', icon: 'users', tone: 'var(--sage)',
    limits: [250000, 500000, 1000000], defaultLimit: 500000, refLimit: 500000,
    deductibles: [5000, 10000, 25000], defaultDeductible: 10000, refDeductible: 10000,
    mustHaves: [
      {key: 'states', label: 'Covers staff in all 4 states', hint: 'TX, CA, NY and CO', rec: true},
      {key: 'third', label: 'Covers claims from clients too', hint: 'Third-party harassment or discrimination', rec: true},
      {key: 'hr', label: 'Free HR hotline and handbook templates', hint: 'Helps you finish the handbook', rec: false},
      {key: 'monthly', label: 'Monthly payments', hint: 'Spread the premium', rec: false},
    ],
    quotes: [
      {id: 'fairway', carrier: 'Fairway Specialty', rating: 'A', base: 2380, maxLimit: 1000000, deds: [5000, 10000, 25000], f: {states: 1, third: 1, hr: 1, monthly: 1}, claims: 20, bind: 2, hl: 'Includes an HR hotline and state-specific handbook templates.'},
      {id: 'ledgerline-e', carrier: 'Ledgerline', rating: 'A', base: 2150, maxLimit: 1000000, deds: [10000, 25000], f: {states: 1, third: 0, hr: 0, monthly: 1}, claims: 18, bind: 2, hl: 'Bundles with the Ledgerline cyber quote for a 5% discount.', cav: 'No cover for claims from clients.'},
      {id: 'lonestar', carrier: 'Lone Star Mutual', rating: 'A-', base: 1860, maxLimit: 500000, deds: [10000, 25000], f: {states: 0, third: 1, hr: 1, monthly: 1}, onlyStates: ['TX', 'CO'], claims: 24, bind: 3, hl: 'Often the same insurer as your workers’ comp.', cav: 'Writes only TX and CO.'},
      {id: 'meridian-e', carrier: 'Meridian Re', rating: 'A+', base: 2920, maxLimit: 1000000, deds: [5000, 10000, 25000], f: {states: 1, third: 1, hr: 0, monthly: 0}, claims: 14, bind: 3, hl: 'Strongest insurer, with defense costs outside the limit.', cav: 'Annual payment only.'},
    ],
  },
  {
    id: 'gl', name: 'General liability / BOP', icon: 'home', tone: 'var(--yellow)',
    limits: [1000000, 2000000], defaultLimit: 1000000, refLimit: 1000000,
    deductibles: [500, 1000, 2500], defaultDeductible: 1000, refDeductible: 1000,
    mustHaves: [
      {key: 'ai', label: 'Add landlords and clients as additional insured', hint: 'Leases and contracts often require it', rec: true},
      {key: 'bop', label: 'Includes property cover (BOP)', hint: 'Laptops, monitors and office equipment', rec: true},
      {key: 'hnoa', label: 'Hired and non-owned auto', hint: 'Staff driving their own cars for work', rec: false},
      {key: 'monthly', label: 'Monthly payments', hint: 'Spread the premium', rec: false},
    ],
    quotes: [
      {id: 'harbor-g', carrier: 'Harbor Mutual', rating: 'A-', base: 1180, maxLimit: 2000000, deds: [500, 1000, 2500], f: {ai: 1, bop: 1, hnoa: 1, monthly: 1}, claims: 14, bind: 0, hl: 'Bundles general liability and property into one business owner’s policy.'},
      {id: 'ledgerline-g', carrier: 'Ledgerline', rating: 'A', base: 1340, maxLimit: 2000000, deds: [1000, 2500], f: {ai: 1, bop: 1, hnoa: 0, monthly: 1}, claims: 12, bind: 1, hl: 'Same insurer as its cyber quote, so one renewal date.', cav: 'No cover for staff driving their own cars.'},
      {id: 'fairway-g', carrier: 'Fairway Specialty', rating: 'A', base: 990, maxLimit: 1000000, deds: [1000, 2500], f: {ai: 1, bop: 0, hnoa: 0, monthly: 1}, claims: 18, bind: 0, hl: 'Cheapest way to meet a lease or contract requirement.', cav: 'Liability only: your laptops and equipment aren’t covered.'},
      {id: 'meridian-g', carrier: 'Meridian Re', rating: 'A+', base: 1620, maxLimit: 2000000, deds: [500, 1000, 2500], f: {ai: 1, bop: 1, hnoa: 1, monthly: 0}, claims: 9, bind: 2, hl: 'Strongest insurer, with the broadest property cover.', cav: 'Annual payment only.'},
    ],
  },
  {
    id: 'wc', name: 'Workers’ comp', icon: 'helmet', tone: 'var(--peri)',
    limits: [500000, 1000000], defaultLimit: 1000000, refLimit: 1000000,
    deductibles: [0], defaultDeductible: 0, refDeductible: 500,
    mustHaves: [
      {key: 'states', label: 'Covers staff in all your states', hint: '', rec: true},
      {key: 'remote', label: 'Covers staff working from home', hint: 'Injuries at a home office', rec: true},
      {key: 'payg', label: 'Pay-as-you-go with payroll', hint: 'No big deposit or year-end audit bill', rec: false},
      {key: 'monthly', label: 'Monthly payments', hint: 'Spread the premium', rec: false},
    ],
    quotes: [
      {id: 'fairway-w', carrier: 'Fairway Specialty', rating: 'A', base: 2450, maxLimit: 1000000, deds: [0], f: {states: 1, remote: 1, payg: 1, monthly: 1}, claims: 15, bind: 1, hl: 'Pay-as-you-go billing syncs with your payroll provider.'},
      {id: 'lonestar-w', carrier: 'Lone Star Mutual', rating: 'A-', base: 2100, maxLimit: 1000000, deds: [0], f: {states: 0, remote: 1, payg: 1, monthly: 1}, onlyStates: ['TX', 'CO'], claims: 20, bind: 2, hl: 'Lowest rates for Texas payroll.', cav: 'Writes only TX and CO.'},
      {id: 'ledgerline-w', carrier: 'Ledgerline', rating: 'A', base: 2620, maxLimit: 1000000, deds: [0], f: {states: 1, remote: 1, payg: 0, monthly: 1}, claims: 13, bind: 1, hl: 'Fast claims with a nurse hotline for injured staff.', cav: 'Deposit up front and an audit at year end.'},
      {id: 'meridian-w', carrier: 'Meridian Re', rating: 'A+', base: 2980, maxLimit: 1000000, deds: [0], f: {states: 1, remote: 1, payg: 1, monthly: 0}, claims: 10, bind: 3, hl: 'Strongest insurer and fastest claims payments.', cav: 'Annual payment only.'},
    ],
  },
  {
    id: 'do', name: 'Directors & officers (D&O)', icon: 'briefcase', tone: 'var(--lilac)',
    limits: [1000000, 2000000, 3000000], defaultLimit: 1000000, refLimit: 1000000,
    deductibles: [10000, 25000, 50000], defaultDeductible: 25000, refDeductible: 25000,
    mustHaves: [
      {key: 'sideA', label: 'Protects founders personally', hint: 'Side A: pays when the company can’t', rec: true},
      {key: 'investor', label: 'Covers claims from your investors', hint: 'No exclusion for shareholder lawsuits', rec: true},
      {key: 'eplb', label: 'Can bundle EPLI on the same policy', hint: 'One policy, one renewal', rec: false},
      {key: 'monthly', label: 'Monthly payments', hint: 'Spread the premium', rec: false},
    ],
    quotes: [
      {id: 'ledgerline-d', carrier: 'Ledgerline', rating: 'A', base: 3900, maxLimit: 3000000, deds: [10000, 25000, 50000], f: {sideA: 1, investor: 1, eplb: 1, monthly: 1}, claims: 16, bind: 2, hl: 'Built for venture-backed startups, with board-friendly terms.'},
      {id: 'meridian-d', carrier: 'Meridian Re', rating: 'A+', base: 4800, maxLimit: 3000000, deds: [25000, 50000], f: {sideA: 1, investor: 1, eplb: 1, monthly: 0}, claims: 14, bind: 3, hl: 'Strongest insurer, often what investors expect to see.', cav: 'Annual payment only.'},
      {id: 'northstar-d', carrier: 'Northstar Specialty', rating: 'A', base: 3200, maxLimit: 2000000, deds: [25000, 50000], f: {sideA: 1, investor: 0, eplb: 0, monthly: 1}, claims: 18, bind: 1, hl: 'Lowest price from an A-rated insurer.', cav: 'Excludes lawsuits from your own investors.'},
      {id: 'brightwell-d', carrier: 'Brightwell Digital', rating: 'B++', base: 2700, maxLimit: 1000000, deds: [10000, 25000], f: {sideA: 1, investor: 1, eplb: 0, monthly: 1}, claims: 24, bind: 1, hl: 'Cheapest option that covers investor claims.', cav: 'Newer insurer with a lower financial-strength grade.'},
    ],
  },
];

const RATING_W: Record<string, number> = {'A+': 1, A: 0.9, 'A-': 0.8, 'B++': 0.65};
const W = {must: 45, price: 20, claims: 10, rating: 25};
const TONES = ['var(--peri)', 'var(--pink)', 'var(--sage)', 'var(--lilac)', 'var(--yellow)', 'var(--orange)'];
const STATES = ['NY', 'NJ', 'CA', 'TX', 'MA', 'CO', 'WA', 'IL', 'FL'];
const REASONS: [string, string, string][] = [
  ['contract', 'A customer asked me for coverage', 'A contract or deal needs proof of insurance at a set amount'],
  ['specific', 'I’m shopping for a specific policy', 'You know what you want and need prices'],
  ['check', 'Just checking what I need', 'We look for gaps and recommend what to buy first'],
];
const ASKS: [string, string][] = [['eo', 'Tech E&O'], ['cyber', 'Cyber'], ['both', 'Cyber and Tech E&O'], ['gl', 'General liability']];
const AMTS: [string, string][] = [['1000000', '$1M'], ['2000000', '$2M'], ['3000000', '$3M'], ['5000000', '$5M']];
const WANTS: [string, string][] = PRODUCTS.map(p => [p.id, p.name]);
const HAS: [string, string][] = [
  ['gl', 'General liability or BOP'], ['wc', 'Workers’ comp'], ['cyber', 'Cyber'],
  ['eo', 'Tech E&O'], ['epl', 'Employment practices (EPLI)'], ['do', 'D&O'],
];
const POLICY_FILES: Record<string, {name: string; carrier: string; limit: number; renews: string; note?: string}> = {
  gl: {name: 'General liability (BOP)', carrier: 'Harbor Mutual', limit: 1_000_000, renews: 'Mar 2027'},
  wc: {name: 'Workers’ comp', carrier: 'Lone Star Mutual', limit: 1_000_000, renews: 'Jan 2027'},
  cyber: {name: 'Cyber', carrier: 'Cobalt Specialty', limit: 250_000, renews: 'Feb 2027', note: 'Ransomware capped at $50K'},
  eo: {name: 'Tech E&O', carrier: 'Uploaded policy', limit: 1_000_000, renews: 'Jun 2027'},
  epl: {name: 'Employment practices (EPLI)', carrier: 'Uploaded policy', limit: 500_000, renews: 'Jun 2027'},
  do: {name: 'Directors & officers (D&O)', carrier: 'Uploaded policy', limit: 1_000_000, renews: 'Jun 2027'},
};
const FUND: Record<string, string> = {none: 'Self-funded', seed: 'Angel or seed funded', series: 'Series A or later'};
const OFFICE: Record<string, string> = {lease: 'Leased office', cowork: 'Coworking space', remote: 'Fully remote'};
const REV: Record<string, string> = {'0.7': 'Under $1M revenue', '3': '$1M–$5M revenue', '10': '$5M–$20M revenue', '30': '$20M–$50M revenue'};
const REC: Record<string, string> = {
  '5000': '<10K records', '30000': '10K–50K records', '140000': '50K–250K records',
  '500000': '250K–1M records', '1500000': '1M+ records',
};

interface Profile {
  name: string; ind: string; emp: number; rev: string; rec: string; states: string[];
  reason: string; ask: string; amt: string; want: string; fund: string; office: string;
  has: Record<string, boolean>;
}

/* ====================================================================== */
/* Helpers                                                                 */
/* ====================================================================== */

const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const short = (n: number) =>
  n >= 1e6 ? '$' + +(n / 1e6).toFixed(n % 1e6 ? 2 : 0) + 'M'
  : n < 1000 ? '$' + n
  : '$' + +(n / 1e3).toFixed(n % 1000 ? 1 : 0) + 'K';
const dedLabel = (d: number) => (d ? short(d) : 'None');
const toneFor = (id: string) => TONES[[...id].reduce((s, c) => s + c.charCodeAt(0), 0) % TONES.length];
const initials = (c: string) => c.split(/\s+/).slice(0, 2).map(w => w[0]).join('');

function iconFor(name: Product['icon'], size = 18) {
  const p = {size, strokeWidth: 2};
  if (name === 'lock') return <Lock {...p} />;
  if (name === 'users') return <Users {...p} />;
  if (name === 'home') return <HomeIcon {...p} />;
  if (name === 'helmet') return <HardHat {...p} />;
  return <Briefcase {...p} />;
}

interface Gap {title: string; exposure: number; contract?: boolean; legal?: boolean; pid?: string; pname?: string}

function gapsFor(p: Product, prof: Profile): Gap[] {
  const out: Gap[] = [];
  const rec = +prof.rec;
  const c = prof.reason === 'contract' ? +prof.amt : 0;
  const askEo = c && (prof.ask === 'eo' || prof.ask === 'both');
  const askCy = c && (prof.ask === 'cyber' || prof.ask === 'both');
  const askGl = c && prof.ask === 'gl';
  if (p.id === 'cyber') {
    const dataExp = Math.round(Math.min(rec * 6.5, 6e6) / 10000) * 10000;
    if (askCy) out.push({title: `Your customer asks for ${short(c)} of cyber cover`, exposure: dataExp, contract: true});
    else if (!prof.has.cyber) out.push({title: 'No cyber coverage for your customer data', exposure: dataExp});
    else if (rec >= 50000 && POLICY_FILES.cyber.limit < 1e6)
      out.push({title: `Your ${short(POLICY_FILES.cyber.limit)} cyber limit is low for your data`, exposure: Math.round(dataExp * 0.9 / 10000) * 10000});
    const eoExp = Math.round(+prof.rev * 1e6 * 0.12 / 10000) * 10000;
    if (askEo) out.push({title: prof.has.eo ? `Check your Tech E&O reaches the ${short(c)} your customer asks for` : `Your customer asks for ${short(c)} of Tech E&O`, exposure: eoExp, contract: true});
    else if (!prof.has.eo) out.push({title: 'No tech errors & omissions', exposure: eoExp});
  } else if (p.id === 'epl' && !prof.has.epl && prof.emp >= 5) {
    out.push({title: 'No employment practices coverage', exposure: Math.round(prof.emp * 6400 / 1000) * 1000});
  } else if (p.id === 'gl') {
    if (askGl) out.push({title: prof.has.gl ? `Check your general liability reaches the ${short(Math.min(c, 2e6))} your customer asks for` : `Your customer asks for ${short(Math.min(c, 2e6))} of general liability`, exposure: 300000, contract: true});
    else if (!prof.has.gl) out.push(prof.office === 'lease' ? {title: 'No general liability: most office leases require it', exposure: 300000} : {title: 'No general liability for client meetings and events', exposure: 150000});
  } else if (p.id === 'wc' && !prof.has.wc) {
    out.push({title: 'No workers’ comp: most states require it once you hire', exposure: Math.round(prof.emp * 9000 / 1000) * 1000, legal: true});
  } else if (p.id === 'do' && prof.fund !== 'none' && !prof.has.do) {
    out.push({title: 'No D&O: investors usually require it after a raise', exposure: prof.fund === 'series' ? 2_000_000 : 1_000_000});
  }
  return out;
}

function applyProfileToProducts(products: Product[], prof: Profile): Product[] {
  const copy = products.map(p => ({...p, mustHaves: p.mustHaves.map(m => ({...m})), quotes: p.quotes.map(q => ({...q, f: {...q.f}}))}));
  const cy = copy[0];
  const ep = copy[1];
  const gl = copy[2];
  const wc = copy[3];
  const dn = copy[4];
  const rec = +prof.rec;
  const c = prof.reason === 'contract' ? +prof.amt : 0;
  cy.defaultLimit = c ? c : rec < 50000 ? 500000 : rec < 250000 ? 1000000 : rec < 1e6 ? 2000000 : 3000000;
  const mEo = cy.mustHaves.find(m => m.key === 'eo')!;
  mEo.rec = !prof.has.eo || (c > 0 && (prof.ask === 'eo' || prof.ask === 'both'));
  cy.factor = Math.pow(+prof.rev / 3, 0.35) * Math.pow(rec / 140000, 0.12);
  ep.defaultLimit = prof.emp < 15 ? 250000 : prof.emp < 50 ? 500000 : 1_000_000;
  ep.factor = Math.pow(prof.emp / 22, 0.65);
  gl.defaultLimit = c && prof.ask === 'gl' && c >= 2e6 ? 2_000_000 : 1_000_000;
  gl.mustHaves.find(m => m.key === 'bop')!.rec = prof.office === 'lease';
  gl.mustHaves.find(m => m.key === 'ai')!.rec = prof.office !== 'remote' || prof.ask === 'gl';
  gl.factor = Math.pow(prof.emp / 22, 0.3) * (prof.office === 'remote' ? 0.8 : 1);
  wc.factor = Math.pow(prof.emp / 22, 0.95) * Math.pow(+prof.rev / 3, 0.1);
  wc.mustHaves.find(m => m.key === 'remote')!.rec = prof.office !== 'lease';
  dn.defaultLimit = prof.fund === 'series' ? 2_000_000 : 1_000_000;
  dn.factor = Math.pow(+prof.rev / 3, 0.3) * (prof.fund === 'series' ? 1.4 : prof.fund === 'none' ? 0.85 : 1);
  [ep, wc].forEach(pr => {
    const st = pr.mustHaves.find(m => m.key === 'states')!;
    st.label = prof.states.length > 1 ? `Covers staff in all ${prof.states.length} states` : `Covers staff in ${prof.states[0]}`;
    st.hint = prof.states.join(', ');
    st.rec = prof.states.length > 1;
    pr.quotes.forEach(q => {
      if (!q.onlyStates) return;
      const outStates = prof.states.filter(x => !q.onlyStates!.includes(x));
      q.f.states = outStates.length ? 0 : 1;
      q.cav = outStates.length
        ? `Writes only ${q.onlyStates.join(' and ')}, so staff in ${outStates.join(', ')} aren’t covered.`
        : `Writes only ${q.onlyStates.join(' and ')}, which matches where your staff work.`;
    });
  });
  return copy;
}

function priceFor(p: Product, q: Quote, limit: number, ded: number) {
  const lf = Math.pow(limit / p.refLimit, 0.62);
  const df = Math.pow(p.refDeductible / Math.max(ded, 500), 0.12);
  return Math.round(q.base * lf * df * (p.factor || 1) / 10) * 10;
}

interface Need {limit: number; ded: number; must: string[]}
interface Ranked {
  q: Quote;
  price: number;
  monthly: number | null;
  met: string[];
  missing: string[];
  blocked: string | null;
  fits: boolean;
  score: number;
}
function rankProduct(p: Product, n: Need, sort: 'match' | 'price' | 'claims'): Ranked[] {
  const list: Ranked[] = p.quotes.map(q => {
    const met = n.must.filter(k => q.f[k]);
    const missing = n.must.filter(k => !q.f[k]);
    const price = priceFor(p, q, n.limit, n.ded);
    const blocked = q.maxLimit < n.limit
      ? `Doesn’t offer a ${short(n.limit)} limit (max ${short(q.maxLimit)})`
      : !q.deds.includes(n.ded)
      ? `Doesn’t offer a ${short(n.ded)} deductible`
      : null;
    return {q, price, monthly: q.f.monthly ? Math.round(price * 1.04 / 12) : null, met, missing, blocked, fits: !missing.length && !blocked, score: 0};
  });
  const live = list.filter(r => !r.blocked);
  const minP = Math.min(...live.map(r => r.price));
  const minC = Math.min(...live.map(r => r.q.claims));
  list.forEach(r => {
    r.score = r.blocked ? 0 : Math.round(
      W.must * (n.must.length ? r.met.length / n.must.length : 1) +
      W.price * (minP / r.price) +
      W.claims * (minC / r.q.claims) +
      W.rating * (RATING_W[r.q.rating] || 0.6),
    );
  });
  return list.sort((a, b) => {
    const blocked = (a.blocked ? 1 : 0) - (b.blocked ? 1 : 0);
    if (blocked) return blocked;
    if (sort === 'price') return a.price - b.price;
    if (sort === 'claims') return a.q.claims - b.q.claims;
    return b.score - a.score || a.price - b.price;
  });
}

function labelForRank(list: Ranked[], r: Ranked, i: number, sort: string): string {
  const live = list.filter(x => !x.blocked);
  const cheapest = [...live].sort((a, b) => a.price - b.price)[0];
  const fastest = [...live].sort((a, b) => a.q.claims - b.q.claims)[0];
  if (i === 0) return sort === 'match' ? 'Recommended for you' : sort === 'price' ? 'Lowest price' : 'Fastest claims';
  if (r.blocked) return 'Not available as set';
  if (r === cheapest) return 'Lowest price';
  if (r === fastest) return 'Fastest claims';
  return i === 1 ? 'Runner-up' : 'Also a strong match';
}

/* ====================================================================== */
/* Small reusable UI pieces                                                */
/* ====================================================================== */

/** Small window for uploading a policy the app didn't find. Demo only: the file stays in the browser. */
function UploadPolicyDialog({policy, onClose, onAdd}: {policy: string | null; onClose: () => void; onAdd: (fileName: string) => void}) {
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (policy) {
      setFile(null);
      setError('');
      setOver(false);
    }
  }, [policy]);

  function pick(f: File | undefined) {
    if (!f) return;
    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf');
    if (!isPdf) {
      setFile(null);
      setError(`${f.name} isn’t a PDF. Choose the policy as a PDF file.`);
      return;
    }
    setError('');
    setFile(f);
  }

  return (
    <Dialog isOpen={!!policy} onOpenChange={o => !o && onClose()} width={420} purpose="form" aria-label={`Upload your ${policy ?? ''} policy`}>
      <div className="cv-up">
        <div className="cv-up-head">
          <div>
            <h2 className="h3">Upload your {policy} policy</h2>
            <p className="sub">ShieldWise reads it and adds it to your coverage. Declarations pages work best.</p>
          </div>
          <button type="button" className="round" aria-label="Close" onClick={onClose}>
            <XIcon size={16} aria-hidden="true" />
          </button>
        </div>

        <div
          className={'drop cv-up-drop' + (over ? ' over' : '')}
          onDragOver={e => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={e => {
            e.preventDefault();
            setOver(false);
            pick(e.dataTransfer.files[0]);
          }}>
          <FileUp size={22} aria-hidden="true" />
          {file ? (
            <p className="cv-up-file"><FileText size={15} aria-hidden="true" /> <b>{file.name}</b></p>
          ) : (
            <p className="sub">Drop the PDF here, or</p>
          )}
          <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={e => pick(e.target.files?.[0])} />
          <button type="button" className="btn sm" onClick={() => input.current?.click()}>
            {file ? 'Choose a different file' : 'Choose a PDF'}
          </button>
        </div>
        {error && <p className="cv-up-err" role="alert">{error}</p>}

        <div className="cv-up-foot">
          <button type="button" className="link" onClick={onClose}>Cancel</button>
          <button type="button" className="btn blue sm" disabled={!file} onClick={() => file && onAdd(file.name)}>
            Add policy
          </button>
        </div>
        <p className="fine">Demo: the file stays in your browser.</p>
      </div>
    </Dialog>
  );
}

function Mono({q, size = 44}: {q: Quote; size?: number}) {
  return (
    <span className="cv-mono" style={{background: toneFor(q.id), width: size, height: size, fontSize: Math.round(size * 0.4)}} aria-hidden="true">
      {initials(q.carrier)}
    </span>
  );
}
function ScoreRing({v, big = false}: {v: number; big?: boolean}) {
  const size = big ? 76 : 54;
  const st = big ? 7 : 6;
  const r = (size - st) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={`cv-score${big ? ' cv-big' : ''}`} role="img" aria-label={`${v}% match`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={st} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--blue)" strokeWidth={st} strokeLinecap="round"
          strokeDasharray={`${(c * v) / 100} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      </svg>
      <span className="cv-v" aria-hidden="true">
        <b className="num">{v}%</b>
        <small>match</small>
      </span>
    </div>
  );
}
function Meta({r}: {r: Ranked}) {
  return (
    <p className="cv-meta">
      <span className="cv-rating"><BadgeCheck size={15} /> {r.q.rating}</span>
      <span aria-hidden="true">·</span>
      <span>~{r.q.claims}-day claims</span>
      {r.q.current && <span className="pill">Your current insurer</span>}
    </p>
  );
}
function Musts({p, r, n}: {p: Product; r: Ranked; n: Need}) {
  if (!n.must.length) return null;
  return (
    <ul className="cv-musts" aria-label="Must-haves">
      {n.must.map(k => {
        const m = p.mustHaves.find(x => x.key === k)!;
        const ok = r.q.f[k];
        return (
          <li key={k} className={ok ? 'cv-ok' : 'cv-no'}>
            {ok ? <CheckIcon size={14} strokeWidth={2.8} /> : <XIcon size={14} strokeWidth={2.8} />}
            <span>{m.label}</span>
            <span className="cv-sr">{ok ? 'included' : 'missing'}</span>
          </li>
        );
      })}
    </ul>
  );
}

/* ====================================================================== */
/* Main page                                                               */
/* ====================================================================== */

export function Coverage() {
  const {persona} = useApp();

  // seed profile from Northwind-like persona
  const [prof, setProf] = useState<Profile>(() => ({
    name: persona.business.name,
    ind: 'B2B SaaS',
    emp: persona.business.employees,
    rev: '3',
    rec: '140000',
    states: ['NY', 'CA', 'TX', 'CO'],
    reason: 'check',
    ask: 'eo',
    amt: '2000000',
    want: 'cyber',
    fund: 'seed',
    office: 'lease',
    has: {gl: true, cyber: true, eo: false, epl: false, wc: true, do: false},
  }));

  const [pols, setPols] = useState<string[]>(['gl', 'wc', 'cyber']);
  const [step, setStep] = useState<'intake' | 'loading' | 'results'>('intake');
  const [pid, setPid] = useState<string>('cyber');
  const [sort, setSort] = useState<'match' | 'price' | 'claims'>('match');
  const [more, setMore] = useState(false);
  const [needs, setNeeds] = useState<Record<string, Need>>({});
  const [editOpen, setEditOpen] = useState(false);
  const [toast, setToast] = useState<string>('');
  const toastT = useRef<number | undefined>(undefined);
  const [uploadFor, setUploadFor] = useState<string | null>(null);

  // Products with profile applied
  const products = useMemo(() => applyProfileToProducts(PRODUCTS, prof), [prof]);
  const current = products.find(p => p.id === pid) || products[0];

  function needsOf(p: Product): Need {
    return needs[p.id] || {limit: p.defaultLimit, ded: p.defaultDeductible, must: p.mustHaves.filter(m => m.rec).map(m => m.key)};
  }
  function setNeedFor(p: Product, patch: Partial<Need>) {
    setNeeds(n => ({...n, [p.id]: {...needsOf(p), ...patch}}));
  }

  function showToast(msg: string) {
    setToast(msg);
    if (toastT.current) window.clearTimeout(toastT.current);
    toastT.current = window.setTimeout(() => setToast(''), 3200);
  }

  function submit() {
    setNeeds({});
    setMore(false);
    setSort('match');
    // pick an initial tab based on reason
    const tot = (x: Product) => gapsFor(x, prof).reduce((s, g) => s + g.exposure, 0);
    const first = products.find(x => gapsFor(x, prof).some(g => g.legal)) || [...products].sort((a, b) => tot(b) - tot(a))[0];
    const nextPid = prof.reason === 'contract' ? (prof.ask === 'gl' ? 'gl' : 'cyber') : prof.reason === 'specific' ? prof.want : first.id;
    setPid(nextPid);
    setStep('loading');
    window.scrollTo({top: 0});
    window.setTimeout(() => setStep('results'), 1400);
  }

  const NINS = new Set(PRODUCTS.flatMap(x => x.quotes.map(q => q.carrier))).size;

  if (step === 'loading') {
    return (
      <>
        <header className="cv-cov-hello">
          <span className="cv-proto"><SparklesIcon size={13} /> Prototype · sample quotes</span>
          <h1>Compare coverage</h1>
          <p>Checking {NINS} insurers against {prof.name}…</p>
        </header>
        <section className="card cv-loading">
          <div className="cv-spinner" aria-hidden="true" />
          <div className="cv-load-main">
            <p className="h3">Matching quotes to your needs…</p>
            <div className="cv-load-row" aria-hidden="true">
              {[...new Map(PRODUCTS.flatMap(x => x.quotes).map(q => [q.carrier, q])).values()].map(q => (
                <Mono key={q.carrier} q={q} size={34} />
              ))}
            </div>
          </div>
        </section>
      </>
    );
  }

  if (step === 'results') {
    return (
      <ResultsView
        products={products}
        current={current}
        prof={prof}
        pid={pid}
        setPid={p => {setPid(p); setMore(false);}}
        needsOf={needsOf}
        setNeedFor={setNeedFor}
        sort={sort}
        setSort={setSort}
        more={more}
        setMore={setMore}
        onEdit={() => setStep('intake')}
        onGet={q => showToast(`In the app, this opens the request flow for ${q.carrier}’s quote.`)}
        toast={toast}
        nins={NINS}
      />
    );
  }

  // Intake step
  return (
    <>
      <header className="cv-cov-hello">
        <span className="cv-proto"><SparklesIcon size={13} /> Prototype · sample quotes</span>
        <h1>Compare coverage</h1>
        <p>Your profile and policies are already on file. Tell us why you’re here and we’ll check {NINS} insurers and rank their quotes, best match first.</p>
        <ol className="cv-steps" aria-label="Progress">
          <li className="cv-on"><span className="cv-dot">1</span>Your business</li>
          <li className="cv-bar" aria-hidden="true" />
          <li><span className="cv-dot">2</span>Your ranked quotes</li>
        </ol>
      </header>

      <form
        className="card cv-intake"
        onSubmit={e => {e.preventDefault(); submit();}}>
        <div>
          <h2 className="h3">One question, then your quotes</h2>
          <p className="sub">We already know your business and your policies, so you only need to tell us why you’re here.</p>
        </div>

        <fieldset className="cv-field cv-wide">
          <legend>What brings you here today?</legend>
          <div className="cv-reasons">
            {REASONS.map(([v, t, d]) => (
              <label key={v} className="cv-reason">
                <input type="radio" name="rs" value={v} checked={prof.reason === v} onChange={() => setProf({...prof, reason: v})} />
                <span><b>{t}</b><small>{d}</small></span>
              </label>
            ))}
          </div>
          {prof.reason === 'contract' && (
            <div className="cv-subq">
              <div>
                <b>What did they ask for?</b>
                <div className="cv-pills">
                  {ASKS.map(([v, l]) => (
                    <label key={v}>
                      <input type="radio" name="ask" value={v} checked={prof.ask === v} onChange={() => setProf({...prof, ask: v})} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </div>
              <div>
                <b>How much?</b>
                <div className="cv-pills">
                  {AMTS.map(([v, l]) => (
                    <label key={v}>
                      <input type="radio" name="amt" value={v} checked={prof.amt === v} onChange={() => setProf({...prof, amt: v})} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          {prof.reason === 'specific' && (
            <div className="cv-subq">
              <div>
                <b>Which policy?</b>
                <div className="cv-pills">
                  {WANTS.map(([v, l]) => (
                    <label key={v}>
                      <input type="radio" name="want" value={v} checked={prof.want === v} onChange={() => setProf({...prof, want: v})} />
                      <span>{l}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}
          {prof.reason === 'check' && (
            <p className="cv-subq sub" style={{display: 'block'}}>We’ll look for gaps in what you have and tell you what to buy first.</p>
          )}
        </fieldset>

        <section className="cv-onfile">
          <div className="cv-onfile-head">
            <span className="cv-pol-ic"><HomeIcon size={16} /></span>
            <div>
              <span className="cv-onfile-title">Your business, from your profile</span>
              <small>Last updated when you signed up</small>
            </div>
            <button type="button" className="cv-btn-chip" onClick={() => setEditOpen(o => !o)}>
              {editOpen ? 'Done' : 'Something changed?'}
            </button>
          </div>
          <ul className="cv-of-chips">
            {[prof.name, prof.ind, `${prof.emp} staff`, REV[prof.rev], FUND[prof.fund], OFFICE[prof.office], REC[prof.rec], `Staff in ${prof.states.join(', ')}`].map((x, i) => (
              <li key={i} className={i === 0 ? 'cv-name' : ''}>{x}</li>
            ))}
          </ul>
          {editOpen && (
            <div className="cv-of-fields">
              <div className="cv-fgrid">
                <label className="cv-field"><span className="cv-flabel">Business name</span><input type="text" value={prof.name} onChange={e => setProf({...prof, name: e.target.value})} /></label>
                <label className="cv-field"><span className="cv-flabel">What you do</span>
                  <select value={prof.ind} onChange={e => setProf({...prof, ind: e.target.value})}>
                    <option>B2B SaaS</option><option>Software or IT services</option><option>Digital agency</option><option>Fintech or data platform</option>
                  </select>
                </label>
                <label className="cv-field"><span className="cv-flabel">Employees</span><input type="number" min={1} max={250} value={prof.emp} onChange={e => setProf({...prof, emp: +e.target.value || 1})} /></label>
                <label className="cv-field"><span className="cv-flabel">Annual revenue</span>
                  <select value={prof.rev} onChange={e => setProf({...prof, rev: e.target.value})}>
                    {Object.entries(REV).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="cv-field"><span className="cv-flabel">Outside funding</span>
                  <select value={prof.fund} onChange={e => setProf({...prof, fund: e.target.value})}>
                    {Object.entries(FUND).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="cv-field"><span className="cv-flabel">Where you work</span>
                  <select value={prof.office} onChange={e => setProf({...prof, office: e.target.value})}>
                    {Object.entries(OFFICE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
                <label className="cv-field cv-wide"><span className="cv-flabel">Customer records you store</span>
                  <select value={prof.rec} onChange={e => setProf({...prof, rec: e.target.value})}>
                    {Object.entries(REC).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </label>
              </div>
              <fieldset className="cv-field cv-wide">
                <legend>States where your staff work</legend>
                <div className="cv-pills">
                  {STATES.map(s => (
                    <label key={s}>
                      <input type="checkbox" checked={prof.states.includes(s)} onChange={e => setProf({...prof, states: e.target.checked ? [...prof.states, s] : prof.states.filter(x => x !== s)})} />
                      <span>{s}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          )}
        </section>

        <section className="cv-field cv-wide">
          <div className="cv-cov-head">
            <span className="cv-cov-h">Your current coverage</span>
            <small>Read from the policies you uploaded. Nothing to fill in.</small>
          </div>
          <div className="cv-cov">
            {HAS.filter(([k]) => pols.includes(k)).map(([k]) => {
              const f = POLICY_FILES[k];
              return (
                <div key={k} className="cv-pol">
                  <span className="cv-pol-ic"><FileText size={16} /></span>
                  <span className="cv-pol-main">
                    <b>{f.name}</b>
                    <small>{f.carrier} · {short(f.limit)} limit · renews {f.renews}{f.note ? ' · ' + f.note : ''}</small>
                  </span>
                  <button type="button" className="cv-pol-x" onClick={() => {setPols(ps => ps.filter(x => x !== k)); showToast('Removed. ShieldWise will treat it as lapsed.');}} aria-label={`Remove ${f.name}`}>
                    <XIcon size={14} />
                  </button>
                </div>
              );
            })}
            {HAS.filter(([k]) => !pols.includes(k)).map(([k, l]) => (
              <div key={k} className="cv-pol cv-none">
                <span className="cv-pol-main"><b>{l}</b><small>Not found in your documents</small></span>
                <button type="button" className="cv-link" onClick={() => setUploadFor(k)}>
                  I have this
                </button>
              </div>
            ))}
          </div>
        </section>

        <div className="cv-intake-foot">
          <button className="btn blue" type="submit">
            Compare quotes <ArrowRight size={16} />
          </button>
        </div>
      </form>

      <UploadPolicyDialog
        policy={uploadFor ? HAS.find(([k]) => k === uploadFor)?.[1] ?? null : null}
        onClose={() => setUploadFor(null)}
        onAdd={fileName => {
          const k = uploadFor;
          if (!k) return;
          setPols(ps => (ps.includes(k) ? ps : [...ps, k]));
          setUploadFor(null);
          showToast(`Added ${fileName}. ShieldWise will read it and fill in the details.`);
        }}
      />

      {toast && <div className="cv-toast" role="status">{toast}</div>}
    </>
  );
}

/* ====================================================================== */
/* Results view                                                            */
/* ====================================================================== */

interface ResultsProps {
  products: Product[];
  current: Product;
  prof: Profile;
  pid: string;
  setPid: (p: string) => void;
  needsOf: (p: Product) => Need;
  setNeedFor: (p: Product, patch: Partial<Need>) => void;
  sort: 'match' | 'price' | 'claims';
  setSort: (s: 'match' | 'price' | 'claims') => void;
  more: boolean;
  setMore: (v: boolean) => void;
  onEdit: () => void;
  onGet: (q: Quote) => void;
  toast: string;
  nins: number;
}

function ResultsView(props: ResultsProps) {
  const {products, current, prof, pid, setPid, needsOf, setNeedFor, sort, setSort, more, setMore, onEdit, onGet, toast, nins} = props;
  const n = needsOf(current);
  const list = useMemo(() => rankProduct(current, n, sort), [current, n, sort]);
  const [a, b, c, ...rest] = list;
  const fits = list.filter(r => r.fits).length;

  // Gap summary across all products
  const allGaps: Gap[] = useMemo(
    () => products.flatMap(x => gapsFor(x, prof).map(g => ({...g, pid: x.id, pname: x.name})))
      .sort((a, b) =>
        ((b.contract ? 1 : 0) - (a.contract ? 1 : 0)) ||
        ((b.legal ? 1 : 0) - (a.legal ? 1 : 0)) ||
        b.exposure - a.exposure,
      ),
    [products, prof],
  );
  const covered = HAS.filter(([k]) => prof.has[k]).map(([, l]) => l);

  let head: string;
  let body: string;
  if (prof.reason === 'contract') {
    const lim = prof.ask === 'gl' ? Math.min(+prof.amt, 2e6) : +prof.amt;
    const askLabel = {eo: 'Tech E&O', cyber: 'cyber cover', both: 'cyber and Tech E&O', gl: 'general liability'}[prof.ask] || 'coverage';
    head = `Your customer asked for ${short(lim)} of ${askLabel}`;
    body = `Every quote below is set to a ${short(lim)} limit. #1 is the best match that meets the ask.`;
  } else if (prof.reason === 'specific') {
    const w = products.find(x => x.id === prof.want)!;
    head = `Quotes for ${w.name}, ranked for you`;
    body = 'We also checked the rest of your answers, so you’ll see anything else worth a look.';
  } else {
    const byP = products.map(x => ({x, t: gapsFor(x, prof).reduce((s, g) => s + g.exposure, 0)})).filter(o => o.t).sort((a, b) => b.t - a.t);
    const legal = allGaps.find(g => g.legal);
    head = allGaps.length ? `We found ${allGaps.length} gap${allGaps.length > 1 ? 's' : ''} in your coverage` : 'No gaps found in your coverage';
    body = legal
      ? `Start with workers’ comp: it’s required by law. After that, ${byP.filter(o => o.x.id !== 'wc')[0]?.x.name ?? 'you’re in good shape.'} closes the most risk.`
      : byP.length
        ? `Start with ${byP[0].x.name}: it closes the most risk (${short(byP[0].t)}).`
        : 'Your answers don’t show anything missing. You can still compare prices below.';
  }

  const tone = (l: string) => l === 'Lowest price' ? 'var(--sage)' : l === 'Fastest claims' ? 'var(--peri)' : 'var(--inner)';

  function why(r: Ranked): string[] {
    const out: string[] = [];
    if (n.must.length) out.push(r.missing.length ? `Meets ${r.met.length} of your ${n.must.length} must-haves` : n.must.length === 1 ? 'Meets your must-have' : `Meets all ${n.must.length} of your must-haves`);
    const gs = gapsFor(current, prof);
    if (gs.length && !r.missing.length) out.push(`Closes ${gs.length > 1 ? 'both gaps' : 'the gap'} (${short(gs.reduce((t, g) => t + g.exposure, 0))} at risk)`);
    out.push(`${r.q.rating}-rated insurer, pays claims in about ${r.q.claims} days`);
    if (r.monthly) out.push(`Can pay monthly: ${money(r.monthly)}/mo`);
    return out;
  }

  function vs(r: Ranked) {
    const d = r.price - a.price;
    const parts: string[] = [d === 0 ? 'Same price as #1' : d < 0 ? `${money(-d)}/yr less than #1` : `${money(d)}/yr more than #1`];
    const lacks = r.missing.map(k => current.mustHaves.find(m => m.key === k)!.label.toLowerCase());
    if (lacks.length) parts.push('missing: ' + lacks.join(', '));
    else if (r.q.claims < a.q.claims) parts.push('faster claims');
    return parts.join(' · ');
  }

  function tabNote(p: Product): string {
    const risk = gapsFor(p, prof).reduce((s, g) => s + g.exposure, 0);
    if (prof.reason === 'specific' && prof.want === p.id) return 'You asked for this';
    if (prof.reason === 'contract' && p.id === (prof.ask === 'gl' ? 'gl' : 'cyber')) return 'Meets your customer’s ask';
    if (gapsFor(p, prof).some(g => g.legal)) return 'Required by law';
    return risk ? `Closes ${short(risk)} of gaps` : 'Optional for you';
  }

  return (
    <>
      <header className="cv-cov-hello">
        <span className="cv-proto"><SparklesIcon size={13} /> Prototype · sample quotes</span>
        <h1>Compare coverage</h1>
        <p>We checked {nins} insurers against {prof.name} and ranked their quotes. Your best match is first, then the next two.</p>
        <ol className="cv-steps" aria-label="Progress">
          <li className="cv-done"><span className="cv-dot">1</span>Your business</li>
          <li className="cv-bar" aria-hidden="true" />
          <li className="cv-on"><span className="cv-dot">2</span>Your ranked quotes</li>
        </ol>
      </header>

      {/* Profile strip */}
      <section className="card cv-profile">
        <span className="cv-lbl">Quoting for</span>
        <b>{prof.name}</b>
        <ul>
          {[prof.ind, `${prof.emp} staff`, REV[prof.rev], REC[prof.rec], FUND[prof.fund], OFFICE[prof.office], `Staff in ${prof.states.join(', ')}`].map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
        <button className="cv-link" type="button" onClick={onEdit}>Edit details</button>
      </section>

      {/* Summary */}
      <section className="card cv-summary">
        <div className="cv-sum-head">
          <span className="cv-sum-ic">
            {prof.reason === 'check' ? <SearchIcon size={20} /> : prof.reason === 'contract' ? <FileText size={20} /> : <Target size={20} />}
          </span>
          <div>
            <h2 className="h3">{head}</h2>
            <p className="sub">{body}</p>
          </div>
        </div>
        {allGaps.length > 0 && (
          <ul className="cv-sum-gaps">
            {allGaps.map((g, i) => (
              <li key={i}>
                <button type="button" className={`cv-sum-gap${g.pid === pid ? ' cv-on' : ''}`} onClick={() => setPid(g.pid!)}>
                  <i aria-hidden="true" />
                  <span>{g.title}<small>{g.pname}</small></span>
                  <em className="num">{g.contract ? 'Needed for the deal' : g.legal ? 'Required by law' : short(g.exposure) + ' at risk'}</em>
                </button>
              </li>
            ))}
          </ul>
        )}
        {covered.length > 0 && (
          <p className="cv-sum-ok"><CheckIcon size={14} strokeWidth={2.6} /> Already covered: {covered.join(', ')}</p>
        )}
      </section>

      {/* Tabs */}
      <div className="cv-tabs" role="tablist" aria-label="Type of coverage">
        {products.map(p => (
          <button
            key={p.id}
            className={`cv-tab${p.id === pid ? ' cv-on' : ''}`}
            role="tab"
            aria-selected={p.id === pid}
            type="button"
            onClick={() => setPid(p.id)}>
            <span className="cv-chip" style={{background: p.tone}}>{iconFor(p.icon)}</span>
            <span>
              <b>{p.name}</b>
              <small>{tabNote(p)} · {p.quotes.length} quotes</small>
            </span>
          </button>
        ))}
      </div>

      {/* Layout */}
      <div className="cv-cov-layout">
        <aside className="card cv-filters" aria-label="Your needs">
          <div>
            <h2 className="h3">Your needs</h2>
            <p className="sub">Filled in from your gaps. Change anything and the ranking updates.</p>
          </div>
          <fieldset>
            <legend>Limit</legend>
            <small>The most it pays in a year</small>
            <div className="cv-opts">
              {current.limits.map(l => (
                <button key={l} type="button" className="cv-opt" aria-pressed={n.limit === l} onClick={() => setNeedFor(current, {limit: l})}>
                  {short(l)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Deductible</legend>
            <small>What you pay first on a claim</small>
            <div className="cv-opts">
              {current.deductibles.map(d => (
                <button key={d} type="button" className="cv-opt" aria-pressed={n.ded === d} onClick={() => setNeedFor(current, {ded: d})}>
                  {dedLabel(d)}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Must-haves</legend>
            <small>Quotes missing these rank lower</small>
            {current.mustHaves.map(m => (
              <label key={m.key} className="cv-must">
                <input
                  type="checkbox"
                  checked={n.must.includes(m.key)}
                  onChange={e => setNeedFor(current, {must: e.target.checked ? [...n.must, m.key] : n.must.filter(x => x !== m.key)})}
                />
                <span>{m.label}</span>
                <small>{m.hint}</small>
                {m.rec && <span className="pill pastel">Closes a gap</span>}
              </label>
            ))}
          </fieldset>
          {gapsFor(current, prof).length > 0 ? (
            <div className="cv-gaps">
              <b>This coverage closes</b>
              {gapsFor(current, prof).map((g, i) => (
                <span key={i}>
                  <i aria-hidden="true" />
                  {g.title}
                  <em className="num">{short(g.exposure)}</em>
                </span>
              ))}
            </div>
          ) : (
            <div className="cv-gaps">
              <b>No gap found here</b>
              <span>Your answers don’t show a gap for this coverage, so it’s optional.</span>
            </div>
          )}
        </aside>

        <section className="cv-results">
          <div className="cv-rhead">
            <div>
              <h2>{current.name}: {list.length} quotes</h2>
              <p className="sub">{fits} meet all your must-haves · {short(n.limit)} limit · {n.ded ? short(n.ded) + ' deductible' : 'no deductible'}</p>
            </div>
            <div className="cv-seg" role="group" aria-label="Sort by">
              {([['match', 'Best match'], ['price', 'Lowest price'], ['claims', 'Fastest claims']] as const).map(([k, l]) => (
                <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)}>{l}</button>
              ))}
            </div>
          </div>

          {/* Hero #1 */}
          {a && (
            <article className="cv-top">
              <div className="cv-ribbon">
                <Trophy size={16} /> <b>#1</b> {labelForRank(list, a, 0, sort)}
                <span className="cv-ill">Illustrative quote</span>
              </div>
              <div className="cv-top-body">
                <div className="cv-top-main">
                  <div className="cv-who">
                    <Mono q={a.q} size={56} />
                    <div style={{flex: 1}}>
                      <h3 className="cv-carrier">{a.q.carrier}</h3>
                      <Meta r={a} />
                    </div>
                    <ScoreRing v={a.score} big />
                  </div>
                  <dl className="cv-glance">
                    <div><dt>Limit</dt><dd className="num">{short(n.limit)}</dd></div>
                    <div><dt>Deductible</dt><dd className="num">{dedLabel(n.ded)}</dd></div>
                    <div><dt>Claims paid in</dt><dd className="num">~{a.q.claims} days</dd></div>
                    <div><dt>Starts</dt><dd>{a.q.bind ? `in ${a.q.bind} days` : 'Today'}</dd></div>
                  </dl>
                  <div>
                    <p className="cv-why-h"><SparklesIcon size={15} /> Why it’s first for you</p>
                    <ul className="cv-why">
                      {why(a).map((t, i) => (
                        <li key={i}><CheckIcon size={15} strokeWidth={2.6} /><span>{t}</span></li>
                      ))}
                    </ul>
                  </div>
                  <Musts p={current} r={a} n={n} />
                  <p className="cv-hl">{a.q.hl}{a.q.cav && <em> {a.q.cav}</em>}</p>
                </div>
                <div className="cv-pricebox">
                  <div className="cv-price num">{money(a.price)}<small>/yr</small></div>
                  <small>{a.monthly ? `or ${money(a.monthly)}/mo` : 'Annual payment only'}</small>
                  <button className="btn blue" type="button" onClick={() => onGet(a.q)}>Get this quote <ArrowRight size={16} /></button>
                  <small>{a.q.bind ? `Can start in ${a.q.bind} business days` : 'Can start today'}</small>
                </div>
              </div>
            </article>
          )}

          {/* Runners #2 and #3 */}
          <div className="cv-runners">
            {[b, c].filter(Boolean).map((r, i) => (
              <article key={r.q.id} className={`cv-runner${r.blocked ? ' cv-blocked' : ''}`}>
                <div className="cv-rh">
                  <span className="cv-rank num">#{i + 2}</span>
                  <span className="pill pastel" style={{background: tone(labelForRank(list, r, i + 1, sort))}}>
                    {labelForRank(list, r, i + 1, sort)}
                  </span>
                  {!r.blocked && <ScoreRing v={r.score} />}
                </div>
                <span className="cv-ill2">Illustrative quote</span>
                <div className="cv-who">
                  <Mono q={r.q} />
                  <div style={{flex: 1}}>
                    <h3 className="cv-carrier cv-sm">{r.q.carrier}</h3>
                    <Meta r={r} />
                  </div>
                </div>
                {r.blocked ? (
                  <p className="cv-hl"><em>{r.blocked}</em></p>
                ) : (
                  <>
                    <div className="cv-price cv-sm num">{money(r.price)}<small>/yr</small></div>
                    <p className="cv-vs">{vs(r)}</p>
                    <Musts p={current} r={r} n={n} />
                  </>
                )}
                {!r.blocked && (
                  <button className="btn cv-sm ghost" type="button" onClick={() => onGet(r.q)}>
                    Choose this one <ArrowRight size={15} />
                  </button>
                )}
              </article>
            ))}
          </div>

          {/* Compare table */}
          <CompareTable p={current} n={n} top={[a, b, c].filter((r): r is Ranked => Boolean(r) && !r.blocked)} />

          {/* More quotes */}
          {rest.length > 0 && (
            <>
              <button className="cv-more-t" type="button" onClick={() => setMore(!more)}>
                {more ? 'Hide' : 'Show'} {rest.length} more {rest.length === 1 ? 'quote' : 'quotes'} <ChevronDown size={16} style={{transform: more ? 'rotate(180deg)' : 'none'}} />
              </button>
              {more && (
                <ol className="cv-rows">
                  {rest.map((r, i) => {
                    const lacks = r.missing.map(k => current.mustHaves.find(m => m.key === k)!.label);
                    return (
                      <li key={r.q.id} className={`cv-row${r.blocked ? ' cv-blocked' : ''}`}>
                        <span className="cv-rank num">#{i + 4}</span>
                        <Mono q={r.q} size={36} />
                        <span>
                          <b>{r.q.carrier}</b>
                          <small>{r.blocked || (lacks.length ? 'Missing: ' + lacks.join(', ') : 'Meets all must-haves')}</small>
                        </span>
                        <span className="cv-s">{r.blocked ? '—' : r.score + '%'}</span>
                        <span className="cv-p">{r.blocked ? 'Not available' : money(r.price) + '/yr'}</span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </>
          )}

          <p className="cv-method">
            Ranked by match score: must-haves 45%, insurer strength 25%, price 20%, claims speed 10%.
            No insurer pays for placement. Insurer names and prices are illustrative.
          </p>
        </section>
      </div>

      {toast && <div className="cv-toast" role="status">{toast}</div>}
    </>
  );
}

function CompareTable({p, n, top}: {p: Product; n: Need; top: Ranked[]}) {
  if (top.length < 2) return null;
  const yes = (ok: 0 | 1) => ok ? <span className="cv-yes"><CheckIcon size={15} strokeWidth={2.6} /> Yes</span> : <span className="cv-nope">No</span>;
  const rows: [string, (r: Ranked) => React.ReactNode][] = [
    ['Price per year', r => <b className="num">{money(r.price)}</b>],
    ['Monthly option', r => r.monthly ? <span className="num">{money(r.monthly)}/mo</span> : <span className="cv-nope">Annual only</span>],
    ['Match', r => <span className="num">{r.score}%</span>],
    ['Insurer strength', r => r.q.rating],
    ['Claims paid in', r => <span className="num">~{r.q.claims} days</span>],
    ['Highest limit offered', r => <span className="num">{short(r.q.maxLimit)}</span>],
    ...p.mustHaves.map<[string, (r: Ranked) => React.ReactNode]>(m => [m.label + (n.must.includes(m.key) ? ' (must-have)' : ''), r => yes(r.q.f[m.key])]),
  ];
  return (
    <section className="cv-cmp">
      <h3 className="h3">Compare your top {top.length} side by side</h3>
      <div className="cv-cmp-wrap">
        <table>
          <thead>
            <tr>
              <th scope="col"><span className="cv-sr">Feature</span></th>
              {top.map((r, i) => (
                <th key={r.q.id} scope="col" className={i === 0 ? 'cv-best' : ''}>
                  <span className="cv-cmp-rank num">#{i + 1}</span>{r.q.carrier}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([l, f], i) => (
              <tr key={i}>
                <th scope="row">{l}</th>
                {top.map((r, j) => (
                  <td key={r.q.id} className={j === 0 ? 'cv-best' : ''}>{f(r)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

// Suppress unused-import warning for useEffect (kept for future use)
void useEffect;

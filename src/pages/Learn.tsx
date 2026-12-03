import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {Check, CheckCircle2, Clock, Lightbulb, Plus, Search, Sparkles, Upload} from 'lucide-react';
import {useApp} from '../state';
import {ShieldWise, buildSystemPromptExport, personalizeGuideFromImage, type GlossaryUpdate, type LearnUpdates} from '../components/ShieldWise';

/* ------------------------------------------------------------------ */
/* localStorage helpers                                                */
/* ------------------------------------------------------------------ */

const CHECKS_KEY = 'shieldwise:learn-checks:v1';

type Checks = Record<string, Record<number, boolean>>;

function loadChecks(): Checks {
  try {
    const raw = localStorage.getItem(CHECKS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}
function saveChecks(c: Checks) {
  try {
    localStorage.setItem(CHECKS_KEY, JSON.stringify(c));
  } catch {
    /* ignore */
  }
}

/* ------------------------------------------------------------------ */
/* Confetti                                                            */
/* ------------------------------------------------------------------ */

function confettiBurst(sourceEl: HTMLElement) {
  const rect = sourceEl.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colors = ['#3a4df7', '#f7dc6a', '#f3b6d3', '#c4e2b6', '#bac6f7', '#ef6b2c', '#dcc8f2'];
  for (let i = 0; i < 26; i++) {
    const p = document.createElement('div');
    const size = 5 + Math.random() * 5;
    p.style.cssText = `position:fixed;left:${cx}px;top:${cy}px;width:${size}px;height:${size}px;background:${colors[i % colors.length]};border-radius:${Math.random() > 0.5 ? '2px' : '50%'};pointer-events:none;z-index:99999;will-change:transform,opacity;`;
    document.body.appendChild(p);
    const angle = Math.random() * Math.PI * 2;
    const velocity = 90 + Math.random() * 80;
    const dx = Math.cos(angle) * velocity;
    const dy = Math.sin(angle) * velocity - 80;
    const rot = Math.random() * 720 - 360;
    const dur = 700 + Math.random() * 500;
    const anim = p.animate(
      [
        {transform: 'translate(0,0) rotate(0deg)', opacity: 1},
        {transform: `translate(${dx}px, ${dy + 240}px) rotate(${rot}deg)`, opacity: 0},
      ],
      {duration: dur, easing: 'cubic-bezier(.2,.8,.4,1)'},
    );
    anim.onfinish = () => p.remove();
  }
}

/* ------------------------------------------------------------------ */
/* Daily tips                                                          */
/* ------------------------------------------------------------------ */

const DAILY_TIPS: string[] = [
  'Most SaaS startups buy cyber insurance a year too late. Buy before you sign your first enterprise contract, not after.',
  'The scariest number in your policy is the sublimit, not the limit. A $1M policy with a $50K ransomware sublimit means $50K for ransomware.',
  'Claims-made coverage lapses the day you stop paying. That is why "tail coverage" exists for when you sell or shut down.',
  'Tech E&O is not optional for B2B SaaS. If your software gives bad outputs, your contracts are your biggest exposure.',
  'MFA on admin consoles can cut your cyber premium by 10 to 20 percent. Turn it on before your next renewal.',
  'Your deductible is what you pay BEFORE the insurer pays. Picking a higher deductible lowers your premium.',
  'If your cloud provider has an outage, your BI (business interruption) policy likely will not pay. You need "dependent business interruption" for that.',
  'Carriers love to see a written incident response plan. Even a one-page one lowers your premium.',
  'Read your exclusions first, limits second. What is NOT covered tells you more than the big number on the front page.',
  'Enterprise contracts often require you to name the customer as "additional insured." That is a free add-on — just ask your broker.',
];

function todaysTip(): string {
  const d = new Date();
  const doy = Math.floor((d.getTime() - new Date(d.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24));
  return DAILY_TIPS[doy % DAILY_TIPS.length];
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export function Learn() {
  const app = useApp();
  const {persona, policies} = app;
  const [params] = useSearchParams();
  const focus = params.get('term');

  const [q, setQ] = useState('');
  const [guideOverrides, setGuideOverrides] = useState<Record<string, string[]>>({});
  const [glossaryUpdates, setGlossaryUpdates] = useState<GlossaryUpdate[]>([]);
  const [updatedTerms, setUpdatedTerms] = useState<Set<string>>(new Set());
  const [checks, setChecks] = useState<Checks>(() => loadChecks());
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [personalizing, setPersonalizing] = useState<string | null>(null);
  const [tipOpen, setTipOpen] = useState(true);

  const tip = useMemo(() => todaysTip(), []);

  useEffect(() => saveChecks(checks), [checks]);

  const glossary = useMemo(() => {
    if (glossaryUpdates.length === 0) return persona.glossary;
    const map = new Map(persona.glossary.map(g => [g.term.toLowerCase(), g]));
    for (const u of glossaryUpdates) {
      map.set(u.term.toLowerCase(), {term: u.term, def: u.def, yours: u.yours});
    }
    return [...map.values()];
  }, [persona.glossary, glossaryUpdates]);

  const terms = glossary.filter(g => (g.term + ' ' + g.def).toLowerCase().includes(q.trim().toLowerCase()));

  useEffect(() => {
    if (focus) document.getElementById('t-' + focus)?.scrollIntoView({block: 'center'});
  }, [focus]);

  function applyUpdates(u: LearnUpdates) {
    if (u.guides) setGuideOverrides(prev => ({...prev, ...u.guides}));
    if (u.glossary && u.glossary.length) {
      setGlossaryUpdates(prev => {
        const map = new Map(prev.map(g => [g.term.toLowerCase(), g]));
        for (const g of u.glossary!) map.set(g.term.toLowerCase(), g);
        return [...map.values()];
      });
      setUpdatedTerms(prev => {
        const next = new Set(prev);
        for (const g of u.glossary!) next.add(g.term.toLowerCase());
        return next;
      });
    }
  }

  function toggleCheck(guideId: string, idx: number, el: HTMLElement) {
    setChecks(prev => {
      const cur = {...(prev[guideId] ?? {})};
      const wasChecked = Boolean(cur[idx]);
      if (wasChecked) delete cur[idx];
      else {
        cur[idx] = true;
        confettiBurst(el);
      }
      return {...prev, [guideId]: cur};
    });
  }

  const askAbout = useCallback((bullet: string) => {
    setPendingPrompt(`Tell me more about: ${bullet}`);
  }, []);

  const consumePrompt = useCallback(() => setPendingPrompt(null), []);

  return (
    <>
      <section className="hello">
        <div>
          <h1>Learn</h1>
          <p>Short guides for the coverage {persona.business.name} owns, and the terms on your policies.</p>
        </div>
      </section>

      <div className="grid">
        {tipOpen && (
          <article className="card tip-card s12" aria-label="Daily tip">
            <span className="tip-icon" aria-hidden="true">
              <Lightbulb size={18} />
            </span>
            <div>
              <strong>Today’s tip</strong>
              <p>{tip}</p>
            </div>
            <button type="button" className="tip-close" onClick={() => setTipOpen(false)} aria-label="Dismiss tip">
              ×
            </button>
          </article>
        )}

        <ShieldWise onLearnUpdates={applyUpdates} pendingPrompt={pendingPrompt} onPromptConsumed={consumePrompt} />

        {persona.guides.map(g => {
          const pol = policies.find(p => p.id === g.policy);
          const points = guideOverrides[g.id] ?? g.points;
          const updated = Boolean(guideOverrides[g.id]);
          const guideChecks = checks[g.id] ?? {};
          const doneCount = points.filter((_, i) => guideChecks[i]).length;
          const pct = Math.round((doneCount / points.length) * 100);
          const learned = doneCount === points.length;
          const isPersonalizing = personalizing === g.id;
          return (
            <article key={g.id} className={`card guide s4${learned ? ' learned' : ''}`}>
              <span className="guide-tab" style={{background: `var(--${g.tone})`}} aria-hidden="true" />
              <div className="guide-progress" aria-hidden="true">
                <div className="guide-progress-fill" style={{width: `${pct}%`, background: `var(--${g.tone})`}} />
              </div>
              <h2 className="h3" style={{marginTop: 6}}>{g.title}</h2>
              <p className="guide-meta">
                <Clock size={13} aria-hidden="true" />
                <span className={learned ? 'strike' : ''}>{g.minutes} min</span>
                {pol ? (
                  <>
                    {' · '}
                    <Link to={`/policies/${pol.id}`}>About your {pol.short}</Link>
                  </>
                ) : (
                  ' · Before you buy'
                )}
                {learned && (
                  <>
                    {' · '}
                    <span className="learned-badge">
                      <CheckCircle2 size={12} aria-hidden="true" /> Learned
                    </span>
                  </>
                )}
                {updated && (
                  <>
                    {' · '}
                    <span className="guide-updated">
                      <Sparkles size={12} aria-hidden="true" /> Updated by ShieldWise
                    </span>
                  </>
                )}
              </p>
              <ul className="checklist">
                {points.map((p, i) => {
                  const checked = Boolean(guideChecks[i]);
                  return (
                    <li key={p + i} className={checked ? 'done' : ''}>
                      <button
                        type="button"
                        className={`check-btn${checked ? ' checked' : ''}`}
                        onClick={e => toggleCheck(g.id, i, e.currentTarget)}
                        aria-pressed={checked}
                        aria-label={checked ? 'Unmark' : 'Mark as learned'}>
                        {checked && <Check size={12} strokeWidth={3} />}
                      </button>
                      <span className="bullet-text">{p}</span>
                      <button
                        type="button"
                        className="ask-chip"
                        onClick={() => askAbout(p)}
                        aria-label="Ask ShieldWise about this">
                        <Sparkles size={11} /> Ask
                      </button>
                    </li>
                  );
                })}
              </ul>
              <PersonalizeButton
                guide={g}
                points={points}
                isBusy={isPersonalizing}
                onStart={() => setPersonalizing(g.id)}
                onDone={(newPts, ok) => {
                  setPersonalizing(null);
                  if (ok && newPts.length) {
                    setGuideOverrides(prev => ({...prev, [g.id]: newPts}));
                  }
                }}
                getSystem={() =>
                  buildSystemPromptExport({
                    persona: app.persona,
                    value: app.value,
                    baseline: app.baseline,
                    policies: app.policies,
                    done: app.done,
                  })
                }
              />
            </article>
          );
        })}

        <section className="card s12" aria-labelledby="h-gl">
          <div className="head" style={{flexWrap: 'wrap'}}>
            <div>
              <h2 id="h-gl">Glossary</h2>
              <p className="sub">
                Highlighted notes show where a term shows up in your coverage.
                {updatedTerms.size > 0 && (
                  <>
                    {' '}
                    <span className="guide-updated">
                      <Sparkles size={12} aria-hidden="true" /> {updatedTerms.size} updated by ShieldWise
                    </span>
                  </>
                )}
              </p>
            </div>
            <label className="field" style={{minWidth: 260}}>
              <Search size={17} aria-hidden="true" />
              <input type="search" placeholder="Filter terms" value={q} onChange={e => setQ(e.target.value)} aria-label="Filter terms" />
            </label>
          </div>
          <div className="gloss" style={{columnGap: 32}}>
            {terms.map(g => {
              const wasUpdated = updatedTerms.has(g.term.toLowerCase());
              return (
                <details key={g.term} id={'t-' + g.term} open={focus === g.term || wasUpdated || undefined}>
                  <summary>
                    {g.term}
                    {wasUpdated && (
                      <Sparkles size={13} aria-hidden="true" style={{marginLeft: 8, color: 'var(--blue-ink)'}} />
                    )}
                    <Plus className="plus" size={20} aria-hidden="true" />
                  </summary>
                  <div className="body">
                    <p>{g.def}</p>
                    {g.yours && <p className="yours">For you: {g.yours}</p>}
                    <button type="button" className="ask-chip" onClick={() => askAbout(g.term)} style={{marginTop: 8}}>
                      <Sparkles size={11} /> Ask ShieldWise
                    </button>
                  </div>
                </details>
              );
            })}
            {terms.length === 0 && (
              <p className="sub" style={{padding: '16px 4px'}}>
                No terms match “{q}”. Try “limit” or “claims”.
              </p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Personalize button                                                  */
/* ------------------------------------------------------------------ */

interface PersonalizeProps {
  guide: {id: string; title: string};
  points: string[];
  isBusy: boolean;
  onStart: () => void;
  onDone: (newPoints: string[], ok: boolean) => void;
  getSystem: () => string;
}

function PersonalizeButton({guide, points, isBusy, onStart, onDone, getSystem}: PersonalizeProps) {
  const ref = useRef<HTMLInputElement | null>(null);
  return (
    <>
      <button
        type="button"
        className="personalize-btn"
        onClick={() => ref.current?.click()}
        disabled={isBusy}
        title="Upload a page of your policy and ShieldWise will rewrite these bullets for your actual coverage.">
        <Upload size={13} />
        {isBusy ? 'Personalizing…' : 'Personalize with my policy'}
      </button>
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async e => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          onStart();
          try {
            const next = await personalizeGuideFromImage(f, guide.title, points, getSystem());
            onDone(next, next.length > 0);
          } catch {
            onDone([], false);
          }
        }}
      />
    </>
  );
}

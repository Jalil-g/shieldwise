import {useEffect, useMemo, useState} from 'react';
import {Link, useSearchParams} from 'react-router-dom';
import {Clock, Plus, Search, Sparkles} from 'lucide-react';
import {useApp} from '../state';
import {ShieldWise, type GlossaryUpdate, type LearnUpdates} from '../components/ShieldWise';

export function Learn() {
  const {persona, policies} = useApp();
  const [params] = useSearchParams();
  const focus = params.get('term');
  const [q, setQ] = useState('');
  const [guideOverrides, setGuideOverrides] = useState<Record<string, string[]>>({});
  const [glossaryUpdates, setGlossaryUpdates] = useState<GlossaryUpdate[]>([]);
  const [updatedTerms, setUpdatedTerms] = useState<Set<string>>(new Set());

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

  return (
    <>
      <section className="hello">
        <div>
          <h1>Learn</h1>
          <p>Short guides for the coverage {persona.business.name} owns, and the terms on your policies.</p>
        </div>
      </section>

      <div className="grid">
        <ShieldWise onLearnUpdates={applyUpdates} />

        {persona.guides.map(g => {
          const pol = policies.find(p => p.id === g.policy);
          const points = guideOverrides[g.id] ?? g.points;
          const updated = Boolean(guideOverrides[g.id]);
          return (
            <article key={g.id} className="card guide s4">
              <span className="guide-tab" style={{background: `var(--${g.tone})`}} aria-hidden="true" />
              <h2 className="h3">{g.title}</h2>
              <p className="guide-meta">
                <Clock size={13} aria-hidden="true" /> {g.minutes} min
                {pol ? (
                  <>
                    {' · '}
                    <Link to={`/policies/${pol.id}`}>About your {pol.short}</Link>
                  </>
                ) : (
                  ' · Before you buy'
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
              <ul>
                {points.map(p => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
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

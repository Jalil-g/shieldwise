import {useEffect, useRef, useState} from 'react';
import {useLocation} from 'react-router-dom';
import {ChevronRight, X} from 'lucide-react';
import {useApp} from '../state';
import {RobotShield, buildSystemPromptExport, summarizeCompare, type CompareContext} from './ShieldWise';

/* Scripts per route. Last item = final message; after that, the bubble closes. */

function getScript(pathname: string): string[] {
  if (pathname === '/') {
    const greetings = [
      'Welcome, ready to defend your company?',
      'Hey there! Time for Risk Profile 101!',
      'Ready to see your risks?',
      "I'm ShieldWise, your favorite risk detector!",
      "You're back! Onto the next risk adventure!",
    ];
    return [greetings[Math.floor(Math.random() * greetings.length)], "Let's explore! Click Risk Profile to see where you stand."];
  }
  if (pathname.startsWith('/risk')) {
    return ['Click each risk category to dig into what is driving it!', "Any questions? Let's chat in the Learning Hub."];
  }
  if (pathname.startsWith('/policies')) {
    return [
      'This is the policies page! Add your policies here.',
      'If you have any questions about them, find me in the Learning Hub.',
      'To compare policies, head to Coverage.',
    ];
  }
  if (pathname.startsWith('/coverage') || pathname.startsWith('/shop')) {
    return [
      'Here are your options! So many to choose from — which looks right?',
      "Click Compare to assess, and I'll be happy to assist you!",
    ];
  }
  // Learn: skip — chat is already on-page
  return [];
}

export function FloatingShieldWise() {
  const location = useLocation();
  const app = useApp();
  const [script, setScript] = useState<string[]>([]);
  const [idx, setIdx] = useState(0);
  // Starts closed: tips appear only when someone clicks the avatar.
  const [open, setOpen] = useState(false);
  const [waving, setWaving] = useState(false);
  const [thinking, setThinking] = useState(true);
  const navCounter = useRef(0);

  useEffect(() => {
    navCounter.current += 1;
    const s = getScript(location.pathname);
    setScript(s);
    setIdx(0);
    setOpen(false);
    setThinking(true);
    const t = setTimeout(() => setThinking(false), 650);
    return () => clearTimeout(t);
  }, [location]);

  // Listen for the Compare page to request a live summary
  useEffect(() => {
    function onSummarize(e: Event) {
      const detail = (e as CustomEvent<CompareContext>).detail;
      if (!detail) return;
      setOpen(true);
      setThinking(true);
      setIdx(0);
      const system = buildSystemPromptExport({
        persona: app.persona,
        value: app.value,
        baseline: app.baseline,
        policies: app.policies,
        done: app.done,
      });
      summarizeCompare(detail, system)
        .then(text => {
          setScript([text, 'Want help picking? Ask me anything in the Learning Hub.']);
          setThinking(false);
        })
        .catch(() => {
          setScript([
            `Here are ${detail.totalQuotes} quotes. ${detail.fitsCount} meet every must-have.`,
            'Want help picking? Ask me anything in the Learning Hub.',
          ]);
          setThinking(false);
        });
    }
    window.addEventListener('shieldwise-summarize', onSummarize);
    return () => window.removeEventListener('shieldwise-summarize', onSummarize);
  }, [app.persona, app.value, app.baseline, app.policies, app.done]);

  // Occasional wave animation
  useEffect(() => {
    const iv = setInterval(() => {
      setWaving(true);
      setTimeout(() => setWaving(false), 1200);
    }, 8000);
    return () => clearInterval(iv);
  }, []);

  if (script.length === 0 && !thinking) return null;

  const current = script[idx];
  const hasNext = idx < script.length - 1;
  const isLast = !hasNext;

  function advance() {
    if (hasNext) setIdx(i => i + 1);
    else setOpen(false);
  }

  if (!open) {
    return (
      <button
        type="button"
        className={`float-sw float-sw-avatar${waving ? ' waving' : ''}`}
        onClick={() => {
          setOpen(true);
          setIdx(0);
          setThinking(true);
          setTimeout(() => setThinking(false), 500);
        }}
        aria-label="Open ShieldWise tip">
        <RobotShield size={44} />
      </button>
    );
  }

  return (
    <div className="float-sw">
      <div className="float-sw-bubble" role="status" aria-live="polite">
        <button type="button" className="float-sw-close" onClick={() => setOpen(false)} aria-label="Dismiss">
          <X size={13} />
        </button>
        {thinking || !current ? (
          <span className="float-sw-typing" aria-label="ShieldWise is thinking">
            <i />
            <i />
            <i />
          </span>
        ) : (
          <>
            <p className="float-sw-text">{current}</p>
            <button type="button" className="float-sw-next" onClick={advance}>
              {isLast ? 'Got it' : 'Next'} <ChevronRight size={14} />
            </button>
          </>
        )}
      </div>
      <div className={`float-sw-avatar in-bubble${waving ? ' waving' : ''}`} aria-hidden="true">
        <RobotShield size={54} />
      </div>
    </div>
  );
}

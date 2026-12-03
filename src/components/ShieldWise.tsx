import {useEffect, useMemo, useRef, useState} from 'react';
import {Image as ImageIcon, Send, Sparkles, Trophy, X} from 'lucide-react';
import {useApp} from '../state';

/* ------------------------------------------------------------------ */
/* Config                                                              */
/* ------------------------------------------------------------------ */

const API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = (import.meta.env.VITE_ANTHROPIC_MODEL as string) || 'claude-sonnet-5-5';
const API_KEY = import.meta.env.VITE_ANTHROPIC_API_KEY as string | undefined;

/* ------------------------------------------------------------------ */
/* Robot-with-shield mascot                                            */
/* ------------------------------------------------------------------ */

export function RobotShield({size = 44, mood = 'happy'}: {size?: number; mood?: 'happy' | 'wink' | 'surprised'}) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" className="robot-shield">
      <g className="robot-head-group">
        <circle cx="60" cy="14" r="4" fill="#f7dc6a" stroke="#16140f" strokeWidth="2" className="robot-antenna-tip" />
        <line x1="60" y1="18" x2="60" y2="30" stroke="#16140f" strokeWidth="2" strokeLinecap="round" />
        <rect x="28" y="30" width="64" height="48" rx="12" fill="#3a4df7" stroke="#16140f" strokeWidth="2.5" />
        <rect x="18" y="46" width="12" height="16" rx="4" fill="#2433c9" stroke="#16140f" strokeWidth="2" />
        <rect x="90" y="46" width="12" height="16" rx="4" fill="#2433c9" stroke="#16140f" strokeWidth="2" />
        <rect x="36" y="40" width="48" height="28" rx="8" fill="#16140f" />
        {mood === 'wink' ? (
          <>
            <path d="M46 52 L54 52" stroke="#f7dc6a" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="70" cy="52" r="3.4" fill="#f7dc6a" />
          </>
        ) : mood === 'surprised' ? (
          <>
            <circle cx="50" cy="52" r="4" fill="#f7dc6a" />
            <circle cx="70" cy="52" r="4" fill="#f7dc6a" />
          </>
        ) : (
          <>
            <circle cx="50" cy="52" r="3.4" fill="#f7dc6a" />
            <circle cx="70" cy="52" r="3.4" fill="#f7dc6a" />
          </>
        )}
        {mood === 'surprised' ? (
          <circle cx="60" cy="63" r="2.5" fill="#f7dc6a" />
        ) : (
          <path d="M50 60 Q60 68 70 60" stroke="#f7dc6a" strokeWidth="2.6" fill="none" strokeLinecap="round" />
        )}
      </g>
      <path d="M38 78 Q38 100 60 102 Q82 100 82 78 Z" fill="#3a4df7" stroke="#16140f" strokeWidth="2.5" />
      <path
        d="M60 72 L82 80 Q82 98 60 110 Q38 98 38 80 Z"
        fill="#f3b6d3"
        stroke="#16140f"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M53 88 L58 94 L68 82" stroke="#16140f" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

type TextBlock = {type: 'text'; text: string};
type ImageBlock = {
  type: 'image';
  source: {type: 'base64'; media_type: string; data: string};
};
type ContentBlock = TextBlock | ImageBlock;

interface ChatMessage {
  role: 'user' | 'assistant';
  content: ContentBlock[];
  preview?: string;
}

export interface GlossaryUpdate {
  term: string;
  def: string;
  yours?: string;
}

export interface LearnUpdates {
  guides?: Record<string, string[]>;
  glossary?: GlossaryUpdate[];
}

interface QuizQuestion {
  q: string;
  options: string[];
  correct: number;
  explain: string;
}

interface QuizState {
  questions: QuizQuestion[];
  answers: number[];
  current: number;
  done: boolean;
}

const GREETING = 'Hi! I am ShieldWise, here to protect you! How may I help you today?';

const SUGGESTED_PROMPTS = [
  "What's a sublimit?",
  'Why is my cyber risk score so high?',
  'Do I need Tech E&O?',
];

/* ------------------------------------------------------------------ */
/* Main chatbot                                                         */
/* ------------------------------------------------------------------ */

interface Props {
  onLearnUpdates: (updates: LearnUpdates) => void;
  pendingPrompt?: string | null;
  onPromptConsumed?: () => void;
}

export function ShieldWise({onLearnUpdates, pendingPrompt, onPromptConsumed}: Props) {
  const {persona, value, baseline, policies, done} = useApp();

  const systemPrompt = useMemo(
    () => buildSystemPrompt({persona, value, baseline, policies, done}),
    [persona, value, baseline, policies, done],
  );

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [pendingImage, setPendingImage] = useState<{data: string; media_type: string; preview: string} | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<QuizState | null>(null);
  const [badge, setBadge] = useState(false);
  const [introThinking, setIntroThinking] = useState(true);
  const [showGreeting, setShowGreeting] = useState(false);
  const [mood, setMood] = useState<'happy' | 'wink' | 'surprised'>('happy');

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, quiz]);

  // Prefill from a bullet click in Learn.tsx
  useEffect(() => {
    if (pendingPrompt) {
      setInput(pendingPrompt);
      onPromptConsumed?.();
      inputRef.current?.focus();
      inputRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
    }
  }, [pendingPrompt, onPromptConsumed]);

  // Intro: typing dots → pop-in greeting
  useEffect(() => {
    const t1 = setTimeout(() => {
      setIntroThinking(false);
      setShowGreeting(true);
    }, 1100);
    return () => clearTimeout(t1);
  }, []);

  // Occasional mood changes to feel alive
  useEffect(() => {
    const iv = setInterval(() => {
      const r = Math.random();
      if (r < 0.5) setMood('wink');
      else if (r < 0.8) setMood('surprised');
      else setMood('happy');
      setTimeout(() => setMood('happy'), 900);
    }, 7000);
    return () => clearInterval(iv);
  }, []);

  function reset(keepBadge = true) {
    setMessages([]);
    setInput('');
    setPendingImage(null);
    setError(null);
    setQuiz(null);
    if (!keepBadge) setBadge(false);
  }

  async function handleImage(file: File) {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.');
      return;
    }
    const data = await fileToBase64(file);
    setPendingImage({data, media_type: file.type, preview: `data:${file.type};base64,${data}`});
  }

  function sendSuggested(prompt: string) {
    setInput(prompt);
    // use a microtask so state settles then send
    setTimeout(() => {
      void doSend(prompt);
    }, 0);
  }

  async function doSend(overrideText?: string) {
    const trimmed = (overrideText ?? input).trim();
    if (!trimmed && !pendingImage) return;
    if (busy) return;

    if (/^\s*i['’]?m\s+done\s+learning!?\s*$/i.test(trimmed)) {
      if (messages.length > 0) {
        setInput('');
        setBusy(true);
        try {
          const [updates, quizQs] = await Promise.all([
            generateLearnUpdates(messages, systemPrompt).catch(() => ({} as LearnUpdates)),
            generateQuiz(messages, systemPrompt).catch(() => [] as QuizQuestion[]),
          ]);
          onLearnUpdates(updates);
          if (quizQs.length > 0) {
            setQuiz({questions: quizQs, answers: [], current: 0, done: false});
            setMessages([
              {
                role: 'assistant',
                content: [
                  {
                    type: 'text',
                    text: 'Nice work! Quick 3-question check to lock in what we covered. Hit "Start fresh" any time to reset.',
                  },
                ],
              },
            ]);
          } else {
            reset();
          }
        } finally {
          setBusy(false);
        }
      } else {
        reset();
      }
      return;
    }

    const userBlocks: ContentBlock[] = [];
    if (pendingImage) {
      userBlocks.push({
        type: 'image',
        source: {type: 'base64', media_type: pendingImage.media_type, data: pendingImage.data},
      });
      if (!trimmed) {
        userBlocks.push({
          type: 'text',
          text: 'Please look at this image, pull out any insurance terms you can see, and explain each one briefly.',
        });
      }
    }
    if (trimmed) userBlocks.push({type: 'text', text: trimmed});

    const userMsg: ChatMessage = {role: 'user', content: userBlocks, preview: pendingImage?.preview};
    const nextHistory = [...messages, userMsg];

    setMessages(nextHistory);
    setInput('');
    setPendingImage(null);
    setBusy(true);
    setError(null);

    try {
      const reply = await callClaude(nextHistory, systemPrompt);
      setMessages(h => [...h, {role: 'assistant', content: [{type: 'text', text: reply}]}]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Something went wrong.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  }

  function answerQuiz(optionIdx: number) {
    if (!quiz || quiz.done) return;
    const q = quiz.questions[quiz.current];
    const correct = optionIdx === q.correct;
    const nextAnswers = [...quiz.answers, optionIdx];
    const nextCurrent = quiz.current + 1;
    const isLast = nextCurrent >= quiz.questions.length;

    // append the user's pick + ShieldWise's explanation to the chat log
    setMessages(h => [
      ...h,
      {role: 'user', content: [{type: 'text', text: q.options[optionIdx]}]},
      {
        role: 'assistant',
        content: [
          {type: 'text', text: `${correct ? '✓ Correct!' : '✗ Not quite.'} ${q.explain}`},
        ],
      },
    ]);

    if (isLast) {
      const score = nextAnswers.reduce((n, a, i) => n + (a === quiz.questions[i].correct ? 1 : 0), 0);
      if (score === quiz.questions.length) setBadge(true);
      setQuiz({...quiz, answers: nextAnswers, current: nextCurrent, done: true});
      setMessages(h => [
        ...h,
        {
          role: 'assistant',
          content: [
            {
              type: 'text',
              text:
                score === quiz.questions.length
                  ? `Perfect score — ${score}/${quiz.questions.length}! You've earned the ShieldWise Scholar badge 🏆`
                  : `You got ${score}/${quiz.questions.length}. Nice work — review the guides and try again whenever!`,
            },
          ],
        },
      ]);
    } else {
      setQuiz({...quiz, answers: nextAnswers, current: nextCurrent});
    }
  }

  const showSuggestions = messages.length === 0 && !quiz;
  const activeQuestion = quiz && !quiz.done ? quiz.questions[quiz.current] : null;

  return (
    <section className="card sw-chat s12" aria-labelledby="sw-h">
      <div className="sw-head">
        <div className="sw-head-bot">
          <RobotShield size={52} mood={mood} />
        </div>
        <div style={{flex: 1}}>
          <h2 id="sw-h">
            ShieldWise
            {badge && (
              <span className="sw-badge" title="ShieldWise Scholar">
                <Trophy size={13} /> Scholar
              </span>
            )}
          </h2>
          <p className="sub" style={{marginTop: 2}}>
            Your friendly policy guide. Ask a question, upload a declarations page, or say “I’m done learning!” to reset.
          </p>
        </div>
      </div>

      <div ref={scrollRef} className="sw-scroll" role="log" aria-live="polite">
        {introThinking && (
          <Bubble role="assistant">
            <RobotShield size={28} mood={mood} />
            <span className="sw-typing" aria-label="ShieldWise is typing">
              <i />
              <i />
              <i />
            </span>
          </Bubble>
        )}
        {showGreeting && (
          <div className="sw-bubble sw-assistant sw-pop-in">
            <RobotShield size={28} mood={mood} />
            <span>{GREETING}</span>
          </div>
        )}

        {messages.map((m, i) => (
          <Bubble key={i} role={m.role}>
            {m.role === 'assistant' && <RobotShield size={28} mood={mood} />}
            <div>
              {m.preview && <img src={m.preview} alt="Uploaded" className="sw-thumb" />}
              {m.content.map((b, j) =>
                b.type === 'text' ? (
                  <p key={j} style={{margin: 0, whiteSpace: 'pre-wrap'}}>
                    {b.text}
                  </p>
                ) : null,
              )}
            </div>
          </Bubble>
        ))}

        {busy && (
          <Bubble role="assistant">
            <RobotShield size={28} mood="surprised" />
            <span className="sw-typing" aria-label="ShieldWise is typing">
              <i />
              <i />
              <i />
            </span>
          </Bubble>
        )}

        {activeQuestion && (
          <div className="sw-quiz">
            <p className="sw-quiz-q">
              <strong>Question {quiz!.current + 1} of {quiz!.questions.length}:</strong> {activeQuestion.q}
            </p>
            <div className="sw-quiz-opts">
              {activeQuestion.options.map((opt, idx) => (
                <button key={idx} type="button" className="sw-quiz-opt" onClick={() => answerQuiz(idx)}>
                  {opt}
                </button>
              ))}
            </div>
          </div>
        )}

        {quiz?.done && (
          <button type="button" className="sw-fresh" onClick={() => reset(true)}>
            Start fresh
          </button>
        )}

        {error && (
          <p className="sw-error" role="alert">
            {error}
          </p>
        )}
      </div>

      {showSuggestions && (
        <div className="sw-chips">
          <span className="sw-chips-label">Try asking:</span>
          {SUGGESTED_PROMPTS.map(p => (
            <button key={p} type="button" className="sw-chip" onClick={() => sendSuggested(p)} disabled={busy}>
              <Sparkles size={12} /> {p}
            </button>
          ))}
        </div>
      )}

      {pendingImage && (
        <div className="sw-attached">
          <img src={pendingImage.preview} alt="Attached preview" />
          <span>Image ready to send</span>
          <button type="button" className="sw-x" onClick={() => setPendingImage(null)} aria-label="Remove image">
            <X size={14} />
          </button>
        </div>
      )}

      <form
        className="sw-input"
        onSubmit={e => {
          e.preventDefault();
          void doSend();
        }}>
        <button
          type="button"
          className="sw-icon-btn"
          onClick={() => fileRef.current?.click()}
          disabled={busy || !!quiz}
          aria-label="Upload an image">
          <ImageIcon size={18} />
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={e => {
            const f = e.target.files?.[0];
            if (f) void handleImage(f);
            e.target.value = '';
          }}
        />
        <input
          ref={inputRef}
          type="text"
          placeholder={
            quiz && !quiz.done
              ? 'Pick an answer above…'
              : pendingImage
                ? 'Add a note (optional) and press send…'
                : 'Ask ShieldWise anything…'
          }
          value={input}
          onChange={e => setInput(e.target.value)}
          disabled={busy || (quiz !== null && !quiz.done)}
          aria-label="Message ShieldWise"
        />
        <button
          type="submit"
          className="sw-icon-btn send"
          disabled={busy || (!input.trim() && !pendingImage) || (quiz !== null && !quiz.done)}
          aria-label="Send">
          <Send size={18} />
        </button>
      </form>
    </section>
  );
}

function Bubble({role, children}: {role: 'user' | 'assistant'; children: React.ReactNode}) {
  return <div className={`sw-bubble sw-${role}`}>{children}</div>;
}

/* ------------------------------------------------------------------ */
/* Prompting                                                           */
/* ------------------------------------------------------------------ */

interface Ctx {
  persona: ReturnType<typeof useApp>['persona'];
  value: number;
  baseline: number;
  policies: ReturnType<typeof useApp>['policies'];
  done: ReturnType<typeof useApp>['done'];
}

function buildSystemPrompt({persona, value, baseline, policies, done}: Ctx): string {
  const biz = persona.business;
  const cats = persona.categories
    .map(
      c =>
        `  • ${c.name} (${c.short}): base multiplier ${c.base}, typical loss ${c.typicalLoss.toLocaleString(
          'en-US',
          {style: 'currency', currency: 'USD', maximumFractionDigits: 0},
        )}, covered by [${c.coveredBy.join(', ') || 'nothing yet'}]`,
    )
    .join('\n');
  const pols = policies
    .map(
      p =>
        `  • ${p.name} with ${p.carrier}: limit $${p.limit.toLocaleString()}, deductible $${p.deductible.toLocaleString()}, premium $${p.premium.toLocaleString()}/yr`,
    )
    .join('\n');
  const gaps = persona.gaps.map(g => `  • ${g.title} — ${g.why}`).join('\n');
  const actionsDone = [...done].join(', ') || 'none yet';

  return [
    'You are ShieldWise, a friendly, encouraging insurance literacy coach built into the ShieldWise app.',
    '',
    `You are helping ${biz.name}, a ${biz.industry} company in ${biz.city} (${biz.descriptor}). They have ${biz.employees} employees and ${biz.revenue}. Peer group: ${biz.peerGroup}.`,
    '',
    `Their current overall risk score is ${value.toFixed(2)} vs a peer baseline of ${baseline.toFixed(2)} (lower is better).`,
    '',
    'Risk categories:',
    cats,
    '',
    'Current policies:',
    pols || '  (none)',
    '',
    'Known coverage gaps:',
    gaps || '  (none noted)',
    '',
    `Actions already completed in app: ${actionsDone}.`,
    '',
    'Rules for every reply:',
    '1. HARD LIMIT: under 60 words total, including any follow-up question. Count your words before sending. Never exceed this. If you cannot fit the answer in 60 words, cut details — never let a sentence trail off.',
    '2. Finish every sentence you start. Never end mid-word or mid-thought. If you are running out of space, wrap up cleanly and stop.',
    '3. Plain text only. No markdown, no asterisks, no bold, no bullet characters. Use short sentences separated by line breaks.',
    '3. Give a plain-English definition first, then one short line tying it to their business or risk score when it helps.',
    '4. If the user uploads an image, pick the two or three most important insurance terms you can see and explain each in one short sentence.',
    '5. End with a brief check like "Does that make sense?" or "Want an example?" — counts toward the 60-word cap.',
    '6. Be warm, concrete, and never use jargon without unpacking it.',
    '7. Renumbering above: reread rule 1. The 60-word cap is non-negotiable.',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* API                                                                 */
/* ------------------------------------------------------------------ */

async function callClaude(history: ChatMessage[], system: string, maxTokens = 800): Promise<string> {
  if (!API_KEY) {
    // Local dev with no key: the Vite dev server answers through the Claude
    // Code login on this machine (dev/claudeSubscription.ts).
    if (import.meta.env.DEV) return callLocalClaude(history, system);
    throw new Error(
      'Chat isn’t switched on in this online demo. The guides below still work, and you can run ShieldWise locally to try chat.',
    );
  }
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': API_KEY,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      system,
      messages: history.map(m => ({role: m.role, content: m.content})),
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Claude API error ${res.status}: ${text.slice(0, 200)}`);
  }
  const data = await res.json();
  const text = Array.isArray(data.content)
    ? data.content
        .filter((b: {type: string}) => b.type === 'text')
        .map((b: {text: string}) => b.text)
        .join('\n')
        .trim()
    : '';
  return text || 'Sorry, I couldn’t generate a reply.';
}

async function callLocalClaude(history: ChatMessage[], system: string): Promise<string> {
  const res = await fetch('/api/claude', {
    method: 'POST',
    headers: {'content-type': 'application/json'},
    body: JSON.stringify({system, model: MODEL, messages: history.map(m => ({role: m.role, content: m.content}))}),
  });
  const data = (await res.json().catch(() => ({}))) as {text?: string; error?: string};
  if (!res.ok) throw new Error(data.error || `Local Claude error ${res.status}`);
  return data.text?.trim() || 'Sorry, I couldn’t generate a reply.';
}

async function generateLearnUpdates(history: ChatMessage[], system: string): Promise<LearnUpdates> {
  const transcript = transcriptOf(history);

  const prompt = `The user just finished a learning session. Rewrite the Learn page so it reflects what they just asked and learned.

Here is the conversation:
${transcript}

Return ONLY a JSON object with this exact shape (no prose, no code fences, no markdown):
{
  "guides": {
    "cyber-101": ["point 1", "point 2", "point 3"],
    "eo-101": ["point 1", "point 2", "point 3"],
    "renewal": ["point 1", "point 2", "point 3"]
  },
  "glossary": [
    {"term": "Sublimit", "def": "updated plain-English definition", "yours": "optional one-line note tying to their policy"},
    {"term": "New term from the conversation", "def": "definition", "yours": "note"}
  ]
}

Rules:
- Each guide bullet: under 22 words, plain English, anchored to the conversation when possible. Exactly 3 bullets per guide.
- Guides never discussed: polish the existing bullets, keep them relevant to a B2B SaaS SMB.
- Glossary: include ONLY terms the user asked about or that appeared in an uploaded image. Reuse existing terms (Deductible, Sublimit, Aggregate limit, Claims-made, Retroactive date, Waiting period, Exclusion, Premium, First-party vs third-party, Dependent business interruption) when they match. Add new terms that came up. 2 to 8 glossary entries. Definitions under 25 words.`;

  const raw = await callClaude(
    [{role: 'user', content: [{type: 'text', text: prompt}]}],
    system + '\n\nFor THIS reply only, ignore the 50-word limit and output JSON exactly as instructed.',
    1200,
  );
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return {};
  try {
    const parsed = JSON.parse(match[0]) as {guides?: Record<string, string[]>; glossary?: GlossaryUpdate[]};
    const out: LearnUpdates = {};
    if (parsed.guides && typeof parsed.guides === 'object') {
      const g: Record<string, string[]> = {};
      for (const [k, v] of Object.entries(parsed.guides)) {
        if (Array.isArray(v) && v.every(x => typeof x === 'string')) g[k] = v.slice(0, 5);
      }
      out.guides = g;
    }
    if (Array.isArray(parsed.glossary)) {
      out.glossary = parsed.glossary
        .filter(e => e && typeof e.term === 'string' && typeof e.def === 'string')
        .map(e => ({term: e.term.trim(), def: e.def.trim(), yours: e.yours?.trim() || undefined}))
        .slice(0, 12);
    }
    return out;
  } catch {
    return {};
  }
}

async function generateQuiz(history: ChatMessage[], system: string): Promise<QuizQuestion[]> {
  const transcript = transcriptOf(history);
  const prompt = `The user just finished learning. Create a 3-question multiple-choice quiz based ONLY on what came up in the conversation below.

Conversation:
${transcript}

Return ONLY a JSON object with this exact shape (no prose, no code fences, no markdown):
{
  "questions": [
    {
      "q": "Short question",
      "options": ["option A", "option B", "option C"],
      "correct": 0,
      "explain": "One short sentence why the correct answer is right."
    }
  ]
}

Rules:
- Exactly 3 questions.
- Exactly 3 options each.
- "correct" is the index (0, 1, or 2) of the right option.
- Every question anchored to a specific thing the user asked about.
- Keep options distinct and plausible — no "all of the above".
- Explain field under 20 words, plain English.`;

  const raw = await callClaude(
    [{role: 'user', content: [{type: 'text', text: prompt}]}],
    system + '\n\nFor THIS reply only, ignore the 50-word limit and output JSON exactly as instructed.',
    1200,
  );
  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]) as {questions?: QuizQuestion[]};
    if (!Array.isArray(parsed.questions)) return [];
    return parsed.questions
      .filter(
        q =>
          q &&
          typeof q.q === 'string' &&
          Array.isArray(q.options) &&
          q.options.length >= 2 &&
          q.options.every(o => typeof o === 'string') &&
          typeof q.correct === 'number' &&
          q.correct >= 0 &&
          q.correct < q.options.length &&
          typeof q.explain === 'string',
      )
      .slice(0, 3);
  } catch {
    return [];
  }
}

export async function personalizeGuideFromImage(
  file: File,
  guideTitle: string,
  currentPoints: string[],
  system: string,
): Promise<string[]> {
  const data = await fileToBase64(file);
  const prompt = `You see an image the user uploaded of an insurance declarations page or policy document. Rewrite the three bullets for the guide titled "${guideTitle}" so they reference what is actually in the image (specific limits, deductibles, exclusions, dates, sublimits, carriers — whatever applies). The current generic bullets are:
${currentPoints.map((p, i) => `${i + 1}. ${p}`).join('\n')}

Return ONLY a JSON array of exactly 3 strings, no prose, no markdown. Each bullet under 22 words.`;

  const raw = await callClaude(
    [
      {
        role: 'user',
        content: [
          {type: 'image', source: {type: 'base64', media_type: file.type, data}},
          {type: 'text', text: prompt},
        ],
      },
    ],
    system + '\n\nFor THIS reply only, ignore the 50-word limit and output JSON exactly as instructed.',
    800,
  );
  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const arr = JSON.parse(match[0]) as unknown;
    if (Array.isArray(arr) && arr.every(x => typeof x === 'string')) return (arr as string[]).slice(0, 5);
    return [];
  } catch {
    return [];
  }
}

export function buildSystemPromptExport(ctx: Ctx): string {
  return buildSystemPrompt(ctx);
}

export interface CompareContext {
  productName: string;
  limit: string;
  deductible: string;
  musts: string[];
  totalQuotes: number;
  fitsCount: number;
  bestCarrier?: string;
  bestPrice?: number;
  cheapestCarrier?: string;
  cheapestPrice?: number;
}

export async function summarizeCompare(ctx: CompareContext, system: string): Promise<string> {
  const lines = [
    `The user just opened the Compare view for "${ctx.productName}".`,
    `Needs: limit ${ctx.limit}, deductible ${ctx.deductible}, must-haves: ${ctx.musts.join(', ') || 'none'}.`,
    `${ctx.fitsCount} of ${ctx.totalQuotes} quotes meet every must-have.`,
    ctx.bestCarrier ? `Best fit: ${ctx.bestCarrier} at $${ctx.bestPrice?.toLocaleString()}/yr.` : '',
    ctx.cheapestCarrier && ctx.cheapestCarrier !== ctx.bestCarrier
      ? `Cheapest that fits: ${ctx.cheapestCarrier} at $${ctx.cheapestPrice?.toLocaleString()}/yr.`
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const prompt = `Summarize this Compare view for the user in TWO short sentences, plain text, no markdown, under 40 words total. Lead with what matters most for a B2B SaaS SMB. End with a single short question offering to help.

${lines}`;

  return callClaude([{role: 'user', content: [{type: 'text', text: prompt}]}], system, 200);
}

/* ------------------------------------------------------------------ */
/* Utils                                                               */
/* ------------------------------------------------------------------ */

function transcriptOf(history: ChatMessage[]): string {
  return history
    .map(m => {
      const text = m.content.filter((b): b is TextBlock => b.type === 'text').map(b => b.text).join(' ');
      const hasImg = m.content.some(b => b.type === 'image');
      return `${m.role.toUpperCase()}: ${hasImg ? '[uploaded an image] ' : ''}${text}`;
    })
    .join('\n');
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

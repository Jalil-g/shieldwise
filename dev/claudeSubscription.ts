/**
 * Dev-only chat backend for the classroom demo.
 *
 * When no VITE_ANTHROPIC_API_KEY is set, the Learn Hub chat posts to
 * /api/claude on the Vite dev server. This handler answers it with the
 * Claude Agent SDK, which signs in the same way Claude Code does on this
 * machine (run `claude` once and log in). It only exists under `npm run dev`;
 * the production build never includes it.
 */
import type {IncomingMessage, ServerResponse} from 'node:http';
import type {Plugin} from 'vite';
import {query, type SDKUserMessage} from '@anthropic-ai/claude-agent-sdk';

type Block = {type: string; text?: string; [k: string]: unknown};
type Turn = {role: 'user' | 'assistant'; content: string | Block[]};
type Body = {system?: string; model?: string; messages?: Turn[]};

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let data = '';
    req.setEncoding('utf8');
    req.on('data', chunk => (data += chunk));
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

const textOf = (c: Turn['content']) =>
  typeof c === 'string' ? c : c.map(b => (b.type === 'text' ? b.text ?? '' : '[image]')).join('\n');

// The SDK takes one user turn, so earlier turns ride along as a transcript and
// the latest user turn keeps its blocks (images included).
function toPrompt(messages: Turn[]): SDKUserMessage {
  const last = messages[messages.length - 1];
  const earlier = messages.slice(0, -1);
  const lastBlocks: Block[] = typeof last.content === 'string' ? [{type: 'text', text: last.content}] : last.content;
  const blocks: Block[] = earlier.length
    ? [
        {
          type: 'text',
          text:
            'Conversation so far:\n' +
            earlier.map(m => `${m.role === 'user' ? 'User' : 'Assistant'}: ${textOf(m.content)}`).join('\n\n') +
            '\n\nNow reply to the next user message.',
        },
        ...lastBlocks,
      ]
    : lastBlocks;
  return {
    type: 'user',
    parent_tool_use_id: null,
    message: {role: 'user', content: blocks as SDKUserMessage['message']['content']},
  };
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  const send = (status: number, payload: object) => {
    res.statusCode = status;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(payload));
  };
  if (req.method !== 'POST') return send(405, {error: 'POST only'});
  try {
    const body = JSON.parse(await readBody(req)) as Body;
    if (!body.messages?.length) return send(400, {error: 'No messages'});
    const prompt = toPrompt(body.messages);

    let text = '';
    for await (const msg of query({
      prompt: (async function* () {
        yield prompt;
      })(),
      options: {
        systemPrompt: body.system ?? '',
        model: body.model,
        tools: [], // plain chat: no file, shell or web tools
        maxTurns: 1,
        settingSources: [], // ignore CLAUDE.md, skills and settings on this machine
        persistSession: false,
      },
    })) {
      if (msg.type === 'result') {
        // Login problems come back as an error result whose text says what to run.
        if (msg.subtype !== 'success') return send(502, {error: `Claude couldn’t answer (${msg.subtype}).`});
        if (msg.is_error) return send(502, {error: msg.result || 'Claude couldn’t answer.'});
        text = msg.result;
      }
    }
    send(200, {text});
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    send(500, {error: `Local Claude failed: ${message}. Is Claude Code installed and logged in? Run \`claude\` once.`});
  }
}

export function claudeSubscription(): Plugin {
  return {
    name: 'shieldwise-claude-subscription',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/claude', (req, res) => void handle(req, res));
    },
  };
}

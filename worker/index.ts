/**
 * antoinedumont.fr on Cloudflare Workers.
 *
 * Static files (the home built by Vite + the Astro pages) are served by Workers Static Assets and never
 * reach this code. Only /api/* runs here (see run_worker_first in wrangler.jsonc): the AntBot chat relay,
 * a port of public/api/antbot.php with the same URL, limits and closed prompt, so the home page works
 * unchanged on OVH and on Cloudflare; and the Secret Santa scores (/api/secret-santa.php, see secret-santa.ts).
 *
 * The OpenRouter key is a Worker secret (OPENROUTER_API_KEY). Quotas live in a Durable Object, one per
 * UTC day, instead of JSON files on disk.
 */
import { DurableObject } from 'cloudflare:workers';
import { SYSTEM_PROMPT } from './prompt';
import { secretSanta, type SantaEnv } from './secret-santa';

export { SecretSanta } from './secret-santa';

const MAX_MSG_CHARS = 280; // one visitor message
const MAX_HISTORY = 6; // previous turns sent back as context
const MAX_HISTORY_CHARS = 600; // per previous turn
const MAX_TOKENS = 260; // per answer
const IP_BURST = 25; // messages per visitor per 10 minutes
const IP_DAILY = 50; // messages per visitor per day
const GLOBAL_DAILY = 600; // messages for the whole site per day
const MODELS = ['google/gemini-3.1-flash-lite', 'openai/gpt-6-luna', 'deepseek/deepseek-v4.1-flash'];
const ALLOWED_ORIGINS = ['https://antoinedumont.fr', 'https://www.antoinedumont.fr', 'http://localhost:5173', 'http://localhost:4173', 'http://localhost:8787'];
/** The Secret Santa page is also served from julesdumont.lol (Vercel), which proxies /api/secret-santa.php here. */
const SANTA_ORIGINS = ['https://julesdumont.lol', 'https://www.julesdumont.lol'];
const ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';

export interface Env extends SantaEnv {
  ASSETS: Fetcher;
  QUOTA: DurableObjectNamespace<Quota>;
  OPENROUTER_API_KEY?: string;
  /** local tests only (.dev.vars), like .htantbot_endpoint on OVH */
  ANTBOT_ENDPOINT?: string;
}

type Limited = 'global' | 'daily' | 'burst' | null;

/** One instance per UTC day: counts messages per visitor (hashed IP) and for the whole site. */
export class Quota extends DurableObject {
  async hit(who: string, now: number): Promise<Limited> {
    const total = (await this.ctx.storage.get<number>('total')) ?? 0;
    const hits = (await this.ctx.storage.get<number[]>('ip:' + who)) ?? [];
    let limited: Limited = null;
    if (total >= GLOBAL_DAILY) limited = 'global';
    else if (hits.length >= IP_DAILY) limited = 'daily';
    else if (hits.filter((t) => t > now - 600).length >= IP_BURST) limited = 'burst';
    if (limited === null) {
      hits.push(now);
      await this.ctx.storage.put({ total: total + 1, ['ip:' + who]: hits });
    }
    // the day is over after 24 h: drop the whole instance's data two days later
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 2 * 86400_000);
    return limited;
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' },
  });

// eslint-disable-next-line no-control-regex
const CTRL = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/gu;
const clean = (s: unknown, max: number) => [...(typeof s === 'string' ? s : '').replace(CTRL, '').trim()].slice(0, max).join('');

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Same-origin requests are always allowed (covers the *.workers.dev preview URLs), plus the list above. */
function originOk(req: Request, url: URL, extra: string[] = []): boolean {
  const allowed = [...ALLOWED_ORIGINS, ...extra, url.origin];
  const origin = req.headers.get('Origin') ?? '';
  if (origin !== '') return allowed.includes(origin);
  const ref = req.headers.get('Referer') ?? '';
  return allowed.some((o) => ref.startsWith(o + '/'));
}

async function antbot(req: Request, env: Env, url: URL): Promise<Response> {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  if (!originOk(req, url)) return json(403, { error: 'origin' });
  const key = (env.OPENROUTER_API_KEY ?? '').trim();
  if (key === '') return json(503, { error: 'off' });

  const raw = await req.text();
  if (raw.length > 8192) return json(400, { error: 'bad' });
  let input: unknown;
  try {
    input = JSON.parse(raw);
  } catch {
    return json(400, { error: 'bad' });
  }
  if (typeof input !== 'object' || input === null) return json(400, { error: 'bad' });
  const body = input as { message?: unknown; history?: unknown };

  const msg = clean(body.message, MAX_MSG_CHARS);
  if (msg === '') return json(400, { error: 'empty' });
  const history: { role: 'user' | 'assistant'; content: string }[] = [];
  for (const h of (Array.isArray(body.history) ? body.history : []).slice(-MAX_HISTORY)) {
    if (typeof h !== 'object' || h === null) continue;
    const turn = h as { role?: unknown; content?: unknown };
    const content = clean(turn.content, MAX_HISTORY_CHARS);
    if (content !== '') history.push({ role: turn.role === 'assistant' ? 'assistant' : 'user', content });
  }

  // ---- quotas ----
  const ip = req.headers.get('CF-Connecting-IP') ?? '0';
  const who = (await sha256(ip + '|' + key)).slice(0, 16); // no raw IP stored
  const day = new Date().toISOString().slice(0, 10);
  const limited = await env.QUOTA.get(env.QUOTA.idFromName(day)).hit(who, Math.floor(Date.now() / 1000));
  if (limited !== null) return json(429, { error: 'rate', scope: limited });

  // ---- the closed perimeter ----
  let reply = '';
  try {
    const res = await fetch(env.ANTBOT_ENDPOINT || ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://antoinedumont.fr/',
        'X-Title': 'antoinedumont.fr AntBot',
      },
      body: JSON.stringify({
        models: MODELS,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...history, { role: 'user', content: msg }],
        max_tokens: MAX_TOKENS,
        temperature: 0.5,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    const data = (await res.json().catch(() => null)) as { choices?: { message?: { content?: unknown } }[] } | null;
    const content = data?.choices?.[0]?.message?.content;
    if (res.ok && typeof content === 'string') reply = content.trim();
  } catch {
    /* network or timeout */
  }
  if (reply === '') return json(502, { error: 'upstream' });
  return json(200, { reply: [...reply].slice(0, 700).join('') });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/api/antbot.php' || url.pathname === '/api/antbot') return antbot(req, env, url);
    if (url.pathname === '/api/secret-santa.php') {
      try {
        const r = await secretSanta(req, env, () => originOk(req, url, SANTA_ORIGINS));
        return json(r.status, r.body);
      } catch {
        return json(503, { ok: false, error: 'off' }); // never leak a stack or a path
      }
    }
    if (url.pathname.startsWith('/api/')) return json(404, { error: 'not found' });
    return env.ASSETS.fetch(req);
  },
} satisfies ExportedHandler<Env>;

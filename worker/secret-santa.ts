/**
 * Secret Santa de Jules (/secret-santa/): shared times and "secret revealed" ticks for 5 players.
 * Same URL and same answers as public/api/secret-santa.php (the OVH fallback).
 *
 * Privacy rules (see the brief): the server never receives a code, a recipient or a hash of either.
 * It stores only: first name, event type, UTC time, and the time in ms for scores. No IP is kept
 * (rate limiting uses a salted hash held in memory for the current minute only), no cookie.
 * Everything is deleted on 31 Dec 2026 at the latest (alarm below), and the API closes then.
 */
import { DurableObject } from 'cloudflare:workers';

const PLAYERS = ['Antoine', 'Jules', 'Élise', 'Marie', 'Pierre'];
const EVENTS = ['code_ok', 'revealed'];
const MS_MIN = 5_000;
const MS_MAX = 3_600_000;
const MAX_BODY = 1024; // bytes
const PER_MINUTE = 60; // requests per IP (julesdumont.lol players all arrive through Vercel's proxy IPs)
/** 31 Dec 2026, 23:00 Paris: every row is deleted and writes are refused after that. */
export const SANTA_END = Date.UTC(2026, 11, 31, 22, 0, 0);

type Row = { at: string; ms?: number };
/** A player's recipient sealed in the admin page with a new code (AES-GCM, PBKDF2 key). Never the code itself. */
export type Seal = { s: string; i: string; x: string; it: number };
type Player = { name: string; code_ok_at: string | null; revealed_at: string | null; ms: number | null };
type Result = { status: number; body: unknown };

const iso = (t: number) => new Date(t).toISOString().replace(/\.\d{3}Z$/, 'Z');

/** One single instance (idFromName('santa')) holds the whole game. Keys: "<name>|<type>". */
export class SecretSanta extends DurableObject {
  private minute = 0;
  private hits = new Map<string, number>(); // hashed IP -> count, current minute only, never stored

  /** true when this visitor is over 30 requests in the current minute */
  limited(who: string, now: number): boolean {
    const m = Math.floor(now / 60_000);
    if (m !== this.minute) {
      this.minute = m;
      this.hits.clear();
    }
    const n = (this.hits.get(who) ?? 0) + 1;
    this.hits.set(who, n);
    return n > PER_MINUTE;
  }

  async state(): Promise<{ players: Player[]; updated_at: string | null; seals: Record<string, Seal> }> {
    const rows = await this.ctx.storage.list<Row>();
    const seals: Record<string, Seal> = {};
    for (const name of PLAYERS) {
      const seal = rows.get('seal|' + name) as unknown as Seal | undefined;
      if (seal) seals[name] = seal;
    }
    let updated: string | null = null;
    const players = PLAYERS.map((name) => {
      const get = (type: string) => rows.get(name + '|' + type) ?? null;
      for (const r of [get('code_ok'), get('revealed'), get('score')]) if (r && (updated === null || r.at > updated)) updated = r.at;
      return {
        name,
        code_ok_at: get('code_ok')?.at ?? null,
        revealed_at: get('revealed')?.at ?? null,
        ms: get('score')?.ms ?? null,
      };
    });
    return { players, updated_at: updated, seals };
  }

  /** Records name+type once. Returns false when it was already there (nothing changes then). */
  async record(name: string, type: string, now: number, ms?: number): Promise<boolean> {
    const key = name + '|' + type;
    if ((await this.ctx.storage.get(key)) !== undefined) return false;
    const row: Row = ms === undefined ? { at: iso(now) } : { at: iso(now), ms };
    await this.ctx.storage.put(key, row);
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(SANTA_END);
    return true;
  }

  /** Antoine changed this player's code in the admin page: the page then opens this box instead of its built-in one. */
  async setSeal(name: string, seal: Seal): Promise<void> {
    await this.ctx.storage.put('seal|' + name, seal);
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(SANTA_END);
  }

  /** Whole game, or one player's rows only (a test by mistake, a replay). Changed codes are kept. */
  async reset(name?: string): Promise<void> {
    if (name === undefined) {
      const keys = [...(await this.ctx.storage.list()).keys()].filter((k) => !k.startsWith('seal|'));
      if (keys.length) await this.ctx.storage.delete(keys);
    }
    else await this.ctx.storage.delete(['code_ok', 'revealed', 'score'].map((t) => name + '|' + t));
  }

  async alarm(): Promise<void> {
    await this.ctx.storage.deleteAll();
  }
}

export interface SantaEnv {
  SANTA: DurableObjectNamespace<SecretSanta>;
  SECRET_SANTA_ADMIN_TOKEN?: string;
}

async function sha256(s: string): Promise<string> {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Constant-time comparison of two strings (via their hashes, so lengths do not leak either). */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

/**
 * The /api/secret-santa.php route. `originOk` is the AntBot check (antoinedumont.fr, www, localhost,
 * the Worker's own origin), shared so both APIs accept exactly the same sites.
 */
export async function secretSanta(req: Request, env: SantaEnv, originOk: () => boolean): Promise<Result> {
  const stub = env.SANTA.get(env.SANTA.idFromName('santa'));
  const now = Date.now();

  const ip = req.headers.get('CF-Connecting-IP') ?? '0';
  const who = (await sha256('santa|' + ip + '|' + Math.floor(now / 60_000))).slice(0, 16);
  if (await stub.limited(who, now)) return { status: 429, body: { ok: false, error: 'rate' } };

  if (req.method === 'GET') {
    const origin = req.headers.get('Origin');
    if (origin !== null && !originOk()) return { status: 403, body: { ok: false, error: 'origin' } };
    return { status: 200, body: await stub.state() };
  }
  if (req.method !== 'POST') return { status: 405, body: { ok: false, error: 'method' } };

  const type = (req.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase();
  if (type !== 'application/json') return { status: 415, body: { ok: false, error: 'type' } };
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_BODY) return { status: 400, body: { ok: false, error: 'bad' } };
  let input: unknown;
  try {
    input = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return { status: 400, body: { ok: false, error: 'bad' } };
  }
  if (typeof input !== 'object' || input === null || Array.isArray(input)) return { status: 400, body: { ok: false, error: 'bad' } };
  const body = input as { action?: unknown; name?: unknown; type?: unknown; ms?: unknown };

  // Antoine's admin actions (check = log in on /secret-santa/admin/, reset = all or one player):
  // token first, so curl works without an Origin header.
  if (body.action === 'reset' || body.action === 'check' || body.action === 'seal') {
    const token = (env.SECRET_SANTA_ADMIN_TOKEN ?? '').trim();
    const auth = req.headers.get('Authorization') ?? '';
    const given = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
    if (token === '' || given === '' || !(await sameSecret(given, token))) return { status: 401, body: { ok: false, error: 'auth' } };
    if (body.action === 'check') return { status: 200, body: { ok: true } };
    if (body.action === 'seal') {
      const one = typeof body.name === 'string' ? body.name.normalize('NFC') : '';
      const b = body as { s?: unknown; i?: unknown; x?: unknown; it?: unknown };
      const b64 = (v: unknown, max: number) => typeof v === 'string' && v.length > 0 && v.length <= max && /^[A-Za-z0-9+/=]+$/.test(v);
      if (!PLAYERS.includes(one) || !b64(b.s, 48) || !b64(b.i, 32) || !b64(b.x, 96) || typeof b.it !== 'number' || !Number.isInteger(b.it) || b.it < 1 || b.it > 1_000_000)
        return { status: 400, body: { ok: false, error: 'bad' } };
      await stub.setSeal(one, { s: b.s as string, i: b.i as string, x: b.x as string, it: b.it });
      return { status: 200, body: { ok: true } };
    }
    if (body.name === undefined) await stub.reset();
    else {
      const one = typeof body.name === 'string' ? body.name.normalize('NFC') : '';
      if (!PLAYERS.includes(one)) return { status: 400, body: { ok: false, error: 'bad' } };
      await stub.reset(one);
    }
    return { status: 200, body: { ok: true } };
  }

  if (!originOk()) return { status: 403, body: { ok: false, error: 'origin' } };
  if (now >= SANTA_END) return { status: 410, body: { ok: false, error: 'closed' } };
  const name = typeof body.name === 'string' ? body.name.normalize('NFC') : '';
  if (!PLAYERS.includes(name)) return { status: 400, body: { ok: false, error: 'bad' } };

  if (body.action === 'event') {
    if (typeof body.type !== 'string' || !EVENTS.includes(body.type)) return { status: 400, body: { ok: false, error: 'bad' } };
    return (await stub.record(name, body.type, now))
      ? { status: 201, body: { ok: true } }
      : { status: 200, body: { ok: true, already: true } };
  }
  if (body.action === 'score') {
    const ms = body.ms;
    if (typeof ms !== 'number' || !Number.isInteger(ms) || ms < MS_MIN || ms > MS_MAX) return { status: 400, body: { ok: false, error: 'bad' } };
    return (await stub.record(name, 'score', now, ms))
      ? { status: 201, body: { ok: true } }
      : { status: 409, body: { ok: false, already: true } };
  }
  return { status: 400, body: { ok: false, error: 'bad' } };
}

import type { Browser, Page, Route, WebSocketRoute } from '@playwright/test';

// An in-memory stand-in for Supabase, shared by every person in a test: the
// REST calls the app makes, plus live messages and presence between browsers.
// It does not test the real database rules in supabase/migrations.

type Row = Record<string, unknown>;
type Client = { ws: WebSocketRoute; topic: string; key: string; meta: Row | null };

const HOST = 'fake.supabase.invalid';
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
};

export const HOST_ID = '00000000-0000-4000-8000-000000000001';
export const CODE = 'K7MPX-4RTWH';

export class FakeSupabase {
  boards: Row[] = [];
  cards: Row[] = [];
  /** When true, every write fails, like a database error. */
  failWrites = false;
  /** When true, loading notes fails. */
  failCardReads = false;
  private clients = new Set<Client>();
  private browser: Browser;

  constructor(browser: Browser) {
    this.browser = browser;
  }

  addBoard(over: Row = {}): Row {
    const now = new Date().toISOString();
    const board = {
      id: crypto.randomUUID(), code: CODE, title: 'Sprint 24 retro', format: 'classic',
      owner_id: HOST_ID, created_at: now, last_active_at: now, started_at: now, ...over,
    };
    this.boards.push(board);
    return board;
  }

  addCard(board: Row, over: Row): void {
    this.cards.push({
      id: crypto.randomUUID(), board_id: board.id, col: 'well', text: 'A note',
      author_id: 'someone', author_name: 'Priya Mori', votes: [],
      created_at: new Date().toISOString(), ...over,
    });
  }

  /** Opens a separate browser session for one person. */
  async person(opts: { name?: string; host?: boolean; size?: { width: number; height: number } } = {}): Promise<Page> {
    const context = await this.browser.newContext({
      viewport: opts.size ?? { width: 1280, height: 800 },
      reducedMotion: 'reduce',
    });
    const profile = opts.name
      ? JSON.stringify({ id: opts.host ? HOST_ID : crypto.randomUUID(), name: opts.name, color: '#3D8B7A' })
      : null;
    await context.addInitScript(([p, s]) => {
      if (p && !localStorage.getItem('retro.profile.v1')) localStorage.setItem('retro.profile.v1', p);
      if (s) localStorage.setItem('sb-fake-auth-token', s);
    }, [profile, opts.host ? hostSession() : null] as const);
    await context.route(`https://${HOST}/**`, (route) => this.rest(route));
    await context.routeWebSocket(new RegExp(HOST.replaceAll('.', '\\.')), (ws) => this.live(ws));
    return context.newPage();
  }

  private async rest(route: Route): Promise<void> {
    const req = route.request();
    const url = new URL(req.url());
    const method = req.method();
    const send = (status: number, body?: unknown) =>
      route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(body ?? null) });

    if (method === 'OPTIONS') return send(200);
    const table = url.pathname.split('/').pop();
    if (table !== 'boards' && table !== 'cards') return send(200, {});
    if (method !== 'GET' && this.failWrites) return send(500, { message: 'write failed' });

    if (method === 'GET' && table === 'cards' && this.failCardReads) return send(400, { message: 'read failed' });

    const rows = this[table];
    const matches = (row: Row) => [...url.searchParams].every(
      ([key, value]) => !value.startsWith('eq.') || String(row[key]) === value.slice(3),
    );
    if (method === 'POST') {
      const body = req.postDataJSON();
      const now = new Date().toISOString();
      const added = (Array.isArray(body) ? body : [body]).map((row: Row) => ({
        id: crypto.randomUUID(), created_at: now, last_active_at: now, started_at: null, ...row,
      }));
      rows.push(...added);
      return send(201, req.headers().accept?.includes('pgrst.object') ? added[0] : added);
    }
    if (method === 'PATCH') {
      rows.filter(matches).forEach((row) => Object.assign(row, req.postDataJSON()));
      return send(200, []);
    }
    if (method === 'DELETE') {
      this[table] = rows.filter((row) => !matches(row));
      return send(200, []);
    }
    return send(200, rows.filter(matches));
  }

  private live(ws: WebSocketRoute): void {
    const client: Client = { ws, topic: '', key: '', meta: null };
    ws.onMessage((raw) => {
      if (typeof raw !== 'string') return this.relay(client, raw);
      const [joinRef, ref, topic, event, payload] = JSON.parse(raw);
      ws.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', {
        status: 'ok', response: event === 'phx_join' ? { postgres_changes: [] } : {},
      }]));
      if (event === 'phx_join') {
        client.topic = topic;
        client.key = payload.config.presence.key;
        this.clients.add(client);
        ws.send(JSON.stringify([null, null, topic, 'presence_state', this.present(topic)]));
      }
      if (event === 'presence' && payload.event === 'track') {
        const before = client.meta;
        client.meta = { ...payload.payload, phx_ref: crypto.randomUUID() };
        this.presenceDiff(client, client.meta, before);
      }
      if (event === 'phx_leave') this.leave(client);
    });
    ws.onClose(() => this.leave(client));
  }

  private room(topic: string): Client[] {
    return [...this.clients].filter((c) => c.topic === topic);
  }

  private present(topic: string): Row {
    return Object.fromEntries(
      this.room(topic).filter((c) => c.meta).map((c) => [c.key, { metas: [c.meta] }]),
    );
  }

  private presenceDiff(client: Client, joined: Row | null, left: Row | null): void {
    const entry = (meta: Row | null) => (meta ? { [client.key]: { metas: [meta] } } : {});
    for (const other of this.room(client.topic)) {
      other.ws.send(JSON.stringify([null, null, client.topic, 'presence_diff', { joins: entry(joined), leaves: entry(left) }]));
    }
  }

  private leave(client: Client): void {
    if (!this.clients.delete(client)) return;
    if (client.meta) this.presenceDiff(client, null, client.meta);
  }

  // The app sends broadcasts in Supabase's binary format (see serializer.js in
  // @supabase/realtime-js): six lengths, five strings, then a JSON payload.
  private relay(from: Client, raw: Buffer): void {
    const [, joinLen, refLen, topicLen, eventLen, metaLen] = raw;
    const eventStart = 7 + joinLen + refLen + topicLen;
    const event = raw.toString('utf8', eventStart, eventStart + eventLen);
    const payload = JSON.parse(raw.toString('utf8', eventStart + eventLen + metaLen));
    for (const other of this.room(from.topic)) {
      if (other === from) continue;
      other.ws.send(JSON.stringify([null, null, from.topic, 'broadcast', { type: 'broadcast', event, payload }]));
    }
  }
}

// A made-up signed-in host. The app only reads it; nothing real would accept it.
function hostSession(): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const exp = Math.floor(Date.now() / 1000) + 86_400;
  return JSON.stringify({
    access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: HOST_ID, exp, role: 'authenticated' })}.c2ln`,
    refresh_token: 'fake', token_type: 'bearer', expires_in: 86_400, expires_at: exp,
    user: {
      id: HOST_ID, aud: 'authenticated', role: 'authenticated', email: 'maya@example.com',
      app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString(),
    },
  });
}

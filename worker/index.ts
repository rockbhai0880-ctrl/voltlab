import { createFreebuffAuth, isSameOriginRequest } from '@freebuff/auth';
import type { FreebuffAuth } from '@freebuff/auth';

interface D1Prepared {
  bind(...values: unknown[]): D1Prepared;
  first<T = unknown>(): Promise<T | null>;
  run(): Promise<unknown>;
}

interface D1Database {
  prepare(query: string): D1Prepared;
  batch(statements: D1Prepared[]): Promise<unknown[]>;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  DB: D1Database;
  FREEBUFF_CLIENT_ID: string;
  FREEBUFF_ISSUER?: string;
  APP_ORIGIN: string;
}

interface OwnerRow {
  sub: string;
}

interface KvRow {
  value: string;
  updated_at: number;
}

const NO_STORE = { 'Cache-Control': 'private, no-store' };

let auth: FreebuffAuth | undefined;
let app: ((request: Request, env: Env) => Promise<Response>) | undefined;
let schemaReady: Promise<void> | null = null;

function ensureSchema(env: Env): Promise<void> {
  if (!schemaReady) {
    schemaReady = env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS owners (singleton INTEGER PRIMARY KEY CHECK (singleton = 1), sub TEXT NOT NULL, created_at INTEGER NOT NULL)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS kv (owner TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (owner, key))'),
    ]).then(() => undefined).catch((err) => {
      schemaReady = null;
      throw err;
    });
  }
  return schemaReady;
}

/** The first signed-in account claims the workspace. Every other account is blocked. */
async function claimOwner(env: Env, sub: string): Promise<{ ok: true } | { ok: false; error: string }> {
  await ensureSchema(env);
  await env.DB.prepare('INSERT OR IGNORE INTO owners (singleton, sub, created_at) VALUES (1, ?, ?)').bind(sub, Date.now()).run();
  const row = await env.DB.prepare('SELECT sub FROM owners WHERE singleton = 1').first<OwnerRow>();
  if (!row || row.sub !== sub) {
    return { ok: false, error: 'This workspace belongs to another account.' };
  }
  return { ok: true };
}

function setup(env: Env) {
  auth ??= createFreebuffAuth({
    clientId: env.FREEBUFF_CLIENT_ID,
    issuer: env.FREEBUFF_ISSUER,
    baseUrl: env.APP_ORIGIN,
  });
  const signedIn = auth;
  app ??= signedIn.wrap(async (request: Request, env: Env) => {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return Response.json({ ok: true }, { headers: NO_STORE });
    }

    if (url.pathname === '/api/me') {
      const user = await signedIn.getUser(request);
      if (!user) return Response.json({ error: 'Sign in required' }, { status: 401, headers: NO_STORE });
      const owner = await claimOwner(env, user.sub);
      if (!owner.ok) return Response.json({ error: owner.error }, { status: 403, headers: NO_STORE });
      return Response.json({ user, owner: true }, { headers: NO_STORE });
    }

    if (url.pathname.startsWith('/api/kv/')) {
      const key = decodeURIComponent(url.pathname.slice('/api/kv/'.length));
      if (!key || key.length > 80) return Response.json({ error: 'Invalid key' }, { status: 400, headers: NO_STORE });

      const user = await signedIn.getUser(request);
      if (!user) return Response.json({ error: 'Sign in required' }, { status: 401, headers: NO_STORE });
      const owner = await claimOwner(env, user.sub);
      if (!owner.ok) return Response.json({ error: owner.error }, { status: 403, headers: NO_STORE });

      if (request.method === 'GET') {
        const row = await env.DB.prepare('SELECT value, updated_at FROM kv WHERE owner = ? AND key = ?').bind(user.sub, key).first<KvRow>();
        if (!row) return Response.json({ value: null, updatedAt: 0 }, { headers: NO_STORE });
        let value: unknown = null;
        try {
          value = JSON.parse(row.value);
        } catch {
          value = null;
        }
        return Response.json({ value, updatedAt: row.updated_at }, { headers: NO_STORE });
      }

      if (request.method === 'POST' || request.method === 'PUT') {
        if (!isSameOriginRequest(request, env.APP_ORIGIN)) return new Response(null, { status: 403, headers: NO_STORE });
        let body: { value?: unknown };
        try {
          body = (await request.json()) as { value?: unknown };
        } catch {
          return Response.json({ error: 'Invalid JSON' }, { status: 400, headers: NO_STORE });
        }
        if (body.value === undefined) return Response.json({ error: 'Missing value' }, { status: 400, headers: NO_STORE });
        const text = JSON.stringify(body.value);
        if (text.length > 200_000) return Response.json({ error: 'Payload too large' }, { status: 413, headers: NO_STORE });
        const now = Date.now();
        await env.DB.prepare(
          'INSERT INTO kv (owner, key, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(owner, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
        ).bind(user.sub, key, text, now).run();
        return Response.json({ ok: true, updatedAt: now }, { headers: NO_STORE });
      }

      return new Response(null, { status: 405, headers: NO_STORE });
    }

    if (url.pathname.startsWith('/api/')) {
      return Response.json({ error: 'Not found' }, { status: 404, headers: NO_STORE });
    }

    return env.ASSETS.fetch(request);
  });
  return app;
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return setup(env)(request, env);
  },
};

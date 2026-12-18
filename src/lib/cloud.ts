import { useEffect, useState } from 'react';

export interface CloudUser {
  sub: string;
  name?: string;
  email?: string;
  picture?: string;
}

export interface CloudState {
  loading: boolean;
  available: boolean;
  user: CloudUser | null;
  blocked: string | null;
}

/** Reads the server session. On a plain local dev server (no Worker) it falls back to local mode. */
export function useCloudUser(): CloudState {
  const [state, setState] = useState<CloudState>({ loading: true, available: false, user: null, blocked: null });

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await fetch('/auth/freebuff/session', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
        const text = await res.text();
        let data: { user?: CloudUser | null } | null = null;
        try {
          data = JSON.parse(text) as { user?: CloudUser | null };
        } catch {
          data = null;
        }
        if (!alive) return;
        if (data && typeof data === 'object' && 'user' in data) {
          let blocked: string | null = null;
          if (data.user) {
            try {
              const me = await fetch('/api/me', { credentials: 'same-origin', headers: { Accept: 'application/json' } });
              if (me.status === 403) {
                const body = (await me.json().catch(() => null)) as { error?: string } | null;
                blocked = body?.error ?? 'This workspace belongs to another account.';
              }
            } catch {
              /* ignore */
            }
          }
          if (!alive) return;
          setState({ loading: false, available: true, user: data.user ?? null, blocked });
        } else {
          setState({ loading: false, available: false, user: null, blocked: null });
        }
      } catch {
        if (alive) setState({ loading: false, available: false, user: null, blocked: null });
      }
    })();
    return () => { alive = false; };
  }, []);

  return state;
}

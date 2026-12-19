import { useEffect, useState } from 'react';

export interface Activity {
  id: string;
  kind: 'open' | 'complete' | 'sim' | 'drive' | 'fault' | 'project';
  text: string;
  at: number;
}

export interface Profile {
  name: string;
  completed: number[];
  opened: number[];
  /** Learning-track circuit ids (e.g. 'ana-i2') opened in the studio. */
  trackOpened?: string[];
  seconds: number;
  xp: number;
  streak: number;
  lastDay: string;
  activity: Activity[];
  driveRuns: number;
  faultsRun: number;
  updatedAt: number;
}

const KEY = 'voltlab.profile.v1';
const listeners = new Set<() => void>();

function today() {
  return new Date().toISOString().slice(0, 10);
}

function yesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toISOString().slice(0, 10);
}

export function defaultProfile(): Profile {
  return {
    name: 'Engineer',
    completed: [],
    opened: [],
    trackOpened: [],
    seconds: 0,
    xp: 0,
    streak: 0,
    lastDay: '',
    activity: [],
    driveRuns: 0,
    faultsRun: 0,
    updatedAt: 0,
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<Profile>;
      return { ...defaultProfile(), ...p, completed: p.completed ?? [], opened: p.opened ?? [], trackOpened: p.trackOpened ?? [], activity: p.activity ?? [] };
    }
  } catch {
    /* ignore corrupt storage */
  }
  return defaultProfile();
}

let current: Profile = typeof window !== 'undefined' ? loadProfile() : defaultProfile();
let pushTimer: number | null = null;

function emit() {
  listeners.forEach((fn) => fn());
}

function persist(next: Profile, push = true) {
  current = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* storage full or private mode */
  }
  emit();
  if (push) scheduleCloudPush();
}

export function getProfile() {
  return current;
}

export function subscribeProfile(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useProfile(): Profile {
  const [p, setP] = useState(current);
  useEffect(() => {
    const fn = () => setP(current);
    listeners.add(fn);
    fn();
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return p;
}

function touchStreak(p: Profile): Profile {
  const day = today();
  if (p.lastDay === day) return p;
  const streak = p.lastDay === yesterday() ? p.streak + 1 : 1;
  return { ...p, lastDay: day, streak };
}

function addActivity(p: Profile, kind: Activity['kind'], text: string): Profile {
  const entry: Activity = { id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, kind, text, at: Date.now() };
  return { ...p, activity: [entry, ...p.activity].slice(0, 40) };
}

export function recordOpen(id: number, title: string) {
  const p = touchStreak(current);
  if (p.opened.includes(id)) {
    persist({ ...p, updatedAt: Date.now() });
    return;
  }
  const next = addActivity({ ...p, opened: [...p.opened, id], xp: p.xp + 10 }, 'open', `Opened circuit ${String(id).padStart(2, '0')} · ${title}`);
  persist({ ...next, updatedAt: Date.now() });
}

export function recordTrackOpen(id: string, title: string) {
  const p = touchStreak(current);
  const opened = p.trackOpened ?? [];
  if (opened.includes(id)) {
    persist({ ...p, updatedAt: Date.now() });
    return;
  }
  const next = addActivity({ ...p, trackOpened: [...opened, id], xp: p.xp + 10 }, 'open', `Opened circuit ${id.toUpperCase()} · ${title}`);
  persist({ ...next, updatedAt: Date.now() });
}

export function recordComplete(id: number, title: string) {
  const p = touchStreak(current);
  if (p.completed.includes(id)) return;
  const next = addActivity(
    { ...p, completed: [...p.completed, id], xp: p.xp + 120 },
    'complete',
    `Completed circuit ${String(id).padStart(2, '0')} · ${title}`,
  );
  persist({ ...next, updatedAt: Date.now() });
}

export function addSimSeconds(sec: number) {
  if (sec <= 0) return;
  const p = touchStreak(current);
  persist({ ...p, seconds: p.seconds + sec, updatedAt: Date.now() }, false);
}

export function recordDriveRun(mode: string, kw: number) {
  const p = touchStreak(current);
  const next = addActivity(
    { ...p, driveRuns: p.driveRuns + 1, xp: p.xp + 40 },
    'drive',
    `Ran ${mode.toUpperCase()} simulation · ${kw} kW motor`,
  );
  persist({ ...next, updatedAt: Date.now() });
}

export function recordFaultRun(title: string) {
  const p = touchStreak(current);
  const next = addActivity({ ...p, faultsRun: p.faultsRun + 1, xp: p.xp + 25 }, 'fault', `Studied fault · ${title}`);
  persist({ ...next, updatedAt: Date.now() });
}

export function recordProjectSaved(name: string) {
  const p = touchStreak(current);
  const next = addActivity({ ...p, xp: p.xp + 30 }, 'project', `Saved Studio project · ${name}`);
  persist({ ...next, updatedAt: Date.now() });
}

export function levelFor(xp: number) {
  return Math.floor(xp / 300) + 1;
}

export function levelProgress(xp: number) {
  return xp % 300;
}

/* ------------------------------ cloud sync ------------------------------ */

export async function cloudGet<T>(key: string): Promise<{ value: T; updatedAt: number } | null> {
  try {
    const res = await fetch(`/api/kv/${encodeURIComponent(key)}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    const data = (await res.json()) as { value?: T; updatedAt?: number };
    if (data.value === undefined) return null;
    return { value: data.value, updatedAt: data.updatedAt ?? 0 };
  } catch {
    return null;
  }
}

export async function cloudSet<T>(key: string, value: T): Promise<boolean> {
  try {
    const res = await fetch(`/api/kv/${encodeURIComponent(key)}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function scheduleCloudPush() {
  if (typeof window === 'undefined') return;
  if (pushTimer) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    void cloudSet('profile', current);
  }, 1200);
}

export async function syncProfileFromCloud(): Promise<boolean> {
  const cloud = await cloudGet<Profile>('profile');
  if (!cloud) return false;
  const local = current;
  if (cloud.updatedAt > local.updatedAt) {
    persist({ ...defaultProfile(), ...cloud.value }, false);
  } else if (local.updatedAt > cloud.updatedAt) {
    void cloudSet('profile', local);
  }
  return true;
}

export function mergeProfileName(name: string) {
  if (!name || name === current.name) return;
  persist({ ...current, name, updatedAt: Date.now() });
}

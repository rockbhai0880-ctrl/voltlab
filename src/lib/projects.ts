import { useEffect, useState } from 'react';
import type { WBProject, WBSettings } from '../workbench/model';
import { cloudGet, cloudSet } from './progress';

export interface SavedProject {
  id: string;
  name: string;
  project: WBProject;
  settings: WBSettings;
  createdAt: number;
  updatedAt: number;
  source?: string;
}

const KEY = 'voltlab.projects.v1';
const listeners = new Set<() => void>();

function read(): SavedProject[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as SavedProject[];
    if (!Array.isArray(list)) return [];
    return list
      .filter((p) => p && typeof p.id === 'string' && p.project && Array.isArray(p.project.components))
      .sort((a, b) => b.updatedAt - a.updatedAt);
  } catch {
    return [];
  }
}

let cache: SavedProject[] = typeof window !== 'undefined' ? read() : [];

function write(next: SavedProject[]) {
  cache = next.sort((a, b) => b.updatedAt - a.updatedAt);
  try {
    localStorage.setItem(KEY, JSON.stringify(cache));
  } catch {
    /* storage full or private mode */
  }
  listeners.forEach((fn) => fn());
}

export function listProjects(): SavedProject[] {
  return cache;
}

export function useProjects(): SavedProject[] {
  const [list, setList] = useState(cache);
  useEffect(() => {
    const fn = () => setList([...cache]);
    listeners.add(fn);
    fn();
    return () => {
      listeners.delete(fn);
    };
  }, []);
  return list;
}

export function saveProject(input: {
  id?: string;
  name: string;
  project: WBProject;
  settings: WBSettings;
  source?: string;
}): SavedProject {
  const now = Date.now();
  const existing = input.id ? cache.find((p) => p.id === input.id) : undefined;
  const saved: SavedProject = {
    id: existing?.id ?? `prj-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim() || 'Untitled circuit',
    project: { ...input.project, name: input.name.trim() || 'Untitled circuit' },
    settings: input.settings,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    source: input.source ?? existing?.source,
  };
  const next = existing ? cache.map((p) => (p.id === existing.id ? saved : p)) : [saved, ...cache];
  write(next);
  return saved;
}

export function deleteProject(id: string) {
  write(cache.filter((p) => p.id !== id));
}

export function renameProject(id: string, name: string) {
  const clean = name.trim() || 'Untitled circuit';
  write(
    cache.map((p) => (p.id === id ? { ...p, name: clean, project: { ...p.project, name: clean }, updatedAt: Date.now() } : p)),
  );
}

export function getProject(id: string): SavedProject | null {
  return cache.find((p) => p.id === id) ?? null;
}

/** Merge saved projects with the owner account copy so a phone and a desktop see the same list. */
export async function syncProjectsFromCloud(): Promise<void> {
  const cloud = await cloudGet<SavedProject[]>('projects');
  if (!cloud || !Array.isArray(cloud.value)) return;
  const byId = new Map<string, SavedProject>();
  for (const p of cache) byId.set(p.id, p);
  let changed = false;
  for (const remote of cloud.value) {
    if (!remote || typeof remote.id !== 'string' || !remote.project || !Array.isArray(remote.project.components)) continue;
    const local = byId.get(remote.id);
    if (!local || remote.updatedAt > local.updatedAt) {
      byId.set(remote.id, remote);
      changed = true;
    }
  }
  if (changed) write([...byId.values()]);
  const localOnly = [...byId.values()].filter((p) => !cloud.value.some((r) => r && r.id === p.id && r.updatedAt >= p.updatedAt));
  if (localOnly.length > 0) void cloudSet('projects', [...byId.values()]);
}

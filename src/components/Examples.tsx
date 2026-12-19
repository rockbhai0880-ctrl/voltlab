import { useMemo, useState } from 'react';
import { ArrowRight, FolderOpen, Search } from 'lucide-react';
import { CIRCUITS, GROUPS, type Circuit, type GroupKey } from '../data/circuits';

const GROUP_ACCENT: Record<GroupKey, string> = { A: '#2dd4bf', B: '#fb923c', C: '#a78bfa', D: '#38bdf8', E: '#f472b6', F: '#facc15' };

export function Examples({ onOpenExample }: { onOpenExample: (circuit: Circuit) => void }) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<'ALL' | GroupKey>('ALL');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CIRCUITS.filter((c) => {
      const inGroup = group === 'ALL' || c.group === group;
      const hay = `${c.code} ${c.title} ${c.short} ${c.tags.join(' ')} ${c.spec}`.toLowerCase();
      return inGroup && (q === '' || hay.includes(q));
    });
  }, [group, query]);

  return (
    <main className="mx-auto max-w-[1160px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">EXAMPLES</span>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Motor control circuits</h1>
          <p className="mt-1 text-sm text-slate-400">Pick any circuit to open it in Circuit Studio.</p>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-slate-400">
          {filtered.length} / {CIRCUITS.length}
        </span>
      </header>

      <div className="mb-4 flex flex-col gap-2.5 rounded-xl border border-line bg-panel/70 p-2.5 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-lg border border-line bg-ink/70 px-3 py-2 text-slate-400 focus-within:border-brand/50">
          <Search size={14} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search circuits…"
            aria-label="Search examples"
            className="w-full border-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setGroup('ALL')}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${group === 'ALL' ? 'bg-brand text-[#1a0d02]' : 'border border-line text-slate-300 hover:border-brand/40'}`}
          >
            All
          </button>
          {GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setGroup(g.key)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${group === g.key ? 'text-[#08131f]' : 'border border-line text-slate-300 hover:border-brand/40'}`}
              style={group === g.key ? { background: GROUP_ACCENT[g.key] } : undefined}
            >
              {g.title}
            </button>
          ))}
        </div>
      </div>

      <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel/80">
        {filtered.map((c) => {
          const accent = GROUP_ACCENT[c.group];
          return (
            <li key={c.id}>
              <button
                type="button"
                onClick={() => onOpenExample(c)}
                className="group flex w-full items-center gap-3.5 px-4 py-3.5 text-left transition hover:bg-panel2/80 sm:gap-4"
              >
                <span
                  className="grid h-8 w-8 flex-none place-items-center rounded-lg font-mono text-[11px] font-extrabold tabular-nums"
                  style={{ background: `${accent}18`, color: accent, border: `1px solid ${accent}40` }}
                >
                  {c.code}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                    <h2 className="font-display text-[15px] font-bold leading-snug text-white group-hover:text-brand-soft">{c.title}</h2>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">Group {c.group} · {c.spec}</span>
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-xs text-slate-400 sm:line-clamp-2">{c.short}</p>
                </div>
                <span className="inline-flex flex-none items-center gap-1.5 rounded-lg border border-line bg-ink/60 px-3 py-1.5 text-xs font-semibold text-slate-200 transition group-hover:border-brand/50 group-hover:bg-brand group-hover:text-[#1a0d02]">
                  Open <ArrowRight size={13} />
                </span>
              </button>
            </li>
          );
        })}
      </ul>

      {filtered.length === 0 && (
        <div className="mt-4 rounded-xl border border-dashed border-line p-10 text-center text-sm text-slate-400">
          <FolderOpen className="mx-auto mb-2 text-slate-500" size={22} /> No example matches your search.
        </div>
      )}
    </main>
  );
}

import { useMemo, useState } from 'react';
import { ArrowRight, CircuitBoard, FolderOpen, Search, Sparkles } from 'lucide-react';
import { CIRCUITS, GROUPS, type Circuit, type GroupKey } from '../data/circuits';

const GROUP_ACCENT: Record<GroupKey, string> = { A: '#2dd4bf', B: '#fb923c', C: '#a78bfa', D: '#38bdf8', E: '#f472b6' };

/** Small circuit drawing shown on each example card. It follows the circuit group. */
export function CircuitThumb({ circuit }: { circuit: Circuit }) {
  const accent = GROUP_ACCENT[circuit.group];
  const plc = circuit.group === 'E';
  return (
    <svg viewBox="0 0 280 150" className="block h-auto w-full" role="img" aria-label={`${circuit.title} diagram`}>
      <defs>
        <pattern id={`eg-${circuit.id}`} width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M 16 0 L 0 0 0 16" fill="none" stroke="#7fa5d0" strokeOpacity="0.08" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="280" height="150" rx="12" fill="#07111d" />
      <rect width="280" height="150" rx="12" fill={`url(#eg-${circuit.id})`} />
      {/* supply rails */}
      <line x1="20" y1="42" x2="260" y2="42" stroke="#c27a3d" strokeWidth="2" opacity="0.85" />
      <line x1="20" y1="118" x2="260" y2="118" stroke="#3b82f6" strokeWidth="2" opacity="0.85" />
      <text x="22" y="34" fontSize="7" fill="#93a8be" fontFamily="var(--mono)">L1</text>
      <text x="22" y="132" fontSize="7" fill="#93a8be" fontFamily="var(--mono)">N</text>
      {plc ? (
        <>
          <rect x="92" y="24" width="96" height="102" rx="8" fill="#122235" stroke={accent} strokeWidth="1.6" />
          <rect x="102" y="34" width="76" height="24" rx="4" fill="#a9b8c8" opacity="0.85" />
          <text x="140" y="49" textAnchor="middle" fontSize="8" fill="#10243a" fontWeight="800" fontFamily="var(--mono)">S7-1200</text>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect x={102} y={68 + i * 12} width="10" height="7" rx="1.5" fill={i === 1 ? accent : '#33485f'} />
              <rect x={168} y={68 + i * 12} width="10" height="7" rx="1.5" fill={i === 0 ? accent : '#33485f'} />
              <line x1="112" y1={71 + i * 12} x2="168" y2={71 + i * 12} stroke={i === 1 ? accent : '#2b425a'} strokeWidth="1.3" strokeDasharray={i === 1 ? undefined : '3 3'} />
              <line x1="90" y1={71 + i * 12} x2="102" y2={71 + i * 12} stroke="#8fa4ba" strokeWidth="1.2" />
              <line x1="178" y1={71 + i * 12} x2="190" y2={71 + i * 12} stroke="#8fa4ba" strokeWidth="1.2" />
            </g>
          ))}
          <path d="M 20 42 V 71 H 90 M 190 71 H 240 V 42" fill="none" stroke="#ef5350" strokeWidth="1.5" opacity="0.8" />
          <path d="M 20 118 V 95 H 90 M 190 95 H 240 V 118" fill="none" stroke="#3b82f6" strokeWidth="1.5" opacity="0.8" />
        </>
      ) : (
        <>
          {[0, 1, 2].map((i) => (
            <line key={i} x1={32 + i * 10} y1="42" x2={32 + i * 10} y2="58" stroke={['#c27a3d', '#94a3b8', '#64748b'][i]} strokeWidth="2" />
          ))}
          {/* contactor / relay */}
          <rect x="58" y="58" width="46" height="44" rx="6" fill="#162536" stroke="#4b6580" strokeWidth="1.5" />
          <line x1="70" y1="66" x2="70" y2="86" stroke={accent} strokeWidth="2" />
          <line x1="81" y1="66" x2="86" y2="84" stroke={accent} strokeWidth="2" />
          <line x1="92" y1="66" x2="92" y2="86" stroke={accent} strokeWidth="2" />
          <text x="81" y="97" textAnchor="middle" fontSize="6.5" fill="#c8d8e8" fontFamily="var(--mono)">KM1</text>
          {/* overload */}
          <rect x="120" y="58" width="34" height="44" rx="5" fill="#1c2d3f" stroke="#587490" strokeWidth="1.5" />
          <path d="M 128 70 l 5 6 l -6 6 l 5 6" fill="none" stroke="#fbbf24" strokeWidth="1.8" />
          <circle cx="144" cy="88" r="4.5" fill="#0b1623" stroke="#2dd4bf" strokeWidth="1.3" />
          <line x1="106" y1="80" x2="120" y2="80" stroke="#c27a3d" strokeWidth="2" />
          {/* motor */}
          <line x1="154" y1="80" x2="194" y2="80" stroke="#c27a3d" strokeWidth="2" />
          <circle cx="222" cy="80" r="29" fill="#0e1c2c" stroke={accent} strokeWidth="2" />
          <circle cx="222" cy="80" r="18" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="6 4" opacity="0.7" />
          <text x="222" y="86" textAnchor="middle" fontSize="17" fill="#eef6ff" fontWeight="800">M</text>
          {/* start stop */}
          <circle cx="78" cy="113" r="10" fill="#dc2626" stroke="#7f1d1d" strokeWidth="2" />
          <circle cx="112" cy="113" r="10" fill="#16a34a" stroke="#14532d" strokeWidth="2" />
          <path d="M 78 103 V 86 H 58 V 58 M 112 103 V 94 H 81 V 86" fill="none" stroke="#ef5350" strokeWidth="1.4" opacity="0.85" />
          <path d="M 92 86 V 118" fill="none" stroke="#3b82f6" strokeWidth="1.3" opacity="0.7" />
          <text x="222" y="126" textAnchor="middle" fontSize="6.5" fill="#9fb4ca" fontFamily="var(--mono)">3~ MOTOR</text>
        </>
      )}
    </svg>
  );
}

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
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">EXAMPLES · READY-MADE CIRCUITS</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Open an example in Circuit Studio.</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">Every example opens inside the editor. Change parts, rewire it, run it and save your own copy to My Projects.</p>
        </div>
        <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel px-3.5 py-2 font-mono text-[11px] text-slate-300"><CircuitBoard size={14} className="text-brand" /> {filtered.length} of {CIRCUITS.length} examples</span>
      </header>

      <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-line bg-panel/70 p-3 sm:flex-row sm:items-center">
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-line bg-ink/70 px-3 py-2.5 text-slate-400 focus-within:border-brand/50">
          <Search size={15} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search DOL, reversing, star-delta, PLC, timer…" aria-label="Search examples" className="w-full border-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
        </label>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" onClick={() => setGroup('ALL')} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${group === 'ALL' ? 'bg-brand text-[#1a0d02]' : 'border border-line text-slate-300 hover:border-brand/40'}`}>All</button>
          {GROUPS.map((g) => (
            <button key={g.key} type="button" onClick={() => setGroup(g.key)} className={`rounded-lg px-3 py-2 text-xs font-bold transition ${group === g.key ? 'text-[#08131f]' : 'border border-line text-slate-300 hover:border-brand/40'}`} style={group === g.key ? { background: GROUP_ACCENT[g.key] } : undefined}>{g.title}</button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {filtered.map((c) => (
          <article key={c.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-panel/80 shadow-card transition hover:border-brand/40">
            <button type="button" onClick={() => onOpenExample(c)} className="group block border-b border-line bg-[#07111d] p-3 text-left" aria-label={`Open ${c.title} in Circuit Studio`}>
              <CircuitThumb circuit={c} />
            </button>
            <div className="flex flex-1 flex-col p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="grid h-7 w-7 flex-none place-items-center rounded-lg font-mono text-[11px] font-extrabold" style={{ background: `${GROUP_ACCENT[c.group]}1c`, color: GROUP_ACCENT[c.group], border: `1px solid ${GROUP_ACCENT[c.group]}44` }}>{c.code}</span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">GROUP {c.group} · {c.spec}</span>
              </div>
              <h2 className="font-display text-lg font-bold leading-tight text-white">{c.title}</h2>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400">{c.short}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {c.tags.slice(0, 3).map((t) => <span key={t} className="rounded-md border border-line bg-ink/60 px-2 py-0.5 font-mono text-[9px] text-slate-400">{t}</span>)}
              </div>
              <button type="button" onClick={() => onOpenExample(c)} className="mt-4 inline-flex items-center justify-center gap-2 rounded-xl bg-brand/10 px-3 py-2.5 text-xs font-bold text-brand-soft ring-1 ring-brand/35 transition hover:bg-brand hover:text-[#1a0d02]">
                <Sparkles size={13} /> Open in Circuit Studio <ArrowRight size={13} />
              </button>
            </div>
          </article>
        ))}
      </div>
      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-10 text-center text-sm text-slate-400">
          <FolderOpen className="mx-auto mb-2 text-slate-500" size={22} /> No example matches your search.
        </div>
      )}
    </main>
  );
}

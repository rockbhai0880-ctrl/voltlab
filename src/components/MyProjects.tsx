import { ArrowRight, Clock, FolderOpen, Plus, Trash2, Wrench } from 'lucide-react';
import { deleteProject, useProjects, type SavedProject } from '../lib/projects';

function rel(at: number) {
  const m = Math.floor(Math.max(0, Date.now() - at) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

/** Tiny schematic preview of a saved project, drawn from its real components and wires. */
function ProjectThumb({ p }: { p: SavedProject }) {
  const comps = p.project.components.slice(0, 16);
  if (comps.length === 0) {
    return <div className="grid h-full min-h-[150px] place-items-center rounded-xl border border-dashed border-line font-mono text-[10px] text-slate-600">EMPTY SHEET</div>;
  }
  const xs = comps.map((c) => c.x);
  const ys = comps.map((c) => c.y);
  const minX = Math.min(...xs) - 80;
  const maxX = Math.max(...xs) + 80;
  const minY = Math.min(...ys) - 80;
  const maxY = Math.max(...ys) + 80;
  return (
    <svg viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`} preserveAspectRatio="xMidYMid meet" className="block h-[170px] w-full rounded-xl bg-[#07111d]" role="img" aria-label={`${p.name} preview`}>
      <defs>
        <pattern id={`pg-${p.id}`} width="24" height="24" patternUnits="userSpaceOnUse">
          <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#7fa5d0" strokeOpacity="0.08" strokeWidth="1.4" />
        </pattern>
      </defs>
      <rect x={minX} y={minY} width={maxX - minX} height={maxY - minY} fill={`url(#pg-${p.id})`} />
      {p.project.wires.slice(0, 40).map((w) => {
        const a = p.project.components.find((c) => c.id === w.from.comp);
        const b = p.project.components.find((c) => c.id === w.to.comp);
        if (!a || !b) return null;
        return <line key={w.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={w.color === 'blue' ? '#3b82f6' : w.color === 'pe' ? '#3fbf62' : w.color === 'red' ? '#ef5350' : '#c27a3d'} strokeWidth="3" strokeLinecap="round" opacity="0.75" />;
      })}
      {comps.map((c) => (
        <g key={c.id}>
          <rect x={c.x - 42} y={c.y - 34} width="84" height="68" rx="9" fill={c.kit === 'mcb' || c.kit === 'overload' ? '#cfd8e2' : c.kit === 'motor' ? '#132131' : '#17293c'} stroke={c.kit === 'motor' ? '#2dd4bf' : c.kit === 'supply' ? '#60a5fa' : '#587594'} strokeWidth="3" />
          <text x={c.x} y={c.y + 6} textAnchor="middle" fontSize="20" fill={c.kit === 'mcb' || c.kit === 'overload' ? '#0f2238' : '#e6eff8'} fontWeight="800">{c.label.split(/[·\s]/)[0].slice(0, 5)}</text>
        </g>
      ))}
    </svg>
  );
}

export function MyProjects({
  onOpenProject,
  onNewProject,
  onOpenExamples,
}: {
  onOpenProject: (p: SavedProject) => void;
  onNewProject: () => void;
  onOpenExamples: () => void;
}) {
  const projects = useProjects();

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">MY PROJECTS · SAVED WORK</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Your circuits live here.</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">Projects saved from Circuit Studio stay on this device and sync to your owner account. Open a project to continue editing in the editor.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={onOpenExamples} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-xs font-semibold text-slate-200 hover:border-brand/50"><FolderOpen size={14} /> Browse examples</button>
          <button type="button" onClick={onNewProject} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2.5 text-xs font-bold text-[#1a0d02] hover:bg-brand-soft"><Plus size={14} /> New blank project</button>
        </div>
      </header>

      {projects.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-line bg-panel/50 px-6 py-14 text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-brand/30 bg-brand/10 text-brand"><Wrench size={24} /></span>
          <h2 className="mt-4 font-display text-xl font-bold text-white">No saved projects yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">Open a blank editor to build a circuit, or start from one of the {21} examples. Press <b className="text-slate-200">Save project</b> in the editor and it will appear here.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button type="button" onClick={onNewProject} className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-4 py-2.5 text-xs font-bold text-[#1a0d02] hover:bg-brand-soft"><Plus size={14} /> Open blank editor</button>
            <button type="button" onClick={onOpenExamples} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-brand/50">Browse examples <ArrowRight size={13} /></button>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((p) => (
            <article key={p.id} className="flex flex-col overflow-hidden rounded-2xl border border-line bg-panel/80 shadow-card transition hover:border-brand/40">
              <button type="button" onClick={() => onOpenProject(p)} className="block border-b border-line bg-[#07111d] p-3" aria-label={`Open ${p.name}`}>
                <ProjectThumb p={p} />
              </button>
              <div className="flex flex-1 flex-col p-4">
                <h2 className="font-display text-lg font-bold leading-tight text-white">{p.name}</h2>
                <p className="mt-1 text-[11px] text-slate-500">Updated {rel(p.updatedAt)}{p.source ? ` · from ${p.source}` : ''}</p>
                <div className="mt-3 flex flex-wrap gap-1.5 font-mono text-[9.5px]">
                  <span className="rounded-md border border-line bg-ink/60 px-2 py-1 text-slate-300">{p.project.components.length} parts</span>
                  <span className="rounded-md border border-line bg-ink/60 px-2 py-1 text-slate-300">{p.project.wires.length} wires</span>
                  <span className="rounded-md border border-line bg-ink/60 px-2 py-1 text-slate-300">{p.settings.supplyV} V · {p.settings.loadPct * 100}% load</span>
                </div>
                <div className="mt-4 flex items-center gap-2">
                  <button type="button" onClick={() => onOpenProject(p)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand/10 px-3 py-2.5 text-xs font-bold text-brand-soft ring-1 ring-brand/35 transition hover:bg-brand hover:text-[#1a0d02]"><Wrench size={13} /> Open in editor</button>
                  <button type="button" onClick={() => { if (window.confirm(`Delete "${p.name}"? This cannot be undone.`)) deleteProject(p.id); }} className="grid h-10 w-10 place-items-center rounded-xl border border-red-500/25 text-red-300 transition hover:bg-red-500/10" aria-label={`Delete ${p.name}`} title="Delete project"><Trash2 size={15} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="mt-5 flex items-center gap-1.5 font-mono text-[10px] text-slate-600"><Clock size={12} /> Projects auto-save in the editor. Use Save project to store a named copy in this list.</p>
    </main>
  );
}

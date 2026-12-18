import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2, ChevronRight, Search, ShieldAlert, Stethoscope, Wrench, X, Zap } from 'lucide-react';
import { FAULTS, FAULT_CATEGORIES, type FaultCase, type FaultSeverity } from '../data/faults';
import { recordFaultRun } from '../lib/progress';

const SEV_STYLE: Record<FaultSeverity, string> = {
  critical: 'border-red-500/40 bg-red-500/10 text-red-300',
  high: 'border-orange-500/40 bg-orange-500/10 text-orange-300',
  medium: 'border-amber-400/40 bg-amber-400/10 text-amber-200',
};

export function FaultLibrary({ onSimulate, onOpenCircuit }: { onSimulate: (fault: FaultCase) => void; onOpenCircuit: (id: number) => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [severity, setSeverity] = useState<'All' | FaultSeverity>('All');
  const [selected, setSelected] = useState<FaultCase | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAULTS.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (severity !== 'All' && f.severity !== severity) return false;
      if (q) {
        const hay = `${f.title} ${f.category} ${f.cause} ${f.symptoms.join(' ')} ${f.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [query, category, severity]);

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">FAULT LIBRARY · REAL BREAKDOWNS</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">What went wrong? Find it fast.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Real motor-control faults with symptoms, root cause, protection behaviour, safe diagnosis steps and the repair. Open a case and simulate it in Circuit Studio.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-xs text-slate-400">
          <ShieldAlert size={14} className="text-brand" />
          <span><b className="text-white">{filtered.length}</b> of {FAULTS.length} cases</span>
        </div>
      </header>

      <section className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-panel/80 p-4">
        <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-line bg-ink px-3 py-2.5 focus-within:border-brand/60">
          <Search size={15} className="text-slate-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search symptom: no start, trips, overheats, reverse…" aria-label="Search faults" className="w-full border-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600" />
          {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-slate-500 hover:text-white"><X size={14} /></button>}
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Fault category" className="rounded-xl border border-line bg-ink px-3 py-2.5 text-xs text-slate-200 outline-none focus:border-brand/60">
          <option value="All">All categories</option>
          {FAULT_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-1.5">
          {(['All', 'critical', 'high', 'medium'] as const).map((s) => (
            <button key={s} type="button" onClick={() => setSeverity(s)} className={`rounded-lg border px-3 py-2 text-[11px] font-semibold capitalize transition ${severity === s ? 'border-brand/60 bg-brand/15 text-brand-soft' : 'border-line bg-ink text-slate-400 hover:text-slate-200'}`}>
              {s === 'All' ? 'All levels' : s}
            </button>
          ))}
        </div>
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((f) => (
          <article key={f.id} className="flex flex-col rounded-2xl border border-line bg-panel/85 p-4 transition duration-200 hover:-translate-y-0.5 hover:border-brand/45 hover:shadow-card">
            <div className="flex items-start justify-between gap-2">
              <span className="rounded-md border border-line bg-ink px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">{f.category}</span>
              <span className={`rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${SEV_STYLE[f.severity]}`}>{f.severity}</span>
            </div>
            <h3 className="mt-3 font-display text-lg font-semibold leading-snug text-white">{f.title}</h3>
            <ul className="mt-2 flex flex-1 flex-col gap-1.5">
              {f.symptoms.slice(0, 2).map((s) => (
                <li key={s} className="flex items-start gap-2 text-xs leading-relaxed text-slate-400">
                  <span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-brand" />{s}
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-2">
              <button type="button" onClick={() => setSelected(f)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-bold text-brand-soft transition hover:bg-brand/20">
                Open case <ChevronRight size={13} />
              </button>
              {f.inject && (
                <button type="button" onClick={() => { recordFaultRun(f.title); onSimulate(f); }} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-brand/50 hover:text-white" title="Simulate this fault in Circuit Studio">
                  <Zap size={13} /> Simulate
                </button>
              )}
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line py-16 text-center">
          <AlertTriangle size={26} className="mx-auto text-slate-600" />
          <h3 className="mt-3 font-display text-lg font-semibold text-white">No fault cases match</h3>
          <p className="mt-1 text-sm text-slate-400">Try a different symptom or clear the filters.</p>
        </div>
      )}

      {selected && (
        <FaultDetail
          fault={selected}
          onClose={() => setSelected(null)}
          onSimulate={() => { recordFaultRun(selected.title); onSimulate(selected); }}
          onOpenCircuit={() => onOpenCircuit(selected.circuitId)}
        />
      )}
    </main>
  );
}

function FaultDetail({ fault, onClose, onSimulate, onOpenCircuit }: { fault: FaultCase; onClose: () => void; onSimulate: () => void; onOpenCircuit: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={fault.title} onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl border border-line bg-[#0b131f] shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-[#0b131f]/95 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand"><Stethoscope size={14} /> Fault case · {fault.category}</div>
          <button type="button" onClick={onClose} aria-label="Close fault case" className="grid h-8 w-8 place-items-center rounded-lg border border-line text-slate-400 hover:border-brand/50 hover:text-white"><X size={16} /></button>
        </div>
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-md border px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider ${SEV_STYLE[fault.severity]}`}>{fault.severity} severity</span>
            {fault.tags.map((t) => <span key={t} className="rounded-md border border-line bg-ink px-2 py-0.5 font-mono text-[9px] text-slate-400">{t}</span>)}
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-white sm:text-3xl">{fault.title}</h2>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-line bg-panel/70 p-4">
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"><AlertTriangle size={13} className="text-red-400" /> Symptoms you see</h3>
              <ul className="flex flex-col gap-2">
                {fault.symptoms.map((s) => <li key={s} className="flex items-start gap-2 text-xs leading-relaxed text-slate-300"><span className="mt-1.5 h-1 w-1 flex-none rounded-full bg-red-400" />{s}</li>)}
              </ul>
            </section>
            <section className="rounded-2xl border border-line bg-panel/70 p-4">
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"><Stethoscope size={13} className="text-brand" /> Root cause</h3>
              <p className="text-xs leading-relaxed text-slate-300">{fault.cause}</p>
              <h3 className="mb-1.5 mt-4 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"><ShieldAlert size={13} className="text-amber-300" /> Protection</h3>
              <p className="text-xs leading-relaxed text-slate-300">{fault.protection}</p>
            </section>
          </div>

          <section className="mt-4 rounded-2xl border border-line bg-panel/70 p-4">
            <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"><CheckCircle2 size={13} className="text-emerald-400" /> Safe diagnosis steps</h3>
            <ol className="flex flex-col gap-2">
              {fault.diagnosis.map((d, i) => (
                <li key={d} className="flex items-start gap-3 text-xs leading-relaxed text-slate-300">
                  <span className="grid h-5 w-5 flex-none place-items-center rounded-full border border-brand/40 bg-brand/10 font-mono text-[10px] font-bold text-brand-soft">{i + 1}</span>
                  {d}
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
            <h3 className="mb-1.5 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300"><Wrench size={13} /> Repair</h3>
            <p className="text-xs leading-relaxed text-slate-200">{fault.fix}</p>
          </section>

          <div className="mt-5 flex flex-wrap gap-2">
            {fault.inject && (
              <button type="button" onClick={onSimulate} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-[#1a0d02] transition hover:bg-brand-soft">
                <Zap size={15} /> Simulate in Circuit Studio
              </button>
            )}
            <button type="button" onClick={onOpenCircuit} className="inline-flex items-center justify-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-brand/50 hover:text-white">
              Open related circuit <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

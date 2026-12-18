import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Cpu,
  Filter,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { PARTS, PART_BRANDS, PART_CATEGORIES, type Part, type PartCategory } from '../data/components';
import { DeviceArt, Pinout } from './DeviceArt';

type SortKey = 'current' | 'name' | 'brand';

export function ComponentLibrary({ onOpenStudio }: { onOpenStudio: () => void }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | PartCategory>('All');
  const [brand, setBrand] = useState('All');
  const [maxCurrent, setMaxCurrent] = useState(40);
  const [coil, setCoil] = useState<'any' | '24' | '230' | 'none'>('any');
  const [sort, setSort] = useState<SortKey>('current');
  const [selected, setSelected] = useState<Part | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = PARTS.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (brand !== 'All' && p.brand !== brand) return false;
      if (p.ratedA > maxCurrent) return false;
      if (coil === '24' && p.coilV !== 24) return false;
      if (coil === '230' && p.coilV !== 230 && p.coilV !== 220) return false;
      if (coil === 'none' && p.coilV != null) return false;
      if (q) {
        const hay = `${p.brand} ${p.model} ${p.name} ${p.series} ${p.tags.join(' ')} ${p.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return list.sort((a, b) => {
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'brand') return a.brand.localeCompare(b.brand) || a.model.localeCompare(b.model);
      return a.ratedA - b.ratedA;
    });
  }, [query, category, brand, maxCurrent, coil, sort]);

  const reset = () => {
    setQuery('');
    setCategory('All');
    setBrand('All');
    setMaxCurrent(40);
    setCoil('any');
    setSort('current');
  };

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">COMPONENT LIBRARY · PARAMETRIC SEARCH</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Real parts. Real datasheets.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Search contactors, overloads, drives, motors and PLCs by brand, current, coil voltage and function. Open any part for its datasheet, pinout and wiring role.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-xs text-slate-400">
          <Cpu size={14} className="text-brand" />
          <span><b className="text-white">{filtered.length}</b> of {PARTS.length} parts</span>
        </div>
      </header>

      <section className="mb-5 rounded-2xl border border-line bg-panel/80 p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-3">
          <label className="flex min-w-[220px] flex-1 items-center gap-2 rounded-xl border border-line bg-ink px-3 py-2.5 focus-within:border-brand/60">
            <Search size={15} className="text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search LC1D18, ATV320, overload, S7-1200…"
              aria-label="Search components"
              className="w-full border-0 bg-transparent text-sm text-white outline-none placeholder:text-slate-600"
            />
            {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-slate-500 hover:text-white"><X size={14} /></button>}
          </label>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-ink px-3 py-2 text-xs text-slate-400">
            <SlidersHorizontal size={14} className="text-brand" />
            <span>Parametric filters</span>
          </div>
          <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-slate-300 hover:border-brand/50 hover:text-white">
            <RotateCcw size={13} /> Reset
          </button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Category
            <select value={category} onChange={(e) => setCategory(e.target.value as 'All' | PartCategory)} className="rounded-lg border border-line bg-ink px-2.5 py-2 text-xs font-medium normal-case tracking-normal text-slate-200 outline-none focus:border-brand/60">
              <option value="All">All categories</option>
              {PART_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Brand
            <select value={brand} onChange={(e) => setBrand(e.target.value)} className="rounded-lg border border-line bg-ink px-2.5 py-2 text-xs font-medium normal-case tracking-normal text-slate-200 outline-none focus:border-brand/60">
              <option value="All">All brands</option>
              {PART_BRANDS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Coil voltage
            <select value={coil} onChange={(e) => setCoil(e.target.value as typeof coil)} className="rounded-lg border border-line bg-ink px-2.5 py-2 text-xs font-medium normal-case tracking-normal text-slate-200 outline-none focus:border-brand/60">
              <option value="any">Any coil</option>
              <option value="24">24 V DC</option>
              <option value="230">220–230 V AC</option>
              <option value="none">No coil (power parts)</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Max rated current · <span className="text-brand">{maxCurrent} A</span>
            <input type="range" min={5} max={40} step={1} value={maxCurrent} onChange={(e) => setMaxCurrent(Number(e.target.value))} className="mt-2 accent-[#ff7a1a]" aria-label="Maximum rated current" />
          </label>
          <label className="flex flex-col gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            Sort by
            <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} className="rounded-lg border border-line bg-ink px-2.5 py-2 text-xs font-medium normal-case tracking-normal text-slate-200 outline-none focus:border-brand/60">
              <option value="current">Rated current (low → high)</option>
              <option value="name">Name (A → Z)</option>
              <option value="brand">Brand (A → Z)</option>
            </select>
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(['All', ...PART_CATEGORIES] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition ${category === c ? 'border-brand/60 bg-brand/15 text-brand-soft' : 'border-line bg-ink text-slate-400 hover:border-slate-600 hover:text-slate-200'}`}
            >
              {c}
            </button>
          ))}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-line py-16 text-center">
          <Filter size={26} className="mx-auto text-slate-600" />
          <h3 className="mt-3 font-display text-lg font-semibold text-white">No parts match these limits</h3>
          <p className="mt-1 text-sm text-slate-400">Raise the current limit or clear a filter.</p>
          <button type="button" onClick={reset} className="mt-4 rounded-lg border border-line px-4 py-2 text-xs font-semibold text-slate-200 hover:border-brand/50">Reset filters</button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((p) => (
            <article key={p.id} className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-panel/85 transition duration-200 hover:-translate-y-0.5 hover:border-brand/50 hover:shadow-glow">
              <button type="button" onClick={() => setSelected(p)} className="relative block w-full border-b border-line bg-[radial-gradient(circle_at_50%_20%,rgba(255,122,26,0.12),transparent_65%)] px-4 pb-2 pt-3 text-left">
                <span className="absolute left-3 top-3 rounded-md border border-line bg-ink/80 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-slate-400">{p.category}</span>
                <DeviceArt kind={p.art} className="mx-auto h-36 w-full max-w-[230px] transition duration-300 group-hover:scale-[1.04]" />
              </button>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-brand">{p.brand}</span>
                    <h3 className="mt-0.5 font-display text-base font-semibold leading-tight text-white">{p.name}</h3>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{p.model}</p>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-400">{p.description}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md border border-line bg-ink px-2 py-1 font-mono text-[10px] text-slate-300">{p.ratedA} A</span>
                  {p.coilV != null && <span className="rounded-md border border-line bg-ink px-2 py-1 font-mono text-[10px] text-slate-300">{p.coilV} V coil</span>}
                  {p.kw != null && <span className="rounded-md border border-line bg-ink px-2 py-1 font-mono text-[10px] text-slate-300">{p.kw} kW</span>}
                  {p.breakingKa != null && <span className="rounded-md border border-line bg-ink px-2 py-1 font-mono text-[10px] text-slate-300">{p.breakingKa} kA</span>}
                </div>
                <div className="mt-4 flex items-center gap-2 pt-1">
                  <button type="button" onClick={() => setSelected(p)} className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-brand/40 bg-brand/10 px-3 py-2 text-xs font-bold text-brand-soft transition hover:bg-brand/20">
                    <BookOpen size={13} /> Datasheet
                  </button>
                  <button type="button" onClick={onOpenStudio} title="Open Circuit Studio" className="inline-flex items-center justify-center rounded-lg border border-line px-3 py-2 text-slate-300 transition hover:border-brand/50 hover:text-white">
                    <Wrench size={13} />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selected && <Datasheet part={selected} onClose={() => setSelected(null)} onOpenStudio={onOpenStudio} />}
    </main>
  );
}

function Datasheet({ part, onClose, onOpenStudio }: { part: Part; onClose: () => void; onOpenStudio: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={`${part.name} datasheet`} onClick={onClose}>
      <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-t-3xl border border-line bg-[#0b131f] shadow-2xl sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-[#0b131f]/95 px-5 py-3 backdrop-blur">
          <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
            <BookOpen size={14} /> Datasheet · {part.brand}
          </div>
          <button type="button" onClick={onClose} aria-label="Close datasheet" className="grid h-8 w-8 place-items-center rounded-lg border border-line text-slate-400 hover:border-brand/50 hover:text-white"><X size={16} /></button>
        </div>

        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div>
            <div className="rounded-2xl border border-line bg-[radial-gradient(circle_at_50%_25%,rgba(255,122,26,0.16),transparent_65%)] p-4">
              <DeviceArt kind={part.art} className="mx-auto h-48 w-full max-w-[300px]" />
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold leading-tight text-white">{part.name}</h2>
            <p className="mt-1 font-mono text-xs text-brand-soft">{part.brand} · {part.model}</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{part.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {part.tags.map((t) => <span key={t} className="rounded-md border border-line bg-ink px-2 py-1 font-mono text-[10px] text-slate-400">{t}</span>)}
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-panel p-3"><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">Rated current</span><b className="font-mono text-lg text-white">{part.ratedA} A</b></div>
              <div className="rounded-xl border border-line bg-panel p-3"><span className="block text-[9px] font-bold uppercase tracking-wider text-slate-500">Rated voltage</span><b className="font-mono text-lg text-white">{part.voltage} V</b></div>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <section>
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400"><Zap size={13} className="text-brand" /> Technical specifications</h3>
              <div className="overflow-hidden rounded-xl border border-line">
                <table className="w-full border-collapse text-left text-xs">
                  <tbody>
                    {part.specs.map((s, i) => (
                      <tr key={s.label} className={i % 2 === 0 ? 'bg-panel/70' : 'bg-ink/60'}>
                        <th scope="row" className="w-[46%] border-b border-line/60 px-3 py-2 font-medium text-slate-400">{s.label}</th>
                        <td className="border-b border-line/60 px-3 py-2 font-mono text-[11px] text-slate-100">{s.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section>
              <h3 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400"><Cpu size={13} className="text-brand" /> Pinout & terminals</h3>
              <Pinout pins={part.pins} />
              <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
                {part.pins.map((pin) => (
                  <div key={pin.id} className="flex items-center gap-2 rounded-lg border border-line/70 bg-ink/60 px-2.5 py-1.5 text-[11px]">
                    <code className="min-w-[38px] rounded bg-panel2 px-1.5 py-0.5 text-center font-mono text-[10px] font-bold text-brand-soft">{pin.label}</code>
                    <span className="text-slate-300">{pin.name}</span>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onOpenStudio} className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-bold text-[#1a0d02] transition hover:bg-brand-soft">
                Open Circuit Studio <ArrowRight size={15} />
              </button>
              <button type="button" onClick={onClose} className="rounded-xl border border-line px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-600 hover:text-white">Close</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

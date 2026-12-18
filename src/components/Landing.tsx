import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ArrowRight, BookOpen, CircuitBoard, FolderOpen, Layers, Play, Wrench, Zap } from 'lucide-react';

export function Landing({
  onOpenEditor,
  onOpenExamples,
  onOpenProjects,
}: {
  onOpenEditor: () => void;
  onOpenExamples: () => void;
  onOpenProjects: () => void;
}) {
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.landing-eyebrow, .landing-title, .landing-lead, .landing-actions, .landing-stats', { y: 18, opacity: 0, duration: 0.65, stagger: 0.08, ease: 'power3.out' });
      gsap.from('.landing-preview', { x: 24, opacity: 0, duration: 0.8, delay: 0.15, ease: 'power3.out' });
      gsap.from('.feature-card', { y: 22, opacity: 0, duration: 0.55, stagger: 0.07, delay: 0.2, ease: 'power2.out', clearProps: 'transform,opacity' });
    }, rootRef);
    return () => ctx.revert();
  }, []);

  return (
    <main ref={rootRef} className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <section className="grid items-center gap-8 py-4 lg:grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] lg:gap-10 lg:py-8">
        <div className="relative">
          <div className="pointer-events-none absolute -left-40 top-0 h-96 w-96 rounded-full bg-brand/10 blur-[110px]" />
          <span className="landing-eyebrow inline-flex items-center gap-2 rounded-full border border-brand/35 bg-brand/[0.08] px-3 py-1.5 font-mono text-[10px] font-bold uppercase tracking-[0.15em] text-brand-soft">
            <i className="h-1.5 w-1.5 rounded-full bg-brand shadow-[0_0_10px_ff7a1a]" /> CIRCUIT EDITOR FOR MOTOR CONTROL
          </span>
          <h1 className="landing-title mt-5 font-display text-[42px] font-bold leading-[1.02] tracking-[-0.035em] text-white sm:text-6xl xl:text-7xl">
            Build circuits.<br /><span className="text-gradient-orange">Run them.</span>
          </h1>
          <p className="landing-lead mt-5 max-w-xl text-sm leading-relaxed text-slate-400 sm:text-base">
            VoltLab Sim is a motor-control circuit editor. Open a blank sheet or load an example, place real components, draw traceable wires, then run the simulation with meters, faults and a live motor.
          </p>
          <div className="landing-actions mt-7 flex flex-wrap gap-3">
            <button type="button" onClick={onOpenEditor} className="inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3.5 text-sm font-bold text-[#1a0d02] shadow-glow transition hover:-translate-y-0.5 hover:bg-brand-soft">
              <Wrench size={16} /> Open Circuit Studio
            </button>
            <button type="button" onClick={onOpenExamples} className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel/70 px-5 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-brand/50 hover:text-white">
              <BookOpen size={16} className="text-brand" /> Browse examples
            </button>
            <button type="button" onClick={onOpenProjects} className="inline-flex items-center gap-1.5 rounded-xl px-4 py-3.5 text-sm font-semibold text-brand-soft transition hover:text-white">
              My projects <ArrowRight size={15} />
            </button>
          </div>
          <div className="landing-stats mt-9 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-5">
            <div><b className="block font-display text-2xl font-bold text-white">1</b><span className="text-xs text-slate-500">Editor with every tool</span></div>
            <div><b className="block font-display text-2xl font-bold text-white">21</b><span className="text-xs text-slate-500">Examples to edit</span></div>
            <div><b className="block font-display text-2xl font-bold text-white">20–220%</b><span className="text-xs text-slate-500">Manual zoom</span></div>
          </div>
        </div>

        <div className="landing-preview relative">
          <div className="relative overflow-hidden rounded-3xl border border-line bg-[linear-gradient(155deg,#101b2a,#080e17_75%)] p-4 shadow-card sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex gap-1"><i className="h-2 w-2 rounded-full bg-red-400/80" /><i className="h-2 w-2 rounded-full bg-amber-400/80" /><i className="h-2 w-2 rounded-full bg-emerald-400/80" /></span>
                <span className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">CIRCUIT STUDIO · WIRING VIEW</span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300"><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Ready</span>
            </div>

            <svg viewBox="0 0 560 330" className="block h-auto w-full rounded-2xl border border-line/70 bg-[#060c14]" role="img" aria-label="Circuit Studio preview with supply, protection, contactor, motor and instrument panel">
              <defs>
                <pattern id="land-grid2" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M 24 0 L 0 0 0 24" fill="none" stroke="#7da0c4" strokeOpacity="0.07" strokeWidth="1" /></pattern>
                <linearGradient id="land-rail2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#b6c2ce" /><stop offset="0.5" stopColor="#7e8b99" /><stop offset="1" stopColor="#5d6b7a" /></linearGradient>
              </defs>
              <rect width="560" height="330" fill="url(#land-grid2)" />
              {/* toolbar strip */}
              <g fontFamily="var(--mono)" fontSize="8" fill="#9fb4ca">
                <rect x="16" y="12" width="528" height="26" rx="8" fill="#0b1725" stroke="#22384f" />
                <text x="28" y="29" fill="#5eead4">Schematic</text><text x="86" y="29">Wiring</text><text x="130" y="29">3D</text>
                <text x="196" y="29">↶ Undo</text><text x="244" y="29">↷ Redo</text><text x="292" y="29">⟳ Rotate</text><text x="352" y="29">Zoom 100%</text>
                <text x="440" y="29" fill="#fbbf24">Speed 1×</text>
              </g>
              {/* DIN rail */}
              <rect x="26" y="76" width="380" height="84" rx="5" fill="url(#land-rail2)" opacity="0.55" />
              {Array.from({ length: 20 }).map((_, i) => <rect key={i} x={36 + i * 19} y="86" width="7" height="64" rx="3.5" fill="#08111b" opacity="0.6" />)}
              <text x="34" y="172" fontSize="6.5" fill="#9fb4ca" fontFamily="var(--mono)" opacity="0.65">DIN RAIL · 35 mm</text>
              {/* devices on rail */}
              <g>
                <rect x="40" y="84" width="62" height="68" rx="7" fill="#162536" stroke="#4b6580" strokeWidth="1.5" />
                <text x="71" y="106" textAnchor="middle" fontSize="8" fill="#93c5fd" fontFamily="var(--mono)" fontWeight="800">415 V</text>
                <text x="71" y="120" textAnchor="middle" fontSize="6" fill="#9fb4ca" fontFamily="var(--mono)">SUPPLY</text>
                <rect x="122" y="84" width="56" height="68" rx="7" fill="#dbe3eb" stroke="#9aa8b8" strokeWidth="1.5" />
                <rect x="130" y="92" width="40" height="16" rx="3" fill="#f8fafc" stroke="#cbd5e1" />
                <text x="150" y="104" textAnchor="middle" fontSize="8" fill="#1e293b" fontFamily="var(--mono)" fontWeight="800">C16</text>
                <rect x="136" y="114" width="28" height="20" rx="3" fill="#111a25" /><rect x="141" y="117" width="18" height="14" rx="2" fill="#ff7a1a" />
                <rect x="196" y="80" width="66" height="76" rx="8" fill="#1a2535" stroke="#3a4a5f" strokeWidth="1.5" />
                <rect x="206" y="90" width="46" height="18" rx="3" fill="#0a111a" stroke="#2b3a4d" />
                <text x="229" y="102" textAnchor="middle" fontSize="7.5" fill="#e2e8f0" fontFamily="var(--mono)" fontWeight="800">LC1D18</text>
                <rect x="212" y="116" width="34" height="22" rx="3" fill="#ff7a1a" /><circle cx="229" cy="148" r="3.5" fill="#22c55e" />
                <rect x="280" y="86" width="54" height="64" rx="7" fill="#1a2535" stroke="#3a4a5f" strokeWidth="1.5" />
                <text x="307" y="100" textAnchor="middle" fontSize="7" fill="#e2e8f0" fontFamily="var(--mono)" fontWeight="800">LRD16</text>
                <circle cx="295" cy="122" r="9" fill="#0b131d" stroke="#ff7a1a" strokeWidth="1.8" /><circle cx="318" cy="122" r="8" fill="#0b131d" stroke="#4b5d73" strokeWidth="1.5" />
              </g>
              {/* wires: power */}
              {[
                'M 102 92 H 122', 'M 178 96 H 196', 'M 262 96 H 280',
                'M 307 150 V 206 H 412 V 214',
              ].map((d, i) => <path key={d} d={d} fill="none" stroke={['#c27a3d', '#c27a3d', '#c27a3d', '#c27a3d'][i]} strokeWidth="3" strokeLinecap="round" />)}
              <path d="M 307 150 V 206 H 412 V 214" fill="none" stroke="#ffb066" strokeWidth="1.2" strokeDasharray="2 10" className="flow-line" />
              {/* motor in front, below rail */}
              <g>
                <circle cx="438" cy="256" r="43" fill="#132131" stroke="#ff7a1a" strokeWidth="2.4" />
                <circle cx="438" cy="256" r="28" fill="none" stroke="#3a4f68" strokeWidth="3" strokeDasharray="8 6" className="flow-line" />
                <text x="438" y="263" textAnchor="middle" fontSize="21" fill="#fff" fontWeight="800" fontFamily="var(--mono)">M</text>
                <text x="438" y="318" textAnchor="middle" fontSize="7.5" fill="#e2e8f0" fontFamily="var(--mono)">M3~ · 3 kW · 1440 rpm</text>
              </g>
              {/* instrument pop-up */}
              <g>
                <rect x="452" y="46" width="94" height="90" rx="10" fill="#0e1d2d" stroke="#2b4560" strokeWidth="1.4" />
                <text x="462" y="61" fontSize="6.5" fill="#5eead4" fontFamily="var(--mono)" fontWeight="800">MULTIMETER</text>
                <rect x="460" y="68" width="78" height="34" rx="5" fill="#b9c79a" stroke="#1b2a33" strokeWidth="1.4" />
                <text x="532" y="84" textAnchor="end" fontSize="6" fill="#2d3f20" fontFamily="var(--mono)" fontWeight="800">~ AC AUTO</text>
                <text x="532" y="98" textAnchor="end" fontSize="15" fill="#16220e" fontFamily="var(--mono)" fontWeight="800">230 V</text>
                <text x="462" y="118" fontSize="6" fill="#9fb4ca" fontFamily="var(--mono)">RED → KM1·A1</text>
                <text x="462" y="128" fontSize="6" fill="#9fb4ca" fontFamily="var(--mono)">BLK → N</text>
              </g>
              {/* buttons row */}
              <g>
                <circle cx="84" cy="250" r="25" fill="#0a111a" stroke="#3a4a5f" strokeWidth="3" /><circle cx="84" cy="250" r="18" fill="#dc2626" /><text x="84" y="256" textAnchor="middle" fontSize="15" fill="#fff" fontWeight="800">O</text>
                <text x="84" y="290" textAnchor="middle" fontSize="7.5" fill="#fca5a5" fontFamily="var(--mono)">STOP · SB1</text>
                <circle cx="154" cy="250" r="25" fill="#0a111a" stroke="#3a4a5f" strokeWidth="3" /><circle cx="154" cy="250" r="18" fill="#16a34a" /><text x="154" y="257" textAnchor="middle" fontSize="16" fill="#fff" fontWeight="800">I</text>
                <text x="154" y="290" textAnchor="middle" fontSize="7.5" fill="#86efac" fontFamily="var(--mono)">START · SB2</text>
                <path d="M 154 225 V 178 H 196" fill="none" stroke="#ef5350" strokeWidth="1.8" opacity="0.85" />
                <path d="M 262 140 C 214 160 214 226 179 246" fill="none" stroke="#ef5350" strokeWidth="1.8" opacity="0.75" />
              </g>
            </svg>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-line bg-ink/60 p-2.5"><span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Zap size={11} className="text-brand" /> Blank start</span><b className="mt-0.5 block text-sm text-white">Empty sheet</b></div>
              <div className="rounded-xl border border-line bg-ink/60 p-2.5"><span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><Layers size={11} className="text-brand" /> Views</span><b className="mt-0.5 block text-sm text-white">2D · 3D · Portrait</b></div>
              <div className="rounded-xl border border-line bg-ink/60 p-2.5"><span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-slate-500"><CircuitBoard size={11} className="text-brand" /> Tools</span><b className="mt-0.5 block text-sm text-white">Undo · Rotate · Zoom</b></div>
            </div>
            <button type="button" onClick={onOpenEditor} className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-brand/40 bg-brand/10 px-4 py-2.5 text-xs font-bold text-brand-soft transition hover:bg-brand/20">
              <Play size={13} /> Open the blank editor <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </section>

      <section className="mt-8 sm:mt-12">
        <span className="inline-flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-brand"><SparklesIcon /> HOW THE WORKSPACE IS ORGANISED</span>
        <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">Four pages. One main editor.</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <button type="button" onClick={onOpenEditor} className="feature-card rounded-2xl border border-line bg-panel/80 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand/45">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand"><Wrench size={18} /></span>
            <h3 className="mt-3 font-display text-lg font-bold text-white">Circuit Studio</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">The editor opens blank. Add parts from the library inside it, wire terminals, edit properties and run the simulation.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-soft">Open editor <ArrowRight size={13} /></span>
          </button>
          <button type="button" onClick={onOpenExamples} className="feature-card rounded-2xl border border-line bg-panel/80 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand/45">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand"><BookOpen size={18} /></span>
            <h3 className="mt-3 font-display text-lg font-bold text-white">Examples</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">All 21 example circuits live in one list with a diagram on each card. Pick one and it opens in Circuit Studio.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-soft">See examples <ArrowRight size={13} /></span>
          </button>
          <button type="button" onClick={onOpenProjects} className="feature-card rounded-2xl border border-line bg-panel/80 p-5 text-left transition hover:-translate-y-0.5 hover:border-brand/45">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-brand/30 bg-brand/10 text-brand"><FolderOpen size={18} /></span>
            <h3 className="mt-3 font-display text-lg font-bold text-white">My Projects</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">Your saved circuits with a preview, part count and wire count. Open one to continue where you stopped.</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-soft">Open projects <ArrowRight size={13} /></span>
          </button>
          <div className="feature-card rounded-2xl border border-line bg-panel/80 p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl border border-sky-500/30 bg-sky-500/10 text-sky-300"><Zap size={18} /></span>
            <h3 className="mt-3 font-display text-lg font-bold text-white">Inside the editor</h3>
            <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-400">
              <li>Schematic, wiring and 3D views, landscape or portrait.</li>
              <li>Wheel or pinch zoom from 20% to 220%. Drag to pan.</li>
              <li>Undo, redo, rotate, duplicate, delete and place on grid.</li>
              <li>Add a multimeter or oscilloscope as a part and wire its probes.</li>
              <li>Simulation speed, DRC, fault injection and live readings.</li>
            </ul>
          </div>
        </div>
      </section>
    </main>
  );
}

function SparklesIcon() {
  return <Zap size={13} />;
}

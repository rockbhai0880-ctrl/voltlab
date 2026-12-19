import {
  ArrowLeft,
  Cable,
  CheckCircle2,
  CircuitBoard,
  Gauge,
  Info,
  Minus,
  Plus,
  RotateCcw,
  Workflow,
  Zap,
} from 'lucide-react';
import { CIRCUITS, getGroup, type Circuit, type GroupKey, type ViewMode } from '../data/circuits';
import type { useSimulation } from '../simulation/engine';
import { SchematicView } from './SchematicView';
import { WiringView } from './WiringView';
import { LadderView } from './LadderView';
import { ControlPanel } from './ControlPanel';
import { RealView } from './RealView';
import { MotorChart } from './MotorChart';

const GROUP_ACCENT: Record<GroupKey, string> = { A: '#2dd4bf', B: '#fb923c', C: '#a78bfa', D: '#38bdf8', E: '#f472b6', F: '#facc15' };

export function Lab({
  circuit,
  view,
  zoom,
  setZoom,
  state,
  dispatch,
  selectView,
  goOverview,
  openCircuit,
  completed,
  onComplete,
}: {
  circuit: Circuit;
  view: ViewMode;
  zoom: number;
  setZoom: (fn: (z: number) => number) => void;
  state: ReturnType<typeof useSimulation>['state'];
  dispatch: ReturnType<typeof useSimulation>['dispatch'];
  selectView: (v: ViewMode) => void;
  goOverview: () => void;
  openCircuit: (id: number) => void;
  completed: boolean;
  onComplete: () => void;
}) {
  const group = getGroup(circuit.group);
  const accent = GROUP_ACCENT[circuit.group];
  const tabs: { id: ViewMode; label: string; icon: typeof CircuitBoard; enabled: boolean; hint: string }[] = [
    { id: 'schematic', label: 'Schematic', icon: CircuitBoard, enabled: circuit.views.includes('schematic'), hint: 'Live schematic diagram' },
    { id: 'wiring', label: 'Wiring', icon: Cable, enabled: circuit.views.includes('wiring'), hint: 'DIN rail wiring layout' },
    { id: 'ladder', label: 'Ladder', icon: Workflow, enabled: circuit.views.includes('ladder'), hint: 'PLC ladder logic' },
    { id: 'real', label: 'Real panel', icon: Gauge, enabled: circuit.views.includes('real'), hint: 'Real look, with live push buttons' },
  ];
  const activeTab = tabs.find((t) => t.id === view) ?? tabs[0];
  const next = CIRCUITS.find((c) => c.id === circuit.id + 1);
  const prev = CIRCUITS.find((c) => c.id === circuit.id - 1);
  const hasMotor = circuit.group !== 'E';

  return (
    <main className="lab mx-auto max-w-[1560px] px-3.5 pb-12 pt-4 sm:px-5 lg:px-8">
      <div className="lab-top mb-3 flex items-center justify-between">
        <button type="button" className="back-btn inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white" onClick={goOverview}><ArrowLeft size={15} /> All circuits</button>
        <div className="lab-nav flex items-center gap-1.5">
          {completed && <span className="mr-1 inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[9px] font-bold uppercase tracking-wider text-emerald-300"><CheckCircle2 size={11} /> Completed</span>}
          {prev && <button type="button" className="lab-nav-btn rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-[10px] text-slate-400 hover:border-brand/50 hover:text-brand-soft" onClick={() => openCircuit(prev.id)} title={prev.title}>← {prev.code}</button>}
          {next && <button type="button" className="lab-nav-btn rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-[10px] text-slate-400 hover:border-brand/50 hover:text-brand-soft" onClick={() => openCircuit(next.id)} title={next.title}>{next.code} →</button>}
        </div>
      </div>

      <div className="lab-head mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="lab-title flex min-w-0 items-start gap-3.5">
          <span className="num-badge lg inline-grid min-w-[52px] place-items-center rounded-2xl px-2 py-1.5 font-mono text-xl font-extrabold text-[#1a0d02]" style={{ background: accent }}>{circuit.code}</span>
          <div className="min-w-0">
            <span className="font-mono text-[9px] font-extrabold uppercase tracking-[0.15em]" style={{ color: accent }}>{group.eyebrow}</span>
            <h1 className="mt-0.5 font-display text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">{circuit.title}</h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-400 sm:text-sm">{circuit.short}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="lab-tags flex flex-wrap gap-1.5">
            {circuit.tags.map((t) => <span key={t} className="rounded-md border border-line bg-panel px-2 py-1 font-mono text-[9px] text-slate-300">{t}</span>)}
          </div>
          <button
            type="button"
            onClick={onComplete}
            disabled={completed}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-[11px] font-bold transition ${completed ? 'cursor-default border border-emerald-500/35 bg-emerald-500/10 text-emerald-300' : 'bg-brand text-[#1a0d02] hover:bg-brand-soft'}`}
          >
            <CheckCircle2 size={13} /> {completed ? 'Completed' : 'Mark complete'}
          </button>
        </div>
      </div>

      <div className="view-bar mb-3 flex flex-wrap items-center justify-between gap-2.5">
        <div className="view-tabs inline-flex gap-1 rounded-xl border border-line bg-panel p-1" role="tablist" aria-label="Diagram views">
          {tabs.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={view === t.id}
                className={`view-tab inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[11px] font-bold transition disabled:cursor-not-allowed disabled:opacity-35 ${view === t.id ? 'bg-brand/15 text-brand-soft shadow-[inset_0_0_0_1px_rgba(255,122,26,0.35)]' : 'text-slate-400 hover:text-white'}`}
                disabled={!t.enabled}
                title={t.enabled ? t.hint : t.id === 'ladder' ? 'Ladder logic is available for PLC circuits 18–21.' : 'Schematic view is for relay circuits 01–17.'}
                onClick={() => selectView(t.id)}
              >
                <Icon size={15} /> {t.label}
                {!t.enabled && <span className="tab-lock opacity-70">—</span>}
              </button>
            );
          })}
        </div>
        <div className="view-meta flex flex-wrap items-center gap-2">
          <span className="spec-chip rounded-lg border border-line bg-panel px-2.5 py-1.5 font-mono text-[9.5px] text-slate-300">{circuit.spec}</span>
          <span className="live-pill inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/[0.08] px-2 py-1 font-mono text-[9px] font-bold tracking-wider text-emerald-300"><i className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> LIVE SIMULATION</span>
        </div>
      </div>

      <div className="sim-grid grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="diagram-shell min-w-0 overflow-hidden rounded-2xl border border-line bg-panel/80 shadow-card" aria-label={`${activeTab.label} view`}>
          <div className="diagram-toolbar flex flex-wrap items-center justify-between gap-2.5 border-b border-line px-4 py-3">
            <div className="diagram-title flex flex-col gap-0.5">
              <span className="d-kicker font-mono text-[8.5px] font-bold tracking-[0.12em] text-brand">{circuit.code} · {activeTab.label.toUpperCase()}</span>
              <b className="text-sm text-white">{view === 'schematic' ? 'Live schematic' : view === 'wiring' ? 'Panel wiring layout' : view === 'ladder' ? 'PLC ladder logic' : 'Real control panel'}</b>
            </div>
            <div className="diagram-tools flex flex-wrap items-center gap-2.5">
              {view === 'schematic' && (
                <div className="legend-chips flex flex-wrap gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-sky-400" /> Power 415 V</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-red-400" /> Control 230 V</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-white shadow-[0_0_8px_#ff7a1a]" /> Live path</span>
                </div>
              )}
              {view === 'ladder' && (
                <div className="legend-chips flex flex-wrap gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Logic 1</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-slate-500" /> Logic 0</span>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-slate-400"><i className="h-1.5 w-1.5 rounded-full bg-amber-400" /> Output coil</span>
                </div>
              )}
              <div className="zoom-tools inline-flex items-center gap-0.5 rounded-lg border border-line bg-ink p-0.5">
                <button type="button" onClick={() => setZoom((z) => Math.max(0.8, Math.round((z - 0.1) * 10) / 10))} disabled={zoom <= 0.8} aria-label="Zoom out" className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-panel2 hover:text-white disabled:opacity-30"><Minus size={14} /></button>
                <span className="min-w-[38px] text-center font-mono text-[9.5px] text-slate-200">{Math.round(zoom * 100)}%</span>
                <button type="button" onClick={() => setZoom((z) => Math.min(1.6, Math.round((z + 0.1) * 10) / 10))} disabled={zoom >= 1.6} aria-label="Zoom in" className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-panel2 hover:text-white disabled:opacity-30"><Plus size={14} /></button>
                <button type="button" onClick={() => setZoom(() => 1)} aria-label="Reset zoom" className="grid h-7 w-7 place-items-center rounded-md text-slate-400 hover:bg-panel2 hover:text-white"><RotateCcw size={13} /></button>
              </div>
            </div>
          </div>

          <div className="diagram-scroll overflow-auto bg-[#07101a] bg-[radial-gradient(circle_at_50%_0%,rgba(255,122,26,0.06),transparent_55%),linear-gradient(rgba(143,180,223,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(143,180,223,0.035)_1px,transparent_1px)] bg-[length:auto,24px_24px,24px_24px] p-1">
            <div className="diagram-inner mx-auto transition-[width] duration-150" style={{ width: `${zoom * 100}%`, minWidth: `${Math.round((view === 'wiring' ? 800 : view === 'real' ? 680 : 690) * zoom)}px` }}>
              {view === 'schematic' && <SchematicView circuit={circuit} state={state} />}
              {view === 'wiring' && <WiringView circuit={circuit} state={state} />}
              {view === 'ladder' && <LadderView circuit={circuit} state={state} />}
              {view === 'real' && <RealView circuit={circuit} state={state} dispatch={dispatch} />}
            </div>
          </div>

          <div className="diagram-foot flex items-start gap-2 border-t border-line bg-panel/70 px-4 py-2.5 text-[10.5px] leading-relaxed text-slate-400">
            <Info size={14} className="mt-0.5 flex-none text-brand" />
            <span>
              {view === 'schematic' && 'Press the controls on the right. Live wires glow and carry moving current dots. Blue = power circuit, red = control circuit.'}
              {view === 'wiring' && 'This is the panel builder’s view: DIN rail devices, terminal numbers, wire colours and wire ferrules. Scroll sideways on a small screen.'}
              {view === 'ladder' && 'PLC ladder logic: inputs on the left rail, output coils on the right. A glowing rung means the logic is TRUE in the running PLC.'}
              {view === 'real' && 'Real equipment panel: press the coloured push buttons on the right to run the circuit. Devices, LEDs, lamps and the motor react to the live simulation.'}
            </span>
          </div>
        </section>

        <ControlPanel circuit={circuit} state={state} dispatch={dispatch} />
      </div>

      <div className="mt-4 grid gap-4">
        {hasMotor && <MotorChart circuitId={circuit.id} state={state} />}
      </div>

      <div className="notes-grid mt-4 grid gap-4 md:grid-cols-2">
        <article className="note-card flex gap-3 rounded-2xl border border-line bg-panel/70 p-4">
          <span className="note-icon grid h-8 w-8 flex-none place-items-center rounded-lg border border-brand/25 bg-brand/10 text-brand"><Info size={15} /></span>
          <div>
            <h3 className="mb-1.5 font-display text-sm font-semibold text-white">Working principle</h3>
            <p className="text-xs leading-relaxed text-slate-400">{circuit.principle}</p>
          </div>
        </article>
        <article className="note-card flex gap-3 rounded-2xl border border-line bg-panel/70 p-4">
          <span className="note-icon amber grid h-8 w-8 flex-none place-items-center rounded-lg border border-amber-500/25 bg-amber-500/10 text-amber-300"><Zap size={15} /></span>
          <div>
            <h3 className="mb-1.5 font-display text-sm font-semibold text-white">What to watch</h3>
            <ul className="flex list-disc flex-col gap-1 pl-4">
              {circuit.watch.map((w) => <li key={w} className="text-xs leading-relaxed text-slate-400">{w}</li>)}
            </ul>
          </div>
        </article>
      </div>
    </main>
  );
}

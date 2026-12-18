import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Doughnut, Line } from 'react-chartjs-2';
import {
  Activity,
  AlertTriangle,
  Gauge,
  Play,
  RotateCcw,
  Settings2,
  Square,
  Thermometer,
  Zap,
} from 'lucide-react';
import { recordDriveRun } from '../lib/progress';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend, ArcElement);

type Mode = 'dol' | 'soft' | 'vfd';
type Phase = 'idle' | 'starting' | 'running' | 'stopping' | 'tripped';

interface Params {
  motorKw: number;
  supplyV: number;
  rampSec: number;
  startPct: number;
  currentLimitPct: number;
  targetHz: number;
  loadPct: number;
  decelSec: number;
  boostPct: number;
}

const DEFAULTS: Params = {
  motorKw: 3,
  supplyV: 400,
  rampSec: 4,
  startPct: 40,
  currentLimitPct: 300,
  targetHz: 40,
  loadPct: 80,
  decelSec: 3,
  boostPct: 8,
};

const STORE_KEY = 'voltlab.drive.v1';

function loadParams(): { mode: Mode; params: Params } {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { mode?: Mode; params?: Partial<Params> };
      return {
        mode: parsed.mode === 'dol' || parsed.mode === 'soft' || parsed.mode === 'vfd' ? parsed.mode : 'vfd',
        params: { ...DEFAULTS, ...(parsed.params ?? {}) },
      };
    }
  } catch {
    /* ignore */
  }
  return { mode: 'vfd', params: DEFAULTS };
}

function flaFor(p: Params) {
  return (p.motorKw * 1000) / (Math.sqrt(3) * p.supplyV * 0.86 * 0.86);
}

interface Sample {
  t: number;
  rpm: number;
  current: number;
  voltage: number;
}

interface Sim {
  t: number;
  speedHz: number;
  current: number;
  voltage: number;
  voltagePct: number;
  temp: number;
  phase: Phase;
  fault: string | null;
  bypass: boolean;
  history: Sample[];
  tick: number;
  startTime: number;
}

function freshSim(): Sim {
  return { t: 0, speedHz: 0, current: 0, voltage: 0, voltagePct: 0, temp: 28, phase: 'idle', fault: null, bypass: false, history: [], tick: 0, startTime: 0 };
}

const MODE_META: Record<Mode, { label: string; sub: string; accent: string }> = {
  dol: { label: 'DOL', sub: 'Direct on line · 6–8 × FLA start', accent: '#f97316' },
  soft: { label: 'Soft starter', sub: 'Voltage ramp + current limit', accent: '#38bdf8' },
  vfd: { label: 'VFD', sub: 'Variable frequency · V/f control', accent: '#22c55e' },
};

export function DriveLab() {
  const boot = useMemo(loadParams, []);
  const [mode, setMode] = useState<Mode>(boot.mode);
  const [params, setParams] = useState<Params>(boot.params);
  const [snap, setSnap] = useState<Sim>(freshSim);
  const simRef = useRef<Sim>(freshSim());
  const modeRef = useRef(mode);
  const paramsRef = useRef(params);

  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { paramsRef.current = params; }, [params]);
  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ mode, params }));
    } catch {
      /* ignore */
    }
  }, [mode, params]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const s = simRef.current;
      const p = paramsRef.current;
      const m = modeRef.current;
      const dt = 0.1;
      const fla = flaFor(p);

      if (s.phase === 'tripped') {
        s.current = 0;
        s.voltagePct = 0;
        s.voltage = 0;
        s.speedHz = Math.max(0, s.speedHz - dt * 8);
        s.temp = Math.min(120, s.temp + dt * 0.4);
        setSnap({ ...s });
        return;
      }

      if (s.phase === 'idle') {
        s.temp = Math.max(28, s.temp - dt * 1.4);
        s.current = 0;
        s.voltage = 0;
        s.voltagePct = 0;
        s.speedHz = 0;
        setSnap({ ...s });
        return;
      }

      s.t += dt;

      if (m === 'dol') {
        if (s.phase === 'starting') {
          s.voltagePct = 100;
          s.speedHz = Math.min(50, s.speedHz + dt * (50 / 0.8));
          const k = s.speedHz / 50;
          s.current = fla * (6.5 - 5.4 * k) * (0.55 + 0.45 * (p.loadPct / 100));
          if (s.speedHz >= 50) {
            s.phase = 'running';
            s.current = fla * (p.loadPct / 100);
          }
        } else if (s.phase === 'running') {
          s.voltagePct = 100;
          s.speedHz = 50;
          s.current = fla * (p.loadPct / 100);
        } else if (s.phase === 'stopping') {
          s.voltagePct = 100;
          s.speedHz = Math.max(0, s.speedHz - dt * (50 / 0.7));
          s.current = fla * 0.25;
          if (s.speedHz <= 0) s.phase = 'idle';
        }
      } else if (m === 'soft') {
        const ramp = Math.max(0.5, p.rampSec);
        if (s.phase === 'starting') {
          const prog = Math.min(1, s.t / ramp);
          s.voltagePct = p.startPct + (100 - p.startPct) * prog;
          s.speedHz = Math.min(50, 50 * Math.pow(prog, 0.85));
          const limit = fla * (p.currentLimitPct / 100);
          const demand = fla * (0.5 + 0.5 * (p.loadPct / 100) + 2.6 * (1 - prog));
          s.current = Math.min(limit, demand);
          s.bypass = false;
          if (prog >= 1) {
            s.phase = 'running';
            s.bypass = true;
            s.speedHz = 50;
            s.current = fla * (p.loadPct / 100);
          }
        } else if (s.phase === 'running') {
          s.voltagePct = 100;
          s.bypass = true;
          s.speedHz = 50;
          s.current = fla * (p.loadPct / 100);
        } else if (s.phase === 'stopping') {
          s.bypass = false;
          s.voltagePct = Math.max(0, s.voltagePct - dt * (100 / Math.max(0.5, p.decelSec)));
          s.speedHz = Math.max(0, s.speedHz - dt * (50 / Math.max(0.5, p.decelSec)));
          s.current = fla * 0.2;
          if (s.speedHz <= 0) s.phase = 'idle';
        }
      } else {
        const ramp = Math.max(0.5, p.rampSec);
        const decel = Math.max(0.5, p.decelSec);
        if (s.phase === 'starting' || s.phase === 'running') {
          const target = p.targetHz;
          const prev = s.speedHz;
          s.speedHz = s.speedHz < target ? Math.min(target, s.speedHz + dt * (target / ramp)) : Math.max(target, s.speedHz - dt * (target / ramp));
          const accel = Math.abs(s.speedHz - prev) / dt;
          s.voltagePct = Math.min(100, (s.speedHz / 50) * 100 + (s.speedHz > 0.2 ? p.boostPct : 0));
          s.current = fla * (0.18 + (p.loadPct / 100) * (s.speedHz / 50) + 0.35 * (accel / Math.max(1, target / ramp)));
          if (s.speedHz >= target - 0.01) s.phase = 'running';
        } else if (s.phase === 'stopping') {
          s.speedHz = Math.max(0, s.speedHz - dt * (Math.max(1, s.speedHz) / decel));
          s.voltagePct = Math.min(100, (s.speedHz / 50) * 100);
          s.current = fla * 0.15 * (s.speedHz / 50);
          if (s.speedHz <= 0.02) {
            s.speedHz = 0;
            s.phase = 'idle';
          }
        }
      }

      s.voltage = p.supplyV * (s.voltagePct / 100);
      const heat = Math.pow(s.current / Math.max(0.1, fla), 2) * 0.9;
      s.temp = Math.min(130, s.temp + dt * (heat - 0.55));
      if (s.temp >= 100) {
        s.phase = 'tripped';
        s.fault = 'Thermal overload — motor winding reached 100 °C. Protection tripped.';
        s.current = 0;
      }

      s.tick += 1;
      if (s.tick % 2 === 0) {
        const rpm = Math.round(s.speedHz * 30 * (1 - 0.025 * (p.loadPct / 100)));
        s.history = [...s.history, { t: Math.round(s.t * 10) / 10, rpm, current: Math.round(s.current * 100) / 100, voltage: Math.round(s.voltage) }].slice(-70);
      }
      setSnap({ ...s });
    }, 100);
    return () => window.clearInterval(timer);
  }, []);

  const fla = flaFor(params);
  const rpm = Math.round(snap.speedHz * 30 * (1 - 0.025 * (params.loadPct / 100)));
  const running = snap.phase === 'starting' || snap.phase === 'running' || snap.phase === 'stopping';

  const start = () => {
    const s = freshSim();
    s.phase = 'starting';
    s.startTime = performance.now();
    s.temp = 28;
    simRef.current = s;
    setSnap({ ...s });
    recordDriveRun(mode, params.motorKw);
  };

  const stop = () => {
    const s = simRef.current;
    if (s.phase === 'starting' || s.phase === 'running') {
      s.phase = 'stopping';
      s.t = 0;
      setSnap({ ...s });
    }
  };

  const reset = () => {
    simRef.current = freshSim();
    setSnap(freshSim());
  };

  const inject = (kind: 'overload' | 'phase' | 'stall' | 'temp') => {
    const s = simRef.current;
    const messages: Record<typeof kind, string> = {
      overload: 'Overload trip — current exceeded 1.5 × FLA for too long. Check load and overload dial.',
      phase: 'Phase loss — L3 missing. Motor single-phases, current rises and overload trips.',
      stall: 'Stalled rotor — shaft locked. Current locked at 6 × FLA and protection trips.',
      temp: 'Overtemperature — cooling failed or duty cycle too high. Motor thermal protection tripped.',
    };
    s.phase = 'tripped';
    s.fault = messages[kind];
    s.current = 0;
    s.temp = kind === 'temp' ? 112 : Math.max(s.temp, 78);
    setSnap({ ...s });
  };

  const set = <K extends keyof Params>(key: K, value: Params[K]) => setParams((p) => ({ ...p, [key]: value }));

  const labels = snap.history.map((h) => `${h.t.toFixed(1)}s`);
  const speedData = {
    labels,
    datasets: [
      {
        label: 'Shaft speed (rpm)',
        data: snap.history.map((h) => h.rpm),
        borderColor: '#ff7a1a',
        backgroundColor: 'rgba(255,122,26,0.14)',
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
      },
    ],
  };
  const currentData = {
    labels,
    datasets: [
      {
        label: 'Motor current (A)',
        data: snap.history.map((h) => h.current),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56,189,248,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
      },
      {
        label: 'FLA reference',
        data: snap.history.map(() => Math.round(fla * 100) / 100),
        borderColor: 'rgba(148,163,184,0.55)',
        borderDash: [5, 5],
        pointRadius: 0,
        borderWidth: 1.2,
        fill: false,
      },
    ],
  };
  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false as const,
    plugins: {
      legend: { labels: { color: '#94a3b8', font: { size: 10 }, boxWidth: 10 } },
      tooltip: { backgroundColor: '#0b131f', borderColor: '#1c2a3d', borderWidth: 1, titleColor: '#e2e8f0', bodyColor: '#cbd5e1' },
    },
    scales: {
      x: { ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 7 }, grid: { color: 'rgba(148,163,184,0.08)' } },
      y: { beginAtZero: true, ticks: { color: '#64748b', font: { size: 9 } }, grid: { color: 'rgba(148,163,184,0.08)' } },
    },
  };

  const thermal = Math.min(100, Math.max(0, ((snap.temp - 28) / 72) * 100));
  const thermalData = {
    labels: ['Thermal load', 'Headroom'],
    datasets: [
      {
        data: [thermal, 100 - thermal],
        backgroundColor: [thermal > 80 ? '#ef4444' : thermal > 55 ? '#f59e0b' : '#22c55e', 'rgba(148,163,184,0.12)'],
        borderWidth: 0,
        cutout: '76%',
      },
    ],
  };

  return (
    <main className="mx-auto max-w-[1500px] px-4 pb-16 pt-5 sm:px-6 lg:px-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-brand">DRIVE LAB · VFD & SOFT STARTER SIMULATION</span>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">Start smarter. Edit every parameter.</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            Compare direct-on-line, soft starter and variable frequency drive on the same motor. Change ramp, current limit, frequency and load, then watch speed and current on live Chart.js graphs.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-xl border border-line bg-panel px-3 py-2 text-xs text-slate-400">
          <Gauge size={14} className="text-brand" />
          <span>FLA <b className="font-mono text-white">{fla.toFixed(2)} A</b> · {params.motorKw} kW</span>
        </div>
      </header>

      <div className="mb-4 grid gap-2 sm:grid-cols-3">
        {(Object.keys(MODE_META) as Mode[]).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => { setMode(m); reset(); }}
            className={`rounded-2xl border px-4 py-3 text-left transition ${mode === m ? 'border-brand/60 bg-brand/10 shadow-glow' : 'border-line bg-panel/70 hover:border-slate-600'}`}
          >
            <span className="flex items-center justify-between">
              <b className="font-display text-base text-white">{MODE_META[m].label}</b>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: MODE_META[m].accent, boxShadow: `0 0 10px ${MODE_META[m].accent}` }} />
            </span>
            <small className="mt-0.5 block text-[11px] text-slate-400">{MODE_META[m].sub}</small>
          </button>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[300px_minmax(0,1fr)_300px]">
        <aside className="rounded-2xl border border-line bg-panel/80 p-4">
          <h2 className="mb-3 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400"><Settings2 size={14} className="text-brand" /> Editable parameters</h2>
          <div className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-300">
              Motor rating
              <select value={params.motorKw} onChange={(e) => set('motorKw', Number(e.target.value))} className="rounded-lg border border-line bg-ink px-2.5 py-2 text-xs text-white outline-none focus:border-brand/60">
                {[1.5, 3, 5.5, 7.5, 11, 15].map((kw) => <option key={kw} value={kw}>{kw} kW · {flaFor({ ...params, motorKw: kw }).toFixed(1)} A FLA</option>)}
              </select>
            </label>
            <Slider label="Supply voltage" value={params.supplyV} min={360} max={480} step={5} unit="V" onChange={(v) => set('supplyV', v)} />
            <Slider label="Load torque" value={params.loadPct} min={0} max={150} step={5} unit="%" onChange={(v) => set('loadPct', v)} />
            {mode === 'dol' && (
              <p className="rounded-xl border border-line bg-ink/60 p-3 text-[11px] leading-relaxed text-slate-400">DOL connects the motor straight to the supply. Starting current is fixed at about 6.5 × FLA. Use the soft starter or VFD tab to reduce it.</p>
            )}
            {mode === 'soft' && (
              <>
                <Slider label="Ramp time" value={params.rampSec} min={1} max={15} step={0.5} unit="s" onChange={(v) => set('rampSec', v)} />
                <Slider label="Initial voltage" value={params.startPct} min={20} max={70} step={5} unit="%" onChange={(v) => set('startPct', v)} />
                <Slider label="Current limit" value={params.currentLimitPct} min={150} max={500} step={10} unit="% FLA" onChange={(v) => set('currentLimitPct', v)} />
                <Slider label="Stop ramp" value={params.decelSec} min={0.5} max={15} step={0.5} unit="s" onChange={(v) => set('decelSec', v)} />
              </>
            )}
            {mode === 'vfd' && (
              <>
                <Slider label="Target frequency" value={params.targetHz} min={5} max={50} step={1} unit="Hz" onChange={(v) => set('targetHz', v)} />
                <Slider label="Acceleration time" value={params.rampSec} min={0.5} max={20} step={0.5} unit="s" onChange={(v) => set('rampSec', v)} />
                <Slider label="Deceleration time" value={params.decelSec} min={0.5} max={20} step={0.5} unit="s" onChange={(v) => set('decelSec', v)} />
                <Slider label="Torque boost" value={params.boostPct} min={0} max={20} step={1} unit="%" onChange={(v) => set('boostPct', v)} />
              </>
            )}
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-4">
          <div className="rounded-2xl border border-line bg-panel/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider ${snap.phase === 'tripped' ? 'border-red-500/40 bg-red-500/10 text-red-300' : running ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' : 'border-line bg-ink text-slate-400'}`}>
                  <i className={`h-1.5 w-1.5 rounded-full ${snap.phase === 'tripped' ? 'bg-red-400' : running ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                  {snap.phase === 'tripped' ? 'TRIPPED' : snap.phase === 'idle' ? 'READY' : snap.phase === 'stopping' ? 'STOPPING' : snap.phase === 'starting' ? 'STARTING' : 'RUNNING'}
                </span>
                <span className="font-mono text-[10px] text-slate-500">t = {snap.t.toFixed(1)} s</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={start} disabled={running} className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-3.5 py-2 text-xs font-bold text-[#1a0d02] transition hover:bg-brand-soft disabled:cursor-not-allowed disabled:opacity-40"><Play size={13} /> Start</button>
                <button type="button" onClick={stop} disabled={!running} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:border-brand/50 disabled:cursor-not-allowed disabled:opacity-40"><Square size={12} /> Stop</button>
                <button type="button" onClick={reset} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3.5 py-2 text-xs font-semibold text-slate-300 transition hover:border-brand/50 hover:text-white"><RotateCcw size={13} /> Reset</button>
              </div>
            </div>

            {snap.fault && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-500/10 px-3 py-2.5 text-xs leading-relaxed text-red-200">
                <AlertTriangle size={15} className="mt-0.5 flex-none" />
                <span><b>Trip:</b> {snap.fault} Press Reset, fix the cause, then start again.</span>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Readout label="Speed" value={String(rpm)} unit="rpm" icon={<Gauge size={14} />} accent="#ff7a1a" />
              <Readout label="Frequency" value={snap.speedHz.toFixed(1)} unit="Hz" icon={<Activity size={14} />} accent="#a78bfa" />
              <Readout label="Motor current" value={snap.current.toFixed(2)} unit="A" icon={<Zap size={14} />} accent="#38bdf8" />
              <Readout label="Voltage" value={String(Math.round(snap.voltage))} unit="V" icon={<Zap size={14} />} accent="#22c55e" />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-line bg-panel/80 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Speed · rpm</h3>
                <span className="font-mono text-[10px] text-slate-500">Chart.js live</span>
              </div>
              <div className="h-48"><Line data={speedData} options={chartOptions} /></div>
            </div>
            <div className="rounded-2xl border border-line bg-panel/80 p-4">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Current · A</h3>
                <span className="font-mono text-[10px] text-slate-500">FLA {fla.toFixed(2)} A</span>
              </div>
              <div className="h-48"><Line data={currentData} options={chartOptions} /></div>
            </div>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <div className="rounded-2xl border border-line bg-panel/80 p-4">
            <h2 className="mb-3 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400"><Thermometer size={14} className="text-brand" /> Motor thermal model</h2>
            <div className="relative mx-auto h-36 w-36">
              <Doughnut data={thermalData} options={{ responsive: true, maintainAspectRatio: false, animation: false, cutout: '76%', plugins: { legend: { display: false }, tooltip: { enabled: false } } }} />
              <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
                <div>
                  <b className="font-mono text-2xl text-white">{Math.round(snap.temp)}°</b>
                  <span className="block text-[9px] uppercase tracking-wider text-slate-500">winding</span>
                </div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl border border-line bg-ink/60 p-2"><span className="block text-[9px] uppercase tracking-wider text-slate-500">Bypass</span><b className="font-mono text-xs text-slate-200">{mode === 'soft' ? (snap.bypass ? 'CLOSED' : 'OPEN') : '—'}</b></div>
              <div className="rounded-xl border border-line bg-ink/60 p-2"><span className="block text-[9px] uppercase tracking-wider text-slate-500">Start current</span><b className="font-mono text-xs text-slate-200">{mode === 'dol' ? '6.5 × FLA' : mode === 'soft' ? `${(params.currentLimitPct / 100).toFixed(1)} × FLA` : '≈ 1.5 × FLA'}</b></div>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-panel/80 p-4">
            <h2 className="mb-2 flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400"><AlertTriangle size={14} className="text-brand" /> Fault injection</h2>
            <p className="mb-3 text-[11px] leading-relaxed text-slate-400">Trip the drive or motor and read the protection message. Reset to run again.</p>
            <div className="grid grid-cols-2 gap-2">
              <FaultBtn label="Overload" onClick={() => inject('overload')} />
              <FaultBtn label="Phase loss" onClick={() => inject('phase')} />
              <FaultBtn label="Stalled rotor" onClick={() => inject('stall')} />
              <FaultBtn label="Over-temp" onClick={() => inject('temp')} />
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-panel/80 p-4 text-[11px] leading-relaxed text-slate-400">
            <b className="mb-1 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-300">Why it matters</b>
            DOL is cheap but stresses the supply and gearbox. A soft starter limits current during the ramp. A VFD controls speed and torque continuously and saves energy on pumps and fans.
          </div>
        </aside>
      </div>
    </main>
  );
}

function Slider({ label, value, min, max, step, unit, onChange }: { label: string; value: number; min: number; max: number; step: number; unit: string; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col gap-1.5 text-[11px] font-semibold text-slate-300">
      <span className="flex items-center justify-between"><span>{label}</span><b className="font-mono text-xs text-brand-soft">{value} {unit}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#ff7a1a]" aria-label={label} />
    </label>
  );
}

function Readout({ label, value, unit, icon, accent }: { label: string; value: string; unit: string; icon: React.ReactNode; accent: string }) {
  return (
    <div className="rounded-xl border border-line bg-ink/60 p-3">
      <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-wider text-slate-500" style={{ color: accent }}>{icon}{label}</span>
      <div className="mt-1 flex items-baseline gap-1">
        <b className="font-mono text-2xl leading-none text-white">{value}</b>
        <span className="font-mono text-[10px] text-slate-500">{unit}</span>
      </div>
    </div>
  );
}

function FaultBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-lg border border-red-500/25 bg-red-500/[0.06] px-2.5 py-2 text-[11px] font-semibold text-red-200 transition hover:border-red-400/50 hover:bg-red-500/15">
      {label}
    </button>
  );
}

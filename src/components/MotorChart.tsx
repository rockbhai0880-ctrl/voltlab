import { useEffect, useRef, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import { Activity } from 'lucide-react';
import type { SimState } from '../simulation/engine';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

interface Sample {
  t: number;
  speed: number;
  current: number;
}

function derive(id: number, s: SimState) {
  const running = s.motorOn || s.secondMotorOn || s.pumpOn || s.autoOn && id === 18 || (id === 13 && s.phase === 'run') || (id === 21 && s.hoist !== 'idle');
  if (!running) return { running: false, speed: 0, current: 0 };
  if (id === 9) {
    return s.speed === 'high' ? { running: true, speed: 2880, current: 9.6 } : { running: true, speed: 720, current: 4.8 };
  }
  if (id === 8 && s.stage === 'star') return { running: true, speed: 420, current: 14.2 };
  if (id === 14) return { running: s.autoOn, speed: 0, current: 0.4 };
  if (id === 15 || id === 20) return { running: true, speed: 1440, current: 5.8 };
  if (id === 18) return { running: true, speed: 480, current: 1.8 };
  if (id === 21) return { running: true, speed: 960, current: 8.6 };
  if (id === 16) return { running: s.dcMotor, speed: s.dcMotor ? 1800 : 0, current: s.dcMotor ? 2.4 : 0 };
  return { running: true, speed: 1440, current: id === 17 ? 5.8 : 6.8 };
}

export function MotorChart({ circuitId, state, compact = false }: { circuitId: number; state: SimState; compact?: boolean }) {
  const stateRef = useRef(state);
  stateRef.current = state;
  const [history, setHistory] = useState<Sample[]>([]);
  const tRef = useRef(0);

  useEffect(() => {
    setHistory([]);
    tRef.current = 0;
  }, [circuitId]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const d = derive(circuitId, stateRef.current);
      tRef.current += 0.5;
      setHistory((prev) => [...prev, { t: tRef.current, speed: d.running ? d.speed : 0, current: d.running ? d.current : 0 }].slice(-50));
    }, 500);
    return () => window.clearInterval(timer);
  }, [circuitId]);

  const live = derive(circuitId, state);
  const data = {
    labels: history.map((h) => `${h.t.toFixed(1)}s`),
    datasets: [
      {
        label: 'Speed (rpm)',
        data: history.map((h) => h.speed),
        borderColor: '#ff7a1a',
        backgroundColor: 'rgba(255,122,26,0.12)',
        fill: true,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 2,
        yAxisID: 'y',
      },
      {
        label: 'Current (A)',
        data: history.map((h) => h.current),
        borderColor: '#38bdf8',
        backgroundColor: 'rgba(56,189,248,0.08)',
        fill: false,
        tension: 0.35,
        pointRadius: 0,
        borderWidth: 1.6,
        yAxisID: 'y1',
      },
    ],
  };
  const options = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false as const,
    plugins: {
      legend: { display: false },
      tooltip: { backgroundColor: '#0b131f', borderColor: '#1c2a3d', borderWidth: 1, titleColor: '#e2e8f0', bodyColor: '#cbd5e1' },
    },
    scales: {
      x: { display: !compact, ticks: { color: '#64748b', font: { size: 9 }, maxTicksLimit: 8 }, grid: { color: 'rgba(148,163,184,0.06)' } },
      y: { position: 'left' as const, beginAtZero: true, suggestedMax: 3000, ticks: { color: '#ff9d5c', font: { size: 9 } }, grid: { color: 'rgba(148,163,184,0.07)' } },
      y1: { position: 'right' as const, beginAtZero: true, suggestedMax: 16, ticks: { color: '#7dd3fc', font: { size: 9 } }, grid: { drawOnChartArea: false } },
    },
  };

  return (
    <section className="rounded-2xl border border-line bg-panel/80 p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg border border-brand/30 bg-brand/10 text-brand"><Activity size={15} /></span>
          <div>
            <span className="block font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-brand">MOTOR MONITOR · CHART.JS</span>
            <b className="text-sm text-white">Live speed & current trace</b>
          </div>
        </div>
        <div className="flex items-center gap-3 font-mono text-[10px] text-slate-400">
          <span className="flex items-center gap-1.5"><i className="h-1.5 w-4 rounded-full bg-brand" /> Speed</span>
          <span className="flex items-center gap-1.5"><i className="h-1.5 w-4 rounded-full bg-sky-400" /> Current</span>
          <span className="rounded-md border border-line bg-ink px-2 py-1 text-slate-200">{live.running ? `${live.speed} rpm · ${live.current.toFixed(1)} A` : 'idle · 0 rpm'}</span>
        </div>
      </div>
      <div className={compact ? 'h-28' : 'h-44'}>
        <Line data={data} options={options} />
      </div>
    </section>
  );
}

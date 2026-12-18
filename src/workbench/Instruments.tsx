import { useEffect, useMemo, useRef, useState } from 'react';
import {
  resistanceBetween,
  voltageBetween,
  type WBProject,
  type WBComp,
  type WBSolved,
  type WBTerminal,
} from './model';
import type { WBRuntime } from './model';

/* ------------------------------- oscilloscope ------------------------------ */

export function Oscilloscope({ solved, clock }: { solved: WBSolved; clock: number }) {
  const [frozen, setFrozen] = useState<number | null>(null);
  const [showV, setShowV] = useState(true);
  const [showI, setShowI] = useState(true);
  const t = frozen ?? clock;
  const motor = Object.values(solved.motors)[0];
  const on = !!motor?.on;
  const Vrms = motor?.voltage ?? 0;
  const Irms = motor?.current ?? 0;

  const W = 360;
  const H = 132;
  const mid = 62;
  const windowSec = 0.04;
  const samples = 96;

  const traces = useMemo(() => {
    const volts: string[] = [];
    const amps: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const x = 8 + (i / samples) * (W - 16);
      const sampleT = t + (i / samples) * windowSec;
      const ang = 2 * Math.PI * 50 * sampleT;
      const ripple = 0.012 * Math.sin(2 * Math.PI * 350 * sampleT) + 0.008 * Math.sin(2 * Math.PI * 650 * sampleT + 0.7);
      const vNorm = on ? Math.sin(ang) + ripple : 0.018 * Math.sin(2 * Math.PI * 2.3 * sampleT);
      const iNorm = on ? Math.sin(ang - 0.58) + ripple * 1.4 : 0.01 * Math.sin(2 * Math.PI * 1.7 * sampleT);
      const vy = mid - vNorm * 44;
      const iy = mid - iNorm * 44;
      volts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${vy.toFixed(1)}`);
      amps.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${iy.toFixed(1)}`);
    }
    return { volts: volts.join(' '), amps: amps.join(' ') };
  }, [t, on]);

  const hold = () => setFrozen((f) => (f == null ? clock : null));

  return (
    <section className="wb-card wb-scope" aria-label="Oscilloscope">
      <div className="wb-card-head">
        <div>
          <span className="wb-kicker">INSTRUMENTS · OSCILLOSCOPE</span>
          <b>Live voltage & current waveforms</b>
        </div>
        <button type="button" className={`wb-mini-btn ${frozen != null ? 'on' : ''}`} onClick={hold}>
          {frozen != null ? 'RUN' : 'HOLD'}
        </button>
      </div>
      <div className="scope-screen">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Oscilloscope traces for motor voltage and current">
          <defs>
            <pattern id="scopeGrid" width="22" height="22" patternUnits="userSpaceOnUse">
              <path d="M 22 0 L 0 0 0 22" fill="none" stroke="#1f3a4d" strokeWidth="1" />
            </pattern>
            <filter id="scopeGlow" x="-20%" y="-20%" width="140%" height="140%">
              <feGaussianBlur stdDeviation="1.8" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>
          <rect width={W} height={H} fill="#04121a" />
          <rect width={W} height={H} fill="url(#scopeGrid)" />
          <line x1="8" y1={mid} x2={W - 8} y2={mid} stroke="#31536a" strokeDasharray="3 5" />
          {showV && <path d={traces.volts} fill="none" stroke="#fbbf24" strokeWidth="1.9" filter="url(#scopeGlow)" />}
          {showI && <path d={traces.amps} fill="none" stroke="#22d3ee" strokeWidth="1.9" filter="url(#scopeGlow)" />}
          <text x="12" y="14" fontSize="8" fill="#fbbf24" fontWeight={800}>CH1 · V(U–V)</text>
          <text x="104" y="14" fontSize="8" fill="#22d3ee" fontWeight={800}>CH2 · I(U)</text>
          <text x={W - 10} y="14" fontSize="7.5" fill="#7fa3b8" textAnchor="end" fontFamily="var(--mono)">5 ms/div · {on ? 'TRIG’D' : 'NO SIGNAL'}</text>
          <text x="12" y={H - 8} fontSize="7.5" fill="#7fa3b8" fontFamily="var(--mono)">M {frozen != null ? 'HOLD' : 'RUN'} · 50.0 Hz fundamental</text>
        </svg>
      </div>
      <div className="scope-bar">
        <button type="button" className={`scope-chip v ${showV ? 'on' : ''}`} onClick={() => setShowV((v) => !v)}><i />CH1 {Vrms.toFixed(1)} V<small>RMS</small></button>
        <button type="button" className={`scope-chip i ${showI ? 'on' : ''}`} onClick={() => setShowI((v) => !v)}><i />CH2 {Irms.toFixed(2)} A<small>RMS</small></button>
        <div className="scope-stats">
          <span><small>f</small>{on ? '50.0 Hz' : '---'}</span>
          <span><small>Vpk</small>{on ? (Vrms * Math.SQRT2).toFixed(0) + ' V' : '0 V'}</span>
          <span><small>PF</small>{on ? '0.86' : '---'}</span>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- multimeter ------------------------------ */

export type MeterMode = 'V' | 'A' | 'Ω' | 'cont';

export interface MeterReading {
  text: string;
  unit: string;
  note: string;
  ac: boolean;
  continuity: boolean;
  live: boolean;
  numeric: number | null;
}

export function meterReading(project: WBProject, solved: WBSolved, probes: WBTerminal[], mode: MeterMode): MeterReading {
  const empty: MeterReading = { text: '---', unit: mode === 'V' ? 'V~' : mode === 'A' ? 'A~' : 'Ω', note: 'Touch RED and BLACK probes to two terminals.', ac: mode === 'V' || mode === 'A', continuity: false, live: false, numeric: null };
  if (probes.length < 2) return empty;
  const [a, b] = probes;
  const voltage = voltageBetween(solved, a.comp, a.term, b.comp, b.term);
  const live = voltage > 5;
  const ca: WBComp | undefined = project.components.find((c) => c.id === a.comp);
  const cb: WBComp | undefined = project.components.find((c) => c.id === b.comp);
  const sameComp = !!ca && !!cb && ca.id === cb.id;

  if (mode === 'V') {
    const isLine = Math.abs(voltage - solved.lineV) < 3;
    const note = voltage > 100
      ? `${isLine ? 'Phase-to-phase' : 'Phase-to-neutral'} AC line voltage`
      : Math.abs(voltage) < 0.05
        ? 'No potential difference between probes.'
        : 'Low AC voltage present.';
    return { text: voltage.toFixed(1), unit: 'V~', note, ac: true, continuity: false, live, numeric: voltage };
  }

  if (mode === 'A') {
    let current = 0;
    let note = 'Clamp / series reading.';
    if (sameComp && ca) {
      if (ca.kit === 'motor') {
        const m = solved.motors[ca.id];
        const winding = new Set(['U', 'V', 'W']);
        if (winding.has(a.term) && winding.has(b.term)) {
          current = m?.current ?? 0;
          note = m?.on ? 'Motor line current · inductive load' : 'Motor stopped. No current.';
        }
      } else if (ca.kit === 'lamp') {
        current = solved.lamps[ca.id] ? 0.087 : 0;
        note = solved.lamps[ca.id] ? 'Lamp branch current · 20 W' : 'Lamp is off.';
      } else if (ca.kit === 'contactor' && ((a.term === 'A1' && b.term === 'A2') || (a.term === 'A2' && b.term === 'A1'))) {
        current = solved.coils[ca.id] ? 0.042 : 0;
        note = solved.coils[ca.id] ? 'Contactor coil holding current' : 'Coil de-energised.';
      } else {
        current = Object.values(solved.motors).reduce((sum, m) => sum + (m.on ? m.current : 0), 0);
        note = current > 0 ? 'Series / clamp reading of running load.' : 'No current through this branch.';
      }
    } else {
      current = Object.values(solved.motors).reduce((sum, m) => sum + (m.on ? m.current : 0), 0);
      note = current > 0 ? 'Clamp reading: total running motor current.' : 'No load current detected.';
    }
    const text = current >= 1 ? current.toFixed(2) : current > 0 ? current.toFixed(3) : '0.000';
    return { text, unit: 'A~', note, ac: true, continuity: false, live, numeric: current };
  }

  // Resistance / continuity. A real ohmmeter must not be used on a live circuit.
  if (live) {
    return { text: 'OL', unit: 'Ω', note: 'Live circuit! De-energise before the resistance test.', ac: false, continuity: false, live: true, numeric: null };
  }
  const r = resistanceBetween(project, solved, a, b);
  if (!Number.isFinite(r)) {
    return { text: mode === 'cont' ? 'OPEN' : 'OL', unit: mode === 'cont' ? '' : 'Ω', note: 'Open circuit. No continuous path.', ac: false, continuity: false, live: false, numeric: null };
  }
  if (mode === 'cont') {
    const beep = r < 30;
    return { text: r < 1 ? '0.0' : r.toFixed(1), unit: 'Ω', note: beep ? 'Continuity — BEEP! Path is closed.' : 'Path found, above continuity threshold.', ac: false, continuity: beep, live: false, numeric: r };
  }
  const text = r < 1 ? r.toFixed(2) : r.toFixed(1);
  return { text, unit: 'Ω', note: r < 1 ? 'Very low resistance — closed contact or wire.' : 'Resistance of the load between probes.', ac: false, continuity: r < 30, live: false, numeric: r };
}

const MODES: { id: MeterMode; label: string; hint: string }[] = [
  { id: 'V', label: 'V~', hint: 'AC voltmeter' },
  { id: 'A', label: 'A~', hint: 'AC ammeter' },
  { id: 'Ω', label: 'Ω', hint: 'Ohmmeter' },
  { id: 'cont', label: '•)))', hint: 'Continuity tester' },
];

export function Multimeter({
  project, solved, probes, mode, onMode, onClear, onSwap,
}: {
  project: WBProject;
  solved: WBSolved;
  probes: WBTerminal[];
  mode: MeterMode;
  onMode: (m: MeterMode) => void;
  onClear: () => void;
  onSwap: () => void;
}) {
  const reading = meterReading(project, solved, probes, mode);
  const label = (p: WBTerminal | undefined, fallback: string) => {
    if (!p) return fallback;
    const c = project.components.find((x) => x.id === p.comp);
    return `${c?.label.split(' ')[0] ?? p.comp} · ${p.term}`;
  };

  return (
    <section className="wb-card wb-meter" aria-label="Multimeter">
      <div className="wb-card-head">
        <div>
          <span className="wb-kicker">INSTRUMENTS · MULTIMETER</span>
          <b>VL-850 digital multimeter</b>
        </div>
        <span className="meter-cat">CAT III 600 V</span>
      </div>
      <div className="meter-body">
        <div className="meter-lcd" aria-live="polite">
          <div className="meter-lcd-top">
            <span>{reading.ac ? '~ AC' : '⎓ DC'}</span>
            <span>AUTO</span>
            {reading.live && <span className="meter-live">LIVE</span>}
          </div>
          <div className="meter-digits">
            <b>{reading.text}</b>
            <span>{reading.unit}</span>
          </div>
          <div className="meter-note">{reading.note}</div>
        </div>
        <div className="meter-dial" role="group" aria-label="Meter mode">
          {MODES.map((m) => (
            <button key={m.id} type="button" title={m.hint} aria-pressed={mode === m.id} className={mode === m.id ? 'on' : ''} onClick={() => onMode(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        <div className="meter-probes">
          <div className="probe-chip red"><i />RED <b>{label(probes[0], 'not connected')}</b></div>
          <div className="probe-chip black"><i />BLACK <b>{label(probes[1], 'not connected')}</b></div>
        </div>
        <div className="meter-actions">
          <button type="button" className="wb-mini-btn" onClick={onSwap} disabled={probes.length < 2}>Swap probes</button>
          <button type="button" className="wb-mini-btn" onClick={onClear} disabled={probes.length === 0}>Clear probes</button>
        </div>
        <p className="meter-hint">In <b>Edit</b>, press a meter range, then tap two terminals. In <b>Run</b> or <b>View</b>, tap terminals at any time.</p>
      </div>
    </section>
  );
}

/* -------------------------------- clamp meter ------------------------------ */

export function clampReading(project: WBProject, solved: WBSolved, probe?: WBTerminal) {
  const total = Object.values(solved.motors).reduce((sum, m) => sum + (m.on ? m.current : 0), 0);
  if (!probe) {
    return { current: total, note: total > 0 ? 'Clamp around the motor cable — all live conductors.' : 'No load current in the jaws. Tap a terminal to clamp one conductor.' };
  }
  const comp = project.components.find((c) => c.id === probe.comp);
  if (!comp) return { current: 0, note: 'Clamp is open. Close the jaws around one conductor.' };
  if (comp.kit === 'motor') {
    const m = solved.motors[comp.id];
    return { current: m?.on ? m.current : 0, note: m?.on ? 'Clamped phase conductor · running motor' : 'Motor stopped. No current in this conductor.' };
  }
  if (comp.kit === 'lamp') {
    const on = !!solved.lamps[comp.id];
    return { current: on ? 0.087 : 0, note: on ? 'Lamp branch · 20 W LED' : 'Lamp is off.' };
  }
  if (comp.kit === 'contactor' && (probe.term === 'A1' || probe.term === 'A2')) {
    const on = !!solved.coils[comp.id];
    return { current: on ? 0.042 : 0, note: on ? 'Contactor coil holding current' : 'Coil de-energised.' };
  }
  return { current: total, note: total > 0 ? 'Clamped feeder conductor · total running load' : 'No current through this branch.' };
}

export function ClampMeter({ project, solved, probes }: { project: WBProject; solved: WBSolved; probes: WBTerminal[] }) {
  const probe = probes[0];
  const reading = clampReading(project, solved, probe);
  const comp = probe ? project.components.find((c) => c.id === probe.comp) : null;
  const label = comp && probe ? `${comp.label.split(' ')[0]} · ${probe.term}` : 'Not clamped';
  return (
    <section className="wb-card wb-clamp" aria-label="Clamp meter">
      <div className="wb-card-head">
        <div>
          <span className="wb-kicker">INSTRUMENTS · CLAMP METER</span>
          <b>VC-320 AC clamp meter</b>
        </div>
        <span className="meter-cat">600 A · CAT III</span>
      </div>
      <div className="clamp-body">
        <div className="clamp-jaw" aria-hidden="true">
          <svg viewBox="0 0 90 90"><circle cx="45" cy="45" r="33" fill="none" stroke="#3a4f68" strokeWidth="7" /><circle cx="45" cy="45" r="33" fill="none" stroke={reading.current > 0.05 ? '#38bdf8' : '#22364c'} strokeWidth="2.5" strokeDasharray="60 150" /><rect x="72" y="19" width="12" height="52" rx="4" fill="#0b1623" stroke="#3a4f68" /><path d="M 45 45 L 45 12" stroke="#33465c" strokeWidth="2" /></svg>
        </div>
        <div className="clamp-readout">
          <div className="meter-lcd">
            <div className="meter-lcd-top"><span>~ AC</span><span>AUTO</span>{reading.current > 0.05 && <span className="meter-live">LIVE</span>}</div>
            <div className="meter-digits"><b>{reading.current >= 1 ? reading.current.toFixed(2) : reading.current > 0 ? reading.current.toFixed(3) : '0.000'}</b><span>A~</span></div>
            <div className="meter-note">{reading.note}</div>
          </div>
          <div className="clamp-probe"><i />JAW <b>{label}</b></div>
          <p className="meter-hint">Tap one terminal in Run or View to clamp that conductor. A clamp meter reads current without opening the circuit.</p>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ logic analyzer ----------------------------- */

interface LaChannel { key: string; label: string; value: boolean; color: string; }

export function LogicAnalyzer({ project, solved, runtime }: { project: WBProject; solved: WBSolved; runtime: WBRuntime }) {
  const startBtn = project.components.find((c) => c.kit === 'pushbutton' && c.variant === 'start');
  const stopBtn = project.components.find((c) => c.kit === 'pushbutton' && c.variant === 'stop');
  const contactor = project.components.find((c) => c.kit === 'contactor');
  const motor = project.components.find((c) => c.kit === 'motor');
  const fault = (runtime.shortFault ? 1 : 0) + Object.values(runtime.mcbOpen).filter(Boolean).length + Object.values(runtime.overloadTripped).filter(Boolean).length + Object.values(runtime.contactorTripped).filter(Boolean).length + (runtime.phaseLoss ? 1 : 0) > 0;
  const channels: LaChannel[] = [
    { key: 'start', label: 'START', value: !!(startBtn && runtime.pressed[startBtn.id]), color: '#22c55e' },
    { key: 'stop', label: 'STOP', value: !(stopBtn && runtime.pressed[stopBtn.id]), color: '#f87171' },
    { key: 'coil', label: 'COIL', value: !!(contactor && solved.coils[contactor.id]), color: '#fbbf24' },
    { key: 'motor', label: 'MOTOR', value: !!(motor && solved.motors[motor.id]?.on), color: '#38bdf8' },
    { key: 'ol', label: 'OL 95-96', value: !Object.values(runtime.overloadTripped).some(Boolean), color: '#a78bfa' },
    { key: 'fault', label: 'FAULT', value: fault, color: '#ef4444' },
  ];
  const channelsRef = useRef(channels);
  channelsRef.current = channels;
  const [history, setHistory] = useState<Record<string, boolean[]>>({});

  useEffect(() => {
    const timer = window.setInterval(() => {
      setHistory((prev) => {
        const next: Record<string, boolean[]> = {};
        for (const ch of channelsRef.current) {
          next[ch.key] = [...(prev[ch.key] ?? []), ch.value].slice(-64);
        }
        return next;
      });
    }, 140);
    return () => window.clearInterval(timer);
  }, []);

  const laneH = 22;
  const W = 360;
  const H = channels.length * laneH + 16;

  return (
    <section className="wb-card wb-logic" aria-label="Logic analyzer">
      <div className="wb-card-head">
        <div>
          <span className="wb-kicker">INSTRUMENTS · LOGIC ANALYZER</span>
          <b>LA-8 digital timing traces</b>
        </div>
        <span className="meter-cat">8 CH · 50 ms</span>
      </div>
      <div className="logic-screen">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Digital logic traces for start, stop, contactor coil, motor, overload and fault">
          <rect width={W} height={H} fill="#04121a" />
          {Array.from({ length: 10 }).map((_, i) => <line key={i} x1={70 + i * 29} y1="0" x2={70 + i * 29} y2={H} stroke="#14313f" strokeWidth="1" />)}
          {channels.map((ch, ci) => {
            const yHigh = ci * laneH + 12;
            const yLow = yHigh + 11;
            const hist = history[ch.key] ?? [];
            let d = '';
            hist.forEach((v, i) => {
              const x0 = 70 + (i / 64) * (W - 78);
              const x1 = 70 + ((i + 1) / 64) * (W - 78);
              const y = v ? yHigh : yLow;
              d += `${i === 0 ? 'M' : 'L'} ${x0.toFixed(1)} ${y} L ${x1.toFixed(1)} ${y} `;
            });
            return (
              <g key={ch.key}>
                <text x="6" y={yLow + 1} fontSize="7.5" fill={ch.value ? ch.color : '#6f8aa3'} fontFamily="var(--mono)" fontWeight="700">{ch.label}</text>
                <circle cx="58" cy={yHigh + 5} r="3" fill={ch.value ? ch.color : '#1c3345'} />
                {d && <path d={d} fill="none" stroke={ch.color} strokeWidth="1.7" opacity="0.95" />}
                <line x1="70" y1={ci * laneH + laneH} x2={W} y2={ci * laneH + laneH} stroke="#0f2735" strokeWidth="1" />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="logic-states">
        {channels.map((ch) => <span key={ch.key} className={ch.value ? 'on' : ''} style={{ color: ch.value ? ch.color : undefined }}><i style={{ background: ch.value ? ch.color : undefined }} />{ch.label}</span>)}
      </div>
      <p className="meter-hint">Samples every relay coil, pushbutton and fault output. Logic 1 = high / active. Use it to check seal-in timing and trip sequences.</p>
    </section>
  );
}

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

function sampleShape(wave: string, phase: number, sampleT: number, i: number): number {
  const frac = ((phase / (2 * Math.PI)) % 1 + 1) % 1;
  switch (wave) {
    case 'square':
      return frac < 0.5 ? 0.86 : -0.86;
    case 'pulse':
      return frac < 0.25 ? 0.9 : -0.7;
    case 'triangle':
      return 1 - 4 * Math.abs(frac - 0.5);
    case 'sawtooth':
      return 2 * frac - 1;
    case 'noise':
      return Math.sin(i * 12.9898 + sampleT * 437.5) * 0.72 + Math.cos(i * 78.233 - sampleT * 213.1) * 0.24;
    case 'am':
      return (0.62 + 0.36 * Math.sin(phase * 0.16)) * Math.sin(phase * 1.8);
    case 'fm':
      return Math.sin(phase + 2.4 * Math.sin(phase * 0.2));
    case 'dc':
      return 0.75;
    default:
      return Math.sin(phase);
  }
}

export function Oscilloscope({ solved, clock }: { solved: WBSolved; clock: number }) {
  const [frozen, setFrozen] = useState<number | null>(null);
  const [showV, setShowV] = useState(true);
  const [showI, setShowI] = useState(true);
  const t = frozen ?? clock;
  const motor = Object.values(solved.motors)[0];
  const analogActive = Object.values(solved.analog).find((a) => a.active && ((a.freqHz ?? 0) > 0 || Math.abs(a.vOut ?? a.vIn ?? 0) > 0.05));
  const digClock = Object.values(solved.digital).find((d) => (d.freqHz ?? 0) > 0);
  const activeWave = motor?.on
    ? 'sine'
    : Object.values(solved.nodeWave ?? {}).find((w) => w && w !== 'dc') ?? (analogActive && !analogActive.freqHz ? 'dc' : 'sine');
  const on = !!motor?.on || !!analogActive || !!digClock;
  const sigFreq = motor?.on ? 50 : analogActive?.freqHz || digClock?.freqHz || 50;
  const Vrms = motor?.on ? motor.voltage : analogActive ? Math.abs(analogActive.vOut ?? analogActive.vIn ?? 0) : digClock?.logicOut ? 5 : 0;
  const Irms = motor?.on ? motor.current : (analogActive?.currentMa ?? 0) / 1000;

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
      const dispFreq = sigFreq > 200 ? 50 : Math.max(15, sigFreq);
      const ang = 2 * Math.PI * dispFreq * sampleT;
      const ripple = activeWave === 'sine' ? 0.012 * Math.sin(2 * Math.PI * 350 * sampleT) : 0;
      const isDcOnly = !motor?.on && !digClock && (!analogActive?.freqHz || analogActive.freqHz === 0) && activeWave === 'dc';
      const vNorm = on ? (isDcOnly ? 0.75 : sampleShape(digClock && !analogActive ? 'square' : activeWave, ang, sampleT, i) + ripple) : 0.018 * Math.sin(2 * Math.PI * 2.3 * sampleT);
      const iNorm = on ? (isDcOnly ? 0.35 : sampleShape(digClock && !analogActive ? 'square' : activeWave, ang - 0.58, sampleT, i) * 0.78) : 0.01 * Math.sin(2 * Math.PI * 1.7 * sampleT);
      const vy = mid - vNorm * 44;
      const iy = mid - iNorm * 44;
      volts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${vy.toFixed(1)}`);
      amps.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${iy.toFixed(1)}`);
    }
    return { volts: volts.join(' '), amps: amps.join(' ') };
  }, [t, on, sigFreq, motor?.on, analogActive?.freqHz, activeWave, digClock]);

  const hold = () => setFrozen((f) => (f == null ? clock : null));
  const waveTag = !on ? 'IDLE' : (digClock && !analogActive ? 'SQUARE' : activeWave.toUpperCase());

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
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Oscilloscope traces for circuit voltage and current">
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
          <text x="12" y="14" fontSize="8" fill="#fbbf24" fontWeight={800}>CH1 · V(SIG)</text>
          <text x="104" y="14" fontSize="8" fill="#22d3ee" fontWeight={800}>CH2 · I(LOAD)</text>
          <text x={W - 10} y="14" fontSize="7.5" fill="#7fa3b8" textAnchor="end" fontFamily="var(--mono)">5 ms/div · {on ? 'TRIG’D' : 'NO SIGNAL'}</text>
          <text x="12" y={H - 8} fontSize="7.5" fill="#7fa3b8" fontFamily="var(--mono)">M {frozen != null ? 'HOLD' : 'RUN'} · {waveTag} · {sigFreq >= 1000 ? `${(sigFreq / 1000).toFixed(1)} kHz` : `${sigFreq.toFixed(1)} Hz`}</text>
        </svg>
      </div>
      <div className="scope-bar">
        <button type="button" className={`scope-chip v ${showV ? 'on' : ''}`} onClick={() => setShowV((v) => !v)}><i />CH1 {Vrms.toFixed(1)} V<small>RMS</small></button>
        <button type="button" className={`scope-chip i ${showI ? 'on' : ''}`} onClick={() => setShowI((v) => !v)}><i />CH2 {Irms.toFixed(2)} A<small>RMS</small></button>
        <div className="scope-stats">
          <span><small>f</small>{on ? (sigFreq >= 1000 ? `${(sigFreq / 1000).toFixed(1)} kHz` : `${sigFreq.toFixed(1)} Hz`) : '---'}</span>
          <span><small>Vpk</small>{on ? (Vrms * Math.SQRT2).toFixed(1) + ' V' : '0 V'}</span>
          <span><small>PF</small>{motor?.on ? '0.86' : on ? '1.00' : '---'}</span>
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- multimeter ------------------------------ */

export type MeterMode = 'V' | 'A' | 'Ω' | 'cont' | 'diode';

export interface MeterReading {
  text: string;
  unit: string;
  note: string;
  ac: boolean;
  continuity: boolean;
  live: boolean;
  numeric: number | null;
}

const isRootReferenced = (solved: WBSolved, r: string | undefined): boolean => {
  if (!r) return false;
  return (
    r === solved.neutralRoot ||
    !!solved.rootPhase[r] ||
    solved.nodeV[r] !== undefined ||
    (solved.nodeAcV[r] ?? 0) > 0.05
  );
};

function diodeJunctionCheck(
  project: WBProject,
  solved: WBSolved,
  a: WBTerminal,
  b: WBTerminal,
): { vf: number; label: string; forward: boolean } | null {
  const ra = solved.roots[`${a.comp}:${a.term}`];
  const rb = solved.roots[`${b.comp}:${b.term}`];
  if (!ra || !rb || ra === rb) return null;

  const matches = (compId: string, t1: string, t2: string) => {
    const r1 = solved.roots[`${compId}:${t1}`];
    const r2 = solved.roots[`${compId}:${t2}`];
    if (!r1 || !r2) return null;
    if (r1 === ra && r2 === rb) return 'fwd' as const;
    if (r1 === rb && r2 === ra) return 'rev' as const;
    return null;
  };

  for (const c of project.components) {
    if (c.kit === 'diode') {
      const m = matches(c.id, 'A', 'K');
      if (!m) continue;
      const isLed = c.variant === 'led' || c.variant.startsWith('led-');
      const vf =
        c.variant === 'clamping'
          ? 0.32
          : c.variant === 'tvs'
            ? 0.72
            : c.variant === 'led-blue'
              ? 3.10
              : c.variant === 'led-white'
                ? 3.20
                : c.variant === 'led-red' || c.variant === 'led-yellow'
                  ? 1.95
                  : isLed
                    ? 2.20
                    : 0.68;
      return {
        vf,
        forward: m === 'fwd',
        label: isLed ? `${c.label.split(' ')[0]} LED` : c.label.split(' ')[0],
      };
    }
    if (c.kit === 'el_comp' && c.variant === 'optocoupler') {
      const m = matches(c.id, 'A', 'K');
      if (m) return { vf: 1.15, forward: m === 'fwd', label: 'Optocoupler LED' };
    }
    if (c.kit === 'el_comp' && c.variant === 'rgb-led') {
      const mr = matches(c.id, 'R', 'COM');
      if (mr) return { vf: 1.95, forward: mr === 'fwd', label: 'RGB Red LED' };
      const mg = matches(c.id, 'G', 'COM');
      if (mg) return { vf: 2.20, forward: mg === 'fwd', label: 'RGB Green LED' };
      const mb = matches(c.id, 'B', 'COM');
      if (mb) return { vf: 3.05, forward: mb === 'fwd', label: 'RGB Blue LED' };
    }
    if (c.kit === 'bridge_rect') {
      for (const acT of ['AC1', 'AC2']) {
        const mPos = matches(c.id, acT, '+');
        if (mPos) return { vf: 0.68, forward: mPos === 'fwd', label: `Bridge ${acT}→+` };
        const mNeg = matches(c.id, '-', acT);
        if (mNeg) return { vf: 0.68, forward: mNeg === 'fwd', label: `Bridge -→${acT}` };
      }
      const mTot = matches(c.id, '-', '+');
      if (mTot) return { vf: 1.36, forward: mTot === 'fwd', label: 'Bridge 2-diode drop' };
    }
  }
  return null;
}

function branchCurrentAmps(project: WBProject, solved: WBSolved, a: WBTerminal, b: WBTerminal): { current: number; note: string } {
  const ca: WBComp | undefined = project.components.find((c) => c.id === a.comp);
  const cb: WBComp | undefined = project.components.find((c) => c.id === b.comp);
  const sameComp = !!ca && !!cb && ca.id === cb.id;
  const ra = solved.roots[`${a.comp}:${a.term}`];
  const rb = solved.roots[`${b.comp}:${b.term}`];

  // If either probe is completely unreferenced / floating, open circuit => 0 A
  if (!ra || !rb) {
    return { current: 0, note: 'Open circuit — one or both terminals are unconnected.' };
  }

  if (sameComp && ca) {
    if (ca.kit === 'motor') {
      const m = solved.motors[ca.id];
      const winding = new Set(['U', 'V', 'W']);
      if (winding.has(a.term) && winding.has(b.term)) {
        return {
          current: m?.on ? m.current : 0,
          note: m?.on ? 'Motor line current · inductive load' : 'Motor stopped / open path. 0 A.',
        };
      }
    }
    if (ca.kit === 'lamp') {
      const lit = !!solved.lamps[ca.id];
      return { current: lit ? 0.087 : 0, note: lit ? 'Lamp branch current · closed circuit' : 'Lamp is off / open circuit.' };
    }
    if (ca.kit === 'contactor') {
      if ((a.term === 'A1' && b.term === 'A2') || (a.term === 'A2' && b.term === 'A1')) {
        const on = !!solved.coils[ca.id];
        return { current: on ? 0.042 : 0, note: on ? 'Contactor coil holding current' : 'Coil de-energised.' };
      }
      if (ra === rb) {
        // Closed pole or auxiliary contact: find current of motor/lamp on the same closed root
        const load = project.components.find((c) => {
          if (c.kit === 'motor' && solved.motors[c.id]?.on) {
            return ['U', 'V', 'W'].some((t) => solved.roots[`${c.id}:${t}`] === ra);
          }
          if (c.kit === 'lamp' && solved.lamps[c.id]) {
            return ['X1', 'X2'].some((t) => solved.roots[`${c.id}:${t}`] === ra);
          }
          return false;
        });
        if (load?.kit === 'motor') {
          return { current: solved.motors[load.id]?.current ?? 0, note: `Closed contact carrying ${load.label.split(' ')[0]} current.` };
        }
        if (load?.kit === 'lamp') {
          return { current: 0.087, note: `Closed contact carrying ${load.label.split(' ')[0]} current.` };
        }
        return { current: 0, note: 'Contact closed — no active load current in this branch.' };
      }
      return { current: 0, note: 'Contact is OPEN — no current flows.' };
    }
    const an = solved.analog[ca.id];
    if (an?.currentMa !== undefined) {
      const cur = an.active ? (an.currentMa ?? 0) / 1000 : 0;
      return { current: cur, note: cur > 0 ? `Branch current · ${an.statusText}` : `Open / idle · ${an.statusText}` };
    }
    if (ca.kit === 'el_switch' || ca.kit === 'fuse' || ca.kit === 'mcb' || ca.kit === 'overload') {
      if (ra !== rb) {
        return { current: 0, note: 'Open switch / blown fuse — 0 A.' };
      }
      // Check if an active load sits directly on the same closed branch
      for (const c of project.components) {
        if (c.kit === 'motor' && solved.motors[c.id]?.on && ['U', 'V', 'W'].some((t) => solved.roots[`${c.id}:${t}`] === ra)) {
          return { current: solved.motors[c.id].current, note: `Closed branch carrying ${c.label.split(' ')[0]} current.` };
        }
        if (c.kit === 'lamp' && solved.lamps[c.id] && ['X1', 'X2'].some((t) => solved.roots[`${c.id}:${t}`] === ra)) {
          return { current: 0.087, note: `Closed branch carrying ${c.label.split(' ')[0]} current.` };
        }
        const can = solved.analog[c.id];
        if (can?.active && (can.currentMa ?? 0) > 0) {
          const onBranch = Object.entries(solved.roots).some(([key, root]) => key.startsWith(`${c.id}:`) && root === ra);
          if (onBranch) {
            return { current: (can.currentMa ?? 0) / 1000, note: `Series current through ${c.label.split(' ')[0]}.` };
          }
        }
      }
      return { current: 0, note: 'Switch closed, no load current on this branch.' };
    }
  }

  // Different components: only report current if probes share the same closed energized conductor carrying an active load
  if (ra === rb) {
    for (const c of project.components) {
      if (c.kit === 'motor' && solved.motors[c.id]?.on && ['U', 'V', 'W'].some((t) => solved.roots[`${c.id}:${t}`] === ra)) {
        return { current: solved.motors[c.id].current, note: `Conductor carrying ${c.label.split(' ')[0]} line current.` };
      }
      if (c.kit === 'lamp' && solved.lamps[c.id] && ['X1', 'X2'].some((t) => solved.roots[`${c.id}:${t}`] === ra)) {
        return { current: 0.087, note: `Conductor carrying ${c.label.split(' ')[0]} current.` };
      }
      const can = solved.analog[c.id];
      if (can?.active && (can.currentMa ?? 0) > 0) {
        const onBranch = Object.entries(solved.roots).some(([key, root]) => key.startsWith(`${c.id}:`) && root === ra);
        if (onBranch) {
          return { current: (can.currentMa ?? 0) / 1000, note: `Series branch current through ${c.label.split(' ')[0]}.` };
        }
      }
    }
    return { current: 0, note: 'Closed node — no active load current detected.' };
  }

  // Check if there is an active closed loop specifically between these two nodes (e.g. across a resistor/LED/bulb/motor)
  const rBetween = resistanceBetween(project, solved, a, b);
  const vBetween = voltageBetween(solved, a.comp, a.term, b.comp, b.term);
  if (Number.isFinite(rBetween) && rBetween > 0.1 && vBetween > 0.01 && isRootReferenced(solved, ra) && isRootReferenced(solved, rb)) {
    const iEst = vBetween / rBetween;
    return { current: iEst, note: `Calculated closed-path current (${vBetween.toFixed(1)} V / ${rBetween.toFixed(1)} Ω).` };
  }
  return { current: 0, note: 'Open circuit — no current flows between probes.' };
}

export function meterReading(project: WBProject, solved: WBSolved, probes: WBTerminal[], mode: MeterMode): MeterReading {
  const defaultUnit = mode === 'V' ? 'V' : mode === 'A' ? 'A' : mode === 'diode' ? 'V' : 'Ω';
  const empty: MeterReading = {
    text: '---',
    unit: defaultUnit,
    note: mode === 'diode'
      ? 'RED on Anode (+), BLACK on Cathode (−) to test bias.'
      : 'Touch RED and BLACK probes to two terminals.',
    ac: mode === 'V' || mode === 'A',
    continuity: false,
    live: false,
    numeric: null,
  };
  if (probes.length < 2) return empty;
  const [a, b] = probes;
  const ra = solved.roots[`${a.comp}:${a.term}`];
  const rb = solved.roots[`${b.comp}:${b.term}`];
  const voltage = voltageBetween(solved, a.comp, a.term, b.comp, b.term);
  const live = voltage > 5;

  if (mode === 'V') {
    const refA = isRootReferenced(solved, ra);
    const refB = isRootReferenced(solved, rb);
    const isAc =
      !!(ra && (solved.rootPhase[ra] || (solved.nodeAcV[ra] ?? 0) > 0.05)) ||
      !!(rb && (solved.rootPhase[rb] || (solved.nodeAcV[rb] ?? 0) > 0.05));
    const is1Ph = Math.abs(solved.lineV - solved.phaseV) < 1;
    const isLine = Math.abs(voltage - solved.lineV) < 3 && isAc;
    let note = '';
    if (!refA || !refB) {
      note = 'Open circuit — reference probe is floating.';
    } else if (voltage > 100 && isAc) {
      note = is1Ph
        ? 'Single-phase AC supply voltage'
        : `${isLine ? 'Phase-to-phase' : 'Phase-to-neutral'} AC line voltage`;
    } else if (Math.abs(voltage) < 0.01) {
      note = 'No potential difference between probes.';
    } else {
      note = isAc ? 'AC signal / RMS voltage present.' : 'DC potential difference between probes.';
    }
    const measV = refA && refB ? voltage : 0;
    return {
      text: measV >= 10 ? measV.toFixed(1) : measV.toFixed(2),
      unit: isAc ? 'V~' : 'V⎓',
      note,
      ac: isAc,
      continuity: false,
      live: measV > 5,
      numeric: measV,
    };
  }

  if (mode === 'A') {
    const { current, note } = branchCurrentAmps(project, solved, a, b);
    const isAc =
      !!(ra && (solved.rootPhase[ra] || (solved.nodeAcV[ra] ?? 0) > 0.05)) ||
      !!(rb && (solved.rootPhase[rb] || (solved.nodeAcV[rb] ?? 0) > 0.05));
    const text = current >= 1 ? current.toFixed(2) : current > 0 ? current.toFixed(3) : '0.000';
    return { text, unit: isAc ? 'A~' : 'A⎓', note, ac: isAc, continuity: false, live, numeric: current };
  }

  // Diode bias test mode (forward bias reads Vf, reverse bias reads 0.00)
  if (mode === 'diode') {
    if (live) {
      return {
        text: 'OL',
        unit: 'V',
        note: 'Live circuit! De-energise before diode test.',
        ac: false,
        continuity: false,
        live: true,
        numeric: null,
      };
    }
    const dj = diodeJunctionCheck(project, solved, a, b);
    if (dj) {
      if (dj.forward) {
        return {
          text: dj.vf.toFixed(2),
          unit: 'V',
          note: `Forward bias (${dj.label}) — conducting`,
          ac: false,
          continuity: true,
          live: false,
          numeric: dj.vf,
        };
      }
      return {
        text: '0.00',
        unit: 'V',
        note: `Reverse bias (${dj.label}) — reads 0 (blocking)`,
        ac: false,
        continuity: false,
        live: false,
        numeric: 0,
      };
    }
    const r = resistanceBetween(project, solved, a, b);
    if (Number.isFinite(r) && r < 2) {
      return { text: '0.00', unit: 'V', note: 'Direct short / closed wire (0.00 V drop).', ac: false, continuity: true, live: false, numeric: 0 };
    }
    return { text: 'OL', unit: 'V', note: 'Open circuit — no semiconductor junction found.', ac: false, continuity: false, live: false, numeric: null };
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
  const text = r < 1 ? r.toFixed(2) : r >= 1000 ? `${(r / 1000).toFixed(2)}k` : r.toFixed(1);
  return { text, unit: 'Ω', note: r < 1 ? 'Very low resistance — closed contact or wire.' : 'Resistance of the path between probes.', ac: false, continuity: r < 30, live: false, numeric: r };
}

const MODES: { id: MeterMode; label: string; hint: string }[] = [
  { id: 'V', label: 'V~', hint: 'AC / DC voltmeter' },
  { id: 'A', label: 'A~', hint: 'Branch ammeter' },
  { id: 'Ω', label: 'Ω', hint: 'Ohmmeter' },
  { id: 'cont', label: '•)))', hint: 'Continuity tester' },
  { id: 'diode', label: '→|', hint: 'Diode bias & Vf test' },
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
            <span>{mode === 'diode' ? '→| DIODE' : mode === 'cont' ? '•))) CONT' : reading.ac ? '~ AC' : '⎓ DC'}</span>
            <span>AUTO</span>
            {reading.continuity && mode === 'cont' && <span className="meter-beep">BEEP</span>}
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
        <p className="meter-hint">
          {mode === 'diode'
            ? 'Touch RED to Anode (A / +) and BLACK to Cathode (K / −). Reverse bias reads 0.00.'
            : 'In Edit, press a meter range, then tap two terminals. In Run or View, tap terminals at any time.'}
        </p>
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
  if (solved.analog[comp.id]?.currentMa !== undefined) {
    const a = (solved.analog[comp.id].currentMa ?? 0) / 1000;
    return { current: a, note: `Clamped ${comp.label} conductor · ${solved.analog[comp.id].statusText}` };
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
  const digNodes = project.components.filter(
    (c) => c.kit === 'logic_gate' || c.kit === 'flipflop' || c.kit === 'digital_io' || c.kit === 'digital_msi' || (c.kit === 'el_comp' && c.variant === 'ic-555'),
  );
  const PALETTE = ['#22c55e', '#38bdf8', '#fbbf24', '#a78bfa', '#f472b6', '#34d399', '#fb923c', '#f87171'];
  const channels: LaChannel[] = !contactor && !motor && digNodes.length > 0
    ? digNodes.slice(0, 8).map((c, idx) => {
        const d = solved.digital[c.id];
        const a = solved.analog[c.id];
        const val = d ? !!(d.logicOut ?? d.qOut ?? d.active) : !!a?.active;
        return { key: c.id, label: c.label.split(' ')[0].slice(0, 8), value: val, color: PALETTE[idx % PALETTE.length] };
      })
    : [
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

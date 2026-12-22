import { useMemo, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import {
  BOX_SPEC,
  WIRE_COLORS,
  netState,
  terminalDefs,
  terminalPos,
  termKey,
  type WBComp,
  type WBProject,
  type WBRuntime,
  type WBSolved,
  type WBTerminal,
  type WireColorKey,
  type ViewKey,
} from './model';
import { schTerms, termPosFor } from './schematic';
import {
  PANEL_GEOM,
  WIRING_SIZE,
  buildDuctWirePts,
  computeWiringLayout,
  polylineMidpoint,
  roundedPolyPath,
  wiringLocalTerms,
} from './wiringLayout';
import {
  IEC,
  IecCoil,
  IecContactV,
  IecContactor3P,
  IecDeviceTag,
  IecEarth,
  IecFuse,
  IecLamp,
  IecMcb3P,
  IecMotor3P,
  IecOverload3P,
  IecTermMark,
} from './IecSymbols';
import { ALL_EXTRA_KITS } from './electronicsData';
import { ElectronicSchematicSymbol, ElectronicWiringArt } from './ElectronicSymbols';
import { LibrarySymbolArt } from './symbolLibraries/SymbolLibraryArt';
import { meterReading, type MeterMode } from './Instruments';
import { smartWireGeometry, type RouteObstacle } from './routing';
import { PartRotationContext } from './IecSymbols';

export interface TermRef extends WBTerminal {
  x: number;
  y: number;
}

interface Props {
  project: WBProject;
  runtime: WBRuntime;
  solved: WBSolved;
  view: ViewKey;
  editing: boolean;
  selected: string | null;
  selectedWire: string | null;
  wireColor: WireColorKey;
  wireStart: WBTerminal | null;
  hoverWorld: { x: number; y: number } | null;
  hoverTerm: WBTerminal | null;
  probes: WBTerminal[];
  meterMode?: MeterMode;
  gridOn: boolean;
  gridStyle: 'dots' | 'lines';
  snapStep: number;
  symbolStd: 'iec' | 'ansi';
  flowDir: 'conventional' | 'electron';
  zoom: number;
  pan: { x: number; y: number };
  viewW: number;
  viewH: number;
  svgRef: RefObject<SVGSVGElement | null>;
  wireDropTerm: WBTerminal | null;
  tankLevel?: number;
  tankDrain?: boolean;
  timerLeft?: number;
  onCompPointerDown: (e: ReactPointerEvent, id: string) => void;
  onTermPointerDown: (e: ReactPointerEvent, comp: string, term: string) => void;
  onWirePointerDown: (e: ReactPointerEvent, id: string) => void;
  onWireGripPointerDown: (e: ReactPointerEvent, id: string) => void;
  onWireEndPointerDown: (e: ReactPointerEvent, id: string, end: 'from' | 'to') => void;
  onTermHover: (t: WBTerminal | null) => void;
  onBgPointerDown: (e: ReactPointerEvent) => void;
  onBgPointerMove: (e: ReactPointerEvent) => void;
  onBgPointerUp: (e: ReactPointerEvent) => void;
  onWheel: (e: React.WheelEvent) => void;
}

const PUSH_COLORS: Record<string, { a: string; b: string; c: string }> = {
  start: { a: '#4ade80', b: '#15803d', c: '#052e16' },
  stop: { a: '#f87171', b: '#b91c1c', c: '#3f0a0a' },
  estop: { a: '#fbbf24', b: '#b45309', c: '#451a03' },
  selector: { a: '#f0b429', b: '#b45309', c: '#451a03' },
  'float-no': { a: '#38bdf8', b: '#0284c7', c: '#082f49' },
  'float-nc': { a: '#38bdf8', b: '#0369a1', c: '#082f49' },
};

const LAMP_COLORS: Record<string, string> = {
  green: '#22c55e',
  red: '#ef4444',
  amber: '#f59e0b',
  blue: '#3b82f6',
};

interface Pt { x: number; y: number }

/** Orthogonal (Manhattan) wire route with rounded corners, supporting independent bendX, bendY, and alignment mode. */
function wireGeometry(
  a: { x: number; y: number; ox?: number; oy?: number },
  b: { x: number; y: number; ox?: number; oy?: number },
  bend = 0,
  opts?: { bendX?: number; bendY?: number; route?: 'auto' | 'hv' | 'vh' },
) {
  const bxOff = opts?.bendX ?? 0;
  const byOff = opts?.bendY ?? 0;
  const route = opts?.route ?? 'auto';
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const aVert = a.ox != null && a.oy != null ? Math.abs(a.oy) >= Math.abs(a.ox) : Math.abs(dy) >= Math.abs(dx);
  const bVert = b.ox != null && b.oy != null ? Math.abs(b.oy) >= Math.abs(b.ox) : aVert;
  const stub = 22;
  let pts: Pt[];
  if (route === 'hv') {
    const mx = (a.x + b.x) / 2 + bxOff + bend;
    const my = (a.y + b.y) / 2 + byOff;
    pts = Math.abs(byOff) > 1
      ? [{ x: a.x, y: a.y }, { x: mx, y: a.y }, { x: mx, y: my }, { x: b.x, y: my }, { x: b.x, y: b.y }]
      : [{ x: a.x, y: a.y }, { x: mx, y: a.y }, { x: mx, y: b.y }, { x: b.x, y: b.y }];
  } else if (route === 'vh') {
    const my = (a.y + b.y) / 2 + byOff + bend;
    const mx = (a.x + b.x) / 2 + bxOff;
    pts = Math.abs(bxOff) > 1
      ? [{ x: a.x, y: a.y }, { x: a.x, y: my }, { x: mx, y: my }, { x: mx, y: b.y }, { x: b.x, y: b.y }]
      : [{ x: a.x, y: a.y }, { x: a.x, y: my }, { x: b.x, y: my }, { x: b.x, y: b.y }];
  } else if (aVert && bVert) {
    if (Math.abs(a.x - b.x) < 1) {
      const offX = bend + bxOff;
      if (Math.abs(offX) < 1) {
        pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      } else {
        const my = (a.y + b.y) / 2 + byOff;
        pts = [{ x: a.x, y: a.y }, { x: a.x, y: my - 14 }, { x: a.x + offX, y: my - 14 }, { x: a.x + offX, y: my + 14 }, { x: b.x, y: my + 14 }, { x: b.x, y: b.y }];
      }
    } else {
      const near = Math.abs(a.y - b.y) < 40;
      const my = near ? b.y + bend + byOff : (a.y + b.y) / 2 + bend + byOff;
      if (Math.abs(bxOff) > 1) {
        const mx = (a.x + b.x) / 2 + bxOff;
        pts = [{ x: a.x, y: a.y }, { x: a.x, y: my }, { x: mx, y: my }, { x: mx, y: b.y }, { x: b.x, y: b.y }];
      } else {
        pts = [{ x: a.x, y: a.y }, { x: a.x, y: my }, { x: b.x, y: my }, { x: b.x, y: b.y }];
      }
    }
  } else if (!aVert && !bVert) {
    if (Math.abs(a.y - b.y) < 1) {
      const offY = bend + byOff;
      if (Math.abs(offY) < 1) {
        pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      } else {
        const mx = (a.x + b.x) / 2 + bxOff;
        pts = [{ x: a.x, y: a.y }, { x: mx - 14, y: a.y }, { x: mx - 14, y: a.y + offY }, { x: mx + 14, y: a.y + offY }, { x: mx + 14, y: b.y }, { x: b.x, y: b.y }];
      }
    } else {
      const near = Math.abs(a.x - b.x) < 40;
      const mx = near ? b.x + bend + bxOff : (a.x + b.x) / 2 + bend + bxOff;
      if (Math.abs(byOff) > 1) {
        const my = (a.y + b.y) / 2 + byOff;
        pts = [{ x: a.x, y: a.y }, { x: mx, y: a.y }, { x: mx, y: my }, { x: b.x, y: my }, { x: b.x, y: b.y }];
      } else {
        pts = [{ x: a.x, y: a.y }, { x: mx, y: a.y }, { x: mx, y: b.y }, { x: b.x, y: b.y }];
      }
    }
  } else if (aVert && !bVert) {
    const sgn = Math.sign(b.x - a.x) || 1;
    const bx = (b.ox != null ? b.x + b.ox * stub : b.x - sgn * stub) + bxOff;
    const base = Math.abs(a.y - b.y) < 40 ? b.y : a.y;
    const cy = base + bend + byOff;
    pts = [{ x: a.x, y: a.y }, { x: a.x, y: cy }, { x: bx, y: cy }, { x: bx, y: b.y }, { x: b.x, y: b.y }];
  } else {
    const sgnX = Math.sign(dx) || 1;
    const ax = a.ox != null ? a.x + a.ox * stub : a.x + sgnX * stub;
    const sgnY = Math.sign(dy) || 1;
    const by = (b.oy != null ? b.y + b.oy * stub : b.y - sgnY * stub) + byOff;
    const cx = (ax + b.x) / 2 + bend + bxOff;
    pts = [{ x: a.x, y: a.y }, { x: ax, y: a.y }, { x: cx, y: a.y }, { x: cx, y: by }, { x: b.x, y: by }, { x: b.x, y: b.y }];
  }
  // Drop duplicate points
  const clean: Pt[] = [];
  for (const p of pts) {
    const last = clean[clean.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) clean.push(p);
  }
  const r = 9;
  let d = `M ${clean[0].x.toFixed(1)} ${clean[0].y.toFixed(1)}`;
  for (let i = 1; i < clean.length - 1; i++) {
    const p0 = clean[i - 1];
    const p1 = clean[i];
    const p2 = clean[i + 1];
    const l1 = Math.hypot(p1.x - p0.x, p1.y - p0.y);
    const l2 = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const c1 = { x: p1.x + ((p0.x - p1.x) / (l1 || 1)) * rr, y: p1.y + ((p0.y - p1.y) / (l1 || 1)) * rr };
    const c2 = { x: p1.x + ((p2.x - p1.x) / (l2 || 1)) * rr, y: p1.y + ((p2.y - p1.y) / (l2 || 1)) * rr };
    d += ` L ${c1.x.toFixed(1)} ${c1.y.toFixed(1)} Q ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} ${c2.x.toFixed(1)} ${c2.y.toFixed(1)}`;
  }
  const last = clean[clean.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  // Midpoint along the polyline (for the wire number label)
  let total = 0;
  const segs: number[] = [];
  for (let i = 1; i < clean.length; i++) {
    const len = Math.hypot(clean[i].x - clean[i - 1].x, clean[i].y - clean[i - 1].y);
    segs.push(len);
    total += len;
  }
  let need = total / 2;
  let mid: Pt = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  for (let i = 0; i < segs.length; i++) {
    if (need <= segs[i] || i === segs.length - 1) {
      const t = segs[i] > 0 ? Math.min(1, need / segs[i]) : 0;
      mid = { x: clean[i].x + (clean[i + 1].x - clean[i].x) * t, y: clean[i].y + (clean[i + 1].y - clean[i].y) * t };
      break;
    }
    need -= segs[i];
  }
  return { d, mid, pts: clean };
}

/* ----------------------------- device artwork ------------------------------ */

function InstrumentArt({
  comp,
  solved,
  wiring,
  project,
  probes,
  meterMode = 'V',
}: {
  comp: WBComp;
  solved: WBSolved;
  wiring: boolean;
  project?: WBProject;
  probes?: WBTerminal[];
  meterMode?: MeterMode;
}) {
  const { w, h } = BOX_SPEC[comp.kit];
  const motor = Object.values(solved.motors).find((m) => m.on);
  const lineV = motor?.voltage ?? solved.lineV;
  const current = motor?.current ?? 0;
  const body = wiring ? 'url(#wbDevDark)' : '#0c1b2c';
  const edge = wiring ? '#6b8199' : '#4d7a9e';
  if (comp.kit === 'multimeter') {
    const reading = project ? meterReading(project, solved, probes ?? [], meterMode) : null;
    const hasProbes = (probes?.length ?? 0) >= 2;
    const dispText = hasProbes && reading ? `${reading.text} ${reading.unit}`.trim() : '---';
    const modeTag =
      meterMode === 'diode'
        ? '→| DIODE'
        : meterMode === 'cont'
          ? '•))) CONT'
          : meterMode === 'Ω'
            ? 'Ω OHMS'
            : meterMode === 'A'
              ? (reading?.ac ? '~ A AUTO' : '⎓ A AUTO')
              : (reading?.ac ? '~ V AUTO' : '⎓ V AUTO');
    const dialDeg = meterMode === 'V' ? -45 : meterMode === 'A' ? -15 : meterMode === 'Ω' ? 18 : meterMode === 'cont' ? 48 : 78;
    return (
      <g filter={wiring ? 'url(#wbShadow)' : undefined}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill={body} stroke={edge} strokeWidth={1.8} />
        <rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={20} rx={5} fill="#253a50" />
        <text x={0} y={-h / 2 + 22} textAnchor="middle" fontSize={7.4} fill="#dbe9f6" fontWeight={800} letterSpacing="0.08em">VL-850 DMM</text>
        <rect x={-w / 2 + 10} y={-h / 2 + 34} width={w - 20} height={42} rx={6} fill="#b9c79a" stroke="#1b2a33" strokeWidth={1.8} />
        <text x={w / 2 - 16} y={-h / 2 + 49} textAnchor="end" fontSize={6.2} fill="#2d3f20" fontWeight={800}>{modeTag}</text>
        <text x={w / 2 - 16} y={-h / 2 + 67} textAnchor="end" fontSize={dispText.length > 7 ? 12.5 : 15.5} fill="#16220e" fontWeight={800} fontFamily="var(--mono)">{dispText}</text>
        <circle cx={-12} cy={18} r={20} fill="#0a1622" stroke={wiring ? '#50657c' : '#3f5f7c'} strokeWidth={2} />
        <circle cx={-12} cy={18} r={13} fill="#16283a" stroke="#8aa0b7" strokeWidth={1.4} />
        <g transform={`translate(-12 18) rotate(${dialDeg})`}>
          <line x1={0} y1={0} x2={0} y2={-11} stroke="#fbbf24" strokeWidth={2.6} strokeLinecap="round" />
        </g>
        <text x={-12} y={40} textAnchor="middle" fontSize={6.2} fill="#9fb4ca" fontWeight={700}>{meterMode.toUpperCase()}</text>
        <circle cx={24} cy={8} r={8} fill="#7f1d1d" stroke="#fca5a5" strokeWidth={1.4} />
        <text x={24} y={11} textAnchor="middle" fontSize={6.5} fill="#fff" fontWeight={800}>V/Ω</text>
        <circle cx={24} cy={30} r={8} fill="#0a1622" stroke="#cbd5e1" strokeWidth={1.4} />
        <text x={24} y={33} textAnchor="middle" fontSize={5.8} fill="#e2e8f0" fontWeight={800}>COM</text>
        <text x={0} y={h / 2 - 4} textAnchor="middle" fontSize={7.2} fill="#cfe0f3" fontWeight={700}>{comp.label}</text>
      </g>
    );
  }
  if (comp.kit === 'oscilloscope') {
    return (
      <g filter={wiring ? 'url(#wbShadow)' : undefined}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={12} fill={body} stroke={edge} strokeWidth={1.8} />
        <rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={h - 34} rx={6} fill="#04121a" stroke="#1f3a4d" strokeWidth={1.4} />
        {Array.from({ length: 7 }).map((_, i) => <line key={`v${i}`} x1={-w / 2 + 8 + ((w - 16) / 6) * i} y1={-h / 2 + 8} x2={-w / 2 + 8 + ((w - 16) / 6) * i} y2={h / 2 - 26} stroke="#123042" strokeWidth={1} />)}
        {Array.from({ length: 5 }).map((_, i) => <line key={`h${i}`} x1={-w / 2 + 8} y1={-h / 2 + 8 + ((h - 34) / 4) * i} x2={w / 2 - 8} y2={-h / 2 + 8 + ((h - 34) / 4) * i} stroke="#123042" strokeWidth={1} />)}
        <path className={motor ? 'wb-scope-wave' : undefined} d={`M ${-w / 2 + 12} 0 Q ${-w / 4} -24 ${0} 0 T ${w / 2 - 12} 0`} fill="none" stroke="#fbbf24" strokeWidth={1.8} opacity={motor ? 1 : 0.25} />
        <path className={motor ? 'wb-scope-wave' : undefined} d={`M ${-w / 2 + 12} 10 Q ${-w / 4} -10 ${0} 10 T ${w / 2 - 12} 10`} fill="none" stroke="#22d3ee" strokeWidth={1.6} opacity={motor ? 0.9 : 0.2} />
        <text x={-w / 2 + 13} y={-h / 2 + 19} fontSize={6.4} fill="#fbbf24" fontWeight={800}>CH1 {lineV.toFixed(0)} V</text>
        <text x={w / 2 - 13} y={-h / 2 + 19} textAnchor="end" fontSize={6.4} fill="#22d3ee" fontWeight={800}>CH2 {current.toFixed(1)} A</text>
        <circle cx={-w / 2 + 24} cy={h / 2 - 17} r={7} fill="#0a1622" stroke="#7c93aa" strokeWidth={1.4} />
        <circle cx={-w / 2 + 46} cy={h / 2 - 17} r={7} fill="#0a1622" stroke="#7c93aa" strokeWidth={1.4} />
        <circle cx={w / 2 - 22} cy={h / 2 - 17} r={4.5} fill={motor ? '#22c55e' : '#334155'} />
        <text x={6} y={h / 2 - 13} textAnchor="middle" fontSize={7} fill="#cfe0f3" fontWeight={700}>{comp.label}</text>
      </g>
    );
  }
  if (comp.kit === 'clampmeter') {
    return (
      <g filter={wiring ? 'url(#wbShadow)' : undefined}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill={body} stroke={edge} strokeWidth={1.8} />
        <path d={`M -28 -46 a 28 28 0 1 1 43 20`} fill="none" stroke="#93a7bd" strokeWidth={7} strokeLinecap="round" />
        <path d={`M 15 -26 a 28 28 0 0 1 -12 6`} fill="none" stroke={current > 0.05 ? '#38bdf8' : '#43566c'} strokeWidth={3} strokeLinecap="round" />
        <rect x={-36} y={-4} width={72} height={38} rx={6} fill="#b9c79a" stroke="#1b2a33" strokeWidth={1.8} />
        <text x={30} y={9} textAnchor="end" fontSize={6} fill="#2d3f20" fontWeight={800}>~ AC AUTO</text>
        <text x={30} y={25} textAnchor="end" fontSize={15} fill="#16220e" fontWeight={800} fontFamily="var(--mono)">{current >= 1 ? current.toFixed(2) : current.toFixed(3)} A</text>
        <text x={0} y={h / 2 - 6} textAnchor="middle" fontSize={7.2} fill="#cfe0f3" fontWeight={700}>{comp.label}</text>
      </g>
    );
  }
  // logic analyzer
  return (
    <g filter={wiring ? 'url(#wbShadow)' : undefined}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={11} fill={body} stroke={edge} strokeWidth={1.8} />
      <rect x={-w / 2 + 7} y={-h / 2 + 7} width={w - 14} height={h - 30} rx={5} fill="#04121a" stroke="#1f3a4d" strokeWidth={1.3} />
      {['START', 'STOP', 'COIL', 'MOTOR', 'FAULT'].map((name, i) => {
        const y = -h / 2 + 17 + i * 11;
        const high = i === 2 ? !!motor : i === 3 ? !!motor : i === 0 ? !!motor : i === 4 ? solved.shortCircuit : !motor;
        return (
          <g key={name}>
            <text x={-w / 2 + 12} y={y + 3} fontSize={5.4} fill="#8fb0c8" fontWeight={700} fontFamily="var(--mono)">{name}</text>
            <path d={`M ${-w / 2 + 44} ${y + (high ? 0 : 6)} H ${-w / 2 + 58} V ${y + (high ? 6 : 0)} H ${w / 2 - 12}`} fill="none" stroke={high ? '#5eead4' : '#38546b'} strokeWidth={1.3} transform="translate(0 0)" />
          </g>
        );
      })}
      <text x={0} y={h / 2 - 5} textAnchor="middle" fontSize={7} fill="#cfe0f3" fontWeight={700}>{comp.label}</text>
    </g>
  );
}

export function SchematicArtClassic({ comp, solved, runtime }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const { w, h } = BOX_SPEC[comp.kit];
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];
  const labelY = h / 2 + 18;

  switch (comp.kit) {
    case 'supply': {
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      const vTxt = is1Ph ? `${comp.props.dcV ?? (comp.variant === '120V-1P' ? 120 : 230)} V` : '415 V';
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={12} fill="#0c1b2c" stroke="#3b82f6" strokeWidth={1.8} />
          <text x={-46} y={-58} fontSize={9} fill="#7dd3fc" fontWeight={800} letterSpacing="0.08em">{is1Ph ? '1~ SUPPLY' : '3~ SUPPLY'}</text>
          <text x={-46} y={-42} fontSize={8} fill="#9fb4ca">{vTxt} · {comp.props.freqHz ?? 50} Hz</text>
          <path d="M -44 -8 q 9 -16 18 0 t 18 0 t 18 0" fill="none" stroke="#60a5fa" strokeWidth={2} />
          {!is1Ph && <path d="M -44 14 q 9 -16 18 0 t 18 0 t 18 0" fill="none" stroke="#60a5fa" strokeWidth={2} opacity={0.55} />}
          <text x={-46} y={44} fontSize={8.5} fill="#e2e8f0" fontWeight={700}>{comp.label}</text>
          <text x={-46} y={60} fontSize={7.5} fill="#7f93a8">{is1Ph ? 'L · N · PE' : 'L1 L2 L3 · N · PE'}</text>
          {(is1Ph ? [['L', -48], ['N', 12], ['PE', 56]] : [['L1', -58], ['L2', -26], ['L3', 6], ['N', 42], ['PE', 74]]).map(([t, y]) => (
            <text key={String(t)} x={38} y={Number(y) + 3} fontSize={7} fill="#8fa6bd" fontWeight={700}>{t}</text>
          ))}
        </g>
      );
    }
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={9} fill="#102033" stroke="#5b7fa6" strokeWidth={1.8} />
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <line x1={x} y1={-46} x2={x} y2={26} stroke="#4a6480" strokeWidth={1.5} />
              <line x1={x} y1={26} x2={open ? x + (x === 0 ? 16 : 8) : x} y2={open ? 6 : 26} stroke={open ? '#f87171' : '#2dd4bf'} strokeWidth={2.4} strokeLinecap="round" />
              <circle cx={x} cy={-46} r={2.4} fill="#94a3b8" /><circle cx={x} cy={26} r={2.4} fill="#94a3b8" />
            </g>
          ))}
          <text x={0} y={-32} textAnchor="middle" fontSize={9} fill="#e2edf8" fontWeight={800}>{comp.label}</text>
          <text x={0} y={42} textAnchor="middle" fontSize={7.8} fill={open ? '#fca5a5' : '#7dd3fc'} fontWeight={700}>{open ? 'OFF / TRIPPED' : `C${comp.props.ratedA ?? 16} · ${comp.props.ratedA ?? 16} A`}</text>
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      const aux = comp.props.aux ?? '1NO1NC';
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill="#101f31" stroke={coilOn ? '#2dd4bf' : '#56718f'} strokeWidth={coilOn ? 2.2 : 1.8} filter={coilOn ? 'url(#wbGlow)' : undefined} />
          <text x={0} y={-48} textAnchor="middle" fontSize={11.5} fill="#eef6ff" fontWeight={800}>{comp.label}</text>
          <text x={0} y={-34} textAnchor="middle" fontSize={7.4} fill="#7f93a8">{comp.props.ratedA ?? 12} A · AC CONTACTOR</text>
          {[-30, 0, 30].map((x) => (
            <g key={x}>
              <line x1={x} y1={-26} x2={x} y2={-8} stroke="#94a3b8" strokeWidth={2} />
              <line x1={x} y1={coilOn ? 0 : -8} x2={x} y2={0} stroke={coilOn ? '#2dd4bf' : '#fbbf24'} strokeWidth={2.4} strokeLinecap="round" transform={coilOn ? undefined : `rotate(-26 ${x} 0)`} />
              <line x1={x} y1={0} x2={x} y2={22} stroke="#94a3b8" strokeWidth={2} />
            </g>
          ))}
          <rect x={-36} y={34} width={72} height={26} rx={6} fill={coilOn ? 'rgba(45,212,191,.18)' : '#0a1625'} stroke={coilOn ? '#2dd4bf' : '#47617c'} strokeWidth={1.4} />
          <text x={0} y={50} textAnchor="middle" fontSize={8.2} fill={coilOn ? '#99f6e4' : '#93a9bf'} fontWeight={700}>COIL {comp.props.coilV ?? 230} V</text>
          <circle cx={-44} cy={-56} r={4} fill={tripped ? '#f87171' : coilOn ? '#34d399' : '#334155'} filter={coilOn && !tripped ? 'url(#wbGlow)' : undefined} />
          <text x={0} y={-62} textAnchor="middle" fontSize={6.6} fill={tripped ? '#fca5a5' : coilOn ? '#6ee7b7' : '#6f8297'} fontWeight={700}>{tripped ? 'TRIPPED' : coilOn ? 'ENERGISED' : 'OPEN'}</text>
          <text x={0} y={72} textAnchor="middle" fontSize={6.4} fill="#7e93a9">{aux === 'none' ? 'NO AUX' : aux === '1NO' ? '13–14 NO AUX' : aux === '1NO1NC' ? '13–14 / 21–22 AUX' : '2 NO + 2 NC AUX'}</text>
        </g>
      );
    }
    case 'overload': {
      const tripped = !!runtime.overloadTripped[id];
      const set = comp.props.overloadSet ?? 8;
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill="#101f31" stroke={tripped ? '#f87171' : '#56718f'} strokeWidth={1.8} />
          <text x={0} y={-42} textAnchor="middle" fontSize={9.4} fill="#eef6ff" fontWeight={800}>{comp.label}</text>
          <text x={0} y={-28} textAnchor="middle" fontSize={7.2} fill="#7f93a8">THERMAL OVERLOAD</text>
          {[-28, 0, 28].map((x) => (
            <path key={x} d={`M ${x} -14 l 6 8 l -8 8 l 6 8`} fill="none" stroke={tripped ? '#f87171' : '#fbbf24'} strokeWidth={1.9} strokeLinecap="round" />
          ))}
          <circle cx={0} cy={26} r={19} fill="#0a1625" stroke={tripped ? '#f87171' : '#2dd4bf'} strokeWidth={1.8} />
          <text x={0} y={23} textAnchor="middle" fontSize={7} fill="#8fa6bd">SET</text>
          <text x={0} y={35} textAnchor="middle" fontSize={9.5} fill={tripped ? '#fca5a5' : '#99f6e4'} fontWeight={800}>{set.toFixed(1)} A</text>
          <text x={0} y={60} textAnchor="middle" fontSize={6.7} fill={tripped ? '#fca5a5' : '#6f8297'} fontWeight={700}>{tripped ? 'TRIPPED · 95–96 OPEN' : '95–96 NC CLOSED'}</text>
        </g>
      );
    }
    case 'pushbutton': {
      const col = PUSH_COLORS[comp.variant] ?? PUSH_COLORS.start;
      return (
        <g>
          <rect x={-32} y={-44} width={64} height={64} rx={9} fill="#122235" stroke="#4b6785" strokeWidth={1.6} />
          <circle cx={0} cy={0} r={26} fill={pressed ? col.b : col.a} stroke={col.b} strokeWidth={3} />
          <circle cx={-7} cy={-8} r={9} fill="#ffffff" opacity={0.2} />
          {pressed && <circle cx={0} cy={0} r={31} fill="none" stroke={col.a} strokeWidth={2} opacity={0.6} />}
          <path d="M -17 -34 H 17" stroke="#93a9bf" strokeWidth={2} />
          <path d={pressed ? 'M -17 -34 L 17 -34' : 'M -17 -39 L 17 -34'} stroke="#fbbf24" strokeWidth={2.6} strokeLinecap="round" />
          <text x={0} y={30} textAnchor="middle" fontSize={7.2} fill="#cfe0f3" fontWeight={800}>{comp.variant === 'start' ? 'START' : comp.variant === 'stop' ? 'STOP' : 'E-STOP'}</text>
          <text x={0} y={labelY + 6} textAnchor="middle" fontSize={8.6} fill="#dbe7f4" fontWeight={700}>{comp.label}</text>
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g>
          <circle cx={0} cy={-8} r={29} fill={lampOn ? c : '#111c2a'} stroke={lampOn ? c : '#48617d'} strokeWidth={2.4} filter={lampOn ? 'url(#wbGlow)' : undefined} />
          <line x1={-13} y1={-21} x2={13} y2={5} stroke={lampOn ? '#ffffff' : '#71869d'} strokeWidth={2.2} strokeLinecap="round" />
          <line x1={13} y1={-21} x2={-13} y2={5} stroke={lampOn ? '#ffffff' : '#71869d'} strokeWidth={2.2} strokeLinecap="round" />
          <text x={0} y={labelY + 2} textAnchor="middle" fontSize={8.6} fill="#dbe7f4" fontWeight={700}>{comp.label}</text>
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      return (
        <g>
          <circle cx={0} cy={0} r={48} fill="#0e1c2c" stroke={on ? '#2dd4bf' : '#5b7896'} strokeWidth={2.2} filter={on ? 'url(#wbGlow)' : undefined} />
          <g style={{ animation: on ? 'wbSpin 1.3s linear infinite' : 'none', transformOrigin: 'center', transformBox: 'fill-box' }}>
            <path d="M 0 -34 A 34 34 0 0 1 22 -26" fill="none" stroke={on ? '#5eead4' : '#6b829a'} strokeWidth={2.6} strokeLinecap="round" />
            <path d="M 34 0 A 34 34 0 0 1 0 34" fill="none" stroke={on ? '#5eead4' : '#6b829a'} strokeWidth={2.6} strokeLinecap="round" opacity={0.65} />
          </g>
          <text x={0} y={4} textAnchor="middle" fontSize={21} fill="#eef6ff" fontWeight={800}>M</text>
          <text x={0} y={20} textAnchor="middle" fontSize={11} fill="#7dd3fc" fontWeight={700}>3~</text>
          <text x={0} y={labelY + 6} textAnchor="middle" fontSize={8.8} fill="#dbe7f4" fontWeight={700}>{comp.label}</text>
          <text x={0} y={labelY + 19} textAnchor="middle" fontSize={7.4} fill={on ? '#6ee7b7' : '#6f8297'}>{on ? `${Math.round(motor?.rpm ?? 0)} rpm · ${(motor?.current ?? 0).toFixed(1)} A` : 'STOPPED'}</text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g>
          <rect x={-17} y={-38} width={34} height={76} rx={7} fill="#101f31" stroke={blown ? '#f87171' : '#6b86a4'} strokeWidth={1.7} />
          <line x1={0} y1={-24} x2={0} y2={blown ? -6 : 24} stroke={blown ? '#f87171' : '#fbbf24'} strokeWidth={2.1} strokeLinecap="round" />
          {blown && <line x1={-6} y1={-4} x2={6} y2={8} stroke="#f87171" strokeWidth={2.1} />}
          <text x={0} y={labelY + 2} textAnchor="middle" fontSize={8.4} fill="#dbe7f4" fontWeight={700}>{comp.label}</text>
        </g>
      );
    }
    default:
      return <InstrumentArt comp={comp} solved={solved} wiring={false} />;
  }
}

/* --------------------------- line-art schematic --------------------------- */

const LA_STROKE = '#d9dee4';
const LA_GREEN = '#4ade80';
const LA_ORANGE = '#f5a524';
const LA_DIM = '#7b838c';

function SideLabel({ text, x, y, fill = LA_GREEN }: { text: string; x: number; y: number; fill?: string }) {
  return (
    <text transform={`translate(${x} ${y}) rotate(-90)`} textAnchor="middle" fontSize={10.5} fill={fill} fontWeight={800} letterSpacing="0.04em">{text}</text>
  );
}

/** Clean electrical line-art symbols on a dark grid, like a hand-drawn classroom schematic. */
export function SchematicArt({ comp, solved, runtime }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const { w, h } = BOX_SPEC[comp.kit];
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];
  const lx = -w / 2 - 9;
  const sw = 2.2;

  switch (comp.kit) {
    case 'supply': {
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      const vTxt = is1Ph ? `${comp.props.dcV ?? (comp.variant === '120V-1P' ? 120 : 230)} V` : '415 V';
      return (
        <g>
          <path d="M -34 -40 q 8 -16 16 0 t 16 0 t 16 0" fill="none" stroke="#60a5fa" strokeWidth={2} />
          <text x={0} y={-16} textAnchor="middle" fontSize={12} fill={LA_STROKE} fontWeight={800}>{is1Ph ? `1~ ${vTxt}` : '3~ 415 V'}</text>
          <text x={0} y={2} textAnchor="middle" fontSize={8.5} fill={LA_DIM}>{comp.props.freqHz ?? 50} Hz · {is1Ph ? 'L N PE' : 'L1 L2 L3 N PE'}</text>
          <SideLabel text={comp.label} x={lx + 4} y={0} />
        </g>
      );
    }
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g>
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <line x1={x} y1={-56} x2={x} y2={-20} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
              <circle cx={x} cy={-20} r={3.2} fill={LA_STROKE} />
              <line x1={x} y1={22} x2={x} y2={56} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
              <circle cx={x} cy={22} r={3.2} fill={LA_STROKE} />
              <line x1={x} y1={22} x2={open ? x + 11 : x} y2={open ? 0 : -20} stroke={open ? '#f87171' : LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
            </g>
          ))}
          <line x1={-30} y1={4} x2={30} y2={4} stroke={LA_DIM} strokeWidth={1.4} strokeDasharray="3 4" />
          <SideLabel text={comp.label} x={lx} y={0} />
          <text x={0} y={h / 2 + 4} textAnchor="middle" fontSize={8.5} fill={open ? '#f87171' : LA_ORANGE} fontWeight={700}>{open ? 'Tripped' : `C${comp.props.ratedA ?? 16} · On/Off`}</text>
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      return (
        <g>
          {[-30, 0, 30].map((x) => (
            <g key={x}>
              <line x1={x} y1={-54} x2={x} y2={-22} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
              <circle cx={x} cy={-22} r={3.2} fill={LA_STROKE} />
              <line x1={x} y1={22} x2={x} y2={54} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
              <circle cx={x} cy={22} r={3.2} fill={LA_STROKE} />
              <line x1={x} y1={22} x2={coilOn ? x : x + 11} y2={coilOn ? -22 : 0} stroke={coilOn ? '#4ade80' : LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
            </g>
          ))}
          <line x1={-36} y1={1} x2={36} y2={1} stroke={LA_DIM} strokeWidth={1.3} strokeDasharray="3 4" />
          <rect x={-30} y={30} width={60} height={22} rx={3} fill={coilOn ? 'rgba(74,222,128,.14)' : 'rgba(27,29,32,.85)'} stroke={coilOn ? '#4ade80' : LA_STROKE} strokeWidth={sw} />
          <text x={0} y={45} textAnchor="middle" fontSize={9} fill={coilOn ? '#86efac' : LA_STROKE} fontWeight={800}>COIL</text>
          <SideLabel text={comp.label} x={lx} y={0} />
          <text x={0} y={h / 2 + 4} textAnchor="middle" fontSize={8.5} fill={tripped ? '#f87171' : coilOn ? '#4ade80' : LA_ORANGE} fontWeight={700}>{tripped ? 'Tripped' : coilOn ? 'Closed · On' : (comp.variant.includes('1NO1NC') ? 'On/Off' : 'Open')}</text>
        </g>
      );
    }
    case 'overload': {
      const tripped = !!runtime.overloadTripped[id];
      const set = comp.props.overloadSet ?? 8;
      return (
        <g>
          {[-28, 0, 28].map((x) => (
            <g key={x}>
              <line x1={x} y1={-52} x2={x} y2={-24} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
              <path d={`M ${x} -24 v 12 l 5 6 l -10 6 l 5 6 v 12`} fill="none" stroke={tripped ? '#f87171' : LA_ORANGE} strokeWidth={sw} strokeLinejoin="round" strokeLinecap="round" />
              <line x1={x} y1={18} x2={x} y2={52} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
            </g>
          ))}
          <circle cx={0} cy={0} r={0} fill="none" />
          <SideLabel text={comp.label} x={lx} y={0} />
          <text x={0} y={h / 2 + 4} textAnchor="middle" fontSize={8.5} fill={tripped ? '#f87171' : LA_ORANGE} fontWeight={700}>{tripped ? 'Tripped · 95–96 open' : `${set.toFixed(1)} A · 95–96 NC`}</text>
        </g>
      );
    }
    case 'pushbutton': {
      const col = PUSH_COLORS[comp.variant] ?? PUSH_COLORS.start;
      const closed = comp.variant === 'start' ? pressed : !pressed;
      const name = comp.variant === 'start' ? 'Start' : comp.variant === 'stop' ? 'Stop' : 'E-Stop';
      return (
        <g>
          <line x1={-44} y1={8} x2={-16} y2={8} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
          <circle cx={-16} cy={8} r={3.4} fill={LA_STROKE} />
          <line x1={16} y1={8} x2={44} y2={8} stroke={LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
          <circle cx={16} cy={8} r={3.4} fill={LA_STROKE} />
          <line x1={-16} y1={8} x2={closed ? 16 : 12} y2={closed ? 8 : -8} stroke={closed ? '#4ade80' : LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
          <line x1={0} y1={closed ? -6 : -16} x2={0} y2={-32} stroke={LA_DIM} strokeWidth={1.8} />
          <circle cx={0} cy={-38} r={11} fill={pressed ? col.b : 'rgba(27,29,32,.9)'} stroke={col.a} strokeWidth={2.4} />
          <circle cx={0} cy={-38} r={4} fill={col.a} />
          <SideLabel text={comp.label} x={lx} y={0} />
          <text x={0} y={h / 2 + 2} textAnchor="middle" fontSize={8.5} fill={LA_ORANGE} fontWeight={700}>{name}</text>
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g>
          <circle cx={0} cy={-2} r={24} fill={lampOn ? c : 'rgba(27,29,32,.85)'} fillOpacity={lampOn ? 0.35 : 1} stroke={lampOn ? c : LA_STROKE} strokeWidth={sw} filter={lampOn ? 'url(#wbGlow)' : undefined} />
          <line x1={-11} y1={-13} x2={11} y2={9} stroke={lampOn ? '#fff' : LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
          <line x1={11} y1={-13} x2={-11} y2={9} stroke={lampOn ? '#fff' : LA_STROKE} strokeWidth={sw} strokeLinecap="round" />
          <SideLabel text={comp.label} x={lx} y={0} />
          <text x={0} y={h / 2 + 2} textAnchor="middle" fontSize={8} fill={lampOn ? '#4ade80' : LA_DIM} fontWeight={700}>{lampOn ? 'Lit' : comp.variant}</text>
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      return (
        <g>
          <circle cx={0} cy={0} r={42} fill="rgba(27,29,32,.85)" stroke={on ? '#4ade80' : LA_STROKE} strokeWidth={sw} filter={on ? 'url(#wbGlow)' : undefined} />
          <circle cx={0} cy={0} r={30} fill="none" stroke={laStroke(on)} strokeWidth={1.4} strokeDasharray="5 5" />
          <text x={0} y={5} textAnchor="middle" fontSize={22} fill={LA_STROKE} fontWeight={800}>M</text>
          <text x={0} y={19} textAnchor="middle" fontSize={11} fill={on ? '#86efac' : '#9aa2ab'} fontWeight={700}>3~</text>
          <SideLabel text={comp.label} x={lx - 2} y={0} />
          <text x={0} y={h / 2 + 6} textAnchor="middle" fontSize={9} fill={on ? LA_GREEN : LA_ORANGE} fontWeight={700}>{on ? `${Math.round(motor?.rpm ?? 0)} rpm · ${(motor?.current ?? 0).toFixed(1)} A` : 'Motor'}</text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g>
          <line x1={0} y1={-42} x2={0} y2={42} stroke={LA_STROKE} strokeWidth={sw} />
          <rect x={-10} y={-30} width={20} height={60} rx={2} fill="#1b1d20" stroke={blown ? '#f87171' : LA_STROKE} strokeWidth={sw} />
          {blown
            ? <path d="M 0 -26 v 18 M 0 22 v -14" stroke="#f87171" strokeWidth={sw} strokeLinecap="round" />
            : <line x1={0} y1={-28} x2={0} y2={28} stroke={LA_STROKE} strokeWidth={1.6} />}
          <SideLabel text={comp.label} x={lx + 6} y={0} />
          <text x={0} y={h / 2 + 4} textAnchor="middle" fontSize={8} fill={blown ? '#f87171' : LA_DIM} fontWeight={700}>{blown ? 'Blown' : `${comp.props.ratedA ?? 2} A`}</text>
        </g>
      );
    }
    default:
      return <InstrumentArt comp={comp} solved={solved} wiring={false} />;
  }
}

function laStroke(on: boolean) {
  return on ? '#4ade80' : '#7b838c';
}

/* ---------------------- IEC 60617 schematic symbols ----------------------- */

/** Detached IEC 60617 coil & auxiliary contacts (contactor coil, aux NO/NC, overload 95–96). */
function RemoteSchArt({ project, comp, solved, runtime, timerLeft }: { project: WBProject; comp: WBComp; solved: WBSolved; runtime: WBRuntime; timerLeft?: number }) {
  const parts = project.sch?.parts ?? {};
  if (comp.kit === 'contactor') {
    const tripped = !!runtime.contactorTripped[comp.id];
    const on = !!solved.coils[comp.id] && !tripped;
    const isTimer = comp.props.role === 'timer';
    const setDelay = comp.props.delayS ?? project.timerCfg?.fwdS ?? 5;
    const counting = isTimer && on && runtime.timerPhase === 'star' && typeof timerLeft === 'number';
    const coil = parts[`${comp.id}:coil`];
    const auxKeys: [string, string, boolean, string][] = [
      ['13', '14', true, isTimer ? 'Timer NO' : 'Hold'],
      ['21', '22', false, 'Interlock'],
      ['33', '34', true, 'Signal'],
      ['41', '42', false, 'Aux'],
    ];
    return (
      <>
        {coil && (
          <g transform={`translate(${coil.x} ${coil.y})`}>
            <IecCoil energized={on} tripped={tripped} />
            {isTimer && (
              <g pointerEvents="none">
                {/* IEC 60617 On-Delay timer box with diagonal X */}
                <rect x={-26} y={-11} width={11} height={22} fill={on ? '#2a1d06' : IEC.bg} stroke={on ? '#fbbf24' : IEC.ink} strokeWidth={1.6} />
                <line x1={-26} y1={-11} x2={-15} y2={11} stroke={on ? '#fbbf24' : IEC.ink} strokeWidth={1.3} />
                <line x1={-15} y1={-11} x2={-26} y2={11} stroke={on ? '#fbbf24' : IEC.ink} strokeWidth={1.3} />
              </g>
            )}
            <IecDeviceTag x={isTimer ? -33 : -28} y={4} label={comp.label} color={tripped ? IEC.trip : isTimer ? '#fbbf24' : IEC.tag} />
            {(comp.tag || isTimer) && (
              <text x={28} y={4} fontSize={9} fill={tripped ? IEC.trip : isTimer ? (counting ? '#4ade80' : on ? '#fde68a' : '#fbbf24') : on ? IEC.sub : IEC.dim} fontWeight={700} fontFamily={isTimer ? 'var(--mono)' : undefined} pointerEvents="none">
                {tripped
                  ? 'Tripped'
                  : isTimer
                    ? (counting ? `${Math.max(0, timerLeft).toFixed(1)}s` : runtime.timerPhase === 'delta' && on ? 'DONE' : `${setDelay}s TON`)
                    : comp.tag}
              </text>
            )}
          </g>
        )}
        {auxKeys.map(([a, , no, hint]) => {
          const p = parts[`${comp.id}:aux:${a}`];
          if (!p) return null;
          return (
            <g key={a} transform={`translate(${p.x} ${p.y})`}>
              <IecContactV closed={no ? on : !on} nc={!no} energized={no && on} tripped={tripped} />
              <IecDeviceTag x={-18} y={4} label={comp.label} color={tripped ? IEC.trip : IEC.tag} />
              <text x={18} y={4} fontSize={8.5} fill={on && no ? IEC.sub : IEC.dim} fontWeight={600} pointerEvents="none">
                {hint}
              </text>
            </g>
          );
        })}
      </>
    );
  }
  if (comp.kit === 'overload') {
    const p = parts[`${comp.id}:aux:95`];
    if (!p) return null;
    const tripped = !!runtime.overloadTripped[comp.id];
    return (
      <g transform={`translate(${p.x} ${p.y})`}>
        <IecContactV closed={!tripped} nc tripped={tripped} actuator="overload" />
        <IecDeviceTag x={-32} y={4} label={comp.label} color={tripped ? IEC.trip : IEC.tag} />
        <text x={18} y={4} fontSize={8.5} fill={tripped ? IEC.trip : IEC.dim} fontWeight={600} pointerEvents="none">
          {tripped ? 'Tripped' : 'OL'}
        </text>
      </g>
    );
  }
  return null;
}

/** Standard IEC 60617 drafting symbols. Geometry matches schematic.ts OFF table 1:1. */
function SchematicLineArt({
  comp,
  solved,
  runtime,
  project,
  probes,
  meterMode,
  symbolStd,
}: {
  comp: WBComp;
  solved: WBSolved;
  runtime: WBRuntime;
  project: WBProject;
  probes?: WBTerminal[];
  meterMode?: MeterMode;
  symbolStd: 'iec' | 'ansi';
}) {
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];
  const parts = project.sch?.parts ?? {};
  const terms = project.sch?.terms ?? {};
  if (comp.kit === 'lib_symbol') return <LibrarySymbolArt comp={comp} />;

  switch (comp.kit) {
    case 'supply': {
      if (Object.keys(terms).some((k) => k.startsWith(`${id}:`))) return null;
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      const vTxt = is1Ph ? `${comp.props.dcV ?? (comp.variant === '120V-1P' ? 120 : 230)} V` : '415 V';
      return (
        <g>
          <circle cx={0} cy={0} r={28} fill={IEC.bg} stroke={IEC.ink} strokeWidth={IEC.sw} />
          <text x={0} y={-1} textAnchor="middle" fontSize={12} fill={IEC.ink} fontWeight={800}>{is1Ph ? '1~' : '3~'}</text>
          <text x={0} y={12} textAnchor="middle" fontSize={8} fill={IEC.dim} fontWeight={700}>{vTxt}</text>
          {(is1Ph ? [-14] : [-28, 0, 28]).map((x) => <line key={x} x1={x} y1={-54} x2={x} y2={-28} stroke={IEC.ink} strokeWidth={IEC.sw} />)}
          <line x1={-14} y1={56} x2={-14} y2={28} stroke={IEC.neutral} strokeWidth={IEC.sw} />
          <line x1={28} y1={56} x2={28} y2={28} stroke={IEC.pe} strokeWidth={IEC.sw} />
          <IecDeviceTag x={-38} y={4} label={comp.label} />
        </g>
      );
    }
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g>
          <IecMcb3P open={open} active={!open && !!Object.values(solved.coils).some(Boolean)} />
          <IecDeviceTag x={-52} y={4} label={comp.label} color={open ? IEC.trip : IEC.tag} />
          <text x={40} y={-2} fontSize={8.5} fill={open ? IEC.trip : IEC.sub} fontWeight={600} pointerEvents="none">
            {open ? 'OPEN' : `C${comp.props.ratedA ?? 16}`}
          </text>
          <text x={40} y={10} fontSize={8} fill={IEC.dim} fontWeight={500} pointerEvents="none">
            {open ? 'Tripped' : '3P MCB'}
          </text>
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      const closed = coilOn && !tripped;
      const remoteCoil = !!parts[`${id}:coil`];
      if (comp.props.role === 'timer' && remoteCoil) return null;
      const auxHasRemote = (first: string) => !!parts[`${id}:aux:${first}`];
      const auxDefs: [string, string, boolean, number][] = [['13', '14', true, 28], ['21', '22', false, -84], ['33', '34', true, 84], ['41', '42', false, 140]];
      return (
        <g>
          <IecContactor3P closed={closed} tripped={tripped} />
          <IecDeviceTag x={-44} y={4} label={comp.label} color={tripped ? IEC.trip : IEC.tag} />
          {comp.tag && (
            <text x={40} y={4} fontSize={9} fill={tripped ? IEC.trip : closed ? IEC.sub : IEC.dim} fontWeight={600} pointerEvents="none">
              {tripped ? 'Tripped' : comp.tag}
            </text>
          )}
          {!remoteCoil && (
            <g transform="translate(-28 98)">
              <IecCoil energized={closed} tripped={tripped} />
              <IecDeviceTag x={-26} y={4} label={comp.label} color={tripped ? IEC.trip : IEC.tag} />
            </g>
          )}
          {auxDefs.map(([a, b, no, x]) => {
            if (remoteCoil || auxHasRemote(a)) return null;
            const exists = terminalDefs(comp).some((t) => t.term === a || t.term === b);
            if (!exists) return null;
            return (
              <g key={a} transform={`translate(${x} 98)`}>
                <IecContactV closed={no ? closed : !closed} nc={!no} energized={no && closed} tripped={tripped} />
              </g>
            );
          })}
        </g>
      );
    }
    case 'overload': {
      const tripped = !!runtime.overloadTripped[id];
      const set = comp.props.overloadSet ?? 8;
      const remoteAux = !!parts[`${id}:aux:95`];
      return (
        <g>
          <IecOverload3P tripped={tripped} active={!!Object.values(solved.motors).some((m) => m.on)} />
          <IecDeviceTag x={-48} y={4} label={comp.label} color={tripped ? IEC.trip : IEC.tag} />
          <text x={48} y={-2} fontSize={8.5} fill={tripped ? IEC.trip : IEC.sub} fontWeight={600} pointerEvents="none">
            {tripped ? 'TRIP' : `${set.toFixed(1)} A`}
          </text>
          <text x={48} y={10} fontSize={8} fill={IEC.dim} fontWeight={500} pointerEvents="none">
            {comp.props.overloadMin ?? 5.5}–{comp.props.overloadMax ?? 8} A
          </text>
          {!remoteAux && (
            <g transform="translate(-84 0)">
              <IecContactV closed={!tripped} nc tripped={tripped} actuator="overload" />
            </g>
          )}
        </g>
      );
    }
    case 'pushbutton': {
      const isNC = comp.variant === 'stop' || comp.variant === 'estop' || comp.variant === 'float-nc';
      const isLimit = comp.props.role === 'limit';
      const closed = isNC ? !pressed : pressed;
      const actuator =
        comp.variant === 'start' ? 'push-no'
          : comp.variant === 'estop' ? 'estop'
            : comp.variant === 'selector' ? 'selector'
              : comp.variant === 'float-no' || comp.variant === 'float-nc' ? 'float'
                : 'push-nc';
      const defaultTag =
        isLimit ? 'Limit NC'
          : comp.variant === 'start' ? 'Start'
            : comp.variant === 'stop' ? 'Stop'
              : comp.variant === 'estop' ? 'E-Stop'
                : comp.variant === 'selector' ? 'On / Off'
                  : comp.variant === 'float-nc' ? 'High level'
                    : 'Low level';
      const isFloat = comp.variant === 'float-no' || comp.variant === 'float-nc';
      return (
        <g>
          <rect x={-56} y={-34} width={118} height={68} fill="transparent" />
          <IecContactV closed={closed} nc={isNC} energized={closed && pressed} actuator={isLimit ? 'none' : actuator} />
          {isLimit && (
            <g pointerEvents="none">
              <line x1={-6} y1={-4} x2={-22} y2={-16} stroke={pressed ? '#f87171' : '#fbbf24'} strokeWidth={1.8} strokeDasharray="3 2" />
              <circle cx={-26} cy={-18} r={5} fill="#0e1217" stroke={pressed ? '#f87171' : '#fbbf24'} strokeWidth={1.8} />
              <circle cx={-26} cy={-18} r={1.8} fill={pressed ? '#f87171' : '#fbbf24'} />
            </g>
          )}
          <IecDeviceTag x={isFloat || isLimit ? -44 : -34} y={4} label={comp.label} color={isLimit ? (pressed ? '#f87171' : '#fbbf24') : IEC.tag} />
          <text x={18} y={4} fontSize={9} fill={isLimit ? (pressed ? '#fca5a5' : '#fbbf24') : isFloat ? '#38bdf8' : IEC.sub} fontWeight={700} pointerEvents="none">
            {comp.tag ?? defaultTag}
          </text>
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g>
          <IecLamp on={lampOn} color={c} vertical />
          <IecDeviceTag x={-22} y={4} label={comp.label} color={lampOn ? '#86efac' : IEC.tag} />
          <text x={22} y={4} fontSize={9} fill={lampOn ? c : IEC.dim} fontWeight={600} pointerEvents="none">
            {comp.tag ?? (lampOn ? 'Lit' : comp.variant)}
          </text>
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      const isRev = on && (motor?.dir ?? 1) < 0;
      return (
        <g>
          <IecMotor3P on={on} rpm={motor?.rpm ?? 0} dir={motor?.dir ?? 1} />
          <IecDeviceTag x={-42} y={4} label={comp.label} color={isRev ? '#fbbf24' : on ? '#86efac' : IEC.tag} />
          <text x={42} y={-2} fontSize={9.5} fill={isRev ? '#fbbf24' : on ? IEC.sub : IEC.dim} fontWeight={700} pointerEvents="none">
            {on ? `${comp.tag ?? 'Motor'} · ${isRev ? 'REV' : 'FWD'}` : comp.tag ?? 'Motor'}
          </text>
          <text x={42} y={11} fontSize={8.5} fill={isRev ? '#fbbf24' : on ? IEC.closed : IEC.dim} fontFamily="var(--mono)" fontWeight={600} pointerEvents="none">
            {on ? `${Math.round(motor?.rpm ?? 0)} rpm · ${(motor?.current ?? 0).toFixed(1)} A` : `${comp.props.kw ?? 3} kW · stopped`}
          </text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g>
          <IecFuse blown={blown} active={!blown && !!Object.values(solved.coils).some(Boolean)} />
          <IecDeviceTag x={-16} y={4} label={comp.label} color={blown ? IEC.trip : IEC.tag} />
          <text x={15} y={4} fontSize={8.5} fill={blown ? IEC.trip : IEC.dim} fontFamily="var(--mono)" fontWeight={600} pointerEvents="none">
            {blown ? 'BLOWN' : `${comp.props.ratedA ?? 2} A`}
          </text>
        </g>
      );
    }
    default:
      if (ALL_EXTRA_KITS.includes(comp.kit)) {
        return <ElectronicSchematicSymbol comp={comp} solved={solved} runtime={runtime} symbolStd={symbolStd} />;
      }
      return <InstrumentArt comp={comp} solved={solved} wiring={false} project={project} probes={probes} meterMode={meterMode} />;
  }
}

/* ------------------------- animated machine sketches ---------------------- */

function MachineArt({
  kind,
  active,
  solved,
  runtime,
  tankLevel = 22,
  tankDrain = false,
  wiring = false,
}: {
  kind: 'tank' | 'conveyor' | 'crane' | 'lift' | 'traffic';
  active: boolean;
  solved: WBSolved;
  runtime?: WBRuntime;
  tankLevel?: number;
  tankDrain?: boolean;
  wiring?: boolean;
}) {
  const motor = Object.values(solved.motors).find((m) => m.on);
  const amp = motor ? motor.current.toFixed(1) : '0.0';
  if (kind === 'traffic') {
    const redOn = !!solved.lamps.hl1;
    const ambOn = !!solved.lamps.hl2;
    const grnOn = !!solved.lamps.hl3;
    const tx = wiring ? 992 : 930;
    const ty = wiring ? 150 : 180;
    return (
      <g transform={`translate(${tx} ${ty})`} pointerEvents="none">
        <text x={52} y={-10} textAnchor="middle" fontSize={8.5} fill={IEC.dim} fontWeight={700} letterSpacing="0.1em" fontFamily="var(--mono)">TRAFFIC SIGNAL</text>
        {/* Mast & base */}
        <rect x={44} y={248} width={16} height={58} fill="#334155" stroke="#64748b" strokeWidth={1.2} />
        <rect x={18} y={304} width={68} height={12} rx={3} fill="#1e293b" stroke="#64748b" strokeWidth={1.2} />
        {/* Signal housing */}
        <rect x={12} y={0} width={80} height={252} rx={18} fill="#12171e" stroke="#475569" strokeWidth={2.2} />
        <rect x={20} y={8} width={64} height={236} rx={13} fill="#0a0e13" stroke="#263140" strokeWidth={1} />
        {/* Red, Amber, Green lenses */}
        {[
          { y: 52, on: redOn, fill: '#ef4444', glow: '#f87171', label: 'RED' },
          { y: 126, on: ambOn, fill: '#f59e0b', glow: '#fbbf24', label: 'AMB' },
          { y: 200, on: grnOn, fill: '#22c55e', glow: '#4ade80', label: 'GRN' },
        ].map((l) => (
          <g key={l.label}>
            {l.on && <circle cx={52} cy={l.y} r={34} fill={l.glow} fillOpacity={0.28} className="wb-lamp-glow" />}
            <circle cx={52} cy={l.y} r={24} fill={l.on ? l.fill : '#1e242c'} stroke={l.on ? '#ffffff' : '#334155'} strokeOpacity={l.on ? 0.5 : 1} strokeWidth={1.8} />
            {l.on && <circle cx={45} cy={l.y - 7} r={6} fill="#ffffff" fillOpacity={0.35} />}
          </g>
        ))}
        {/* Live state pill */}
        <rect x={6} y={326} width={92} height={22} rx={5} fill="#0d131a" stroke="#334155" strokeWidth={1.1} />
        <text x={52} y={341} textAnchor="middle" fontSize={8.5} fontWeight={800} fontFamily="var(--mono)" fill={redOn && ambOn ? '#fbbf24' : redOn ? '#f87171' : grnOn ? '#4ade80' : ambOn ? '#fbbf24' : '#64748b'}>
          {redOn && ambOn ? 'STOP → GO' : redOn ? 'STOP · RED' : grnOn ? 'GO · GREEN' : ambOn ? 'WAIT · AMB' : 'SIGNAL OFF'}
        </text>
      </g>
    );
  }
  if (kind === 'tank') {
    const pct = Math.max(0, Math.min(100, tankLevel));
    const tankH = 160;
    const fillH = Math.max(4, (pct / 100) * tankH);
    const fillY = 40 + (tankH - fillH);
    const hiActive = pct >= 96;
    const loActive = pct <= 26;
    const tx = wiring ? 966 : 915;
    const ty = wiring ? 150 : 160;
    return (
      <g transform={`translate(${tx} ${ty})`} pointerEvents="none">
        <text x={0} y={0} fontSize={9.5} fill={IEC.dim} fontWeight={700} letterSpacing="0.08em" fontFamily="var(--mono)">TANK &amp; PUMP</text>
        <text x={148} y={0} textAnchor="end" fontSize={11} fill="#38bdf8" fontWeight={800} fontFamily="var(--mono)">{Math.round(pct)}%</text>
        {/* Cutaway vessel */}
        <rect x={0} y={14} width={148} height={192} rx={6} fill="#0d131a" stroke="#475569" strokeWidth={1.8} />
        <clipPath id={wiring ? 'wbTankClipW' : 'wbTankClip'}>
          <rect x={4} y={36} width={140} height={164} rx={3} />
        </clipPath>
        <g clipPath={`url(#${wiring ? 'wbTankClipW' : 'wbTankClip'})`}>
          <rect x={4} y={fillY} width={140} height={fillH + 4} fill="#0284c7" fillOpacity={0.62} />
          <line x1={4} y1={fillY} x2={144} y2={fillY} stroke="#7dd3fc" strokeWidth={2} />
          {active && (
            <line x1={24} y1={36} x2={24} y2={fillY} stroke="#7dd3fc" strokeWidth={4} strokeDasharray="7 5" className="wb-flow-pipe" />
          )}
        </g>
        {/* Scale ticks */}
        {[25, 50, 75, 100].map((t) => {
          const tyTick = 40 + ((100 - t) / 100) * tankH;
          return (
            <g key={t}>
              <line x1={134} y1={tyTick} x2={144} y2={tyTick} stroke="#64748b" strokeWidth={1} />
              <text x={130} y={tyTick + 3} textAnchor="end" fontSize={7.5} fill="#64748b" fontFamily="var(--mono)">{t}</text>
            </g>
          );
        })}
        {/* Float sensors S2 (High) and S3 (Low) */}
        <circle cx={18} cy={46} r={5.5} fill={hiActive ? '#f0b429' : '#1e293b'} stroke="#38bdf8" strokeWidth={1.5} />
        <text x={28} y={49} fontSize={8} fill={hiActive ? '#f0b429' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">S2 HIGH</text>
        <circle cx={18} cy={158} r={5.5} fill={loActive ? '#38bdf8' : '#1e293b'} stroke="#38bdf8" strokeWidth={1.5} />
        <text x={28} y={161} fontSize={8} fill={loActive ? '#38bdf8' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">S3 LOW</text>
        {/* Feed pipe & centrifugal pump impeller */}
        <path d="M 16 206 V 264 H 74" fill="none" stroke={active ? '#38bdf8' : '#475569'} strokeWidth={6} strokeLinejoin="round" />
        {active && <path d="M 16 206 V 264 H 74" fill="none" stroke="#bae6fd" strokeWidth={2} strokeDasharray="8 6" className="wb-flow-pipe" />}
        <g transform="translate(74 264)">
          <circle cx={0} cy={0} r={18} fill="#142230" stroke={active ? '#4ade80' : '#64748b'} strokeWidth={2} />
          <g className={active ? 'wb-roll' : undefined}>
            <line x1={-10} y1={0} x2={10} y2={0} stroke={active ? '#7dd3fc' : '#64748b'} strokeWidth={2.5} strokeLinecap="round" />
            <line x1={0} y1={-10} x2={0} y2={10} stroke={active ? '#7dd3fc' : '#64748b'} strokeWidth={2.5} strokeLinecap="round" />
          </g>
        </g>
        {/* Status footer */}
        <rect x={0} y={292} width={148} height={34} rx={5} fill="#0d131a" stroke="#262f3b" strokeWidth={1.2} />
        <circle cx={14} cy={309} r={4.5} fill={active ? '#3fb950' : '#334155'} />
        <text x={25} y={307} fontSize={8.5} fill={active ? '#3fb950' : IEC.dim} fontWeight={700} fontFamily="var(--mono)">
          {active ? `PUMP ON · ${amp} A` : 'PUMP IDLE'}
        </text>
        <text x={25} y={319} fontSize={7.5} fill={tankDrain ? '#f0b429' : '#64748b'} fontFamily="var(--mono)">
          {tankDrain ? 'DRAIN OPEN' : 'DRAIN CLOSED'}
        </text>
      </g>
    );
  }
  if (kind === 'conveyor') {
    const cx = wiring ? 928 : 340;
    const cy = wiring ? 210 : 510;
    const sc = wiring ? 0.6 : 0.62;
    return (
      <g transform={`translate(${cx} ${cy}) scale(${sc})`} pointerEvents="none">
        <text x={0} y={-12} fontSize={12} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em" fontFamily="var(--mono)">CONVEYOR · SORTING LINE</text>
        {/* Conveyor frame & rollers */}
        <rect x={14} y={100} width={334} height={44} rx={18} fill="rgba(12,14,16,.85)" stroke={active ? '#4ade80' : LA_STROKE} strokeWidth={2.2} />
        {[34, 70, 106, 142, 178, 214, 250, 286, 322].map((x) => (
          <g key={x} transform={`translate(${x} 122)`}>
            <g className={active ? 'wb-roll' : undefined}>
              <circle cx={0} cy={0} r={9} fill="none" stroke={active ? '#4ade80' : LA_DIM} strokeWidth={2} />
              <line x1={-6} y1={0} x2={6} y2={0} stroke={active ? '#86efac' : LA_DIM} strokeWidth={1.6} />
            </g>
          </g>
        ))}
        {/* Sorting diverter arm & chute bins */}
        <rect x={236} y={156} width={76} height={36} rx={4} fill="#1e293b" stroke="#38bdf8" strokeWidth={1.6} />
        <text x={274} y={178} textAnchor="middle" fontSize={9.5} fill="#7dd3fc" fontWeight={800} fontFamily="var(--mono)">BIN A</text>
        <rect x={320} y={156} width={76} height={36} rx={4} fill="#1e293b" stroke="#fbbf24" strokeWidth={1.6} />
        <text x={358} y={178} textAnchor="middle" fontSize={9.5} fill="#fde68a" fontWeight={800} fontFamily="var(--mono)">BIN B</text>
        <g transform="translate(274 98)">
          <g className={active ? 'wb-diverter' : undefined}>
            <rect x={-4} y={-24} width={8} height={30} rx={3} fill={active ? '#f97316' : '#64748b'} />
          </g>
        </g>
        {/* Moving sorted boxes */}
        <g className={active ? 'wb-box-sort-a' : undefined}>
          <rect x={42} y={68} width={32} height={30} rx={3} fill="#0284c7" stroke="#bae6fd" strokeWidth={1.8} />
        </g>
        <g className={active ? 'wb-box-sort-b' : undefined}>
          <rect x={140} y={68} width={32} height={30} rx={3} fill="#d97706" stroke="#fde68a" strokeWidth={1.8} />
        </g>
        {/* Optical sensor S3 */}
        <circle cx={246} cy={52} r={14} fill="rgba(12,14,16,.9)" stroke={active ? '#38bdf8' : LA_STROKE} strokeWidth={2} />
        <line x1={246} y1={66} x2={246} y2={100} stroke="#38bdf8" strokeWidth={1.6} strokeDasharray="4 4" opacity={active ? 0.9 : 0.3} />
        <text x={246} y={56} textAnchor="middle" fontSize={8.5} fill={active ? '#7dd3fc' : LA_STROKE} fontWeight={800}>S3</text>
        <text x={14} y={180} fontSize={10.5} fill={active ? LA_GREEN : LA_DIM} fontWeight={700} fontFamily="var(--mono)">{active ? `SORTING · ${amp} A` : 'BELT STOPPED'}</text>
      </g>
    );
  }
  if (kind === 'crane') {
    const cx = wiring ? 928 : 350;
    const cy = wiring ? 210 : 512;
    const sc = wiring ? 0.6 : 0.62;
    const sq1Hit = !!runtime?.pressed?.sq1;
    const sq2Hit = !!runtime?.pressed?.sq2;
    return (
      <g transform={`translate(${cx} ${cy}) scale(${sc})`} pointerEvents="none">
        <text x={0} y={-14} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em" fontFamily="var(--mono)">OVERHEAD CRANE · -SQ2 ↔ -SQ1</text>
        <path d="M 20 190 V 30 H 350 V 190 M 40 190 H 0 M 330 190 H 370" fill="none" stroke={LA_STROKE} strokeWidth={2.4} strokeLinejoin="round" />
        {/* Mounted Left REV Limit Switch (-SQ2) */}
        <g transform="translate(26 30)">
          <rect x={-14} y={-18} width={28} height={26} rx={4} fill={sq2Hit ? '#7f1d1d' : '#1e293b'} stroke={sq2Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} />
          <line x1={14} y1={-4} x2={26} y2={4} stroke={sq2Hit ? '#f87171' : '#fbbf24'} strokeWidth={2.2} />
          <circle cx={28} cy={5} r={5} fill="#0e1217" stroke={sq2Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} />
          <text x={0} y={-24} textAnchor="middle" fontSize={10} fill={sq2Hit ? '#fca5a5' : '#fbbf24'} fontWeight={900}>-SQ2</text>
          <text x={0} y={-4} textAnchor="middle" fontSize={7} fill={sq2Hit ? '#fca5a5' : '#fde68a'} fontWeight={800}>{sq2Hit ? 'TRIP' : 'REV'}</text>
        </g>
        {/* Mounted Right FWD Limit Switch (-SQ1) */}
        <g transform="translate(344 30)">
          <rect x={-14} y={-18} width={28} height={26} rx={4} fill={sq1Hit ? '#7f1d1d' : '#1e293b'} stroke={sq1Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} />
          <line x1={-14} y1={-4} x2={-26} y2={4} stroke={sq1Hit ? '#f87171' : '#fbbf24'} strokeWidth={2.2} />
          <circle cx={-28} cy={5} r={5} fill="#0e1217" stroke={sq1Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} />
          <text x={0} y={-24} textAnchor="middle" fontSize={10} fill={sq1Hit ? '#fca5a5' : '#fbbf24'} fontWeight={900}>-SQ1</text>
          <text x={0} y={-4} textAnchor="middle" fontSize={7} fill={sq1Hit ? '#fca5a5' : '#fde68a'} fontWeight={800}>{sq1Hit ? 'TRIP' : 'FWD'}</text>
        </g>
        <line x1={54} y1={190} x2={54} y2={168} stroke={sq2Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} strokeDasharray="3 3" />
        <line x1={316} y1={190} x2={316} y2={168} stroke={sq1Hit ? '#f87171' : '#fbbf24'} strokeWidth={2} strokeDasharray="3 3" />
        <g className={active ? 'wb-trolley' : undefined}>
          <rect x={80} y={20} width={64} height={22} rx={4} fill="#1b1d20" stroke={active ? '#4ade80' : LA_STROKE} strokeWidth={2} />
          <line x1={112} y1={42} x2={112} y2={108} stroke={LA_STROKE} strokeWidth={2} />
          <rect x={92} y={108} width={40} height={24} rx={3} fill="#d97706" stroke="#fde68a" strokeWidth={1.8} />
          <circle cx={112} cy={98} r={4} fill="none" stroke={LA_ORANGE} strokeWidth={2} />
        </g>
        <text x={54} y={208} textAnchor="middle" fontSize={10} fill={sq2Hit ? '#f87171' : '#fbbf24'} fontWeight={800}>-SQ2 (REV)</text>
        <text x={316} y={208} textAnchor="middle" fontSize={10} fill={sq1Hit ? '#f87171' : '#fbbf24'} fontWeight={800}>-SQ1 (FWD)</text>
        <text x={185} y={224} textAnchor="middle" fontSize={10} fill={sq1Hit || sq2Hit ? '#fca5a5' : active ? LA_GREEN : LA_DIM} fontWeight={700} fontFamily="var(--mono)">
          {sq1Hit ? 'FWD LIMIT TRIPPED' : sq2Hit ? 'REV LIMIT TRIPPED' : active ? `TROLLEY ACTIVE · ${amp} A` : 'CRANE PARKED'}
        </text>
      </g>
    );
  }
  // lift
  const lx = wiring ? 964 : 350;
  const ly = wiring ? 180 : 486;
  const lsc = wiring ? 0.64 : 0.58;
  return (
    <g transform={`translate(${lx} ${ly}) scale(${lsc})`} pointerEvents="none">
      <text x={0} y={-12} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em" fontFamily="var(--mono)">LIFT · 3 FLOORS</text>
      <rect x={44} y={10} width={180} height={232} rx={6} fill="rgba(12,14,16,.84)" stroke={LA_STROKE} strokeWidth={2.2} />
      {[10, 87, 164].map((y, i) => (
        <g key={y}>
          <line x1={44} y1={y + 70} x2={224} y2={y + 70} stroke={LA_DIM} strokeWidth={1.4} strokeDasharray="4 4" />
          <text x={32} y={y + 46} textAnchor="end" fontSize={12} fill={LA_GREEN} fontWeight={800}>{3 - i}</text>
          <circle cx={252} cy={y + 40} r={12} fill="#1b1d20" stroke={active ? '#4ade80' : LA_ORANGE} strokeWidth={1.8} />
          <text x={252} y={y + 44} textAnchor="middle" fontSize={8.5} fill={active ? '#86efac' : LA_ORANGE} fontWeight={800}>B{3 - i}</text>
        </g>
      ))}
      <g className={active ? 'wb-lift-car' : undefined}>
        <rect x={70} y={18} width={128} height={64} rx={4} fill="rgba(55,65,81,.95)" stroke={active ? '#4ade80' : LA_STROKE} strokeWidth={2.2} />
        <rect x={78} y={26} width={48} height={48} rx={2} fill={active ? '#bae6fd' : '#9ca3af'} opacity={0.55} />
        <rect x={142} y={26} width={48} height={48} rx={2} fill={active ? '#bae6fd' : '#9ca3af'} opacity={0.55} />
        <line x1={134} y1={18} x2={134} y2={10} stroke={LA_STROKE} strokeWidth={2.4} />
      </g>
      <text x={134} y={266} textAnchor="middle" fontSize={10.5} fill={active ? LA_GREEN : LA_DIM} fontWeight={700} fontFamily="var(--mono)">{active ? `LIFT MOVING · ${amp} A` : 'DOORS CLOSED'}</text>
    </g>
  );
}

function WiringArt({
  comp,
  solved,
  runtime,
  timerLeft,
  project,
  probes,
  meterMode,
}: {
  comp: WBComp;
  solved: WBSolved;
  runtime: WBRuntime;
  timerLeft?: number;
  project?: WBProject;
  probes?: WBTerminal[];
  meterMode?: MeterMode;
}) {
  const { w, h } = WIRING_SIZE[comp.kit];
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];
  if (comp.kit === 'lib_symbol') return <LibrarySymbolArt comp={comp} />;

  switch (comp.kit) {
    case 'supply': {
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      const vTxt = is1Ph ? `${comp.props.dcV ?? (comp.variant === '120V-1P' ? 120 : 230)}V 1~+N+PE` : '415V 3~+N+PE';
      const blocks = is1Ph
        ? [
            { t: 'L', bg: '#9a5b2c', fg: '#f8fafc', x: -24 },
            { t: 'N', bg: '#2563eb', fg: '#f8fafc', x: 0 },
            { t: 'PE', bg: '#2ea043', fg: '#fef08a', x: 24 },
          ]
        : [
            { t: 'L1', bg: '#9a5b2c', fg: '#f8fafc', x: -40 },
            { t: 'L2', bg: '#2d333b', fg: '#f8fafc', x: -20 },
            { t: 'L3', bg: '#7b8794', fg: '#0f172a', x: 0 },
            { t: 'N', bg: '#2563eb', fg: '#f8fafc', x: 20 },
            { t: 'PE', bg: '#2ea043', fg: '#fef08a', x: 40 },
          ];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill="#1f2730" stroke="#475569" strokeWidth={1.2} />
          {blocks.map((b) => (
            <g key={b.t}>
              <rect x={b.x - 9} y={-h / 2 + 4} width={18} height={h - 8} rx={2} fill={b.bg} stroke="#0f172a" strokeWidth={0.9} />
              <circle cx={b.x} cy={-h / 2 + 12} r={4.2} fill="#cbd5e1" stroke="#334155" strokeWidth={0.8} />
              <line x1={b.x - 2.6} y1={-h / 2 + 12} x2={b.x + 2.6} y2={-h / 2 + 12} stroke="#334155" strokeWidth={1} />
              <circle cx={b.x} cy={h / 2 - 12} r={4.2} fill="#cbd5e1" stroke="#334155" strokeWidth={0.8} />
              <line x1={b.x - 2.6} y1={h / 2 - 12} x2={b.x + 2.6} y2={h / 2 - 12} stroke="#334155" strokeWidth={1} />
              <text x={b.x} y={3} textAnchor="middle" fontSize={6.5} fill={b.fg} fontWeight={800} fontFamily="var(--mono)">{b.t}</text>
            </g>
          ))}
          <rect x={-w / 2 + 14} y={-h / 2 - 18} width={w - 28} height={14} rx={2} fill="#0f141b" stroke="#334155" strokeWidth={0.8} />
          <text x={0} y={-h / 2 - 8.5} textAnchor="middle" fontSize={6.6} fill="#93c5fd" fontWeight={700} fontFamily="var(--mono)">{vTxt}</text>
        </g>
      );
    }
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill="url(#wbDevLight)" stroke="#64748b" strokeWidth={1.2} />
          {/* Module divider seams */}
          {[-12, 12].map((dx) => (
            <line key={dx} x1={dx} y1={-h / 2 + 3} x2={dx} y2={h / 2 - 3} stroke="#94a3b8" strokeWidth={0.8} />
          ))}
          {/* Top & bottom screw wells */}
          {[-22, 0, 22].map((x, idx) => (
            <g key={x}>
              <rect x={x - 7} y={-h / 2 + 4} width={14} height={18} rx={2} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.7} />
              <circle cx={x} cy={-h / 2 + 12} r={4.2} fill="#94a3b8" stroke="#334155" strokeWidth={0.8} />
              <line x1={x - 2.6} y1={-h / 2 + 12} x2={x + 2.6} y2={-h / 2 + 12} stroke="#1e293b" strokeWidth={1} />
              <rect x={x - 7} y={h / 2 - 22} width={14} height={18} rx={2} fill="#cbd5e1" stroke="#64748b" strokeWidth={0.7} />
              <circle cx={x} cy={h / 2 - 12} r={4.2} fill="#94a3b8" stroke="#334155" strokeWidth={0.8} />
              <line x1={x - 2.6} y1={h / 2 - 12} x2={x + 2.6} y2={h / 2 - 12} stroke="#1e293b" strokeWidth={1} />
              <text x={x} y={-h / 2 + 31} textAnchor="middle" fontSize={5.8} fill="#334155" fontWeight={700} fontFamily="var(--mono)">{1 + idx * 2}</text>
              <text x={x} y={h / 2 - 27} textAnchor="middle" fontSize={5.8} fill="#334155" fontWeight={700} fontFamily="var(--mono)">{2 + idx * 2}</text>
            </g>
          ))}
          {/* Label plate */}
          <rect x={-w / 2 + 8} y={-20} width={w - 16} height={13} rx={2} fill="#1e293b" />
          <text x={0} y={-11} textAnchor="middle" fontSize={7} fill="#f1f5f9" fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          {/* Toggle lever housing */}
          <rect x={-w / 2 + 10} y={-4} width={w - 20} height={22} rx={3} fill="#1e293b" />
          <rect x={-w / 2 + 13} y={open ? 8 : -1} width={w - 26} height={8} rx={2} fill={open ? '#dc2626' : '#16a34a'} stroke="#0f172a" strokeWidth={0.6} />
          <text x={0} y={27} textAnchor="middle" fontSize={6.8} fill="#0f172a" fontWeight={800} fontFamily="var(--mono)">C{comp.props.ratedA ?? 16} · {open ? 'OFF' : 'ON'}</text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill="#2a333f" stroke="#526071" strokeWidth={1.2} />
          <circle cx={0} cy={-h / 2 + 11} r={4} fill="#cbd5e1" stroke="#1e293b" strokeWidth={0.8} />
          <circle cx={0} cy={h / 2 - 11} r={4} fill="#cbd5e1" stroke="#1e293b" strokeWidth={0.8} />
          {/* Pull-out fuse carrier */}
          <rect x={-11} y={-24} width={22} height={48} rx={2} fill={blown ? '#451a1a' : '#e2e8f0'} stroke="#475569" strokeWidth={0.9} />
          <line x1={0} y1={-17} x2={0} y2={blown ? -2 : 17} stroke={blown ? '#ef4444' : '#b45309'} strokeWidth={2.2} />
          {blown && <circle cx={0} cy={0} r={4} fill="#ef4444" opacity={0.85} />}
          <text x={0} y={32} textAnchor="middle" fontSize={6} fill="#cbd5e1" fontWeight={700} fontFamily="var(--mono)">{comp.props.ratedA ?? 2}A</text>
          <rect x={-18} y={-h / 2 - 16} width={36} height={12} rx={2} fill="#0f141b" stroke="#334155" strokeWidth={0.8} />
          <text x={0} y={-h / 2 - 7.5} textAnchor="middle" fontSize={6.2} fill={blown ? '#fca5a5' : '#f0b429'} fontWeight={700} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      const on = coilOn && !tripped;
      if (comp.props.role === 'timer') {
        const delayS = comp.props.delayS ?? 5;
        const counting = on && runtime.timerPhase === 'star' && typeof timerLeft === 'number';
        const progress = counting ? Math.max(0, Math.min(1, 1 - timerLeft / Math.max(0.5, delayS))) : runtime.timerPhase === 'delta' && on ? 1 : 0;
        const handAngle = -Math.PI * 0.75 + progress * Math.PI * 1.5;
        const hx = Math.cos(handAngle) * 13;
        const hy = -2 + Math.sin(handAngle) * 13;
        return (
          <g filter="url(#wbShadow)">
            <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill="#2d2618" stroke={on ? '#fbbf24' : '#78613a'} strokeWidth={1.8} />
            <rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={20} rx={3} fill="#dce3eb" />
            <rect x={-w / 2 + 4} y={h / 2 - 24} width={w - 8} height={20} rx={3} fill="#dce3eb" />
            {/* Amber timing dial face */}
            <circle cx={0} cy={-2} r={20} fill="#14110b" stroke={counting ? '#4ade80' : on ? '#fbbf24' : '#9a7b42'} strokeWidth={1.8} />
            <circle cx={0} cy={-2} r={14} fill="none" stroke="#3b311e" strokeWidth={1.2} strokeDasharray="3 4" />
            <line x1={0} y1={-2} x2={hx} y2={hy} stroke={counting ? '#4ade80' : '#fde68a'} strokeWidth={2.2} strokeLinecap="round" />
            <circle cx={0} cy={-2} r={2.8} fill="#fbbf24" />
            <text x={0} y={24} textAnchor="middle" fontSize={7.5} fill={counting ? '#4ade80' : '#fde68a'} fontWeight={800} fontFamily="var(--mono)">
              {counting ? `${Math.max(0, timerLeft).toFixed(1)}s` : runtime.timerPhase === 'delta' && on ? 'DONE' : `${delayS}s TON`}
            </text>
            <text x={0} y={-34} textAnchor="middle" fontSize={8.5} fill="#1e293b" fontWeight={900} fontFamily="var(--mono)">{comp.label}</text>
            {/* PWR & OUT LEDs */}
            <circle cx={-16} cy={-24} r={3} fill={on ? '#4ade80' : '#334155'} />
            <circle cx={16} cy={-24} r={3} fill={runtime.timerPhase === 'delta' && on ? '#fbbf24' : '#334155'} />
            <text x={0} y={h / 2 - 11} textAnchor="middle" fontSize={6.5} fill="#1e293b" fontWeight={800} fontFamily="var(--mono)">TIMER</text>
          </g>
        );
      }
      return (
        <g filter="url(#wbShadow)">
          {/* Soft magnetic energize aura around the contactor body */}
          <rect
            x={-w / 2 - 4}
            y={-h / 2 - 4}
            width={w + 8}
            height={h + 8}
            rx={8}
            fill="none"
            stroke={tripped ? '#ef4444' : '#3fb950'}
            strokeWidth={2}
            className={on ? 'wb-coil-aura' : 'wb-coil-band'}
            style={{ opacity: on || tripped ? 0.75 : 0 }}
            pointerEvents="none"
          />
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={5} fill="url(#wbDevDark)" stroke={tripped ? '#ef4444' : on ? '#3fb950' : '#475569'} strokeWidth={1.4} className="wb-coil-box" />
          {/* Top & bottom ivory terminal shrouds */}
          <rect x={-w / 2 + 4} y={-h / 2 + 4} width={w - 8} height={22} rx={3} fill="#dce3eb" />
          <rect x={-w / 2 + 4} y={h / 2 - 26} width={w - 8} height={22} rx={3} fill="#dce3eb" />
          {[-24, 0, 24].map((x, idx) => (
            <g key={x}>
              {/* Subtle energized contact glow ring on main screw pads */}
              <circle
                cx={x}
                cy={-h / 2 + 12}
                r={6.4}
                fill={tripped ? '#ef4444' : '#3fb950'}
                className="wb-coil-band"
                style={{ opacity: on || tripped ? 0.25 : 0 }}
                pointerEvents="none"
              />
              <circle
                cx={x}
                cy={h / 2 - 12}
                r={6.4}
                fill={tripped ? '#ef4444' : '#3fb950'}
                className="wb-coil-band"
                style={{ opacity: on || tripped ? 0.25 : 0 }}
                pointerEvents="none"
              />
              <circle cx={x} cy={-h / 2 + 12} r={4.2} fill="#94a3b8" stroke="#334155" strokeWidth={0.8} />
              <circle cx={x} cy={h / 2 - 12} r={4.2} fill="#94a3b8" stroke="#334155" strokeWidth={0.8} />
              <text x={x} y={-h / 2 + 24} textAnchor="middle" fontSize={5.4} fill="#1e293b" fontWeight={800} fontFamily="var(--mono)">{1 + idx * 2}</text>
              <text x={x} y={h / 2 - 20} textAnchor="middle" fontSize={5.4} fill="#1e293b" fontWeight={800} fontFamily="var(--mono)">{2 + idx * 2}</text>
            </g>
          ))}
          {/* Side A1 / A2 coil energize indicators */}
          <rect
            x={-w / 2 + 2}
            y={-22}
            width={4}
            height={44}
            rx={2}
            fill={tripped ? '#ef4444' : on ? '#4ade80' : '#334155'}
            className={on ? 'wb-coil-aura' : 'wb-coil-band'}
          />
          {/* Main nameplate & coil viewing window */}
          <rect x={-w / 2 + 11} y={-25} width={w - 22} height={50} rx={3} fill={on ? '#0e1f15' : tripped ? '#261012' : '#161d26'} stroke={tripped ? '#ef4444' : on ? '#3fb950' : '#334155'} strokeWidth={1.2} className="wb-coil-box" />
          {/* Internal magnetic coil flux pulse strip when energized */}
          {on && (
            <g pointerEvents="none" opacity={0.8}>
              <line x1={-w / 2 + 16} y1={-19} x2={w / 2 - 16} y2={-19} stroke="#4ade80" strokeWidth={1.2} className="wb-flux-line" />
              <line x1={-w / 2 + 16} y1={21} x2={w / 2 - 16} y2={21} stroke="#4ade80" strokeWidth={1.2} className="wb-flux-line" />
            </g>
          )}
          <text x={0} y={-9} textAnchor="middle" fontSize={9.5} fill="#f1f5f9" fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          <text x={0} y={1.5} textAnchor="middle" fontSize={6} fill={on ? '#86efac' : tripped ? '#fca5a5' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">
            {tripped ? 'FAULT' : on ? 'COIL ON' : `${comp.props.ratedA ?? 12}A AC-3`}
          </text>
          {/* Recessed armature travel track */}
          <rect x={-20} y={6} width={40} height={14} rx={2.5} fill="#0b1016" stroke="#2c3746" strokeWidth={0.9} />
          {/* Smoothly sliding magnetic armature plunger flag */}
          <g className="wb-armature" style={{ transform: `translateY(${on ? 3 : -1}px)` }}>
            <rect
              x={-16}
              y={7}
              width={32}
              height={9.5}
              rx={2}
              fill={tripped ? '#dc2626' : on ? '#22c55e' : '#475569'}
              stroke={tripped ? '#fca5a5' : on ? '#86efac' : '#64748b'}
              strokeWidth={0.8}
              className="wb-coil-box"
            />
            <text x={0} y={13.8} textAnchor="middle" fontSize={5.4} fill={on || tripped ? '#07120a' : '#e2e8f0'} fontWeight={900} fontFamily="var(--mono)">
              {tripped ? 'TRIP' : on ? 'I · ON' : '0 · OFF'}
            </text>
          </g>
        </g>
      );
    }
    case 'overload': {
      const tripped = !!runtime.overloadTripped[id];
      const set = comp.props.overloadSet ?? 8;
      const min = comp.props.overloadMin ?? 5.5;
      const max = comp.props.overloadMax ?? 8;
      const frac = Math.max(0, Math.min(1, (set - min) / Math.max(0.1, max - min)));
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={4} fill="url(#wbDevLight)" stroke="#64748b" strokeWidth={1.2} />
          {/* Top jumper pins entering contactor */}
          {[-24, 0, 24].map((x) => (
            <rect key={x} x={x - 3} y={-h / 2 - 11} width={6} height={11} fill="#b87333" stroke="#78350f" strokeWidth={0.6} />
          ))}
          {/* Label strip */}
          <rect x={-w / 2 + 6} y={-h / 2 + 5} width={w - 12} height={13} rx={2} fill="#1e293b" />
          <text x={0} y={-h / 2 + 14} textAnchor="middle" fontSize={6.8} fill="#f0b429" fontWeight={800} fontFamily="var(--mono)">{comp.label} · {set.toFixed(1)}A</text>
          {/* Current adjustment dial */}
          <circle cx={-12} cy={4} r={14} fill="#1e293b" stroke="#475569" strokeWidth={1.2} />
          <line
            x1={-12}
            y1={4}
            x2={-12 + Math.cos(frac * Math.PI * 1.4 - Math.PI * 0.7) * 9}
            y2={4 + Math.sin(frac * Math.PI * 1.4 - Math.PI * 0.7) * 9}
            stroke={tripped ? '#f87171' : '#fbbf24'}
            strokeWidth={2}
            strokeLinecap="round"
          />
          <circle cx={-12} cy={4} r={2.2} fill="#e2e8f0" />
          {/* Blue/red reset plunger */}
          <rect x={12} y={-6} width={16} height={18} rx={2} fill={tripped ? '#dc2626' : '#2563eb'} stroke="#0f172a" strokeWidth={0.8} />
          <text x={20} y={6} textAnchor="middle" fontSize={6.5} fill="#fff" fontWeight={800} fontFamily="var(--mono)">R</text>
          {/* Bottom screw row */}
          {[-24, 0, 24].map((x) => (
            <circle key={`b${x}`} cx={x} cy={h / 2 - 9} r={3.6} fill="#94a3b8" stroke="#334155" strokeWidth={0.8} />
          ))}
        </g>
      );
    }
    case 'pushbutton': {
      if (comp.props.role === 'limit') {
        return (
          <g filter="url(#wbShadow)">
            <rect x={-22} y={-14} width={44} height={38} rx={4} fill={pressed ? '#7f1d1d' : '#1e293b'} stroke={pressed ? '#f87171' : '#fbbf24'} strokeWidth={1.8} />
            <rect x={-16} y={-8} width={32} height={14} rx={2} fill="#0e1217" />
            <text x={0} y={1.5} textAnchor="middle" fontSize={6.2} fill={pressed ? '#fca5a5' : '#fde68a'} fontWeight={900} fontFamily="var(--mono)">{pressed ? 'OPEN' : 'LIMIT'}</text>
            {/* Spring roller-lever actuator arm */}
            <line x1={0} y1={-14} x2={pressed ? 14 : 6} y2={-28} stroke="#fbbf24" strokeWidth={2.4} strokeLinecap="round" />
            <circle cx={pressed ? 16 : 7} cy={-29} r={5} fill="#0e1217" stroke="#fbbf24" strokeWidth={1.8} />
            <circle cx={pressed ? 16 : 7} cy={-29} r={1.8} fill="#fbbf24" />
            <rect x={-26} y={32} width={52} height={14} rx={2} fill="#0f141b" stroke="#fbbf24" strokeWidth={0.9} />
            <text x={0} y={41.5} textAnchor="middle" fontSize={6.5} fill="#fde68a" fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          </g>
        );
      }
      const col = PUSH_COLORS[comp.variant] ?? PUSH_COLORS.start;
      const isSelector = comp.variant === 'selector';
      const tagUp = (comp.tag ?? '').toUpperCase();
      const badge =
        comp.variant === 'start'
          ? (/\bDELTA\b/.test(tagUp) ? 'DELTA' : /\bSTAR\b/.test(tagUp) ? 'STAR' : /\bJOG\b/.test(tagUp) ? 'JOG' : /\bREV\b/.test(tagUp) ? 'REV' : /\bFWD\b/.test(tagUp) ? 'FWD' : 'START')
          : comp.variant === 'stop' ? 'STOP'
            : comp.variant === 'estop' ? 'E-STOP'
              : comp.variant === 'selector' ? 'ON/OFF'
                : comp.variant === 'float-nc' ? 'S2 HI'
                  : 'S3 LO';
      return (
        <g filter="url(#wbShadow)">
          <circle cx={0} cy={0} r={27} fill="url(#wbMetal)" stroke="#475569" strokeWidth={1.2} />
          <circle cx={0} cy={0} r={21} fill="#141a21" stroke="#0f172a" strokeWidth={1.4} />
          {isSelector ? (
            <g transform={`rotate(${pressed ? -35 : 35})`}>
              <circle cx={0} cy={0} r={16} fill="#1e293b" stroke="#64748b" strokeWidth={1.1} />
              <rect x={-3.5} y={-15} width={7} height={30} rx={2} fill={col.a} stroke={col.c} strokeWidth={1} />
            </g>
          ) : (
            <>
              <circle cx={0} cy={pressed ? 1.5 : 0} r={17} fill={col.b} />
              <circle cx={0} cy={pressed ? 1.5 : 0} r={16} fill={col.a} />
              <ellipse cx={-4} cy={-5} rx={6} ry={4} fill="#fff" opacity={0.22} />
            </>
          )}
          <text x={0} y={2.5} textAnchor="middle" fontSize={5.4} fill="#07120a" fontWeight={900} fontFamily="var(--mono)">{badge}</text>
          {/* Engraved nameplate below operator */}
          <rect x={-26} y={32} width={52} height={14} rx={2} fill="#0f141b" stroke="#334155" strokeWidth={0.8} />
          <text x={0} y={41.5} textAnchor="middle" fontSize={6.5} fill="#e6edf3" fontWeight={700} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g filter="url(#wbShadow)">
          <circle cx={0} cy={0} r={23} fill="url(#wbMetal)" stroke="#475569" strokeWidth={1.2} />
          <circle cx={0} cy={0} r={17} fill={lampOn ? c : '#1e293b'} stroke={lampOn ? c : '#475569'} strokeWidth={1.8} filter={lampOn ? 'url(#wbGlow)' : undefined} />
          {lampOn && <circle cx={0} cy={0} r={17} fill={c} opacity={0.45} filter="url(#wbGlowSoft)" />}
          <ellipse cx={-5} cy={-5} rx={5.5} ry={3.5} fill="#fff" opacity={lampOn ? 0.55 : 0.16} />
          <rect x={-24} y={32} width={48} height={14} rx={2} fill="#0f141b" stroke="#334155" strokeWidth={0.8} />
          <text x={0} y={41.5} textAnchor="middle" fontSize={6.5} fill="#e6edf3" fontWeight={700} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      const isRev = on && (motor?.dir ?? 1) < 0;
      const rpm = motor?.rpm ?? 0;
      const spinDur = on ? `${Math.max(0.4, Math.min(1.8, (1450 / Math.max(250, rpm || 1450)) * 0.85)).toFixed(2)}s` : undefined;
      return (
        <g filter="url(#wbShadow)">
          {/* Soft energized running halo around motor frame */}
          {on && (
            <rect
              x={-63}
              y={-46}
              width={126}
              height={94}
              rx={16}
              fill="none"
              stroke={isRev ? '#f59e0b' : '#3fb950'}
              strokeWidth={2.2}
              className="wb-run-ring"
              pointerEvents="none"
            />
          )}

          {/* Top die-cast terminal junction box aligned with U / V / W (-20, 0, +20) */}
          <path d="M -34 -68 H 34 Q 38 -68 38 -64 V -41 H -38 V -64 Q -38 -68 -34 -68 Z" fill="url(#wbMotorBox)" stroke="#64748b" strokeWidth={1.1} />
          <rect x={-34} y={-64} width={68} height={20} rx={2} fill="#141c24" stroke="#334155" strokeWidth={0.8} />
          {/* Nylon cable gland entering left side of junction box */}
          <rect x={-48} y={-59} width={11} height={11} rx={2} fill="#334155" stroke="#94a3b8" strokeWidth={0.9} />
          <rect x={-42} y={-57.5} width={4} height={8} rx={1} fill="#64748b" />
          {/* Brass terminal studs U / V / W */}
          {[-20, 0, 20].map((x, i) => (
            <g key={x}>
              <rect x={x - 6} y={-62} width={12} height={16} rx={2} fill="#25313e" stroke="#475569" strokeWidth={0.7} />
              <circle cx={x} cy={-56} r={3.6} fill="#d9a05b" stroke="#78350f" strokeWidth={0.8} />
              <text x={x} y={-48.5} textAnchor="middle" fontSize={5.8} fill="#e2e8f0" fontWeight={800} fontFamily="var(--mono)">{['U', 'V', 'W'][i]}</text>
            </g>
          ))}
          {/* Cover bolts */}
          <circle cx={-31} cy={-61} r={1.6} fill="#cbd5e1" />
          <circle cx={31} cy={-61} r={1.6} fill="#cbd5e1" />

          {/* Heavy cast-iron mounting base & slotted feet with anchor bolts */}
          <path d="M -52 38 L -60 56 H -28 L -24 44 H 24 L 28 56 H 60 L 52 38 Z" fill="url(#wbMotorBell)" stroke="#475569" strokeWidth={1.1} strokeLinejoin="round" />
          <rect x={-62} y={53} width={36} height={8} rx={2} fill="#1f2c3a" stroke="#64748b" strokeWidth={0.9} />
          <rect x={26} y={53} width={36} height={8} rx={2} fill="#1f2c3a" stroke="#64748b" strokeWidth={0.9} />
          <circle cx={-44} cy={57} r={2.2} fill="#cbd5e1" stroke="#334155" strokeWidth={0.7} />
          <circle cx={44} cy={57} r={2.2} fill="#cbd5e1" stroke="#334155" strokeWidth={0.7} />

          {/* PE earthing boss on lower-left frame matching (-73, +24) */}
          <rect x={-71} y={18} width={14} height={12} rx={2} fill="#253445" stroke="#475569" strokeWidth={0.9} />
          <circle cx={-66} cy={24} r={3.6} fill="#d9a05b" stroke="#78350f" strokeWidth={0.9} />
          <line x1={-68.2} y1={24} x2={-63.8} y2={24} stroke="#14532d" strokeWidth={1.2} />

          {/* Rear drive-end bolted bell shield */}
          <rect x={-62} y={-34} width={16} height={68} rx={6} fill="url(#wbMotorBell)" stroke="#475569" strokeWidth={1.1} />
          <rect x={46} y={-34} width={16} height={68} rx={6} fill="url(#wbMotorBell)" stroke="#475569" strokeWidth={1.1} />
          {/* End-shield tie bolts */}
          {[-26, -12, 12, 26].map((by) => (
            <g key={by}>
              <circle cx={-56} cy={by} r={1.8} fill="#cbd5e1" opacity={0.8} />
              <circle cx={56} cy={by} r={1.8} fill="#cbd5e1" opacity={0.8} />
            </g>
          ))}

          {/* Main shaded cylindrical TEFC stator frame */}
          <rect x={-52} y={-42} width={104} height={84} rx={10} fill="url(#wbMotorBody)" stroke={isRev ? '#f59e0b' : on ? '#3fb950' : '#64748b'} strokeWidth={1.8} className="wb-coil-box" />
          {/* Crisp top metallic specular sheen */}
          <rect x={-48} y={-38} width={96} height={10} rx={5} fill="#ffffff" opacity={0.14} pointerEvents="none" />
          {/* Deep cast-aluminum axial cooling fins */}
          {[-30, -22, -14, -6, 2, 10, 18, 26, 34].map((fy) => (
            <g key={fy} pointerEvents="none">
              <line x1={-50} y1={fy} x2={50} y2={fy} stroke="#101b27" strokeWidth={2.4} opacity={0.72} />
              <line x1={-50} y1={fy - 1.6} x2={50} y2={fy - 1.6} stroke="#8fb3d4" strokeWidth={0.85} opacity={0.34} />
            </g>
          ))}

          {/* Drive output shaft & flange collar on the right */}
          <rect x={60} y={-11} width={6} height={22} rx={1.5} fill="#334155" stroke="#64748b" strokeWidth={0.8} />
          <rect x={66} y={-7.5} width={22} height={15} rx={2} fill="url(#wbMotorShaft)" stroke="#475569" strokeWidth={0.9} />
          {/* Animated keyway stripe on horizontal output shaft */}
          <rect
            x={69}
            y={on ? -4.5 : -2.5}
            width={15}
            height={on ? 3.2 : 2.6}
            rx={1}
            fill={isRev ? '#fbbf24' : on ? '#f97316' : '#38bdf8'}
            className={on ? 'wb-coil-aura' : undefined}
          />

          {/* Center cutaway fan cowl window showing real rotating cooling fan + bright shaft indicator */}
          <circle cx={0} cy={0} r={29} fill="#141d27" stroke="#94a3b8" strokeWidth={2} />
          <circle cx={0} cy={0} r={26} fill="#0c1218" stroke={isRev ? '#f59e0b' : on ? '#3fb950' : '#334155'} strokeWidth={1.6} />

          {/* Rotating 6-blade industrial impeller fan + high-contrast directional stripe */}
          <g
            className={on ? `wb-motor-spin${isRev ? ' wb-motor-rev' : ''}` : undefined}
            style={spinDur ? ({ '--wb-spin-dur': spinDur } as CSSProperties) : undefined}
            pointerEvents="none"
          >
            {/* Symmetric invisible bounding circle ensures exact (0,0) center pivot */}
            <circle cx={0} cy={0} r={24.5} fill="none" stroke="transparent" strokeWidth={0.5} />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <g key={a} transform={`rotate(${a})`}>
                <path
                  d="M -3 -5 L -5.5 -21 Q 0 -24.5 5 -20 L 2.5 -5 Z"
                  fill={on ? (a === 0 ? '#f97316' : isRev ? '#fbbf24' : '#4ade80') : '#526273'}
                  stroke={on ? '#0a1911' : '#263342'}
                  strokeWidth={0.8}
                />
              </g>
            ))}
            {/* Outer rotational indicator rim arc */}
            <path d="M 0 -23.5 A 23.5 23.5 0 0 1 19 -14" fill="none" stroke={on ? '#38bdf8' : '#64748b'} strokeWidth={2.2} strokeLinecap="round" />
            <circle cx={0} cy={0} r={8.5} fill="url(#wbMotorShaft)" stroke="#334155" strokeWidth={1.1} />
            {/* Bold safety-orange pointer notch on hub so shaft angle is unmistakable */}
            <rect x={-1.8} y={-8.2} width={3.6} height={6.5} rx={1} fill={on ? '#f97316' : '#64748b'} />
          </g>
          {/* Center bearing nut */}
          <circle cx={0} cy={0} r={3.2} fill="#1e293b" stroke="#cbd5e1" strokeWidth={0.8} />

          {/* Protective mesh ring crosshairs (very subtle over fan) */}
          <circle cx={0} cy={0} r={17} fill="none" stroke="#94a3b8" strokeOpacity={0.22} strokeWidth={0.7} pointerEvents="none" />

          {/* Riveted brushed-aluminum nameplate below motor */}
          <rect x={-52} y={h / 2 - 2} width={104} height={28} rx={3.5} fill="#0e141b" stroke={isRev ? '#f59e0b' : on ? '#3fb950' : '#475569'} strokeWidth={1.1} />
          <circle cx={-47} cy={h / 2 + 12} r={1.6} fill="#94a3b8" />
          <circle cx={47} cy={h / 2 + 12} r={1.6} fill="#94a3b8" />
          <text x={0} y={h / 2 + 9.5} textAnchor="middle" fontSize={7.8} fill="#f1f5f9" fontWeight={800} fontFamily="var(--mono)">
            {comp.label} · {comp.props.kw ?? 3} kW
          </text>
          <text x={0} y={h / 2 + 20.5} textAnchor="middle" fontSize={6.5} fill={isRev ? '#fbbf24' : on ? '#4ade80' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">
            {on ? `${isRev ? 'REV' : 'FWD'} · ${Math.round(rpm)} RPM · ${(motor?.current ?? 0).toFixed(1)} A` : 'IE3 · 3~ 415V STOPPED'}
          </text>
        </g>
      );
    }
    default:
      if (ALL_EXTRA_KITS.includes(comp.kit)) {
        return <ElectronicWiringArt comp={comp} solved={solved} runtime={runtime} />;
      }
      return <InstrumentArt comp={comp} solved={solved} wiring project={project} probes={probes} meterMode={meterMode} />;
  }
}

/* --------------------------------- canvas --------------------------------- */

export function WorkbenchCanvas({
  project, runtime, solved, view, editing, selected, selectedWire, wireColor, wireStart, hoverWorld, hoverTerm, probes, meterMode = 'V', gridOn, gridStyle, snapStep, symbolStd = 'iec', flowDir = 'conventional', zoom, pan, viewW, viewH, svgRef, wireDropTerm, tankLevel = 22, tankDrain = false, timerLeft,
  onCompPointerDown, onTermPointerDown, onWirePointerDown, onWireGripPointerDown, onWireEndPointerDown, onTermHover, onBgPointerDown, onBgPointerMove, onBgPointerUp, onWheel,
}: Props) {
  const [hoverWire, setHoverWire] = useState<string | null>(null);
  const artMode = view === 'schematic' ? 'schematic' : 'wiring';
  const sch = view === 'schematic';
  const isWiring = view === 'wiring';
  const wLayout = isWiring ? computeWiringLayout(project) : null;
  const traceWireId = hoverWire ?? selectedWire;
  // Idle schematics stay high-contrast neutral ink; wires color in once energized.
  const circuitActive =
    Object.values(solved.motors).some((m) => m.on) ||
    Object.values(solved.coils).some(Boolean) ||
    Object.values(solved.lamps).some(Boolean) ||
    Object.values(solved.analog).some((a) => a.active) ||
    Object.values(solved.digital).some((d) => d.active);
  const termPos = (compId: string, term: string) => termPosFor(project, compId, term, view);
  // Current dots move faster when a motor draws more current.
  const maxMotorA = Math.max(0, ...Object.values(solved.motors).filter((m) => m.on).map((m) => m.current));
  const flowSec = maxMotorA > 0 ? Math.max(0.35, Math.min(1.4, 8 / (maxMotorA + 4))) : 1.1;

  /* Schematic wires with no manual bends use the obstacle-aware orthogonal router.
     Wires keep their manual bends or explicit HV / VH route when the user sets them. */
  const wireGeos = useMemo(() => {
    const map = new Map<string, { pts: Pt[]; d: string; mid: Pt }>();
    if (view !== 'schematic') return map;
    const obstacles: RouteObstacle[] = project.components.map((c) => {
      const s = BOX_SPEC[c.kit];
      return { id: c.id, x: c.x, y: c.y, w: s.w + 8, h: s.h + 8 };
    });
    const usedNodes = new Set<string>();
    for (const w of project.wires) {
      const a = termPos(w.from.comp, w.from.term);
      const b = termPos(w.to.comp, w.to.term);
      if (!a || !b) continue;
      const manual =
        (w.bend ?? 0) !== 0 || (w.bendX ?? 0) !== 0 || (w.bendY ?? 0) !== 0 || (w.route ?? 'auto') !== 'auto';
      const opts = { bendX: w.bendX ?? 0, bendY: w.bendY ?? 0, route: w.route ?? 'auto' as const };
      const geo = manual
        ? wireGeometry(a, b, w.bend ?? 0, opts)
        : smartWireGeometry(a, b, {
            obstacles,
            excludeIds: [w.from.comp, w.to.comp],
            usedNodes,
            grid: snapStep,
          }) ?? wireGeometry(a, b, 0, { bendX: 0, bendY: 0, route: 'auto' });
      map.set(w.id, geo);
      // Mark the path so later wires prefer open channels and do not stack on top of it.
      for (let i = 1; i < geo.pts.length; i++) {
        const p0 = geo.pts[i - 1];
        const p1 = geo.pts[i];
        const steps = Math.max(1, Math.round(Math.hypot(p1.x - p0.x, p1.y - p0.y) / 20));
        for (let k = 0; k <= steps; k++) {
          usedNodes.add(`${Math.round(p0.x + ((p1.x - p0.x) * k) / steps)},${Math.round(p0.y + ((p1.y - p0.y) * k) / steps)}`);
        }
      }
    }
    return map;
  }, [project, view, snapStep]);

  const sorted = selected ? [...project.components].sort((a, b) => (a.id === selected ? 1 : 0) - (b.id === selected ? 1 : 0)) : project.components;

  // Compute automatic schematic junction dots where 3+ wire endpoints coincide or tee into a line
  const junctions: Pt[] = [];
  if (sch) {
    const counts = new Map<string, { x: number; y: number; n: number }>();
    const bump = (x: number, y: number) => {
      const k = `${Math.round(x / 2) * 2},${Math.round(y / 2) * 2}`;
      const cur = counts.get(k);
      if (cur) cur.n += 1;
      else counts.set(k, { x, y, n: 1 });
    };
    const wirePtsList: Pt[][] = [];
    for (const w of project.wires) {
      const a = termPos(w.from.comp, w.from.term);
      const b = termPos(w.to.comp, w.to.term);
      if (!a || !b) continue;
      const geo = wireGeos.get(w.id) ?? wireGeometry(a, b, w.bend ?? 0);
      wirePtsList.push(geo.pts);
      bump(geo.pts[0].x, geo.pts[0].y);
      bump(geo.pts[geo.pts.length - 1].x, geo.pts[geo.pts.length - 1].y);
    }
    for (const entry of counts.values()) {
      if (entry.n >= 2) {
        // Only draw a dot if 3+ wires meet OR a branch tees at an interior bend
        if (entry.n >= 3) junctions.push({ x: entry.x, y: entry.y });
      }
    }
    // Check endpoints lying strictly inside another wire's orthogonal segment
    for (let i = 0; i < wirePtsList.length; i++) {
      const pts = wirePtsList[i];
      for (const end of [pts[0], pts[pts.length - 1]]) {
        for (let j = 0; j < wirePtsList.length; j++) {
          if (i === j) continue;
          const other = wirePtsList[j];
          for (let s = 1; s < other.length; s++) {
            const p0 = other[s - 1];
            const p1 = other[s];
            const onH = Math.abs(p0.y - p1.y) < 1 && Math.abs(end.y - p0.y) < 2 && end.x > Math.min(p0.x, p1.x) + 3 && end.x < Math.max(p0.x, p1.x) - 3;
            const onV = Math.abs(p0.x - p1.x) < 1 && Math.abs(end.x - p0.x) < 2 && end.y > Math.min(p0.y, p1.y) + 3 && end.y < Math.max(p0.y, p1.y) - 3;
            if (onH || onV) {
              if (!junctions.some((q) => Math.hypot(q.x - end.x, q.y - end.y) < 4)) {
                junctions.push({ x: end.x, y: end.y });
              }
            }
          }
        }
      }
    }
  }

  return (
    <svg
      ref={svgRef}
      className={`wb-svg wb-svg-${view}`}
      viewBox={`0 0 ${viewW} ${viewH}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onBgPointerDown}
      onPointerMove={onBgPointerMove}
      onPointerUp={onBgPointerUp}
      onPointerCancel={onBgPointerUp}
      onWheel={onWheel}
      role="application"
      aria-label="Circuit Studio diagram. Drag parts, tap terminals to wire, and press switches to run."
    >
      <defs>
        <pattern id="wbGridFine" width={snapStep} height={snapStep} patternUnits="userSpaceOnUse">
          {gridStyle === 'dots'
            ? <circle cx={snapStep} cy={snapStep} r={0.8} fill="#b8c9dc" fillOpacity="0.24" />
            : <path d={`M ${snapStep} 0 L 0 0 0 ${snapStep}`} fill="none" stroke="#9fb3c8" strokeOpacity="0.08" strokeWidth="0.8" />}
        </pattern>
        <pattern id="wbGridCoarse" width={snapStep * 5} height={snapStep * 5} patternUnits="userSpaceOnUse">
          {gridStyle === 'dots'
            ? <circle cx={snapStep * 5} cy={snapStep * 5} r={1.5} fill="#dbe7f5" fillOpacity="0.34" />
            : <path d={`M ${snapStep * 5} 0 L 0 0 0 ${snapStep * 5}`} fill="none" stroke="#cbd5e1" strokeOpacity="0.14" strokeWidth="1" />}
        </pattern>
        <linearGradient id="wbRail" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b6c2ce" />
          <stop offset="0.18" stopColor="#7e8b99" />
          <stop offset="0.55" stopColor="#9ba8b5" />
          <stop offset="0.86" stopColor="#5d6b7a" />
          <stop offset="1" stopColor="#8794a2" />
        </linearGradient>
        <linearGradient id="wbDevDark" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3c4d60" />
          <stop offset="0.12" stopColor="#263646" />
          <stop offset="0.6" stopColor="#162331" />
          <stop offset="1" stopColor="#0d1722" />
        </linearGradient>
        <linearGradient id="wbDevLight" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f4f7fa" />
          <stop offset="0.2" stopColor="#d6dee6" />
          <stop offset="0.72" stopColor="#b9c5d1" />
          <stop offset="1" stopColor="#93a1b0" />
        </linearGradient>
        <linearGradient id="wbMetal" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e2e8f0" />
          <stop offset="0.45" stopColor="#8b9aac" />
          <stop offset="1" stopColor="#3f4f61" />
        </linearGradient>
        <linearGradient id="wbMetalDark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#9aa8b7" />
          <stop offset="0.35" stopColor="#5e6f82" />
          <stop offset="0.75" stopColor="#344455" />
          <stop offset="1" stopColor="#1f2c3a" />
        </linearGradient>
        <linearGradient id="wbMotorBody" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b8fb0" />
          <stop offset="0.18" stopColor="#46688a" />
          <stop offset="0.58" stopColor="#2a435d" />
          <stop offset="0.88" stopColor="#1b2d40" />
          <stop offset="1" stopColor="#142230" />
        </linearGradient>
        <linearGradient id="wbMotorBell" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#516c87" />
          <stop offset="0.4" stopColor="#30455a" />
          <stop offset="1" stopColor="#182532" />
        </linearGradient>
        <linearGradient id="wbMotorShaft" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1f5f9" />
          <stop offset="0.35" stopColor="#94a3b8" />
          <stop offset="0.72" stopColor="#475569" />
          <stop offset="1" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id="wbMotorBox" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#42556b" />
          <stop offset="0.5" stopColor="#253242" />
          <stop offset="1" stopColor="#16202b" />
        </linearGradient>
        <filter id="wbShadow" x="-30%" y="-30%" width="160%" height="170%">
          <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#000000" floodOpacity="0.55" />
        </filter>
        <filter id="wbGlow" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="4" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <filter id="wbGlowSoft" x="-80%" y="-80%" width="260%" height="260%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      {view !== 'ar' && <rect x={-2400} y={-2400} width={7200} height={5600} fill={view === 'schematic' ? IEC.bg : '#11161c'} />}
      {view === 'ar' && (
        <rect x={-2400} y={-2400} width={7200} height={5600} fill={gridOn ? 'rgba(7,17,29,.52)' : 'rgba(5,12,20,.42)'} />
      )}

      {project.note && view !== 'ar' && (
        <g pointerEvents="none">
          <text x={28} y={28} fontSize={13.5} fill="#e6edf3" fontWeight={700} letterSpacing="0.01em">{project.name}</text>
          <text x={28} y={44} fontSize={9.5} fill="#8b98a8" fontWeight={500}>{project.note.length > 108 ? `${project.note.slice(0, 105)}…` : project.note}</text>
        </g>
      )}

      <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
        {gridOn && view !== 'ar' && (
          <g pointerEvents="none">
            <rect x={-2400} y={-2400} width={7200} height={5600} fill="url(#wbGridFine)" />
            <rect x={-2400} y={-2400} width={7200} height={5600} fill="url(#wbGridCoarse)" />
          </g>
        )}
        {sch && (() => {
          const powerComps = project.components.filter((c) => c.kit === 'mcb' || c.kit === 'contactor' || c.kit === 'overload' || c.kit === 'motor');
          const ctrlComps = project.components.filter((c) => c.kit === 'pushbutton' || c.kit === 'lamp' || c.kit === 'fuse');
          if (!powerComps.some((c) => c.kit === 'motor') || !ctrlComps.length) return null;
          const pMinX = Math.min(...powerComps.map((c) => c.x));
          const pMaxX = Math.max(...powerComps.map((c) => c.x));
          const cMinX = Math.min(...ctrlComps.map((c) => c.x));
          const cMaxX = Math.max(...ctrlComps.map((c) => c.x));
          if (pMinX <= cMaxX + 20) return null;
          const divX = Math.round(((cMaxX + pMinX) / 2) / 20) * 20;
          const ctrlCenterX = (cMinX + Math.min(cMaxX, divX - 40)) / 2;
          const pwrCenterX = (Math.max(pMinX, divX + 40) + pMaxX) / 2;
          const minTop = Math.min(...project.components.map((c) => c.y - BOX_SPEC[c.kit].h / 2));
          const maxBot = Math.max(...project.components.map((c) => c.y + BOX_SPEC[c.kit].h / 2));
          const headY = Math.min(66, minTop - 28);
          const box = (list: typeof project.components) => ({
            x: Math.min(...list.map((c) => c.x - BOX_SPEC[c.kit].w / 2)) - 26,
            y: Math.min(...list.map((c) => c.y - BOX_SPEC[c.kit].h / 2)) - 20,
            x2: Math.max(...list.map((c) => c.x + BOX_SPEC[c.kit].w / 2)) + 26,
            y2: Math.max(...list.map((c) => c.y + BOX_SPEC[c.kit].h / 2)) + 20,
          });
          const cb = box(ctrlComps);
          const pb = box(powerComps);
          return (
            <g pointerEvents="none" opacity={0.82}>
              <text x={ctrlCenterX} y={headY} textAnchor="middle" fontSize={8.5} fill={IEC.dim} fontWeight={700} letterSpacing="0.14em" fontFamily="var(--mono)">CONTROL CIRCUIT · 230 V AC</text>
              <text x={pwrCenterX} y={headY} textAnchor="middle" fontSize={8.5} fill={IEC.dim} fontWeight={700} letterSpacing="0.14em" fontFamily="var(--mono)">POWER CIRCUIT · 415 V 3~</text>
              <line x1={divX} y1={headY - 8} x2={divX} y2={Math.max(760, maxBot + 40)} stroke="#3a4a5e" strokeWidth={1.1} strokeDasharray="5 5" />
              <rect x={cb.x} y={Math.min(cb.y, headY - 16)} width={Math.max(10, Math.min(cb.x2, divX - 14) - cb.x)} height={Math.max(10, cb.y2 - Math.min(cb.y, headY - 16))} rx={6} fill="none" stroke={IEC.dim} strokeOpacity={0.34} strokeWidth={0.9} strokeDasharray="3 5" />
              <rect x={Math.max(pb.x, divX + 14)} y={Math.min(pb.y, headY - 16)} width={Math.max(10, pb.x2 - Math.max(pb.x, divX + 14))} height={Math.max(10, pb.y2 - Math.min(pb.y, headY - 16))} rx={6} fill="none" stroke={IEC.dim} strokeOpacity={0.34} strokeWidth={0.9} strokeDasharray="3 5" />
            </g>
          );
        })()}
        {artMode === 'wiring' && (() => {
          const { enclosure, topDuct, midDuct, botDuct, leftDuct, rightDuct, dinRail, opStrip, peBar } = PANEL_GEOM;
          const drawDuct = (d: { x: number; y: number; w: number; h: number }, key: string) => (
            <g key={key}>
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={3} fill="#36414f" stroke="#526273" strokeWidth={1.1} />
              <rect x={d.x + 2} y={d.y + 5} width={d.w - 4} height={d.h - 10} fill="#212933" />
              {Array.from({ length: Math.floor((d.w - 16) / 18) }).map((_, i) => (
                <rect key={`${key}s${i}`} x={d.x + 10 + i * 18} y={d.y + 7} width={6} height={d.h - 14} rx={1.5} fill="#0e141b" />
              ))}
            </g>
          );
          const drawVDuct = (d: { x: number; y: number; w: number; h: number }, key: string) => (
            <g key={key}>
              <rect x={d.x} y={d.y} width={d.w} height={d.h} rx={3} fill="#36414f" stroke="#526273" strokeWidth={1.1} />
              <rect x={d.x + 3} y={d.y + 2} width={d.w - 6} height={d.h - 4} fill="#212933" />
              {Array.from({ length: Math.floor((d.h - 16) / 18) }).map((_, i) => (
                <rect key={`${key}v${i}`} x={d.x + 5} y={d.y + 10 + i * 18} width={d.w - 10} height={6} rx={1.5} fill="#0e141b" />
              ))}
            </g>
          );
          return (
            <g>
              {/* Powder-coated industrial steel enclosure bezel */}
              <rect x={enclosure.x - 12} y={enclosure.y - 12} width={enclosure.w + 24} height={enclosure.h + 24} rx={10} fill="#1f2730" stroke="#475569" strokeWidth={2} />
              {/* Galvanized mounting backplate */}
              <rect x={enclosure.x} y={enclosure.y} width={enclosure.w} height={enclosure.h} rx={4} fill="#5c6773" stroke="#334155" strokeWidth={1.2} />
              {/* Corner mounting bolts */}
              {[
                [enclosure.x + 14, enclosure.y + 14],
                [enclosure.x + enclosure.w - 14, enclosure.y + 14],
                [enclosure.x + 14, enclosure.y + enclosure.h - 14],
                [enclosure.x + enclosure.w - 14, enclosure.y + enclosure.h - 14],
              ].map(([bx, by], i) => (
                <circle key={`bolt${i}`} cx={bx} cy={by} r={5} fill="#334155" stroke="#94a3b8" strokeWidth={1} />
              ))}
              <text x={enclosure.x + 32} y={enclosure.y + 24} fontSize={8} fill="#dbe5ef" opacity={0.75} fontWeight={700} letterSpacing="0.12em" fontFamily="var(--mono)">CONTROL PANEL · IP54</text>

              {/* Left & right vertical + top, middle & bottom horizontal slotted PVC trunking ducts */}
              {drawVDuct(leftDuct, 'ld')}
              {drawVDuct(rightDuct, 'rd')}
              {drawDuct(topDuct, 'td')}
              {drawDuct(midDuct, 'md')}
              {drawDuct(botDuct, 'bd')}

              {/* Proportional 35 mm slotted zinc-plated DIN rail */}
              <rect x={dinRail.x} y={dinRail.y} width={dinRail.w} height={dinRail.h} rx={2} fill="url(#wbRail)" stroke="#cbd5e1" strokeOpacity={0.55} strokeWidth={1.2} />
              <line x1={dinRail.x} y1={dinRail.y + 7} x2={dinRail.x + dinRail.w} y2={dinRail.y + 7} stroke="#e2e8f0" strokeOpacity={0.5} strokeWidth={1} />
              <line x1={dinRail.x} y1={dinRail.y + dinRail.h - 7} x2={dinRail.x + dinRail.w} y2={dinRail.y + dinRail.h - 7} stroke="#1e293b" strokeOpacity={0.5} strokeWidth={1} />
              {Array.from({ length: Math.floor((dinRail.w - 20) / 28) }).map((_, i) => (
                <rect key={`ds${i}`} x={dinRail.x + 14 + i * 28} y={dinRail.y + 17} width={14} height={10} rx={5} fill="#1f2933" opacity={0.6} />
              ))}
              {/* Metallic DIN rail end clamps */}
              <rect x={dinRail.x + 2} y={dinRail.y - 3} width={10} height={dinRail.h + 6} rx={2} fill="#334155" stroke="#94a3b8" strokeWidth={1} />
              <rect x={dinRail.x + dinRail.w - 12} y={dinRail.y - 3} width={10} height={dinRail.h + 6} rx={2} fill="#334155" stroke="#94a3b8" strokeWidth={1} />
              <text x={dinRail.x + 18} y={dinRail.y - 6} fontSize={7} fill="#e2e8f0" opacity={0.7} fontWeight={700} letterSpacing="0.08em" fontFamily="var(--mono)">35 mm DIN RAIL</text>

              {/* Lower anodized operator door escutcheon strip */}
              <rect x={opStrip.x} y={opStrip.y} width={opStrip.w} height={opStrip.h} rx={6} fill="#252e39" stroke="#3f4c5c" strokeWidth={1.4} />
              <text x={opStrip.x + 12} y={opStrip.y + 15} fontSize={7} fill="#94a3b8" fontWeight={700} letterSpacing="0.1em" fontFamily="var(--mono)">DOOR CONTROLS</text>

              {/* Copper PE Earth Busbar */}
              <rect x={peBar.x} y={peBar.y} width={peBar.w} height={peBar.h} rx={3} fill="#b87333" stroke="#78350f" strokeWidth={1.2} />
              {Array.from({ length: 6 }).map((_, i) => (
                <circle key={`pe${i}`} cx={peBar.x + 16 + i * 23} cy={peBar.y + peBar.h / 2} r={4.2} fill="#e2e8f0" stroke="#78350f" strokeWidth={0.9} />
              ))}
              <text x={peBar.x + peBar.w / 2} y={peBar.y - 6} textAnchor="middle" fontSize={7} fill="#86efac" fontWeight={800} letterSpacing="0.08em" fontFamily="var(--mono)">PE EARTH BAR</text>

              {/* Cable glands on right enclosure wall leading to motor */}
              {[midDuct.y + 12, botDuct.y + 10].map((gy, i) => (
                <rect key={`gl${i}`} x={enclosure.x + enclosure.w - 4} y={gy} width={18} height={18} rx={3} fill="#334155" stroke="#94a3b8" strokeWidth={1} />
              ))}

              {/* External Field Zone panel label */}
              <rect x={918} y={96} width={252} height={560} rx={8} fill="#141a21" stroke="#262f3b" strokeWidth={1.2} strokeDasharray="6 5" />
              <text x={1044} y={118} textAnchor="middle" fontSize={7.5} fill="#8b98a8" fontWeight={700} letterSpacing="0.1em" fontFamily="var(--mono)">
                {project.machine === 'traffic' ? 'FIELD · TRAFFIC SIGNAL' : project.machine === 'tank' ? 'FIELD · TANK & PUMP' : project.machine ? `FIELD · ${project.machine.toUpperCase()}` : 'FIELD · MACHINE'}
              </text>
            </g>
          );
        })()}

        {project.machine && (
          <MachineArt
            kind={project.machine}
            active={
              project.machine === 'traffic'
                ? Object.values(solved.lamps).some(Boolean)
                : !!Object.values(solved.motors).some((m) => m.on) || Object.values(solved.coils).some(Boolean)
            }
            solved={solved}
            runtime={runtime}
            tankLevel={tankLevel}
            tankDrain={tankDrain}
            wiring={isWiring}
          />
        )}

        {/* wires under devices with interactive end-to-end wire tracing */}
        {project.wires.map((wire, wIdx) => {
          const a = termPos(wire.from.comp, wire.from.term);
          const b = termPos(wire.to.comp, wire.to.term);
          if (!a || !b) return null;
          const fromComp = project.components.find((c) => c.id === wire.from.comp);
          const toComp = project.components.find((c) => c.id === wire.to.comp);
          const wireOpts = { bendX: wire.bendX ?? 0, bendY: wire.bendY ?? 0, route: wire.route ?? 'auto' };
          let d: string;
          let mid: Pt;
          if (isWiring) {
            const pts = buildDuctWirePts(a, b, wIdx, wire.color, fromComp?.kit, toComp?.kit, project.wires.length, wireOpts);
            d = roundedPolyPath(pts, 5);
            mid = polylineMidpoint(pts);
          } else {
            const geo = wireGeos.get(wire.id) ?? wireGeometry(a, b, wire.bend ?? 0, wireOpts);
            d = geo.d;
            mid = geo.mid;
          }
          const rawState = netState(solved, wire.from.comp, wire.from.term);
          const state = view === 'schematic' && !circuitActive ? 'off' : rawState;
          const col = WIRE_COLORS[wire.color];
          const isSelected = selectedWire === wire.id;
          const isTraced = traceWireId === wire.id;
          const dimOther = !!traceWireId && !isTraced;
          // Voltage-to-colour for DC / analog nodes: positive = green, 0 V = gray, negative = red.
          const wRoot = solved.roots[termKey(wire.from.comp, wire.from.term)];
          const vNode = wRoot !== undefined ? solved.nodeV[wRoot] : undefined;
          const vCol = view === 'schematic' && state !== 'off' && vNode !== undefined
            ? (Math.abs(vNode) < 0.05 ? '#94a3b8' : vNode > 0 ? '#22c55e' : '#ef4444')
            : null;
          const lineStroke = view === 'schematic'
            ? (vCol ?? (state === 'live' ? IEC.live : state === 'neutral' ? IEC.neutral : wire.color === 'pe' ? IEC.pe : '#94a3b8'))
            : col.stroke;
          const traceText = `${wire.label || `W${wire.number}`} · ${fromComp?.label ?? wire.from.comp}:${wire.from.term} → ${toComp?.label ?? wire.to.comp}:${wire.to.term}${wire.sizeMm2 ? ` · ${wire.sizeMm2}mm²` : ''}`;
          return (
            <g key={wire.id} opacity={dimOther ? 0.22 : 1}>
              <path d={d} fill="none" stroke="#0c1117" strokeWidth={view === 'schematic' ? 4.4 : 5.6} strokeLinecap="round" opacity={isWiring ? 0.72 : 0.78} />
              <path d={d} fill="none" stroke={lineStroke} strokeWidth={isTraced ? 3.8 : view === 'schematic' ? 2.1 : 2.8} strokeLinecap="round" />
              {wire.color === 'pe' && view !== 'schematic' && <path d={d} fill="none" stroke="#facc15" strokeWidth={1.3} strokeDasharray="6 6" strokeLinecap="butt" />}
              {state !== 'off' && (
                <>
                  <path d={d} fill="none" stroke={lineStroke} strokeWidth={view === 'schematic' ? 5.5 : 6.2} strokeLinecap="round" opacity={0.16} />
                  <path
                    d={d}
                    fill="none"
                    stroke="#facc15"
                    strokeWidth={view === 'schematic' ? 2.8 : 3.2}
                    strokeLinecap="round"
                    strokeDasharray="0.1 16"
                    className={`wb-current-dots ${flowDir === 'electron' ? 'rev' : ''}`}
                    style={{ animationDuration: `${flowSec}s` }}
                  />
                </>
              )}
              {(isSelected || isTraced) && (
                <>
                  <path d={d} fill="none" stroke={isSelected ? '#3fb950' : '#5eead4'} strokeWidth={8.5} strokeLinecap="round" opacity={0.34} />
                  <circle cx={a.x} cy={a.y} r={8.5} fill="none" stroke="#4ade80" strokeWidth={2.2} pointerEvents="none" />
                  <circle cx={b.x} cy={b.y} r={8.5} fill="none" stroke="#38bdf8" strokeWidth={2.2} pointerEvents="none" />
                </>
              )}
              <path
                d={d}
                fill="none"
                stroke="transparent"
                strokeWidth={18}
                style={{ cursor: editing ? 'pointer' : 'pointer', pointerEvents: view === 'ar' ? 'none' : 'stroke' }}
                onPointerEnter={() => setHoverWire(wire.id)}
                onPointerLeave={() => setHoverWire((prev) => (prev === wire.id ? null : prev))}
                onPointerDown={(e) => onWirePointerDown(e, wire.id)}
              />
              {view === 'schematic' && wire.label && !isTraced && (
                <g transform={`translate(${mid.x} ${mid.y - 8})`} pointerEvents="none">
                  <rect x={-wire.label.length * 2.7 - 4} y={-8} width={wire.label.length * 5.4 + 8} height={12} rx={3} fill={IEC.bg} opacity={0.88} />
                  <text x={0} y={2} textAnchor="middle" fontSize={7.4} fill={IEC.ink} fontWeight={700} fontFamily="var(--mono)">{wire.label}</text>
                </g>
              )}
              {isTraced && view !== 'ar' && (
                <g transform={`translate(${mid.x} ${mid.y - 16})`} pointerEvents="none">
                  <rect x={-Math.max(46, traceText.length * 3.1 + 10)} y={-10} width={Math.max(92, traceText.length * 6.2 + 20)} height={18} rx={4} fill="#0e141b" stroke={isSelected ? '#3fb950' : '#5eead4'} strokeWidth={1.2} />
                  <text x={0} y={2} textAnchor="middle" fontSize={7.8} fill="#f1f5f9" fontWeight={700} fontFamily="var(--mono)">{traceText}</text>
                </g>
              )}
            </g>
          );
        })}

        {/* automatic IEC junction dots at branch nodes */}
        {sch && junctions.map((j, i) => (
          <circle key={`j-${i}`} cx={j.x} cy={j.y} r={3.5} fill={IEC.ink} pointerEvents="none" />
        ))}

        {/* snapped 20 px placement crosshair & orthogonal wire alignment guides */}
        {gridOn && (editing || wireStart) && hoverWorld && view !== 'ar' && (() => {
          const sx = Math.round(hoverWorld.x / snapStep) * snapStep;
          const sy = Math.round(hoverWorld.y / snapStep) * snapStep;
          const startPos = wireStart ? termPos(wireStart.comp, wireStart.term) : null;
          return (
            <g pointerEvents="none" opacity={wireStart ? 0.72 : 0.42}>
              {startPos && !hoverTerm && (
                <>
                  <line x1={startPos.x} y1={sy} x2={sx} y2={sy} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="3 4" />
                  <line x1={sx} y1={startPos.y} x2={sx} y2={sy} stroke="#38bdf8" strokeWidth={0.9} strokeDasharray="3 4" />
                </>
              )}
              <line x1={sx - 9} y1={sy} x2={sx + 9} y2={sy} stroke="#5eead4" strokeWidth={1} />
              <line x1={sx} y1={sy - 9} x2={sx} y2={sy + 9} stroke="#5eead4" strokeWidth={1} />
              <circle cx={sx} cy={sy} r={2} fill="#5eead4" />
            </g>
          );
        })()}

        {/* live wire being drawn */}
        {wireStart && (() => {
          const a = termPos(wireStart.comp, wireStart.term);
          if (!a) return null;
          const b = hoverTerm ? termPos(hoverTerm.comp, hoverTerm.term) : null;
          const end = b ?? (hoverWorld ? { x: Math.round(hoverWorld.x / snapStep) * snapStep, y: Math.round(hoverWorld.y / snapStep) * snapStep, ox: undefined, oy: undefined } : null);
          if (!end) return null;
          const d = wireGeometry(a, end, 0).d;
          return (
            <g pointerEvents="none">
              <path d={d} fill="none" stroke={WIRE_COLORS[wireColor].stroke} strokeWidth={3.5} strokeLinecap="round" strokeDasharray="8 7" opacity={0.95} />
              <circle cx={end.x} cy={end.y} r={5} fill={b ? '#3fb950' : WIRE_COLORS[wireColor].stroke} opacity={0.9} />
            </g>
          );
        })()}

        {/* detached line-art parts: contactor coil / auxiliary contacts, overload 95–96 */}
        {sch && project.components.map((comp) => (
          <RemoteSchArt key={`remote-${comp.id}`} project={project} comp={comp} solved={solved} runtime={runtime} timerLeft={timerLeft} />
        ))}

        {/* components */}
        {sorted.map((comp) => {
          const wp = wLayout?.get(comp.id);
          const cx = isWiring && wp ? wp.x : comp.x;
          const cy = isWiring && wp ? wp.y : comp.y;
          const rot = isWiring ? 0 : comp.rotation;
          const spec = isWiring ? WIRING_SIZE[comp.kit] : BOX_SPEC[comp.kit];
          const isSelected = selected === comp.id;
          return (
            <g key={comp.id} transform={`translate(${cx} ${cy}) rotate(${rot})`}>
              {isSelected && (
                <rect x={-spec.w / 2 - 8} y={-spec.h / 2 - 8} width={spec.w + 16} height={spec.h + 16} rx={7} fill="rgba(63,185,80,.07)" stroke="#3fb950" strokeWidth={1.6} strokeDasharray="5 4" />
              )}
              <g
                data-comp={comp.id}
                style={{ cursor: editing && !isWiring ? 'grab' : 'pointer' }}
                onPointerDown={(e) => onCompPointerDown(e, comp.id)}
              >
                {/* Generous transparent hit-box so grabbing thin IEC symbols works reliably on mouse & touch */}
                <rect x={-spec.w / 2 - 6} y={-spec.h / 2 - 6} width={spec.w + 12} height={spec.h + 12} rx={6} fill="transparent" />
                {artMode === 'schematic'
                  ? <PartRotationContext.Provider value={rot}><SchematicLineArt comp={comp} solved={solved} runtime={runtime} project={project} probes={probes} meterMode={meterMode} symbolStd={symbolStd} /></PartRotationContext.Provider>
                  : <WiringArt comp={comp} solved={solved} runtime={runtime} timerLeft={timerLeft} project={project} probes={probes} meterMode={meterMode} />}
              </g>
            </g>
          );
        })}

        {/* terminals (upright labels, clickable) */}
        {project.components.map((comp) => {
          const list: { term: string; label: string; x: number; y: number; ox: number; oy: number; hidden?: boolean }[] = sch
            ? schTerms(project, comp)
            : isWiring && wLayout
              ? (() => {
                  const p = wLayout.get(comp.id);
                  if (!p) return [];
                  return wiringLocalTerms(comp).map((d) => ({ term: d.term, label: d.label, x: p.x + d.x, y: p.y + d.y, ox: d.ox, oy: d.oy }));
                })()
              : terminalDefs(comp).map((d) => {
                  const p = terminalPos(comp, d.term);
                  return p ? { term: d.term, label: d.label, x: p.x, y: p.y, ox: p.ox, oy: p.oy } : null;
                }).filter(Boolean) as { term: string; label: string; x: number; y: number; ox: number; oy: number }[];
          return list.filter((l) => !l.hidden).map((local) => {
            const pos = { x: local.x, y: local.y };
            const rawSt = netState(solved, comp.id, local.term);
            const st = sch && !circuitActive ? 'off' : rawSt;
            const isHover = hoverTerm?.comp === comp.id && hoverTerm?.term === local.term;
            const isStart = wireStart?.comp === comp.id && wireStart?.term === local.term;
            const probeIdx = probes.findIndex((p) => p.comp === comp.id && p.term === local.term);
            const remoteSup = sch && comp.kit === 'supply' && !!project.sch?.terms?.[`${comp.id}:${local.term}`];
            const fill = st === 'live' ? '#fde68a' : st === 'neutral' ? '#93c5fd' : '#8fa3b8';
            if (sch) {
              const isMotorPe = comp.kit === 'motor' && local.term === 'PE';
              const lx = pos.x + 6;
              const ly = local.oy < 0 ? pos.y - 4 : local.oy > 0 ? pos.y + 9 : pos.y + 3;
              return (
                <g key={termKey(comp.id, local.term)}>
                  {remoteSup && local.term === 'PE' && (
                    <g pointerEvents="none">
                      <IecEarth x={pos.x} y={pos.y} color={IEC.pe} />
                      <text x={pos.x + 17} y={pos.y + 13} fontSize={9.5} fill={IEC.pe} fontWeight={700} fontFamily="var(--mono)">PE</text>
                    </g>
                  )}
                  {remoteSup && (local.term === 'L1' || local.term === 'N') && (
                    <g pointerEvents="none">
                      <circle cx={pos.x} cy={pos.y} r={12} fill={IEC.bg} stroke={local.term === 'N' ? IEC.neutral : IEC.ink} strokeWidth={2} />
                      <text x={pos.x} y={pos.y + 3.5} textAnchor="middle" fontSize={9.5} fill={local.term === 'N' ? IEC.neutral : IEC.ink} fontWeight={800} fontFamily="var(--mono)">{local.term}</text>
                    </g>
                  )}
                  {remoteSup && (local.term === 'L2' || local.term === 'L3') && (
                    <text x={pos.x} y={pos.y - 8} textAnchor="middle" fontSize={9} fill={IEC.tag} fontWeight={700} fontFamily="var(--mono)" pointerEvents="none">{local.term}</text>
                  )}
                  {!remoteSup && (
                    <circle cx={pos.x} cy={pos.y} r={2.8} fill={st === 'off' ? IEC.bg : fill} stroke={st === 'off' ? IEC.ink : fill} strokeWidth={1.3} pointerEvents="none" />
                  )}
                  {!remoteSup && !isMotorPe && (
                    <IecTermMark x={lx} y={ly} text={local.label} />
                  )}
                  {(isHover || isStart) && <circle cx={pos.x} cy={pos.y} r={11} fill="none" stroke="#3fb950" strokeWidth={1.8} pointerEvents="none" />}
                  {probeIdx >= 0 && <circle cx={pos.x} cy={pos.y} r={12} fill="none" stroke={probeIdx === 0 ? '#f87171' : '#f1f5f9'} strokeWidth={2.4} pointerEvents="none" />}
                  <circle
                    cx={pos.x}
                    cy={pos.y}
                    r={14}
                    fill="transparent"
                    data-term={`${comp.id}:${local.term}`}
                    style={{ cursor: 'crosshair' }}
                    onPointerDown={(e) => onTermPointerDown(e, comp.id, local.term)}
                    onPointerEnter={() => onTermHover({ comp: comp.id, term: local.term })}
                    onPointerLeave={() => onTermHover(null)}
                  />
                </g>
              );
            }
            const lx = pos.x + local.ox * 11;
            const ly = pos.y + local.oy * 10 + (local.oy === 0 ? 2.6 : 0);
            const anchor = local.ox > 0 ? 'start' : local.ox < 0 ? 'end' : 'middle';
            return (
              <g key={termKey(comp.id, local.term)}>
                {st !== 'off' && <circle cx={pos.x} cy={pos.y} r={6.5} fill={fill} opacity={0.22} />}
                <circle cx={pos.x} cy={pos.y} r={3.6} fill="#0f141b" stroke={fill} strokeWidth={1.6} pointerEvents="none" />
                {(isHover || isStart) && <circle cx={pos.x} cy={pos.y} r={9} fill="none" stroke="#3fb950" strokeWidth={1.8} pointerEvents="none" />}
                {probeIdx >= 0 && <circle cx={pos.x} cy={pos.y} r={10} fill="none" stroke={probeIdx === 0 ? '#f87171' : '#f1f5f9'} strokeWidth={2.4} pointerEvents="none" />}
                {view !== 'ar' && (
                  <text x={lx} y={ly} textAnchor={anchor} fontSize={6.2} fill={st === 'live' ? '#fde68a' : '#dbe5ef'} fontWeight={700} pointerEvents="none" fontFamily="var(--mono)">{local.label}</text>
                )}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={12}
                  fill="transparent"
                  data-term={`${comp.id}:${local.term}`}
                  style={{ cursor: 'crosshair' }}
                  onPointerDown={(e) => onTermPointerDown(e, comp.id, local.term)}
                  onPointerEnter={() => onTermHover({ comp: comp.id, term: local.term })}
                  onPointerLeave={() => onTermHover(null)}
                />
              </g>
            );
          });
        })}

        {/* selected wire handles: grip in the middle + two ends to move */}
        {selectedWire && (() => {
          const wIdx = project.wires.findIndex((w) => w.id === selectedWire);
          const wire = wIdx >= 0 ? project.wires[wIdx] : null;
          if (!wire) return null;
          const a = termPos(wire.from.comp, wire.from.term);
          const b = termPos(wire.to.comp, wire.to.term);
          if (!a || !b) return null;
          const fromComp = project.components.find((c) => c.id === wire.from.comp);
          const toComp = project.components.find((c) => c.id === wire.to.comp);
          const wireOpts = { bendX: wire.bendX ?? 0, bendY: wire.bendY ?? 0, route: wire.route ?? 'auto' };
          const mid = isWiring
            ? polylineMidpoint(buildDuctWirePts(a, b, wIdx, wire.color, fromComp?.kit, toComp?.kit, project.wires.length, wireOpts))
            : (wireGeos.get(wire.id)?.mid ?? wireGeometry(a, b, wire.bend ?? 0, wireOpts).mid);
          const drop = wireDropTerm ? termPos(wireDropTerm.comp, wireDropTerm.term) : null;
          return (
            <g>
              <circle cx={mid.x} cy={mid.y} r={9.5} fill="#5eead4" stroke="#0b1a1c" strokeWidth={2.4} style={{ cursor: 'grab' }} onPointerDown={(e) => onWireGripPointerDown(e, wire.id)} />
              <circle cx={a.x} cy={a.y} r={7.5} fill="#11161b" stroke="#5eead4" strokeWidth={2.4} style={{ cursor: 'crosshair' }} onPointerDown={(e) => onWireEndPointerDown(e, wire.id, 'from')} />
              <circle cx={b.x} cy={b.y} r={7.5} fill="#11161b" stroke="#5eead4" strokeWidth={2.4} style={{ cursor: 'crosshair' }} onPointerDown={(e) => onWireEndPointerDown(e, wire.id, 'to')} />
              {drop && <circle cx={drop.x} cy={drop.y} r={14} fill="none" stroke="#5eead4" strokeWidth={2.6} className="wb-drop-ring" />}
            </g>
          );
        })()}
      </g>
      {/* Drafting sheet frame and title block, drawn in screen space so it stays like a printed sheet. */}
      {sch && (() => {
        const frame = 10;
        const bw = Math.min(252, Math.max(180, viewW - 40));
        const bh = 70;
        const bx = viewW - frame - 6 - bw;
        const by = viewH - frame - 6 - bh;
        const date = new Date().toISOString().slice(0, 10);
        return (
          <g pointerEvents="none">
            <rect x={frame} y={frame} width={Math.max(1, viewW - frame * 2)} height={Math.max(1, viewH - frame * 2)} fill="none" stroke={IEC.dim} strokeWidth={1} opacity={0.55} />
            <rect x={frame + 4} y={frame + 4} width={Math.max(1, viewW - frame * 2 - 8)} height={Math.max(1, viewH - frame * 2 - 8)} fill="none" stroke={IEC.dim} strokeWidth={0.6} opacity={0.3} />
            <g transform={`translate(${bx} ${by})`}>
              <rect x={0} y={0} width={bw} height={bh} fill={IEC.bg} stroke={IEC.dim} strokeWidth={1} opacity={0.96} />
              <line x1={0} y1={26} x2={bw} y2={26} stroke={IEC.dim} strokeWidth={0.7} opacity={0.7} />
              <line x1={0} y1={50} x2={bw} y2={50} stroke={IEC.dim} strokeWidth={0.7} opacity={0.7} />
              <line x1={bw * 0.44} y1={26} x2={bw * 0.44} y2={bh} stroke={IEC.dim} strokeWidth={0.7} opacity={0.7} />
              <line x1={bw * 0.74} y1={26} x2={bw * 0.74} y2={bh} stroke={IEC.dim} strokeWidth={0.7} opacity={0.7} />
              <text x={8} y={17} fontSize={11.5} fill={IEC.ink} fontFamily="Georgia, 'Times New Roman', serif" fontStyle="italic" fontWeight={700}>
                {(project.name || 'Untitled circuit').slice(0, Math.max(12, Math.floor(bw / 9)))}
              </text>
              <text x={8} y={40} fontSize={7} fill={IEC.dim} fontWeight={700} letterSpacing="0.08em" fontFamily="var(--mono)">SHEET 1 / 1</text>
              <text x={bw * 0.44 + 6} y={40} fontSize={7} fill={IEC.dim} fontWeight={700} letterSpacing="0.08em" fontFamily="var(--mono)">SYMBOLS {symbolStd.toUpperCase()}</text>
              <text x={bw * 0.74 + 6} y={40} fontSize={7} fill={IEC.dim} fontWeight={700} letterSpacing="0.08em" fontFamily="var(--mono)">SCALE {Math.round(zoom * 100)}%</text>
              <text x={8} y={63} fontSize={7} fill={IEC.dim} fontWeight={600} letterSpacing="0.06em" fontFamily="var(--mono)">{date} · VOLTLAB CIRCUIT STUDIO</text>
              <text x={bw * 0.44 + 6} y={63} fontSize={7} fill={IEC.dim} fontWeight={600} letterSpacing="0.06em" fontFamily="var(--mono)">DRAWN VB</text>
              <text x={bw * 0.74 + 6} y={63} fontSize={7} fill={IEC.dim} fontWeight={600} letterSpacing="0.06em" fontFamily="var(--mono)">REV 1.0</text>
            </g>
          </g>
        );
      })()}
    </svg>
  );
}

export { terminalPos, termKey };

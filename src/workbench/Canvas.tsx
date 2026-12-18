import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';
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
  gridOn: boolean;
  zoom: number;
  pan: { x: number; y: number };
  viewW: number;
  viewH: number;
  svgRef: RefObject<SVGSVGElement | null>;
  wireDropTerm: WBTerminal | null;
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
};

const LAMP_COLORS: Record<string, string> = {
  green: '#22c55e',
  red: '#ef4444',
  amber: '#f59e0b',
  blue: '#3b82f6',
};

interface Pt { x: number; y: number }

/** Orthogonal (Manhattan) wire route with rounded corners. Every wire is easy to trace. */
function wireGeometry(a: { x: number; y: number; ox?: number; oy?: number }, b: { x: number; y: number; ox?: number; oy?: number }, bend = 0) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const aVert = a.ox != null && a.oy != null ? Math.abs(a.oy) >= Math.abs(a.ox) : Math.abs(dy) >= Math.abs(dx);
  const bVert = b.ox != null && b.oy != null ? Math.abs(b.oy) >= Math.abs(b.ox) : aVert;
  const stub = 22;
  let pts: Pt[];
  if (aVert && bVert) {
    if (Math.abs(a.x - b.x) < 1) {
      if (Math.abs(bend) < 1) {
        pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      } else {
        const my = (a.y + b.y) / 2;
        pts = [{ x: a.x, y: a.y }, { x: a.x, y: my - 14 }, { x: a.x + bend, y: my - 14 }, { x: a.x + bend, y: my + 14 }, { x: b.x, y: my + 14 }, { x: b.x, y: b.y }];
      }
    } else {
      const near = Math.abs(a.y - b.y) < 40;
      const my = near ? b.y + bend : (a.y + b.y) / 2 + bend;
      pts = [{ x: a.x, y: a.y }, { x: a.x, y: my }, { x: b.x, y: my }, { x: b.x, y: b.y }];
    }
  } else if (!aVert && !bVert) {
    if (Math.abs(a.y - b.y) < 1) {
      if (Math.abs(bend) < 1) {
        pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      } else {
        const mx = (a.x + b.x) / 2;
        pts = [{ x: a.x, y: a.y }, { x: mx - 14, y: a.y }, { x: mx - 14, y: a.y + bend }, { x: mx + 14, y: a.y + bend }, { x: mx + 14, y: b.y }, { x: b.x, y: b.y }];
      }
    } else {
      const near = Math.abs(a.x - b.x) < 40;
      const mx = near ? b.x + bend : (a.x + b.x) / 2 + bend;
      pts = [{ x: a.x, y: a.y }, { x: mx, y: a.y }, { x: mx, y: b.y }, { x: b.x, y: b.y }];
    }
  } else if (aVert && !bVert) {
    // a enters vertically, b enters from the side
    const sgn = Math.sign(b.x - a.x) || 1;
    const bx = b.ox != null ? b.x + b.ox * stub : b.x - sgn * stub;
    const base = Math.abs(a.y - b.y) < 40 ? b.y : a.y;
    const cy = base + bend;
    pts = [{ x: a.x, y: a.y }, { x: a.x, y: cy }, { x: bx, y: cy }, { x: bx, y: b.y }, { x: b.x, y: b.y }];
  } else {
    // a enters from the side, b enters vertically
    const sgnX = Math.sign(dx) || 1;
    const ax = a.ox != null ? a.x + a.ox * stub : a.x + sgnX * stub;
    const sgnY = Math.sign(dy) || 1;
    const by = b.oy != null ? b.y + b.oy * stub : b.y - sgnY * stub;
    const cx = (ax + b.x) / 2 + bend;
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
  return { d, mid };
}

/* ----------------------------- device artwork ------------------------------ */

function InstrumentArt({ comp, solved, wiring }: { comp: WBComp; solved: WBSolved; wiring: boolean }) {
  const { w, h } = BOX_SPEC[comp.kit];
  const motor = Object.values(solved.motors).find((m) => m.on);
  const lineV = motor?.voltage ?? solved.lineV;
  const current = motor?.current ?? 0;
  const body = wiring ? 'url(#wbDevDark)' : '#0c1b2c';
  const edge = wiring ? '#6b8199' : '#4d7a9e';
  if (comp.kit === 'multimeter') {
    return (
      <g filter={wiring ? 'url(#wbShadow)' : undefined}>
        <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill={body} stroke={edge} strokeWidth={1.8} />
        <rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={20} rx={5} fill="#253a50" />
        <text x={0} y={-h / 2 + 22} textAnchor="middle" fontSize={7.4} fill="#dbe9f6" fontWeight={800} letterSpacing="0.08em">VL-850 DMM</text>
        <rect x={-w / 2 + 10} y={-h / 2 + 34} width={w - 20} height={42} rx={6} fill="#b9c79a" stroke="#1b2a33" strokeWidth={1.8} />
        <text x={w / 2 - 16} y={-h / 2 + 49} textAnchor="end" fontSize={6.5} fill="#2d3f20" fontWeight={800}>~ AC AUTO</text>
        <text x={w / 2 - 16} y={-h / 2 + 67} textAnchor="end" fontSize={17} fill="#16220e" fontWeight={800} fontFamily="var(--mono)">{lineV.toFixed(0)} V</text>
        <circle cx={-12} cy={18} r={20} fill="#0a1622" stroke={wiring ? '#50657c' : '#3f5f7c'} strokeWidth={2} />
        <circle cx={-12} cy={18} r={13} fill="#16283a" stroke="#8aa0b7" strokeWidth={1.4} />
        <line x1={-12} y1={18} x2={-12} y2={7} stroke="#fbbf24" strokeWidth={2.6} strokeLinecap="round" />
        <text x={-12} y={40} textAnchor="middle" fontSize={6.4} fill="#9fb4ca" fontWeight={700}>DIAL</text>
        <circle cx={24} cy={8} r={8} fill="#7f1d1d" stroke="#fca5a5" strokeWidth={1.4} />
        <text x={24} y={11} textAnchor="middle" fontSize={6.5} fill="#fff" fontWeight={800}>V</text>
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
            <path d={`M -w/2 0`} />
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
    case 'supply':
      return (
        <g>
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={12} fill="#0c1b2c" stroke="#3b82f6" strokeWidth={1.8} />
          <text x={-46} y={-58} fontSize={9} fill="#7dd3fc" fontWeight={800} letterSpacing="0.08em">3~ SUPPLY</text>
          <text x={-46} y={-42} fontSize={8} fill="#9fb4ca">415 V · 50 Hz</text>
          <path d="M -44 -8 q 9 -16 18 0 t 18 0 t 18 0" fill="none" stroke="#60a5fa" strokeWidth={2} />
          <path d="M -44 14 q 9 -16 18 0 t 18 0 t 18 0" fill="none" stroke="#60a5fa" strokeWidth={2} opacity={0.55} />
          <text x={-46} y={44} fontSize={8.5} fill="#e2e8f0" fontWeight={700}>{comp.label}</text>
          <text x={-46} y={60} fontSize={7.5} fill="#7f93a8">L1 L2 L3 · N · PE</text>
          {['L1', 'L2', 'L3', 'N', 'PE'].map((t, i) => (
            <text key={t} x={38} y={[-58, -26, 6, 42, 74][i] + 3} fontSize={7} fill="#8fa6bd" fontWeight={700}>{t}</text>
          ))}
        </g>
      );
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
      return (
        <g>
          <path d="M -34 -40 q 8 -16 16 0 t 16 0 t 16 0" fill="none" stroke="#60a5fa" strokeWidth={2} />
          <text x={0} y={-16} textAnchor="middle" fontSize={12} fill={LA_STROKE} fontWeight={800}>3~ 415 V</text>
          <text x={0} y={2} textAnchor="middle" fontSize={8.5} fill={LA_DIM}>50 Hz · L1 L2 L3 N PE</text>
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

/* ------------------- reference line-art schematic (v2) -------------------- */

const SL = { stroke: '#d7dbe0', dim: '#8b939c', green: '#4ade80', orange: '#f5a524', blue: '#3b82f6', red: '#ef5350' };
const SLW = 2.2;

function SlLabel({ text, x, y, fill = SL.green }: { text: string; x: number; y: number; fill?: string }) {
  return (
    <text transform={`translate(${x} ${y}) rotate(-90)`} textAnchor="middle" fontSize={11} fill={fill} fontWeight={800} letterSpacing="0.03em">{text}</text>
  );
}

function SlSub({ text, x, y, fill = SL.orange, anchor = 'start' as const }: { text: string; x: number; y: number; fill?: string; anchor?: 'start' | 'middle' | 'end' }) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={9.4} fill={fill} fontWeight={700}>{text}</text>;
}

function SlContactDot({ x, y }: { x: number; y: number }) {
  return <circle cx={x} cy={y} r={2.9} fill="#1b1d20" stroke={SL.stroke} strokeWidth={1.8} />;
}

/** Detached contactor coil (A1 top, A2 bottom). */
function CoilSymbol({ label, on, tripped, sub }: { label: string; on: boolean; tripped?: boolean; sub?: string }) {
  const col = tripped ? SL.red : on ? SL.green : SL.stroke;
  return (
    <g>
      <line x1={0} y1={-36} x2={0} y2={-24} stroke={col} strokeWidth={SLW} strokeLinecap="round" />
      <rect x={-18} y={-24} width={36} height={48} rx={2} fill={on ? 'rgba(74,222,128,.16)' : '#1b1d20'} stroke={col} strokeWidth={SLW} filter={on ? 'url(#wbGlow)' : undefined} />
      <line x1={0} y1={24} x2={0} y2={36} stroke={col} strokeWidth={SLW} strokeLinecap="round" />
      <SlLabel text={label} x={-30} y={0} fill={tripped ? SL.red : SL.green} />
      {sub && <SlSub text={tripped ? 'Tripped' : sub} x={28} y={4} fill={on ? SL.orange : SL.dim} />}
    </g>
  );
}

/** Detached auxiliary / overload contact (first terminal top, second bottom). */
function AuxSymbol({ label, closed, on, sub }: { label: string; closed: boolean; on?: boolean; sub?: string }) {
  return (
    <g>
      <line x1={0} y1={-38} x2={0} y2={-14} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
      <SlContactDot x={0} y={-14} />
      <line x1={0} y1={14} x2={closed ? 0 : 12} y2={closed ? -14 : -12} stroke={closed ? (on ? SL.green : SL.stroke) : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
      <line x1={0} y1={14} x2={0} y2={38} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
      <SlLabel text={label} x={-28} y={0} />
      {sub && <SlSub text={sub} x={20} y={4} />}
    </g>
  );
}

/** Remote symbols for a contactor coil / auxiliary contact and overload 95–96. */
function RemoteSchArt({ project, comp, solved, runtime }: { project: WBProject; comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const parts = (project.sch?.parts ?? {});
  if (comp.kit === 'contactor') {
    const tripped = !!runtime.contactorTripped[comp.id];
    const on = !!solved.coils[comp.id] && !tripped;
    const coil = parts[`${comp.id}:coil`];
    const auxKeys: [string, string, boolean][] = [['13', '14', true], ['21', '22', false], ['31', '32', true], ['41', '42', false]];
    return (
      <>
        {coil && (
          <g transform={`translate(${coil.x} ${coil.y})`}>
            <CoilSymbol label={comp.label} on={on} tripped={tripped} sub={comp.tag} />
          </g>
        )}
        {auxKeys.map(([a, , no]) => {
          const p = parts[`${comp.id}:aux:${a}`];
          if (!p) return null;
          return (
            <g key={a} transform={`translate(${p.x} ${p.y})`}>
              <AuxSymbol label={comp.label} closed={no ? on : !on} on={no && on} sub={a === '13' ? 'Hold' : undefined} />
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
        <AuxSymbol label={comp.label} closed={!tripped} sub="Overload" />
      </g>
    );
  }
  return null;
}

/** Reference-style line-art symbols. Geometry matches schematic.ts. */
function SchematicLineArt({ comp, solved, runtime, project }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime; project: WBProject }) {
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];
  const parts = project.sch?.parts ?? {};
  const terms = project.sch?.terms ?? {};

  switch (comp.kit) {
    case 'supply': {
      if (Object.keys(terms).some((k) => k.startsWith(`${id}:`))) return null;
      return (
        <g>
          <circle cx={0} cy={0} r={30} fill="#1b1d20" stroke={SL.stroke} strokeWidth={SLW} />
          <text x={0} y={-2} textAnchor="middle" fontSize={13} fill={SL.stroke} fontWeight={800}>3~</text>
          <text x={0} y={12} textAnchor="middle" fontSize={8} fill={SL.dim} fontWeight={700}>415 V</text>
          {[-24, 0, 24].map((x) => <line key={x} x1={x} y1={-64} x2={x} y2={-28} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />)}
          <line x1={-12} y1={68} x2={-12} y2={28} stroke={SL.blue} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={24} y1={68} x2={24} y2={28} stroke={SL.green} strokeWidth={SLW} strokeLinecap="round" />
          <SlLabel text={comp.label} x={-46} y={0} />
        </g>
      );
    }
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g>
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <line x1={x} y1={-66} x2={x} y2={-22} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
              <SlContactDot x={x} y={-22} />
              <line x1={x} y1={66} x2={x} y2={22} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
              <line x1={x} y1={22} x2={open ? x + 11 : x} y2={open ? -2 : -22} stroke={open ? SL.red : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
            </g>
          ))}
          <line x1={-30} y1={-4} x2={30} y2={-4} stroke={SL.dim} strokeWidth={1.3} strokeDasharray="3 4" />
          <SlLabel text={comp.label} x={-44} y={0} />
          <SlSub text={open ? 'Tripped' : 'On/Off'} x={38} y={4} fill={open ? SL.red : SL.orange} />
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      const closed = coilOn && !tripped;
      const remoteCoil = !!parts[`${id}:coil`];
      const auxHasRemote = (first: string) => !!parts[`${id}:aux:${first}`];
      const auxDefs: [string, string, boolean, number][] = [['13', '14', true, 30], ['21', '22', false, -84], ['31', '32', true, 84], ['41', '42', false, 138]];
      return (
        <g>
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <line x1={x} y1={-72} x2={x} y2={-26} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
              <SlContactDot x={x} y={-26} />
              <line x1={x} y1={22} x2={x} y2={closed ? -26 : 6} stroke={closed ? SL.green : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
            </g>
          ))}
          <line x1={-30} y1={-4} x2={30} y2={-4} stroke={SL.dim} strokeWidth={1.3} strokeDasharray="3 4" />
          <SlLabel text={comp.label} x={remoteCoil ? -42 : -46} y={-22} fill={tripped ? SL.red : SL.green} />
          {comp.tag && <SlSub text={tripped ? 'Tripped' : comp.tag} x={38} y={4} fill={closed ? SL.orange : SL.dim} />}
          {!remoteCoil && (
            <g transform="translate(-30 74)">
              <CoilSymbol label={comp.label} on={closed} tripped={tripped} sub={comp.tag} />
            </g>
          )}
          {auxDefs.map(([a, b, no, x]) => {
            if (remoteCoil || auxHasRemote(a)) return null;
            const exists = terminalDefs(comp).some((t) => t.term === a || t.term === b);
            if (!exists) return null;
            return (
              <g key={a} transform={`translate(${x} 74)`}>
                <AuxSymbol label={comp.label} closed={no ? closed : !closed} on={no && closed} />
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
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <line x1={x} y1={-58} x2={x} y2={-26} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
              <rect x={x - 8} y={-26} width={16} height={52} rx={2} fill="#1b1d20" stroke={tripped ? SL.red : SL.stroke} strokeWidth={SLW} />
              <path d={`M ${x} -20 l -4 5 l 8 6 l -8 6 l 8 6 l -4 5`} fill="none" stroke={tripped ? SL.red : SL.orange} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
              <line x1={x} y1={26} x2={x} y2={58} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
            </g>
          ))}
          <SlLabel text={comp.label} x={-42} y={0} fill={tripped ? SL.red : SL.green} />
          <SlSub text={tripped ? 'Tripped' : `${set.toFixed(1)} A`} x={38} y={4} fill={tripped ? SL.red : SL.orange} />
          {!remoteAux && (
            <g transform="translate(-76 0)">
              <AuxSymbol label={comp.label} closed={!tripped} />
            </g>
          )}
        </g>
      );
    }
    case 'pushbutton': {
      const col = PUSH_COLORS[comp.variant] ?? PUSH_COLORS.start;
      const isNC = comp.variant !== 'start';
      const closed = isNC ? !pressed : pressed;
      const name = comp.variant === 'start' ? 'Start' : comp.variant === 'stop' ? 'Stop' : 'E-Stop';
      return (
        <g>
          <rect x={-58} y={-46} width={128} height={92} fill="transparent" />
          <line x1={0} y1={-44} x2={0} y2={-14} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <SlContactDot x={0} y={-14} />
          <line x1={0} y1={14} x2={closed ? 0 : 12} y2={closed ? -14 : -12} stroke={closed ? (pressed ? SL.green : SL.stroke) : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={0} y1={14} x2={0} y2={44} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={-14} y1={0} x2={-24} y2={0} stroke={SL.dim} strokeWidth={1.8} />
          <circle cx={-34} cy={0} r={10.5} fill={pressed ? col.b : '#262a2f'} stroke={col.a} strokeWidth={2.3} />
          <circle cx={-34} cy={0} r={3.2} fill={col.a} />
          {pressed && <circle cx={-34} cy={0} r={15} fill="none" stroke={col.a} strokeWidth={1.4} opacity={0.6} />}
          <SlLabel text={comp.label} x={-56} y={0} />
          <SlSub text={name} x={22} y={4} />
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g>
          <line x1={-44} y1={0} x2={-22} y2={0} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={22} y1={0} x2={44} y2={0} stroke={SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <circle cx={0} cy={0} r={22} fill={lampOn ? c : '#1b1d20'} fillOpacity={lampOn ? 0.35 : 1} stroke={lampOn ? c : SL.stroke} strokeWidth={SLW} filter={lampOn ? 'url(#wbGlow)' : undefined} />
          <line x1={-10} y1={-10} x2={10} y2={10} stroke={lampOn ? '#fff' : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={10} y1={-10} x2={-10} y2={10} stroke={lampOn ? '#fff' : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <SlLabel text={comp.label} x={-58} y={0} fill={lampOn ? '#86efac' : SL.green} />
          <SlSub text={lampOn ? 'Lit' : (comp.tag ?? comp.variant)} x={0} y={38} anchor="middle" fill={lampOn ? SL.green : SL.dim} />
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      return (
        <g>
          {[-24, 0, 24].map((x) => <line key={x} x1={x} y1={-62} x2={x} y2={-32} stroke={on ? SL.green : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />)}
          <circle cx={0} cy={0} r={34} fill="#1b1d20" stroke={on ? SL.green : SL.stroke} strokeWidth={2.4} filter={on ? 'url(#wbGlow)' : undefined} />
          <g style={{ animation: on ? 'wbSpin 1.4s linear infinite' : 'none', transformOrigin: 'center', transformBox: 'fill-box' }}>
            <circle cx={0} cy={0} r={25} fill="none" stroke={on ? '#86efac' : SL.dim} strokeWidth={1.5} strokeDasharray="5 5" />
          </g>
          <text x={-4} y={5} textAnchor="middle" fontSize={20} fill={SL.stroke} fontWeight={800}>M</text>
          <text x={15} y={10} textAnchor="middle" fontSize={9.5} fill={on ? '#86efac' : SL.dim} fontWeight={700}>3~</text>
          <line x1={0} y1={34} x2={0} y2={60} stroke={SL.green} strokeWidth={SLW} strokeLinecap="round" />
          <line x1={-10} y1={64} x2={10} y2={64} stroke={SL.green} strokeWidth={2} />
          <line x1={-6} y1={68} x2={6} y2={68} stroke={SL.green} strokeWidth={2} />
          <line x1={-3} y1={72} x2={3} y2={72} stroke={SL.green} strokeWidth={2} />
          <SlLabel text={comp.label} x={-56} y={0} fill={on ? '#86efac' : SL.green} />
          <SlSub text={comp.tag ?? 'Motor'} x={40} y={2} fill={on ? SL.orange : SL.dim} />
          <text x={40} y={16} fontSize={8.4} fill={on ? SL.green : SL.dim} fontWeight={700}>{on ? `${Math.round(motor?.rpm ?? 0)} rpm · ${(motor?.current ?? 0).toFixed(1)} A` : 'stopped'}</text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g>
          <line x1={0} y1={-52} x2={0} y2={-26} stroke={blown ? SL.red : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <rect x={-8} y={-26} width={16} height={52} rx={2} fill="#1b1d20" stroke={blown ? SL.red : SL.stroke} strokeWidth={SLW} />
          {blown
            ? <path d="M 0 -22 v 16 M 0 20 v -12" stroke={SL.red} strokeWidth={SLW} strokeLinecap="round" />
            : <line x1={0} y1={-24} x2={0} y2={24} stroke={SL.stroke} strokeWidth={1.8} />}
          <line x1={0} y1={26} x2={0} y2={52} stroke={blown ? SL.red : SL.stroke} strokeWidth={SLW} strokeLinecap="round" />
          <SlLabel text={comp.label} x={-24} y={0} fill={blown ? SL.red : SL.green} />
          <text x={14} y={-28} fontSize={8} fill={blown ? SL.red : SL.dim} fontWeight={700}>{blown ? 'Blown' : `${comp.props.ratedA ?? 2} A`}</text>
        </g>
      );
    }
    default:
      return <InstrumentArt comp={comp} solved={solved} wiring={false} />;
  }
}

/* ------------------------- animated machine sketches ---------------------- */

function MachineArt({ kind, active, solved }: { kind: 'tank' | 'conveyor' | 'crane' | 'lift'; active: boolean; solved: WBSolved }) {
  const motor = Object.values(solved.motors).find((m) => m.on);
  const amp = motor ? motor.current.toFixed(1) : '0.0';
  if (kind === 'tank') {
    return (
      <g transform="translate(352 512) scale(0.62)" pointerEvents="none">
        <text x={0} y={-10} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em">WATER TANK · LEVEL CONTROL</text>
        <rect x={20} y={34} width={150} height={168} rx={12} fill="rgba(12,14,16,.75)" stroke={LA_STROKE} strokeWidth={2.2} />
        <rect x={28} y={active ? 110 : 150} width={134} height={active ? 84 : 44} rx={8} fill="#2f7fbf" opacity={0.55} style={{ transition: 'all .8s ease' }} />
        <path d={active ? 'M 28 118 q 17 -8 34 0 t 34 0 t 34 0 t 32 0' : 'M 28 160 q 17 -6 34 0 t 34 0 t 34 0 t 32 0'} fill="none" stroke="#7dd3fc" strokeWidth={2} className={active ? 'wb-wave' : undefined} />
        <text x={95} y={140} textAnchor="middle" fontSize={11} fill="#e0f2fe" fontWeight={800}>{active ? 'FILLING' : 'IDLE'}</text>
        <rect x={172} y={196} width={40} height={26} rx={5} fill="#1b1d20" stroke={LA_STROKE} strokeWidth={2} />
        <circle cx={192} cy={209} r={8} fill={active ? '#4ade80' : '#3a3f45'} />
        <path d="M 44 202 v 40 H 14 M 14 242 v -40" fill="none" stroke={LA_DIM} strokeWidth={2} strokeDasharray="5 4" />
        <text x={212} y={214} fontSize={9.5} fill={active ? LA_GREEN : LA_DIM} fontWeight={700}>{active ? `PUMP ON · ${amp} A` : 'pump off'}</text>
        <text x={40} y={52} fontSize={8.5} fill={LA_DIM} fontWeight={700}>S2 HIGH</text>
        <text x={40} y={96} fontSize={8.5} fill={LA_DIM} fontWeight={700}>S3 LOW</text>
      </g>
    );
  }
  if (kind === 'conveyor') {
    return (
      <g transform="translate(340 520) scale(0.56)" pointerEvents="none">
        <text x={0} y={-12} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em">CONVEYOR · SORTING LINE</text>
        <rect x={14} y={100} width={330} height={44} rx={18} fill="rgba(12,14,16,.8)" stroke={LA_STROKE} strokeWidth={2.2} />
        {[34, 70, 106, 142, 178, 214, 250, 286, 322].map((x) => (
          <circle key={x} cx={x} cy={122} r={9} fill="none" stroke={active ? '#4ade80' : LA_DIM} strokeWidth={2} className={active ? 'wb-roll' : undefined} />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <g key={i} className={active ? 'wb-box-run' : undefined} style={{ animationDelay: `${i * 1.1}s` }}>
            <rect x={40 + i * 78} y={70} width={34} height={32} rx={3} fill="#6b7280" stroke="#d1d5db" strokeWidth={1.8} />
            <line x1={40 + i * 78} y1={86} x2={74 + i * 78} y2={86} stroke="#374151" strokeWidth={1.5} />
          </g>
        ))}
        <circle cx={292} cy={58} r={13} fill="rgba(12,14,16,.8)" stroke={LA_STROKE} strokeWidth={2} />
        <text x={292} y={62} textAnchor="middle" fontSize={8} fill={LA_STROKE} fontWeight={800}>S3</text>
        <rect x={348} y={168} width={44} height={30} rx={5} fill="#1b1d20" stroke={LA_STROKE} strokeWidth={2} />
        <text x={370} y={187} textAnchor="middle" fontSize={9} fill={active ? LA_GREEN : LA_DIM} fontWeight={800}>M1</text>
        <text x={14} y={188} fontSize={10} fill={active ? LA_GREEN : LA_DIM} fontWeight={700}>{active ? `BELT RUNNING · ${amp} A` : 'belt stopped'}</text>
      </g>
    );
  }
  if (kind === 'crane') {
    return (
      <g transform="translate(350 512) scale(0.62)" pointerEvents="none">
        <text x={0} y={-14} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em">OVERHEAD CRANE · A → B</text>
        <path d="M 20 190 V 30 H 350 V 190 M 40 190 H 0 M 330 190 H 370" fill="none" stroke={LA_STROKE} strokeWidth={2.4} strokeLinejoin="round" />
        <line x1={54} y1={190} x2={54} y2={168} stroke={LA_DIM} strokeWidth={2} strokeDasharray="3 3" />
        <line x1={316} y1={190} x2={316} y2={168} stroke={LA_DIM} strokeWidth={2} strokeDasharray="3 3" />
        <g className={active ? 'wb-trolley' : undefined}>
          <rect x={100} y={20} width={64} height={22} rx={4} fill="#1b1d20" stroke={LA_STROKE} strokeWidth={2} />
          <line x1={132} y1={42} x2={132} y2={108} stroke={LA_STROKE} strokeWidth={2} />
          <rect x={112} y={108} width={40} height={24} rx={3} fill="#6b7280" stroke="#d1d5db" strokeWidth={1.8} />
          <circle cx={132} cy={98} r={4} fill="none" stroke={LA_ORANGE} strokeWidth={2} />
        </g>
        <text x={54} y={208} textAnchor="middle" fontSize={9} fill={LA_GREEN} fontWeight={800}>A</text>
        <text x={316} y={208} textAnchor="middle" fontSize={9} fill={LA_GREEN} fontWeight={800}>B</text>
        <text x={222} y={90} fontSize={10} fill={active ? LA_GREEN : LA_DIM} fontWeight={700}>{active ? `TROLLEY MOVING · ${amp} A` : 'crane parked'}</text>
      </g>
    );
  }
  return (
    <g transform="translate(350 486) scale(0.58)" pointerEvents="none">
      <text x={0} y={-12} fontSize={11.5} fill={LA_GREEN} fontWeight={800} letterSpacing="0.06em">LIFT · 3 FLOORS</text>
      <rect x={44} y={10} width={180} height={232} rx={6} fill="rgba(12,14,16,.78)" stroke={LA_STROKE} strokeWidth={2.2} />
      {[10, 87, 164].map((y, i) => (
        <g key={y}>
          <line x1={44} y1={y + 70} x2={224} y2={y + 70} stroke={LA_DIM} strokeWidth={1.4} strokeDasharray="4 4" />
          <text x={32} y={y + 46} textAnchor="end" fontSize={11} fill={LA_GREEN} fontWeight={800}>{3 - i}</text>
          <circle cx={252} cy={y + 40} r={11} fill="#1b1d20" stroke={LA_ORANGE} strokeWidth={1.8} />
          <text x={252} y={y + 44} textAnchor="middle" fontSize={8} fill={LA_ORANGE} fontWeight={800}>B{3 - i}</text>
        </g>
      ))}
      <g className={active ? 'wb-lift-car' : undefined}>
        <rect x={70} y={18} width={128} height={66} rx={4} fill="rgba(55,65,81,.92)" stroke={active ? '#4ade80' : LA_STROKE} strokeWidth={2.2} />
        <rect x={78} y={26} width={48} height={50} rx={2} fill="#9ca3af" opacity={0.6} />
        <rect x={142} y={26} width={48} height={50} rx={2} fill="#9ca3af" opacity={0.6} />
        <line x1={134} y1={18} x2={134} y2={10} stroke={LA_STROKE} strokeWidth={2.4} />
      </g>
      <line x1={134} y1={10} x2={134} y2={16} stroke={LA_STROKE} strokeWidth={2} />
      <text x={0} y={262} fontSize={10} fill={active ? LA_GREEN : LA_DIM} fontWeight={700}>{active ? `LIFT RUNNING · ${amp} A` : 'lift idle'}</text>
    </g>
  );
}

function WiringArt({ comp, solved, runtime }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const { w, h } = BOX_SPEC[comp.kit];
  const id = comp.id;
  const coilOn = !!solved.coils[id];
  const motor = solved.motors[id];
  const lampOn = !!solved.lamps[id];
  const pressed = !!runtime.pressed[id];

  switch (comp.kit) {
    case 'supply':
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={10} fill="url(#wbDevDark)" stroke="#3d5876" strokeWidth={1.6} />
          <rect x={-w / 2 + 8} y={-h / 2 + 10} width={w - 16} height={34} rx={6} fill="#0a1420" stroke="#2b4058" />
          <text x={-w / 2 + 16} y={-h / 2 + 25} fontSize={8.5} fill="#93c5fd" fontWeight={800} letterSpacing="0.10em">MAIN SUPPLY</text>
          <text x={-w / 2 + 16} y={-h / 2 + 37} fontSize={7} fill="#8ea3ba">400/415 V · 3~ · 50 Hz</text>
          {['L1', 'L2', 'L3', 'N', 'PE'].map((t, i) => {
            const y = [-64, -32, 0, 36, 68][i];
            const col = ['#c27a3d', '#525c6b', '#9aa6b5', '#3b82f6', '#3fbf62'][i];
            return (
              <g key={t}>
                <rect x={24} y={y - 8} width={34} height={16} rx={4} fill={col} opacity={0.85} />
                <text x={41} y={y + 3} textAnchor="middle" fontSize={8.2} fill="#08111c" fontWeight={800}>{t}</text>
              </g>
            );
          })}
          <text x={-w / 2 + 14} y={h / 2 - 14} fontSize={7.2} fill="#b7c8dc" fontWeight={700}>{comp.label}</text>
          <circle cx={-w / 2 + 14} cy={h / 2 - 30} r={4} fill="#22c55e" filter="url(#wbGlow)" />
        </g>
      );
    case 'mcb': {
      const open = !!runtime.mcbOpen[id];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={9} fill="url(#wbDevLight)" stroke="#9fb1c4" strokeWidth={1.5} />
          <rect x={-w / 2 + 6} y={-h / 2 + 6} width={w - 12} height={20} rx={4} fill="#d7e0ea" opacity={0.35} />
          {[-24, 0, 24].map((x) => (
            <g key={x}>
              <rect x={x - 10} y={-44} width={20} height={88} rx={4} fill="#b9c5d3" opacity={0.55} />
              <circle cx={x} cy={-45} r={5} fill="#8494a6" stroke="#e2e8f0" strokeWidth={1} />
              <circle cx={x} cy={45} r={5} fill="#8494a6" stroke="#e2e8f0" strokeWidth={1} />
            </g>
          ))}
          <text x={0} y={-28} textAnchor="middle" fontSize={8} fill="#0f2a44" fontWeight={800}>{comp.label}</text>
          <rect x={-22} y={-12} width={44} height={30} rx={5} fill="#1c2c3e" stroke="#0b1520" strokeWidth={1.2} />
          <rect x={open ? -16 : 2} y={-7} width={20} height={20} rx={3} fill={open ? '#475569' : '#16a34a'} />
          <text x={0} y={30} textAnchor="middle" fontSize={8.5} fill="#0b2238" fontWeight={800}>C{comp.props.ratedA ?? 16}</text>
          <text x={0} y={42} textAnchor="middle" fontSize={6.5} fill="#2a425a" fontWeight={700}>{open ? 'OFF' : 'ON'} · 3P</text>
          <circle cx={22} cy={-h / 2 + 12} r={3.4} fill={open ? '#ef4444' : '#22c55e'} />
        </g>
      );
    }
    case 'contactor': {
      const tripped = !!runtime.contactorTripped[id];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={12} fill="url(#wbDevDark)" stroke="#50647c" strokeWidth={1.8} />
          <rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={20} rx={5} fill="#2a3b4f" stroke="#3e5268" />
          <rect x={-w / 2 + 8} y={h / 2 - 28} width={w - 16} height={20} rx={5} fill="#2a3b4f" stroke="#3e5268" />
          <text x={0} y={-h / 2 + 22} textAnchor="middle" fontSize={7} fill="#9fb4c9" fontWeight={700}>1  3  5</text>
          <text x={0} y={h / 2 - 14} textAnchor="middle" fontSize={7} fill="#9fb4c9" fontWeight={700}>2  4  6</text>
          <rect x={-w / 2 + 22} y={-38} width={w - 44} height={66} rx={8} fill="#0a141f" stroke={coilOn ? '#2dd4bf' : '#33475d'} strokeWidth={1.6} />
          <text x={0} y={-18} textAnchor="middle" fontSize={13} fill="#f1f6fb" fontWeight={800}>{comp.label}</text>
          <text x={0} y={-4} textAnchor="middle" fontSize={6.6} fill="#91a6bb" fontWeight={700}>AC CONTACTOR</text>
          <text x={0} y={10} textAnchor="middle" fontSize={8} fill={coilOn ? '#5eead4' : '#92a6bb'} fontWeight={800}>{comp.props.ratedA ?? 12} A</text>
          <text x={0} y={22} textAnchor="middle" fontSize={6.2} fill="#7d92a8">COIL {comp.props.coilV ?? 230} V ~</text>
          <circle cx={w / 2 - 18} cy={-h / 2 + 18} r={4} fill={tripped ? '#ef4444' : coilOn ? '#22c55e' : '#334155'} filter={coilOn && !tripped ? 'url(#wbGlow)' : undefined} />
          <circle cx={-w / 2 + 18} cy={-h / 2 + 18} r={3} fill="#64748b" />
          <rect x={-w / 2 + 12} y={42} width={w - 24} height={14} rx={4} fill="#172536" stroke="#33475d" />
          <text x={0} y={52} textAnchor="middle" fontSize={6.2} fill={coilOn ? '#6ee7b7' : '#7e93a8'} fontWeight={700}>{tripped ? 'TRIPPED' : coilOn ? 'ENERGISED · CLOSED' : 'OPEN · READY'}</text>
        </g>
      );
    }
    case 'overload': {
      const tripped = !!runtime.overloadTripped[id];
      const set = comp.props.overloadSet ?? 8;
      const frac = comp.props.overloadMin != null && comp.props.overloadMax != null
        ? Math.max(0, Math.min(1, (set - comp.props.overloadMin) / (comp.props.overloadMax - comp.props.overloadMin)))
        : 0.8;
      return (
        <g filter="url(#wbShadow)">
          <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={8} fill="url(#wbDevLight)" stroke="#a7b6c6" strokeWidth={1.5} />
          <rect x={-w / 2 + 8} y={-h / 2 + 8} width={w - 16} height={26} rx={4} fill="#dbe4ee" opacity={0.4} />
          <text x={0} y={-h / 2 + 22} textAnchor="middle" fontSize={7.4} fill="#17314a" fontWeight={800}>{comp.label}</text>
          <text x={0} y={-h / 2 + 34} textAnchor="middle" fontSize={6.2} fill="#37526b" fontWeight={700}>THERMAL OVERLOAD RELAY</text>
          <circle cx={-10} cy={8} r={20} fill="#1a2a3b" stroke={tripped ? '#ef4444' : '#5b7088'} strokeWidth={2} />
          <line x1={-10} y1={8} x2={-10 + Math.cos(frac * Math.PI * 1.5 - Math.PI * 0.75) * 13} y2={8 + Math.sin(frac * Math.PI * 1.5 - Math.PI * 0.75) * 13} stroke={tripped ? '#fca5a5' : '#fbbf24'} strokeWidth={2} strokeLinecap="round" />
          <circle cx={-10} cy={8} r={3} fill="#e2e8f0" />
          <text x={-10} y={39} textAnchor="middle" fontSize={9} fill="#0b2238" fontWeight={800}>{set.toFixed(1)} A</text>
          <rect x={20} y={-2} width={19} height={22} rx={4} fill={tripped ? '#ef4444' : '#2563eb'} />
          <text x={29.5} y={12} textAnchor="middle" fontSize={6.2} fill="#ffffff" fontWeight={800}>R</text>
          <circle cx={29.5} cy={32} r={3.5} fill={tripped ? '#ef4444' : '#22c55e'} />
          <text x={0} y={h / 2 - 10} textAnchor="middle" fontSize={6} fill={tripped ? '#b91c1c' : '#2a425a'} fontWeight={700}>{tripped ? 'TRIPPED · 95–96 OPEN' : '95–96 NC'}</text>
        </g>
      );
    }
    case 'pushbutton': {
      const col = PUSH_COLORS[comp.variant] ?? PUSH_COLORS.start;
      return (
        <g filter="url(#wbShadow)">
          <circle cx={0} cy={0} r={40} fill="url(#wbDevLight)" stroke="#a9b8c8" strokeWidth={1.5} />
          <circle cx={0} cy={0} r={32} fill="#1d2c3e" stroke="#0a111b" strokeWidth={2} />
          <circle cx={0} cy={pressed ? 3 : 0} r={26} fill={col.b} filter={pressed ? 'url(#wbGlow)' : undefined} />
          <circle cx={0} cy={pressed ? 3 : 0} r={25} fill={col.a} opacity={0.9} />
          <ellipse cx={-7} cy={pressed ? -5 : -8} rx={10} ry={7} fill="#ffffff" opacity={0.24} />
          <circle cx={0} cy={0} r={27} fill="none" stroke={col.c} strokeWidth={1} opacity={0.5} />
          <text x={0} y={4} textAnchor="middle" fontSize={7.2} fill="#07130c" fontWeight={900}>{comp.variant === 'start' ? 'START' : comp.variant === 'stop' ? 'STOP' : 'E-STOP'}</text>
          <text x={0} y={57} textAnchor="middle" fontSize={8.6} fill="#e3edf7" fontWeight={800}>{comp.label}</text>
        </g>
      );
    }
    case 'lamp': {
      const c = LAMP_COLORS[comp.variant] ?? '#22c55e';
      return (
        <g filter="url(#wbShadow)">
          <circle cx={0} cy={-6} r={35} fill="url(#wbMetal)" stroke="#64748b" strokeWidth={1.4} />
          <circle cx={0} cy={-6} r={27} fill={lampOn ? c : '#1a2836'} stroke={lampOn ? c : '#4d6178'} strokeWidth={2.4} filter={lampOn ? 'url(#wbGlow)' : undefined} />
          {lampOn && <circle cx={0} cy={-6} r={27} fill={c} opacity={0.55} filter="url(#wbGlowSoft)" />}
          <ellipse cx={-8} cy={-16} rx={9} ry={6} fill="#ffffff" opacity={lampOn ? 0.5 : 0.16} />
          {[0, 90, 180, 270].map((a) => (
            <line key={a} x1={0} y1={-35} x2={0} y2={-31} stroke="#aebdcd" strokeWidth={1.6} transform={`rotate(${a + 45} 0 -6)`} />
          ))}
          <text x={0} y={46} textAnchor="middle" fontSize={8.6} fill="#e3edf7" fontWeight={800}>{comp.label}</text>
        </g>
      );
    }
    case 'motor': {
      const on = !!motor?.on;
      return (
        <g filter="url(#wbShadow)">
          <rect x={-46} y={h / 2 - 18} width={92} height={14} rx={4} fill="#233447" stroke="#3f5670" />
          <circle cx={0} cy={0} r={55} fill="url(#wbMetalDark)" stroke="#6c8097" strokeWidth={2} />
          {Array.from({ length: 20 }).map((_, i) => (
            <line key={i} x1={0} y1={-55} x2={0} y2={-62} stroke="#7e93a9" strokeWidth={2.2} strokeLinecap="round" transform={`rotate(${i * 18})`} />
          ))}
          <circle cx={0} cy={0} r={45} fill="#132131" stroke="#2e4258" strokeWidth={2} />
          <g style={{ animation: on ? 'wbSpin 1.1s linear infinite' : 'none', transformOrigin: 'center', transformBox: 'fill-box' }}>
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <path key={a} d="M 0 0 C 10 -12, 12 -28, 3 -36 C 14 -28, 22 -12, 12 0 Z" fill={on ? '#5eead4' : '#52677e'} opacity={on ? 0.88 : 0.65} transform={`rotate(${a})`} />
            ))}
            <circle cx={0} cy={0} r={11} fill="#9fb2c5" stroke="#dbe5ef" strokeWidth={1.5} />
            <circle cx={0} cy={0} r={4} fill="#34495e" />
          </g>
          <circle cx={w / 2 - 20} cy={-h / 2 + 20} r={4} fill={on ? '#22c55e' : '#334155'} filter={on ? 'url(#wbGlow)' : undefined} />
          <text x={0} y={h / 2 + 12} textAnchor="middle" fontSize={9} fill="#e6eff8" fontWeight={800}>{comp.label}</text>
          <text x={0} y={h / 2 + 25} textAnchor="middle" fontSize={7.4} fill={on ? '#6ee7b7' : '#7f93a8'}>{on ? `${Math.round(motor?.rpm ?? 0)} rpm · ${(motor?.current ?? 0).toFixed(1)} A` : '3~ INDUCTION MOTOR'}</text>
        </g>
      );
    }
    case 'fuse': {
      const blown = !!runtime.fusesBlown[id];
      return (
        <g filter="url(#wbShadow)">
          <rect x={-20} y={-42} width={40} height={84} rx={6} fill="url(#wbDevDark)" stroke="#536980" strokeWidth={1.5} />
          <rect x={-9} y={-28} width={18} height={56} rx={8} fill={blown ? '#3a1b1b' : '#dbe9f4'} opacity={0.85} />
          <line x1={0} y1={-22} x2={0} y2={blown ? -3 : 22} stroke={blown ? '#ef4444' : '#8a5a22'} strokeWidth={2} />
          {blown && <line x1={-6} y1={-2} x2={6} y2={10} stroke="#f87171" strokeWidth={2} />}
          <text x={0} y={53} textAnchor="middle" fontSize={8.4} fill="#e3edf7" fontWeight={800}>{comp.label}</text>
        </g>
      );
    }
    default:
      return <InstrumentArt comp={comp} solved={solved} wiring />;
  }
}

/* --------------------------------- canvas --------------------------------- */

export function WorkbenchCanvas({
  project, runtime, solved, view, editing, selected, selectedWire, wireColor, wireStart, hoverWorld, hoverTerm, probes, gridOn, zoom, pan, viewW, viewH, svgRef, wireDropTerm,
  onCompPointerDown, onTermPointerDown, onWirePointerDown, onWireGripPointerDown, onWireEndPointerDown, onTermHover, onBgPointerDown, onBgPointerMove, onBgPointerUp, onWheel,
}: Props) {
  const artMode = view === 'schematic' ? 'schematic' : 'wiring';
  const sch = view === 'schematic';
  // Idle schematics stay grey like a drawing; wires colour in once the circuit is energised.
  const circuitActive = Object.values(solved.motors).some((m) => m.on) || Object.values(solved.coils).some(Boolean) || Object.values(solved.lamps).some(Boolean);
  const termPos = (compId: string, term: string) => termPosFor(project, compId, term, view);
  const sorted = selected ? [...project.components].sort((a, b) => (a.id === selected ? 1 : 0) - (b.id === selected ? 1 : 0)) : project.components;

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
        <pattern id="wbGrid" width="20" height="20" patternUnits="userSpaceOnUse">
          <path d="M 20 0 L 0 0 0 20" fill="none" stroke="#ffffff" strokeOpacity="0.055" strokeWidth="1" />
        </pattern>
        <pattern id="wbGridBig" width="100" height="100" patternUnits="userSpaceOnUse">
          <rect width="100" height="100" fill="url(#wbGrid)" />
          <path d="M 100 0 L 0 0 0 100" fill="none" stroke="#ffffff" strokeOpacity="0.1" strokeWidth="1.2" />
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

      {view !== 'ar' && <rect x={-600} y={-600} width={2600} height={2400} fill={view === 'schematic' ? '#1b1d20' : '#121a22'} />}
      {gridOn && <rect x={-600} y={-600} width={2600} height={2400} fill={view === 'ar' ? 'rgba(7,17,29,.18)' : 'url(#wbGridBig)'} />}
      {view === 'ar' && <rect x={-600} y={-600} width={2600} height={2400} fill="rgba(5,12,20,.42)" />}

      {project.note && view !== 'ar' && (
        <g pointerEvents="none">
          <text x={28} y={30} fontSize={15} fill="#f3f4f6" fontWeight={800} letterSpacing="0.01em">{project.name}</text>
          <text x={28} y={48} fontSize={10} fill="#b7bec7" fontWeight={500}>{project.note.length > 104 ? `${project.note.slice(0, 101)}…` : project.note}</text>
        </g>
      )}

      <g transform={`translate(${pan.x} ${pan.y}) scale(${zoom})`}>
        {view === 'ar' && (
          <g opacity={0.5}>
            <path d="M -200 330 L 520 250 L 1420 330 L 700 430 Z" fill="rgba(53,86,120,.25)" stroke="#4c7195" strokeWidth={1} />
            <path d="M 700 430 L 1420 330 L 1420 360 L 700 465 Z" fill="#0b1521" stroke="#2b4460" strokeWidth={1} />
          </g>
        )}
        {artMode === 'wiring' && (
          <g opacity={0.96}>
            <rect x={-50} y={108} width={1300} height={224} rx={6} fill="url(#wbRail)" stroke="#d2dae2" strokeOpacity={0.4} strokeWidth={1.5} />
            {Array.from({ length: 42 }).map((_, i) => (
              <g key={i}>
                <rect x={-26 + i * 31} y={148} width={16} height={68} rx={8} fill="#0a131d" opacity={0.55} />
                <rect x={-26 + i * 31} y={232} width={16} height={68} rx={8} fill="#0a131d" opacity={0.55} />
              </g>
            ))}
            <text x={10} y={350} fontSize={8} fill="#dbe5ef" opacity={0.6} fontWeight={700} letterSpacing="0.12em">DIN RAIL · 35 mm</text>
            <text x={850} y={665} textAnchor="middle" fontSize={8} fill="#dbe5ef" opacity={0.55} fontWeight={700} letterSpacing="0.12em">MACHINE FRONT · MOTOR</text>
          </g>
        )}

        {project.machine && artMode === 'schematic' && (
          <MachineArt kind={project.machine} active={!!Object.values(solved.motors).some((m) => m.on) || Object.values(solved.coils).some(Boolean)} solved={solved} />
        )}

        {/* wires under devices */}
        {project.wires.map((wire) => {
          const a = termPos(wire.from.comp, wire.from.term);
          const b = termPos(wire.to.comp, wire.to.term);
          if (!a || !b) return null;
          const geo = wireGeometry(a, b, wire.bend ?? 0);
          const rawState = netState(solved, wire.from.comp, wire.from.term);
          const state = view === 'schematic' && !circuitActive ? 'off' : rawState;
          const col = WIRE_COLORS[wire.color];
          const isSelected = selectedWire === wire.id;
          // Schematic draws in the classroom style: grey idle, red phase, blue neutral.
          const lineStroke = view === 'schematic'
            ? (state === 'live' ? '#ef5350' : state === 'neutral' ? '#3b82f6' : wire.color === 'pe' ? '#4ade80' : '#aab1b8')
            : col.stroke;
          return (
            <g key={wire.id}>
              <path d={geo.d} fill="none" stroke="#111316" strokeWidth={view === 'schematic' ? 5.6 : 8} strokeLinecap="round" opacity={0.7} />
              <path d={geo.d} fill="none" stroke={lineStroke} strokeWidth={view === 'schematic' ? 2.7 : 4.4} strokeLinecap="round" />
              {wire.color === 'pe' && view !== 'schematic' && <path d={geo.d} fill="none" stroke="#facc15" strokeWidth={1.6} strokeDasharray="7 7" strokeLinecap="butt" />}
              {state !== 'off' && (
                <>
                  <path d={geo.d} fill="none" stroke={rawState === 'live' ? '#ef5350' : '#3b82f6'} strokeWidth={view === 'schematic' ? 7 : 10} strokeLinecap="round" opacity={0.18} filter="url(#wbGlow)" />
                  <path d={geo.d} fill="none" stroke="#ffffff" strokeWidth={1.6} strokeLinecap="round" opacity={0.8} strokeDasharray="2 18" className="wb-current-dash" />
                </>
              )}
              {isSelected && <path d={geo.d} fill="none" stroke="#5eead4" strokeWidth={10} strokeLinecap="round" opacity={0.3} />}
              <path
                d={geo.d}
                fill="none"
                stroke="transparent"
                strokeWidth={18}
                style={{ cursor: editing ? 'pointer' : 'default', pointerEvents: view === 'ar' ? 'none' : 'stroke' }}
                onPointerDown={(e) => onWirePointerDown(e, wire.id)}
              />
              {view === 'wiring' && (
                <g transform={`translate(${geo.mid.x} ${geo.mid.y})`} pointerEvents="none">
                  <rect x={-13} y={-7.5} width={26} height={13} rx={3.5} fill="#1b1d20" stroke={col.stroke} strokeOpacity={0.75} strokeWidth={0.8} />
                  <text x={0} y={2.6} textAnchor="middle" fontSize={7} fill="#cdd3da" fontWeight={700} fontFamily="var(--mono)">W{wire.number}</text>
                </g>
              )}
            </g>
          );
        })}

        {/* live wire being drawn */}
        {wireStart && (() => {
          const a = termPos(wireStart.comp, wireStart.term);
          if (!a) return null;
          const b = hoverTerm ? termPos(hoverTerm.comp, hoverTerm.term) : null;
          const end = b ?? (hoverWorld ? { x: hoverWorld.x, y: hoverWorld.y, ox: undefined, oy: undefined } : null);
          if (!end) return null;
          const d = wireGeometry(a, end, 0).d;
          return (
            <g pointerEvents="none">
              <path d={d} fill="none" stroke={WIRE_COLORS[wireColor].stroke} strokeWidth={4} strokeLinecap="round" strokeDasharray="8 7" opacity={0.95} />
              <circle cx={end.x} cy={end.y} r={5} fill={b ? '#5eead4' : WIRE_COLORS[wireColor].stroke} opacity={0.9} />
            </g>
          );
        })()}

        {/* detached line-art parts: contactor coil / auxiliary contacts, overload 95–96 */}
        {sch && project.components.map((comp) => (
          <RemoteSchArt key={`remote-${comp.id}`} project={project} comp={comp} solved={solved} runtime={runtime} />
        ))}

        {/* components */}
        {sorted.map((comp) => {
          const spec = BOX_SPEC[comp.kit];
          const isSelected = selected === comp.id;
          return (
            <g key={comp.id} transform={`translate(${comp.x} ${comp.y}) rotate(${comp.rotation})`}>
              {isSelected && (
                <rect x={-spec.w / 2 - 12} y={-spec.h / 2 - 14} width={spec.w + 24} height={spec.h + 28} rx={12} fill="rgba(45,212,191,.05)" stroke="#2dd4bf" strokeWidth={1.6} strokeDasharray="7 5" />
              )}
              <g
                data-comp={comp.id}
                style={{ cursor: editing ? 'grab' : comp.kit === 'pushbutton' ? 'pointer' : 'default' }}
                onPointerDown={(e) => onCompPointerDown(e, comp.id)}
              >
                {artMode === 'schematic'
                  ? <SchematicLineArt comp={comp} solved={solved} runtime={runtime} project={project} />
                  : <WiringArt comp={comp} solved={solved} runtime={runtime} />}
              </g>
            </g>
          );
        })}

        {/* terminals (upright labels, clickable) */}
        {project.components.map((comp) => {
          const list: { term: string; label: string; x: number; y: number; ox: number; oy: number; hidden?: boolean }[] = sch
            ? schTerms(project, comp)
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
              const lx = local.ox !== 0 ? pos.x + local.ox * 12 : pos.x + 6;
              const ly = local.oy !== 0 ? pos.y + local.oy * 11 + (local.oy < 0 ? -2 : 1) : pos.y + (local.ox < 0 ? 3 : 3);
              const anchor = local.ox < 0 ? 'end' : 'start';
              return (
                <g key={termKey(comp.id, local.term)}>
                  {remoteSup && local.term === 'PE' && (
                    <g pointerEvents="none">
                      <line x1={pos.x} y1={pos.y} x2={pos.x} y2={pos.y + 9} stroke={SL.green} strokeWidth={2} />
                      <line x1={pos.x - 10} y1={pos.y + 9} x2={pos.x + 10} y2={pos.y + 9} stroke={SL.stroke} strokeWidth={2} />
                      <line x1={pos.x - 6} y1={pos.y + 13} x2={pos.x + 6} y2={pos.y + 13} stroke={SL.stroke} strokeWidth={2} />
                      <line x1={pos.x - 3} y1={pos.y + 17} x2={pos.x + 3} y2={pos.y + 17} stroke={SL.stroke} strokeWidth={2} />
                      <text x={pos.x + 14} y={pos.y + 12} fontSize={10} fill={SL.green} fontWeight={800}>PE</text>
                    </g>
                  )}
                  {remoteSup && (local.term === 'L1' || local.term === 'N') && (
                    <g pointerEvents="none">
                      <circle cx={pos.x} cy={pos.y} r={13} fill="#1b1d20" stroke={SL.stroke} strokeWidth={2.2} />
                      <text x={pos.x} y={pos.y + 3.5} textAnchor="middle" fontSize={10.2} fill={SL.stroke} fontWeight={800}>{local.term}</text>
                      <text x={pos.x + 19} y={pos.y + 12} fontSize={9.4} fill={SL.green} fontWeight={800}>{local.term}</text>
                    </g>
                  )}
                  {remoteSup && (local.term === 'L2' || local.term === 'L3') && (
                    <text x={pos.x} y={pos.y - 9} textAnchor="middle" fontSize={9.4} fill={SL.green} fontWeight={800} pointerEvents="none">{local.term}</text>
                  )}
                  {!remoteSup && (
                    <circle cx={pos.x} cy={pos.y} r={3.7} fill={st === 'off' ? '#d7dbe0' : fill} stroke="#1b1d20" strokeWidth={1.2} pointerEvents="none" />
                  )}
                  {!remoteSup && (
                    <text x={lx} y={ly} textAnchor={anchor} fontSize={7.2} fill="#9aa2ab" fontWeight={700} pointerEvents="none">{local.label}</text>
                  )}
                  {(isHover || isStart) && <circle cx={pos.x} cy={pos.y} r={12} fill="none" stroke="#5eead4" strokeWidth={1.8} pointerEvents="none" />}
                  {probeIdx >= 0 && <circle cx={pos.x} cy={pos.y} r={13} fill="none" stroke={probeIdx === 0 ? '#f87171' : '#f1f5f9'} strokeWidth={2.6} pointerEvents="none" />}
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
            const lx = pos.x + local.ox * 15;
            const ly = pos.y + local.oy * 15 + (local.oy === 0 ? 2.6 : 0);
            const anchor = local.ox > 0 ? 'start' : local.ox < 0 ? 'end' : 'middle';
            return (
              <g key={termKey(comp.id, local.term)}>
                {st !== 'off' && <circle cx={pos.x} cy={pos.y} r={8.5} fill={fill} opacity={0.22} />}
                <circle cx={pos.x} cy={pos.y} r={5} fill="#0a1522" stroke={fill} strokeWidth={2} pointerEvents="none" />
                {(isHover || isStart) && <circle cx={pos.x} cy={pos.y} r={10} fill="none" stroke="#5eead4" strokeWidth={1.8} pointerEvents="none" />}
                {probeIdx >= 0 && <circle cx={pos.x} cy={pos.y} r={11} fill="none" stroke={probeIdx === 0 ? '#f87171' : '#f1f5f9'} strokeWidth={2.6} pointerEvents="none" />}
                {view !== 'ar' && (
                  <text x={lx} y={ly} textAnchor={anchor} fontSize={7.2} fill={st === 'live' ? '#fde68a' : '#a9bbcf'} fontWeight={700} pointerEvents="none" fontFamily="var(--mono)">{local.label}</text>
                )}
                <circle
                  cx={pos.x}
                  cy={pos.y}
                  r={13}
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
          const wire = project.wires.find((w) => w.id === selectedWire);
          if (!wire) return null;
          const a = termPos(wire.from.comp, wire.from.term);
          const b = termPos(wire.to.comp, wire.to.term);
          if (!a || !b) return null;
          const geo = wireGeometry(a, b, wire.bend ?? 0);
          const drop = wireDropTerm ? termPos(wireDropTerm.comp, wireDropTerm.term) : null;
          return (
            <g>
              <circle cx={geo.mid.x} cy={geo.mid.y} r={9.5} fill="#5eead4" stroke="#0b1a1c" strokeWidth={2.4} style={{ cursor: 'grab' }} onPointerDown={(e) => onWireGripPointerDown(e, wire.id)} />
              <circle cx={a.x} cy={a.y} r={7.5} fill="#11161b" stroke="#5eead4" strokeWidth={2.4} style={{ cursor: 'crosshair' }} onPointerDown={(e) => onWireEndPointerDown(e, wire.id, 'from')} />
              <circle cx={b.x} cy={b.y} r={7.5} fill="#11161b" stroke="#5eead4" strokeWidth={2.4} style={{ cursor: 'crosshair' }} onPointerDown={(e) => onWireEndPointerDown(e, wire.id, 'to')} />
              {drop && <circle cx={drop.x} cy={drop.y} r={14} fill="none" stroke="#5eead4" strokeWidth={2.6} className="wb-drop-ring" />}
            </g>
          );
        })()}
      </g>
    </svg>
  );
}

export { terminalPos, termKey };

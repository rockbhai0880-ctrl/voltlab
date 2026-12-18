import type { CSSProperties, ReactNode } from 'react';

export type WireKind = 'power' | 'control' | 'neutral' | 'dc' | 'pe' | 'signal' | 'muted';

const WIRE: Record<WireKind, { base: string; live: string }> = {
  power: { base: '#27476b', live: '#5aa9ff' },
  control: { base: '#5e2b35', live: '#ff7b8a' },
  neutral: { base: '#27476b', live: '#60a5fa' },
  dc: { base: '#6b3b2a', live: '#fdba74' },
  pe: { base: '#3d6138', live: '#a3e635' },
  signal: { base: '#1e5652', live: '#2dd4bf' },
  muted: { base: '#2c3a4d', live: '#94a3b8' },
};

export const LIVE = {
  blue: '#5aa9ff',
  red: '#ff7b8a',
  green: '#34d399',
  amber: '#fbbf24',
  orange: '#fb923c',
  teal: '#2dd4bf',
  pink: '#f472b6',
  txt: '#dbe6f2',
  dim: '#7f92a8',
  term: '#9fb7d1',
};

export interface TProps {
  x: number;
  y: number;
  children: ReactNode;
  size?: number;
  fill?: string;
  anchor?: 'start' | 'middle' | 'end';
  weight?: number;
  opacity?: number;
  rotate?: number;
  spacing?: number;
  style?: CSSProperties;
}

export function T({ x, y, children, size = 11, fill = LIVE.dim, anchor = 'start', weight = 500, opacity = 1, rotate, spacing, style }: TProps) {
  return (
    <text
      x={x}
      y={y}
      fontSize={size}
      fill={fill}
      textAnchor={anchor}
      fontWeight={weight}
      opacity={opacity}
      letterSpacing={spacing}
      transform={rotate ? `rotate(${rotate} ${x} ${y})` : undefined}
      style={{ fontFamily: "'JetBrains Mono Variable', ui-monospace, monospace", ...style }}
    >
      {children}
    </text>
  );
}

export function CanvasDefs() {
  return (
    <defs>
      <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#8fb4df" strokeOpacity="0.055" strokeWidth="1" />
      </pattern>
      <pattern id="gridBig" width="120" height="120" patternUnits="userSpaceOnUse">
        <rect width="120" height="120" fill="url(#grid)" />
        <path d="M 120 0 L 0 0 0 120" fill="none" stroke="#8fb4df" strokeOpacity="0.085" strokeWidth="1" />
      </pattern>
      <filter id="glow" x="-80%" y="-80%" width="260%" height="260%">
        <feGaussianBlur stdDeviation="3.2" result="blur" />
        <feMerge>
          <feMergeNode in="blur" />
          <feMergeNode in="SourceGraphic" />
        </feMerge>
      </filter>
      <linearGradient id="railMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#b7c2cf" />
        <stop offset="0.22" stopColor="#6c7a8a" />
        <stop offset="0.55" stopColor="#3c4858" />
        <stop offset="1" stopColor="#222c3a" />
      </linearGradient>
      <linearGradient id="deviceBody" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#33445a" />
        <stop offset="0.5" stopColor="#202d3e" />
        <stop offset="1" stopColor="#131d2a" />
      </linearGradient>
      <linearGradient id="deviceWarm" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#e98b43" />
        <stop offset="1" stopColor="#b45520" />
      </linearGradient>
    </defs>
  );
}

export function Board({ children, viewBox = '0 0 1040 560' }: { children: ReactNode; viewBox?: string }) {
  return (
    <svg viewBox={viewBox} className="diagram-svg" role="img" aria-label="Interactive electrical diagram" preserveAspectRatio="xMidYMid meet">
      <CanvasDefs />
      <rect x="0" y="0" width="100%" height="100%" fill="url(#gridBig)" />
      {children}
    </svg>
  );
}

export function Wire({
  d,
  live = false,
  kind = 'power',
  width = 3,
  flow = true,
}: {
  d: string;
  live?: boolean;
  kind?: WireKind;
  width?: number;
  flow?: boolean;
}) {
  const c = WIRE[kind];
  return (
    <g>
      <path d={d} fill="none" stroke={live ? c.live : c.base} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
      {live && flow && kind !== 'pe' && (
        <path
          d={d}
          fill="none"
          stroke="#ffffff"
          strokeOpacity="0.82"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          className="flow-line"
        />
      )}
      {live && kind !== 'pe' && (
        <path d={d} fill="none" stroke={c.live} strokeOpacity="0.35" strokeWidth={width + 5} strokeLinecap="round" filter="url(#glow)" />
      )}
    </g>
  );
}

export function Junction({ x, y, live = false, kind = 'control' }: { x: number; y: number; live?: boolean; kind?: WireKind }) {
  const c = WIRE[kind];
  return <circle cx={x} cy={y} r={3.6} fill={live ? c.live : '#73859b'} stroke="#08111c" strokeWidth={1.2} />;
}

export function TerminalDot({
  x,
  y,
  live = false,
  active = false,
  kind = 'control',
  r = 4.2,
}: {
  x: number;
  y: number;
  live?: boolean;
  active?: boolean;
  kind?: WireKind;
  r?: number;
}) {
  const c = WIRE[kind];
  return <circle cx={x} cy={y} r={r} fill="#08111c" stroke={live || active ? c.live : '#8296ad'} strokeWidth={2} />;
}

function contactStroke(active: boolean, kind: WireKind) {
  if (active) return kind === 'power' || kind === 'neutral' ? '#93c9ff' : kind === 'dc' ? '#fed7aa' : '#ff9da9';
  return '#8b9bb0';
}

export function ContactV({
  x,
  y,
  type = 'no',
  closed = false,
  active = false,
  kind = 'control',
}: {
  x: number;
  y: number;
  type?: 'no' | 'nc';
  closed?: boolean;
  active?: boolean;
  kind?: WireKind;
}) {
  const stroke = contactStroke(active, kind);
  const blade = closed ? `M ${x} ${y + 10} L ${x} ${y + 35}` : `M ${x} ${y + 10} L ${x + 13} ${y + 34}`;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 10} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <line x1={x} y1={y + 35} x2={x} y2={y + 48} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <path d={blade} stroke={stroke} strokeWidth={3} strokeLinecap="round" fill="none" filter={active ? 'url(#glow)' : undefined} />
      {type === 'nc' && <line x1={x - 7} y1={y + 31} x2={x + 7} y2={y + 31} stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />}
      <TerminalDot x={x} y={y} active={active} kind={kind} />
      <TerminalDot x={x} y={y + 48} active={active} kind={kind} />
    </g>
  );
}

export function PushButtonV({
  x,
  y,
  type = 'no',
  closed = false,
  active = false,
  kind = 'control',
}: {
  x: number;
  y: number;
  type?: 'no' | 'nc';
  closed?: boolean;
  active?: boolean;
  kind?: WireKind;
}) {
  const stroke = contactStroke(active, kind);
  return (
    <g>
      <ContactV x={x} y={y} type={type} closed={closed} active={active} kind={kind} />
      <line x1={x - 5} y1={y + 23} x2={x - 21} y2={y + 23} stroke={stroke} strokeWidth={2} strokeDasharray="3 3" />
      <line x1={x - 21} y1={y + 13} x2={x - 21} y2={y + 33} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <line x1={x + 9} y1={y + 41} x2={x + 21} y2={y + 41} stroke={stroke} strokeWidth={2} strokeDasharray="3 3" />
      <line x1={x + 21} y1={y + 33} x2={x + 21} y2={y + 49} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

export function ContactH({
  x,
  y,
  type = 'no',
  closed = false,
  active = false,
  kind = 'control',
  w = 58,
}: {
  x: number;
  y: number;
  type?: 'no' | 'nc';
  closed?: boolean;
  active?: boolean;
  kind?: WireKind;
  w?: number;
}) {
  const stroke = contactStroke(active, kind);
  const right = x + w - 12;
  const blade = closed ? `M ${x + 12} ${y} L ${right} ${y}` : `M ${x + 12} ${y} L ${right} ${y - 13}`;
  return (
    <g>
      <line x1={x} y1={y} x2={x + 12} y2={y} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <line x1={right} y1={y} x2={x + w} y2={y} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
      <path d={blade} stroke={stroke} strokeWidth={3} strokeLinecap="round" fill="none" filter={active ? 'url(#glow)' : undefined} />
      {type === 'nc' && <line x1={right - 3} y1={y - 6} x2={right - 3} y2={y + 6} stroke={stroke} strokeWidth={2.4} strokeLinecap="round" />}
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.6} />
      <TerminalDot x={x + w} y={y} active={active} kind={kind} r={3.6} />
    </g>
  );
}

export function PushButtonH({
  x,
  y,
  type = 'no',
  closed = false,
  active = false,
  kind = 'control',
  w = 58,
}: {
  x: number;
  y: number;
  type?: 'no' | 'nc';
  closed?: boolean;
  active?: boolean;
  kind?: WireKind;
  w?: number;
}) {
  const stroke = contactStroke(active, kind);
  const mid = x + w / 2;
  return (
    <g>
      <ContactH x={x} y={y} type={type} closed={closed} active={active} kind={kind} w={w} />
      <line x1={mid} y1={y - 8} x2={mid} y2={y - 20} stroke={stroke} strokeWidth={2} strokeDasharray="3 3" />
      <line x1={mid - 10} y1={y - 21} x2={mid + 10} y2={y - 21} stroke={stroke} strokeWidth={3} strokeLinecap="round" />
    </g>
  );
}

export function CoilV({
  x,
  y,
  label,
  active = false,
  kind = 'control',
  h = 28,
  w = 54,
}: {
  x: number;
  y: number;
  label: string;
  active?: boolean;
  kind?: WireKind;
  h?: number;
  w?: number;
}) {
  const stroke = active ? '#fbbf24' : '#9fb2c8';
  const top = y + 12;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={top} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <line x1={x} y1={top + h} x2={x} y2={top + h + 12} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <rect
        x={x - w / 2}
        y={top}
        width={w}
        height={h}
        rx={4}
        fill={active ? 'rgba(251, 191, 36, 0.2)' : '#101a27'}
        stroke={stroke}
        strokeWidth={2.4}
        filter={active ? 'url(#glow)' : undefined}
      />
      <T x={x} y={top + h / 2 + 4} size={10.5} fill={active ? '#fff5d6' : '#d7e2ef'} anchor="middle" weight={700}>
        {label}
      </T>
      <TerminalDot x={x} y={y} active={active} kind={kind} />
      <TerminalDot x={x} y={top + h + 12} active={active} kind={kind} />
    </g>
  );
}

export function CoilH({
  x,
  y,
  label,
  active = false,
  kind = 'control',
  w = 66,
}: {
  x: number;
  y: number;
  label: string;
  active?: boolean;
  kind?: WireKind;
  w?: number;
}) {
  const stroke = active ? '#fbbf24' : '#9fb2c8';
  return (
    <g>
      <line x1={x} y1={y} x2={x + 9} y2={y} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <line x1={x + w - 9} y1={y} x2={x + w} y2={y} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <rect
        x={x + 9}
        y={y - 14}
        width={w - 18}
        height={28}
        rx={4}
        fill={active ? 'rgba(251, 191, 36, 0.2)' : '#101a27'}
        stroke={stroke}
        strokeWidth={2.4}
        filter={active ? 'url(#glow)' : undefined}
      />
      <T x={x + w / 2} y={y + 4} size={10.5} fill={active ? '#fff5d6' : '#d7e2ef'} anchor="middle" weight={700}>
        {label}
      </T>
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.6} />
      <TerminalDot x={x + w} y={y} active={active} kind={kind} r={3.6} />
    </g>
  );
}

export function TimerCoilH({
  x,
  y,
  label,
  active = false,
}: {
  x: number;
  y: number;
  label: string;
  active?: boolean;
}) {
  return (
    <g>
      <CoilH x={x} y={y} label={label} active={active} w={74} />
      <circle cx={x + 56} cy={y - 10} r={7} fill={active ? '#fbbf24' : '#101a27'} stroke={active ? '#fff5d6' : '#9fb2c8'} strokeWidth={1.5} />
      <path d={`M ${x + 56} ${y - 14} V ${y - 10} H ${x + 59.5}`} stroke={active ? '#101a27' : '#9fb2c8'} strokeWidth={1.4} fill="none" />
    </g>
  );
}

export function FuseV({ x, y, active = false, kind = 'control' }: { x: number; y: number; active?: boolean; kind?: WireKind }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 9} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <line x1={x} y1={y + 35} x2={x} y2={y + 44} stroke={active ? '#fbbf24' : '#7d8fa6'} strokeWidth={3} />
      <rect
        x={x - 5.5}
        y={y + 9}
        width={11}
        height={26}
        rx={2}
        fill={active ? 'rgba(251,191,36,.18)' : '#101a27'}
        stroke={active ? '#fbbf24' : '#9fb2c8'}
        strokeWidth={2.2}
      />
      <line x1={x - 5.5} y1={y + 22} x2={x + 5.5} y2={y + 22} stroke={active ? '#fbbf24' : '#9fb2c8'} strokeWidth={1.4} opacity={0.6} />
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.6} />
      <TerminalDot x={x} y={y + 44} active={active} kind={kind} r={3.6} />
    </g>
  );
}

export function FuseH({ x, y, active = false, kind = 'control' }: { x: number; y: number; active?: boolean; kind?: WireKind }) {
  return (
    <g>
      <line x1={x} y1={y} x2={x + 10} y2={y} stroke="#7d8fa6" strokeWidth={3} />
      <line x1={x + 34} y1={y} x2={x + 44} y2={y} stroke="#7d8fa6" strokeWidth={3} />
      <rect x={x + 10} y={y - 6} width={24} height={12} rx={2} fill={active ? 'rgba(251,191,36,.18)' : '#101a27'} stroke={active ? '#fbbf24' : '#9fb2c8'} strokeWidth={2.2} />
      <line x1={x + 22} y1={y - 6} x2={x + 22} y2={y + 6} stroke={active ? '#fbbf24' : '#9fb2c8'} strokeWidth={1.3} opacity={0.55} />
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.6} />
      <TerminalDot x={x + 44} y={y} active={active} kind={kind} r={3.6} />
    </g>
  );
}

export function LampV({
  x,
  y,
  active = false,
  color = '#f87171',
  kind = 'control',
}: {
  x: number;
  y: number;
  active?: boolean;
  color?: string;
  kind?: WireKind;
}) {
  const cy = y + 28;
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={cy - 15} stroke={active ? color : '#7d8fa6'} strokeWidth={3} />
      <line x1={x} y1={cy + 15} x2={x} y2={cy + 43} stroke={active ? color : '#7d8fa6'} strokeWidth={3} />
      <circle
        cx={x}
        cy={cy}
        r={15}
        fill={active ? color : '#101a27'}
        fillOpacity={active ? 0.28 : 1}
        stroke={active ? color : '#9fb2c8'}
        strokeWidth={2.4}
        filter={active ? 'url(#glow)' : undefined}
      />
      <path d={`M ${x - 10} ${cy - 10} L ${x + 10} ${cy + 10} M ${x + 10} ${cy - 10} L ${x - 10} ${cy + 10}`} stroke={active ? '#ffffff' : '#9fb2c8'} strokeWidth={1.8} opacity={active ? 0.95 : 0.6} />
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.8} />
      <TerminalDot x={x} y={cy + 43} active={active} kind={kind} r={3.8} />
    </g>
  );
}

export function LampH({
  x,
  y,
  active = false,
  color = '#f87171',
  kind = 'control',
}: {
  x: number;
  y: number;
  active?: boolean;
  color?: string;
  kind?: WireKind;
}) {
  const cx = x + 28;
  return (
    <g>
      <line x1={x} y1={y} x2={cx - 14} y2={y} stroke="#7d8fa6" strokeWidth={3} />
      <line x1={cx + 14} y1={y} x2={x + 56} y2={y} stroke="#7d8fa6" strokeWidth={3} />
      <circle cx={cx} cy={y} r={14} fill={active ? color : '#101a27'} fillOpacity={active ? 0.3 : 1} stroke={active ? color : '#9fb2c8'} strokeWidth={2.2} filter={active ? 'url(#glow)' : undefined} />
      <path d={`M ${cx - 9} ${y - 9} L ${cx + 9} ${y + 9} M ${cx + 9} ${y - 9} L ${cx - 9} ${y + 9}`} stroke={active ? '#fff' : '#9fb2c8'} strokeWidth={1.6} opacity={active ? 0.95 : 0.6} />
      <TerminalDot x={x} y={y} active={active} kind={kind} r={3.6} />
      <TerminalDot x={x + 56} y={y} active={active} kind={kind} r={3.6} />
    </g>
  );
}

export function MotorSym({
  x,
  y,
  r = 40,
  active = false,
  label = 'M1',
  sub = '3~',
}: {
  x: number;
  y: number;
  r?: number;
  active?: boolean;
  label?: string;
  sub?: string;
  kind?: WireKind;
}) {
  const stroke = active ? '#7cc0ff' : '#90a4ba';
  return (
    <g>
      {active && <circle cx={x} cy={y} r={r + 8} fill="none" stroke="#60a5fa" strokeOpacity={0.38} strokeWidth={2} strokeDasharray="9 8" className="svg-spin" style={{ transformOrigin: `${x}px ${y}px` }} />}
      <circle cx={x} cy={y} r={r} fill={active ? 'rgba(59,130,246,0.14)' : '#0e1825'} stroke={stroke} strokeWidth={3} filter={active ? 'url(#glow)' : undefined} />
      <T x={x} y={y - 2} size={Math.max(17, r * 0.52)} fill={active ? '#e8f3ff' : '#d7e2ef'} anchor="middle" weight={700}>
        {label}
      </T>
      <T x={x} y={y + r * 0.46} size={Math.max(9, r * 0.26)} fill={active ? '#93c5fd' : '#879bb2'} anchor="middle" weight={500}>
        {sub}
      </T>
    </g>
  );
}

export function FanSym({
  x,
  y,
  r = 28,
  active = false,
}: {
  x: number;
  y: number;
  r?: number;
  active?: boolean;
}) {
  const blade = 'M 0 0 C -9 -8 -9 -23 -1 -25 C 8 -26 10 -11 0 0 Z';
  return (
    <g>
      <circle cx={x} cy={y} r={r} fill={active ? 'rgba(56,189,248,0.12)' : '#0e1825'} stroke={active ? '#7dd3fc' : '#90a4ba'} strokeWidth={2.6} filter={active ? 'url(#glow)' : undefined} />
      <g className={active ? 'svg-spin' : undefined} style={{ transformOrigin: `${x}px ${y}px` }}>
        <g transform={`translate(${x} ${y}) scale(${r / 32})`}>
          <path d={blade} fill={active ? '#7dd3fc' : '#66788d'} opacity={0.92} />
          <path d={blade} fill={active ? '#7dd3fc' : '#66788d'} opacity={0.92} transform="rotate(120)" />
          <path d={blade} fill={active ? '#7dd3fc' : '#66788d'} opacity={0.92} transform="rotate(240)" />
          <circle r="4" fill="#0b1520" stroke={active ? '#e0f2fe' : '#93a5b9'} strokeWidth={1.5} />
        </g>
      </g>
    </g>
  );
}

export function Ground({ x, y, active = false }: { x: number; y: number; active?: boolean }) {
  const c = active ? '#a3e635' : '#6d9a5b';
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y + 12} stroke={c} strokeWidth={2.4} />
      <line x1={x - 13} y1={y + 12} x2={x + 13} y2={y + 12} stroke={c} strokeWidth={2.4} />
      <line x1={x - 9} y1={y + 18} x2={x + 9} y2={y + 18} stroke={c} strokeWidth={2.4} />
      <line x1={x - 5} y1={y + 24} x2={x + 5} y2={y + 24} stroke={c} strokeWidth={2.4} />
    </g>
  );
}

export function Screw({
  x,
  y,
  active = false,
  kind = 'muted',
  size = 5.5,
}: {
  x: number;
  y: number;
  active?: boolean;
  kind?: WireKind;
  size?: number;
}) {
  const c = WIRE[kind];
  return (
    <g>
      <circle cx={x} cy={y} r={size} fill={active ? c.live : '#c3cedb'} stroke="#0a121c" strokeWidth={1.6} filter={active ? 'url(#glow)' : undefined} />
      <line x1={x - size * 0.55} y1={y + size * 0.4} x2={x + size * 0.55} y2={y - size * 0.4} stroke="#334155" strokeWidth={1.3} />
    </g>
  );
}

export function EquipmentTag({
  x,
  y,
  tag,
  sub,
  align = 'start',
  color = '#93c5fd',
}: {
  x: number;
  y: number;
  tag: string;
  sub?: string;
  align?: 'start' | 'middle' | 'end';
  color?: string;
}) {
  return (
    <g>
      <T x={x} y={y} size={11.5} fill={color} anchor={align} weight={700} spacing={0.3}>
        {tag}
      </T>
      {sub && (
        <T x={x} y={y + 15} size={8.8} fill={LIVE.dim} anchor={align} weight={500}>
          {sub}
        </T>
      )}
    </g>
  );
}

export function RailSupply({ x, y, label = 'L1', color = '#5aa9ff' }: { x: number; y: number; label?: string; color?: string }) {
  return (
    <g>
      <circle cx={x} cy={y} r={6} fill="#0b1520" stroke={color} strokeWidth={2.4} />
      <circle cx={x} cy={y} r={2} fill={color} />
      <T x={x} y={y - 13} size={10} fill={color} anchor="middle" weight={700}>
        {label}
      </T>
    </g>
  );
}

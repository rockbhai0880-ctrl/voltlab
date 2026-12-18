import type { ReactNode } from 'react';
import { Board, T } from '../primitives';

export type WirePhase = 'L1' | 'L2' | 'L3' | 'N' | 'PE' | 'CTRL' | 'DC' | 'SIG' | 'AMB' | 'RED' | 'GRN';

export const WCOL: Record<WirePhase, { base: string; live: string; name: string }> = {
  L1: { base: '#8a5a2c', live: '#f0a860', name: 'Brown' },
  L2: { base: '#48556a', live: '#b7c4d6', name: 'Black' },
  L3: { base: '#738195', live: '#d6dee9', name: 'Grey' },
  N: { base: '#2f5f9e', live: '#60a5fa', name: 'Blue' },
  PE: { base: '#527a2c', live: '#a3e635', name: 'Green / yellow' },
  CTRL: { base: '#7a2f3a', live: '#ff7b8a', name: 'Control red' },
  DC: { base: '#7b4526', live: '#fdba74', name: 'DC +' },
  SIG: { base: '#1e5652', live: '#2dd4bf', name: 'Signal' },
  AMB: { base: '#8a5a20', live: '#fbbf24', name: 'Amber' },
  RED: { base: '#8a2f38', live: '#f87171', name: 'Red output' },
  GRN: { base: '#1d6b52', live: '#34d399', name: 'Green output' },
};

export function CWire({
  d,
  phase,
  active = false,
  w = 2.8,
  label,
  lx,
  ly,
  flow = true,
}: {
  d: string;
  phase: WirePhase;
  active?: boolean;
  w?: number;
  label?: string;
  lx?: number;
  ly?: number;
  flow?: boolean;
}) {
  const c = WCOL[phase];
  return (
    <g>
      <path d={d} fill="none" stroke={c.base} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
      {active && (
        <>
          <path d={d} fill="none" stroke={c.live} strokeOpacity={0.34} strokeWidth={w + 5} strokeLinecap="round" filter="url(#glow)" />
          <path d={d} fill="none" stroke={c.live} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />
          {flow && phase !== 'PE' && (
            <path d={d} fill="none" stroke="#ffffff" strokeOpacity={0.85} strokeWidth={1.4} strokeLinecap="round" className="flow-line" />
          )}
        </>
      )}
      {label && (
        <T x={lx ?? 0} y={ly ?? 0} size={7.8} fill={active ? c.live : '#7f92a8'} weight={700}>
          {label}
        </T>
      )}
    </g>
  );
}

export function WTerm({
  x,
  y,
  label,
  active = false,
  phase = 'L1',
  anchor = 'start',
  dx = 10,
  dy = 3,
}: {
  x: number;
  y: number;
  label?: string;
  active?: boolean;
  phase?: WirePhase;
  anchor?: 'start' | 'middle' | 'end';
  dx?: number;
  dy?: number;
}) {
  const live = WCOL[phase].live;
  return (
    <g>
      <circle cx={x} cy={y} r={5} fill={active ? live : '#c5cfda'} stroke="#08111c" strokeWidth={1.8} filter={active ? 'url(#glow)' : undefined} />
      <line x1={x - 3} y1={y + 2.2} x2={x + 2.6} y2={y - 2.2} stroke="#334155" strokeWidth={1.3} />
      {label && (
        <T x={x + dx} y={y + dy} size={8.2} fill={active ? '#f5fbff' : '#9fb2c8'} anchor={anchor} weight={700}>
          {label}
        </T>
      )}
    </g>
  );
}

export function DinRail({ x = 20, y = 250, w = 700, h = 28 }: { x?: number; y?: number; w?: number; h?: number }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="url(#railMetal)" stroke="#0a111a" strokeWidth={1.4} />
      {Array.from({ length: Math.floor(w / 34) }).map((_, i) => (
        <rect key={i} x={x + 10 + i * 34} y={y + 8} width={20} height={h - 16} rx={2} fill="#0a121c" opacity={0.78} />
      ))}
      <line x1={x} y1={y + 3} x2={x + w} y2={y + 3} stroke="#e2e8f0" strokeOpacity={0.35} strokeWidth={1} />
    </g>
  );
}

export function Device({
  x,
  y,
  w,
  h,
  title,
  sub,
  meta,
  tone = '#5aa9ff',
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub: string;
  meta?: string;
  tone?: string;
  children?: ReactNode;
}) {
  const plaqueY = y + h * 0.33;
  const plaqueH = meta ? 66 : 56;
  return (
    <g>
      <rect x={x + 5} y={y + 7} width={w} height={h} rx={9} fill="#02060c" opacity={0.55} />
      <rect x={x} y={y} width={w} height={h} rx={9} fill="url(#deviceBody)" stroke="#4b5f78" strokeWidth={1.6} />
      <line x1={x + 6} y1={y + 5} x2={x + w - 6} y2={y + 5} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={1.2} />
      <rect x={x + 7} y={plaqueY} width={w - 14} height={plaqueH} rx={6} fill="#0a131f" stroke="#263a52" />
      <T x={x + w / 2} y={plaqueY + 24} size={Math.min(15, w * 0.115)} fill={tone} anchor="middle" weight={800}>
        {title}
      </T>
      <T x={x + w / 2} y={plaqueY + 40} size={8} fill="#d3e0ee" anchor="middle" weight={700}>
        {sub}
      </T>
      {meta && (
        <T x={x + w / 2} y={plaqueY + 55} size={7.2} fill="#7f92a8" anchor="middle">
          {meta}
        </T>
      )}
      {children}
    </g>
  );
}

export interface SchedRow {
  wire: string;
  from: string;
  to: string;
  note: string;
}

export function SchedPanel({ rows, title = 'WIRING SCHEDULE · TERMINAL CONNECTIONS' }: { rows: SchedRow[]; title?: string }) {
  const cols = [74, 166, 522, 790];
  return (
    <g>
      <rect x={56} y={516} width={948} height={120} rx={12} fill="#0a1420" fillOpacity={0.94} stroke="#263a52" />
      <rect x={56} y={516} width={948} height={28} rx={12} fill="#101d2d" />
      <rect x={56} y={534} width={948} height={10} fill="#101d2d" />
      <T x={cols[0]} y={535} size={9} fill="#5eead4" weight={700} spacing={0.7}>
        {title}
      </T>
      {['WIRE', 'FROM', 'TO', 'NOTE'].map((head, i) => (
        <T key={head} x={cols[i]} y={558} size={7.6} fill="#6f86a0" weight={700} spacing={0.8}>
          {head}
        </T>
      ))}
      <line x1={68} y1={563} x2={992} y2={563} stroke="#263a52" />
      {rows.slice(0, 5).map((r, i) => (
        <g key={`${r.wire}-${i}`}>
          <T x={cols[0]} y={578 + i * 11.4} size={8.2} fill="#fbbf24" weight={700}>
            {r.wire}
          </T>
          <T x={cols[1]} y={578 + i * 11.4} size={8.6} fill="#cfe0f3" weight={500}>
            {r.from}
          </T>
          <T x={cols[2]} y={578 + i * 11.4} size={8.6} fill="#cfe0f3" weight={500}>
            {r.to}
          </T>
          <T x={cols[3]} y={578 + i * 11.4} size={8} fill="#7f92a8" weight={500}>
            {r.note}
          </T>
          {i < rows.length - 1 && <line x1={68} y1={581.5 + i * 11.4} x2={992} y2={581.5 + i * 11.4} stroke="#1a2a3c" />}
        </g>
      ))}
      {rows.length === 5 && null}
    </g>
  );
}

export function MotorBox({
  x,
  y,
  w,
  h,
  title = 'M1 · 3~',
  sub = '6 LEADS · 400 V',
  top = ['U1', 'V1', 'W1'],
  bottom = ['U2', 'V2', 'W2'],
  active = false,
  topY = 30,
  bottomY = 168,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title?: string;
  sub?: string;
  top?: string[];
  bottom?: string[];
  active?: boolean;
  topY?: number;
  bottomY?: number;
}) {
  const cx = x + w / 2;
  const cols = top.map((_, i) => x + w * (0.2 + i * 0.3));
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={12} fill="url(#deviceBody)" stroke={active ? '#7cc0ff' : '#4b5f78'} strokeWidth={2} filter={active ? 'url(#glow)' : undefined} />
      <rect x={x + 12} y={y + h / 2 - 34} width={w - 24} height={68} rx={8} fill="#0a131f" stroke="#263a52" />
      <T x={cx} y={y + h / 2 - 2} size={17} fill={active ? '#e0f2fe' : '#93c5fd'} anchor="middle" weight={800}>
        {title}
      </T>
      <T x={cx} y={y + h / 2 + 16} size={8} fill="#cfe0f3" anchor="middle" weight={700} spacing={0.4}>
        {sub}
      </T>
      {top.map((t, i) => (
        <g key={t}>
          <T x={cols[i]} y={y + topY + 20} size={8.2} fill="#9fb7d1" anchor="middle" weight={700}>{t}</T>
          <WTerm x={cols[i]} y={y + topY} active={active} phase="L1" dx={9} dy={3} />
        </g>
      ))}
      {bottom.map((t, i) => (
        <g key={t}>
          <T x={cols[i]} y={y + bottomY - 12} size={8.2} fill="#9fb7d1" anchor="middle" weight={700}>{t}</T>
          <WTerm x={cols[i]} y={y + bottomY} active={false} phase="L1" dx={9} dy={3} />
        </g>
      ))}
    </g>
  );
}

export function WiringBoard({ children }: { children: ReactNode }) {
  return <Board viewBox="0 0 1060 650">{children}</Board>;
}

export function WireLegendBar() {
  const items: WirePhase[] = ['L1', 'L2', 'L3', 'N', 'PE', 'CTRL'];
  return (
    <div className="wire-legend">
      <span className="wire-legend-title">WIRE COLOURS</span>
      {items.map((k) => (
        <span className="wire-legend-item" key={k}>
          <i style={{ background: WCOL[k].live }} />
          {WCOL[k].name}
        </span>
      ))}
      <span className="wire-legend-note">Numbers show the wire ferrule (W1, W2 …)</span>
    </div>
  );
}

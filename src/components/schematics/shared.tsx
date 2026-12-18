import type { ReactNode } from 'react';
import { T } from '../primitives';

export function NoteBox({
  x,
  y,
  w,
  title,
  lines,
  color = '#fbbf24',
}: {
  x: number;
  y: number;
  w: number;
  title: string;
  lines: string[];
  color?: string;
}) {
  const h = 48 + lines.length * 16;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill="#0a1420" fillOpacity={0.9} stroke="#263a52" strokeWidth={1.2} />
      <rect x={x + 13} y={y + 14} width={3} height={12} rx={1.5} fill={color} />
      <T x={x + 23} y={y + 24} size={9.2} fill={color} weight={700} spacing={0.7}>
        {title}
      </T>
      {lines.map((line, i) => (
        <T key={i} x={x + 15} y={y + 45 + i * 16} size={10} fill="#a9bbcf" weight={400}>
          {line}
        </T>
      ))}
    </g>
  );
}

export function VerticalTag({ x, y, children, color = '#93c5fd' }: { x: number; y: number; children: ReactNode; color?: string }) {
  return (
    <T x={x} y={y} size={10.5} fill={color} anchor="middle" weight={700} rotate={-90} spacing={0.4}>
      {children}
    </T>
  );
}

export function SectionBadge({ x, y, label, color = '#5aa9ff' }: { x: number; y: number; label: string; color?: string }) {
  const w = label.length * 6.3 + 20;
  return (
    <g>
      <rect x={x} y={y - 12} width={w} height={20} rx={10} fill={color} fillOpacity={0.1} stroke={color} strokeOpacity={0.35} />
      <T x={x + 10} y={y + 2} size={9} fill={color} weight={700} spacing={0.6}>
        {label}
      </T>
    </g>
  );
}

export function ArrowDown({ x, y, color = '#5aa9ff' }: { x: number; y: number; color?: string }) {
  return (
    <g>
      <line x1={x} y1={y - 8} x2={x} y2={y + 4} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <path d={`M ${x - 4.5} ${y} L ${x} ${y + 5} L ${x + 4.5} ${y}`} fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

/* High-contrast IEC/IEEE schematic symbols, proportional 2D panel modules,
   and miniature library thumbnails for Sources, Switches, ICs, Logic Gates,
   Latches/Flip-Flops, MSI/Memory ICs, and Multi-Segment / Dot-Matrix Displays. */

import type { Kit, WBComp, WBRuntime, WBSolved } from './model';
import { DIGITAL_WIRING_SIZE } from './digitalData';

const SEG7_MASK: number[] = [
  0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07,
  0x7f, 0x6f, 0x77, 0x7c, 0x39, 0x5e, 0x79, 0x71,
];

// 5x7 dot matrix glyphs (5 cols × 7 rows, row bits 0..4 MSB left)
const DOT5X7: Record<number, number[]> = {
  0: [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  1: [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  2: [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  3: [0x1f, 0x02, 0x04, 0x06, 0x01, 0x11, 0x0e],
  4: [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  5: [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  6: [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  7: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  8: [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  9: [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  10: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  11: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  12: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  13: [0x1c, 0x12, 0x11, 0x11, 0x11, 0x12, 0x1c],
  14: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  15: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
};

function Seg7Glyph({ nibble, x = 0, y = 0, scale = 1, active }: { nibble: number; x?: number; y?: number; scale?: number; active: boolean }) {
  const mask = SEG7_MASK[nibble & 0xf] ?? 0x3f;
  const onCol = active ? '#ef4444' : '#b91c1c';
  const offCol = '#1e293b';
  const c = (bit: number) => ((mask >> bit) & 1 ? onCol : offCol);
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} pointerEvents="none">
      {/* a, b, c, d, e, f, g */}
      <rect x={-11} y={-24} width={22} height={4.2} rx={2} fill={c(0)} />
      <rect x={11} y={-20} width={4.2} height={18} rx={2} fill={c(1)} />
      <rect x={11} y={2} width={4.2} height={18} rx={2} fill={c(2)} />
      <rect x={-11} y={20} width={22} height={4.2} rx={2} fill={c(3)} />
      <rect x={-15} y={2} width={4.2} height={18} rx={2} fill={c(4)} />
      <rect x={-15} y={-20} width={4.2} height={18} rx={2} fill={c(5)} />
      <rect x={-11} y={-2} width={22} height={4.2} rx={2} fill={c(6)} />
    </g>
  );
}

function Seg14Glyph({ nibble, x = 0, y = 0, scale = 1, active }: { nibble: number; x?: number; y?: number; scale?: number; active: boolean }) {
  const mask = SEG7_MASK[nibble & 0xf] ?? 0x3f;
  const onCol = active ? '#38bdf8' : '#0369a1';
  const offCol = '#1e293b';
  const c = (bit: number) => ((mask >> bit) & 1 ? onCol : offCol);
  // Starburst diagonals lit subtly for A..F or 0
  const diag = (nibble & 0xf) === 0 || (nibble & 0xf) >= 10 ? onCol : offCol;
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} pointerEvents="none">
      <rect x={-11} y={-24} width={22} height={3.5} rx={1.5} fill={c(0)} />
      <rect x={11} y={-20} width={3.5} height={18} rx={1.5} fill={c(1)} />
      <rect x={11} y={2} width={3.5} height={18} rx={1.5} fill={c(2)} />
      <rect x={-11} y={20} width={22} height={3.5} rx={1.5} fill={c(3)} />
      <rect x={-14.5} y={2} width={3.5} height={18} rx={1.5} fill={c(4)} />
      <rect x={-14.5} y={-20} width={3.5} height={18} rx={1.5} fill={c(5)} />
      <rect x={-11} y={-1.8} width={10} height={3.5} rx={1.5} fill={c(6)} />
      <rect x={1} y={-1.8} width={10} height={3.5} rx={1.5} fill={c(6)} />
      <line x1={-9} y1={-18} x2={-2} y2={-4} stroke={diag} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={9} y1={-18} x2={2} y2={-4} stroke={diag} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={-9} y1={18} x2={-2} y2={4} stroke={diag} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={9} y1={18} x2={2} y2={4} stroke={diag} strokeWidth={2.2} strokeLinecap="round" />
      <line x1={0} y1={-19} x2={0} y2={19} stroke={offCol} strokeWidth={2.2} strokeLinecap="round" />
    </g>
  );
}

function DotMatrixGlyph({ nibble, x = 0, y = 0, scale = 1, active }: { nibble: number; x?: number; y?: number; scale?: number; active: boolean }) {
  const rows = DOT5X7[nibble & 0xf] ?? DOT5X7[0];
  const onCol = active ? '#4ade80' : '#15803d';
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} pointerEvents="none">
      {rows.map((rowBits, r) =>
        [0, 1, 2, 3, 4].map((col) => {
          const lit = ((rowBits >> (4 - col)) & 1) === 1;
          return (
            <circle
              key={`${r}-${col}`}
              cx={-14 + col * 7}
              cy={-21 + r * 7}
              r={2.4}
              fill={lit ? onCol : '#1e293b'}
            />
          );
        }),
      )}
    </g>
  );
}

function GatePath({ variant }: { variant: string }) {
  const ink = '#e6edf3';
  const fill = '#0b1420';
  const bubble = <circle cx={29} cy={0} r={4.5} fill={fill} stroke={ink} strokeWidth={2} />;
  if (variant === 'not' || variant === 'buffer') {
    return (
      <g>
        <line x1={-54} y1={0} x2={-24} y2={0} stroke={ink} strokeWidth={2} />
        <polygon points="-24,-20 24,0 -24,20" fill={fill} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
        {variant === 'not' && bubble}
        <line x1={variant === 'not' ? 33.5 : 24} y1={0} x2={54} y2={0} stroke={ink} strokeWidth={2} />
      </g>
    );
  }
  if (variant === 'and' || variant === 'nand') {
    return (
      <g>
        <line x1={-54} y1={-16} x2={-24} y2={-16} stroke={ink} strokeWidth={2} />
        <line x1={-54} y1={16} x2={-24} y2={16} stroke={ink} strokeWidth={2} />
        <path d="M -24 -24 L 0 -24 A 24 24 0 0 1 0 24 L -24 24 Z" fill={fill} stroke={ink} strokeWidth={2} />
        {variant === 'nand' && bubble}
        <line x1={variant === 'nand' ? 33.5 : 24} y1={0} x2={54} y2={0} stroke={ink} strokeWidth={2} />
      </g>
    );
  }
  const isXor = variant === 'xor' || variant === 'xnor';
  const hasBubble = variant === 'nor' || variant === 'xnor';
  return (
    <g>
      <line x1={-54} y1={-16} x2={-20} y2={-16} stroke={ink} strokeWidth={2} />
      <line x1={-54} y1={16} x2={-20} y2={16} stroke={ink} strokeWidth={2} />
      {isXor && <path d="M -28 -24 Q -17 0 -28 24" fill="none" stroke={ink} strokeWidth={2} />}
      <path d="M -22 -24 Q -10 0 -22 24 L -4 24 Q 16 20 25 0 Q 16 -20 -4 -24 Z" fill={fill} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
      {hasBubble && bubble}
      <line x1={hasBubble ? 33.5 : 25} y1={0} x2={54} y2={0} stroke={ink} strokeWidth={2} />
    </g>
  );
}

export function DigitalSchematicSymbol({ comp, solved, runtime }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const a = solved.analog[comp.id];
  const d = solved.digital[comp.id];
  const active = !!a?.active || !!d?.active;
  const ink = '#e6edf3';
  const dim = '#8b949e';
  const live = '#3fb950';
  const cyan = '#38bdf8';
  const amber = '#fbbf24';

  switch (comp.kit) {
    case 'gnd':
      return (
        <g>
          <line x1={0} y1={-28} x2={0} y2={0} stroke={live} strokeWidth={2.2} />
          <line x1={-18} y1={0} x2={18} y2={0} stroke={live} strokeWidth={2.4} />
          <line x1={-12} y1={7} x2={12} y2={7} stroke={live} strokeWidth={2.2} />
          <line x1={-6} y1={14} x2={6} y2={14} stroke={live} strokeWidth={2} />
          <text x={0} y={26} textAnchor="middle" fontSize={8} fill={dim} fontWeight={700} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );

    case 'sig_source': {
      if (comp.variant === 'vcc-rail') {
        return (
          <g>
            <line x1={0} y1={32} x2={0} y2={-4} stroke="#f87171" strokeWidth={2.2} />
            <line x1={-16} y1={-4} x2={16} y2={-4} stroke="#f87171" strokeWidth={2.6} />
            <text x={0} y={-11} textAnchor="middle" fontSize={10} fill="#fca5a5" fontWeight={800} fontFamily="var(--mono)">
              +{(comp.props.dcV ?? 5).toFixed(1)}V
            </text>
            <text x={0} y={-23} textAnchor="middle" fontSize={7.5} fill={dim} fontWeight={700} fontFamily="var(--mono)">{comp.label}</text>
          </g>
        );
      }
      const isAc = comp.variant === 'ac-source' || comp.variant === 'ac-gen' || comp.variant.startsWith('sig-');
      const vTop = isAc ? -18 : -18;
      const vBot = 18;
      return (
        <g>
          <circle cx={0} cy={0} r={26} fill="#0b1420" stroke={isAc ? amber : cyan} strokeWidth={2} />
          <line x1={26} y1={vTop} x2={54} y2={vTop} stroke={ink} strokeWidth={1.8} />
          <line x1={26} y1={vBot} x2={54} y2={vBot} stroke={ink} strokeWidth={1.8} />
          <circle cx={26} cy={vTop} r={1.8} fill={ink} />
          <circle cx={26} cy={vBot} r={1.8} fill={ink} />
          {comp.variant === 'battery' ? (
            <g>
              <line x1={-10} y1={-7} x2={10} y2={-7} stroke="#4ade80" strokeWidth={2.6} />
              <line x1={-5} y1={0} x2={5} y2={0} stroke={ink} strokeWidth={1.8} />
              <line x1={-10} y1={6} x2={10} y2={6} stroke="#4ade80" strokeWidth={2.6} />
              <line x1={-5} y1={12} x2={5} y2={12} stroke={ink} strokeWidth={1.8} />
            </g>
          ) : comp.variant === 'dc-gen' || comp.variant === 'ac-gen' ? (
            <g>
              <circle cx={0} cy={0} r={20} fill="none" stroke={comp.variant === 'ac-gen' ? amber : cyan} strokeWidth={1.4} strokeDasharray="5 5" className={active ? 'wb-gen-spin' : undefined} />
              <text x={0} y={5} textAnchor="middle" fontSize={13} fill={comp.variant === 'ac-gen' ? amber : cyan} fontWeight={800} fontFamily="var(--mono)">
                {comp.variant === 'ac-gen' ? 'G~' : 'G⎓'}
              </text>
            </g>
          ) : comp.variant === 'current-source' ? (
            <g>
              <line x1={0} y1={14} x2={0} y2={-14} stroke={cyan} strokeWidth={2.2} />
              <polygon points="0,-16 -5,-7 5,-7" fill={cyan} />
            </g>
          ) : comp.variant === 'sig-square' || comp.variant === 'sig-freq' ? (
            <path d="M-14 6 L-14 -7 L0 -7 L0 7 L14 7 L14 -7" fill="none" stroke={amber} strokeWidth={2.1} />
          ) : comp.variant === 'sig-pulse' ? (
            <path d="M-15 7 L-10 7 L-10 -8 L-2 -8 L-2 7 L15 7" fill="none" stroke={amber} strokeWidth={2.1} />
          ) : comp.variant === 'sig-triangle' ? (
            <path d="M-14 6 L-7 -8 L7 8 L14 -6" fill="none" stroke={amber} strokeWidth={2.1} />
          ) : comp.variant === 'sig-sawtooth' ? (
            <path d="M-14 7 L0 -8 L0 7 L14 -8" fill="none" stroke={amber} strokeWidth={2.1} />
          ) : comp.variant === 'sig-noise' ? (
            <path d="M-14 2 L-10 -7 L-6 8 L-2 -9 L2 7 L6 -6 L10 5 L14 -3" fill="none" stroke="#f472b6" strokeWidth={1.8} />
          ) : comp.variant === 'sig-am' || comp.variant === 'sig-fm' ? (
            <text x={0} y={4} textAnchor="middle" fontSize={12} fill={amber} fontWeight={800} fontFamily="var(--mono)">
              {comp.variant === 'sig-am' ? 'AM' : 'FM'}
            </text>
          ) : isAc ? (
            <path d="M-12 0 Q-6 -12 0 0 T12 0" fill="none" stroke={amber} strokeWidth={2.2} />
          ) : (
            <g>
              <text x={0} y={-4} textAnchor="middle" fontSize={13} fill="#f87171" fontWeight={800}>+</text>
              <text x={0} y={13} textAnchor="middle" fontSize={13} fill="#60a5fa" fontWeight={800}>−</text>
            </g>
          )}
          <text x={0} y={-32} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          <text x={0} y={38} textAnchor="middle" fontSize={7.5} fill={active ? live : dim} fontWeight={700} fontFamily="var(--mono)">
            {a?.statusText ?? comp.variant}
          </text>
        </g>
      );
    }

    case 'el_comp': {
      if (comp.variant === 'varistor') {
        return (
          <g>
            <line x1={-48} y1={0} x2={-24} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={24} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
            <rect x={-24} y={-10} width={48} height={20} rx={2} fill="#0b1420" stroke={amber} strokeWidth={2} />
            <path d="M-20 14 L-12 14 L12 -14 L20 -14" fill="none" stroke={ink} strokeWidth={1.8} />
            <text x={0} y={-16} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} MOV</text>
            <text x={0} y={24} textAnchor="middle" fontSize={7.5} fill={dim} fontFamily="var(--mono)">{comp.props.zenerV ?? 275}V</text>
          </g>
        );
      }
      if (comp.variant === 'crystal') {
        return (
          <g>
            <line x1={-48} y1={0} x2={-12} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={12} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={-12} y1={-16} x2={-12} y2={16} stroke={ink} strokeWidth={2.2} />
            <rect x={-6} y={-14} width={12} height={28} fill="#1e293b" stroke={cyan} strokeWidth={1.8} />
            <line x1={12} y1={-16} x2={12} y2={16} stroke={ink} strokeWidth={2.2} />
            <text x={0} y={-22} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} XTAL</text>
            <text x={0} y={28} textAnchor="middle" fontSize={7.5} fill={live} fontFamily="var(--mono)">{a?.statusText ?? '16 MHz'}</text>
          </g>
        );
      }
      if (comp.variant === 'rgb-led') {
        const rgbLit = !!a?.ledOn;
        const ch = (a?.physicalText ?? '').toUpperCase();
        const rOn = rgbLit && ch.includes('R');
        const gOn = rgbLit && ch.includes('G');
        const bOn = rgbLit && ch.includes('B');
        const mixHex = rgbLit
          ? `#${rOn ? 'ff' : '18'}${gOn ? 'ff' : '18'}${bOn ? 'ff' : '18'}`
          : '#1e293b';
        return (
          <g>
            <rect x={-32} y={-32} width={64} height={64} rx={8} fill="#0b1420" stroke={rgbLit ? mixHex : ink} strokeWidth={2} />
            <line x1={-52} y1={-24} x2={-32} y2={-24} stroke={rOn ? '#ef4444' : '#f87171'} strokeWidth={rOn ? 2.6 : 2} />
            <line x1={-52} y1={0} x2={-32} y2={0} stroke={gOn ? '#22c55e' : '#4ade80'} strokeWidth={gOn ? 2.6 : 2} />
            <line x1={-52} y1={24} x2={-32} y2={24} stroke={bOn ? '#3b82f6' : '#60a5fa'} strokeWidth={bOn ? 2.6 : 2} />
            <line x1={32} y1={0} x2={52} y2={0} stroke={ink} strokeWidth={2} />
            {rgbLit && <circle cx={0} cy={0} r={22} fill={mixHex} fillOpacity={0.34} className="wb-bulb-glow" pointerEvents="none" />}
            <circle cx={0} cy={0} r={14} fill={mixHex} fillOpacity={rgbLit ? 0.92 : 0.4} stroke="#e2e8f0" strokeWidth={1.6} />
            <text x={0} y={3} textAnchor="middle" fontSize={7.5} fill={rOn && gOn && bOn ? '#0f172a' : '#fff'} fontWeight={800} fontFamily="var(--mono)">{rgbLit ? ch : 'RGB'}</text>
            <text x={0} y={-38} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          </g>
        );
      }
      if (comp.variant === 'optocoupler') {
        return (
          <g>
            <rect x={-36} y={-32} width={72} height={64} rx={6} fill="#0b1420" stroke={active ? live : ink} strokeWidth={2} />
            <line x1={-54} y1={-22} x2={-22} y2={-22} stroke={ink} strokeWidth={1.8} />
            <line x1={-54} y1={22} x2={-22} y2={22} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={-22} x2={54} y2={-22} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={22} x2={54} y2={22} stroke={ink} strokeWidth={1.8} />
            <line x1={-22} y1={-22} x2={-22} y2={22} stroke={ink} strokeWidth={1.6} />
            <polygon points="-28,-6 -16,-6 -22,6" fill={active ? '#ef4444' : '#475569'} />
            <line x1={0} y1={-24} x2={0} y2={24} stroke={dim} strokeDasharray="3 3" strokeWidth={1.4} />
            <line x1={14} y1={-12} x2={14} y2={12} stroke={ink} strokeWidth={2.2} />
            <line x1={14} y1={-6} x2={22} y2={-22} stroke={ink} strokeWidth={1.8} />
            <line x1={14} y1={6} x2={22} y2={22} stroke={ink} strokeWidth={1.8} />
            <text x={0} y={-38} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} OPTO</text>
          </g>
        );
      }
      // ic-555, timer-delay, wattmeter
      const title = comp.variant === 'ic-555' ? 'NE555' : comp.variant === 'timer-delay' ? 'DELAY' : 'WATT';
      return (
        <g>
          <rect x={-30} y={-32} width={60} height={64} rx={6} fill="#0b1420" stroke={active ? live : ink} strokeWidth={2} />
          {comp.variant === 'ic-555' ? (
            <>
              <line x1={0} y1={-52} x2={0} y2={-32} stroke={ink} strokeWidth={1.8} />
              <line x1={0} y1={32} x2={0} y2={52} stroke={ink} strokeWidth={1.8} />
              <line x1={-56} y1={-18} x2={-30} y2={-18} stroke={ink} strokeWidth={1.8} />
              <line x1={-56} y1={18} x2={-30} y2={18} stroke={ink} strokeWidth={1.8} />
              <line x1={30} y1={0} x2={56} y2={0} stroke={ink} strokeWidth={1.8} />
            </>
          ) : comp.variant === 'timer-delay' ? (
            <>
              <line x1={-54} y1={-18} x2={-30} y2={-18} stroke={ink} strokeWidth={1.8} />
              <line x1={-54} y1={22} x2={-30} y2={22} stroke={ink} strokeWidth={1.8} />
              <line x1={30} y1={0} x2={54} y2={0} stroke={ink} strokeWidth={1.8} />
            </>
          ) : (
            <>
              <line x1={-54} y1={-24} x2={-30} y2={-24} stroke={ink} strokeWidth={1.8} />
              <line x1={30} y1={-24} x2={54} y2={-24} stroke={ink} strokeWidth={1.8} />
              <line x1={-54} y1={24} x2={-30} y2={24} stroke={ink} strokeWidth={1.8} />
              <line x1={30} y1={24} x2={54} y2={24} stroke={ink} strokeWidth={1.8} />
            </>
          )}
          <text x={0} y={-4} textAnchor="middle" fontSize={11} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{title}</text>
          {comp.variant === 'ic-555' && active && <circle cx={20} cy={-20} r={4} fill={live} className="wb-pulse-dot" pointerEvents="none" />}
          <text x={0} y={13} textAnchor="middle" fontSize={7.2} fill={active ? live : dim} fontWeight={700} fontFamily="var(--mono)">
            {(a?.statusText ?? '').slice(0, 11)}
          </text>
          <text x={-34} y={-40} fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'el_switch': {
      if (comp.variant === 'dpdt-switch') {
        const pos = (comp.props.dpdtPos ?? 0) === 1 || !!runtime.pressed[comp.id];
        return (
          <g>
            <rect x={-36} y={-42} width={72} height={84} rx={6} fill="#0b1420" stroke={ink} strokeWidth={1.8} />
            <line x1={-54} y1={-20} x2={-22} y2={-20} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={-32} x2={54} y2={-32} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={-10} x2={54} y2={-10} stroke={ink} strokeWidth={1.8} />
            <line x1={-22} y1={-20} x2={22} y2={pos ? -32 : -10} stroke={pos ? live : amber} strokeWidth={2.4} />
            <line x1={-54} y1={22} x2={-22} y2={22} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={12} x2={54} y2={12} stroke={ink} strokeWidth={1.8} />
            <line x1={22} y1={34} x2={54} y2={34} stroke={ink} strokeWidth={1.8} />
            <line x1={-22} y1={22} x2={22} y2={pos ? 12 : 34} stroke={pos ? live : amber} strokeWidth={2.4} />
            <line x1={0} y1={-26} x2={0} y2={17} stroke={dim} strokeDasharray="3 3" strokeWidth={1.4} />
            <text x={0} y={-48} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} DPDT</text>
          </g>
        );
      }
      if (comp.variant === 'el-relay') {
        return (
          <g>
            <rect x={-38} y={-38} width={76} height={76} rx={6} fill="#0b1420" stroke={active ? live : ink} strokeWidth={2} />
            <line x1={-54} y1={-22} x2={-28} y2={-22} stroke={ink} strokeWidth={1.8} />
            <line x1={-54} y1={22} x2={-28} y2={22} stroke={ink} strokeWidth={1.8} />
            <rect x={-28} y={-16} width={18} height={32} fill="#1e293b" stroke={active ? live : cyan} strokeWidth={1.8} />
            <line x1={-9} y1={0} x2={8} y2={0} stroke={dim} strokeDasharray="2 2" strokeWidth={1.4} />
            <line x1={54} y1={-28} x2={26} y2={-28} stroke={ink} strokeWidth={1.8} />
            <line x1={54} y1={0} x2={26} y2={0} stroke={ink} strokeWidth={1.8} />
            <line x1={54} y1={28} x2={26} y2={28} stroke={ink} strokeWidth={1.8} />
            <line x1={8} y1={-12} x2={26} y2={active ? 0 : 28} stroke={active ? live : amber} strokeWidth={2.4} className="wb-contact-arm" />
            <text x={0} y={-44} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} RELAY</text>
          </g>
        );
      }
      if (comp.variant === 'bulb') {
        const bulbLit = !!a?.ledOn;
        return (
          <g>
            <line x1={-48} y1={0} x2={-20} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={20} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
            {bulbLit && <circle cx={0} cy={0} r={30} fill="#fde047" fillOpacity={0.34} className="wb-bulb-glow" pointerEvents="none" />}
            <circle cx={0} cy={0} r={20} fill={bulbLit ? '#fde047' : '#0b1420'} fillOpacity={bulbLit ? 0.45 : 1} stroke={bulbLit ? '#fef08a' : ink} strokeWidth={2} />
            <path d="M-13 -13 L13 13 M-13 13 L13 -13" stroke={bulbLit ? '#ffffff' : ink} strokeWidth={2} />
            <text x={0} y={-26} textAnchor="middle" fontSize={9} fill={bulbLit ? '#fef08a' : cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} {bulbLit ? 'LIT' : 'LAMP'}</text>
          </g>
        );
      }
      if (comp.variant === 'buzzer') {
        return (
          <g>
            <line x1={-48} y1={0} x2={-20} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={20} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
            <path d="M-20 8 A 20 20 0 0 1 20 8 Z" fill={active ? '#fbbf24' : '#1e293b'} stroke={active ? amber : ink} strokeWidth={2} />
            {active && (
              <>
                <path d="M-12 -15 Q0 -24 12 -15" fill="none" stroke={amber} strokeWidth={1.8} className="wb-buzzer-wave" />
                <path d="M-18 -20 Q0 -31 18 -20" fill="none" stroke={amber} strokeWidth={1.6} className="wb-buzzer-wave w2" />
              </>
            )}
            <text x={0} y={24} textAnchor="middle" fontSize={9} fill={active ? amber : cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} {active ? 'BUZZ!' : 'BUZ'}</text>
          </g>
        );
      }
      if (comp.variant === 'el-fuse') {
        const blown = !!runtime.fusesBlown[comp.id];
        return (
          <g>
            <line x1={-48} y1={0} x2={-20} y2={0} stroke={ink} strokeWidth={2} />
            <line x1={20} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
            <rect x={-20} y={-9} width={40} height={18} rx={3} fill="#0b1420" stroke={blown ? '#f85149' : ink} strokeWidth={2} />
            {blown
              ? <path d="M-16 0 L-5 -3 M5 3 L16 0" stroke="#f85149" strokeWidth={2} />
              : <line x1={-20} y1={0} x2={20} y2={0} stroke={ink} strokeWidth={1.8} />}
            <text x={0} y={-15} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          </g>
        );
      }
      // el-switch & el-pushbutton
      const closed = comp.variant === 'el-switch'
        ? !!(comp.props.switchClosed || runtime.pressed[comp.id])
        : !!runtime.pressed[comp.id];
      return (
        <g>
          <line x1={-48} y1={0} x2={-16} y2={0} stroke={ink} strokeWidth={2} />
          <line x1={16} y1={0} x2={48} y2={0} stroke={ink} strokeWidth={2} />
          <circle cx={-16} cy={0} r={3} fill="#0b1420" stroke={ink} strokeWidth={1.8} />
          <circle cx={16} cy={0} r={3} fill="#0b1420" stroke={ink} strokeWidth={1.8} />
          {comp.variant === 'el-pushbutton' ? (
            <>
              <line x1={-16} y1={closed ? 0 : -11} x2={16} y2={closed ? 0 : -11} stroke={closed ? live : ink} strokeWidth={2.4} />
              <line x1={0} y1={closed ? 0 : -11} x2={0} y2={-22} stroke={ink} strokeWidth={1.8} />
              <line x1={-10} y1={-22} x2={10} y2={-22} stroke={ink} strokeWidth={2} />
            </>
          ) : (
            <line x1={-16} y1={0} x2={16} y2={closed ? 0 : -15} stroke={closed ? live : amber} strokeWidth={2.4} />
          )}
          <text x={0} y={20} textAnchor="middle" fontSize={9} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'logic_gate': {
      const yHi = !!d?.logicOut;
      return (
        <g>
          <GatePath variant={comp.variant} />
          <text x={-12} y={-28} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">
            {comp.label} · {comp.variant.toUpperCase()}
          </text>
          <circle cx={38} cy={0} r={3.2} fill={yHi ? '#22c55e' : '#334155'} />
        </g>
      );
    }

    case 'digital_io': {
      if (comp.variant === 'seg7-switch') {
        const nib = (comp.props.segDigit ?? 0) & 0xf;
        return (
          <g>
            <rect x={-36} y={-40} width={72} height={80} rx={7} fill="#0b1420" stroke={cyan} strokeWidth={2} />
            <Seg7Glyph nibble={nib} x={-4} y={0} scale={0.78} active />
            <line x1={36} y1={-30} x2={52} y2={-30} stroke={ink} strokeWidth={1.6} />
            <line x1={36} y1={-10} x2={52} y2={-10} stroke={ink} strokeWidth={1.6} />
            <line x1={36} y1={10} x2={52} y2={10} stroke={ink} strokeWidth={1.6} />
            <line x1={36} y1={30} x2={52} y2={30} stroke={ink} strokeWidth={1.6} />
            <text x={0} y={-46} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label} [0–F]</text>
          </g>
        );
      }
      if (comp.variant === 'logic-out' || comp.variant === 'freq-meter') {
        const isFreq = comp.variant === 'freq-meter';
        return (
          <g>
            <line x1={-52} y1={0} x2={-28} y2={0} stroke={ink} strokeWidth={2} />
            <rect x={-28} y={-24} width={66} height={48} rx={8} fill="#0b1420" stroke={active ? live : ink} strokeWidth={2} />
            {isFreq ? (
              <text x={5} y={4} textAnchor="middle" fontSize={10} fill={active ? '#4ade80' : dim} fontWeight={800} fontFamily="var(--mono)">
                {d?.statusText ?? '0 Hz'}
              </text>
            ) : (
              <>
                <circle cx={5} cy={-2} r={12} fill={active ? '#22c55e' : '#1e293b'} stroke={active ? '#86efac' : '#475569'} strokeWidth={1.8} />
                <text x={5} y={2} textAnchor="middle" fontSize={12} fill="#fff" fontWeight={800} fontFamily="var(--mono)">
                  {active ? '1' : '0'}
                </text>
              </>
            )}
            <text x={5} y={-30} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
          </g>
        );
      }
      const isHi = comp.variant === 'high' || ((comp.variant === 'sender-switch' || comp.variant === 'sender-button' || comp.variant === 'clock') && !!d?.logicOut);
      return (
        <g>
          <rect x={-32} y={-24} width={64} height={48} rx={8} fill="#0b1420" stroke={isHi ? live : ink} strokeWidth={2} />
          <line x1={32} y1={0} x2={52} y2={0} stroke={ink} strokeWidth={2} />
          {comp.variant === 'clock' ? (
            <path d="M-16 6 L-16 -7 L-4 -7 L-4 6 L8 6 L8 -7 L18 -7" fill="none" stroke={isHi ? live : amber} strokeWidth={2.2} />
          ) : (
            <text x={0} y={6} textAnchor="middle" fontSize={16} fill={isHi ? '#4ade80' : '#94a3b8'} fontWeight={800} fontFamily="var(--mono)">
              {isHi ? '1' : '0'}
            </text>
          )}
          <text x={0} y={-30} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'flipflop': {
      const q = !!d?.qOut;
      const isEdge = comp.variant.endsWith('-ff');
      const title = comp.variant.toUpperCase();
      return (
        <g>
          <rect x={-42} y={-44} width={84} height={88} rx={6} fill="#0b1420" stroke={q ? live : ink} strokeWidth={2} />
          {comp.variant === 'sr-gated' || comp.variant === 'jk-latch' || comp.variant === 'jk-ff' ? (
            <>
              <line x1={-58} y1={-28} x2={-42} y2={-28} stroke={ink} strokeWidth={1.8} />
              <line x1={-58} y1={0} x2={-42} y2={0} stroke={ink} strokeWidth={1.8} />
              <line x1={-58} y1={28} x2={-42} y2={28} stroke={ink} strokeWidth={1.8} />
              {isEdge && <polyline points="-42,-5 -34,0 -42,5" fill="none" stroke={amber} strokeWidth={1.8} />}
            </>
          ) : (
            <>
              <line x1={-58} y1={-22} x2={-42} y2={-22} stroke={ink} strokeWidth={1.8} />
              <line x1={-58} y1={22} x2={-42} y2={22} stroke={ink} strokeWidth={1.8} />
              {isEdge && <polyline points="-42,17 -34,22 -42,27" fill="none" stroke={amber} strokeWidth={1.8} />}
            </>
          )}
          <line x1={42} y1={-22} x2={58} y2={-22} stroke={ink} strokeWidth={1.8} />
          <line x1={42} y1={22} x2={58} y2={22} stroke={ink} strokeWidth={1.8} />
          <text x={0} y={-4} textAnchor="middle" fontSize={10.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{title}</text>
          <text x={0} y={14} textAnchor="middle" fontSize={9.5} fill={q ? live : dim} fontWeight={800} fontFamily="var(--mono)">Q = {q ? '1' : '0'}</text>
          <text x={0} y={-50} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'digital_msi': {
      const title = comp.variant.toUpperCase();
      return (
        <g>
          <rect x={-46} y={-48} width={92} height={96} rx={7} fill="#0b1420" stroke={active ? live : ink} strokeWidth={2} />
          <rect x={-42} y={-44} width={84} height={88} rx={5} fill="none" stroke="#1e293b" strokeWidth={1} />
          <text x={0} y={-6} textAnchor="middle" fontSize={11} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{title}</text>
          <text x={0} y={12} textAnchor="middle" fontSize={8} fill={active ? live : dim} fontWeight={700} fontFamily="var(--mono)">
            {(d?.statusText ?? title).slice(0, 15)}
          </text>
          <text x={0} y={-54} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'digital_display': {
      const nib = d?.bits ?? 0;
      const isLit = !!d?.active;
      return (
        <g>
          <rect x={-32} y={-46} width={78} height={92} rx={7} fill="#050b12" stroke={isLit ? cyan : ink} strokeWidth={2} />
          <line x1={-59} y1={-36} x2={-32} y2={-36} stroke={ink} strokeWidth={1.6} />
          <line x1={-59} y1={-12} x2={-32} y2={-12} stroke={ink} strokeWidth={1.6} />
          <line x1={-59} y1={12} x2={-32} y2={12} stroke={ink} strokeWidth={1.6} />
          <line x1={-59} y1={36} x2={-32} y2={36} stroke={ink} strokeWidth={1.6} />
          {comp.variant === 'seg7' && <Seg7Glyph nibble={nib} x={7} y={0} scale={1.1} active={isLit} />}
          {comp.variant === 'seg14' && <Seg14Glyph nibble={nib} x={7} y={0} scale={1.1} active={isLit} />}
          {comp.variant === 'dot-matrix' && <DotMatrixGlyph nibble={nib} x={7} y={0} scale={1.1} active={isLit} />}
          <text x={7} y={-52} textAnchor="middle" fontSize={8.5} fill={cyan} fontWeight={800} fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    default:
      return null;
  }
}

export function DigitalWiringArt({ comp, solved, runtime }: { comp: WBComp; solved: WBSolved; runtime: WBRuntime }) {
  const sz = DIGITAL_WIRING_SIZE[comp.kit] ?? { w: 100, h: 80 };
  const d = solved.digital[comp.id];
  const a = solved.analog[comp.id];
  const active = !!d?.active || !!a?.active;
  const closed = comp.variant === 'el-switch'
    ? !!(comp.props.switchClosed || runtime.pressed[comp.id])
    : !!runtime.pressed[comp.id];

  return (
    <g>
      <rect
        x={-sz.w / 2}
        y={-sz.h / 2}
        width={sz.w}
        height={sz.h}
        rx={7}
        fill="#0d1724"
        stroke={active ? '#3fb950' : '#475569'}
        strokeWidth={1.8}
      />
      {comp.kit === 'digital_display' ? (
        comp.variant === 'seg7' ? (
          <Seg7Glyph nibble={d?.bits ?? 0} x={4} y={0} scale={0.98} active={!!d?.active} />
        ) : comp.variant === 'seg14' ? (
          <Seg14Glyph nibble={d?.bits ?? 0} x={4} y={0} scale={0.98} active={!!d?.active} />
        ) : (
          <DotMatrixGlyph nibble={d?.bits ?? 0} x={4} y={0} scale={0.98} active={!!d?.active} />
        )
      ) : comp.kit === 'digital_io' && comp.variant === 'seg7-switch' ? (
        <Seg7Glyph nibble={(comp.props.segDigit ?? 0) & 0xf} x={-4} y={0} scale={0.75} active />
      ) : comp.kit === 'el_switch' && comp.variant === 'bulb' ? (
        <g>
          {a?.ledOn && <circle cx={0} cy={-4} r={28} fill="#fde047" fillOpacity={0.34} className="wb-bulb-glow" pointerEvents="none" />}
          <circle cx={0} cy={-4} r={18} fill={a?.ledOn ? '#fde047' : '#1e293b'} fillOpacity={a?.ledOn ? 0.9 : 0.75} stroke={a?.ledOn ? '#fef08a' : '#64748b'} strokeWidth={1.8} />
          <path d="M -9 -10 L 9 2 M -9 2 L 9 -10" stroke={a?.ledOn ? '#ffffff' : '#64748b'} strokeWidth={1.6} />
          <text x={0} y={sz.h / 2 - 8} textAnchor="middle" fontSize={7.2} fill={a?.ledOn ? '#fef08a' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">
            {comp.label} · {a?.ledOn ? 'LIT' : 'OFF'}
          </text>
        </g>
      ) : comp.kit === 'el_switch' && comp.variant === 'buzzer' ? (
        <g>
          <path d="M -18 8 A 18 18 0 0 1 18 8 Z" fill={active ? '#fbbf24' : '#1e293b'} stroke={active ? '#fbbf24' : '#64748b'} strokeWidth={1.8} />
          {active && (
            <>
              <path d="M -11 -12 Q 0 -20 11 -12" fill="none" stroke="#fbbf24" strokeWidth={1.6} className="wb-buzzer-wave" />
              <path d="M -17 -17 Q 0 -27 17 -17" fill="none" stroke="#fbbf24" strokeWidth={1.5} className="wb-buzzer-wave w2" />
            </>
          )}
          <text x={0} y={sz.h / 2 - 8} textAnchor="middle" fontSize={7.2} fill={active ? '#fbbf24' : '#94a3b8'} fontWeight={700} fontFamily="var(--mono)">
            {comp.label} · {active ? 'BUZZ' : 'SILENT'}
          </text>
        </g>
      ) : (
        <>
          {/* Realistic DIP IC notch / PCB header detail */}
          <rect x={-sz.w / 2 + 6} y={-sz.h / 2 + 6} width={sz.w - 12} height={sz.h - 12} rx={4} fill="#111e2e" stroke="#263649" strokeWidth={1} />
          <circle cx={-sz.w / 2 + 13} cy={-sz.h / 2 + 13} r={2.2} fill={active ? '#3fb950' : '#334155'} className={comp.variant === 'ic-555' && active ? 'wb-pulse-dot' : undefined} />
          <text x={0} y={-6} textAnchor="middle" fontSize={9.5} fill="#e2e8f0" fontWeight={800} fontFamily="var(--mono)">
            {comp.label}
          </text>
          <text x={0} y={8} textAnchor="middle" fontSize={7.5} fill="#38bdf8" fontWeight={700} fontFamily="var(--mono)">
            {comp.variant.toUpperCase()}
          </text>
          <text x={0} y={20} textAnchor="middle" fontSize={7} fill={active || closed ? '#4ade80' : '#94a3b8'} fontFamily="var(--mono)">
            {(d?.statusText ?? a?.statusText ?? '').slice(0, 14)}
          </text>
        </>
      )}
    </g>
  );
}

export function DigitalLibraryIcon({ kit, variant, className }: { kit: Kit; variant: string; className?: string }) {
  return (
    <svg viewBox="0 0 64 52" className={className} aria-hidden="true">
      {kit === 'gnd' && (
        <g transform="translate(32 24)">
          <line x1={0} y1={-14} x2={0} y2={0} stroke="#3fb950" strokeWidth={2.2} />
          <line x1={-14} y1={0} x2={14} y2={0} stroke="#3fb950" strokeWidth={2.4} />
          <line x1={-9} y1={6} x2={9} y2={6} stroke="#3fb950" strokeWidth={2} />
          <line x1={-4} y1={12} x2={4} y2={12} stroke="#3fb950" strokeWidth={2} />
        </g>
      )}
      {kit === 'sig_source' && (
        <g transform="translate(32 26)">
          <circle cx={0} cy={0} r={16} fill="#0b1420" stroke="#fbbf24" strokeWidth={1.8} />
          <text x={0} y={4} textAnchor="middle" fontSize={9.5} fill="#fbbf24" fontWeight={800} fontFamily="var(--mono)">
            {variant.startsWith('sig-') ? variant.slice(4, 7).toUpperCase() : variant === 'battery' ? 'BAT' : variant === 'vcc-rail' ? '+V' : variant.includes('ac') ? '~' : '⎓'}
          </text>
        </g>
      )}
      {kit === 'logic_gate' && (
        <g transform="translate(32 26) scale(0.46)">
          <GatePath variant={variant} />
        </g>
      )}
      {kit === 'digital_display' && (
        <g transform="translate(32 26)">
          <rect x={-16} y={-20} width={32} height={40} rx={4} fill="#050b12" stroke="#38bdf8" strokeWidth={1.5} />
          {variant === 'dot-matrix'
            ? <DotMatrixGlyph nibble={8} scale={0.55} active />
            : variant === 'seg14'
              ? <Seg14Glyph nibble={10} scale={0.62} active />
              : <Seg7Glyph nibble={8} scale={0.62} active />}
        </g>
      )}
      {(kit === 'el_comp' || kit === 'el_switch' || kit === 'digital_io' || kit === 'flipflop' || kit === 'digital_msi') && (
        <g transform="translate(32 26)">
          <rect x={-20} y={-15} width={40} height={30} rx={4} fill="#0b1420" stroke="#38bdf8" strokeWidth={1.6} />
          <text x={0} y={4} textAnchor="middle" fontSize={8} fill="#e6edf3" fontWeight={800} fontFamily="var(--mono)">
            {variant.replace('el-', '').slice(0, 6).toUpperCase()}
          </text>
        </g>
      )}
    </svg>
  );
}

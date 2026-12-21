/* IEC / IEEE schematic symbols, 2D physical module artwork, and Add-Library SVG icons for:
   1. Sensors & Signal Conditioning
   2. Measurement, Instrumentation, DAQ & Power Regulation
   3. DC Machines & Stator / Rotor Sub-Assemblies
   4. Analog Electronics (Passives, Semiconductors, Op-Amps, Functional Blocks) */

import type { CSSProperties } from 'react';
import type { Kit, WBComp, WBRuntime, WBSolved } from './model';
import { EXTRA_WIRING_SIZE, DIGITAL_KITS } from './electronicsData';
import { IEC, IecDeviceTag, IecTermMark } from './IecSymbols';
import { DigitalLibraryIcon, DigitalSchematicSymbol, DigitalWiringArt } from './DigitalSymbols';
import { LedGlow } from './LedGlow';

const LED_PALETTE: Record<string, string> = {
  'led-red': '#ef4444',
  'led-green': '#22c55e',
  'led-blue': '#3b82f6',
  'led-yellow': '#eab308',
  'led-white': '#f8fafc',
  led: '#22c55e',
};

interface ArtProps {
  comp: WBComp;
  solved: WBSolved;
  runtime: WBRuntime;
}

const fmtFreq = (f?: number) => {
  if (!f) return '';
  return f >= 1000 ? `${(f / 1000).toFixed(1)}kHz` : `${Math.round(f)}Hz`;
};

const fmtOhm = (r?: number) => {
  const val = r ?? 1000;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(2)}MΩ`;
  if (val >= 1000) return `${(val / 1000).toFixed(1)}kΩ`;
  return `${val}Ω`;
};

const resistorBands = (ohm: number): [string, string, string] => {
  const colors = ['#1f2937', '#7c2d12', '#ef4444', '#f97316', '#eab308', '#22c55e', '#3b82f6', '#a855f7', '#6b7280', '#f8fafc'];
  if (ohm <= 0) return [colors[0], colors[0], colors[0]];
  const exp = Math.max(0, Math.min(7, Math.floor(Math.log10(ohm)) - 1));
  const sig = Math.round(ohm / Math.pow(10, exp));
  const d1 = Math.min(9, Math.max(0, Math.floor(sig / 10)));
  const d2 = Math.min(9, Math.max(0, sig % 10));
  return [colors[d1], colors[d2], colors[exp]];
};

/* ============================================================================
   1. SCHEMATIC LINE ART (Aligned to extraTerminalDefs coordinates)
   ============================================================================ */

export function ElectronicSchematicSymbol({ comp, solved, runtime, symbolStd = 'iec' }: ArtProps & { symbolStd?: 'iec' | 'ansi' }) {
  if (DIGITAL_KITS.includes(comp.kit)) {
    return <DigitalSchematicSymbol comp={comp} solved={solved} runtime={runtime} />;
  }
  const rd = solved.analog[comp.id];
  const active = !!rd?.active;
  const col = rd?.warning ? IEC.trip : active ? '#38bdf8' : IEC.ink;
  const sub = rd?.statusText;

  switch (comp.kit) {
    case 'dc_supply': {
      const isDual = comp.variant === 'dual-rail';
      const isAc = comp.variant === 'ac-func';
      return (
        <g>
          <rect x={-52} y={-52} width={104} height={104} rx={6} fill="#101822" stroke={active ? '#f59e0b' : IEC.ink} strokeWidth={1.8} />
          <IecDeviceTag x={0} y={-58} label={comp.label} anchor="middle" color="#f59e0b" />
          <text x={-6} y={-24} textAnchor="middle" fontSize={11} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {isDual ? '±DC' : isAc ? 'AC ~' : '+DC'}
          </text>
          {isAc ? (
            <path d="M -28 8 Q -18 -8 -8 8 T 12 8" fill="none" stroke="#38bdf8" strokeWidth={2.2} />
          ) : (
            <g>
              <line x1={-26} y1={2} x2={4} y2={2} stroke="#f59e0b" strokeWidth={2.5} />
              <line x1={-18} y1={10} x2={-4} y2={10} stroke="#60a5fa" strokeWidth={2.5} />
              <line x1={-26} y1={18} x2={4} y2={18} stroke="#f59e0b" strokeWidth={2.5} />
            </g>
          )}
          <text x={-6} y={38} textAnchor="middle" fontSize={8.5} fill={IEC.sub} fontFamily="var(--mono)">
            {sub ?? ''}
          </text>
          {isDual ? (
            <>
              <line x1={52} y1={-32} x2={60} y2={-32} stroke="#f59e0b" strokeWidth={2} />
              <line x1={52} y1={0} x2={60} y2={0} stroke="#60a5fa" strokeWidth={2} />
              <line x1={52} y1={32} x2={60} y2={32} stroke="#a78bfa" strokeWidth={2} />
              <IecTermMark x={46} y={-29} text="+V" align="end" />
              <IecTermMark x={46} y={3} text="GND" align="end" />
              <IecTermMark x={46} y={35} text="−V" align="end" />
            </>
          ) : (
            <>
              <line x1={52} y1={-24} x2={60} y2={-24} stroke={isAc ? '#38bdf8' : '#f59e0b'} strokeWidth={2} />
              <line x1={52} y1={24} x2={60} y2={24} stroke="#60a5fa" strokeWidth={2} />
              <IecTermMark x={46} y={-21} text={isAc ? 'SIG' : '+'} align="end" />
              <IecTermMark x={46} y={27} text={isAc ? 'GND' : '−'} align="end" />
            </>
          )}
        </g>
      );
    }

    case 'resistor': {
      const hasWiper = comp.variant === 'potentiometer' || comp.variant === 'trimmer' || comp.variant === 'divider';
      const rVal = comp.props.resistance ?? 1000;
      return (
        <g>
          <IecDeviceTag x={0} y={-22 - (hasWiper ? 20 : 0)} label={comp.label} anchor="middle" />
          <line x1={-48} y1={0} x2={-26} y2={0} stroke={col} strokeWidth={IEC.sw} />
          <line x1={26} y1={0} x2={48} y2={0} stroke={col} strokeWidth={IEC.sw} />
          {symbolStd === 'ansi' ? (
            <path
              d="M -26 0 L -22 -9 L -14 9 L -6 -9 L 2 9 L 10 -9 L 18 9 L 22 -9 L 26 0"
              fill="none"
              stroke={col}
              strokeWidth={IEC.sw}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <rect x={-26} y={-9} width={52} height={18} fill={IEC.bg} stroke={col} strokeWidth={IEC.sw} />
          )}
          {hasWiper && (
            <g>
              <line x1={0} y1={-36} x2={0} y2={-13} stroke="#38bdf8" strokeWidth={1.9} />
              <path d="M -5 -16 L 0 -9 L 5 -16" fill="none" stroke="#38bdf8" strokeWidth={1.9} strokeLinecap="round" />
              <IecTermMark x={7} y={-26} text={comp.variant === 'divider' ? 'OUT' : 'W'} />
            </g>
          )}
          <IecTermMark x={-38} y={-6} text="1" align="middle" />
          <IecTermMark x={38} y={-6} text="2" align="middle" />
          <text x={0} y={22} textAnchor="middle" fontSize={8.5} fill={IEC.sub} fontFamily="var(--mono)">
            {fmtOhm(rVal)}{hasWiper ? ` · ${comp.props.positionPct ?? 50}%` : ''}
          </text>
        </g>
      );
    }

    case 'capacitor': {
      const pol = comp.variant === 'electrolytic' || comp.variant === 'tantalum';
      const cap = comp.props.capUf ?? 0.1;
      const capTxt = cap >= 1 ? `${cap} µF` : `${Math.round(cap * 1000)} nF`;
      return (
        <g>
          <IecDeviceTag x={0} y={-22} label={comp.label} anchor="middle" />
          <line x1={-44} y1={0} x2={-6} y2={0} stroke={col} strokeWidth={IEC.sw} />
          <line x1={6} y1={0} x2={44} y2={0} stroke={col} strokeWidth={IEC.sw} />
          <line x1={-6} y1={-16} x2={-6} y2={16} stroke={col} strokeWidth={2.4} />
          {pol ? (
            <>
              <path d="M 10 -16 Q 3 0 10 16" fill="none" stroke={col} strokeWidth={2.2} />
              <text x={-16} y={-10} fontSize={10} fill="#f59e0b" fontWeight={800}>+</text>
            </>
          ) : (
            <line x1={6} y1={-16} x2={6} y2={16} stroke={col} strokeWidth={2.4} />
          )}
          <IecTermMark x={-34} y={-6} text={pol ? '+' : '1'} align="middle" />
          <IecTermMark x={34} y={-6} text={pol ? '−' : '2'} align="middle" />
          <text x={0} y={28} textAnchor="middle" fontSize={8.5} fill={IEC.sub} fontFamily="var(--mono)">{capTxt}</text>
        </g>
      );
    }

    case 'inductor': {
      const mh = comp.props.indMh ?? 10;
      return (
        <g>
          <IecDeviceTag x={0} y={-20} label={comp.label} anchor="middle" />
          <line x1={-48} y1={0} x2={-28} y2={0} stroke={col} strokeWidth={IEC.sw} />
          <path
            d="M -28 0 A 7 8 0 0 1 -14 0 A 7 8 0 0 1 0 0 A 7 8 0 0 1 14 0 A 7 8 0 0 1 28 0"
            fill="none"
            stroke={col}
            strokeWidth={IEC.sw}
          />
          <line x1={-24} y1={-12} x2={24} y2={-12} stroke={IEC.dim} strokeWidth={1.6} />
          <line x1={28} y1={0} x2={48} y2={0} stroke={col} strokeWidth={IEC.sw} />
          <text x={0} y={22} textAnchor="middle" fontSize={8.5} fill={IEC.sub} fontFamily="var(--mono)">{mh} mH</text>
        </g>
      );
    }

    case 'transformer': {
      const ratio = comp.props.ratio ?? 0.1;
      const isCt = comp.variant === 'center-tap';
      const secTop = isCt ? -32 : -28;
      const secBot = isCt ? 32 : 28;
      return (
        <g>
          <IecDeviceTag x={0} y={-44} label={comp.label} anchor="middle" />
          <line x1={-56} y1={-28} x2={-22} y2={-28} stroke={col} strokeWidth={IEC.sw} />
          <line x1={-56} y1={28} x2={-22} y2={28} stroke={col} strokeWidth={IEC.sw} />
          <path d="M -22 -28 A 7 7 0 0 1 -22 -14 A 7 7 0 0 1 -22 0 A 7 7 0 0 1 -22 14 A 7 7 0 0 1 -22 28" fill="none" stroke={col} strokeWidth={IEC.sw} />
          <line x1={-4} y1={-32} x2={-4} y2={32} stroke={IEC.dim} strokeWidth={1.8} />
          <line x1={4} y1={-32} x2={4} y2={32} stroke={IEC.dim} strokeWidth={1.8} />
          <path d={`M 22 ${secTop} A 7 8 0 0 0 22 ${secTop + 16} A 7 8 0 0 0 22 0 A 7 8 0 0 0 22 ${secBot - 16} A 7 8 0 0 0 22 ${secBot}`} fill="none" stroke={col} strokeWidth={IEC.sw} />
          <line x1={22} y1={secTop} x2={56} y2={secTop} stroke={col} strokeWidth={IEC.sw} />
          {isCt && <line x1={22} y1={0} x2={56} y2={0} stroke="#f59e0b" strokeWidth={IEC.sw} />}
          <line x1={22} y1={secBot} x2={56} y2={secBot} stroke={col} strokeWidth={IEC.sw} />
          <IecTermMark x={-44} y={-33} text="P1" align="middle" />
          <IecTermMark x={-44} y={38} text="P2" align="middle" />
          <IecTermMark x={44} y={secTop - 5} text="S1" align="middle" />
          {isCt && <IecTermMark x={44} y={-5} text="CT" align="middle" />}
          <IecTermMark x={44} y={secBot + 10} text="S2" align="middle" />
          <text x={0} y={46} textAnchor="middle" fontSize={8.5} fill={IEC.sub} fontFamily="var(--mono)">1:{ratio}</text>
        </g>
      );
    }

    case 'diode': {
      const v = comp.variant;
      const isLed = v === 'led' || v.startsWith('led-');
      const ledCol = LED_PALETTE[v] ?? '#4ade80';
      const lit = !!rd?.ledOn;
      const dCol = lit ? ledCol : isLed ? ledCol : active ? '#38bdf8' : IEC.ink;
      return (
        <g>
          <IecDeviceTag x={0} y={-24} label={comp.label} anchor="middle" />
          {lit && <LedGlow color={ledCol} r={22} hot />}
          <line x1={-44} y1={0} x2={-12} y2={0} stroke={dCol} strokeWidth={IEC.sw} />
          <line x1={12} y1={0} x2={44} y2={0} stroke={dCol} strokeWidth={IEC.sw} />
          <polygon points="-12,-13 -12,13 12,0" fill={lit ? ledCol : IEC.bg} fillOpacity={lit ? 0.75 : 1} stroke={dCol} strokeWidth={IEC.sw} />
          {v === 'zener' ? (
            <path d="M 8 -14 L 12 -12 L 12 12 L 16 14" fill="none" stroke={dCol} strokeWidth={2.2} />
          ) : v === 'clamping' ? (
            <path d="M 8 -13 H 12 V 13 H 16 V 9" fill="none" stroke={dCol} strokeWidth={2.2} />
          ) : v === 'tvs' ? (
            <g>
              <polygon points="12,-13 12,13 0,0" fill={IEC.bg} stroke={dCol} strokeWidth={1.6} />
              <line x1={0} y1={-13} x2={0} y2={13} stroke="#f59e0b" strokeWidth={2} />
            </g>
          ) : (
            <line x1={12} y1={-13} x2={12} y2={13} stroke={dCol} strokeWidth={2.4} />
          )}
          {isLed && (
            <g stroke={lit ? ledCol : IEC.sub} strokeWidth={1.6}>
              <line x1={2} y1={-15} x2={10} y2={-23} />
              <line x1={10} y1={-12} x2={18} y2={-20} />
            </g>
          )}
          <IecTermMark x={-34} y={-6} text="A" align="middle" />
          <IecTermMark x={34} y={-6} text="K" align="middle" />
          <text x={0} y={26} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">
            {v === 'zener' || v === 'tvs' ? `${comp.props.zenerV ?? 5.1}V` : v.toUpperCase()}
          </text>
        </g>
      );
    }

    case 'transistor': {
      const isFet = comp.variant === 'n-mosfet' || comp.variant === 'p-mosfet' || comp.variant === 'jfet';
      const isP = comp.variant === 'pnp' || comp.variant === 'p-mosfet';
      const tCol = active ? '#4ade80' : IEC.ink;
      return (
        <g>
          <IecDeviceTag x={-36} y={-32} label={comp.label} anchor="start" />
          <circle cx={6} cy={0} r={28} fill="none" stroke={tCol} strokeWidth={1.6} strokeOpacity={0.65} />
          <line x1={-48} y1={0} x2={-8} y2={0} stroke={tCol} strokeWidth={IEC.sw} />
          <line x1={-8} y1={-16} x2={-8} y2={16} stroke={tCol} strokeWidth={2.8} />
          <line x1={-8} y1={-8} x2={20} y2={-24} stroke={tCol} strokeWidth={IEC.sw} />
          <line x1={20} y1={-24} x2={20} y2={-48} stroke={tCol} strokeWidth={IEC.sw} />
          <line x1={-8} y1={8} x2={20} y2={24} stroke={tCol} strokeWidth={IEC.sw} />
          <line x1={20} y1={24} x2={20} y2={48} stroke={tCol} strokeWidth={IEC.sw} />
          {/* Direction / channel arrow */}
          <polygon points={isP ? '6,10 12,18 2,18' : '18,22 10,16 14,12'} fill={tCol} />
          <IecTermMark x={-40} y={-6} text={isFet ? 'G' : 'B'} />
          <IecTermMark x={26} y={-36} text={isFet ? 'D' : 'C'} />
          <IecTermMark x={26} y={42} text={isFet ? 'S' : 'E'} />
          <text x={-36} y={36} fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{comp.variant.toUpperCase()}</text>
        </g>
      );
    }

    case 'bridge_rect': {
      return (
        <g>
          <IecDeviceTag x={0} y={-46} label={comp.label} anchor="middle" />
          <rect x={-38} y={-38} width={76} height={76} rx={6} fill="#101822" stroke={active ? '#f59e0b' : IEC.ink} strokeWidth={1.8} />
          <polygon points="0,-24 24,0 0,24 -24,0" fill="none" stroke={active ? '#38bdf8' : IEC.ink} strokeWidth={1.8} />
          <circle cx={0} cy={-24} r={2.5} fill="#38bdf8" />
          <circle cx={0} cy={24} r={2.5} fill="#38bdf8" />
          <circle cx={-24} cy={0} r={2.5} fill="#f59e0b" />
          <circle cx={24} cy={0} r={2.5} fill="#60a5fa" />
          <line x1={-54} y1={-24} x2={-38} y2={-24} stroke={col} strokeWidth={2} />
          <line x1={-54} y1={24} x2={-38} y2={24} stroke={col} strokeWidth={2} />
          <line x1={38} y1={-24} x2={54} y2={-24} stroke="#f59e0b" strokeWidth={2} />
          <line x1={38} y1={24} x2={54} y2={24} stroke="#60a5fa" strokeWidth={2} />
          <IecTermMark x={-48} y={-28} text="AC1" />
          <IecTermMark x={-48} y={35} text="AC2" />
          <IecTermMark x={42} y={-28} text="+" />
          <IecTermMark x={42} y={35} text="−" />
          <text x={0} y={48} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? 'BRIDGE'}</text>
        </g>
      );
    }

    case 'opamp': {
      return (
        <g>
          <IecDeviceTag x={-44} y={-44} label={comp.label} anchor="start" />
          <line x1={-58} y1={-24} x2={-34} y2={-24} stroke={col} strokeWidth={IEC.sw} />
          <line x1={-58} y1={24} x2={-34} y2={24} stroke={col} strokeWidth={IEC.sw} />
          <line x1={38} y1={0} x2={58} y2={0} stroke={active ? '#4ade80' : col} strokeWidth={IEC.sw} />
          <line x1={0} y1={-52} x2={0} y2={-21} stroke="#f59e0b" strokeWidth={1.6} />
          <line x1={0} y1={21} x2={0} y2={52} stroke="#a78bfa" strokeWidth={1.6} />
          <polygon points="-34,-40 -34,40 38,0" fill="#101822" stroke={active ? '#38bdf8' : IEC.ink} strokeWidth={2} strokeLinejoin="round" />
          <text x={-26} y={-19} fontSize={12} fill="#4ade80" fontWeight={800}>+</text>
          <text x={-25} y={28} fontSize={13} fill="#f87171" fontWeight={800}>−</text>
          <text x={-8} y={4} textAnchor="middle" fontSize={8} fill="#93c5fd" fontFamily="var(--mono)">
            {comp.variant === 'comparator' ? 'CMP' : comp.variant === 'schmitt' ? 'ST' : `×${comp.props.gain ?? 10}`}
          </text>
          <text x={18} y={-24} textAnchor="start" fontSize={7.8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? ''}</text>
        </g>
      );
    }

    case 'filter_block': {
      const fc = comp.props.fcHz ?? 1000;
      return (
        <g>
          <IecDeviceTag x={0} y={-40} label={comp.label} anchor="middle" />
          <rect x={-44} y={-34} width={88} height={68} rx={6} fill="#101822" stroke={col} strokeWidth={1.8} />
          <line x1={-58} y1={0} x2={-44} y2={0} stroke={col} strokeWidth={2} />
          <line x1={44} y1={0} x2={58} y2={0} stroke={col} strokeWidth={2} />
          <line x1={0} y1={34} x2={0} y2={46} stroke="#60a5fa" strokeWidth={2} />
          <path d="M -30 -12 Q -12 -18 0 -12 T 30 -12" fill="none" stroke={comp.variant === 'high-pass' ? IEC.dim : '#38bdf8'} strokeWidth={1.8} />
          <path d="M -30 4 Q -12 -2 0 4 T 30 4" fill="none" stroke={comp.variant === 'band-stop' ? '#f87171' : '#38bdf8'} strokeWidth={1.8} />
          <path d="M -30 20 Q -12 14 0 20 T 30 20" fill="none" stroke={comp.variant === 'low-pass' ? IEC.dim : '#38bdf8'} strokeWidth={1.8} />
          <text x={0} y={-21} textAnchor="middle" fontSize={7.5} fill="#cbd5e1" fontFamily="var(--mono)">
            {comp.variant.toUpperCase()} · {fmtFreq(fc)}
          </text>
          <IecTermMark x={-55} y={-6} text="IN" />
          <IecTermMark x={46} y={-6} text="OUT" />
        </g>
      );
    }

    case 'regulator': {
      return (
        <g>
          <IecDeviceTag x={0} y={-38} label={comp.label} anchor="middle" />
          <rect x={-42} y={-30} width={84} height={60} rx={5} fill="#101822" stroke={active ? '#4ade80' : col} strokeWidth={1.8} />
          <line x1={-54} y1={0} x2={-42} y2={0} stroke={col} strokeWidth={2} />
          <line x1={42} y1={0} x2={54} y2={0} stroke={active ? '#4ade80' : col} strokeWidth={2} />
          <line x1={0} y1={30} x2={0} y2={44} stroke="#60a5fa" strokeWidth={2} />
          <text x={0} y={-6} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.variant.toUpperCase()}
          </text>
          <text x={0} y={10} textAnchor="middle" fontSize={9} fill={IEC.sub} fontFamily="var(--mono)">
            {(comp.props.regV ?? 5).toFixed(1)} V REG
          </text>
          <IecTermMark x={-52} y={-6} text="IN" />
          <IecTermMark x={44} y={-6} text="OUT" />
          <IecTermMark x={5} y={40} text={comp.variant === 'lm317' || comp.variant === 'lm337' ? 'ADJ' : 'GND'} />
        </g>
      );
    }

    case 'cond_block': {
      const isMux = comp.variant === 'mux';
      const is4 = comp.variant === 'isolator' || comp.variant === 'demodulator' || comp.variant === 'ov-oc-guard';
      return (
        <g>
          <IecDeviceTag x={0} y={-44} label={comp.label} anchor="middle" />
          <rect x={-46} y={-38} width={92} height={76} rx={6} fill="#101822" stroke={col} strokeWidth={1.8} />
          {isMux ? (
            <>
              {[-30, -10, 10, 30].map((y, idx) => (
                <g key={y}>
                  <line x1={-60} y1={y} x2={-46} y2={y} stroke={comp.props.muxCh === idx ? '#4ade80' : col} strokeWidth={2} />
                  <IecTermMark x={-42} y={y + 3} text={`I${idx}`} />
                </g>
              ))}
              <line x1={46} y1={0} x2={60} y2={0} stroke="#4ade80" strokeWidth={2} />
              <line x1={0} y1={38} x2={0} y2={50} stroke="#60a5fa" strokeWidth={2} />
            </>
          ) : is4 ? (
            <>
              <line x1={-60} y1={-22} x2={-46} y2={-22} stroke={col} strokeWidth={2} />
              <line x1={-60} y1={22} x2={-46} y2={22} stroke={col} strokeWidth={2} />
              <line x1={46} y1={-22} x2={60} y2={-22} stroke="#4ade80" strokeWidth={2} />
              <line x1={46} y1={22} x2={60} y2={22} stroke="#60a5fa" strokeWidth={2} />
              {comp.variant === 'isolator' && <line x1={0} y1={-28} x2={0} y2={28} stroke="#f59e0b" strokeDasharray="4 3" strokeWidth={1.8} />}
            </>
          ) : (
            <>
              <line x1={-60} y1={-18} x2={-46} y2={-18} stroke={col} strokeWidth={2} />
              <line x1={-60} y1={22} x2={-46} y2={22} stroke="#60a5fa" strokeWidth={2} />
              <line x1={0} y1={-50} x2={0} y2={-38} stroke="#f59e0b" strokeWidth={2} />
              <line x1={46} y1={0} x2={60} y2={0} stroke="#4ade80" strokeWidth={2} />
            </>
          )}
          <text x={0} y={-2} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.variant.toUpperCase()}
          </text>
          <text x={0} y={14} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">
            {sub ?? ''}
          </text>
        </g>
      );
    }

    case 'sensor': {
      const v = comp.variant;
      const is2 = v === 'thermistor-ntc' || v === 'thermistor-ptc' || v === 'ldr';
      const isAcc = v === 'sensor-nut' || v === 'sensor-nipple' || v === 'shutoff-valve' || v === 'sensor-plug' || v === 'protective-cover';
      const isLvdt = v === 'lvdt';
      if (is2) {
        return (
          <g>
            <IecDeviceTag x={0} y={-26} label={comp.label} anchor="middle" />
            <line x1={-54} y1={0} x2={-26} y2={0} stroke={col} strokeWidth={IEC.sw} />
            <line x1={26} y1={0} x2={54} y2={0} stroke={col} strokeWidth={IEC.sw} />
            <rect x={-26} y={-10} width={52} height={20} fill={IEC.bg} stroke={col} strokeWidth={IEC.sw} />
            <line x1={-18} y1={16} x2={16} y2={-16} stroke="#f59e0b" strokeWidth={1.8} />
            <text x={20} y={-14} fontSize={8} fill="#f59e0b" fontWeight={700}>{v === 'ldr' ? 'λ' : 'θ°'}</text>
            <text x={0} y={28} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? ''}</text>
          </g>
        );
      }
      if (isAcc) {
        const closed = v === 'shutoff-valve' && comp.props.valveOpen === false;
        return (
          <g>
            <IecDeviceTag x={0} y={-34} label={comp.label} anchor="middle" />
            <line x1={-54} y1={0} x2={-26} y2={0} stroke={col} strokeWidth={IEC.sw} />
            <line x1={26} y1={0} x2={54} y2={0} stroke={col} strokeWidth={IEC.sw} />
            {v === 'shutoff-valve' ? (
              <g>
                <polygon points="-24,-14 0,0 -24,14" fill={closed ? 'rgba(248,81,73,0.28)' : 'rgba(74,222,128,0.22)'} stroke={closed ? '#f85149' : '#4ade80'} strokeWidth={2} />
                <polygon points="24,-14 0,0 24,14" fill={closed ? 'rgba(248,81,73,0.28)' : 'rgba(74,222,128,0.22)'} stroke={closed ? '#f85149' : '#4ade80'} strokeWidth={2} />
                <line x1={0} y1={0} x2={0} y2={-20} stroke={closed ? '#f85149' : '#4ade80'} strokeWidth={2} />
                <line x1={-12} y1={-20} x2={12} y2={-20} stroke={closed ? '#f85149' : '#4ade80'} strokeWidth={3} strokeLinecap="round" />
              </g>
            ) : (
              <rect x={-28} y={-18} width={56} height={36} rx={4} fill="#101822" stroke="#94a3b8" strokeWidth={1.8} />
            )}
            <text x={0} y={29} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">
              {v.replace('sensor-', '').replace('-', ' ').toUpperCase()}
            </text>
          </g>
        );
      }
      if (isLvdt) {
        return (
          <g>
            <IecDeviceTag x={0} y={-42} label={comp.label} anchor="middle" />
            <rect x={-42} y={-34} width={84} height={68} rx={6} fill="#101822" stroke={col} strokeWidth={1.8} />
            <line x1={-58} y1={-22} x2={-42} y2={-22} stroke={col} strokeWidth={2} />
            <line x1={-58} y1={22} x2={-42} y2={22} stroke={col} strokeWidth={2} />
            <line x1={42} y1={-22} x2={58} y2={-22} stroke="#4ade80" strokeWidth={2} />
            <line x1={42} y1={22} x2={58} y2={22} stroke="#60a5fa" strokeWidth={2} />
            <line x1={0} y1={-24} x2={0} y2={24} stroke="#f59e0b" strokeWidth={4} />
            <text x={0} y={46} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? 'LVDT'}</text>
          </g>
        );
      }
      return (
        <g>
          <IecDeviceTag x={0} y={-42} label={comp.label} anchor="middle" />
          <rect x={-44} y={-34} width={88} height={68} rx={6} fill="#101822" stroke={col} strokeWidth={1.8} />
          <line x1={-58} y1={-22} x2={-44} y2={-22} stroke="#f59e0b" strokeWidth={2} />
          <line x1={-58} y1={22} x2={-44} y2={22} stroke="#60a5fa" strokeWidth={2} />
          <line x1={44} y1={0} x2={58} y2={0} stroke="#4ade80" strokeWidth={2} />
          <text x={0} y={-4} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {v.replace('-electrode', '').toUpperCase()}
          </text>
          <text x={0} y={12} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? ''}</text>
        </g>
      );
    }

    case 'daq_block': {
      const isReadout = comp.variant === 'digital-display' || comp.variant === 'analog-meter';
      return (
        <g>
          <IecDeviceTag x={-48} y={-44} label={comp.label} anchor="start" />
          <rect x={-50} y={-38} width={100} height={76} rx={6} fill="#0c1520" stroke={active ? '#38bdf8' : IEC.ink} strokeWidth={1.9} />
          {isReadout ? (
            <>
              <line x1={-64} y1={-20} x2={-50} y2={-20} stroke="#f59e0b" strokeWidth={2} />
              <line x1={-64} y1={20} x2={-50} y2={20} stroke="#60a5fa" strokeWidth={2} />
              <IecTermMark x={-46} y={-17} text="+" />
              <IecTermMark x={-46} y={23} text="−" />
            </>
          ) : (
            <>
              <line x1={-64} y1={-20} x2={-50} y2={-20} stroke={col} strokeWidth={2} />
              <line x1={-64} y1={22} x2={-50} y2={22} stroke="#60a5fa" strokeWidth={2} />
              <line x1={0} y1={-52} x2={0} y2={-38} stroke="#f59e0b" strokeWidth={2} />
              <line x1={50} y1={0} x2={64} y2={0} stroke="#4ade80" strokeWidth={2} />
            </>
          )}
          <text x={0} y={-8} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#93c5fd" fontFamily="var(--mono)">
            {comp.variant.toUpperCase()}
          </text>
          <text x={0} y={12} textAnchor="middle" fontSize={10} fontWeight={700} fill="#4ade80" fontFamily="var(--mono)">
            {sub ?? 'READY'}
          </text>
        </g>
      );
    }

    case 'dc_machine': {
      const running = active && (rd?.rpm ?? 0) > 10;
      const warn = rd?.warning;
      const spinCls = running ? (rd?.dir === -1 ? 'wb-spin-ccw' : 'wb-spin-cw') : '';
      return (
        <g>
          <IecDeviceTag x={-60} y={14} label={comp.label} anchor="end" />
          {/* Top lead-outs A1, A2, F1, F2 */}
          {([-44, -12, 20, 52] as const).map((lx, idx) => (
            <line key={lx} x1={lx} y1={-66} x2={lx} y2={-34} stroke={idx < 2 ? '#f59e0b' : '#38bdf8'} strokeWidth={2} />
          ))}
          <line x1={40} y1={44} x2={68} y2={44} stroke={IEC.pe} strokeWidth={2} strokeDasharray="3 2" />
          {/* Armature circle + brush blocks + stator field winding */}
          <circle cx={-28} cy={12} r={28} fill="#101822" stroke={warn ? IEC.trip : running ? '#4ade80' : IEC.ink} strokeWidth={2.2} />
          <rect x={-32} y={-20} width={8} height={6} fill="#cbd5e1" />
          <rect x={-32} y={38} width={8} height={6} fill="#cbd5e1" />
          <g transform="translate(-28 12)">
            <g className={spinCls}>
              <line x1={0} y1={-22} x2={0} y2={22} stroke="transparent" />
              <line x1={-22} y1={0} x2={22} y2={0} stroke="transparent" />
              <path d="M 0 -16 L 5 0 L 0 16 L -5 0 Z" fill="none" stroke={running ? '#4ade80' : '#64748b'} strokeWidth={1.4} />
            </g>
            <text x={0} y={4} textAnchor="middle" fontSize={12} fontWeight={800} fill={running ? '#4ade80' : IEC.ink} fontFamily="var(--mono)">M</text>
          </g>
          {/* Field coil loops */}
          <path d="M 20 -34 L 20 -12 A 7 7 0 0 1 20 2 A 7 7 0 0 1 20 16 A 7 7 0 0 1 20 30 L 52 30 L 52 -34" fill="none" stroke="#38bdf8" strokeWidth={2} />
          <text x={12} y={58} textAnchor="middle" fontSize={8.5} fill={warn ? IEC.trip : IEC.sub} fontFamily="var(--mono)">
            {sub ?? comp.variant.toUpperCase()}
          </text>
        </g>
      );
    }

    case 'dc_part': {
      const terms4 = comp.variant === 'rotating-rectifier' || comp.variant === 'terminal-box';
      return (
        <g>
          <IecDeviceTag x={0} y={-40} label={comp.label} anchor="middle" />
          <rect x={-44} y={-32} width={88} height={64} rx={6} fill="#101822" stroke={active ? '#f59e0b' : IEC.ink} strokeWidth={1.8} />
          {terms4 ? (
            <>
              <line x1={-56} y1={-20} x2={-44} y2={-20} stroke={col} strokeWidth={2} />
              <line x1={-56} y1={20} x2={-44} y2={20} stroke={col} strokeWidth={2} />
              <line x1={44} y1={-20} x2={56} y2={-20} stroke="#4ade80" strokeWidth={2} />
              <line x1={44} y1={20} x2={56} y2={20} stroke="#60a5fa" strokeWidth={2} />
            </>
          ) : (
            <>
              <line x1={-56} y1={0} x2={-44} y2={0} stroke={col} strokeWidth={2} />
              <line x1={44} y1={0} x2={56} y2={0} stroke={col} strokeWidth={2} />
            </>
          )}
          <text x={0} y={-4} textAnchor="middle" fontSize={9} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.variant.replace('-', ' ').toUpperCase()}
          </text>
          <text x={0} y={12} textAnchor="middle" fontSize={8} fill={IEC.sub} fontFamily="var(--mono)">{sub ?? ''}</text>
        </g>
      );
    }

    default:
      return null;
  }
}

/* ============================================================================
   2. 2D WIRING MODULE ARTWORK (Aligned to EXTRA_WIRING_SIZE footprints)
   ============================================================================ */

export function ElectronicWiringArt({ comp, solved, runtime }: ArtProps) {
  if (DIGITAL_KITS.includes(comp.kit)) {
    return <DigitalWiringArt comp={comp} solved={solved} runtime={runtime} />;
  }
  const sz = EXTRA_WIRING_SIZE[comp.kit] ?? { w: 96, h: 72 };
  const hw = sz.w / 2;
  const hh = sz.h / 2;
  const rd = solved.analog[comp.id];
  const active = !!rd?.active;

  switch (comp.kit) {
    case 'dc_supply': {
      const vText = comp.variant === 'dual-rail'
        ? `+${comp.props.dcV ?? 12}V / ${comp.props.negV ?? -12}V`
        : comp.variant === 'ac-func'
          ? `${comp.props.vpp ?? 10}Vpp ${fmtFreq(comp.props.freqHz ?? 1000)}`
          : `+${comp.props.dcV ?? 5} V DC`;
      return (
        <g>
          <rect x={-hw} y={-hh} width={sz.w} height={sz.h} rx={7} fill="#1f2937" stroke="#64748b" strokeWidth={1.8} />
          <rect x={-hw + 8} y={-hh + 8} width={sz.w - 30} height={24} rx={3} fill="#0b1f1a" stroke="#10b981" strokeWidth={1} />
          <text x={-12} y={-hh + 24} textAnchor="middle" fontSize={9.5} fontWeight={700} fill="#34d399" fontFamily="var(--mono)">{vText}</text>
          <circle cx={-hw + 18} cy={18} r={10} fill="#111827" stroke="#94a3b8" strokeWidth={1.5} />
          <line x1={-hw + 18} y1={18} x2={-hw + 24} y2={12} stroke="#f59e0b" strokeWidth={2} />
          <circle cx={-hw + 44} cy={18} r={4} fill="#22c55e" />
          <text x={-10} y={hh - 7} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );
    }

    case 'resistor': {
      const [b1, b2, b3] = resistorBands(comp.props.resistance ?? 1000);
      if (comp.variant === 'potentiometer' || comp.variant === 'trimmer' || comp.variant === 'divider') {
        const pct = comp.props.positionPct ?? 50;
        const ang = -120 + (pct / 100) * 240;
        return (
          <g>
            <rect x={-hw} y={-hh} width={sz.w} height={sz.h} rx={6} fill="#1d4ed8" stroke="#93c5fd" strokeWidth={1.5} />
            <circle cx={0} cy={0} r={15} fill="#0f172a" stroke="#e2e8f0" strokeWidth={1.5} />
            <line x1={0} y1={0} x2={Math.sin((ang * Math.PI) / 180) * 11} y2={-Math.cos((ang * Math.PI) / 180) * 11} stroke="#facc15" strokeWidth={2.5} strokeLinecap="round" />
            <text x={0} y={hh + 11} textAnchor="middle" fontSize={8} fill="#cbd5e1" fontFamily="var(--mono)">
              {comp.label} {fmtOhm(comp.props.resistance)} ({pct}%)
            </text>
          </g>
        );
      }
      return (
        <g>
          <line x1={-hw} y1={0} x2={-24} y2={0} stroke="#cbd5e1" strokeWidth={2.6} />
          <line x1={24} y1={0} x2={hw} y2={0} stroke="#cbd5e1" strokeWidth={2.6} />
          <rect x={-24} y={-10} width={48} height={20} rx={6} fill="#d6b37c" stroke="#92400e" strokeWidth={1.4} />
          <rect x={-16} y={-10} width={4} height={20} fill={b1} />
          <rect x={-8} y={-10} width={4} height={20} fill={b2} />
          <rect x={0} y={-10} width={4} height={20} fill={b3} />
          <rect x={12} y={-10} width={4} height={20} fill="#eab308" />
          <text x={0} y={hh - 2} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.label} · {fmtOhm(comp.props.resistance)}
          </text>
        </g>
      );
    }

    case 'capacitor': {
      const pol = comp.variant === 'electrolytic' || comp.variant === 'tantalum';
      const bodyFill = comp.variant === 'tantalum' ? '#d97706' : pol ? '#1e3a8a' : '#b45309';
      return (
        <g>
          <line x1={-hw} y1={0} x2={-20} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <line x1={20} y1={0} x2={hw} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <rect x={-20} y={-16} width={40} height={32} rx={pol ? 4 : 12} fill={bodyFill} stroke="#cbd5e1" strokeWidth={1.4} />
          {pol && <rect x={10} y={-16} width={7} height={32} fill="#e2e8f0" fillOpacity={0.8} />}
          <text x={-11} y={4} fontSize={10} fontWeight={800} fill="#fff">{pol ? '+' : 'C'}</text>
          <text x={0} y={hh - 1} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.label} · {(comp.props.capUf ?? 0.1) >= 1 ? `${comp.props.capUf}µF` : `${Math.round((comp.props.capUf ?? 0.1) * 1000)}nF`}
          </text>
        </g>
      );
    }

    case 'inductor':
      return (
        <g>
          <line x1={-hw} y1={0} x2={-22} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <line x1={22} y1={0} x2={hw} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <circle cx={0} cy={0} r={18} fill="#374151" stroke="#b45309" strokeWidth={6} strokeDasharray="4 2" />
          <circle cx={0} cy={0} r={7} fill="#111827" />
          <text x={0} y={hh} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.label} · {comp.props.indMh ?? 10}mH
          </text>
        </g>
      );

    case 'transformer':
      return (
        <g>
          <rect x={-36} y={-34} width={72} height={68} rx={4} fill="#334155" stroke="#94a3b8" strokeWidth={1.8} />
          <rect x={-18} y={-36} width={36} height={72} rx={3} fill="#b45309" stroke="#f59e0b" strokeWidth={1.2} />
          <line x1={-hw} y1={-22} x2={-36} y2={-22} stroke="#cbd5e1" strokeWidth={2.2} />
          <line x1={-hw} y1={22} x2={-36} y2={22} stroke="#cbd5e1" strokeWidth={2.2} />
          <line x1={36} y1={-22} x2={hw} y2={-22} stroke="#cbd5e1" strokeWidth={2.2} />
          <line x1={36} y1={22} x2={hw} y2={22} stroke="#cbd5e1" strokeWidth={2.2} />
          <text x={0} y={4} textAnchor="middle" fontSize={9} fontWeight={700} fill="#fef3c7" fontFamily="var(--mono)">
            1:{comp.props.ratio ?? 0.1}
          </text>
          <text x={0} y={hh - 2} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">{comp.label}</text>
        </g>
      );

    case 'diode': {
      const lit = !!rd?.ledOn;
      if (comp.variant === 'led' || comp.variant.startsWith('led-')) {
        const ledCol = LED_PALETTE[comp.variant] ?? '#22c55e';
        return (
          <g>
            <line x1={-hw} y1={0} x2={-16} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
            <line x1={16} y1={0} x2={hw} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
            {lit && <LedGlow color={ledCol} r={25} hot />}
            <circle cx={0} cy={0} r={16} fill={lit ? ledCol : '#1e293b'} fillOpacity={lit ? 0.95 : 0.7} stroke={ledCol} strokeWidth={2} />
            <text x={0} y={hh} textAnchor="middle" fontSize={8} fill={lit ? '#fef9c3' : '#e2e8f0'} fontFamily="var(--mono)">{comp.label} {lit ? 'ON' : 'OFF'}</text>
          </g>
        );
      }
      return (
        <g>
          <line x1={-hw} y1={0} x2={-20} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <line x1={20} y1={0} x2={hw} y2={0} stroke="#cbd5e1" strokeWidth={2.4} />
          <rect x={-20} y={-10} width={40} height={20} rx={3} fill={comp.variant === 'zener' ? '#9a3412' : '#111827'} stroke="#94a3b8" strokeWidth={1.4} />
          <rect x={9} y={-10} width={6} height={20} fill="#e2e8f0" />
          <text x={0} y={hh} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">{comp.label} · {comp.variant}</text>
        </g>
      );
    }

    case 'transistor':
      return (
        <g>
          <rect x={-22} y={-24} width={44} height={36} rx={5} fill="#111827" stroke="#94a3b8" strokeWidth={1.6} />
          <rect x={-22} y={-32} width={44} height={10} rx={2} fill="#94a3b8" />
          <circle cx={0} cy={-27} r={3} fill="#0f172a" />
          <text x={0} y={0} textAnchor="middle" fontSize={8.5} fontWeight={700} fill="#f8fafc" fontFamily="var(--mono)">
            {comp.variant.toUpperCase()}
          </text>
          <text x={0} y={hh - 2} textAnchor="middle" fontSize={8} fill={active ? '#4ade80' : '#cbd5e1'} fontFamily="var(--mono)">
            {comp.label} {active ? 'ON' : 'OFF'}
          </text>
        </g>
      );

    case 'bridge_rect':
      return (
        <g>
          <rect x={-32} y={-28} width={64} height={56} rx={6} fill="#111827" stroke="#64748b" strokeWidth={1.8} />
          <circle cx={0} cy={0} r={6} fill="#475569" />
          <text x={-18} y={-12} fontSize={8} fill="#f59e0b" fontWeight={700}>~</text>
          <text x={-18} y={18} fontSize={8} fill="#f59e0b" fontWeight={700}>~</text>
          <text x={14} y={-12} fontSize={9} fill="#4ade80" fontWeight={800}>+</text>
          <text x={14} y={18} fontSize={9} fill="#60a5fa" fontWeight={800}>−</text>
          <text x={0} y={hh - 2} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">{comp.label} BRIDGE</text>
        </g>
      );

    case 'opamp':
    case 'filter_block':
    case 'cond_block':
    case 'regulator': {
      const accent = comp.kit === 'opamp' ? '#38bdf8' : comp.kit === 'filter_block' ? '#a78bfa' : comp.kit === 'regulator' ? '#f59e0b' : '#2dd4bf';
      return (
        <g>
          <rect x={-hw + 6} y={-hh + 6} width={sz.w - 12} height={sz.h - 12} rx={6} fill="#16202e" stroke={active ? accent : '#475569'} strokeWidth={1.8} />
          {comp.kit === 'regulator' && <rect x={-hw + 14} y={-hh + 2} width={sz.w - 28} height={8} rx={2} fill="#94a3b8" />}
          {/* DIP IC chip graphic */}
          <rect x={-26} y={-15} width={52} height={30} rx={3} fill="#0b111a" stroke="#64748b" strokeWidth={1.2} />
          {[-18, -6, 6, 18].map((px) => (
            <g key={px}>
              <rect x={px - 2} y={-20} width={4} height={5} fill="#cbd5e1" />
              <rect x={px - 2} y={15} width={4} height={5} fill="#cbd5e1" />
            </g>
          ))}
          <text x={0} y={3} textAnchor="middle" fontSize={8} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.variant.slice(0, 9).toUpperCase()}
          </text>
          <text x={0} y={hh - 10} textAnchor="middle" fontSize={7.8} fill={accent} fontFamily="var(--mono)">
            {comp.label}{rd?.vOut !== undefined ? ` · ${rd.vOut.toFixed(1)}V` : ''}
          </text>
        </g>
      );
    }

    case 'sensor': {
      const v = comp.variant;
      const closed = v === 'shutoff-valve' && comp.props.valveOpen === false;
      const isValve = v === 'shutoff-valve';
      const isFitting = v === 'sensor-nut' || v === 'sensor-nipple' || v === 'sensor-plug' || v === 'protective-cover';
      if (isValve) {
        return (
          <g>
            <rect x={-38} y={-14} width={76} height={28} rx={4} fill="#475569" stroke="#cbd5e1" strokeWidth={1.5} />
            <rect x={-8} y={-24} width={16} height={14} fill="#94a3b8" />
            <rect x={closed ? -6 : -32} y={-32} width={closed ? 12 : 64} height={9} rx={3} fill={closed ? '#ef4444' : '#22c55e'} />
            <text x={0} y={hh - 4} textAnchor="middle" fontSize={8} fill={closed ? '#fca5a5' : '#86efac'} fontFamily="var(--mono)">
              {comp.label} · {closed ? 'SHUT' : 'OPEN'}
            </text>
          </g>
        );
      }
      if (isFitting) {
        return (
          <g>
            <polygon points="-24,-18 24,-18 32,0 24,18 -24,18 -32,0" fill="#64748b" stroke="#cbd5e1" strokeWidth={1.6} />
            <circle cx={0} cy={0} r={10} fill="#1e293b" stroke="#94a3b8" strokeWidth={1.4} />
            <text x={0} y={hh - 4} textAnchor="middle" fontSize={8} fill="#e2e8f0" fontFamily="var(--mono)">
              {comp.label} · {v.replace('sensor-', '').toUpperCase()}
            </text>
          </g>
        );
      }
      return (
        <g>
          <rect x={-hw + 6} y={-hh + 6} width={sz.w - 12} height={sz.h - 12} rx={7} fill="#162231" stroke="#38bdf8" strokeWidth={1.6} />
          <rect x={-10} y={-hh + 14} width={20} height={36} rx={8} fill="#94a3b8" stroke="#e2e8f0" strokeWidth={1.2} />
          <circle cx={0} cy={-hh + 26} r={5} fill={v === 'ldr' ? '#facc15' : '#38bdf8'} />
          <text x={0} y={hh - 12} textAnchor="middle" fontSize={8} fontWeight={700} fill="#bae6fd" fontFamily="var(--mono)">
            {comp.label} · {rd?.physicalText ?? v.slice(0, 8)}
          </text>
        </g>
      );
    }

    case 'daq_block': {
      const val = rd?.vIn ?? rd?.vOut ?? 0;
      const pct = Math.max(-1, Math.min(1, val / Math.max(1, comp.props.vref ?? 10)));
      const needleRad = (pct * 52 * Math.PI) / 180;
      return (
        <g>
          <rect x={-hw + 4} y={-hh + 4} width={sz.w - 8} height={sz.h - 8} rx={7} fill="#0f172a" stroke={active ? '#38bdf8' : '#64748b'} strokeWidth={1.8} />
          {comp.variant === 'analog-meter' ? (
            <g>
              <rect x={-44} y={-32} width={88} height={46} rx={4} fill="#f1f5f9" />
              <path d="M -32 8 A 34 34 0 0 1 32 8" fill="none" stroke="#334155" strokeWidth={1.6} />
              <line className="wb-needle" x1={0} y1={10} x2={Math.sin(needleRad) * 30} y2={10 - Math.cos(needleRad) * 30} stroke="#dc2626" strokeWidth={2.2} strokeLinecap="round" />
            </g>
          ) : (
            <g>
              <rect x={-46} y={-30} width={92} height={36} rx={4} fill="#052e16" stroke="#22c55e" strokeWidth={1.2} />
              <text x={0} y={-8} textAnchor="middle" fontSize={10} fontWeight={800} fill="#4ade80" fontFamily="var(--mono)">
                {rd?.codeHex ?? (rd?.vIn !== undefined ? `${rd.vIn.toFixed(2)} V` : comp.variant.toUpperCase())}
              </text>
            </g>
          )}
          <text x={0} y={hh - 10} textAnchor="middle" fontSize={8} fontWeight={700} fill="#e2e8f0" fontFamily="var(--mono)">
            {comp.label} · {comp.variant.toUpperCase()}
          </text>
        </g>
      );
    }

    case 'dc_machine': {
      const running = active && (rd?.rpm ?? 0) > 10;
      const spinCls = running ? (rd?.dir === -1 ? 'wb-spin-ccw' : 'wb-spin-cw') : '';
      return (
        <g>
          <rect x={-hw + 8} y={-hh + 10} width={sz.w - 16} height={sz.h - 24} rx={12} fill="#1e293b" stroke={running ? '#4ade80' : '#64748b'} strokeWidth={2} />
          {/* Terminal box at top */}
          <rect x={-48} y={-hh} width={96} height={18} rx={3} fill="#0f172a" stroke="#94a3b8" strokeWidth={1.4} />
          {[-34, -12, 12, 34].map((tx, i) => (
            <circle key={tx} cx={tx} cy={-hh + 9} r={3.5} fill={i < 2 ? '#f59e0b' : '#38bdf8'} />
          ))}
          {/* Commutator + shaft view */}
          <circle cx={0} cy={6} r={30} fill="#0f172a" stroke="#475569" strokeWidth={2} />
          <g transform="translate(0 6)">
            <g className={spinCls}>
              <circle cx={0} cy={0} r={16} fill="#b45309" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 3" />
              <line x1={-22} y1={0} x2={22} y2={0} stroke="#e2e8f0" strokeWidth={2.5} />
              <line x1={0} y1={-22} x2={0} y2={22} stroke="#e2e8f0" strokeWidth={2.5} />
            </g>
            <circle cx={0} cy={0} r={5} fill="#e2e8f0" />
          </g>
          <text x={0} y={hh - 14} textAnchor="middle" fontSize={8.5} fontWeight={700} fill={running ? '#4ade80' : '#f59e0b'} fontFamily="var(--mono)">
            {comp.label} {running ? `${rd?.rpm} RPM` : comp.variant.toUpperCase()}
          </text>
        </g>
      );
    }

    case 'dc_part': {
      const rotary = comp.variant === 'commutator' || comp.variant === 'armature-core' || comp.variant === 'shaft' || comp.variant === 'armature-winding';
      const spin = active && rotary;
      return (
        <g>
          <rect x={-hw + 4} y={-hh + 4} width={sz.w - 8} height={sz.h - 8} rx={8} fill="#1e293b" stroke={active ? '#4ade80' : '#b45309'} strokeWidth={1.8} />
          <g transform="translate(0 -4)">
            <g className={spin ? 'wb-gen-spin' : undefined}>
              <circle cx={0} cy={0} r={18} fill="#0f172a" stroke="#d97706" strokeWidth={3} strokeDasharray={rotary ? '6 3' : undefined} />
              {rotary && <line x1={-12} y1={0} x2={12} y2={0} stroke="#fde68a" strokeWidth={1.8} />}
            </g>
            <circle cx={0} cy={0} r={6} fill="#94a3b8" />
          </g>
          <text x={0} y={hh - 8} textAnchor="middle" fontSize={8} fontWeight={700} fill="#fde68a" fontFamily="var(--mono)">
            {comp.label} · {comp.variant.replace('-', ' ').toUpperCase()}
          </text>
        </g>
      );
    }

    default:
      return null;
  }
}

/* ============================================================================
   3. ADD-MODAL SVG THUMBNAILS (64 x 52)
   ============================================================================ */

export function ExtraLibraryIcon({ kit, variant, className, style }: { kit: Kit; variant: string; className?: string; style?: CSSProperties }) {
  if (DIGITAL_KITS.includes(kit)) {
    return <DigitalLibraryIcon kit={kit} variant={variant} className={className} />;
  }
  const s = '#cbd5e1';
  const hi = '#38bdf8';
  const gold = '#f59e0b';
  const ledCol = LED_PALETTE[variant] ?? '#4ade80';
  return (
    <svg viewBox="0 0 64 52" className={className} style={style} aria-hidden="true">
      {kit === 'dc_supply' && (
        <g transform="translate(32 26)">
          <rect x={-22} y={-16} width={44} height={32} rx={4} fill="#141e2b" stroke={gold} strokeWidth={1.6} />
          {variant === 'ac-func' ? (
            <path d="M -14 0 Q -7 -12 0 0 T 14 0" fill="none" stroke={hi} strokeWidth={2} />
          ) : (
            <text x={0} y={4} textAnchor="middle" fontSize={10} fontWeight={800} fill={gold} fontFamily="var(--mono)">
              {variant === 'dual-rail' ? '±V DC' : '+DC'}
            </text>
          )}
        </g>
      )}
      {kit === 'resistor' && (
        <g transform="translate(32 26)">
          <line x1={-26} y1={0} x2={-14} y2={0} stroke={s} strokeWidth={2} />
          <rect x={-14} y={-7} width={28} height={14} rx={3} fill="#d6b37c" stroke={gold} strokeWidth={1.4} />
          <line x1={14} y1={0} x2={26} y2={0} stroke={s} strokeWidth={2} />
          {(variant === 'potentiometer' || variant === 'trimmer' || variant === 'divider') && (
            <path d="M 0 -17 V -7 M -4 -11 L 0 -7 L 4 -11" fill="none" stroke={hi} strokeWidth={1.8} />
          )}
        </g>
      )}
      {kit === 'capacitor' && (
        <g transform="translate(32 26)">
          <line x1={-24} y1={0} x2={-5} y2={0} stroke={s} strokeWidth={2} />
          <line x1={-5} y1={-13} x2={-5} y2={13} stroke={hi} strokeWidth={2.6} />
          <line x1={5} y1={-13} x2={5} y2={13} stroke={hi} strokeWidth={2.6} />
          <line x1={5} y1={0} x2={24} y2={0} stroke={s} strokeWidth={2} />
        </g>
      )}
      {kit === 'inductor' && (
        <g transform="translate(32 26)">
          <path d="M -24 2 H -16 A 5 6 0 0 1 -6 2 A 5 6 0 0 1 4 2 A 5 6 0 0 1 14 2 H 24" fill="none" stroke={gold} strokeWidth={2.2} />
          <line x1={-14} y1={-9} x2={14} y2={-9} stroke={s} strokeWidth={1.5} />
        </g>
      )}
      {kit === 'transformer' && (
        <g transform="translate(32 26)">
          <path d="M -14 -14 A 4 4 0 0 1 -14 -5 A 4 4 0 0 1 -14 4 A 4 4 0 0 1 -14 14" fill="none" stroke={s} strokeWidth={2} />
          <line x1={-3} y1={-16} x2={-3} y2={16} stroke={gold} strokeWidth={1.8} />
          <line x1={3} y1={-16} x2={3} y2={16} stroke={gold} strokeWidth={1.8} />
          <path d="M 14 -14 A 4 4 0 0 0 14 -5 A 4 4 0 0 0 14 4 A 4 4 0 0 0 14 14" fill="none" stroke={hi} strokeWidth={2} />
        </g>
      )}
      {kit === 'diode' && (
        <g transform="translate(32 26)">
          <line x1={-24} y1={0} x2={-8} y2={0} stroke={s} strokeWidth={2} />
          <polygon points="-8,-10 -8,10 8,0" fill={variant.startsWith('led') ? ledCol : 'none'} stroke={variant.startsWith('led') ? ledCol : hi} strokeWidth={2} />
          <line x1={8} y1={-10} x2={8} y2={10} stroke={variant.startsWith('led') ? ledCol : hi} strokeWidth={2.2} />
          <line x1={8} y1={0} x2={24} y2={0} stroke={s} strokeWidth={2} />
        </g>
      )}
      {kit === 'transistor' && (
        <g transform="translate(32 26)">
          <circle cx={2} cy={0} r={16} fill="none" stroke={s} strokeWidth={1.5} />
          <line x1={-22} y1={0} x2={-5} y2={0} stroke={hi} strokeWidth={2} />
          <line x1={-5} y1={-10} x2={-5} y2={10} stroke={hi} strokeWidth={2.6} />
          <line x1={-5} y1={-5} x2={12} y2={-15} stroke={hi} strokeWidth={2} />
          <line x1={-5} y1={5} x2={12} y2={15} stroke={hi} strokeWidth={2} />
        </g>
      )}
      {kit === 'bridge_rect' && (
        <g transform="translate(32 26)">
          <polygon points="0,-16 18,0 0,16 -18,0" fill="#141e2b" stroke={gold} strokeWidth={1.8} />
          <text x={0} y={4} textAnchor="middle" fontSize={8.5} fontWeight={800} fill={hi} fontFamily="var(--mono)">~+</text>
        </g>
      )}
      {kit === 'opamp' && (
        <g transform="translate(32 26)">
          <polygon points="-18,-17 -18,17 18,0" fill="#141e2b" stroke={hi} strokeWidth={1.8} />
          <text x={-13} y={-5} fontSize={9} fill="#4ade80" fontWeight={800}>+</text>
          <text x={-12} y={10} fontSize={10} fill="#f87171" fontWeight={800}>−</text>
        </g>
      )}
      {(kit === 'filter_block' || kit === 'cond_block' || kit === 'regulator') && (
        <g transform="translate(32 26)">
          <rect x={-22} y={-15} width={44} height={30} rx={4} fill="#141e2b" stroke={kit === 'regulator' ? gold : '#a78bfa'} strokeWidth={1.7} />
          <path d="M -14 6 Q -4 -10 14 -6" fill="none" stroke={hi} strokeWidth={2} />
        </g>
      )}
      {kit === 'sensor' && (
        <g transform="translate(32 26)">
          <rect x={-20} y={-14} width={40} height={28} rx={5} fill="#14202e" stroke={hi} strokeWidth={1.6} />
          <circle cx={0} cy={0} r={7} fill="none" stroke={gold} strokeWidth={2} />
          <circle cx={0} cy={0} r={2.5} fill="#4ade80" />
        </g>
      )}
      {kit === 'daq_block' && (
        <g transform="translate(32 26)">
          <rect x={-22} y={-15} width={44} height={30} rx={4} fill="#0c1520" stroke="#4ade80" strokeWidth={1.6} />
          <text x={0} y={3} textAnchor="middle" fontSize={8.5} fontWeight={800} fill="#4ade80" fontFamily="var(--mono)">
            {variant === 'adc' ? 'A/D' : variant === 'dac' ? 'D/A' : variant === 'mcu' ? 'MCU' : 'DAQ'}
          </text>
        </g>
      )}
      {(kit === 'dc_machine' || kit === 'dc_part') && (
        <g transform="translate(32 26)">
          <circle cx={0} cy={0} r={17} fill="#17202b" stroke={gold} strokeWidth={2} />
          <circle cx={0} cy={0} r={9} fill="none" stroke={hi} strokeWidth={1.6} strokeDasharray="4 2" />
          <text x={0} y={3.5} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#f8fafc" fontFamily="var(--mono)">DC</text>
        </g>
      )}
    </svg>
  );
}

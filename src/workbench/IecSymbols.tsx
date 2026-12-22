/* Standard IEC 60617 electrical schematic symbols for Circuit Studio.
   Used both on the drafting sheet and as crisp SVG previews in the component library. */
import { createContext, useContext, type CSSProperties } from 'react';
import type { Kit } from './model';

/** Current part rotation in degrees. Text helpers read it to keep labels upright. */
export const PartRotationContext = createContext(0);
import { ALL_EXTRA_KITS } from './electronicsData';
import { ExtraLibraryIcon } from './ElectronicSymbols';
import { VendorSymbolIcon } from './symbolLibraries/SymbolLibraryArt';

export const IEC = {
  ink: '#f2f7fd',      // Symbol ink — near-white for strong contrast on the slate sheet
  dim: '#aab8c9',      // Secondary notes (was too dark on the grid)
  tag: '#7ee787',      // Component designation (-Q1, -KM1, -F1, -M1) · green = identity / OK
  sub: '#fbbf24',      // Function / note label · amber = energy / attention
  term: '#b3c0d0',     // Terminal markings (1, 2, 13, 14, A1, A2, U, V, W)
  live: '#ff6b6b',     // Energized phase conductor · red = danger / power
  neutral: '#60a5fa',  // Neutral conductor · blue = return / cool
  pe: '#4ade80',       // Protective earth · green = safety earth
  bg: '#0b0d10',       // High-contrast black drafting stage (thin coloured wires pop)
  closed: '#4ade80',   // Active closed contact
  trip: '#f87171',     // Tripped / fault / blown
  sw: 2.1,
} as const;

export function IecTermMark({ x, y, text, align = 'start' }: { x: number; y: number; text: string; align?: 'start' | 'end' | 'middle' }) {
  return (
    <text
      x={x}
      y={y}
      textAnchor={align}
      fontSize={8.5}
      fill={IEC.term}
      fontFamily="var(--mono)"
      fontWeight={600}
      pointerEvents="none"
    >
      {text}
    </text>
  );
}

/** Component device tag (-KM1, -FU2, -F1, -S1, -M1) rendered upright, crisp, left of symbol. */
export function IecDeviceTag({
  x,
  y,
  label,
  color = IEC.tag,
  anchor = 'end',
  vertical = false,
}: {
  x: number;
  y: number;
  label: string;
  color?: string;
  anchor?: 'start' | 'end' | 'middle';
  vertical?: boolean;
}) {
  // Cancel the parent part rotation around this label's own anchor so the tag stays upright.
  const rot = useContext(PartRotationContext);
  const upright = rot !== 0 ? `rotate(${-rot} ${x} ${y})` : undefined;
  if (vertical) {
    return (
      <g transform={upright}>
      <text
        className="wb-ref"
        transform={`translate(${x} ${y}) rotate(-90)`}
        textAnchor="middle"
        fontSize={10.5}
        fill={color}
        fontFamily="Georgia, 'Times New Roman', serif"
        fontStyle="italic"
        fontWeight={700}
        letterSpacing="0.02em"
        pointerEvents="none"
      >
        {label}
      </text>
      </g>
    );
  }
  return (
    <g transform={upright}>
    <text
      className="wb-ref"
      x={x}
      y={y}
      textAnchor={anchor}
      fontSize={10.5}
      fill={color}
      fontFamily="Georgia, 'Times New Roman', serif"
      fontStyle="italic"
      fontWeight={700}
      letterSpacing="0.02em"
      pointerEvents="none"
    >
      {label}
    </text>
    </g>
  );
}

/** Small contact pivot/socket circle used on IEC switches and contactors. */
export function IecNode({ x, y, stroke = IEC.ink }: { x: number; y: number; stroke?: string }) {
  return <circle cx={x} cy={y} r={2.4} fill={IEC.bg} stroke={stroke} strokeWidth={1.6} />;
}

/** IEC 60617 Fuse symbol (vertical, terminals at y=-40 and y=+40). */
export function IecFuse({
  blown = false,
  active = false,
  stroke = IEC.ink,
}: {
  blown?: boolean;
  active?: boolean;
  stroke?: string;
}) {
  const col = blown ? IEC.trip : active ? IEC.live : stroke;
  return (
    <g>
      <line x1={0} y1={-40} x2={0} y2={40} stroke={blown ? IEC.bg : col} strokeWidth={IEC.sw} />
      {blown ? (
        <>
          <line x1={0} y1={-40} x2={0} y2={-16} stroke={col} strokeWidth={IEC.sw} />
          <line x1={0} y1={16} x2={0} y2={40} stroke={col} strokeWidth={IEC.sw} />
        </>
      ) : null}
      <rect x={-7} y={-20} width={14} height={40} fill={blown ? 'rgba(248,81,73,0.12)' : 'none'} stroke={col} strokeWidth={IEC.sw} />
      {blown ? (
        <path d="M -4 -4 L 4 4 M 4 -4 L -4 4" stroke={IEC.trip} strokeWidth={1.8} strokeLinecap="round" />
      ) : (
        <line x1={0} y1={-20} x2={0} y2={20} stroke={col} strokeWidth={1.4} />
      )}
    </g>
  );
}

/** IEC 60617 3-pole fuse bank (vertical, poles at -28, 0, +28, terminals at y=-40 / +40). */
export function IecFuse3P({ blown = false, active = false }: { blown?: boolean; active?: boolean }) {
  return (
    <g>
      {[-28, 0, 28].map((px) => (
        <g key={px} transform={`translate(${px} 0)`}>
          <IecFuse blown={blown} active={active} />
        </g>
      ))}
    </g>
  );
}

/** IEC 60617 3-pole MCB / Circuit Breaker with thermal-magnetic cross & dashed link.
    Terminals at [-28, 0, +28], y=-50 / +50. */
export function IecMcb3P({ open = false, active = false }: { open?: boolean; active?: boolean }) {
  const col = open ? IEC.trip : active ? IEC.live : IEC.ink;
  return (
    <g>
      {[-28, 0, 28].map((x) => (
        <g key={x}>
          {/* Top lead + breaker X symbol */}
          <line x1={x} y1={-50} x2={x} y2={-18} stroke={col} strokeWidth={IEC.sw} />
          <line x1={x - 4} y1={-22} x2={x + 4} y2={-14} stroke={col} strokeWidth={1.6} />
          <line x1={x + 4} y1={-22} x2={x - 4} y2={-14} stroke={col} strokeWidth={1.6} />
          {/* Moving contact blade pivoting around (x, 18) */}
          <g transform={`translate(${x} 18)`}>
            <g className="wb-contact-arm" style={{ transform: `rotate(${open ? -20 : 0}deg)` }}>
              <line x1={0} y1={-36} x2={0} y2={36} stroke="transparent" strokeWidth={0.5} pointerEvents="none" />
              <line
                x1={0}
                y1={0}
                x2={0}
                y2={-36}
                stroke={col}
                strokeWidth={IEC.sw}
                strokeLinecap="round"
              />
            </g>
          </g>
          {/* Bottom lead */}
          <line x1={x} y1={18} x2={x} y2={50} stroke={col} strokeWidth={IEC.sw} />
        </g>
      ))}
      {/* Mechanical coupling line */}
      <line
        x1={open ? -35 : -29}
        y1={2}
        x2={open ? 23 : 29}
        y2={2}
        stroke={IEC.dim}
        strokeWidth={1.2}
        strokeDasharray="4 3"
      />
      {/* Toggle handle glyph on left */}
      <rect x={-44} y={-4} width={9} height={12} rx={1.5} fill={IEC.bg} stroke={col} strokeWidth={1.4} />
    </g>
  );
}

/** IEC 60617 Single-pole NO or NC contact (vertical, top=-32, bottom=+32). */
export function IecContactV({
  closed,
  nc = false,
  energized = false,
  tripped = false,
  actuator = 'none',
  accentColor,
}: {
  closed: boolean;
  nc?: boolean;
  energized?: boolean;
  tripped?: boolean;
  actuator?: 'none' | 'push-no' | 'push-nc' | 'estop' | 'float' | 'selector' | 'overload';
  accentColor?: string;
}) {
  const col = tripped ? IEC.trip : energized ? IEC.closed : IEC.ink;
  // Standard IEC 60617: hinged at bottom (0, +14), meets top at (0, -14)
  // NC contact has a small horizontal return hook on top left to the contact bar.
  const angle = closed ? 0 : (nc ? 22 : -22);
  return (
    <g>
      <line x1={0} y1={-32} x2={0} y2={-14} stroke={col} strokeWidth={IEC.sw} />
      {nc && (
        <line x1={-6} y1={-14} x2={4} y2={-14} stroke={col} strokeWidth={IEC.sw} strokeLinecap="round" />
      )}
      {/* Pivoting blade anchored cleanly around (0, +14) via symmetric bbox */}
      <g transform="translate(0 14)">
        <g className="wb-contact-arm" style={{ transform: `rotate(${angle}deg)` }}>
          <line x1={0} y1={-28} x2={0} y2={28} stroke="transparent" strokeWidth={0.5} pointerEvents="none" />
          <line x1={0} y1={0} x2={0} y2={-28} stroke={col} strokeWidth={IEC.sw} strokeLinecap="round" />
        </g>
      </g>
      <line x1={0} y1={14} x2={0} y2={32} stroke={col} strokeWidth={IEC.sw} />
      <IecNode x={0} y={-14} stroke={col} />
      <IecNode x={0} y={14} stroke={col} />

      {/* Mechanical actuator linked by dashed line to moving blade */}
      {(actuator === 'push-no' || actuator === 'push-nc') && (
        <g>
          <line x1={-22} y1={0} x2={closed ? 0 : -6} y2={0} stroke={IEC.dim} strokeWidth={1.2} strokeDasharray="3 2.5" />
          <path
            d="M -22 -7 V 7 M -22 -7 H -27 M -22 7 H -27"
            fill="none"
            stroke={accentColor ?? (actuator === 'push-no' ? '#4ade80' : '#f87171')}
            strokeWidth={1.9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
      {actuator === 'estop' && (
        <g>
          <line x1={-20} y1={0} x2={closed ? 0 : -5} y2={0} stroke={IEC.dim} strokeWidth={1.2} strokeDasharray="3 2.5" />
          <path d="M -20 -9 A 9 9 0 0 0 -20 9 Z" fill="#ef4444" fillOpacity={0.25} stroke="#f87171" strokeWidth={1.8} />
          <line x1={-20} y1={-10} x2={-20} y2={10} stroke="#facc15" strokeWidth={1.8} />
        </g>
      )}
      {actuator === 'selector' && (
        <g>
          <line x1={-22} y1={0} x2={closed ? 0 : -6} y2={0} stroke={IEC.dim} strokeWidth={1.2} strokeDasharray="3 2.5" />
          <path d="M -22 -8 L -28 -3 V 8" fill="none" stroke={IEC.sub} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={-28} cy={0} r={2} fill={IEC.sub} />
        </g>
      )}
      {actuator === 'float' && (
        <g>
          <line x1={-22} y1={0} x2={closed ? 0 : -6} y2={0} stroke={IEC.dim} strokeWidth={1.2} strokeDasharray="3 2.5" />
          {/* IEC float/level switch actuator: circle + water line */}
          <circle cx={-28} cy={0} r={6} fill={energized ? 'rgba(56,189,248,0.22)' : IEC.bg} stroke="#38bdf8" strokeWidth={1.6} />
          <line x1={-32} y1={0} x2={-24} y2={0} stroke="#38bdf8" strokeWidth={1.2} />
        </g>
      )}
      {actuator === 'overload' && (
        <g>
          <line x1={-20} y1={0} x2={closed ? 0 : -4} y2={0} stroke={IEC.dim} strokeWidth={1.2} strokeDasharray="3 2.5" />
          {/* Thermal step flag */}
          <path d="M -26 -6 V -2 H -20 V 2 H -26 V 6" fill="none" stroke={tripped ? IEC.trip : IEC.sub} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}
    </g>
  );
}

/** IEC 60617 3-pole AC Contactor main contacts (vertical, poles at -28, 0, +28, y=-50 / +50). */
export function IecContactor3P({ closed = false, tripped = false }: { closed?: boolean; tripped?: boolean }) {
  const col = tripped ? IEC.trip : closed ? IEC.closed : IEC.ink;
  const bladeAngle = closed ? 0 : -21;
  return (
    <g>
      {[-28, 0, 28].map((x) => (
        <g key={x}>
          <line x1={x} y1={-50} x2={x} y2={-16} stroke={col} strokeWidth={IEC.sw} />
          {/* Fixed contact semicircular hook (IEC 60617 contactor symbol) */}
          <path d={`M ${x - 3.5} -16 A 3.5 3.5 0 0 0 ${x + 3.5} -16`} fill="none" stroke={col} strokeWidth={1.7} />
          {/* Soft energized contact spark/glow dot when closed */}
          <circle
            cx={x}
            cy={-15.5}
            r={5.5}
            fill="#4ade80"
            className="wb-coil-band"
            style={{ opacity: closed && !tripped ? 0.24 : 0 }}
            pointerEvents="none"
          />
          {/* Moving contact blade pivoting smoothly around (x, +16) */}
          <g transform={`translate(${x} 16)`}>
            <g className="wb-contact-arm" style={{ transform: `rotate(${bladeAngle}deg)` }}>
              <line x1={0} y1={-32} x2={0} y2={32} stroke="transparent" strokeWidth={0.5} pointerEvents="none" />
              <line x1={0} y1={0} x2={0} y2={-32} stroke={col} strokeWidth={IEC.sw} strokeLinecap="round" />
            </g>
          </g>
          <line x1={x} y1={16} x2={x} y2={50} stroke={col} strokeWidth={IEC.sw} />
        </g>
      ))}
      <line
        x1={-29}
        y1={1}
        x2={29}
        y2={1}
        stroke={closed && !tripped ? '#4ade80' : IEC.dim}
        strokeWidth={closed && !tripped ? 1.5 : 1.2}
        strokeDasharray="4 3"
        className="wb-coupling-bar"
        style={{ transform: `translateX(${closed ? 0 : -6}px)` }}
      />
    </g>
  );
}

/** IEC 60617 Electromagnetic Relay/Contactor Coil (vertical, A1=-32, A2=+32). */
export function IecCoil({
  energized = false,
  tripped = false,
}: {
  energized?: boolean;
  tripped?: boolean;
}) {
  const col = tripped ? IEC.trip : energized ? IEC.closed : IEC.ink;
  return (
    <g>
      {/* Pulsing magnetic field halo when energized */}
      <rect
        x={-26}
        y={-20}
        width={52}
        height={40}
        rx={5}
        fill={tripped ? 'rgba(248,81,73,0.16)' : 'rgba(63,185,80,0.22)'}
        stroke={tripped ? IEC.trip : '#4ade80'}
        strokeWidth={1.1}
        strokeOpacity={0.55}
        className={energized && !tripped ? 'wb-coil-aura' : 'wb-coil-band'}
        style={{ opacity: energized || tripped ? undefined : 0 }}
        pointerEvents="none"
      />
      <line x1={0} y1={-32} x2={0} y2={-14} stroke={col} strokeWidth={IEC.sw} />
      <rect
        x={-20}
        y={-14}
        width={40}
        height={28}
        rx={1.5}
        fill={tripped ? 'rgba(248,81,73,0.18)' : energized ? 'rgba(74,222,128,0.24)' : IEC.bg}
        stroke={col}
        strokeWidth={IEC.sw}
        className="wb-coil-box"
      />
      {/* Animated magnetic flux bars inside coil core when energized */}
      {energized && !tripped && (
        <g pointerEvents="none" opacity={0.85}>
          <line x1={-15} y1={-6} x2={15} y2={-6} stroke="#86efac" strokeWidth={1.5} strokeLinecap="round" className="wb-flux-line" />
          <line x1={-15} y1={0} x2={15} y2={0} stroke="#4ade80" strokeWidth={1.8} strokeLinecap="round" className="wb-flux-line" />
          <line x1={-15} y1={6} x2={15} y2={6} stroke="#86efac" strokeWidth={1.5} strokeLinecap="round" className="wb-flux-line" />
        </g>
      )}
      {tripped && (
        <g pointerEvents="none" opacity={0.9}>
          <line x1={-10} y1={-8} x2={10} y2={8} stroke={IEC.trip} strokeWidth={1.8} strokeLinecap="round" />
          <line x1={10} y1={-8} x2={-10} y2={8} stroke={IEC.trip} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      )}
      <line x1={0} y1={14} x2={0} y2={32} stroke={col} strokeWidth={IEC.sw} />
    </g>
  );
}

/** IEC 60617 3-phase Thermal Overload Relay heater elements (vertical, poles at -28, 0, +28, y=-44 / +44). */
export function IecOverload3P({ tripped = false, active = false }: { tripped?: boolean; active?: boolean }) {
  const col = tripped ? IEC.trip : active ? IEC.live : IEC.ink;
  return (
    <g>
      {/* Enclosing dashed/thin frame uniting the 3 bimetallic elements */}
      <rect
        x={-40}
        y={-22}
        width={80}
        height={44}
        rx={2}
        fill={tripped ? 'rgba(248,81,73,0.1)' : active ? 'rgba(245,158,11,0.08)' : 'none'}
        stroke={tripped ? IEC.trip : active ? '#f59e0b' : IEC.dim}
        strokeWidth={1.1}
        strokeDasharray="4 3"
      />
      {[-28, 0, 28].map((x) => (
        <g key={x}>
          {/* Top lead into bimetallic square heater */}
          <line x1={x} y1={-44} x2={x} y2={-12} stroke={col} strokeWidth={IEC.sw} />
          {/* Standard IEC 60617 thermal overload square-bracket U-step */}
          <path
            d={`M ${x} -12 H ${x + 8} V 12 H ${x}`}
            fill="none"
            stroke={tripped ? IEC.trip : active ? IEC.sub : IEC.ink}
            strokeWidth={IEC.sw}
            strokeLinejoin="miter"
          />
          <line x1={x} y1={12} x2={x} y2={44} stroke={col} strokeWidth={IEC.sw} />
        </g>
      ))}
    </g>
  );
}

/** IEC 60617 Indicator / Pilot Lamp (vertical or horizontal terminals at ±28). */
export function IecLamp({
  on = false,
  color = '#22c55e',
  vertical = true,
}: {
  on?: boolean;
  color?: string;
  vertical?: boolean;
}) {
  const stroke = on ? color : IEC.ink;
  const r = 15;
  const d = r * Math.SQRT1_2;
  return (
    <g>
      {vertical ? (
        <>
          <line x1={0} y1={-32} x2={0} y2={-r} stroke={stroke} strokeWidth={IEC.sw} />
          <line x1={0} y1={r} x2={0} y2={32} stroke={stroke} strokeWidth={IEC.sw} />
        </>
      ) : (
        <>
          <line x1={-32} y1={0} x2={-r} y2={0} stroke={stroke} strokeWidth={IEC.sw} />
          <line x1={r} y1={0} x2={32} y2={0} stroke={stroke} strokeWidth={IEC.sw} />
        </>
      )}
      {on && (
        <circle
          cx={0}
          cy={0}
          r={r + 8}
          fill={color}
          fillOpacity={0.22}
          className="wb-lamp-glow"
          pointerEvents="none"
        />
      )}
      <circle
        cx={0}
        cy={0}
        r={r}
        fill={on ? color : IEC.bg}
        fillOpacity={on ? 0.42 : 1}
        stroke={stroke}
        strokeWidth={IEC.sw}
      />
      <line x1={-d} y1={-d} x2={d} y2={d} stroke={on ? '#ffffff' : stroke} strokeWidth={1.8} strokeLinecap="round" />
      <line x1={d} y1={-d} x2={-d} y2={d} stroke={on ? '#ffffff' : stroke} strokeWidth={1.8} strokeLinecap="round" />
    </g>
  );
}

/** IEC 60617 3-phase Induction Motor (U/V/W at -28/0/+28, y=-54; PE at 0, y=+48). */
export function IecMotor3P({ on = false, rpm = 0, dir = 1 }: { on?: boolean; rpm?: number; dir?: number }) {
  const isRev = on && dir < 0;
  const col = isRev ? '#f59e0b' : on ? IEC.closed : IEC.ink;
  const arrowA = isRev ? '#fbbf24' : '#86efac';
  const ringCol = isRev ? '#f59e0b' : '#4ade80';
  const spinDur = on ? `${Math.max(0.45, Math.min(1.9, (1450 / Math.max(250, rpm || 1450)) * 0.9)).toFixed(2)}s` : undefined;
  return (
    <g>
      {/* Straight 3-phase leads terminating cleanly on upper housing perimeter */}
      <line x1={-28} y1={-54} x2={-28} y2={-19} stroke={col} strokeWidth={IEC.sw} />
      <line x1={0} y1={-54} x2={0} y2={-32} stroke={col} strokeWidth={IEC.sw} />
      <line x1={28} y1={-54} x2={28} y2={-19} stroke={col} strokeWidth={IEC.sw} />
      {/* Subtle pulsing outer run ring when motor is running */}
      {on && (
        <circle
          cx={0}
          cy={0}
          r={36.5}
          fill="none"
          stroke={ringCol}
          strokeWidth={1.6}
          className="wb-run-ring"
          pointerEvents="none"
        />
      )}
      {/* Double circle per IEC 60617 motor stator + rotor */}
      <circle cx={0} cy={0} r={32} fill={isRev ? '#21190c' : on ? '#102117' : IEC.bg} stroke={col} strokeWidth={2.2} className="wb-coil-box" />
      {/* Rotating rotor ring + directional arrowheads + 3-phase pole ticks */}
      <g
        className={on ? `wb-motor-spin${isRev ? ' wb-motor-rev' : ''}` : undefined}
        style={spinDur ? ({ '--wb-spin-dur': spinDur } as CSSProperties) : undefined}
        pointerEvents="none"
      >
        {/* Symmetric bounding ring guarantees exact (0,0) pivot */}
        <circle cx={0} cy={0} r={26} fill="none" stroke="transparent" strokeWidth={0.5} />
        <circle
          cx={0}
          cy={0}
          r={24.5}
          fill="none"
          stroke={on ? ringCol : IEC.dim}
          strokeWidth={on ? 1.8 : 1.2}
          strokeDasharray={on ? '8 5' : undefined}
        />
        {on ? (
          <>
            {/* Two bright curved rotation indicator arrows */}
            <path d="M 0 -24.5 A 24.5 24.5 0 0 1 21.2 -12.2" fill="none" stroke={arrowA} strokeWidth={2.4} strokeLinecap="round" />
            <polygon points={isRev ? '-2.8,-24.5 2.4,-27.4 2.4,-21.6' : '22.8,-9.2 17.6,-12.5 22.8,-15.2'} fill={arrowA} />
            <path d="M 0 24.5 A 24.5 24.5 0 0 1 -21.2 12.2" fill="none" stroke="#38bdf8" strokeWidth={2.4} strokeLinecap="round" />
            <polygon points={isRev ? '2.8,24.5 -2.4,27.4 -2.4,21.6' : '-22.8,9.2 -17.6,12.5 -22.8,15.2'} fill="#38bdf8" />
            {/* 3 radial rotor pole ticks */}
            {[0, 120, 240].map((a) => (
              <line
                key={a}
                x1={0}
                y1={-21.5}
                x2={0}
                y2={-27.5}
                stroke={isRev ? '#fb7185' : '#facc15'}
                strokeWidth={2}
                strokeLinecap="round"
                transform={`rotate(${a})`}
              />
            ))}
          </>
        ) : null}
      </g>
      <text x={0} y={2} textAnchor="middle" fontSize={19} fill={isRev ? '#fde68a' : on ? '#86efac' : IEC.ink} fontWeight={800} fontFamily="var(--sans)">
        M
      </text>
      <text x={0} y={16} textAnchor="middle" fontSize={9.5} fill={isRev ? '#fbbf24' : on ? '#4ade80' : IEC.term} fontWeight={700} fontFamily="var(--mono)">
        {isRev ? 'REV' : '3~'}
      </text>
      {/* Single clean PE lead down */}
      <line x1={0} y1={32} x2={0} y2={48} stroke={IEC.pe} strokeWidth={IEC.sw} />
    </g>
  );
}

/** IEC 60617 Earth / Protective Earth (PE) symbol (connects at 0,0). */
export function IecEarth({ x = 0, y = 0, color = IEC.pe }: { x?: number; y?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`} pointerEvents="none">
      <line x1={0} y1={0} x2={0} y2={10} stroke={color} strokeWidth={2} />
      <line x1={-12} y1={10} x2={12} y2={10} stroke={color} strokeWidth={2} />
      <line x1={-8} y1={15} x2={8} y2={15} stroke={color} strokeWidth={2} />
      <line x1={-4} y1={20} x2={4} y2={20} stroke={color} strokeWidth={2} />
    </g>
  );
}

/** Clean miniature IEC schematic icon for the Component Library tray (no CSS boxes!). */
export function LibrarySymbolIcon({ kit, variant }: { kit: Kit; variant: string }) {
  if (kit === 'lib_symbol') {
    return <VendorSymbolIcon variant={variant} />;
  }
  if (ALL_EXTRA_KITS.includes(kit)) {
    return <ExtraLibraryIcon kit={kit} variant={variant} className="wb-lib-svg" />;
  }
  const s = IEC.ink;
  return (
    <svg viewBox="0 0 64 52" className="wb-lib-svg" aria-hidden="true">
      {kit === 'supply' && (
        <g transform="translate(32 26)">
          <circle cx={0} cy={-5} r={11} fill="none" stroke="#60a5fa" strokeWidth={1.8} />
          <text x={0} y={-1.5} textAnchor="middle" fontSize={8} fontWeight={800} fill="#e6edf3" fontFamily="var(--mono)">3~</text>
          <line x1={-12} y1={12} x2={-12} y2={20} stroke="#c27a3d" strokeWidth={2} />
          <line x1={0} y1={12} x2={0} y2={20} stroke="#94a3b8" strokeWidth={2} />
          <line x1={12} y1={12} x2={12} y2={20} stroke="#4da3ff" strokeWidth={2} />
          <line x1={-18} y1={12} x2={18} y2={12} stroke={IEC.dim} strokeWidth={1.4} />
        </g>
      )}
      {kit === 'mcb' && (
        <g transform="translate(32 26) scale(0.46)">
          <IecMcb3P />
        </g>
      )}
      {kit === 'fuse' && (
        <g transform="translate(32 26) scale(0.56)">
          <IecFuse />
        </g>
      )}
      {kit === 'contactor' && (
        <g transform="translate(32 26) scale(0.46)">
          <IecContactor3P />
        </g>
      )}
      {kit === 'overload' && (
        <g transform="translate(32 26) scale(0.48)">
          <IecOverload3P />
        </g>
      )}
      {kit === 'pushbutton' && (
        <g transform="translate(38 26) scale(0.68)">
          <IecContactV
            closed={variant !== 'start' && variant !== 'float-no' && variant !== 'selector'}
            nc={variant === 'stop' || variant === 'estop' || variant === 'float-nc'}
            actuator={
              variant === 'start' ? 'push-no'
                : variant === 'estop' ? 'estop'
                  : variant === 'selector' ? 'selector'
                    : variant === 'float-no' || variant === 'float-nc' ? 'float'
                      : 'push-nc'
            }
            accentColor={
              variant === 'start' ? '#4ade80'
                : variant === 'estop' ? '#facc15'
                  : variant === 'selector' ? '#f0b429'
                    : variant === 'float-no' || variant === 'float-nc' ? '#38bdf8'
                      : '#f87171'
            }
          />
        </g>
      )}
      {kit === 'lamp' && (
        <g transform="translate(32 26) scale(0.7)">
          <IecLamp on color={variant === 'red' ? '#ef4444' : variant === 'amber' ? '#f59e0b' : variant === 'blue' ? '#3b82f6' : '#22c55e'} vertical />
        </g>
      )}
      {kit === 'motor' && (
        <g transform="translate(32 26) scale(0.46)">
          <IecMotor3P />
        </g>
      )}
      {kit === 'multimeter' && (
        <g transform="translate(32 26)">
          <rect x={-13} y={-20} width={26} height={40} rx={4} fill="#1f2933" stroke={s} strokeWidth={1.6} />
          <rect x={-9} y={-15} width={18} height={11} rx={2} fill="#b9c79a" />
          <text x={0} y={-7} textAnchor="middle" fontSize={6.5} fill="#15220e" fontWeight={800} fontFamily="var(--mono)">VΩA</text>
          <circle cx={0} cy={7} r={7} fill="#0e161f" stroke={IEC.sub} strokeWidth={1.4} />
          <line x1={0} y1={7} x2={4} y2={2} stroke={IEC.sub} strokeWidth={1.6} />
        </g>
      )}
      {kit === 'oscilloscope' && (
        <g transform="translate(32 26)">
          <rect x={-22} y={-15} width={44} height={30} rx={4} fill="#0c1821" stroke={s} strokeWidth={1.6} />
          <path d="M -17 0 Q -12 -10 -7 0 T 3 0 T 13 0" fill="none" stroke="#fbbf24" strokeWidth={1.8} />
          <path d="M -17 4 Q -12 -4 -7 4 T 3 4 T 13 4" fill="none" stroke="#22d3ee" strokeWidth={1.4} />
        </g>
      )}
      {kit === 'clampmeter' && (
        <g transform="translate(32 26)">
          <path d="M -9 -2 A 10 10 0 1 1 9 -2" fill="none" stroke="#38bdf8" strokeWidth={2.4} strokeLinecap="round" />
          <rect x={-8} y={-2} width={16} height={22} rx={3} fill="#1f2933" stroke={s} strokeWidth={1.6} />
          <rect x={-5} y={1} width={10} height={8} rx={1} fill="#b9c79a" />
        </g>
      )}
      {kit === 'logicanalyzer' && (
        <g transform="translate(32 26)">
          <rect x={-21} y={-15} width={42} height={30} rx={4} fill="#0c1821" stroke={s} strokeWidth={1.6} />
          <path d="M -16 -5 H -8 V -10 H 2 V -5 H 14" fill="none" stroke="#4ade80" strokeWidth={1.5} />
          <path d="M -16 6 H -2 V 1 H 9 V 6 H 14" fill="none" stroke="#38bdf8" strokeWidth={1.5} />
        </g>
      )}
    </svg>
  );
}

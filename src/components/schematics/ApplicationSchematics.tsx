import type { SimState } from '../../simulation/engine';
import {
  Board,
  CoilV,
  ContactV,
  FanSym,
  FuseH,
  FuseV,
  Ground,
  LampH,
  LampV,
  MotorSym,
  PushButtonH,
  PushButtonV,
  T,
  TerminalDot,
  Wire,
} from '../primitives';
import { ArrowDown, NoteBox, SectionBadge, VerticalTag } from './shared';

/* -------------------------------------------------------------------------- */
/*                              14  TRAFFIC LIGHTS                            */
/* -------------------------------------------------------------------------- */

export function TrafficSchematic({ state }: { state: SimState }) {
  const auto = state.autoOn;
  const phase = state.trafficPhase;
  const red = auto && phase === 0;
  const green = auto && phase === 1;
  const amber = auto && phase === 2;
  const seconds = auto ? Math.ceil(state.trafficLeft) : 0;
  const phaseName = phase === 0 ? 'RED' : phase === 1 ? 'GREEN' : 'YELLOW';

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="POWER CIRCUIT · 230 V · 1~" />
      <T x={85} y={46} size={11} fill="#c08457" anchor="middle" weight={700}>L</T>
      <T x={135} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>N</T>
      <Wire d="M 85 52 V 66" live kind="power" />
      <Wire d="M 135 52 V 66" live kind="neutral" />
      <ContactV x={85} y={66} closed active kind="power" />
      <ContactV x={135} y={66} closed active kind="neutral" />
      <line x1={77} y1={86} x2={143} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={48} y={92}>-Q1</VerticalTag>
      <Wire d="M 85 114 V 150" live kind="power" />
      <Wire d="M 135 114 V 150" live kind="neutral" />

      {/* Auto controller */}
      <rect x={54} y={150} width={176} height={170} rx={12} fill={auto ? 'rgba(45,212,191,.08)' : '#0e1825'} stroke={auto ? '#2dd4bf' : '#3e5a7a'} strokeWidth={2.2} filter={auto ? 'url(#glow)' : undefined} />
      <TerminalDot x={85} y={150} live kind="power" r={4} />
      <TerminalDot x={135} y={150} live kind="neutral" r={4} />
      <T x={142} y={184} size={11.5} fill={auto ? '#99f6e4' : '#b9c9da'} anchor="middle" weight={700} spacing={0.5}>AUTO CONTROLLER</T>
      <T x={142} y={201} size={8.6} fill="#7f92a8" anchor="middle">KT SEQUENCER · 60 s CYCLE</T>
      <line x1={72} y1={213} x2={212} y2={213} stroke="#263a52" />
      <T x={142} y={234} size={9} fill={auto ? '#34d399' : '#7c8fa6'} anchor="middle" weight={700} spacing={1}>{auto ? '● AUTO RUNNING' : '○ STOPPED'}</T>
      <T x={142} y={270} size={22} fill={!auto ? '#7c8fa6' : phase === 0 ? '#f87171' : phase === 1 ? '#34d399' : '#fbbf24'} anchor="middle" weight={800}>
        {auto ? `${seconds}s` : '--'}
      </T>
      <T x={142} y={292} size={9.4} fill="#cfe0f3" anchor="middle" weight={700}>{auto ? `${phaseName} · TIMER RUNNING` : 'PRESS START'}</T>

      {/* outputs to the signal head */}
      <Wire d="M 230 190 H 296" live={red} kind="control" />
      <Wire d="M 230 240 H 296" live={green} kind="control" />
      <Wire d="M 230 290 H 296" live={amber} kind="control" />
      {[
        { y: 190, on: red, color: '#f87171', label: 'RED · 30 s' },
        { y: 240, on: green, color: '#34d399', label: 'GREEN · 25 s' },
        { y: 290, on: amber, color: '#fbbf24', label: 'YELLOW · 5 s' },
      ].map((row) => (
        <g key={row.y}>
          <rect x={278} y={row.y - 28} width={76} height={106} rx={18} fill="#0a121c" stroke="#2b3d52" strokeWidth={2} opacity={0.001} />
          <LampH x={296} y={row.y} active={row.on} color={row.color} kind="control" />
          <T x={324} y={row.y + 24} size={7.8} fill={row.on ? row.color : '#7c8fa6'} anchor="middle" weight={700}>{row.label}</T>
          <Wire d={`M 352 ${row.y} H 372 V 334`} live={row.on} kind="neutral" flow={false} />
        </g>
      ))}
      <rect x={282} y={156} width={68} height={142} rx={16} fill="none" stroke="#38506b" strokeWidth={2.5} />
      <Wire d="M 372 334 H 230 V 320" live={auto} kind="neutral" flow={false} />
      {[190, 240, 290].map((y) => (
        <TerminalDot key={y} x={372} y={y} live={y === 190 ? red : y === 240 ? green : amber} kind="neutral" r={3.2} />
      ))}
      <T x={72} y={365} size={9.2} fill="#cfe0f3" weight={700}>SIGNAL SEQUENCE</T>
      <T x={72} y={383} size={10} fill="#8fa3ba">RED 30 s</T>
      <T x={72} y={399} size={10} fill="#8fa3ba">→ GREEN 25 s</T>
      <T x={72} y={415} size={10} fill="#8fa3ba">→ YELLOW 5 s</T>
      <T x={72} y={431} size={10} fill="#8fa3ba">→ repeat</T>
      <T x={72} y={472} size={8.8} fill="#6f87a1">One lamp at a time.</T>
      <T x={72} y={486} size={8.8} fill="#6f87a1">STOP resets the sequence to RED.</T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={448} y={22} label="LAMP CONTROL · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 450 52 H 1002" live kind="control" />
      <Wire d="M 450 506 H 1002" live kind="neutral" flow={false} />
      <TerminalDot x={450} y={52} live kind="control" r={5} />
      <TerminalDot x={450} y={506} live kind="neutral" r={5} />
      <T x={450} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d="M 500 52 V 78" live />
      <FuseV x={500} y={78} active />
      <Wire d="M 500 122 V 148" live />
      <T x={516} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <Wire d="M 500 148 H 900" live />

      {[
        { x: 590, y: 166, on: red, color: '#f87171', tag: 'KT-R', load: 'HL-R', time: '30 s' },
        { x: 735, y: 166, on: green, color: '#34d399', tag: 'KT-G', load: 'HL-G', time: '25 s' },
        { x: 880, y: 166, on: amber, color: '#fbbf24', tag: 'KT-Y', load: 'HL-Y', time: '5 s' },
      ].map((b) => (
        <g key={b.tag}>
          <Wire d={`M ${b.x} 148 V ${b.y}`} live />
          <ContactV x={b.x} y={b.y} closed={b.on} active={b.on} />
          <T x={b.x + 14} y={b.y + 20} size={9} fill={b.on ? '#fde68a' : '#cfe0f3'} weight={700}>{b.tag}</T>
          <T x={b.x + 14} y={b.y + 33} size={8} fill="#7c8fa6">output {b.load}</T>
          <Wire d={`M ${b.x} ${b.y + 48} V 262`} live={b.on} />
          <LampV x={b.x} y={262} active={b.on} color={b.color} />
          <Wire d={`M ${b.x} 305 V 506`} live={b.on} kind="neutral" flow={false} />
          <T x={b.x + 24} y={288} size={10} fill={b.on ? b.color : '#cfe0f3'} weight={700}>{b.load}</T>
          <T x={b.x + 24} y={303} size={8.4} fill="#7c8fa6">{b.time}</T>
        </g>
      ))}

      <NoteBox
        x={568}
        y={352}
        w={402}
        title="ONE LAMP AT A TIME"
        color="#fbbf24"
        lines={['Timer contacts KT-R, KT-G and KT-Y are interlocked.', 'RED → GREEN → YELLOW → RED, one after the other.', 'STOP opens the auto relay and resets the chain to RED.']}
      />
      <T x={568} y={486} size={9} fill="#7f92a8">Use NEXT to step through the sequence quickly in the simulator.</T>
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                              15  WATER TANK                                */
/* -------------------------------------------------------------------------- */

export function TankSchematic({ state }: { state: SimState }) {
  const level = Math.max(0, Math.min(100, state.level));
  const pumpOn = state.pumpOn;
  const auto = state.autoOn;
  const supply = auto && !state.fault;
  const full = level >= 99.5;
  const waterTop = 410 - level * 3;
  const lowY = 410 - 25 * 3;
  const highY = 410 - 100 * 3;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="WATER TANK · FLOAT CONTROL" />
      <defs>
        <clipPath id="tankClip">
          <rect x={112} y={112} width={176} height={296} rx={16} />
        </clipPath>
      </defs>

      {/* Tank */}
      <T x={110} y={100} size={8.6} fill="#6b8fb8" weight={700}>TANK T1 · 500 L</T>
      <rect x={110} y={110} width={190} height={300} rx={18} fill="#0b1622" stroke="#4d7ea8" strokeWidth={3} />
      <rect x={112} y={waterTop} width={186} height={Math.max(0, 412 - waterTop)} fill="#1d5fd0" opacity={0.5} clipPath="url(#tankClip)" />
      {level > 0 && (
        <path d={`M 114 ${waterTop} Q 140 ${waterTop - 4} 170 ${waterTop} T 226 ${waterTop} T 288 ${waterTop}`} fill="none" stroke="#7dd3fc" strokeWidth={2.4} opacity={0.9} clipPath="url(#tankClip)" />
      )}
      <T x={205} y={252} size={36} fill="#f1f7ff" anchor="middle" weight={800}>{Math.round(level)}%</T>
      <T x={205} y={272} size={8.6} fill="#a9c6e6" anchor="middle" weight={700} spacing={1.5}>WATER LEVEL</T>
      <T x={205} y={296} size={8.2} fill={pumpOn ? '#7dd3fc' : '#7c8fa6'} anchor="middle" weight={700}>{pumpOn ? 'PUMP FILLING TANK' : full ? 'TANK FULL · PUMP OFF' : 'PUMP OFF'}</T>

      {/* Float switches */}
      <line x1={82} y1={lowY} x2={296} y2={lowY} stroke="#fbbf24" strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="5 5" />
      <line x1={82} y1={highY} x2={296} y2={highY} stroke="#34d399" strokeOpacity={0.5} strokeWidth={1.4} strokeDasharray="5 5" />
      <circle cx={72} cy={lowY} r={7} fill={pumpOn ? '#fbbf24' : '#101a27'} stroke={pumpOn ? '#fff5d6' : '#8a9cb3'} strokeWidth={2} filter={pumpOn ? 'url(#glow)' : undefined} />
      <circle cx={72} cy={highY} r={7} fill={full ? '#34d399' : '#101a27'} stroke={full ? '#ecfdf5' : '#8a9cb3'} strokeWidth={2} filter={full ? 'url(#glow)' : undefined} />
      <T x={72} y={lowY - 26} size={8.4} fill="#fbbf24" anchor="middle" weight={700}>LS-L</T>
      <T x={72} y={lowY - 14} size={8} fill="#c9b27a" anchor="middle">25%</T>
      <T x={72} y={highY - 26} size={8.4} fill="#34d399" anchor="middle" weight={700}>LS-H</T>
      <T x={72} y={highY - 14} size={8} fill="#86c9a8" anchor="middle">100%</T>
      <T x={291} y={lowY - 8} size={7.8} fill="#fbbf24" anchor="end" weight={700}>LOW · START</T>
      <T x={291} y={highY + 16} size={7.8} fill="#34d399" anchor="end" weight={700}>HIGH · STOP</T>

      {/* Pump and pipework */}
      <Wire d="M 300 396 H 334" live={pumpOn} kind="signal" width={4} />
      <Wire d="M 386 410 H 408 V 78 H 205 V 110" live={pumpOn} kind="signal" width={4} />
      <Wire d="M 360 436 V 476" live={pumpOn} kind="signal" width={4} />
      <rect x={334} y={476} width={52} height={12} rx={4} fill="#17324a" stroke="#3f6a8c" />
      <ArrowDown x={205} y={96} color={pumpOn ? '#2dd4bf' : '#6d8199'} />
      <MotorSym x={360} y={410} r={26} active={pumpOn} label="P" sub="1.1kW" kind="signal" />
      <T x={344} y={456} size={9} fill={pumpOn ? '#99f6e4' : '#cfe0f3'} anchor="end" weight={700}>P1</T>
      <T x={344} y={468} size={7.6} fill="#7c8fa6" anchor="end">PUMP</T>
      <T x={360} y={506} size={8} fill="#6f87a1" anchor="middle">SUPPLY</T>
      <T x={402} y={184} size={8.4} fill="#6b8fb8" weight={700} rotate={-90}>DISCHARGE PIPE</T>

      <T x={56} y={540} size={9} fill="#7f92a8">LOW float closes at 25% → pump ON · HIGH float opens at 100% → pump OFF</T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={470} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 470 52 H 1002" live={supply} kind="control" />
      <Wire d="M 470 506 H 1002" live={supply} kind="neutral" flow={false} />
      <TerminalDot x={470} y={52} live={supply} kind="control" r={5} />
      <TerminalDot x={470} y={506} live={supply} kind="neutral" r={5} />
      <T x={470} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d="M 600 52 V 78" live={supply} />
      <FuseV x={600} y={78} active={supply} />
      <Wire d="M 600 122 V 150" live={supply} />
      <T x={616} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <ContactV x={600} y={150} closed={pumpOn} active={pumpOn} />
      <Wire d="M 600 198 V 218" live={pumpOn} />
      <T x={582} y={170} size={9.4} fill="#fbbf24" anchor="end" weight={700}>LS-L LOW</T>
      <T x={582} y={184} size={8} fill="#8fa3ba" anchor="end">float calls at 25%</T>

      <Wire d="M 540 218 H 660" live={pumpOn} />
      <TerminalDot x={600} y={218} live={pumpOn} r={3.4} />
      <Wire d="M 540 218 V 232" live={pumpOn} />
      <Wire d="M 660 218 V 232" live={pumpOn} />
      <ContactV x={540} y={232} type="nc" closed={!full} active={pumpOn} />
      <ContactV x={660} y={232} closed={pumpOn} active={pumpOn} />
      <Wire d="M 540 280 V 304 H 660" live={pumpOn} />
      <Wire d="M 660 280 V 304" live={pumpOn} />
      <T x={524} y={250} size={9.2} fill={!full ? '#cfe0f3' : '#fbbf24'} anchor="end" weight={700}>LS-H HIGH</T>
      <T x={524} y={264} size={8} fill="#8fa3ba" anchor="end">NC · opens at 100%</T>
      <T x={676} y={250} size={9.2} fill={pumpOn ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14</T>
      <T x={676} y={264} size={8} fill="#8fa3ba">HOLD</T>
      <Wire d="M 600 304 V 330" live={pumpOn} />
      <TerminalDot x={600} y={304} live={pumpOn} r={3.4} />
      <CoilV x={600} y={330} label="KM1" active={pumpOn} />
      <Wire d="M 600 382 V 506" live={pumpOn} />
      <T x={628} y={352} size={8.4} fill="#93c5fd">PUMP</T>
      <T x={628} y={366} size={8.4} fill="#93c5fd">CONTACTOR</T>

      <NoteBox
        x={744}
        y={86}
        w={238}
        title="FLOAT SEQUENCE"
        color="#2dd4bf"
        lines={['LOW float closes at 25%: pump starts.', 'KM1 13–14 seals the pump ON.', 'HIGH float opens at 100%: pump stops.', 'The tank now waits for the next low level.']}
      />
      <NoteBox
        x={744}
        y={278}
        w={238}
        title="TEST THE LOOP"
        color="#fbbf24"
        lines={['Open the drain valve to lower the level.', 'At 25% the pump starts and holds.', 'Close the drain valve. The pump fills', 'the tank back to 100% and stops.']}
      />
      {state.drainOpen && (
        <g>
          <rect x={500} y={448} width={286} height={26} rx={6} fill="rgba(251,191,36,.13)" stroke="#fbbf24" strokeWidth={1.2} />
          <T x={514} y={465} size={9.2} fill="#fde68a" weight={700}>DRAIN VALVE OPEN · TANK LEVEL FALLING</T>
        </g>
      )}
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                              16  DC CIRCUIT                                */
/* -------------------------------------------------------------------------- */

export function DcSchematic({ state }: { state: SimState }) {
  const supply = state.powerOn;
  const led = supply && state.dcLed;
  const fan = supply && state.dcFan;
  const motor = supply && state.dcMotor;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="DC CIRCUIT · 24 V · PARALLEL LOADS" color="#fb923c" />
      <T x={360} y={104} size={9.4} fill="#6b8fb8" weight={700} spacing={0.5}>EACH SWITCH FEEDS ONE LOAD · ALL BRANCHES SEE 24 V</T>

      {/* Battery */}
      <Wire d="M 90 150 V 286" live={supply} kind="dc" width={3.6} />
      <line x1={68} y1={286} x2={112} y2={286} stroke={supply ? '#fdba74' : '#c0a18e'} strokeWidth={4} />
      <line x1={80} y1={297} x2={100} y2={297} stroke={supply ? '#fdba74' : '#c0a18e'} strokeWidth={4} />
      <line x1={68} y1={312} x2={112} y2={312} stroke={supply ? '#fdba74' : '#c0a18e'} strokeWidth={4} />
      <line x1={80} y1={323} x2={100} y2={323} stroke={supply ? '#fdba74' : '#c0a18e'} strokeWidth={4} />
      <Wire d="M 90 323 V 490" live={supply} kind="neutral" width={3.6} flow={false} />
      <T x={78} y={270} size={12} fill="#fdba74" anchor="middle" weight={700}>+</T>
      <T x={102} y={342} size={13} fill="#93c5fd" anchor="middle" weight={700}>−</T>
      <T x={128} y={306} size={10.5} fill={supply ? '#fed7aa' : '#cfe0f3'} weight={700}>BAT 24V</T>
      <T x={128} y={320} size={8.4} fill="#7c8fa6">24 V · 18 Ah</T>
      {supply && <circle cx={90} cy={304} r={28} fill="none" stroke="#fb923c" strokeOpacity={0.22} strokeWidth={10} filter="url(#glow)" />}

      {/* main bus */}
      <Wire d="M 90 150 H 180" live={supply} kind="dc" width={3.6} />
      <PushButtonH x={180} y={150} closed={supply} active={supply} kind="dc" />
      <T x={184} y={122} size={9.6} fill="#ffd2b0" weight={700}>S0 · MAIN</T>
      <Wire d="M 238 150 H 270" live={supply} kind="dc" width={3.6} />
      <FuseH x={270} y={150} active={supply} kind="dc" />
      <T x={286} y={134} size={8.2} fill="#8fa3ba">F0 5A</T>
      <Wire d="M 314 150 H 980" live={supply} kind="dc" width={3.6} />
      <Wire d="M 90 490 H 980" live={supply} kind="neutral" width={3.6} flow={false} />
      <T x={330} y={140} size={9.6} fill="#fdba74" weight={700}>+24 V DC BUS</T>
      <T x={962} y={476} size={9.2} fill="#7cc0ff" anchor="end" weight={700}>0 V RETURN</T>
      {!supply && (
        <g>
          <rect x={430} y={202} width={190} height={26} rx={6} fill="rgba(251,191,36,.12)" stroke="#fbbf24" />
          <T x={525} y={219} size={9.4} fill="#fde68a" anchor="middle" weight={700}>MAIN SWITCH S0 IS OPEN</T>
        </g>
      )}

      {/* LED branch */}
      <Wire d="M 380 150 V 190" live={supply} kind="dc" />
      <ContactV x={380} y={190} closed={state.dcLed} active={led} kind="dc" />
      <Wire d="M 380 238 V 282" live={led} kind="dc" />
      <rect x={366} y={282} width={28} height={36} rx={4} fill="#0e1825" stroke={led ? '#fdba74' : '#a88976'} strokeWidth={2.2} filter={led ? 'url(#glow)' : undefined} />
      <T x={380} y={305} size={8.6} fill="#ffd2b0" anchor="middle" weight={700}>R1</T>
      <Wire d="M 380 318 V 350" live={led} kind="dc" />
      <LampV x={380} y={350} active={led} color="#f87171" kind="dc" />
      <Wire d="M 380 393 V 490" live={led} kind="neutral" flow={false} />
      <T x={364} y={216} size={10.5} fill="#ffd2b0" anchor="end" weight={700}>S1</T>
      <T x={406} y={298} size={8.4} fill="#cfe0f3">330 Ω</T>
      <T x={406} y={372} size={10} fill={led ? '#fca5a5' : '#cfe0f3'} weight={700}>LED</T>
      <T x={406} y={386} size={8.4} fill="#7c8fa6">{led ? '20 mA · ON' : 'OFF'}</T>

      {/* Fan branch */}
      <Wire d="M 610 150 V 190" live={supply} kind="dc" />
      <ContactV x={610} y={190} closed={state.dcFan} active={fan} kind="dc" />
      <Wire d="M 610 238 V 282" live={fan} kind="dc" />
      <FanSym x={610} y={310} r={28} active={fan} />
      <Wire d="M 610 338 V 490" live={fan} kind="neutral" flow={false} />
      <T x={594} y={216} size={10.5} fill="#ffd2b0" anchor="end" weight={700}>S2</T>
      <T x={650} y={306} size={10} fill={fan ? '#bae6fd' : '#cfe0f3'} weight={700}>FAN</T>
      <T x={650} y={320} size={8.4} fill="#7c8fa6">{fan ? '2400 RPM' : 'OFF'}</T>
      <T x={650} y={334} size={8.4} fill="#7c8fa6">0.4 A</T>

      {/* Motor branch */}
      <Wire d="M 840 150 V 190" live={supply} kind="dc" />
      <ContactV x={840} y={190} closed={state.dcMotor} active={motor} kind="dc" />
      <Wire d="M 840 238 V 308" live={motor} kind="dc" />
      <MotorSym x={840} y={342} r={34} active={motor} label="M" sub="DC" kind="dc" />
      <Wire d="M 840 376 V 490" live={motor} kind="neutral" flow={false} />
      <T x={824} y={216} size={10.5} fill="#ffd2b0" anchor="end" weight={700}>S3</T>
      <T x={886} y={334} size={10} fill={motor ? '#fdba74' : '#cfe0f3'} weight={700}>DC MOTOR</T>
      <T x={886} y={348} size={8.4} fill="#7c8fa6">{motor ? '1800 RPM' : 'OFF'}</T>
      <T x={886} y={362} size={8.4} fill="#7c8fa6">2.1 A</T>

      <T x={560} y={540} size={9.2} fill="#7f92a8" anchor="middle">Parallel circuit: each load has its own switch and sees the full 24 V supply.</T>
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                        17  SINGLE-PHASE MOTOR + C1                         */
/* -------------------------------------------------------------------------- */

export function SinglePhaseSchematic({ state }: { state: SimState }) {
  const on = state.motorOn;
  const fault = state.fault;
  const ok = !fault;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={48} y={22} label="POWER CIRCUIT · 230 V · 1~ INPUT" />
      <T x={90} y={46} size={11} fill="#c08457" anchor="middle" weight={700}>L</T>
      <T x={150} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>N</T>
      <Wire d="M 90 52 V 68" live kind="power" />
      <Wire d="M 150 52 V 68" live kind="neutral" />
      <ContactV x={90} y={68} closed active kind="power" />
      <ContactV x={150} y={68} closed active kind="neutral" />
      <line x1={82} y1={88} x2={158} y2={88} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={42} y={94}>-Q1</VerticalTag>
      <Wire d="M 90 116 V 146" live kind="power" />
      <Wire d="M 150 116 V 146" live kind="neutral" />
      <ContactV x={90} y={146} closed={on} active={on} kind="power" />
      <ContactV x={150} y={146} closed={on} active={on} kind="neutral" />
      <line x1={82} y1={166} x2={158} y2={166} stroke={on ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <T x={70} y={176} size={9} fill="#93c5fd" anchor="end" weight={700}>KM1</T>
      <Wire d="M 90 194 V 238" live={on} kind="power" />
      <Wire d="M 150 194 V 238" live={on} kind="neutral" />
      <rect x={66} y={238} width={108} height={46} rx={5} fill={on ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={on ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      <Wire d="M 90 238 V 284" live={on} kind="power" width={2.4} flow={false} />
      <Wire d="M 150 238 V 284" live={on} kind="neutral" width={2.4} flow={false} />
      <rect x={84} y={249} width={12} height={24} rx={2.5} fill="#0a1420" stroke={on ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <rect x={144} y={249} width={12} height={24} rx={2.5} fill="#0a1420" stroke={on ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <T x={62} y={260} size={9.5} fill="#93c5fd" anchor="end" weight={700}>F1</T>

      <Wire d="M 90 284 V 405 H 80" live={on} kind="power" />
      <Wire d="M 150 284 V 405 H 160" live={on} kind="neutral" />

      {/* Capacitor branch */}
      <Wire d="M 90 130 H 310 V 250" live={on} kind="power" />
      <TerminalDot x={90} y={130} live={on} kind="power" r={3.6} />
      <line x1={288} y1={258} x2={332} y2={258} stroke={on ? '#7dd3fc' : '#9fb2c8'} strokeWidth={3.2} />
      <line x1={288} y1={272} x2={332} y2={272} stroke={on ? '#7dd3fc' : '#9fb2c8'} strokeWidth={3.2} />
      <Wire d="M 310 272 V 382 H 153" live={on} kind="power" />
      <T x={310} y={236} size={9.4} fill="#7dd3fc" anchor="middle" weight={700}>C1 · 45 µF</T>
      <T x={310} y={294} size={8} fill="#7c8fa6" anchor="middle">450 V AC · RUN</T>
      <T x={310} y={308} size={8} fill="#6b8fb8" anchor="middle">PHASE-SHIFT BRANCH</T>
      <T x={228} y={374} size={8} fill="#6b8fb8" anchor="middle">auxiliary winding feed</T>

      <MotorSym x={120} y={405} r={40} active={on} label="M1" sub="3~ 230V" />
      <Wire d="M 120 445 V 468" live={on} kind="pe" width={2.4} flow={false} />
      <Ground x={120} y={468} active={on} />
      <T x={120} y={522} size={9.4} fill={on ? '#bae6fd' : '#cfe0f3'} anchor="middle" weight={700}>230 V · 1~ · OUTPUT ≈ 68%</T>
      <T x={120} y={538} size={8.2} fill="#7c8fa6" anchor="middle">Steinmetz connection · 1410 RPM</T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={432} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 450 52 H 1002" live={ok} kind="control" />
      <Wire d="M 450 506 H 1002" live={ok} kind="neutral" flow={false} />
      <TerminalDot x={450} y={52} live={ok} kind="control" r={5} />
      <TerminalDot x={450} y={506} live={ok} kind="neutral" r={5} />
      <T x={450} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d="M 630 52 V 78" live={ok} />
      <FuseV x={630} y={78} active={ok} />
      <Wire d="M 630 122 V 150" live={ok} />
      <PushButtonV x={630} y={150} type="nc" closed={ok} active={ok} />
      <Wire d="M 630 198 V 232" live={ok} />
      <T x={646} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <T x={608} y={180} size={10} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>

      <Wire d="M 570 234 H 700" live={ok} />
      <TerminalDot x={630} y={234} live={ok} r={3.4} />
      <Wire d="M 570 234 V 248" live={ok} />
      <Wire d="M 700 234 V 248" live={ok} />
      <PushButtonV x={570} y={248} closed={on} active={on} />
      <ContactV x={700} y={248} closed={on} active={on} />
      <Wire d="M 570 296 V 318 H 700" live={on} />
      <Wire d="M 700 296 V 318" live={on} />
      <T x={556} y={276} size={10} fill="#ffd2d8" anchor="end" weight={700}>S2 START</T>
      <T x={716} y={270} size={9.6} fill={on ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14</T>
      <T x={716} y={284} size={8} fill="#7c8fa6">HOLD</T>
      <Wire d="M 630 318 V 344" live={on} />
      <TerminalDot x={630} y={318} live={on} r={3.4} />
      <CoilV x={630} y={344} label="KM1" active={on} />
      <Wire d="M 630 396 V 506" live={on} />
      <T x={658} y={366} size={8.6} fill="#93c5fd">MOTOR</T>
      <T x={658} y={380} size={8.6} fill="#93c5fd">CONTACTOR</T>

      <NoteBox
        x={770}
        y={96}
        w={220}
        title="WHAT THE CAPACITOR DOES"
        color="#2dd4bf"
        lines={['The capacitor shifts current in', 'the auxiliary winding so the', 'motor can run on 230 V.', 'Output ≈ 68% of rated power.', 'The motor has low starting torque.']}
      />
      <NoteBox
        x={770}
        y={268}
        w={220}
        title="RATING CHECK"
        color="#fbbf24"
        lines={['Motor: 3~ 230/400 V, delta.', 'C1: 45 µF, 450 V AC run type.', 'Never fit a DC or start capacitor.', 'Motor must be derated to 68%.']}
      />
      {fault && (
        <g>
          <rect x={486} y={450} width={270} height={26} rx={6} fill="rgba(248,113,113,.14)" stroke="#f87171" strokeWidth={1.2} />
          <T x={500} y={467} size={9.2} fill="#fecaca" weight={700}>OVERLOAD TRIPPED · RESET REQUIRED</T>
        </g>
      )}
    </Board>
  );
}

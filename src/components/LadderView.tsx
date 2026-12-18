import type { ReactNode } from 'react';
import type { Circuit } from '../data/circuits';
import type { SimState } from '../simulation/engine';
import { BOX_TARGET } from '../simulation/engine';
import { Board, CoilH, ContactH, T, Wire } from './primitives';
import { SectionBadge } from './schematics/shared';

function RailTag({ x, y, children, tone = '#cfe0f3' }: { x: number; y: number; children: string; tone?: string }) {
  return (
    <T x={x} y={y} size={8.8} fill={tone} weight={700}>
      {children}
    </T>
  );
}

function RungTitle({ y, children }: { y: number; children: string }) {
  return (
    <T x={96} y={y} size={9.2} fill="#2dd4bf" weight={700} spacing={0.55}>
      {children}
    </T>
  );
}

function Caption({ x, y, children, tone = '#7f92a8' }: { x: number; y: number; children: ReactNode; tone?: string }) {
  return (
    <T x={x} y={y} size={8.4} fill={tone} anchor="middle" weight={600}>
      {children}
    </T>
  );
}

function PlcBlock({
  x,
  y,
  w,
  h,
  title,
  lines,
  active,
  accent = '#f472b6',
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  lines: string[];
  active: boolean;
  accent?: string;
}) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} fill={active ? 'rgba(244,114,182,.09)' : '#0e1825'} stroke={active ? accent : '#3a4b61'} strokeWidth={2} filter={active ? 'url(#glow)' : undefined} />
      <rect x={x} y={y} width={5} height={h} rx={2.5} fill={active ? accent : '#40546c'} />
      <T x={x + 18} y={y + 22} size={9.2} fill={active ? '#fbcfe8' : '#cfe0f3'} weight={700} spacing={0.4}>
        {title}
      </T>
      {lines.map((line, i) => (
        <T key={i} x={x + 18} y={y + 42 + i * 16} size={9.4} fill={i === 0 ? '#cfe0f3' : '#8fa3ba'} weight={i === 1 ? 700 : 500}>
          {line}
        </T>
      ))}
    </g>
  );
}

function LadderFrame({ children, live = true }: { children: ReactNode; live?: boolean }) {
  return (
    <Board viewBox="0 0 1040 600">
      <SectionBadge x={96} y={26} label="PLC LADDER · CPU 1214C · 24 V DC" color="#f472b6" />
      <T x={1000} y={28} size={8.8} fill={live ? '#34d399' : '#f87171'} anchor="end" weight={700} spacing={0.8}>
        {live ? '● LIVE I/O' : '○ OUTPUTS FORCED OFF'}
      </T>
      <Wire d="M 70 56 V 566" live={live} kind="signal" />
      <Wire d="M 990 56 V 566" live={live} kind="signal" width={2.6} flow={false} />
      <T x={70} y={48} size={9.4} fill="#5eead4" weight={700}>L+ 24 V</T>
      <T x={990} y={48} size={9.4} fill="#7f92a8" anchor="end" weight={700}>M 0 V</T>
      {children}
    </Board>
  );
}

export function LadderView({ circuit, state }: { circuit: Circuit; state: SimState }) {
  switch (circuit.kind) {
    case 'conveyor':
      return <ConveyorLadder state={state} />;
    case 'lift':
      return <LiftLadder state={state} />;
    case 'plc-tank':
      return <TankLadder state={state} />;
    case 'crane':
      return <CraneLadder state={state} />;
    default:
      return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                         18  CONVEYOR SORTING                               */
/* -------------------------------------------------------------------------- */

function ConveyorLadder({ state }: { state: SimState }) {
  const run = state.autoOn && !state.estop;
  const sensor = state.diverter;
  const progress = Math.min(100, (state.boxes / BOX_TARGET) * 100);

  return (
    <LadderFrame live={!state.estop}>
      <RungTitle y={96}>RUNG 1 · CONVEYOR MOTOR — START / STOP LATCH</RungTitle>
      <Wire d="M 70 150 H 118" live kind="signal" />
      <Wire d="M 118 150 V 126" live kind="signal" />
      <Wire d="M 118 150 V 174" live kind="signal" />
      <Wire d="M 118 126 H 140" live kind="signal" />
      <Wire d="M 118 174 H 140" live kind="signal" />
      <ContactH x={140} y={126} closed={run} active={run} kind="signal" />
      <ContactH x={140} y={174} closed={run} active={run} kind="signal" />
      <RailTag x={140} y={112}>I0.1 · START PB</RailTag>
      <RailTag x={140} y={190}>Q0.0 · SEAL-IN</RailTag>
      <Wire d="M 198 126 H 226" live={run} kind="signal" />
      <Wire d="M 198 174 H 226" live={run} kind="signal" />
      <Wire d="M 226 126 V 174" live={run} kind="signal" />
      <Wire d="M 226 150 H 750" live={run} kind="signal" />
      <CoilH x={750} y={150} label="Q0.0" active={run} kind="signal" />
      <Wire d="M 816 150 H 990" live={run} kind="signal" />
      <Caption x={783} y={176} tone={run ? '#5eead4' : '#7f92a8'}>CONVEYOR MOTOR</Caption>

      <RungTitle y={224}>RUNG 2 · BOX COUNTER — ONE COUNT PER SENSOR PULSE</RungTitle>
      <Wire d="M 70 292 H 160" live kind="signal" />
      <ContactH x={160} y={292} closed={sensor} active={sensor} kind="signal" />
      <RailTag x={160} y={276}>I0.0 · PHOTO SENSOR</RailTag>
      <Wire d="M 218 292 H 560" live={sensor} kind="signal" />
      <PlcBlock
        x={580}
        y={254}
        w={286}
        h={80}
        title="CTU · C1 BOX COUNTER"
        active={state.autoOn || state.boxes > 0}
        lines={['CU: I0.0 sensor pulse · R: I0.3 reset', `PV: ${BOX_TARGET} boxes`, `CV: ${String(state.boxes).padStart(2, '0')} / ${BOX_TARGET}  ${state.boxes >= BOX_TARGET ? '· DONE' : run ? '· COUNTING' : ''}`]}
      />
      <Wire d="M 866 292 H 990" live={run} kind="signal" />

      <RungTitle y={368}>RUNG 3 · DIVERTER — PULSED EVERY FOURTH BOX</RungTitle>
      <Wire d="M 70 420 H 160" live kind="signal" />
      <ContactH x={160} y={420} closed={sensor} active={sensor} kind="signal" />
      <RailTag x={160} y={404}>C1.Q · EVERY 4TH BOX</RailTag>
      <Wire d="M 218 420 H 750" live={sensor} kind="signal" />
      <CoilH x={750} y={420} label="Q0.1" active={sensor} kind="signal" />
      <Wire d="M 816 420 H 990" live={sensor} kind="signal" />
      <Caption x={783} y={446} tone={sensor ? '#fde68a' : '#7f92a8'}>DIVERTER SOLENOID · 0.4 s PULSE</Caption>

      <T x={96} y={498} size={9} fill="#7f92a8">At box 47 the counter contact opens and Q0.0 drops. Press RESET to clear C1 and run a new batch.</T>
      <rect x={96} y={516} width={760} height={9} rx={4.5} fill="#132131" stroke="#2b3d52" />
      <rect x={96} y={516} width={Math.max(4, 760 * (progress / 100))} height={9} rx={4.5} fill={state.boxes >= BOX_TARGET ? '#34d399' : '#2dd4bf'} filter="url(#glow)" />
      <T x={872} y={525} size={9.2} fill={state.boxes >= BOX_TARGET ? '#34d399' : '#5eead4'} weight={700}>
        {state.boxes} / {BOX_TARGET} BOXES
      </T>
      <T x={96} y={552} size={8.6} fill="#6f87a1">Rejected every 4th box: 04, 08, 12 … 44 · Q0.1 pulses while the sensor flag is true.</T>
    </LadderFrame>
  );
}

/* -------------------------------------------------------------------------- */
/*                             19  PLC LIFT                                   */
/* -------------------------------------------------------------------------- */

function LiftLadder({ state }: { state: SimState }) {
  const up = state.liftDir === 'up' && !state.estop;
  const down = state.liftDir === 'down' && !state.estop;
  const idle = state.liftDir === 'idle' && state.targetFloor === null;
  const callUp3 = state.targetFloor === 3 && state.liftDir === 'up';
  const callUp2 = state.targetFloor === 2 && state.liftDir === 'up';
  const callDown1 = state.targetFloor === 1 && state.liftDir === 'down';
  const callDown2 = state.targetFloor === 2 && state.liftDir === 'down';

  return (
    <LadderFrame>
      <T x={1000} y={64} size={9.2} fill="#cfe0f3" anchor="end" weight={700}>
        CAR FLOOR {state.floor} · DOOR {state.doorOpen ? 'OPEN' : 'CLOSED'} · LOAD 320 kg
      </T>
      <RungTitle y={96}>RUNG 1 · UP OUTPUT — CALL ABOVE THE CAR</RungTitle>
      <Wire d="M 70 142 H 118" live kind="signal" />
      <Wire d="M 118 142 V 116" live kind="signal" />
      <Wire d="M 118 142 V 168" live kind="signal" />
      <Wire d="M 118 116 H 140" live kind="signal" />
      <Wire d="M 118 168 H 140" live kind="signal" />
      <ContactH x={140} y={116} closed={callUp3} active={up} kind="signal" />
      <ContactH x={140} y={168} closed={callUp2} active={up} kind="signal" />
      <RailTag x={140} y={102}>I0.2 · CALL FLOOR 3</RailTag>
      <RailTag x={140} y={184}>I0.1 · CALL FLOOR 2</RailTag>
      <Wire d="M 198 116 H 226" live={up} kind="signal" />
      <Wire d="M 198 168 H 226" live={up} kind="signal" />
      <Wire d="M 226 116 V 168" live={up} kind="signal" />
      <Wire d="M 226 142 H 750" live={up} kind="signal" />
      <CoilH x={750} y={142} label="Q0.0" active={up} kind="signal" />
      <Wire d="M 816 142 H 990" live={up} kind="signal" />
      <Caption x={783} y={168} tone={up ? '#5eead4' : '#7f92a8'}>LIFT MOTOR · UP</Caption>

      <RungTitle y={228}>RUNG 2 · DOWN OUTPUT — CALL BELOW THE CAR</RungTitle>
      <Wire d="M 70 274 H 118" live kind="signal" />
      <Wire d="M 118 274 V 248" live kind="signal" />
      <Wire d="M 118 274 V 300" live kind="signal" />
      <Wire d="M 118 248 H 140" live kind="signal" />
      <Wire d="M 118 300 H 140" live kind="signal" />
      <ContactH x={140} y={248} closed={callDown1} active={down} kind="signal" />
      <ContactH x={140} y={300} closed={callDown2} active={down} kind="signal" />
      <RailTag x={140} y={234}>I0.0 · CALL FLOOR 1</RailTag>
      <RailTag x={140} y={316}>I0.1 · CALL FLOOR 2</RailTag>
      <Wire d="M 198 248 H 226" live={down} kind="signal" />
      <Wire d="M 198 300 H 226" live={down} kind="signal" />
      <Wire d="M 226 248 V 300" live={down} kind="signal" />
      <Wire d="M 226 274 H 750" live={down} kind="signal" />
      <CoilH x={750} y={274} label="Q0.1" active={down} kind="signal" />
      <Wire d="M 816 274 H 990" live={down} kind="signal" />
      <Caption x={783} y={300} tone={down ? '#5eead4' : '#7f92a8'}>LIFT MOTOR · DOWN</Caption>

      <RungTitle y={356}>RUNG 3 · DOOR OUTPUT — OPENS WHEN THE CAR STOPS AT A FLOOR</RungTitle>
      <Wire d="M 70 432 H 150" live kind="signal" />
      <ContactH x={150} y={432} type="nc" closed={idle} active={state.doorOpen} kind="signal" />
      <RailTag x={150} y={416}>M0.2 · CAR STANDING STILL</RailTag>
      <Wire d="M 208 432 H 320" live={idle} kind="signal" />
      <ContactH x={320} y={432} closed={state.doorOpen} active={state.doorOpen} kind="signal" />
      <RailTag x={320} y={416}>I0.4 · DOOR OPEN LIMIT</RailTag>
      <Wire d="M 378 432 H 750" live={state.doorOpen} kind="signal" />
      <CoilH x={750} y={432} label="Q0.2" active={state.doorOpen} kind="signal" />
      <Wire d="M 816 432 H 990" live={state.doorOpen} kind="signal" />
      <Caption x={783} y={456} tone={state.doorOpen ? '#5eead4' : '#7f92a8'}>DOOR MOTOR · AUTO-CLOSE AFTER 3 s</Caption>

      <T x={96} y={516} size={9.2} fill="#7f92a8">Limit sensors I0.5 / I0.6 / I0.7 (LS1–LS3) tell the PLC which floor the car has reached.</T>
      <T x={96} y={534} size={9.2} fill="#7f92a8">Door interlock: the up and down rungs include a normally closed door-closed contact in the real program.</T>
      <T x={96} y={552} size={8.6} fill="#6f87a1">Rated load 320 kg · 3 floors · speed 0.85 floors/s in this simulation.</T>
    </LadderFrame>
  );
}

/* -------------------------------------------------------------------------- */
/*                           20  PLC TANK CONTROL                             */
/* -------------------------------------------------------------------------- */

function TankLadder({ state }: { state: SimState }) {
  const level = state.level;
  const sp = state.setpoint;
  const pump = state.pumpOn;
  const auto = state.autoOn;
  const lowCall = auto && level <= sp + 0.2;
  const highAlarm = level >= sp + 4;

  return (
    <LadderFrame>
      <RungTitle y={96}>RUNG 1 · PUMP OUTPUT — START BELOW SETPOINT, STOP AT SP + 4%</RungTitle>
      <Wire d="M 70 154 H 118" live kind="signal" />
      <Wire d="M 118 154 V 128" live kind="signal" />
      <Wire d="M 118 154 V 174" live kind="signal" />
      <Wire d="M 118 128 H 140" live kind="signal" />
      <Wire d="M 118 174 H 140" live kind="signal" />
      <ContactH x={140} y={128} closed={lowCall} active={lowCall && pump} kind="signal" />
      <ContactH x={140} y={174} closed={pump} active={pump} kind="signal" />
      <RailTag x={140} y={112}>LEVEL ≤ SETPOINT</RailTag>
      <RailTag x={140} y={190}>Q0.0 · SEAL-IN</RailTag>
      <Wire d="M 198 128 H 226" live={pump} kind="signal" />
      <Wire d="M 198 174 H 226" live={pump} kind="signal" />
      <Wire d="M 226 128 V 174" live={pump} kind="signal" />
      <Wire d="M 226 154 H 320" live={pump} kind="signal" />
      <ContactH x={320} y={154} closed={auto} active={auto && pump} kind="signal" />
      <RailTag x={320} y={138}>AUTO MODE · I0.2</RailTag>
      <Wire d="M 378 154 H 750" live={pump} kind="signal" />
      <CoilH x={750} y={154} label="Q0.0" active={pump} kind="signal" />
      <Wire d="M 816 154 H 990" live={pump} kind="signal" />
      <Caption x={783} y={180} tone={pump ? '#5eead4' : '#7f92a8'}>PUMP CONTACTOR · {level.toFixed(1)}%</Caption>

      <RungTitle y={232}>RUNG 2 · HIGH LEVEL ALARM — SETPOINT + 4%</RungTitle>
      <Wire d="M 70 290 H 160" live kind="signal" />
      <ContactH x={160} y={290} closed={highAlarm} active={highAlarm} kind="signal" />
      <RailTag x={160} y={274}>CMP ≥ SETPOINT + 4%</RailTag>
      <Wire d="M 218 290 H 750" live={highAlarm} kind="signal" />
      <CoilH x={750} y={290} label="Q0.1" active={highAlarm} kind="signal" />
      <Wire d="M 816 290 H 990" live={highAlarm} kind="signal" />
      <Caption x={783} y={314} tone={highAlarm ? '#fde68a' : '#7f92a8'}>HIGH LEVEL ALARM</Caption>

      <RungTitle y={344}>RUNG 3 · ANALOG SCALING — LEVEL TRANSMITTER ON IW64</RungTitle>
      <Wire d="M 70 414 H 150" live kind="signal" />
      <PlcBlock
        x={170}
        y={368}
        w={430}
        h={90}
        title="NORM_X + SCALE_X · 4–20 mA → 0–100%"
        active={auto}
        lines={[`IW64 raw: ${Math.round(level * 276.48)} counts · LEVEL: ${level.toFixed(1)} %`, `SETPOINT: ${sp.toFixed(1)} %  ·  PUMP OFF AT: ${(sp + 4).toFixed(1)} %`, 'Hysteresis band: +4 %']}
      />
      <Wire d="M 600 414 H 990" live kind="signal" />
      <T x={96} y={500} size={9.2} fill="#7f92a8">The graph in the control panel plots the level every 0.25 s. The green band is the hysteresis window above the setpoint.</T>
      <rect x={96} y={516} width={760} height={9} rx={4.5} fill="#132131" stroke="#2b3d52" />
      <rect x={96} y={516} width={Math.max(4, 760 * (level / 100))} height={9} rx={4.5} fill={pump ? '#2dd4bf' : '#fbbf24'} />
      <rect x={96 + 760 * Math.min(1, sp / 100)} y={512} width={3} height={17} fill="#fbbf24" />
      <T x={872} y={525} size={9.2} fill={pump ? '#5eead4' : '#fde68a'} weight={700}>
        {pump ? 'PUMP ON' : 'PUMP OFF'} · {level.toFixed(1)}%
      </T>
      <T x={96} y={552} size={8.6} fill="#6f87a1">Pump starts when LEVEL ≤ SETPOINT (+0.2% call) and stops when LEVEL ≥ SETPOINT + 4%.</T>
    </LadderFrame>
  );
}

/* -------------------------------------------------------------------------- */
/*                             21  PLC CRANE                                  */
/* -------------------------------------------------------------------------- */

function CraneLadder({ state }: { state: SimState }) {
  const estop = state.estop;
  const toB = state.craneTarget === 100 && !estop;
  const toA = state.craneTarget === 0 && !estop;
  const hoistDown = state.hoist === 'down' && !estop;

  return (
    <LadderFrame live={!estop}>
      <T x={1000} y={64} size={9.2} fill={estop ? '#fca5a5' : '#cfe0f3'} anchor="end" weight={700}>
        HOIST {state.hoist.toUpperCase()} · LOAD 500 kg · {estop ? 'E-STOP LATCHED' : 'SAFETY CIRCUIT HEALTHY'}
      </T>
      {/* Rung 1 */}
      <RungTitle y={84}>RUNG 1 · TRAVEL TO B — LS-B STOPS THE BRIDGE AT B</RungTitle>
      <Wire d="M 70 136 H 118" live kind="signal" />
      <Wire d="M 118 136 V 114" live kind="signal" />
      <Wire d="M 118 136 V 158" live kind="signal" />
      <Wire d="M 118 114 H 140" live kind="signal" />
      <Wire d="M 118 158 H 140" live kind="signal" />
      <ContactH x={140} y={114} closed={toB} active={toB} kind="signal" />
      <ContactH x={140} y={158} closed={toB} active={toB} kind="signal" />
      <RailTag x={140} y={102}>I0.1 · MOVE TO B</RailTag>
      <RailTag x={140} y={174}>Q0.0 · SEAL-IN</RailTag>
      <Wire d="M 198 114 H 226" live={toB} kind="signal" />
      <Wire d="M 198 158 H 226" live={toB} kind="signal" />
      <Wire d="M 226 114 V 158" live={toB} kind="signal" />
      <Wire d="M 226 136 H 260" live={toB} kind="signal" />
      <ContactH x={260} y={136} type="nc" closed={state.cranePos < 99.99} active={toB} kind="signal" />
      <RailTag x={260} y={112}>LS-B · LIMIT AT B (NC)</RailTag>
      <Wire d="M 318 136 H 346" live={toB && state.cranePos < 99.99} kind="signal" />
      <ContactH x={346} y={136} type="nc" closed={!estop} active={toB} kind="signal" />
      <RailTag x={346} y={112}>I0.2 · E-STOP (NC)</RailTag>
      <Wire d="M 404 136 H 750" live={toB} kind="signal" />
      <CoilH x={750} y={136} label="Q0.0" active={toB} kind="signal" />
      <Wire d="M 816 136 H 990" live={toB} kind="signal" />
      <Caption x={783} y={160} tone={toB ? '#5eead4' : '#7f92a8'}>BRIDGE TRAVEL → B</Caption>

      {/* Rung 2 */}
      <RungTitle y={202}>RUNG 2 · HOIST LOWERING — FOLLOWS TRAVEL TO B</RungTitle>
      <Wire d="M 70 254 H 160" live={!estop} kind="signal" />
      <ContactH x={160} y={254} closed={toB} active={hoistDown} kind="signal" />
      <RailTag x={160} y={236}>Q0.0 · TRAVEL TO B</RailTag>
      <Wire d="M 218 254 H 312" live={toB} kind="signal" />
      <ContactH x={312} y={254} type="nc" closed={!estop} active={hoistDown} kind="signal" />
      <RailTag x={312} y={236}>I0.2 · E-STOP (NC)</RailTag>
      <Wire d="M 370 254 H 750" live={hoistDown} kind="signal" />
      <CoilH x={750} y={254} label="Q0.1" active={hoistDown} kind="signal" />
      <Wire d="M 816 254 H 990" live={hoistDown} kind="signal" />
      <Caption x={783} y={278} tone={hoistDown ? '#fde68a' : '#7f92a8'}>HOIST MOTOR · LOWER</Caption>

      {/* Rung 3 */}
      <RungTitle y={320}>RUNG 3 · TRAVEL TO A — LS-A STOPS THE BRIDGE AT A</RungTitle>
      <Wire d="M 70 372 H 118" live kind="signal" />
      <Wire d="M 118 372 V 350" live kind="signal" />
      <Wire d="M 118 372 V 394" live kind="signal" />
      <Wire d="M 118 350 H 140" live kind="signal" />
      <Wire d="M 118 394 H 140" live kind="signal" />
      <ContactH x={140} y={350} closed={toA} active={toA} kind="signal" />
      <ContactH x={140} y={394} closed={toA} active={toA} kind="signal" />
      <RailTag x={140} y={338}>I0.0 · MOVE TO A</RailTag>
      <RailTag x={140} y={410}>Q0.2 · SEAL-IN</RailTag>
      <Wire d="M 198 350 H 226" live={toA} kind="signal" />
      <Wire d="M 198 394 H 226" live={toA} kind="signal" />
      <Wire d="M 226 350 V 394" live={toA} kind="signal" />
      <Wire d="M 226 372 H 256" live={toA} kind="signal" />
      <ContactH x={256} y={372} type="nc" closed={state.cranePos > 0.01} active={toA} kind="signal" />
      <RailTag x={256} y={350}>LS-A · LIMIT AT A (NC)</RailTag>
      <Wire d="M 314 372 H 338" live={toA && state.cranePos > 0.01} kind="signal" />
      <ContactH x={338} y={372} type="nc" closed={!estop} active={toA} kind="signal" />
      <RailTag x={338} y={350}>I0.2 · E-STOP (NC)</RailTag>
      <Wire d="M 396 372 H 750" live={toA} kind="signal" />
      <CoilH x={750} y={372} label="Q0.2" active={toA} kind="signal" />
      <Wire d="M 816 372 H 990" live={toA} kind="signal" />
      <Caption x={783} y={396} tone={toA ? '#5eead4' : '#7f92a8'}>BRIDGE TRAVEL → A</Caption>

      {/* Rung 4 */}
      <RungTitle y={438}>RUNG 4 · SAFETY RELAY — E-STOP OPENS THE SAFETY CIRCUIT</RungTitle>
      <Wire d="M 70 490 H 160" live={!estop} kind="signal" />
      <ContactH x={160} y={490} type="nc" closed={!estop} active={!estop} kind="signal" />
      <RailTag x={160} y={472}>I0.2 · E-STOP PUSHBUTTON (NC)</RailTag>
      <Wire d="M 218 490 H 750" live={!estop} kind="signal" />
      <CoilH x={750} y={490} label="KA" active={!estop} kind="signal" />
      <Wire d="M 816 490 H 990" live={!estop} kind="signal" />
      <Caption x={783} y={514} tone={!estop ? '#5eead4' : '#fca5a5'}>SAFETY RELAY · {estop ? 'TRIPPED' : 'HEALTHY'}</Caption>
      <T x={96} y={548} size={8.8} fill="#6f87a1">E-STOP is normally closed: pressing it opens the safety relay and removes every output at once. RESET is required before motion returns.</T>
      <T x={96} y={564} size={8.6} fill="#6f87a1">Rated load 500 kg · Limit switches LS-A and LS-B are normally closed and open at the end of travel.</T>
    </LadderFrame>
  );
}

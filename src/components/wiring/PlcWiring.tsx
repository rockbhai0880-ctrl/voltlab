import type { SimState } from '../../simulation/engine';
import { T } from '../primitives';
import { CWire, DinRail, WiringBoard, WTerm, type WirePhase } from './shared';

interface Io {
  addr: string;
  name: string;
  active: boolean;
  tone?: WirePhase;
}

function getIo(id: number, s: SimState): { inputs: Io[]; outputs: Io[]; note: string } {
  switch (id) {
    case 18: {
      const run = s.autoOn && !s.estop;
      return {
        note: 'One sensor pulse = one box. Diverter relay Q0.1 is pulsed by the counter for 0.4 s.',
        inputs: [
          { addr: 'I0.0', name: 'BOX PHOTO SENSOR', active: s.diverter },
          { addr: 'I0.1', name: 'START PUSHBUTTON', active: run },
          { addr: 'I0.2', name: 'STOP PUSHBUTTON', active: false },
          { addr: 'I0.3', name: 'COUNTER RESET', active: false },
        ],
        outputs: [
          { addr: 'Q0.0', name: 'CONVEYOR MOTOR', active: run, tone: 'SIG' },
          { addr: 'Q0.1', name: 'DIVERTER SOLENOID', active: s.diverter, tone: 'AMB' },
          { addr: 'Q0.2', name: 'BATCH COMPLETE LAMP', active: s.boxes >= 47, tone: 'GRN' },
        ],
      };
    }
    case 19:
      return {
        note: 'Call buttons set the target. Limit sensors confirm the floor. Door opens for 3 s on arrival.',
        inputs: [
          { addr: 'I0.0', name: 'CALL FLOOR 1', active: s.targetFloor === 1 },
          { addr: 'I0.1', name: 'CALL FLOOR 2', active: s.targetFloor === 2 },
          { addr: 'I0.2', name: 'CALL FLOOR 3', active: s.targetFloor === 3 },
          { addr: 'I0.4', name: 'DOOR OPEN LIMIT', active: s.doorOpen },
          { addr: 'I0.5', name: 'LS1 · FLOOR 1 LIMIT', active: Math.abs(s.position - 1) < 0.05 },
        ],
        outputs: [
          { addr: 'Q0.0', name: 'LIFT MOTOR · UP', active: s.liftDir === 'up', tone: 'SIG' },
          { addr: 'Q0.1', name: 'LIFT MOTOR · DOWN', active: s.liftDir === 'down', tone: 'AMB' },
          { addr: 'Q0.2', name: 'DOOR MOTOR', active: s.doorOpen, tone: 'GRN' },
        ],
      };
    case 20: {
      const high = s.level >= s.setpoint + 4;
      return {
        note: 'IW64 receives 4–20 mA from the level transmitter. Q0.0 drives the pump contactor through relay KA1.',
        inputs: [
          { addr: 'I0.0', name: 'LEVEL LOW SWITCH', active: s.level <= s.setpoint + 0.2 },
          { addr: 'I0.1', name: 'HIGH FLOAT SWITCH', active: high },
          { addr: 'I0.2', name: 'AUTO MODE SELECTOR', active: s.autoOn },
          { addr: 'IW64', name: 'LEVEL · 4–20 mA', active: s.level > 0 },
        ],
        outputs: [
          { addr: 'Q0.0', name: 'PUMP CONTACTOR', active: s.pumpOn, tone: 'SIG' },
          { addr: 'Q0.1', name: 'HIGH LEVEL ALARM', active: high, tone: 'AMB' },
          { addr: 'Q0.2', name: 'SCADA TELEMETRY', active: s.autoOn, tone: 'GRN' },
        ],
      };
    }
    default:
      return {
        note: 'E-STOP is wired normally closed. Pressing it removes 24 V from the safety relay and all outputs drop.',
        inputs: [
          { addr: 'I0.0', name: 'MOVE TO A PUSHBUTTON', active: s.craneTarget === 0 },
          { addr: 'I0.1', name: 'MOVE TO B PUSHBUTTON', active: s.craneTarget === 100 },
          { addr: 'I0.2', name: 'E-STOP PB (NC)', active: !s.estop },
          { addr: 'I0.3', name: 'LS-A · LIMIT AT A', active: s.cranePos <= 0.01 },
          { addr: 'I0.4', name: 'LS-B · LIMIT AT B', active: s.cranePos >= 99.99 },
        ],
        outputs: [
          { addr: 'Q0.0', name: 'BRIDGE TRAVEL → B', active: s.craneTarget === 100, tone: 'SIG' },
          { addr: 'Q0.1', name: 'HOIST LOWER', active: s.hoist === 'down', tone: 'AMB' },
          { addr: 'Q0.2', name: 'BRIDGE TRAVEL → A', active: s.craneTarget === 0, tone: 'GRN' },
          { addr: 'Q3.0', name: 'SAFETY RELAY KA', active: !s.estop, tone: 'RED' },
        ],
      };
  }
}

function FieldBox({
  x,
  y,
  w,
  addr,
  name,
  active,
  tone,
  side,
  stateText,
}: {
  x: number;
  y: number;
  w: number;
  addr: string;
  name: string;
  active: boolean;
  tone: string;
  side: 'left' | 'right';
  stateText: string;
}) {
  const ledX = side === 'left' ? x + w - 18 : x + 18;
  return (
    <g>
      <rect x={x} y={y} width={w} height={52} rx={9} fill="#0e1825" stroke={active ? tone : '#33465e'} strokeWidth={active ? 2 : 1.4} filter={active ? 'url(#glow)' : undefined} />
      <rect x={side === 'left' ? x + w - 5 : x} y={y + 8} width={5} height={36} rx={2.5} fill={active ? tone : '#40546c'} />
      <circle cx={ledX} cy={y + 26} r={5} fill={active ? tone : '#1b2b3d'} stroke={active ? '#ffffff' : '#4b5f78'} strokeWidth={1.2} />
      <T x={side === 'left' ? x + 14 : x + 32} y={y + 19} size={8.8} fill={tone} weight={800} spacing={0.3}>{addr}</T>
      <T x={side === 'left' ? x + 14 : x + 32} y={y + 33} size={8.6} fill="#d3e0ee" weight={700}>{name}</T>
      <T x={side === 'left' ? x + 14 : x + 32} y={y + 45} size={7.8} fill={active ? tone : '#7f92a8'} weight={600}>{stateText}</T>
    </g>
  );
}

export function PlcWiring({ id, state }: { id: number; state: SimState }) {
  const { inputs, outputs, note } = getIo(id, state);
  const pLCx = 252;
  const pLCw = 332;
  const pLCy = 56;
  const pLCh = 440;
  const inY = [100, 150, 200, 250, 300];
  const outY = [108, 166, 224, 282];
  const outTone: Record<string, string> = { SIG: '#2dd4bf', AMB: '#fbbf24', GRN: '#34d399', RED: '#f87171' };
  const stopped = state.estop;

  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>PLC I/O WIRING · SIMATIC S7-1200 · 24 V DC · SOURCE / SINK</T>
      <T x={24} y={44} size={8.6} fill="#7f92a8">Field inputs on the left · digital outputs on the right · wire numbers shown on each core</T>
      <DinRail x={14} y={360} w={740} />

      {/* PLC */}
      <rect x={pLCx + 6} y={pLCy + 8} width={pLCw} height={pLCh} rx={16} fill="#02060c" opacity={0.55} />
      <rect x={pLCx} y={pLCy} width={pLCw} height={pLCh} rx={16} fill="url(#deviceBody)" stroke={stopped ? '#7a3b46' : '#4b5f78'} strokeWidth={2.2} />
      <rect x={pLCx + 10} y={pLCy + 10} width={pLCw - 20} height={40} rx={8} fill="#0a131f" stroke="#263a52" />
      <T x={pLCx + pLCw / 2} y={pLCy + 28} size={10.5} fill="#99f6e4" anchor="middle" weight={800} spacing={1}>SIEMENS · SIMATIC</T>
      <T x={pLCx + pLCw / 2} y={pLCy + 42} size={8} fill="#7f92a8" anchor="middle" weight={600}>S7-1200 · CPU 1214C DC/DC/DC</T>

      {/* CPU faceplate */}
      <rect x={346} y={140} width={144} height={228} rx={12} fill="#101f31" stroke="#2e4662" strokeWidth={1.8} />
      <rect x={358} y={152} width={120} height={42} rx={6} fill="#07101a" stroke="#243b55" />
      <T x={418} y={170} size={10} fill="#7dd3fc" anchor="middle" weight={800} spacing={0.6}>CPU 1214C</T>
      <T x={418} y={183} size={7.6} fill="#7f92a8" anchor="middle">DC/DC/DC · 14 DI / 10 DO</T>
      {[
        { y: 212, label: 'RUN / STOP', color: '#34d399', on: !stopped },
        { y: 232, label: 'ERROR', color: '#f87171', on: stopped },
        { y: 252, label: 'MAINT', color: '#fbbf24', on: false },
      ].map((l) => (
        <g key={l.label}>
          <circle cx={374} cy={l.y} r={4.5} fill={l.on ? l.color : '#16263a'} stroke={l.on ? '#ffffff' : '#3e546e'} strokeWidth={1.1} filter={l.on ? 'url(#glow)' : undefined} />
          <T x={386} y={l.y + 3} size={8} fill={l.on ? l.color : '#7f92a8'} weight={700}>{l.label}</T>
        </g>
      ))}
      <rect x={358} y={272} width={120} height={34} rx={5} fill="#0b1522" stroke="#243b55" />
      <T x={418} y={287} size={7.6} fill="#5eead4" anchor="middle" weight={700}>PROFINET · X1 P1 / P2</T>
      <T x={418} y={298} size={7.2} fill="#7f92a8" anchor="middle">MAC … 4F:2A</T>
      <rect x={358} y={316} width={120} height={36} rx={5} fill="#0b1522" stroke="#243b55" />
      <T x={418} y={331} size={7.6} fill="#cfe0f3" anchor="middle" weight={700}>24 V DC IN · L+ / M</T>
      <T x={418} y={343} size={7.4} fill={stopped ? '#fca5a5' : state.autoOn || state.motorOn || state.craneTarget !== null ? '#34d399' : '#fbbf24'} anchor="middle" weight={700}>
        {stopped ? 'OUTPUTS INHIBITED' : 'CPU RUN · I/O ACTIVE'}
      </T>
      <T x={266} y={478} size={7.6} fill="#7f92a8" weight={700}>DI · 24 V DC</T>
      <T x={570} y={478} size={7.6} fill="#7f92a8" anchor="end" weight={700}>DQ · 24 V DC / 0.5 A</T>
      <WTerm x={300} y={496} label="L+" active phase="DC" dx={10} dy={3} />
      <WTerm x={340} y={496} label="M" active phase="N" dx={10} dy={3} />

      {/* Inputs */}
      {inputs.map((io, i) => {
        const y = inY[i];
        const tone = '#2dd4bf';
        return (
          <g key={io.addr}>
            <CWire d={`M 174 ${y} H 252`} phase="SIG" active={io.active} label={`W${i + 1}`} lx={192} ly={y - 6} />
            <WTerm x={252} y={y} active={io.active} phase="SIG" dx={0} dy={0} />
            <T x={264} y={y + 4} size={8.6} fill={io.active ? '#99f6e4' : '#9fb2c8'} weight={700}>{io.addr}</T>
            <FieldBox
              x={24}
              y={y - 26}
              w={150}
              addr={io.addr}
              name={io.name}
              active={io.active}
              tone={tone}
              side="left"
              stateText={io.active ? '● SIGNAL HIGH' : '○ LOW · 0 V'}
            />
          </g>
        );
      })}

      {/* Outputs */}
      {outputs.map((io, i) => {
        const y = outY[i];
        const phase = (io.tone ?? 'SIG') as WirePhase;
        const tone = outTone[phase] ?? '#2dd4bf';
        return (
          <g key={io.addr}>
            <CWire d={`M 584 ${y} H 806`} phase={phase} active={io.active} label={`W${i + 11}`} lx={612} ly={y - 6} />
            <WTerm x={584} y={y} active={io.active} phase={phase} dx={0} dy={0} />
            <T x={572} y={y + 4} size={8.6} fill={io.active ? '#f5fbff' : '#9fb2c8'} anchor="end" weight={700}>{io.addr}</T>
            <FieldBox
              x={806}
              y={y - 26}
              w={224}
              addr={io.addr}
              name={io.name}
              active={io.active}
              tone={tone}
              side="right"
              stateText={io.active ? '● OUTPUT ON · +24 V' : '○ OUTPUT OFF'}
            />
          </g>
        );
      })}

      {/* PSU */}
      <rect x={24} y={470} width={150} height={128} rx={12} fill="url(#deviceBody)" stroke="#4b5f78" strokeWidth={1.8} />
      <rect x={36} y={482} width={126} height={26} rx={6} fill="#0a131f" stroke="#263a52" />
      <T x={99} y={499} size={9.2} fill="#fdba74" anchor="middle" weight={800}>PSU · 24 V / 2.5 A</T>
      <T x={99} y={524} size={8} fill="#cfe0f3" anchor="middle">L / N input · 100–240 V AC</T>
      <T x={99} y={540} size={7.8} fill="#7f92a8" anchor="middle">Output +24 V DC regulated</T>
      <T x={99} y={556} size={7.8} fill="#7f92a8" anchor="middle">Short-circuit protected</T>
      <circle cx={44} cy={576} r={4} fill="#34d399" filter="url(#glow)" />
      <T x={54} y={579} size={7.8} fill="#34d399" weight={700}>DC OK</T>
      <WTerm x={174} y={498} active phase="DC" dx={8} dy={3} />
      <WTerm x={174} y={548} active phase="N" dx={8} dy={3} />
      <T x={154} y={490} size={7.8} fill="#fdba74" anchor="end" weight={700}>+24V</T>
      <T x={154} y={540} size={7.8} fill="#93c5fd" anchor="end" weight={700}>0V</T>
      <CWire d="M 174 498 H 300 V 496" phase="DC" active label="W21" lx={238} ly={490} />
      <CWire d="M 174 548 H 246 V 558 H 326 V 496" phase="N" active flow={false} />
      <T x={806} y={474} size={8.8} fill="#cfe0f3" weight={700}>NOTE</T>
      <T x={806} y={490} size={8.4} fill="#7f92a8">{note}</T>
      <T x={806} y={510} size={8.2} fill="#6f87a1">Use 0.5 mm² for 24 V signals and 1.0 mm² for 24 V power.</T>
      <T x={806} y={526} size={8.2} fill="#6f87a1">Keep sensor cables away from 400 V motor cables.</T>
      <T x={806} y={542} size={8.2} fill="#6f87a1">Wire numbers W1–W20 match the panel drawing.</T>
    </WiringBoard>
  );
}

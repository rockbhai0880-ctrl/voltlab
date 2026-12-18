import type { Circuit } from '../../data/circuits';
import type { SimState } from '../../simulation/engine';
import { Board, CoilV, ContactV, FuseV, Ground, LampV, MotorSym, PushButtonV, T, TerminalDot, Wire } from '../primitives';
import { NoteBox, SectionBadge, VerticalTag } from './shared';

export function DolSchematic({ circuit, state }: { circuit: Circuit; state: SimState }) {
  const id = circuit.id;
  const fault = state.fault;
  const motorOn = state.motorOn;
  const supplyOn = id === 5 ? state.powerOn : true;
  const controlTop = 52;
  const controlBottom = 506;
  const poles = [95, 155, 215];

  return (
    <Board viewBox="0 0 1040 560">
      {/* ---------------- POWER CIRCUIT ---------------- */}
      <SectionBadge x={56} y={26} label="POWER CIRCUIT · 400 V · 3~" />
      {['L1', 'L2', 'L3'].map((label, i) => (
        <T key={label} x={poles[i]} y={48} size={11} fill="#7cc0ff" anchor="middle" weight={700}>
          {label}
        </T>
      ))}
      {poles.map((x) => (
        <Wire key={`top-${x}`} d={`M ${x} 56 V 76`} live={supplyOn} kind="power" />
      ))}

      <ContactV x={poles[0]} y={76} closed={supplyOn} active={supplyOn} kind="power" />
      <ContactV x={poles[1]} y={76} closed={supplyOn} active={supplyOn} kind="power" />
      <ContactV x={poles[2]} y={76} closed={supplyOn} active={supplyOn} kind="power" />
      <line x1={poles[0] - 8} y1={95} x2={poles[2] + 8} y2={95} stroke={supplyOn ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={40} y={100}>-Q1</VerticalTag>
      <T x={64} y={100} size={8.5} fill="#6f87a1" anchor="end">MCB</T>

      {poles.map((x) => (
        <Wire key={`q-k-${x}`} d={`M ${x} 124 V 174`} live={supplyOn} kind="power" />
      ))}
      <ContactV x={poles[0]} y={174} closed={motorOn} active={motorOn} kind="power" />
      <ContactV x={poles[1]} y={174} closed={motorOn} active={motorOn} kind="power" />
      <ContactV x={poles[2]} y={174} closed={motorOn} active={motorOn} kind="power" />
      <line x1={poles[0] - 8} y1={192} x2={poles[2] + 8} y2={192} stroke={motorOn ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={40} y={198}>-KM1</VerticalTag>

      {poles.map((x) => (
        <Wire key={`k-f-${x}`} d={`M ${x} 222 V 278`} live={motorOn} kind="power" />
      ))}

      {/* Thermal overload F1 */}
      <rect x={66} y={278} width={178} height={48} rx={5} fill={motorOn ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={motorOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      {poles.map((x) => (
        <g key={`heater-${x}`}>
          <Wire d={`M ${x} 278 V 326`} live={motorOn} kind="power" width={2.4} flow={false} />
          <rect x={x - 6} y={289} width={12} height={26} rx={2.5} fill="#0a1420" stroke={motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.8} />
          <line x1={x - 6} y1={295} x2={x + 6} y2={295} stroke={motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
          <line x1={x - 6} y1={309} x2={x + 6} y2={309} stroke={motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
        </g>
      ))}
      <VerticalTag x={40} y={302}>-F1</VerticalTag>
      <T x={56} y={344} size={8.5} fill="#6f87a1">OVERLOAD</T>

      <Wire d={`M ${poles[0]} 326 V 418 H 111`} live={motorOn} kind="power" />
      <Wire d={`M ${poles[1]} 326 V 374`} live={motorOn} kind="power" />
      <Wire d={`M ${poles[2]} 326 V 418 H 199`} live={motorOn} kind="power" />
      <MotorSym x={155} y={418} r={40} active={motorOn} label="M1" sub="3~ 400V" />
      <Wire d="M 155 458 V 474" live={motorOn} kind="pe" width={2.4} flow={false} />
      <Ground x={155} y={474} active={motorOn} />
      <T x={155} y={538} size={9.5} fill="#7f92a8" anchor="middle">3~ 400 V · 50 Hz · 1440 RPM · 6.8 A</T>

      {/* ---------------- CONTROL CIRCUIT ---------------- */}
      <SectionBadge x={420} y={26} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d={`M 420 ${controlTop} H 1002`} live={supplyOn} kind="control" />
      <Wire d={`M 420 ${controlBottom} H 1002`} live={supplyOn} kind="neutral" flow={false} />
      <TerminalDot x={420} y={controlTop} live={supplyOn} kind="control" r={5} />
      <TerminalDot x={420} y={controlBottom} live={supplyOn} kind="neutral" r={5} />
      <T x={420} y={controlTop - 10} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={controlBottom + 18} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      {id === 1 && <JogControl state={state} />}
      {id === 2 && <SelfHoldControl state={state} />}
      {id === 3 && <JogRunControl state={state} />}
      {id === 4 && <TwoPlacesControl state={state} />}
      {id === 5 && <LampControl state={state} />}

      {fault && (
        <g>
          <rect x={432} y={470} width={300} height={26} rx={6} fill="rgba(248,113,113,.14)" stroke="#f87171" strokeWidth={1.2} />
          <T x={446} y={487} size={10} fill="#fecaca" weight={700}>OVERLOAD TRIPPED · F1 95–96 OPEN · RESET TO RUN</T>
        </g>
      )}
      {id !== 5 && (
        <T x={432} y={controlTop + 20} size={9} fill="#7c8fa6">
          {id === 1 ? 'S1 is momentary. No seal-in contact.' : id === 2 ? 'S2 START seals in through KM1 13–14.' : id === 3 ? 'S1 selects the control path.' : id === 4 ? 'START contacts in parallel. STOP contacts in series.' : ''}
        </T>
      )}
    </Board>
  );
}

function CoilTail({ x, motorOn, y = 328 }: { x: number; motorOn: boolean; y?: number }) {
  return (
    <>
      <CoilV x={x} y={y} label="KM1" active={motorOn} />
      <Wire d={`M ${x} ${y + 52} V 506`} live={motorOn} kind="control" />
      <T x={x + 34} y={y + 24} size={8.5} fill="#7c8fa6">A1</T>
      <T x={x + 34} y={y + 44} size={8.5} fill="#7c8fa6">A2</T>
    </>
  );
}

function JogControl({ state }: { state: SimState }) {
  const on = state.motorOn;
  const x = 560;
  return (
    <g>
      <Wire d={`M ${x} 52 V 80`} live />
      <FuseV x={x} y={80} active />
      <Wire d={`M ${x} 124 V 162`} live />
      <PushButtonV x={x} y={162} closed={on} active={on} />
      <Wire d={`M ${x} 210 V 320`} live={on} />
      <CoilTail x={x} motorOn={on} y={320} />
      <T x={x - 22} y={190} size={10} fill={on ? '#ffd2d8' : '#d6e1ee'} anchor="end" weight={700}>S1 JOG</T>
      <T x={x + 14} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <T x={x - 22} y={240} size={9} fill="#ff9da9" anchor="end">11</T>
      <T x={x - 22} y={254} size={9} fill="#ff9da9" anchor="end">14</T>
      <NoteBox
        x={650}
        y={150}
        w={310}
        title="WHY IT STOPS ON RELEASE"
        color="#fbbf24"
        lines={['No 13–14 contact is wired in parallel with S1.', 'The KM1 coil has only one path: through the', 'jog button. Release S1 and the coil drops at once.']}
      />
      <NoteBox
        x={650}
        y={296}
        w={310}
        title="USE IT FOR"
        color="#2dd4bf"
        lines={['Aligning a shaft, setting a tool or inching a', 'machine into position. The operator must keep', 'one hand on the button for every movement.']}
      />
      <T x={x + 40} y={346} size={10} fill="#fbbf24" weight={700}>COIL {on ? 'ENERGISED' : 'OFF'}</T>
    </g>
  );
}

function SelfHoldControl({ state }: { state: SimState }) {
  const on = state.motorOn;
  const stopClosed = !state.fault;
  const x = 555;
  const startX = 500;
  const holdX = 615;
  return (
    <g>
      <Wire d={`M ${x} 52 V 78`} live />
      <FuseV x={x} y={78} active />
      <Wire d={`M ${x} 122 V 156`} live />
      <PushButtonV x={x} y={156} type="nc" closed={stopClosed} active={stopClosed} />
      <Wire d={`M ${x} 204 V 238`} live={stopClosed} />
      <T x={x - 22} y={186} size={10} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>
      <T x={x + 14} y={112} size={9} fill="#8fa3ba">F2 · 2 A</T>

      {/* parallel START and holding branch */}
      <Wire d={`M ${startX} 238 H ${holdX}`} live={stopClosed} />
      <JunctionOn x={x} y={238} live={stopClosed} />
      <Wire d={`M ${startX} 238 V 252`} live={stopClosed} />
      <Wire d={`M ${holdX} 238 V 252`} live={on} />
      <PushButtonV x={startX} y={252} closed={on} active={on} />
      <ContactV x={holdX} y={252} closed={on} active={on} />
      <Wire d={`M ${startX} 300 V 326 H ${x}`} live={on} />
      <Wire d={`M ${holdX} 300 V 326 H ${x}`} live={on} />
      <Wire d={`M ${x} 326 V 350`} live={on} />
      <JunctionOn x={x} y={326} live={on} />
      <CoilTail x={x} motorOn={on} y={350} />

      <T x={startX - 14} y={280} size={10} fill={on ? '#ffd2d8' : '#d6e1ee'} anchor="end" weight={700}>S2 START</T>
      <T x={holdX + 16} y={280} size={10} fill={on ? '#fde68a' : '#d6e1ee'} weight={700}>KM1 13–14</T>
      <T x={holdX + 16} y={294} size={8.8} fill="#8fa3ba">HOLDING CONTACT</T>
      <path d={`M ${holdX - 10} 243 v 58`} stroke="#fbbf24" strokeOpacity={0.5} strokeWidth={5} strokeLinecap="round" fill="none" />
      <NoteBox
        x={710}
        y={332}
        w={262}
        title="SEAL-IN PATH"
        color="#2dd4bf"
        lines={['START is released. Current now', 'flows through KM1 13–14,', 'which is closed because KM1 is on.']}
      />
      <NoteBox
        x={710}
        y={110}
        w={262}
        title="THREE STEPS TO RUN"
        color="#fbbf24"
        lines={['1. Press and hold START.', '2. KM1 energises and 13–14 closes.', '3. Release START. The motor stays on.']}
      />
    </g>
  );
}

function JogRunControl({ state }: { state: SimState }) {
  const motorOn = state.motorOn;
  const isJog = state.mode === 'jog';
  const jogOn = motorOn && isJog;
  const runOn = motorOn && !isJog;
  const stopClosed = !state.fault;
  const controlX = 555;
  const jogX = 490;
  const runX = 640;
  const holdX = 730;
  return (
    <g>
      <Wire d={`M ${controlX} 52 V 78`} live />
      <FuseV x={controlX} y={78} active />
      <Wire d={`M ${controlX} 122 V 136`} live />
      <Wire d={`M ${jogX} 136 H 780`} live={stopClosed} />
      <JunctionOn x={controlX} y={136} live={stopClosed} />
      <T x={controlX - 22} y={112} size={9} fill="#8fa3ba" anchor="end">F2 · 2 A</T>

      {/* JOG path */}
      <Wire d={`M ${jogX} 136 V 150`} live={isJog} />
      <ContactV x={jogX} y={150} closed={isJog} active={isJog} />
      <Wire d={`M ${jogX} 198 V 212`} live={isJog} />
      <PushButtonV x={jogX} y={212} closed={jogOn} active={jogOn} />
      <Wire d={`M ${jogX} 260 V 356 H ${controlX}`} live={jogOn} />
      <T x={jogX - 16} y={168} size={10} fill={isJog ? '#fde68a' : '#d6e1ee'} anchor="end" weight={700}>S1 JOG</T>
      <T x={jogX - 16} y={230} size={10} fill="#ffd2d8" anchor="end" weight={700}>S2 JOG</T>
      <JunctionOn x={jogX} y={356} live={jogOn} />

      {/* RUN path */}
      <Wire d={`M ${runX} 136 V 150`} live={!isJog} />
      <ContactV x={runX} y={150} closed={!isJog} active={!isJog} />
      <Wire d={`M ${runX} 198 V 214`} live={!isJog && stopClosed} />
      <Wire d={`M ${runX} 214 H ${holdX}`} live={!isJog && stopClosed} />
      <JunctionOn x={runX} y={214} live={!isJog && stopClosed} />
      <Wire d={`M ${runX} 214 V 228`} live={runOn} />
      <Wire d={`M ${holdX} 214 V 228`} live={!isJog && stopClosed} />
      <PushButtonV x={runX} y={228} closed={runOn} active={runOn} />
      <ContactV x={holdX} y={228} closed={runOn} active={runOn} />
      <Wire d={`M ${runX} 276 V 296 H 685`} live={runOn} />
      <Wire d={`M ${holdX} 276 V 296 H 685`} live={runOn} />
      <Wire d="M 685 296 V 356 H 555" live={runOn} />
      <JunctionOn x={685} y={296} live={runOn} />
      <T x={runX - 16} y={168} size={10} fill={!isJog ? '#fde68a' : '#d6e1ee'} anchor="end" weight={700}>S1 RUN</T>
      <T x={runX - 16} y={246} size={10} fill="#ffd2d8" anchor="end" weight={700}>S3 START</T>
      <T x={holdX + 14} y={246} size={10} fill={runOn ? '#fde68a' : '#d6e1ee'} weight={700}>KM1 13–14</T>
      <T x={holdX + 14} y={260} size={8.5} fill="#8fa3ba">HOLD</T>

      <Wire d={`M ${controlX} 356 V 380`} live={motorOn} />
      <CoilTail x={controlX} motorOn={motorOn} y={380} />
      <T x={632} y={382} size={9.5} fill={isJog ? '#fbbf24' : '#34d399'} weight={700}>
        {isJog ? 'SELECTOR: JOG' : 'SELECTOR: RUN'}
      </T>
      <NoteBox
        x={810}
        y={96}
        w={176}
        title="MODE S1"
        color="#fbbf24"
        lines={['JOG · momentary only', 'RUN · START + 13–14', 'Change mode at standstill.']}
      />
      <NoteBox
        x={810}
        y={236}
        w={176}
        title="ONE COIL"
        color="#2dd4bf"
        lines={['Both paths end at', 'the same KM1 coil.', 'S1 selects the path.']}
      />
    </g>
  );
}

function TwoPlacesControl({ state }: { state: SimState }) {
  const on = state.motorOn;
  const ok = !state.fault;
  const stopX = 520;
  const xs = [470, 585, 700];
  return (
    <g>
      <Wire d={`M ${stopX} 52 V 78`} live={ok} />
      <FuseV x={stopX} y={78} active={ok} />
      <Wire d={`M ${stopX} 122 V 150`} live={ok} />
      <PushButtonV x={stopX} y={150} type="nc" closed={ok} active={ok} />
      <Wire d={`M ${stopX} 198 V 216`} live={ok} />
      <PushButtonV x={stopX} y={216} type="nc" closed={ok} active={ok} />
      <Wire d={`M ${stopX} 264 V 304`} live={ok} />
      <T x={stopX - 22} y={178} size={9.5} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP 1</T>
      <T x={stopX - 22} y={244} size={9.5} fill="#ffd2d8" anchor="end" weight={700}>S3 STOP 2</T>

      {/* three parallel branches: START 1, START 2, KM1 hold */}
      <Wire d={`M ${xs[0]} 304 H ${xs[2]}`} live={ok} />
      {xs.map((x) => (
        <g key={x}>
          <Wire d={`M ${x} 304 V 318`} live={x === xs[2] ? on : ok} />
          {x === xs[2] ? (
            <ContactV x={x} y={318} closed={on} active={on} />
          ) : (
            <PushButtonV x={x} y={318} closed={on} active={on} />
          )}
          <Wire d={`M ${x} 366 V 386`} live={on} />
        </g>
      ))}
      <Wire d={`M ${xs[0]} 386 H ${xs[2]}`} live={on} />
      <Wire d={`M ${xs[1]} 386 V 398 H 540 V 410`} live={on} />
      <JunctionOn x={xs[1]} y={386} live={on} />
      <T x={xs[0] + 12} y={346} size={9} fill={on ? '#ffd2d8' : '#d6e1ee'} weight={700}>S2 START 1</T>
      <T x={xs[1] + 12} y={346} size={9} fill={on ? '#ffd2d8' : '#d6e1ee'} weight={700}>S4 START 2</T>
      <T x={xs[2] + 12} y={346} size={9} fill={on ? '#fde68a' : '#d6e1ee'} weight={700}>KM1 13–14</T>
      <CoilTail x={540} motorOn={on} y={410} />

      <NoteBox
        x={846}
        y={100}
        w={150}
        title="TWO-PLACE LOGIC"
        color="#fbbf24"
        lines={['START 1 OR START 2', 'turns the motor on.', 'STOP 1 AND STOP 2', 'are in series, so', 'either one stops it.', 'One shared 13–14', 'holding contact.']}
      />
      <NoteBox
        x={846}
        y={286}
        w={150}
        title="TRY IT"
        color="#2dd4bf"
        lines={['START at LOC 1.', 'STOP at LOC 2.', 'START at LOC 2.', 'STOP at LOC 1.']}
      />
    </g>
  );
}

function LampControl({ state }: { state: SimState }) {
  const on = state.motorOn;
  const fault = state.fault;
  const supplyOn = state.powerOn;
  const ok = !fault;
  const x = 555;
  const startX = 500;
  const holdX = 615;
  return (
    <g>
      <Wire d={`M ${x} 52 V 78`} live={supplyOn} />
      <FuseV x={x} y={78} active={supplyOn} />
      <Wire d={`M ${x} 122 V 138`} live={supplyOn} />
      <PushButtonV x={x} y={138} type="nc" closed={ok} active={ok && supplyOn} />
      <Wire d={`M ${x} 186 V 230`} live={ok && supplyOn} />
      <T x={x - 22} y={166} size={9.5} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>

      <Wire d={`M ${startX} 230 H ${holdX}`} live={ok && supplyOn} />
      <JunctionOn x={x} y={230} live={ok && supplyOn} />
      <Wire d={`M ${startX} 230 V 244`} live={ok && supplyOn} />
      <Wire d={`M ${holdX} 230 V 244`} live={on} />
      <PushButtonV x={startX} y={244} closed={on} active={on} />
      <ContactV x={holdX} y={244} closed={on} active={on} />
      <Wire d={`M ${startX} 292 V 314 H ${x}`} live={on} />
      <Wire d={`M ${holdX} 292 V 314 H ${x}`} live={on} />
      <Wire d={`M ${x} 314 V 342`} live={on} />
      <JunctionOn x={x} y={314} live={on} />
      <T x={startX - 14} y={270} size={9.5} fill="#ffd2d8" anchor="end" weight={700}>S2 START</T>
      <T x={holdX + 14} y={270} size={9.5} fill={on ? '#fde68a' : '#d6e1ee'} weight={700}>KM1 HOLD</T>
      <CoilTail x={x} motorOn={on} y={342} />

      {/* HL2 POWER */}
      <Wire d={`M ${x} 130 H 720 V 152`} live={supplyOn} kind="control" />
      <JunctionOn x={x} y={130} live={supplyOn} />
      <LampV x={720} y={152} active={supplyOn} color="#60a5fa" />
      <Wire d="M 720 195 V 506" live={supplyOn} kind="neutral" flow={false} />
      <T x={744} y={176} size={10} fill="#93c5fd" weight={700}>HL2 · POWER</T>
      <T x={744} y={190} size={8.8} fill="#7c8fa6">After F2, before STOP</T>

      {/* HL1 RUN */}
      <Wire d="M 862 52 V 78" live={supplyOn} />
      <ContactV x={862} y={78} closed={on} active={on} />
      <Wire d="M 862 126 V 156" live={on} />
      <LampV x={862} y={156} active={on} color="#34d399" />
      <Wire d="M 862 199 V 506" live={on} kind="neutral" flow={false} />
      <T x={886} y={180} size={10} fill="#6ee7b7" weight={700}>HL1 · RUN</T>
      <T x={886} y={194} size={8.8} fill="#7c8fa6">KM1 13–14</T>

      {/* HL3 FAULT */}
      <Wire d="M 962 52 V 78" live={supplyOn} />
      <ContactV x={962} y={78} closed={fault} active={fault} />
      <Wire d="M 962 126 V 156" live={fault} />
      <LampV x={962} y={156} active={fault} color="#f87171" />
      <Wire d="M 962 199 V 506" live={fault} kind="neutral" flow={false} />
      <T x={904} y={226} size={10} fill="#fca5a5" weight={700} anchor="end">HL3 · FAULT</T>
      <T x={904} y={240} size={8.8} fill="#7c8fa6" anchor="end">F1 97–98</T>

      <T x={x + 34} y={366} size={8.5} fill="#7c8fa6">A1</T>
      <T x={x + 34} y={386} size={8.5} fill="#7c8fa6">A2</T>
      <T x={432} y={534} size={9.2} fill="#7c8fa6" weight={500}>
        Main switch Q1 is {supplyOn ? 'CLOSED' : 'OPEN'} · Control fuse F2 · Lamps are 230 V
      </T>
    </g>
  );
}

function JunctionOn({ x, y, live }: { x: number; y: number; live: boolean }) {
  return <circle cx={x} cy={y} r={3.5} fill={live ? '#ff8c99' : '#73859b'} stroke="#08111c" strokeWidth={1.2} />;
}

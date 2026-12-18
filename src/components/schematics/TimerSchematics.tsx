import type { SimState } from '../../simulation/engine';
import { OFF_DELAY_SECONDS, SEQUENCE_DELAY_SECONDS } from '../../simulation/engine';
import {
  Board,
  CoilH,
  ContactH,
  ContactV,
  FanSym,
  FuseH,
  Ground,
  MotorSym,
  PushButtonH,
  T,
  TerminalDot,
  TimerCoilH,
  Wire,
} from '../primitives';
import { NoteBox, SectionBadge, VerticalTag } from './shared';

function ControlRails({ live = true }: { live?: boolean }) {
  return (
    <g>
      <SectionBadge x={432} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 455 56 V 506" live={live} kind="control" />
      <Wire d="M 1000 56 V 506" live={live} kind="neutral" flow={false} />
      <TerminalDot x={455} y={56} live={live} kind="control" r={5} />
      <TerminalDot x={1000} y={56} live={live} kind="neutral" r={5} />
      <T x={455} y={44} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1000} y={44} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>
    </g>
  );
}

function H({ x, y, live, kind = 'control' }: { x: number; y: number; live: boolean; kind?: 'control' | 'power' }) {
  return <Wire d={`M ${x} ${y} H ${x + 10}`} live={live} kind={kind} width={2.4} flow={false} />;
}

function PowerMeter({
  pk,
  motors,
}: {
  pk: [number, number];
  motors: { x: number; on: boolean; label: string; sub: string; contactor: string }[];
}) {
  return (
    <g>
      <SectionBadge x={40} y={22} label="POWER CIRCUIT · 400 V · 3~" />
      {['L1', 'L2', 'L3'].map((label, i) => (
        <T key={label} x={70 + i * 34} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>
          {label}
        </T>
      ))}
      {[70, 104, 138].map((px) => (
        <Wire key={`top-${px}`} d={`M ${px} 52 V 66`} live kind="power" />
      ))}
      {[70, 104, 138].map((px) => (
        <ContactV key={`q-${px}`} x={px} y={66} closed active kind="power" />
      ))}
      <line x1={62} y1={86} x2={146} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={36} y={92}>-Q1</VerticalTag>
      <T x={70} y={60} size={8} fill="#6f87a1" anchor="middle">3P MCB</T>
      {[70, 104, 138].map((px) => (
        <Wire key={`q-join-${px}`} d={`M ${px} 114 V 138`} live kind="power" />
      ))}
      <Wire d="M 70 138 H 370" live kind="power" width={3.6} />
      {motors.map((m) => (
        <TerminalDot key={`jt-${m.x}`} x={m.x} y={138} live kind="power" r={4} />
      ))}
      <T x={pk[0]} y={128} size={8.4} fill="#6b8fb8" anchor="middle">3~ 400 V BUS</T>
      {motors.map((m) => (
        <g key={`m-${m.x}`}>
          <Wire d={`M ${m.x} 138 V 172`} live={m.on} kind="power" />
          <T x={m.x} y={168} size={8.6} fill="#93c5fd" anchor="middle" weight={700}>{m.contactor}</T>
          <ContactV x={m.x} y={176} closed={m.on} active={m.on} kind="power" />
          <Wire d={`M ${m.x} 224 V 246`} live={m.on} kind="power" />
          <rect x={m.x - 34} y={246} width={68} height={36} rx={5} fill={m.on ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={m.on ? '#5aa9ff' : '#3e5a7a'} strokeWidth={1.8} />
          <Wire d={`M ${m.x} 246 V 282`} live={m.on} kind="power" width={2.2} flow={false} />
          <rect x={m.x - 6} y={254} width={12} height={22} rx={2.5} fill="#0a1420" stroke={m.on ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
          <T x={m.x - 24} y={268} size={8.5} fill="#93c5fd" weight={700}>F{m.x === 150 ? '1' : '2'}</T>
          <Wire d={`M ${m.x} 282 V 322`} live={m.on} kind="power" />
          <MotorSym x={m.x} y={354} r={32} active={m.on} label={m.sub} sub={m.label} />
          <Wire d={`M ${m.x} 386 V 408`} live={m.on} kind="pe" width={2.2} flow={false} />
          <Ground x={m.x} y={408} active={m.on} />
        </g>
      ))}
    </g>
  );
}

/* -------------------------------------------------------------------------- */
/*                         10 / 11  SEQUENTIAL CONTROL                        */
/* -------------------------------------------------------------------------- */

export function SequentialSchematic({ state, timed }: { state: SimState; timed: boolean }) {
  const m1 = state.motorOn;
  const m2 = state.secondMotorOn;
  const fault = state.fault;
  const ok = !fault;

  const r1 = timed ? 130 : 130;
  const top1 = r1 - 22;
  const bot1 = r1 + 22;
  const r2 = timed ? 270 : 300;
  const top2 = r2 - 22;
  const bot2 = r2 + 22;
  const r3 = 400;

  return (
    <Board viewBox="0 0 1040 560">
      <PowerMeter
        pk={[300, 110]}
        motors={[
          { x: 150, on: m1, label: '1.5 kW', sub: 'M1', contactor: 'KM1' },
          { x: 320, on: m2, label: '2.2 kW', sub: 'M2', contactor: 'KM2' },
        ]}
      />
      <ControlRails />
      <T x={470} y={76} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>
        RUNG 1 · M1 CONTROL
      </T>
      <H x={455} y={r1} live />
      <FuseH x={470} y={r1} active />
      <H x={514} y={r1} live={ok} />
      <PushButtonH x={540} y={r1} type="nc" closed={ok} active={ok} />
      <T x={540} y={r1 - 24} size={9.2} fill="#ffd2d8" weight={700}>S1 STOP</T>
      <Wire d={`M 598 ${r1} H 618`} live={ok} />
      {[top1, bot1].map((y) => (
        <Wire key={`s1-${y}`} d={`M 618 ${r1} V ${y}`} live={ok} />
      ))}
      <TerminalDot x={618} y={r1} live={ok} r={3.4} />
      <Wire d={`M 618 ${top1} H 636`} live={ok} />
      <Wire d={`M 618 ${bot1} H 636`} live={ok} />
      <PushButtonH x={636} y={top1} closed={m1} active={m1} />
      <ContactH x={636} y={bot1} closed={m1} active={m1} />
      <T x={636} y={top1 - 14} size={9.2} fill="#ffd2d8" weight={700}>S2 START</T>
      <T x={636} y={bot1 + 16} size={8.8} fill={m1 ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14 · HOLD</T>
      <Wire d={`M 694 ${top1} H 716`} live={m1} />
      <Wire d={`M 694 ${bot1} H 716`} live={m1} />
      <Wire d={`M 716 ${top1} V ${bot1}`} live={m1} />
      <TerminalDot x={716} y={r1} live={m1} r={3.4} />
      <Wire d={`M 716 ${r1} H 780`} live={m1} />
      <CoilH x={780} y={r1} label="KM1" active={m1} />
      <Wire d="M 846 130 H 1000" live={m1} />

      {!timed ? (
        <>
          <T x={470} y={258} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>
            RUNG 2 · M2 PERMISSIVE — M1 MUST RUN FIRST
          </T>
          <H x={455} y={r2} live />
          <FuseH x={470} y={r2} active />
          <T x={470} y={r2 + 20} size={8} fill="#8fa3ba">F3</T>
          <H x={514} y={r2} live={ok} />
          <ContactH x={536} y={r2} closed={m1} active={m1 && m2} />
          <T x={536} y={r2 - 22} size={8.8} fill="#cfe0f3" weight={700}>KM1 AUX 13–14</T>
          <Wire d={`M 594 ${r2} H 612`} live={m1} />
          {[top2, bot2].map((y) => (
            <Wire key={`s2-${y}`} d={`M 612 ${r2} V ${y}`} live={m1} />
          ))}
          <TerminalDot x={612} y={r2} live={m1} r={3.4} />
          <Wire d={`M 612 ${top2} H 630`} live={m1} />
          <Wire d={`M 612 ${bot2} H 630`} live={m1} />
          <PushButtonH x={630} y={top2} closed={m2} active={m2} />
          <ContactH x={630} y={bot2} closed={m2} active={m2} />
          <T x={630} y={top2 - 14} size={9.2} fill="#ffd2d8" weight={700}>S3 START M2</T>
          <T x={630} y={bot2 + 16} size={8.8} fill={m2 ? '#fde68a' : '#cfe0f3'} weight={700}>KM2 13–14 · HOLD</T>
          <Wire d={`M 688 ${top2} H 712`} live={m2} />
          <Wire d={`M 688 ${bot2} H 712`} live={m2} />
          <Wire d={`M 712 ${top2} V ${bot2}`} live={m2} />
          <TerminalDot x={712} y={r2} live={m2} r={3.4} />
          <Wire d={`M 712 ${r2} H 780`} live={m2} />
          <CoilH x={780} y={r2} label="KM2" active={m2} />
          <Wire d="M 846 300 H 1000" live={m2} />

          <NoteBox
            x={470}
            y={388}
            w={486}
            title="NO TIMER · PURE INTERLOCK"
            color="#2dd4bf"
            lines={['M1 13–14 gives permission to M2. With M1 off, START M2 does nothing.', 'STOP drops M1. The permissive opens and M2 drops at the same time.', 'This is the basic sequence used on conveyors, compressors and pumps.']}
          />
          {!m1 && (
            <T x={884} y={275} size={8.2} fill="#fbbf24" anchor="middle" weight={700}>M2 BLOCKED</T>
          )}
          {m1 && !m2 && (
            <T x={916} y={275} size={8.2} fill="#34d399" anchor="middle" weight={700}>PERMISSIVE OK</T>
          )}
        </>
      ) : (
        <>
          <T x={470} y={216} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>
            RUNG 2 · TIMER KT — STARTS WITH M1
          </T>
          <H x={455} y={r2} live />
          <FuseH x={470} y={r2} active />
          <T x={470} y={r2 + 20} size={8} fill="#8fa3ba">F3</T>
          <H x={514} y={r2} live={ok} />
          <ContactH x={536} y={r2} closed={m1} active={state.timerOn} />
          <T x={536} y={r2 - 22} size={8.8} fill="#cfe0f3" weight={700}>KM1 AUX</T>
          <Wire d={`M 594 ${r2} H 644`} live={m1} />
          <TimerCoilH x={650} y={r2} label="KT" active={state.timerOn} />
          <Wire d="M 724 270 H 1000" live={state.timerOn} />
          <T x={660} y={r2 + 38} size={8.8} fill={state.timerOn ? '#fde68a' : '#cfe0f3'} weight={700}>
            ON-DELAY · {SEQUENCE_DELAY_SECONDS} s {state.timerOn ? `· ${state.timerLeft.toFixed(1)} s LEFT` : state.timerDone ? '· DONE' : ''}
          </T>

          <T x={470} y={344} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>
            RUNG 3 · M2 STARTS AFTER THE DELAY
          </T>
          <H x={455} y={r3} live />
          <FuseH x={470} y={r3} active />
          <H x={514} y={r3} live={ok} />
          <ContactH x={536} y={r3} closed={m1} active={m1 && state.timerDone} />
          <T x={536} y={r3 - 20} size={8.8} fill="#cfe0f3" weight={700}>KM1 AUX</T>
          <Wire d={`M 594 ${r3} H 610`} live={m1} />
          <ContactH x={610} y={r3} closed={state.timerDone} active={m2} />
          <T x={610} y={r3 - 20} size={8.8} fill="#cfe0f3" weight={700}>KT 17–18 · 5 s</T>
          <Wire d={`M 668 ${r3} H 760`} live={m2} />
          <CoilH x={760} y={r3} label="KM2" active={m2} />
          <Wire d="M 826 400 H 1000" live={m2} />
          <T x={470} y={480} size={9} fill="#7f92a8">STOP drops M1 and M2 together, and resets the timer. Press START again to repeat.</T>
        </>
      )}
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                              12  OFF-DELAY FAN                             */
/* -------------------------------------------------------------------------- */

export function OffDelaySchematic({ state }: { state: SimState }) {
  const fanOn = state.motorOn;
  const timing = state.timerOn;
  const r1 = 170;
  const r2 = 330;
  const left = 455;
  const right = 1000;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={45} y={22} label="POWER CIRCUIT · 230 V · 1~" />
      <T x={95} y={46} size={11} fill="#c08457" anchor="middle" weight={700}>L</T>
      <T x={150} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>N</T>
      <Wire d="M 95 52 V 68" live kind="power" />
      <Wire d="M 150 52 V 68" live kind="neutral" />
      <ContactV x={95} y={68} closed active kind="power" />
      <ContactV x={150} y={68} closed active kind="neutral" />
      <line x1={87} y1={86} x2={158} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={50} y={92}>-Q1</VerticalTag>
      <Wire d="M 95 116 V 150" live kind="power" />
      <Wire d="M 150 116 V 150" live kind="neutral" />
      <ContactV x={95} y={150} closed={fanOn} active={fanOn} kind="power" />
      <ContactV x={150} y={150} closed={fanOn} active={fanOn} kind="neutral" />
      <line x1={87} y1={170} x2={158} y2={170} stroke={fanOn ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <T x={72} y={178} size={10} fill="#93c5fd" anchor="end" weight={700}>-KM1</T>
      <Wire d="M 95 198 V 244" live={fanOn} kind="power" />
      <Wire d="M 150 198 V 244" live={fanOn} kind="neutral" />
      <rect x={68} y={244} width={110} height={42} rx={5} fill={fanOn ? 'rgba(56,189,248,.09)' : '#0e1825'} stroke={fanOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      <Wire d="M 95 244 V 286" live={fanOn} kind="power" width={2.4} flow={false} />
      <Wire d="M 150 244 V 286" live={fanOn} kind="neutral" width={2.4} flow={false} />
      <rect x={89} y={255} width={12} height={20} rx={2.5} fill="#0a1420" stroke={fanOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <rect x={144} y={255} width={12} height={20} rx={2.5} fill="#0a1420" stroke={fanOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <T x={86} y={272} size={9.5} fill="#93c5fd" anchor="end" weight={700}>-F1</T>
      <Wire d="M 95 286 V 392 H 90" live={fanOn} kind="power" />
      <Wire d="M 150 286 V 392 H 155" live={fanOn} kind="neutral" />
      <FanSym x={122} y={392} r={33} active={fanOn} />
      <T x={122} y={448} size={10.5} fill={fanOn ? '#e0f2fe' : '#cfe0f3'} anchor="middle" weight={700}>M1 · EXHAUST FAN</T>
      <T x={122} y={464} size={8.6} fill="#7c8fa6" anchor="middle">230 V · 0.75 kW · 1380 RPM</T>
      <T x={122} y={490} size={9} fill={timing ? '#fbbf24' : fanOn ? '#34d399' : '#7c8fa6'} anchor="middle" weight={700}>
        {timing ? `OFF-DELAY TIMING · ${state.timerLeft.toFixed(1)} s LEFT` : fanOn ? 'FAN RUNNING' : 'FAN STOPPED'}
      </T>

      <ControlRails />
      <T x={470} y={84} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>RUNG 1 · FAN HOLDING CIRCUIT</T>
      <H x={left} y={r1} live />
      <FuseH x={470} y={r1} active />
      <T x={470} y={r1 + 20} size={8} fill="#8fa3ba">F2</T>
      <H x={514} y={r1} live={!state.fault} />
      <Wire d={`M 548 ${r1} V ${r1 - 34}`} live={!state.fault} />
      <Wire d={`M 548 ${r1} V ${r1 + 34}`} live={!state.fault} />
      <TerminalDot x={548} y={r1} live={!state.fault} r={3.4} />
      <Wire d={`M 548 ${r1 - 34} H 570`} live={!state.fault} />
      <Wire d={`M 548 ${r1 + 34} H 570`} live={!state.fault} />
      <PushButtonH x={570} y={r1 - 34} closed={fanOn && !timing} active={fanOn && !timing} />
      <ContactH x={570} y={r1} closed={fanOn} active={fanOn} />
      <ContactH x={570} y={r1 + 34} closed={fanOn} active={fanOn && timing} />
      <T x={570} y={r1 - 50} size={9.2} fill="#ffd2d8" weight={700}>S2 START</T>
      <T x={638} y={r1 - 10} size={8.8} fill={fanOn ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14 · HOLD</T>
      <T x={638} y={r1 + 52} size={8.8} fill={timing ? '#fde68a' : '#cfe0f3'} weight={700}>KT 17–18 · TIMED HOLD</T>
      <Wire d={`M 628 ${r1 - 34} H 692`} live={fanOn} />
      <Wire d={`M 628 ${r1} H 692`} live={fanOn} />
      <Wire d={`M 628 ${r1 + 34} H 692`} live={fanOn} />
      <Wire d={`M 692 ${r1 - 34} V ${r1 + 34}`} live={fanOn} />
      <TerminalDot x={692} y={r1} live={fanOn} r={3.4} />
      <Wire d={`M 692 ${r1} H 760`} live={fanOn} />
      <CoilH x={760} y={r1} label="KM1" active={fanOn} />
      <Wire d={`M 826 ${r1} H ${right}`} live={fanOn} />

      <T x={470} y={286} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>RUNG 2 · STOP STARTS THE OFF-DELAY TIMER</T>
      <H x={left} y={r2} live />
      <FuseH x={470} y={r2} active />
      <T x={470} y={r2 + 20} size={8} fill="#8fa3ba">F3</T>
      <H x={514} y={r2} live={!state.fault} />
      <PushButtonH x={548} y={r2} closed={timing} active={timing} />
      <T x={548} y={r2 - 22} size={9.2} fill="#ffd2d8" weight={700}>S1 STOP</T>
      <Wire d={`M 606 ${r2} H 648`} live={timing} />
      <TimerCoilH x={650} y={r2} label="KT" active={timing} />
      <Wire d={`M 724 ${r2} H ${right}`} live={timing} />
      <T x={650} y={r2 + 40} size={8.8} fill={timing ? '#fde68a' : '#cfe0f3'} weight={700}>
        OFF-DELAY {OFF_DELAY_SECONDS} s {timing ? `· ${state.timerLeft.toFixed(1)} s LEFT` : '· READY'}
      </T>
      <T x={850} y={r2 - 8} size={8.4} fill="#7c8fa6" anchor="middle">S1 STOP is a normally open input</T>

      <NoteBox
        x={650}
        y={380}
        w={330}
        title="OFF-DELAY IN 3 STEPS"
        color="#2dd4bf"
        lines={['1. START latches KM1. The fan runs.', '2. STOP energises timer KT, not KM1 directly.', '3. After 8 s, KT 17–18 opens and the fan stops.']}
      />
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                              13  CYCLIC RUN/PAUSE                          */
/* -------------------------------------------------------------------------- */

export function CyclicSchematic({ state }: { state: SimState }) {
  const auto = state.autoOn;
  const motorOn = state.motorOn;
  const fault = state.fault;
  const ok = !fault;
  const running = state.phase === 'run' && auto;
  const pausing = state.phase === 'pause' && auto;
  const r1 = 122;
  const r2 = 232;
  const r3 = 336;
  const r4 = 440;
  const left = 455;
  const right = 1000;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={45} y={22} label="POWER CIRCUIT · 230 V · 1~" />
      <T x={95} y={46} size={11} fill="#c08457" anchor="middle" weight={700}>L</T>
      <T x={150} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>N</T>
      <Wire d="M 95 52 V 68" live kind="power" />
      <Wire d="M 150 52 V 68" live kind="neutral" />
      <ContactV x={95} y={68} closed active kind="power" />
      <ContactV x={150} y={68} closed active kind="neutral" />
      <line x1={87} y1={86} x2={158} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={50} y={92}>-Q1</VerticalTag>
      <Wire d="M 95 116 V 150" live kind="power" />
      <Wire d="M 150 116 V 150" live kind="neutral" />
      <ContactV x={95} y={150} closed={motorOn} active={motorOn} kind="power" />
      <ContactV x={150} y={150} closed={motorOn} active={motorOn} kind="neutral" />
      <line x1={87} y1={170} x2={158} y2={170} stroke={motorOn ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <T x={72} y={178} size={10} fill="#93c5fd" anchor="end" weight={700}>-KM1</T>
      <Wire d="M 95 198 V 244" live={motorOn} kind="power" />
      <Wire d="M 150 198 V 244" live={motorOn} kind="neutral" />
      <rect x={68} y={244} width={110} height={42} rx={5} fill={motorOn ? 'rgba(56,189,248,.09)' : '#0e1825'} stroke={motorOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      <Wire d="M 95 244 V 286" live={motorOn} kind="power" width={2.4} flow={false} />
      <Wire d="M 150 244 V 286" live={motorOn} kind="neutral" width={2.4} flow={false} />
      <rect x={89} y={255} width={12} height={20} rx={2.5} fill="#0a1420" stroke={motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <rect x={144} y={255} width={12} height={20} rx={2.5} fill="#0a1420" stroke={motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.7} />
      <T x={86} y={272} size={9.5} fill="#93c5fd" anchor="end" weight={700}>-F1</T>
      <Wire d="M 95 286 V 412 H 84" live={motorOn} kind="power" />
      <Wire d="M 150 286 V 412 H 160" live={motorOn} kind="neutral" />
      <MotorSym x={122} y={412} r={38} active={motorOn} label="M1" sub="LOAD" />
      <T x={122} y={468} size={10.5} fill={motorOn ? '#e0f2fe' : '#cfe0f3'} anchor="middle" weight={700}>M1 · DOSING PUMP</T>
      <T x={122} y={484} size={8.6} fill="#7c8fa6" anchor="middle">230 V · 4 s ON / 2 s OFF</T>
      <T x={122} y={512} size={9.4} fill={running ? '#34d399' : pausing ? '#fbbf24' : '#7c8fa6'} anchor="middle" weight={700}>
        {running ? 'CYCLE · RUN PHASE' : pausing ? 'CYCLE · PAUSE PHASE' : 'CYCLE STOPPED'}
      </T>

      <ControlRails />
      <T x={470} y={76} size={9.2} fill="#fbbf24" weight={700} spacing={0.5}>
        CYCLIC TIMER · T1 = 4 s RUN · T2 = 2 s PAUSE
      </T>
      {/* Rung 1 : cycle relay KA */}
      <H x={left} y={r1} live />
      <FuseH x={470} y={r1} active />
      <H x={514} y={r1} live={ok} />
      <PushButtonH x={540} y={r1} type="nc" closed={ok} active={ok} />
      <T x={540} y={r1 - 24} size={9.2} fill="#ffd2d8" weight={700}>S1 STOP</T>
      <Wire d={`M 598 ${r1} H 626`} live={ok} />
      {[r1 - 18, r1 + 18].map((y) => (
        <Wire key={`ka-${y}`} d={`M 626 ${r1} V ${y}`} live={ok} />
      ))}
      <TerminalDot x={626} y={r1} live={ok} r={3.4} />
      <Wire d={`M 626 ${r1 - 18} H 640`} live={ok} />
      <Wire d={`M 626 ${r1 + 18} H 640`} live={ok} />
      <PushButtonH x={640} y={r1 - 18} closed={auto} active={auto} />
      <ContactH x={640} y={r1 + 18} closed={auto} active={auto} />
      <T x={640} y={r1 - 34} size={9.2} fill="#ffd2d8" weight={700}>S2 START</T>
      <T x={640} y={r1 + 52} size={8.8} fill={auto ? '#fde68a' : '#cfe0f3'} weight={700}>KA 13–14 · HOLD</T>
      <Wire d={`M 698 ${r1 - 18} H 722`} live={auto} />
      <Wire d={`M 698 ${r1 + 18} H 722`} live={auto} />
      <Wire d={`M 722 ${r1 - 18} V ${r1 + 18}`} live={auto} />
      <TerminalDot x={722} y={r1} live={auto} r={3.4} />
      <Wire d={`M 722 ${r1} H 760`} live={auto} />
      <CoilH x={760} y={r1} label="KA" active={auto} />
      <Wire d={`M 826 ${r1} H ${right}`} live={auto} />

      {/* Rung 2 : run timer */}
      <H x={left} y={r2} live />
      <FuseH x={470} y={r2} active />
      <H x={514} y={r2} live={ok} />
      <ContactH x={540} y={r2} closed={auto} active={auto && running} />
      <T x={540} y={r2 - 22} size={8.8} fill="#cfe0f3" weight={700}>KA AUX · CYCLE ENABLE</T>
      <Wire d={`M 598 ${r2} H 640`} live={auto} />
      <TimerCoilH x={650} y={r2} label="KT-RUN" active={running && state.timerOn} />
      <Wire d={`M 724 ${r2} H ${right}`} live={running} />
      <T x={760} y={r2 + 4} size={8.8} fill={running ? '#fde68a' : '#cfe0f3'} weight={700}>
        T1 · 4 s {running ? `· ${state.timerLeft.toFixed(1)} s` : ''}
      </T>
      <T x={932} y={r2 + 4} size={8.6} fill="#34d399" anchor="end" weight={700}>{running ? 'RUN' : ''}</T>

      {/* Rung 3 : pause timer */}
      <H x={left} y={r3} live />
      <FuseH x={470} y={r3} active />
      <H x={514} y={r3} live={ok} />
      <ContactH x={540} y={r3} closed={auto} active={pausing} />
      <T x={540} y={r3 - 22} size={8.8} fill="#cfe0f3" weight={700}>KA AUX · CYCLE ENABLE</T>
      <Wire d={`M 598 ${r3} H 640`} live={auto} />
      <TimerCoilH x={650} y={r3} label="KT-P" active={pausing} />
      <Wire d={`M 724 ${r3} H ${right}`} live={pausing} />
      <T x={760} y={r3 + 4} size={8.8} fill={pausing ? '#fde68a' : '#cfe0f3'} weight={700}>
        T2 · 2 s {pausing ? `· ${state.timerLeft.toFixed(1)} s` : ''}
      </T>
      <T x={932} y={r3 + 4} size={8.6} fill="#fbbf24" anchor="end" weight={700}>{pausing ? 'PAUSE' : ''}</T>

      {/* Rung 4 : output contactor */}
      <H x={left} y={r4} live />
      <FuseH x={470} y={r4} active />
      <H x={514} y={r4} live={ok} />
      <ContactH x={540} y={r4} closed={auto} active={running} />
      <Wire d={`M 598 ${r4} H 612`} live={auto} />
      <ContactH x={612} y={r4} closed={auto && state.phase === 'run'} active={motorOn} />
      <T x={540} y={r4 - 22} size={8.8} fill="#cfe0f3" weight={700}>KA AUX</T>
      <T x={612} y={r4 - 22} size={8.8} fill="#cfe0f3" weight={700}>KT-RUN 17–18</T>
      <Wire d={`M 670 ${r4} H 760`} live={motorOn} />
      <CoilH x={760} y={r4} label="KM1" active={motorOn} />
      <Wire d={`M 826 ${r4} H ${right}`} live={motorOn} />
      <T x={760} y={r4 + 28} size={8.4} fill="#93c5fd" weight={700}>LOAD CONTACTOR</T>
      <T x={470} y={492} size={9.2} fill="#7f92a8">The timer restarts itself after each pause. Press STOP to end the cycle and reset the sequence.</T>
    </Board>
  );
}

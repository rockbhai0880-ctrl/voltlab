import type { Circuit } from '../../data/circuits';
import type { SimState } from '../../simulation/engine';
import { STAR_DELTA_SECONDS } from '../../simulation/engine';
import { Board, CoilV, ContactV, FuseV, Ground, MotorSym, PushButtonV, T, TerminalDot, Wire } from '../primitives';
import { ArrowDown, NoteBox, SectionBadge, VerticalTag } from './shared';

/* -------------------------------------------------------------------------- */
/*                         06 / 07  FORWARD / REVERSE                         */
/* -------------------------------------------------------------------------- */

export function ReversingSchematic({ circuit, state }: { circuit: Circuit; state: SimState }) {
  const id = circuit.id;
  const fault = state.fault;
  const fwd = state.motorOn && state.direction === 'fwd';
  const rev = state.motorOn && state.direction === 'rev';
  const interlockFwdClosed = state.direction !== 'rev';
  const interlockRevClosed = state.direction !== 'fwd';
  const ls1Closed = state.position < 100;
  const ls2Closed = state.position > 0;
  const fwdFeed = !fault && interlockFwdClosed && (id !== 7 || ls1Closed);
  const revFeed = !fault && interlockRevClosed && (id !== 7 || ls2Closed);

  const qx = [70, 120, 170];
  const k2x = [235, 285, 335];
  const f1x = [190, 240, 290];
  const lowTargets = [[190, 240, 290], [235, 285, 335]];
  const f1Lanes: [number, number, number][] = [
    [220, 232, 244],
    [262, 274, 286],
  ];
  const motorRoutes = [[190, 240, 290], [235, 285, 335]];

  const stopX = 515;
  const nodeY = id === 7 ? 334 : 278;
  const startY = id === 7 ? 346 : 290;
  const lowerBus = id === 7 ? 414 : 358;
  const coilY = id === 7 ? 430 : 380;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="POWER CIRCUIT · 400 V · 3~" />
      {['L1', 'L2', 'L3'].map((label, i) => (
        <T key={label} x={qx[i]} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>
          {label}
        </T>
      ))}
      {qx.map((x) => (
        <Wire key={`top-${x}`} d={`M ${x} 52 V 66`} live kind="power" />
      ))}
      {qx.map((x) => (
        <ContactV key={`q-${x}`} x={x} y={66} closed active kind="power" />
      ))}
      <line x1={qx[0] - 8} y1={86} x2={qx[2] + 8} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={38} y={92}>-Q1</VerticalTag>
      <T x={62} y={122} size={8.5} fill="#6f87a1" anchor="end">MCB</T>

      {qx.map((x) => (
        <Wire key={`qk-${x}`} d={`M ${x} 114 V 136`} live kind="power" />
      ))}
      <Wire d="M 70 136 H 335" live kind="power" width={3.4} />
      {[120, 170, 235, 285].map((x) => (
        <TerminalDot key={`j-${x}`} x={x} y={136} live kind="power" r={3.4} />
      ))}
      {[...qx, ...k2x].map((x) => (
        <Wire key={`drop-${x}`} d={`M ${x} 136 V 156`} live kind="power" />
      ))}
      <T x={120} y={150} size={8.5} fill="#93c5fd" anchor="middle" weight={700}>KM1 · FWD</T>
      <T x={285} y={150} size={8.5} fill="#fbbf24" anchor="middle" weight={700}>KM2 · REV</T>
      {qx.map((x) => (
        <ContactV key={`km1-${x}`} x={x} y={156} closed={fwd} active={fwd} kind="power" />
      ))}
      {k2x.map((x) => (
        <ContactV key={`km2-${x}`} x={x} y={156} closed={rev} active={rev} kind="power" />
      ))}
      <line x1={qx[0] - 8} y1={176} x2={qx[2] + 8} y2={176} stroke={fwd ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <line x1={k2x[0] - 8} y1={176} x2={k2x[2] + 8} y2={176} stroke={rev ? '#fbbf24' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" opacity={0.85} />

      {/* KM1 outputs to overload */}
      {motorRoutes[0].map((x, i) => (
        <Wire key={`km1-out-${x}`} d={`M ${x} 204 V ${f1Lanes[0][i]} H ${lowTargets[0][i]} V 310`} live={fwd} kind="power" />
      ))}
      {/* KM2 outputs with L1 / L3 phase swap */}
      {motorRoutes[1].map((x, i) => (
        <Wire key={`km2-out-${x}`} d={`M ${x} 204 V ${f1Lanes[1][i]} H ${lowTargets[1][i]} V 310`} live={rev} kind="power" />
      ))}
      <T x={185} y={258} size={7.8} fill="#6f87a1" anchor="end">L1-L2 SWAP</T>
      <T x={355} y={252} size={7.8} fill="#6b8fb8" anchor="middle">at F1 inputs</T>

      {/* F1 overload */}
      <rect x={162} y={310} width={156} height={46} rx={5} fill={state.motorOn ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={state.motorOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      {f1x.map((x) => (
        <g key={`h-${x}`}>
          <Wire d={`M ${x} 310 V 356`} live={state.motorOn} kind="power" width={2.4} flow={false} />
          <rect x={x - 6} y={320} width={12} height={26} rx={2.5} fill="#0a1420" stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.8} />
          <line x1={x - 6} y1={326} x2={x + 6} y2={326} stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
          <line x1={x - 6} y1={340} x2={x + 6} y2={340} stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
        </g>
      ))}
      <T x={154} y={330} size={10} fill="#93c5fd" anchor="end" weight={700}>-F1</T>
      <T x={154} y={344} size={7.6} fill="#6f87a1" anchor="end">OVERLOAD</T>
      <T x={344} y={338} size={7.8} fill="#6b8fb8">95–96 → PLC / lamp</T>

      {/* Motor */}
      <Wire d="M 190 356 V 456 H 200" live={state.motorOn} kind="power" />
      <Wire d="M 240 356 V 418" live={state.motorOn} kind="power" />
      <Wire d="M 290 356 V 456 H 280" live={state.motorOn} kind="power" />
      <MotorSym x={240} y={462} r={40} active={state.motorOn} label="M1" sub={rev ? '3~ REV' : '3~ FWD'} />
      <Wire d="M 272 490 H 336 V 504" live={state.motorOn} kind="pe" width={2.4} flow={false} />
      <Ground x={336} y={504} active={state.motorOn} />
      <T x={240} y={545} size={9.2} fill="#7f92a8" anchor="middle">
        {id === 7 ? `DOOR POSITION ${Math.round(state.position)}% · LS1 ${ls1Closed ? 'CLOSED' : 'OPEN'} · LS2 ${ls2Closed ? 'CLOSED' : 'OPEN'}` : '3~ 400 V · 1440 RPM · FWD ↔ REV'}
      </T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={420} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 420 52 H 1002" live kind="control" />
      <Wire d="M 420 506 H 1002" live kind="neutral" flow={false} />
      <TerminalDot x={420} y={52} live kind="control" r={5} />
      <TerminalDot x={420} y={506} live kind="neutral" r={5} />
      <T x={420} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d={`M ${stopX} 52 V 78`} live />
      <FuseV x={stopX} y={78} active />
      <Wire d={`M ${stopX} 122 V 148`} live />
      <PushButtonV x={stopX} y={148} type="nc" closed={!fault} active={!fault} />
      <Wire d={`M ${stopX} 196 V 220`} live={!fault} />
      <T x={stopX - 22} y={178} size={10} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>
      <T x={stopX + 14} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <Wire d={`M ${stopX} 220 H 860`} live={!fault} />
      <TerminalDot x={stopX} y={220} live={!fault} r={3.4} />

      {/* FWD branch */}
      <Wire d={`M 570 220 V 228`} live={!fault} />
      <ContactV x={570} y={228} type="nc" closed={interlockFwdClosed} active={fwd} />
      {id === 7 ? (
        <>
          <Wire d="M 570 276 V 282" live={fwdFeed} />
          <ContactV x={570} y={282} type="nc" closed={ls1Closed} active={fwd} />
          <Wire d={`M 570 330 V ${nodeY}`} live={fwdFeed} />
        </>
      ) : (
        <Wire d={`M 570 276 V ${nodeY}`} live={fwdFeed} />
      )}
      <T x={586} y={256} size={9.2} fill={interlockFwdClosed ? '#cfe0f3' : '#ff9da9'} weight={700}>KM2 NC</T>
      <T x={586} y={268} size={7.8} fill="#7c8fa6">interlock</T>
      {id === 7 && <T x={586} y={310} size={9.2} fill={ls1Closed ? '#cfe0f3' : '#fbbf24'} weight={700}>LS1 LIMIT</T>}
      <Wire d={`M 570 ${nodeY} H 660`} live={fwdFeed} />
      <TerminalDot x={570} y={nodeY} live={fwdFeed} r={3.4} />
      <Wire d={`M 570 ${nodeY} V ${startY}`} live={fwdFeed} />
      <Wire d={`M 660 ${nodeY} V ${startY}`} live={fwdFeed} />
      <TerminalDot x={660} y={nodeY} live={fwdFeed} r={3.4} />
      <PushButtonV x={570} y={startY} closed={fwd} active={fwd} />
      <ContactV x={660} y={startY} closed={fwd} active={fwd} />
      <Wire d={`M 570 ${startY + 48} V ${lowerBus} H 660`} live={fwd} />
      <Wire d={`M 660 ${startY + 48} V ${lowerBus}`} live={fwd} />
      <Wire d={`M 615 ${lowerBus} V ${coilY}`} live={fwd} />
      <TerminalDot x={615} y={lowerBus} live={fwd} r={3.4} />
      <CoilV x={615} y={coilY} label="KM1" active={fwd} />
      <Wire d={`M 615 ${coilY + 52} V 506`} live={fwd} />
      <T x={534} y={startY + 26} size={10} fill="#ffd2d8" anchor="end" weight={700}>S2 FWD</T>
      <T x={674} y={startY + 26} size={9.6} fill={fwd ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14</T>
      <T x={674} y={startY + 40} size={8} fill="#7c8fa6">HOLD</T>
      <T x={597} y={coilY + 24} size={8.2} fill="#93c5fd" anchor="end">FWD</T>

      {/* REV branch */}
      <Wire d="M 770 220 V 228" live={!fault} />
      <ContactV x={770} y={228} type="nc" closed={interlockRevClosed} active={rev} />
      {id === 7 ? (
        <>
          <Wire d="M 770 276 V 282" live={revFeed} />
          <ContactV x={770} y={282} type="nc" closed={ls2Closed} active={rev} />
          <Wire d={`M 770 330 V ${nodeY}`} live={revFeed} />
        </>
      ) : (
        <Wire d={`M 770 276 V ${nodeY}`} live={revFeed} />
      )}
      <T x={786} y={256} size={9.2} fill={interlockRevClosed ? '#cfe0f3' : '#ff9da9'} weight={700}>KM1 NC</T>
      <T x={786} y={268} size={7.8} fill="#7c8fa6">interlock</T>
      {id === 7 && <T x={786} y={310} size={9.2} fill={ls2Closed ? '#cfe0f3' : '#fbbf24'} weight={700}>LS2 LIMIT</T>}
      <Wire d={`M 770 ${nodeY} H 860`} live={revFeed} />
      <TerminalDot x={770} y={nodeY} live={revFeed} r={3.4} />
      <Wire d={`M 770 ${nodeY} V ${startY}`} live={revFeed} />
      <Wire d={`M 860 ${nodeY} V ${startY}`} live={revFeed} />
      <TerminalDot x={860} y={nodeY} live={revFeed} r={3.4} />
      <PushButtonV x={770} y={startY} closed={rev} active={rev} />
      <ContactV x={860} y={startY} closed={rev} active={rev} />
      <Wire d={`M 770 ${startY + 48} V ${lowerBus} H 860`} live={rev} />
      <Wire d={`M 860 ${startY + 48} V ${lowerBus}`} live={rev} />
      <Wire d={`M 815 ${lowerBus} V ${coilY}`} live={rev} />
      <TerminalDot x={815} y={lowerBus} live={rev} r={3.4} />
      <CoilV x={815} y={coilY} label="KM2" active={rev} />
      <Wire d={`M 815 ${coilY + 52} V 506`} live={rev} />
      <T x={734} y={startY + 26} size={10} fill="#ffd2d8" anchor="end" weight={700}>S3 REV</T>
      <T x={874} y={startY + 26} size={9.6} fill={rev ? '#fde68a' : '#cfe0f3'} weight={700}>KM2 13–14</T>
      <T x={874} y={startY + 40} size={8} fill="#7c8fa6">HOLD</T>
      <T x={797} y={coilY + 24} size={8.2} fill="#fbbf24" anchor="end">REV</T>

      <NoteBox
        x={878}
        y={84}
        w={120}
        title="INTERLOCK"
        color="#fbbf24"
        lines={
          id === 7
            ? ['KM1 NC opens', 'the REV coil.', 'KM2 NC opens', 'the FWD coil.', 'LS1 opens at', '100% travel.', 'LS2 opens at', '0% travel.']
            : ['KM2 NC opens', 'the FWD coil.', 'KM1 NC opens', 'the REV coil.', 'They cannot', 'close together.']
        }
      />
      {state.motorOn && state.direction !== 'none' && (
        <T x={432} y={470} size={9.6} fill={rev ? '#fbbf24' : '#7cc0ff'} weight={700}>
          {rev ? 'KM2 CLOSED · L1 ↔ L3 SWAPPED · MOTOR REVERSING' : 'KM1 CLOSED · PHASE SEQUENCE L1-L2-L3 · MOTOR FORWARD'}
        </T>
      )}
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                             08  STAR / DELTA                               */
/* -------------------------------------------------------------------------- */

export function StarDeltaSchematic({ state }: { state: SimState }) {
  const fault = state.fault;
  const star = state.stage === 'star';
  const delta = state.stage === 'delta';
  const mainOn = state.motorOn;
  const till = [85, 135, 185];
  const starX = [85, 135, 185];
  const deltaX = [285, 335, 385];
  const timerValue = state.timerOn ? state.timerLeft.toFixed(1) : state.timerDone ? '0.0' : `${STAR_DELTA_SECONDS}.0`;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="POWER CIRCUIT · 400 V · 3~" />
      {['L1', 'L2', 'L3'].map((label, i) => (
        <T key={label} x={till[i]} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>
          {label}
        </T>
      ))}
      {till.map((x) => (
        <Wire key={`top-${x}`} d={`M ${x} 52 V 68`} live kind="power" />
      ))}
      {till.map((x) => (
        <ContactV key={`q-${x}`} x={x} y={68} closed active kind="power" />
      ))}
      <line x1={till[0] - 8} y1={88} x2={till[2] + 8} y2={88} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={36} y={94}>-Q1</VerticalTag>
      {till.map((x) => (
        <Wire key={`qk-${x}`} d={`M ${x} 116 V 142`} live kind="power" />
      ))}
      <Wire d="M 85 142 H 185" live kind="power" width={3.4} />
      {till.map((x) => (
        <Wire key={`drop-${x}`} d={`M ${x} 142 V 162`} live kind="power" />
      ))}
      {till.map((x) => (
        <ContactV key={`km1-${x}`} x={x} y={162} closed={mainOn} active={mainOn} kind="power" />
      ))}
      <line x1={till[0] - 8} y1={182} x2={till[2] + 8} y2={182} stroke={mainOn ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <T x={135} y={156} size={8.5} fill="#93c5fd" anchor="middle" weight={700}>KM1 MAIN</T>

      {till.map((x) => (
        <Wire key={`kf-${x}`} d={`M ${x} 210 V 254`} live={mainOn} kind="power" />
      ))}
      <rect x={56} y={254} width={158} height={46} rx={5} fill={mainOn ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={mainOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      {till.map((x) => (
        <g key={`h-${x}`}>
          <Wire d={`M ${x} 254 V 300`} live={mainOn} kind="power" width={2.4} flow={false} />
          <rect x={x - 6} y={264} width={12} height={26} rx={2.5} fill="#0a1420" stroke={mainOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.8} />
          <line x1={x - 6} y1={270} x2={x + 6} y2={270} stroke={mainOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
          <line x1={x - 6} y1={284} x2={x + 6} y2={284} stroke={mainOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
        </g>
      ))}
      <VerticalTag x={36} y={278}>-F1</VerticalTag>

      {till.map((x) => (
        <Wire key={`fm-${x}`} d={`M ${x} 300 V 332`} live={mainOn} kind="power" />
      ))}
      {/* Motor terminal box */}
      <rect x={52} y={332} width={180} height={62} rx={10} fill={mainOn ? 'rgba(59,130,246,.1)' : '#0e1825'} stroke={mainOn ? '#7cc0ff' : '#7f93aa'} strokeWidth={2.4} filter={mainOn ? 'url(#glow)' : undefined} />
      {['U1', 'V1', 'W1'].map((label, i) => (
        <T key={label} x={till[i]} y={352} size={9} fill="#93c5fd" anchor="middle" weight={700}>{label}</T>
      ))}
      <T x={142} y={373} size={11} fill={mainOn ? '#e8f3ff' : '#d7e2ef'} anchor="middle" weight={700}>M1 · 3~ 400V</T>
      {['U2', 'V2', 'W2'].map((label, i) => (
        <T key={label} x={till[i]} y={389} size={9} fill="#93c5fd" anchor="middle" weight={700}>{label}</T>
      ))}
      {till.map((x) => (
        <TerminalDot key={`mt-${x}`} x={x} y={332} live={mainOn} kind="power" r={4} />
      ))}
      {till.map((x) => (
        <TerminalDot key={`mb-${x}`} x={x} y={394} live={mainOn} kind="power" r={4} />
      ))}

      {/* STAR contactor */}
      {starX.map((x) => (
        <g key={`star-${x}`}>
          <Wire d={`M ${x} 394 V 428`} live={star} kind="power" />
          <ContactV x={x} y={428} closed={star} active={star} kind="power" />
          <Wire d={`M ${x} 476 V 496`} live={star} kind="power" />
        </g>
      ))}
      <Wire d="M 85 496 H 185" live={star} kind="power" width={3.4} />
      {[85, 135, 185].map((x) => (
        <TerminalDot key={`sj-${x}`} x={x} y={496} live={star} kind="power" r={3.2} />
      ))}
      <circle cx={135} cy={496} r={7} fill={star ? '#5aa9ff' : '#0e1825'} stroke={star ? '#e0f2fe' : '#93a5b9'} strokeWidth={2} filter={star ? 'url(#glow)' : undefined} />
      <T x={135} y={520} size={10} fill={star ? '#fde68a' : '#cfe0f3'} anchor="middle" weight={700}>KM2 · STAR</T>
      <T x={135} y={538} size={8.4} fill="#7c8fa6" anchor="middle">U2 + V2 + W2 joined</T>

      {/* DELTA contactor */}
      {deltaX.map((x, i) => (
        <g key={`delta-${x}`}>
          <Wire d={`M ${starX[i]} 398 V ${404 + i * 6} H ${x} V 428`} live={delta} kind="power" />
          <ContactV x={x} y={428} closed={delta} active={delta} kind="power" />
          <Wire d={`M ${x} 476 V 496`} live={delta} kind="power" />
        </g>
      ))}
      <ArrowDown x={285} y={508} color={delta ? '#fbbf24' : '#6d8199'} />
      <ArrowDown x={335} y={508} color={delta ? '#fbbf24' : '#6d8199'} />
      <ArrowDown x={385} y={508} color={delta ? '#fbbf24' : '#6d8199'} />
      <T x={285} y={530} size={9} fill={delta ? '#fde68a' : '#9fb2c8'} anchor="middle" weight={700}>→ W1</T>
      <T x={335} y={530} size={9} fill={delta ? '#fde68a' : '#9fb2c8'} anchor="middle" weight={700}>→ U1</T>
      <T x={385} y={530} size={9} fill={delta ? '#fde68a' : '#9fb2c8'} anchor="middle" weight={700}>→ V1</T>
      <T x={335} y={552} size={10} fill={delta ? '#fde68a' : '#cfe0f3'} anchor="middle" weight={700}>KM3 · DELTA</T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={430} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 450 52 H 1002" live kind="control" />
      <Wire d="M 450 506 H 1002" live kind="neutral" flow={false} />
      <TerminalDot x={450} y={52} live kind="control" r={5} />
      <TerminalDot x={450} y={506} live kind="neutral" r={5} />
      <T x={450} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d="M 510 52 V 78" live />
      <FuseV x={510} y={78} active />
      <Wire d="M 510 122 V 148" live />
      <PushButtonV x={510} y={148} type="nc" closed={!fault} active={!fault} />
      <Wire d="M 510 196 V 220" live={!fault} />
      <T x={488} y={178} size={10} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>
      <T x={524} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <Wire d="M 510 220 H 955" live={!fault} />
      <TerminalDot x={510} y={220} live={!fault} r={3.4} />

      {/* KM1 MAIN branch */}
      <Wire d="M 560 220 V 232" live={!fault} />
      <PushButtonV x={560} y={232} closed={mainOn} active={mainOn} />
      <Wire d="M 645 220 V 232" live={!fault} />
      <ContactV x={645} y={232} closed={mainOn} active={mainOn} />
      <Wire d="M 560 280 V 302 H 645" live={mainOn} />
      <Wire d="M 645 280 V 302" live={mainOn} />
      <Wire d="M 602 302 V 326" live={mainOn} />
      <TerminalDot x={602} y={302} live={mainOn} r={3.4} />
      <CoilV x={602} y={326} label="KM1" active={mainOn} />
      <Wire d="M 602 378 V 506" live={mainOn} />
      <T x={544} y={262} size={9.6} fill="#ffd2d8" anchor="end" weight={700}>S2 START</T>
      <T x={659} y={256} size={9.2} fill={mainOn ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 13–14</T>
      <T x={659} y={270} size={8} fill="#7c8fa6">HOLD</T>
      <T x={630} y={350} size={8.2} fill="#93c5fd">MAIN</T>

      {/* KM2 STAR branch */}
      <Wire d="M 700 220 V 232" live={!fault} />
      <ContactV x={700} y={232} type="nc" closed={!delta} active={star} />
      <Wire d="M 700 280 V 294" live={!delta && !fault} />
      <ContactV x={700} y={294} type="nc" closed={!delta} active={star} />
      <Wire d="M 700 342 V 356" live={star} />
      <CoilV x={700} y={356} label="KM2" active={star} />
      <Wire d="M 700 408 V 506" live={star} />
      <T x={684} y={258} size={9.2} fill={!delta ? '#cfe0f3' : '#ff9da9'} anchor="end" weight={700}>KM3 NC</T>
      <T x={668} y={258} size={7.6} fill="#6f87a6" anchor="end">interlock</T>
      <T x={684} y={320} size={9.2} fill={!delta ? '#cfe0f3' : '#fbbf24'} anchor="end" weight={700}>KT NC</T>
      <T x={730} y={380} size={8.2} fill="#fbbf24">STAR</T>

      {/* KM3 DELTA branch */}
      <Wire d="M 840 220 V 232" live={!fault} />
      <ContactV x={840} y={232} type="nc" closed={!star} active={delta} />
      <Wire d="M 840 280 V 294" live={!star && !fault} />
      <ContactV x={840} y={294} closed={delta} active={delta} />
      <Wire d="M 840 342 V 356" live={delta} />
      <CoilV x={840} y={356} label="KM3" active={delta} />
      <Wire d="M 840 408 V 506" live={delta} />
      <T x={824} y={258} size={9.2} fill={!star ? '#cfe0f3' : '#ff9da9'} anchor="end" weight={700}>KM2 NC</T>
      <T x={820} y={320} size={9.2} fill={delta ? '#fde68a' : '#cfe0f3'} anchor="end" weight={700}>KT NO · 8 s</T>
      <T x={870} y={380} size={8.2} fill="#fbbf24">DELTA</T>

      {/* Timer KT */}
      <Wire d="M 950 220 V 356" live={!fault || state.timerOn} />
      <CoilV x={950} y={356} label="KT" active={state.timerOn} />
      <Wire d="M 950 408 V 506" live={state.timerOn} />
      <T x={950} y={426} size={8.4} fill="#a78bfa" anchor="middle" weight={700}>ON-DELAY TIMER</T>
      <T x={950} y={442} size={10} fill={state.timerOn ? '#fde68a' : '#8fa3ba'} anchor="middle" weight={700}>{timerValue} s</T>

      <NoteBox
        x={792}
        y={82}
        w={206}
        title="STAR → DELTA"
        color="#fbbf24"
        lines={['0–8 s: KM2 STAR is closed.', 'After 8 s: KM2 opens, KM3 closes.', 'KM2 and KM3 are interlocked.', 'Starting current is about 1/3 of DOL.']}
      />

      {state.timerOn && (
        <T x={432} y={470} size={9.6} fill="#fbbf24" weight={700}>
          STAR MODE · TRANSITION IN {state.timerLeft.toFixed(1)} s
        </T>
      )}
      {delta && (
        <T x={432} y={470} size={9.6} fill="#34d399" weight={700}>
          DELTA MODE · FULL VOLTAGE ACROSS EACH WINDING
        </T>
      )}
    </Board>
  );
}

/* -------------------------------------------------------------------------- */
/*                            09  DAHLANDER                                   */
/* -------------------------------------------------------------------------- */

export function DahlanderSchematic({ state }: { state: SimState }) {
  const fault = state.fault;
  const low = state.motorOn && state.speed === 'low';
  const high = state.motorOn && state.speed === 'high';
  const qx = [65, 115, 165];
  const hx = [245, 295, 345];
  const targets = [190, 240, 290];
  const lowLanes = [220, 232, 244];
  const highLanes = [264, 276, 288];
  const coilY = 398;

  return (
    <Board viewBox="0 0 1040 560">
      <SectionBadge x={56} y={22} label="POWER CIRCUIT · 400 V · 3~" />
      {['L1', 'L2', 'L3'].map((label, i) => (
        <T key={label} x={qx[i]} y={46} size={11} fill="#7cc0ff" anchor="middle" weight={700}>
          {label}
        </T>
      ))}
      {qx.map((x) => (
        <Wire key={`top-${x}`} d={`M ${x} 52 V 66`} live kind="power" />
      ))}
      {qx.map((x) => (
        <ContactV key={`q-${x}`} x={x} y={66} closed active kind="power" />
      ))}
      <line x1={qx[0] - 8} y1={86} x2={qx[2] + 8} y2={86} stroke="#7cc0ff" strokeWidth={2} strokeDasharray="4 4" />
      <VerticalTag x={38} y={92}>-Q1</VerticalTag>

      {qx.map((x) => (
        <Wire key={`qk-${x}`} d={`M ${x} 114 V 138`} live kind="power" />
      ))}
      <Wire d="M 65 138 H 345" live kind="power" width={3.4} />
      {[115, 165, 245, 295].map((x) => (
        <TerminalDot key={`j-${x}`} x={x} y={138} live kind="power" r={3.4} />
      ))}
      {[...qx, ...hx].map((x) => (
        <Wire key={`drop-${x}`} d={`M ${x} 138 V 156`} live kind="power" />
      ))}
      <T x={115} y={150} size={8.5} fill="#93c5fd" anchor="middle" weight={700}>KM1 · LOW (4P)</T>
      <T x={295} y={150} size={8.5} fill="#fbbf24" anchor="middle" weight={700}>KM2 · HIGH (2P)</T>
      {qx.map((x) => (
        <ContactV key={`l-${x}`} x={x} y={156} closed={low} active={low} kind="power" />
      ))}
      {hx.map((x) => (
        <ContactV key={`h-${x}`} x={x} y={156} closed={high} active={high} kind="power" />
      ))}
      <line x1={qx[0] - 8} y1={176} x2={qx[2] + 8} y2={176} stroke={low ? '#7cc0ff' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" />
      <line x1={hx[0] - 8} y1={176} x2={hx[2] + 8} y2={176} stroke={high ? '#fbbf24' : '#8396ad'} strokeWidth={2} strokeDasharray="4 4" opacity={0.85} />

      {qx.map((x, i) => (
        <Wire key={`lo-${x}`} d={`M ${x} 204 V ${lowLanes[i]} H ${targets[i]} V 310`} live={low} kind="power" />
      ))}
      {hx.map((x, i) => (
        <Wire key={`hi-${x}`} d={`M ${x} 204 V ${highLanes[i]} H ${targets[i]} V 310`} live={high} kind="power" />
      ))}

      <rect x={162} y={310} width={156} height={46} rx={5} fill={state.motorOn ? 'rgba(59,130,246,.09)' : '#0e1825'} stroke={state.motorOn ? '#5aa9ff' : '#3e5a7a'} strokeWidth={2} />
      {targets.map((x) => (
        <g key={`ht-${x}`}>
          <Wire d={`M ${x} 310 V 356`} live={state.motorOn} kind="power" width={2.4} flow={false} />
          <rect x={x - 6} y={320} width={12} height={26} rx={2.5} fill="#0a1420" stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.8} />
          <line x1={x - 6} y1={326} x2={x + 6} y2={326} stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
          <line x1={x - 6} y1={340} x2={x + 6} y2={340} stroke={state.motorOn ? '#93c9ff' : '#7d97b5'} strokeWidth={1.2} />
        </g>
      ))}
      <T x={154} y={330} size={10} fill="#93c5fd" anchor="end" weight={700}>-F1</T>
      <T x={154} y={344} size={7.6} fill="#6f87a1" anchor="end">OVERLOAD</T>

      <Wire d="M 190 356 V 450 H 201" live={state.motorOn} kind="power" />
      <Wire d="M 240 356 V 412" live={state.motorOn} kind="power" />
      <Wire d="M 290 356 V 450 H 279" live={state.motorOn} kind="power" />
      <MotorSym x={240} y={450} r={38} active={state.motorOn} label="M1" sub={high ? '2P · 1500' : low ? '4P · 750' : '2-SPEED'} />
      <Wire d="M 268 474 H 340 V 488" live={state.motorOn} kind="pe" width={2.4} flow={false} />
      <Ground x={340} y={488} active={state.motorOn} />
      <T x={230} y={534} size={9} fill="#7f92a8" anchor="middle">LOW 750 RPM (4P) · HIGH 1500 RPM (2P) · 50 Hz</T>
      <T x={230} y={550} size={8.4} fill="#6f87a1" anchor="middle">Dahlander winding: series ↔ parallel pole change</T>

      {/* ---------------- CONTROL ---------------- */}
      <SectionBadge x={440} y={22} label="CONTROL CIRCUIT · 230 V · 1~" color="#ff7b8a" />
      <Wire d="M 450 52 H 1002" live kind="control" />
      <Wire d="M 450 506 H 1002" live kind="neutral" flow={false} />
      <TerminalDot x={450} y={52} live kind="control" r={5} />
      <TerminalDot x={450} y={506} live kind="neutral" r={5} />
      <T x={450} y={42} size={10} fill="#ff9da9" weight={700}>L1 · 230 V</T>
      <T x={1002} y={524} size={10} fill="#7cc0ff" anchor="end" weight={700}>N</T>

      <Wire d="M 520 52 V 78" live />
      <FuseV x={520} y={78} active />
      <Wire d="M 520 122 V 148" live />
      <PushButtonV x={520} y={148} type="nc" closed={!fault} active={!fault} />
      <Wire d="M 520 196 V 220" live={!fault} />
      <T x={498} y={178} size={10} fill="#ffd2d8" anchor="end" weight={700}>S1 STOP</T>
      <T x={534} y={114} size={9} fill="#8fa3ba">F2 · 2 A</T>
      <Wire d="M 520 220 H 860" live={!fault} />
      <TerminalDot x={520} y={220} live={!fault} r={3.4} />

      {/* LOW branch */}
      <Wire d="M 570 220 V 232" live={!fault} />
      <ContactV x={570} y={232} type="nc" closed={!high} active={low} />
      <Wire d="M 570 280 V 294" live={!fault && !high} />
      <Wire d="M 570 294 H 660" live={!fault && !high} />
      <TerminalDot x={570} y={294} live={!fault && !high} r={3.4} />
      <Wire d="M 570 294 V 308" live={!fault && !high} />
      <Wire d="M 660 294 V 308" live={!fault && !high} />
      <TerminalDot x={660} y={294} live={!fault && !high} r={3.4} />
      <PushButtonV x={570} y={308} closed={low} active={low} />
      <ContactV x={660} y={308} closed={low} active={low} />
      <Wire d="M 570 356 V 376 H 660" live={low} />
      <Wire d="M 660 356 V 376" live={low} />
      <Wire d="M 615 376 V 398" live={low} />
      <TerminalDot x={615} y={376} live={low} r={3.4} />
      <CoilV x={615} y={coilY} label="KM1" active={low} />
      <Wire d="M 615 450 V 506" live={low} />
      <T x={554} y={258} size={9.2} fill={!high ? '#cfe0f3' : '#ff9da9'} anchor="end" weight={700}>KM2 NC</T>
      <T x={554} y={336} size={9.6} fill="#ffd2d8" anchor="end" weight={700}>S2 LOW</T>
      <T x={674} y={330} size={9.2} fill={low ? '#fde68a' : '#cfe0f3'} weight={700}>KM1 HOLD</T>
      <T x={643} y={422} size={8.4} fill="#93c5fd">LOW · 4P</T>

      {/* HIGH branch */}
      <Wire d="M 770 220 V 232" live={!fault} />
      <ContactV x={770} y={232} type="nc" closed={!low} active={high} />
      <Wire d="M 770 280 V 294" live={!fault && !low} />
      <Wire d="M 770 294 H 860" live={!fault && !low} />
      <TerminalDot x={770} y={294} live={!fault && !low} r={3.4} />
      <Wire d="M 770 294 V 308" live={!fault && !low} />
      <Wire d="M 860 294 V 308" live={!fault && !low} />
      <TerminalDot x={860} y={294} live={!fault && !low} r={3.4} />
      <PushButtonV x={770} y={308} closed={high} active={high} />
      <ContactV x={860} y={308} closed={high} active={high} />
      <Wire d="M 770 356 V 376 H 860" live={high} />
      <Wire d="M 860 356 V 376" live={high} />
      <Wire d="M 815 376 V 398" live={high} />
      <TerminalDot x={815} y={376} live={high} r={3.4} />
      <CoilV x={815} y={coilY} label="KM2" active={high} />
      <Wire d="M 815 450 V 506" live={high} />
      <T x={754} y={258} size={9.2} fill={!low ? '#cfe0f3' : '#ff9da9'} anchor="end" weight={700}>KM1 NC</T>
      <T x={754} y={336} size={9.6} fill="#ffd2d8" anchor="end" weight={700}>S3 HIGH</T>
      <T x={874} y={330} size={9.2} fill={high ? '#fde68a' : '#cfe0f3'} weight={700}>KM2 HOLD</T>
      <T x={843} y={422} size={8.4} fill="#fbbf24">HIGH · 2P</T>

      <NoteBox
        x={878}
        y={84}
        w={122}
        title="INTERLOCK"
        color="#fbbf24"
        lines={['KM2 NC cuts', 'the LOW coil.', 'KM1 NC cuts', 'the HIGH coil.', 'Only one speed', 'at a time.', '4P = 750 RPM', '2P = 1500 RPM']}
      />
      <T x={432} y={470} size={9.6} fill={high ? '#fbbf24' : low ? '#7cc0ff' : '#7c8fa6'} weight={700}>
        {high ? 'HIGH SPEED · 2 POLE · 1500 RPM' : low ? 'LOW SPEED · 4 POLE · 750 RPM' : 'MOTOR STOPPED'}
      </T>
    </Board>
  );
}

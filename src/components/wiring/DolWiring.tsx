import type { Circuit } from '../../data/circuits';
import type { SimState } from '../../simulation/engine';
import { CoilH, ContactH, FuseH, Ground, MotorSym, PushButtonH, T, Wire } from '../primitives';
import { CWire, Device, DinRail, WTerm, WiringBoard, type WirePhase } from './shared';

const PHASES: WirePhase[] = ['L1', 'L2', 'L3'];

export function DolWiring({ circuit, state }: { circuit: Circuit; state: SimState }) {
  const id = circuit.id;
  const on = state.motorOn;
  const supplyLive = id === 5 ? state.powerOn : true;
  const qx = [88, 132, 176];
  const kx = [284, 342, 400];
  const fx = [512, 562, 612];
  const lowA = [396, 412, 428];
  const gapA = [238, 242, 246];
  const highA = [78, 88, 98];
  const gapB = [462, 466, 470];
  const motorX = [776, 814, 852];
  const motorY = 386;
  const lanes = [446, 462, 478];

  return (
    <WiringBoard>
      <T x={40} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>
        POWER WIRING · DIN RAIL · 400 V · 3~
      </T>
      {PHASES.map((p, i) => (
        <T key={p} x={qx[i]} y={40} size={10} fill={['#f0a860', '#b7c4d6', '#d6dee9'][i]} anchor="middle" weight={700}>
          {p}
        </T>
      ))}
      <DinRail x={44} y={250} w={704} />

      <Device x={64} y={152} w={136} h={218} title="Q1" sub="MCB 3P · 16 A" meta="400 V~ · C curve" tone="#93c5fd">
        {qx.map((x, i) => (
          <g key={`q-${x}`}>
            <WTerm x={x} y={178} label={['1', '3', '5'][i]} active={supplyLive} phase="L1" dx={9} dy={3} />
            <WTerm x={x} y={342} label={['2', '4', '6'][i]} active={on} phase={PHASES[i]} dx={9} dy={3} />
          </g>
        ))}
      </Device>

      <Device x={252} y={152} w={180} h={218} title="KM1" sub="CONTACTOR 3P" meta="Coil 230 V · A1 / A2" tone="#7cc0ff">
        {kx.map((x, i) => (
          <g key={`k-${x}`}>
            <WTerm x={x} y={178} label={['1', '3', '5'][i]} active={on} phase={PHASES[i]} dx={9} dy={3} />
            <WTerm x={x} y={342} label={['2', '4', '6'][i]} active={on} phase={PHASES[i]} dx={9} dy={3} />
          </g>
        ))}
      </Device>

      <Device x={478} y={152} w={168} h={218} title="F1" sub="OVERLOAD RELAY" meta="6.3–10 A · 95 / 96 NC" tone="#fbbf24">
        {fx.map((x, i) => (
          <g key={`f-${x}`}>
            <WTerm x={x} y={178} label={['1', '3', '5'][i]} active={on} phase={PHASES[i]} dx={9} dy={3} />
            <WTerm x={x} y={342} label={['2', '4', '6'][i]} active={on} phase={PHASES[i]} dx={9} dy={3} />
          </g>
        ))}
      </Device>

      {/* Supply to Q1 */}
      {qx.map((x, i) => (
        <CWire
          key={`in-${x}`}
          d={`M ${x} 48 V 178`}
          phase={PHASES[i]}
          active={supplyLive}
          label={`W${i + 1}`}
          lx={x + 6}
          ly={66}
        />
      ))}

      {/* Q1 -> KM1 */}
      {qx.map((x, i) => (
        <CWire
          key={`qm-${x}`}
          d={`M ${x} 342 V ${lowA[i]} H ${gapA[i]} V ${highA[i]} H ${kx[i]} V 178`}
          phase={PHASES[i]}
          active={on}
          label={`W${i + 4}`}
          lx={gapA[i] + 5}
          ly={lowA[i] - 5}
        />
      ))}

      {/* KM1 -> F1 */}
      {kx.map((x, i) => (
        <CWire
          key={`kf-${x}`}
          d={`M ${x} 342 V ${lowA[i]} H ${gapB[i]} V ${highA[i]} H ${fx[i]} V 178`}
          phase={PHASES[i]}
          active={on}
          label={`W${i + 7}`}
          lx={gapB[i] + 5}
          ly={lowA[i] - 5}
        />
      ))}

      {/* F1 -> motor */}
      {fx.map((x, i) => (
        <CWire
          key={`fm-${x}`}
          d={`M ${x} 342 V ${lanes[i]} H ${motorX[i]} V ${motorY}`}
          phase={PHASES[i]}
          active={on}
          label={`W${i + 10}`}
          lx={x + 5}
          ly={360}
        />
      ))}
      <MotorSym x={814} y={302} r={58} active={on} label="M1" sub="3~ 400V" />
      <WTerm x={776} y={motorY} label="U" active={on} phase="L1" dx={9} dy={3} />
      <WTerm x={814} y={motorY} label="V" active={on} phase="L2" dx={9} dy={3} />
      <WTerm x={852} y={motorY} label="W" active={on} phase="L3" dx={9} dy={3} />
      <T x={814} y={248} size={9.4} fill={on ? '#e0f2fe' : '#7f92a8'} anchor="middle" weight={700}>
        {on ? 'MOTOR RUNNING · 1440 RPM · 6.8 A' : 'MOTOR STOPPED'}
      </T>
      <CWire d="M 870 292 H 930 V 300" phase="PE" active={on} flow={false} />
      <Ground x={930} y={300} active={on} />
      <T x={942} y={294} size={8.4} fill="#a3e635" weight={700}>PE</T>
      <T x={940} y={330} size={8} fill="#7f92a8">Motor frame earth</T>
      <T x={940} y={344} size={8} fill="#7f92a8">W16 · 4 mm² G/Y</T>

      <ControlStrip id={id} state={state} />
    </WiringBoard>
  );
}

function ControlStrip({ id, state }: { id: number; state: SimState }) {
  const on = state.motorOn;
  const fault = state.fault;
  const ok = !fault;
  const power = id === 5 ? state.powerOn : true;

  return (
    <g>
      <rect x={56} y={514} width={948} height={120} rx={12} fill="#0a1420" fillOpacity={0.95} stroke="#263a52" />
      <rect x={56} y={514} width={948} height={28} rx={12} fill="#101d2d" />
      <rect x={56} y={532} width={948} height={10} fill="#101d2d" />
      <T x={74} y={533} size={9} fill="#ff9da9" weight={700} spacing={0.7}>CONTROL WIRING · 230 V · 1~ · TERMINAL STRIP X1</T>
      <T x={74} y={556} size={8} fill="#7f92a8">W13 L1 → F2</T>
      <T x={74} y={570} size={8} fill="#7f92a8">W14 F2 → S1 11</T>
      <T x={74} y={584} size={8} fill="#7f92a8">W15 control common</T>
      <T x={74} y={598} size={8} fill="#7f92a8">W16 A2 → N</T>
      <T x={74} y={612} size={8} fill="#7f92a8">X1:1 = L1 · X1:2 = N</T>
      <T x={200} y={548} size={8.6} fill="#fbbf24" weight={700}>F2 · 2 A</T>
      <Wire d="M 200 586 H 210" live={power} kind="control" width={2.6} />
      <FuseH x={210} y={586} active={power} />

      {id === 1 && (
        <>
          <Wire d="M 254 586 H 300" live={power} kind="control" width={2.6} />
          <PushButtonH x={300} y={586} closed={on} active={on} />
          <Wire d="M 358 586 H 700" live={on} kind="control" width={2.6} />
          <CoilH x={700} y={586} label="KM1" active={on} />
          <Wire d="M 766 586 H 990" live={on} kind="control" width={2.6} />
          <T x={300} y={566} size={8.6} fill="#ffd2d8" weight={700}>S1 · JOG (NO)</T>
          <T x={700} y={548} size={8.6} fill="#fde68a" weight={700}>KM1 COIL · A1–A2</T>
          <T x={220} y={620} size={8.8} fill="#7f92a8">No holding contact. Release S1 and KM1 drops at once.</T>
        </>
      )}

      {id === 2 && (
        <>
          <Wire d="M 254 586 H 276" live={ok && power} kind="control" width={2.6} />
          <PushButtonH x={276} y={586} type="nc" closed={ok} active={ok && power} />
          <Wire d="M 334 586 H 356" live={ok && power} kind="control" width={2.6} />
          <Wire d="M 356 586 V 558" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 586 V 614" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 558 H 372" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 614 H 372" live={ok && power} kind="control" width={2.4} />
          <PushButtonH x={372} y={558} closed={on} active={on} />
          <ContactH x={372} y={614} closed={on} active={on} />
          <Wire d="M 430 558 H 452" live={on} kind="control" width={2.4} />
          <Wire d="M 430 614 H 452" live={on} kind="control" width={2.4} />
          <Wire d="M 452 558 V 614" live={on} kind="control" width={2.4} />
          <Wire d="M 452 586 H 700" live={on} kind="control" width={2.6} />
          <CoilH x={700} y={586} label="KM1" active={on} />
          <Wire d="M 766 586 H 990" live={on} kind="control" width={2.6} />
          <T x={276} y={566} size={8.6} fill="#ffd2d8" weight={700}>S1 STOP (NC)</T>
          <T x={372} y={544} size={8.6} fill="#ffd2d8" weight={700}>S2 START (NO)</T>
          <T x={372} y={630} size={7.8} fill="#fde68a" weight={700}>KM1 13–14 HOLD</T>
          <T x={700} y={544} size={8.6} fill="#fde68a" weight={700}>KM1 COIL · A1–A2</T>
        </>
      )}

      {id === 3 && (
        <>
          <Wire d="M 254 586 H 270" live={power} kind="control" width={2.6} />
          <ContactH x={270} y={586} closed={state.mode === 'run'} active={power} />
          <Wire d="M 328 586 H 350" live={power} kind="control" width={2.6} />
          <Wire d="M 350 586 V 558" live={power} kind="control" width={2.4} />
          <Wire d="M 350 586 V 614" live={power} kind="control" width={2.4} />
          <Wire d="M 350 558 H 366" live={power} kind="control" width={2.4} />
          <Wire d="M 350 614 H 366" live={power} kind="control" width={2.4} />
          <PushButtonH x={366} y={558} closed={on && state.mode === 'run'} active={on && state.mode === 'run'} />
          <PushButtonH x={366} y={614} closed={on && state.mode === 'jog'} active={on && state.mode === 'jog'} />
          <Wire d="M 424 558 H 448" live={on && state.mode === 'run'} kind="control" width={2.4} />
          <Wire d="M 424 614 H 448" live={on && state.mode === 'jog'} kind="control" width={2.4} />
          <Wire d="M 448 558 V 614" live={on} kind="control" width={2.4} />
          <Wire d="M 448 586 H 690" live={on} kind="control" width={2.6} />
          <CoilH x={690} y={586} label="KM1" active={on} />
          <Wire d="M 756 586 H 990" live={on} kind="control" width={2.6} />
          <T x={270} y={562} size={8.4} fill="#cfe0f3" weight={700}>S1 SELECTOR</T>
          <T x={366} y={544} size={8.4} fill="#ffd2d8" weight={700}>S2 START (RUN)</T>
          <T x={366} y={630} size={7.8} fill="#ffd2d8" weight={700}>S3 JOG (momentary)</T>
          <T x={690} y={544} size={8.6} fill="#fde68a" weight={700}>KM1 COIL · 13–14 HOLD IN RUN</T>
          <T x={220} y={630} size={8.2} fill="#7f92a8">S1 in JOG position: 13–14 holding path is open.</T>
        </>
      )}

      {id === 4 && (
        <>
          <Wire d="M 254 586 H 264" live={ok && power} kind="control" width={2.6} />
          <PushButtonH x={264} y={586} type="nc" closed={ok} active={ok && power} w={54} />
          <Wire d="M 318 586 H 330" live={ok && power} kind="control" width={2.6} />
          <PushButtonH x={330} y={586} type="nc" closed={ok} active={ok && power} w={54} />
          <Wire d="M 384 586 H 412" live={ok && power} kind="control" width={2.6} />
          <Wire d="M 412 586 V 558" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 412 586 V 614" live={ok && power} kind="control" width={2.4} />
          {[558, 586, 614].map((y) => (
            <g key={y}>
              <Wire d={`M 412 ${y} H 430`} live={ok && power} kind="control" width={2.4} />
              {y === 586 ? (
                <ContactH x={430} y={y} closed={on} active={on} w={54} />
              ) : (
                <PushButtonH x={430} y={y} closed={on} active={on} w={54} />
              )}
              <Wire d={`M 484 ${y} H 506`} live={on} kind="control" width={2.4} />
            </g>
          ))}
          <Wire d="M 506 558 V 614" live={on} kind="control" width={2.4} />
          <Wire d="M 506 586 H 700" live={on} kind="control" width={2.6} />
          <CoilH x={700} y={586} label="KM1" active={on} />
          <Wire d="M 766 586 H 990" live={on} kind="control" width={2.6} />
          <T x={264} y={566} size={8.4} fill="#ffd2d8" weight={700}>S1 STOP 1</T>
          <T x={330} y={566} size={8.4} fill="#ffd2d8" weight={700}>S3 STOP 2</T>
          <T x={430} y={544} size={8.2} fill="#ffd2d8" weight={700}>S2 START 1 ∥ S4 START 2 ∥ KM1 HOLD</T>
          <T x={700} y={544} size={8.6} fill="#fde68a" weight={700}>KM1 COIL</T>
          <T x={220} y={630} size={8.4} fill="#7f92a8">STOP 1 and STOP 2 are in series. Either station can stop the motor.</T>
        </>
      )}

      {id === 5 && (
        <>
          <Wire d="M 254 586 H 276" live={ok && power} kind="control" width={2.6} />
          <PushButtonH x={276} y={586} type="nc" closed={ok} active={ok && power} />
          <Wire d="M 334 586 H 356" live={ok && power} kind="control" width={2.6} />
          <Wire d="M 356 586 V 558" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 586 V 614" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 558 H 372" live={ok && power} kind="control" width={2.4} />
          <Wire d="M 356 614 H 372" live={ok && power} kind="control" width={2.4} />
          <PushButtonH x={372} y={558} closed={on} active={on} />
          <ContactH x={372} y={614} closed={on} active={on} />
          <Wire d="M 430 558 H 452" live={on} kind="control" width={2.4} />
          <Wire d="M 430 614 H 452" live={on} kind="control" width={2.4} />
          <Wire d="M 452 558 V 614" live={on} kind="control" width={2.4} />
          <Wire d="M 452 586 H 660" live={on} kind="control" width={2.6} />
          <CoilH x={660} y={586} label="KM1" active={on} />
          <Wire d="M 726 586 H 860" live={on} kind="control" width={2.6} />
          <T x={276} y={566} size={8.6} fill="#ffd2d8" weight={700}>S1 STOP</T>
          <T x={372} y={544} size={8.6} fill="#ffd2d8" weight={700}>S2 START ∥ KM1 13–14 HOLD</T>
          <T x={660} y={544} size={8.6} fill="#fde68a" weight={700}>KM1 COIL</T>
          <T x={876} y={572} size={8.4} fill="#93c5fd" weight={700}>LAMPS ON X2</T>
          <T x={876} y={586} size={8} fill="#7f92a8">HL1 RUN · W17–W18</T>
          <T x={876} y={599} size={8} fill="#7f92a8">HL2 POWER · W19–W20</T>
          <T x={876} y={612} size={8} fill="#7f92a8">HL3 FAULT · 97–98</T>
          <T x={220} y={630} size={8.2} fill="#7f92a8">Holding contact is shared by the START branch.</T>
        </>
      )}
    </g>
  );
}

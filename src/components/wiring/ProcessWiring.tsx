import type { SimState } from '../../simulation/engine';
import { OFF_DELAY_SECONDS, SEQUENCE_DELAY_SECONDS } from '../../simulation/engine';
import { FanSym, MotorSym, T } from '../primitives';
import { CWire, Device, DinRail, SchedPanel, WTerm, WiringBoard, type SchedRow, type WirePhase } from './shared';

const P: WirePhase[] = ['L1', 'L2', 'L3'];

/* ------------------------------ 10 / 11 ---------------------------------- */

export function SequencerWiring({ id, state }: { id: number; state: SimState }) {
  const m1 = state.motorOn;
  const m2 = state.secondMotorOn;
  const timed = id === 11;
  const qx = [46, 70, 94];
  const k1 = [150, 188, 226];
  const fx = [286, 314, 342];
  const k2 = [402, 440, 478];
  const f2 = [538, 566, 594];
  const top = 176;
  const bot = 338;
  const m1t = [800, 820, 840];
  const m2t = [930, 950, 970];
  const mY = 366;

  const rows: SchedRow[] = timed
    ? [
        { wire: 'W1–W3', from: 'L1, L2, L3 → Q1 1, 3, 5', to: 'Main isolator Q1', note: '400 V · 3~ · 50 Hz' },
        { wire: 'W4–W6', from: 'Q1 2, 4, 6', to: 'KM1 + KM2 1, 3, 5', note: 'Common 3-phase feed' },
        { wire: 'W7–W9', from: 'KM1 2, 4, 6 → F1 → M1 U, V, W', to: 'M1 starts at once', note: '1.5 kW · 3.4 A' },
        { wire: 'W10–W12', from: 'KM2 2, 4, 6 → F2 → M2 U, V, W', to: 'M2 starts after 5 s', note: '2.2 kW · 4.8 A' },
        { wire: 'W13+', from: 'KM1 13–14 → KT A1 / A2', to: 'KT 17–18 → KM2 A1 / A2', note: `On-delay ${SEQUENCE_DELAY_SECONDS} s · STOP resets both` },
      ]
    : [
        { wire: 'W1–W3', from: 'L1, L2, L3 → Q1 1, 3, 5', to: 'Main isolator Q1', note: '400 V · 3~ · 50 Hz' },
        { wire: 'W4–W6', from: 'Q1 2, 4, 6', to: 'KM1 + KM2 1, 3, 5', note: 'Common 3-phase feed' },
        { wire: 'W7–W9', from: 'KM1 2, 4, 6 → F1 → M1 U, V, W', to: 'M1 main drive', note: '1.5 kW · 3.4 A' },
        { wire: 'W10–W12', from: 'KM2 2, 4, 6 → F2 → M2 U, V, W', to: 'M2 auxiliary drive', note: '2.2 kW · 4.8 A' },
        { wire: 'W13+', from: 'KM1 13–14 (NO) → S3 START M2', to: 'KM2 coil A1 / A2', note: 'Permissive: M2 cannot run without M1' },
      ];

  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>
        {timed ? 'TIMED SEQUENTIAL WIRING · M1 + KT 5 s + M2' : 'SEQUENTIAL INTERLOCK WIRING · M1 → M2 PERMISSIVE'}
      </T>
      {P.map((p, i) => (
        <T key={p} x={qx[i]} y={40} size={10} fill={['#f0a860', '#b7c4d6', '#d6dee9'][i]} anchor="middle" weight={700}>{p}</T>
      ))}
      <DinRail x={10} y={246} w={730} />

      <Device x={24} y={152} w={88} h={214} title="Q1" sub="MCB 3P" meta="16 A" tone="#93c5fd">
        {qx.map((x, i) => (
          <g key={`q-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={m1 || m2} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={m1 || m2} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={128} y={152} w={120} h={214} title="KM1" sub="M1 CONTACTOR" meta="230 V coil" tone="#7cc0ff">
        {k1.map((x, i) => (
          <g key={`k1-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={m1} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={m1} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={270} y={152} w={96} h={214} title="F1" sub="OVERLOAD" meta="2.5–4 A" tone="#fbbf24">
        {fx.map((x, i) => (
          <g key={`f1-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={m1} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={m1} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={380} y={152} w={120} h={214} title="KM2" sub="M2 CONTACTOR" meta="230 V coil" tone="#fbbf24">
        {k2.map((x, i) => (
          <g key={`k2-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={m2} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={m2} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={522} y={152} w={96} h={214} title="F2" sub="OVERLOAD" meta="4–6.3 A" tone="#fbbf24">
        {f2.map((x, i) => (
          <g key={`f2-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={m2} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={m2} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      {timed ? (
        <Device x={640} y={152} w={92} h={214} title="KT" sub="ON-DELAY" meta={`0–${SEQUENCE_DELAY_SECONDS} s`} tone="#a78bfa">
          <WTerm x={662} y={top} label="A1" active={state.timerOn} phase="CTRL" dx={7} />
          <WTerm x={700} y={top} label="A2" active={state.timerOn} phase="CTRL" dx={7} />
          <WTerm x={662} y={bot} label="15" active={m2} phase="CTRL" dx={7} />
          <WTerm x={700} y={bot} label="18" active={m2} phase="CTRL" dx={7} />
        </Device>
      ) : (
        <Device x={640} y={152} w={92} h={214} title="X1" sub="TERMINAL STRIP" meta="control 230 V" tone="#93c5fd">
          <WTerm x={662} y={top} label="1" active={m1} phase="CTRL" dx={7} />
          <WTerm x={700} y={top} label="2" active={m1} phase="CTRL" dx={7} />
          <WTerm x={662} y={bot} label="3" active={m2} phase="CTRL" dx={7} />
          <WTerm x={700} y={bot} label="4" active={m2} phase="CTRL" dx={7} />
        </Device>
      )}

      {qx.map((x, i) => (
        <CWire key={`in-${x}`} d={`M ${x} 48 V ${top}`} phase={P[i]} active label={`W${i + 1}`} lx={x + 5} ly={64} />
      ))}
      {qx.map((x, i) => (
        <g key={`feed-${x}`}>
          <CWire d={`M ${x} ${bot} V ${[378, 388, 398][i]} H ${[112, 116, 120][i]} V ${[64, 72, 80][i]} H ${k2[i]} V ${top}`} phase={P[i]} active={m1 || m2} label={`W${i + 4}`} lx={[112, 116, 120][i] + 5} ly={[362, 372, 382][i]} />
          <CWire d={`M ${[112, 116, 120][i]} ${[64, 72, 80][i]} H ${k1[i]} V ${top}`} phase={P[i]} active={m1 || m2} />
        </g>
      ))}
      {k1.map((x, i) => (
        <CWire key={`k1o-${x}`} d={`M ${x} ${bot} V ${[410, 420, 430][i]} H ${[256, 260, 264][i]} V ${[94, 102, 110][i]} H ${fx[i]} V ${top}`} phase={P[i]} active={m1} label={`W${i + 7}`} lx={[256, 260, 264][i] + 4} ly={[396, 406, 416][i]} />
      ))}
      {k2.map((x, i) => (
        <CWire key={`k2o-${x}`} d={`M ${x} ${bot} V ${[438, 448, 458][i]} H ${[506, 510, 514][i]} V ${[118, 126, 134][i]} H ${f2[i]} V ${top}`} phase={P[i]} active={m2} label={`W${i + 10}`} lx={[506, 510, 514][i] + 4} ly={[424, 434, 444][i]} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`m1-${x}`} d={`M ${x} ${bot} V ${[470, 478, 486][i]} H ${m1t[i]} V ${mY}`} phase={P[i]} active={m1} />
      ))}
      {f2.map((x, i) => (
        <CWire key={`m2-${x}`} d={`M ${x} ${bot} V ${[492, 500, 508][i]} H ${m2t[i]} V ${mY}`} phase={P[i]} active={m2} />
      ))}
      <MotorSym x={820} y={300} r={42} active={m1} label="M1" sub="3~" />
      <MotorSym x={950} y={300} r={42} active={m2} label="M2" sub="3~" />
      {m1t.map((x, i) => <WTerm key={`m1t-${x}`} x={x} y={mY} active={m1} phase={P[i]} dx={0} dy={0} />)}
      {m2t.map((x, i) => <WTerm key={`m2t-${x}`} x={x} y={mY} active={m2} phase={P[i]} dx={0} dy={0} />)}
      <T x={820} y={414} size={9} fill={m1 ? '#7cc0ff' : '#7f92a8'} anchor="middle" weight={700}>M1 · 1.5 kW</T>
      <T x={950} y={414} size={9} fill={m2 ? '#fbbf24' : '#7f92a8'} anchor="middle" weight={700}>M2 · 2.2 kW</T>
      <T x={820} y={430} size={8.2} fill="#7f92a8" anchor="middle">{m1 ? 'RUNNING' : 'STOPPED'}</T>
      <T x={950} y={430} size={8.2} fill="#7f92a8" anchor="middle">{m2 ? 'RUNNING' : timed && state.timerOn ? `WAIT ${state.timerLeft.toFixed(1)} s` : 'STOPPED'}</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

/* ------------------------------ 12 / 13 ---------------------------------- */

export function SingleLoadWiring({ id, state }: { id: number; state: SimState }) {
  const on = state.motorOn;
  const fan = id === 12;
  const qx = [66, 114];
  const kx = [210, 270];
  const fx = [372, 432];
  const top = 176;
  const bot = 340;
  const loadT = [802, 838];
  const loadY = 354;

  const rows: SchedRow[] = fan
    ? [
        { wire: 'W1–W2', from: 'L (brown) + N (blue) → Q1 1, 3', to: '230 V · 1~ supply', note: 'MCB 2P · 10 A' },
        { wire: 'W3–W4', from: 'Q1 2, 4', to: 'KM1 1, 3', note: 'Fan contactor' },
        { wire: 'W5–W6', from: 'KM1 2, 4', to: 'F1 1, 3 → fan motor', note: '0.75 kW · 3.6 A' },
        { wire: 'W7–W10', from: 'S2 START / KM1 13–14 hold', to: 'KM1 coil A1 / A2', note: 'Fan latches ON' },
        { wire: 'W11–W14', from: 'S1 STOP (NO) → KT A1 / A2', to: `KT 17–18 holds KM1 for ${OFF_DELAY_SECONDS} s`, note: 'Off-delay timer · 0–8 s' },
      ]
    : [
        { wire: 'W1–W2', from: 'L (brown) + N (blue) → Q1 1, 3', to: '230 V · 1~ supply', note: 'MCB 2P · 10 A' },
        { wire: 'W3–W4', from: 'Q1 2, 4', to: 'KM1 1, 3', note: 'Load contactor' },
        { wire: 'W5–W6', from: 'KM1 2, 4', to: 'F1 1, 3 → M1 U, V', note: 'Dosing pump · 0.55 kW' },
        { wire: 'W7–W10', from: 'S2 START / KA 13–14 hold', to: 'KA cycle relay + KM1 coil', note: 'Cycle relay latches ON' },
        { wire: 'W11–W16', from: 'KA 13–14 → KT-RUN / KT-PAUSE', to: 'KT-RUN 17–18 → KM1 A1', note: '4 s RUN / 2 s PAUSE · repeats' },
      ];

  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>
        {fan ? 'OFF-DELAY FAN WIRING · 230 V · 1~ · KT 8 s' : 'CYCLIC RUN / PAUSE WIRING · 230 V · 1~ · 4 s / 2 s'}
      </T>
      <T x={qx[0]} y={40} size={10} fill="#f0a860" anchor="middle" weight={700}>L</T>
      <T x={qx[1]} y={40} size={10} fill="#60a5fa" anchor="middle" weight={700}>N</T>
      <DinRail x={20} y={246} w={640} />

      <Device x={40} y={152} w={100} h={214} title="Q1" sub="MCB 2P · 10 A" meta="230 V~" tone="#93c5fd">
        <WTerm x={qx[0]} y={top} label="1" active phase="L1" dx={8} />
        <WTerm x={qx[1]} y={top} label="3" active phase="N" dx={8} />
        <WTerm x={qx[0]} y={bot} label="2" active={on} phase="L1" dx={8} />
        <WTerm x={qx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={176} y={152} w={130} h={214} title="KM1" sub="LOAD CONTACTOR" meta="230 V coil · A1 / A2" tone="#7cc0ff">
        <WTerm x={kx[0]} y={top} label="1" active={on} phase="L1" dx={8} />
        <WTerm x={kx[1]} y={top} label="3" active={on} phase="N" dx={8} />
        <WTerm x={kx[0]} y={bot} label="2" active={on} phase="L1" dx={8} />
        <WTerm x={kx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={342} y={152} w={116} h={214} title="F1" sub="OVERLOAD" meta={fan ? '2.5–4 A' : '1.6–2.5 A'} tone="#fbbf24">
        <WTerm x={fx[0]} y={top} label="1" active={on} phase="L1" dx={8} />
        <WTerm x={fx[1]} y={top} label="3" active={on} phase="N" dx={8} />
        <WTerm x={fx[0]} y={bot} label="2" active={on} phase="L1" dx={8} />
        <WTerm x={fx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={494} y={152} w={116} h={214} title="KT" sub={fan ? 'OFF-DELAY' : 'CYCLIC TIMER'} meta={fan ? '0–8 s' : '4 s ON / 2 s OFF'} tone="#a78bfa">
        <WTerm x={518} y={top} label="A1" active={state.timerOn} phase="CTRL" dx={7} />
        <WTerm x={554} y={top} label="A2" active={state.timerOn} phase="CTRL" dx={7} />
        <WTerm x={518} y={bot} label="15" active={state.timerOn} phase="CTRL" dx={7} />
        <WTerm x={554} y={bot} label="18" active={state.timerOn} phase="CTRL" dx={7} />
      </Device>

      <CWire d={`M ${qx[0]} 48 V ${top}`} phase="L1" active label="W1" lx={qx[0] + 6} ly={64} />
      <CWire d={`M ${qx[1]} 48 V ${top}`} phase="N" active label="W2" lx={qx[1] + 6} ly={64} />
      {qx.map((x, i) => (
        <CWire key={`qk-${x}`} d={`M ${x} ${bot} V ${[386, 398][i]} H ${[150, 154][i]} V ${[74, 82][i]} H ${kx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 3}`} lx={[150, 154][i] + 5} ly={[370, 382][i]} />
      ))}
      {kx.map((x, i) => (
        <CWire key={`kf-${x}`} d={`M ${x} ${bot} V ${[410, 422][i]} H ${[322, 326][i]} V ${[94, 102][i]} H ${fx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 5}`} lx={[322, 326][i] + 5} ly={[396, 408][i]} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`fl-${x}`} d={`M ${x} ${bot} V ${[430, 442][i]} H ${loadT[i]} V ${loadY}`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 7}`} lx={x + 5} ly={356} />
      ))}

      {fan ? <FanSym x={820} y={300} r={54} active={on} /> : <MotorSym x={820} y={300} r={54} active={on} label="M1" sub="1~ 230V" />}
      <WTerm x={loadT[0]} y={loadY} label="U1" active={on} phase="L1" dx={9} dy={3} />
      <WTerm x={loadT[1]} y={loadY} label="U2" active={on} phase="N" dx={9} dy={3} />
      <T x={820} y={420} size={10} fill={on ? '#e0f2fe' : '#7f92a8'} anchor="middle" weight={700}>
        {fan ? 'M1 · EXHAUST FAN · 0.75 kW' : 'M1 · DOSING PUMP · 0.55 kW'}
      </T>
      <T x={820} y={436} size={8.6} fill={fan ? (state.timerOn ? '#fbbf24' : on ? '#34d399' : '#7f92a8') : on ? '#34d399' : state.phase === 'pause' ? '#fbbf24' : '#7f92a8'} anchor="middle" weight={700}>
        {fan ? (state.timerOn ? `OFF-DELAY · ${state.timerLeft.toFixed(1)} s LEFT` : on ? 'FAN RUNNING' : 'FAN STOPPED') : on ? 'RUN PHASE' : state.phase === 'pause' ? `PAUSE · ${state.timerLeft.toFixed(1)} s LEFT` : 'CYCLE STOPPED'}
      </T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

/* ------------------------------ 14 TRAFFIC ------------------------------- */

export function TrafficWiring({ state }: { state: SimState }) {
  const auto = state.autoOn;
  const phase = state.trafficPhase;
  const red = auto && phase === 0;
  const green = auto && phase === 1;
  const amber = auto && phase === 2;
  const qx = [66, 114];
  const cIn = [232, 268];
  const cOut = [280, 320, 360];
  const headY = [190, 270, 350];
  const rows: SchedRow[] = [
    { wire: 'W1–W2', from: 'L (brown) + N (blue) → Q1 1, 3', to: '230 V · 1~ supply', note: 'MCB 2P · 6 A' },
    { wire: 'W3–W4', from: 'Q1 2, 4', to: 'KT controller L / N', note: 'Auto sequencer 60 s cycle' },
    { wire: 'W5', from: 'KT output R', to: 'Signal head RED lamp', note: 'ON 0–30 s' },
    { wire: 'W6', from: 'KT output Y', to: 'Signal head YELLOW lamp', note: 'ON 55–60 s' },
    { wire: 'W7', from: 'KT output G', to: 'Signal head GREEN lamp', note: 'ON 30–55 s · neutral common W8' },
  ];
  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>TRAFFIC SIGNAL WIRING · 230 V · 1~ · AUTO SEQUENCER</T>
      <T x={qx[0]} y={40} size={10} fill="#f0a860" anchor="middle" weight={700}>L</T>
      <T x={qx[1]} y={40} size={10} fill="#60a5fa" anchor="middle" weight={700}>N</T>
      <DinRail x={20} y={246} w={560} />
      <Device x={40} y={170} w={100} h={200} title="Q1" sub="MCB 2P · 6 A" meta="230 V~" tone="#93c5fd">
        <WTerm x={qx[0]} y={194} label="1" active phase="L1" dx={8} />
        <WTerm x={qx[1]} y={194} label="3" active phase="N" dx={8} />
        <WTerm x={qx[0]} y={346} label="2" active phase="L1" dx={8} />
        <WTerm x={qx[1]} y={346} label="4" active phase="N" dx={8} />
      </Device>
      <Device x={200} y={150} w={180} h={220} title="KT" sub="AUTO SEQUENCER" meta="RED 30 s · GREEN 25 s · YELLOW 5 s" tone="#a78bfa">
        <WTerm x={cIn[0]} y={174} label="L" active phase="L1" dx={8} />
        <WTerm x={cIn[1]} y={174} label="N" active phase="N" dx={8} />
        <WTerm x={cOut[0]} y={346} label="R" active={red} phase="RED" dx={8} />
        <WTerm x={cOut[1]} y={346} label="Y" active={amber} phase="AMB" dx={8} />
        <WTerm x={cOut[2]} y={346} label="G" active={green} phase="GRN" dx={8} />
      </Device>

      <CWire d={`M ${qx[0]} 48 V 194`} phase="L1" active label="W1" lx={qx[0] + 6} ly={64} />
      <CWire d={`M ${qx[1]} 48 V 194`} phase="N" active label="W2" lx={qx[1] + 6} ly={64} />
      <CWire d={`M ${qx[0]} 346 V 400 H 150 V 100 H ${cIn[0]} V 174`} phase="L1" active label="W3" lx={154} ly={388} />
      <CWire d={`M ${qx[1]} 346 V 414 H 164 V 112 H ${cIn[1]} V 174`} phase="N" active label="W4" lx={168} ly={402} />

      {/* signal head */}
      <rect x={760} y={120} width={160} height={330} rx={22} fill="#0a121c" stroke="#3a506b" strokeWidth={3} />
      <rect x={776} y={136} width={128} height={298} rx={16} fill="#070d15" stroke="#1f3044" />
      {[
        { y: headY[0], on: red, color: '#f87171', label: 'RED · 30 s', phase: 'RED' as WirePhase, x: cOut[0], lane: 430, riser: 600 },
        { y: headY[1], on: amber, color: '#fbbf24', label: 'YELLOW · 5 s', phase: 'AMB' as WirePhase, x: cOut[1], lane: 444, riser: 616 },
        { y: headY[2], on: green, color: '#34d399', label: 'GREEN · 25 s', phase: 'GRN' as WirePhase, x: cOut[2], lane: 458, riser: 632 },
      ].map((l) => (
        <g key={l.label}>
          <CWire d={`M ${l.x} 346 V ${l.lane} H ${l.riser} V ${l.y} H 760`} phase={l.phase} active={l.on} label={`W${l.phase === 'RED' ? 5 : l.phase === 'AMB' ? 6 : 7}`} lx={l.x + 5} ly={l.lane - 5} />
          <circle cx={840} cy={l.y} r={34} fill={l.on ? l.color : '#101a27'} fillOpacity={l.on ? 0.32 : 1} stroke={l.on ? l.color : '#5b6d84'} strokeWidth={3} filter={l.on ? 'url(#glow)' : undefined} />
          <circle cx={840} cy={l.y} r={22} fill={l.on ? l.color : '#162231'} opacity={l.on ? 0.9 : 0.7} />
          <T x={840} y={l.y + 58} size={8.6} fill={l.on ? l.color : '#7f92a8'} anchor="middle" weight={700}>{l.label}</T>
          <WTerm x={760} y={l.y} active={l.on} phase={l.phase} dx={-9} dy={3} anchor="end" />
        </g>
      ))}
      <T x={840} y={432} size={8.4} fill="#7f92a8" anchor="middle">SIGNAL HEAD · 230 V LAMPS</T>
      <T x={840} y={446} size={8.4} fill={auto ? '#34d399' : '#7f92a8'} anchor="middle" weight={700}>{auto ? `AUTO · ${phase === 0 ? 'RED' : phase === 1 ? 'GREEN' : 'YELLOW'} · ${Math.ceil(state.trafficLeft)} s` : 'STOPPED'}</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

/* ------------------------------ 15 TANK ---------------------------------- */

export function TankWiring({ state }: { state: SimState }) {
  const pump = state.pumpOn;
  const qx = [66, 114];
  const kx = [214, 274];
  const fx = [372, 432];
  const top = 182;
  const bot = 350;
  const rows: SchedRow[] = [
    { wire: 'W1–W2', from: 'L + N → Q1 1, 3', to: '230 V · 1~ supply', note: 'MCB 2P · 10 A' },
    { wire: 'W3–W4', from: 'Q1 2, 4', to: 'KM1 1, 3', note: 'Pump contactor' },
    { wire: 'W5–W6', from: 'KM1 2, 4 → F1 → pump M1', to: 'Pump motor 1.1 kW', note: 'Overload 5–7 A' },
    { wire: 'W7–W9', from: 'X1:1 L → LS-L (NO) → LS-H (NC)', to: 'KM1 coil A1', note: 'LOW float closes at 25%' },
    { wire: 'W10–W12', from: 'KM1 13–14 hold · A2 → N', to: 'X1:4 / X1:5', note: 'HIGH float opens at 100% · seals in' },
  ];
  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>WATER TANK WIRING · FLOAT SWITCHES · PUMP CONTACTOR · 230 V · 1~</T>
      <T x={qx[0]} y={40} size={10} fill="#f0a860" anchor="middle" weight={700}>L</T>
      <T x={qx[1]} y={40} size={10} fill="#60a5fa" anchor="middle" weight={700}>N</T>
      <DinRail x={20} y={246} w={470} />
      <Device x={40} y={158} w={100} h={216} title="Q1" sub="MCB 2P · 10 A" meta="230 V~" tone="#93c5fd">
        <WTerm x={qx[0]} y={top} label="1" active phase="L1" dx={8} />
        <WTerm x={qx[1]} y={top} label="3" active phase="N" dx={8} />
        <WTerm x={qx[0]} y={bot} label="2" active={pump} phase="L1" dx={8} />
        <WTerm x={qx[1]} y={bot} label="4" active={pump} phase="N" dx={8} />
      </Device>
      <Device x={176} y={158} w={130} h={216} title="KM1" sub="PUMP CONTACTOR" meta="230 V coil · A1 / A2" tone="#7cc0ff">
        <WTerm x={kx[0]} y={top} label="1" active={pump} phase="L1" dx={8} />
        <WTerm x={kx[1]} y={top} label="3" active={pump} phase="N" dx={8} />
        <WTerm x={kx[0]} y={bot} label="2" active={pump} phase="L1" dx={8} />
        <WTerm x={kx[1]} y={bot} label="4" active={pump} phase="N" dx={8} />
      </Device>
      <Device x={338} y={158} w={116} h={216} title="F1" sub="OVERLOAD" meta="5–7 A" tone="#fbbf24">
        <WTerm x={fx[0]} y={top} label="1" active={pump} phase="L1" dx={8} />
        <WTerm x={fx[1]} y={top} label="3" active={pump} phase="N" dx={8} />
        <WTerm x={fx[0]} y={bot} label="2" active={pump} phase="L1" dx={8} />
        <WTerm x={fx[1]} y={bot} label="4" active={pump} phase="N" dx={8} />
      </Device>

      <CWire d={`M ${qx[0]} 48 V ${top}`} phase="L1" active label="W1" lx={qx[0] + 6} ly={64} />
      <CWire d={`M ${qx[1]} 48 V ${top}`} phase="N" active label="W2" lx={qx[1] + 6} ly={64} />
      {qx.map((x, i) => (
        <CWire key={`qk-${x}`} d={`M ${x} ${bot} V ${[386, 398][i]} H ${[154, 158][i]} V ${[74, 82][i]} H ${kx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={pump} label={`W${i + 3}`} lx={[154, 158][i] + 5} ly={[370, 382][i]} />
      ))}
      {kx.map((x, i) => (
        <CWire key={`kf-${x}`} d={`M ${x} ${bot} V ${[410, 422][i]} H ${[322, 326][i]} V ${[94, 102][i]} H ${fx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={pump} label={`W${i + 5}`} lx={[322, 326][i] + 5} ly={[396, 408][i]} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`fp-${x}`} d={`M ${x} ${bot} V ${[430, 442][i]} H ${[574, 606][i]} V 352`} phase={i === 0 ? 'L1' : 'N'} active={pump} label={`W${i + 7}`} lx={x + 5} ly={366} />
      ))}
      <MotorSym x={590} y={300} r={48} active={pump} label="M1" sub="PUMP" />
      <WTerm x={574} y={352} label="U1" active={pump} phase="L1" dx={9} dy={3} />
      <WTerm x={606} y={352} label="U2" active={pump} phase="N" dx={9} dy={3} />
      <T x={590} y={424} size={9.6} fill={pump ? '#7dd3fc' : '#7f92a8'} anchor="middle" weight={700}>{pump ? 'PUMP RUNNING · 1.1 kW' : 'PUMP STOPPED'}</T>
      <T x={590} y={440} size={8.4} fill="#7f92a8" anchor="middle">Tank level {Math.round(state.level)}%</T>

      {/* coil terminals */}
      <WTerm x={238} y={386} label="A1" active={pump} phase="CTRL" dx={8} dy={3} />
      <WTerm x={300} y={386} label="A2" active={pump} phase="CTRL" dx={8} dy={3} />

      {/* float switch terminal box */}
      <rect x={720} y={150} width={280} height={280} rx={14} fill="url(#deviceBody)" stroke="#4b5f78" strokeWidth={1.8} />
      <rect x={734} y={164} width={252} height={34} rx={7} fill="#0a131f" stroke="#263a52" />
      <T x={860} y={186} size={10.5} fill="#5eead4" anchor="middle" weight={800} spacing={0.5}>FLOAT SWITCH BOX X1</T>
      {[
        { y: 230, tag: 'X1:1', name: 'L · control live', phase: 'L1' as WirePhase, active: true },
        { y: 280, tag: 'X1:2', name: 'LS-L LOW float (NO) · closes at 25%', phase: 'CTRL' as WirePhase, active: pump },
        { y: 330, tag: 'X1:3', name: 'LS-H HIGH float (NC) · opens at 100%', phase: 'CTRL' as WirePhase, active: pump && state.level < 100 },
        { y: 380, tag: 'X1:4', name: 'KM1 13–14 holding return', phase: 'CTRL' as WirePhase, active: pump },
        { y: 410, tag: 'X1:5', name: 'N · neutral return', phase: 'N' as WirePhase, active: true },
      ].map((r) => (
        <g key={r.tag}>
          <WTerm x={720} y={r.y} active={r.active} phase={r.phase} dx={14} dy={3} />
          <T x={756} y={r.y - 2} size={8.6} fill="#fbbf24" weight={700}>{r.tag}</T>
          <T x={756} y={r.y + 11} size={8.2} fill="#cfe0f3">{r.name}</T>
        </g>
      ))}
      <CWire d="M 720 280 V 472 H 238 V 386" phase="CTRL" active={pump} label="W9" lx={240} ly={466} />
      <CWire d="M 300 386 V 458 H 720 V 410" phase="CTRL" active={pump} label="W12" lx={304} ly={452} />
      <T x={720} y={450} size={8.2} fill="#7f92a8">LS-L {state.level <= 25 ? 'CLOSED' : 'OPEN'} · LS-H {state.level >= 99.5 ? 'OPEN' : 'CLOSED'}</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

import type { SimState } from '../../simulation/engine';
import { Ground, MotorSym, T } from '../primitives';
import { CWire, Device, DinRail, MotorBox, SchedPanel, WTerm, WiringBoard, type SchedRow, type WirePhase } from './shared';

const P: WirePhase[] = ['L1', 'L2', 'L3'];

export function ReversingWiring({ state, limits }: { state: SimState; limits: boolean }) {
  const on = state.motorOn;
  const fwd = on && state.direction === 'fwd';
  const rev = on && state.direction === 'rev';
  const qx = [52, 84, 116];
  const k1 = [194, 240, 286];
  const k2 = [358, 404, 450];
  const fx = [522, 562, 602];
  const yD = 152;
  const hD = 214;
  const top = 176;
  const bot = 340;
  const feedLow = [386, 398, 410];
  const feedGap = [146, 150, 154];
  const feedHigh = [68, 76, 84];
  const fwdLow = [420, 432, 444];
  const fwdGap = [469, 472, 475];
  const fwdHigh = [96, 104, 112];
  const revLow = [454, 466, 478];
  const revGap = [478, 481, 484];
  const revHigh = [122, 130, 138];
  const mTgt = [786, 826, 866];
  const mLane = [488, 497, 506];
  const mY = 380;
  const swap = [fx[1], fx[0], fx[2]];

  const rows: SchedRow[] = [
    { wire: 'W1–W3', from: 'L1, L2, L3 supply → Q1 1, 3, 5', to: 'Main isolator · 400 V 3~', note: 'Brown / black / grey' },
    { wire: 'W4–W6', from: 'Q1 2, 4, 6', to: 'KM1 1, 3, 5 + KM2 1, 3, 5', note: 'Shared feed to both contactors' },
    { wire: 'W7–W9', from: 'KM1 2, 4, 6', to: 'F1 1, 3, 5 → M1 U, V, W', note: 'Forward: L1, L2, L3' },
    { wire: 'W10–W12', from: 'KM2 2, 4, 6', to: 'F1 1, 3, 5 → M1 (L2, L1, L3)', note: 'Reverse: L1 and L3 cross' },
    { wire: 'W13+', from: 'STOP → KM2 NC → START FWD → KM1 A1', to: 'Reverse rung uses KM1 NC → START REV', note: limits ? 'Add LS1 and LS2 (NC) in series; 95–96 → PLC' : 'Electrical + mechanical interlock' },
  ];

  return (
    <WiringBoard>
      <T x={28} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>REVERSING POWER WIRING · DIN RAIL · 400 V · 3~</T>
      {P.map((p, i) => (
        <T key={p} x={qx[i]} y={40} size={10} fill={['#f0a860', '#b7c4d6', '#d6dee9'][i]} anchor="middle" weight={700}>{p}</T>
      ))}
      <DinRail x={16} y={250} w={636} />

      <Device x={28} y={yD} w={112} h={hD} title="Q1" sub="MCB 3P · 16 A" meta="400 V~" tone="#93c5fd">
        {qx.map((x, i) => (
          <g key={`q-${x}`}>
            <WTerm x={x} y={top} label={['1', '3', '5'][i]} active={on} phase={P[i]} dx={8} />
            <WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={on} phase={P[i]} dx={8} />
          </g>
        ))}
      </Device>
      <Device x={164} y={yD} w={140} h={hD} title="KM1" sub="FWD CONTACTOR" meta="L1 L2 L3 · 230 V coil" tone="#7cc0ff">
        {k1.map((x, i) => (
          <g key={`k1-${x}`}>
            <WTerm x={x} y={top} label={['1', '3', '5'][i]} active={fwd} phase={P[i]} dx={8} />
            <WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={fwd} phase={P[i]} dx={8} />
          </g>
        ))}
      </Device>
      <Device x={326} y={yD} w={140} h={hD} title="KM2" sub="REV CONTACTOR" meta="L2 L1 L3 · 230 V coil" tone="#fbbf24">
        {k2.map((x, i) => (
          <g key={`k2-${x}`}>
            <WTerm x={x} y={top} label={['1', '3', '5'][i]} active={rev} phase={P[i]} dx={8} />
            <WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={rev} phase={P[i]} dx={8} />
          </g>
        ))}
      </Device>
      <Device x={490} y={yD} w={144} h={hD} title="F1" sub="OVERLOAD RELAY" meta="AC-3 · 6.3–10 A" tone="#fbbf24">
        {fx.map((x, i) => (
          <g key={`f-${x}`}>
            <WTerm x={x} y={top} label={['1', '3', '5'][i]} active={on} phase={P[i]} dx={8} />
            <WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={on} phase={P[i]} dx={8} />
          </g>
        ))}
      </Device>

      {qx.map((x, i) => (
        <CWire key={`in-${x}`} d={`M ${x} 48 V ${top}`} phase={P[i]} active label={`W${i + 1}`} lx={x + 6} ly={66} />
      ))}
      {qx.map((x, i) => (
        <g key={`fd-${x}`}>
          <CWire d={`M ${x} ${bot} V ${feedLow[i]} H ${feedGap[i]} V ${feedHigh[i]} H ${k2[i]} V ${top}`} phase={P[i]} active={on} label={`W${i + 4}`} lx={feedGap[i] + 5} ly={feedLow[i] - 5} />
          <CWire d={`M ${feedGap[i]} ${feedHigh[i]} H ${k1[i]} V ${top}`} phase={P[i]} active={on} />
        </g>
      ))}
      {k1.map((x, i) => (
        <CWire key={`k1o-${x}`} d={`M ${x} ${bot} V ${fwdLow[i]} H ${fwdGap[i]} V ${fwdHigh[i]} H ${fx[i]} V ${top}`} phase={P[i]} active={fwd} label={`W${i + 7}`} lx={fwdGap[i] + 5} ly={fwdLow[i] - 5} />
      ))}
      {k2.map((x, i) => (
        <CWire key={`k2o-${x}`} d={`M ${x} ${bot} V ${revLow[i]} H ${revGap[i]} V ${revHigh[i]} H ${swap[i]} V ${top}`} phase={P[i]} active={rev} label={`W${i + 10}`} lx={revGap[i] + 3} ly={revLow[i] - 4} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`mo-${x}`} d={`M ${x} ${bot} V ${mLane[i]} H ${mTgt[i]} V ${mY}`} phase={P[i]} active={on} label={`W${i + 13}`} lx={x + 5} ly={356} />
      ))}

      <MotorSym x={826} y={296} r={56} active={on} label="M1" sub={rev ? '3~ REV' : '3~ FWD'} />
      <WTerm x={786} y={mY} label="U" active={on} phase="L1" dx={9} dy={3} />
      <WTerm x={826} y={mY} label="V" active={on} phase="L2" dx={9} dy={3} />
      <WTerm x={866} y={mY} label="W" active={on} phase="L3" dx={9} dy={3} />
      <T x={826} y={224} size={9.2} fill={on ? '#e0f2fe' : '#7f92a8'} anchor="middle" weight={700}>
        {fwd ? 'FORWARD · L1-L2-L3' : rev ? 'REVERSE · L2-L1-L3' : 'STOPPED · 1440 RPM · 6.8 A'}
      </T>
      <CWire d="M 880 286 H 930 V 294" phase="PE" active={on} flow={false} />
      <Ground x={930} y={294} active={on} />
      <T x={942} y={288} size={8.4} fill="#a3e635" weight={700}>PE</T>
      {limits && (
        <g>
          <rect x={664} y={84} width={342} height={52} rx={9} fill="#0a1420" stroke="#fbbf24" strokeOpacity={0.5} />
          <T x={682} y={104} size={9} fill="#fde68a" weight={700}>LIMIT SWITCHES · X2</T>
          <T x={682} y={122} size={8.6} fill="#cfe0f3">LS1 FWD (NC) → W17–W18 · LS2 REV (NC) → W19–W20</T>
          <T x={664} y={160} size={8.6} fill="#7f92a8">Door position: {Math.round(state.position)}% · LS1 {state.position < 100 ? 'closed' : 'OPEN'} · LS2 {state.position > 0 ? 'closed' : 'OPEN'}</T>
        </g>
      )}
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

export function StarDeltaWiring({ state }: { state: SimState }) {
  const mainOn = state.motorOn;
  const star = state.stage === 'star';
  const delta = state.stage === 'delta';
  const qx = [38, 62, 86];
  const k1 = [128, 164, 200];
  const fx = [252, 282, 312];
  const k2 = [360, 396, 432];
  const k3 = [476, 512, 548];
  const top = 172;
  const bot = 338;
  const mt = [796, 850, 904];
  const mTopY = 230;
  const mBotY = 376;

  const rows: SchedRow[] = [
    { wire: 'W1–W3', from: 'L1, L2, L3 → Q1 1, 3, 5', to: 'Main isolator Q1', note: '3-phase 400 V · 50 Hz' },
    { wire: 'W4–W6', from: 'Q1 2, 4, 6', to: 'KM1 MAIN 1, 3, 5', note: 'KM1 mains contactor' },
    { wire: 'W7–W9', from: 'KM1 2, 4, 6', to: 'F1 1, 3, 5 → U1, V1, W1', note: 'Overload in each line' },
    { wire: 'W10–W12', from: 'U2, V2, W2', to: 'KM2 STAR (joins U2+V2+W2)', note: 'Star point · start only' },
    { wire: 'W13–W15', from: 'U2, V2, W2', to: 'KM3 DELTA → W1, U1, V1', note: 'KM2 / KM3 electrically interlocked · KT 8 s' },
  ];

  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>STAR–DELTA POWER WIRING · 6-LEAD MOTOR · 400 V · 3~</T>
      {P.map((p, i) => (
        <T key={p} x={qx[i]} y={40} size={10} fill={['#f0a860', '#b7c4d6', '#d6dee9'][i]} anchor="middle" weight={700}>{p}</T>
      ))}
      <DinRail x={10} y={246} w={574} />

      <Device x={22} y={148} w={82} h={214} title="Q1" sub="MCB 3P" meta="16 A" tone="#93c5fd">
        {qx.map((x, i) => (
          <g key={`q-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={mainOn} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={mainOn} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={110} y={148} w={112} h={214} title="KM1" sub="MAIN" meta="400 V coil" tone="#7cc0ff">
        {k1.map((x, i) => (
          <g key={`k1-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={mainOn} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={mainOn} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={236} y={148} w={92} h={214} title="F1" sub="OVERLOAD" meta="8–12 A" tone="#fbbf24">
        {fx.map((x, i) => (
          <g key={`f-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={mainOn} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={mainOn} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={344} y={148} w={104} h={214} title="KM2" sub="STAR" meta="short time" tone="#93c5fd">
        {k2.map((x, i) => (
          <g key={`k2-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={star} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={star} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={460} y={148} w={104} h={214} title="KM3" sub="DELTA" meta="run" tone="#fbbf24">
        {k3.map((x, i) => (
          <g key={`k3-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={delta} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={delta} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <MotorBox x={760} y={202} w={180} h={200} active={mainOn} topY={28} bottomY={174} />

      {qx.map((x, i) => (
        <CWire key={`in-${x}`} d={`M ${x} 48 V ${top}`} phase={P[i]} active label={`W${i + 1}`} lx={x + 5} ly={64} />
      ))}
      {qx.map((x, i) => (
        <CWire key={`qk-${x}`} d={`M ${x} ${bot} V ${[366, 376, 386][i]} H ${[105, 108, 111][i]} V ${[78, 86, 94][i]} H ${k1[i]} V ${top}`} phase={P[i]} active={mainOn} label={`W${i + 4}`} lx={[105, 108, 111][i] + 4} ly={[350, 360, 370][i]} />
      ))}
      {k1.map((x, i) => (
        <CWire key={`kf-${x}`} d={`M ${x} ${bot} V ${[418, 428, 438][i]} H ${[223, 227, 231][i]} V ${[100, 108, 116][i]} H ${fx[i]} V ${top}`} phase={P[i]} active={mainOn} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`fm-${x}`} d={`M ${x} ${bot} V ${[388, 400, 412][i]} H ${[716, 724, 732][i]} V ${[54, 62, 70][i]} H ${mt[i]} V ${mTopY}`} phase={P[i]} active={mainOn} label={`W${i + 7}`} lx={x + 4} ly={356} />
      ))}
      {mt.map((x, i) => (
        <g key={`st-${x}`}>
          <CWire d={`M ${x} ${mBotY} V ${[452, 462, 472][i]} H ${[690, 682, 674][i]} V ${[120, 128, 136][i]} H ${k2[i]} V ${top}`} phase={P[i]} active={star} label={`W${i + 10}`} lx={x + 5} ly={398} />
          <CWire d={`M ${x} ${mBotY} V ${[480, 490, 500][i]} H ${[668, 660, 652][i]} V ${[122, 130, 138][i]} H ${k3[i]} V ${top}`} phase={P[i]} active={delta} label={`W${i + 13}`} lx={x - 32} ly={408} />
        </g>
      ))}
      <T x={850} y={432} size={9.4} fill={star ? '#7cc0ff' : delta ? '#fbbf24' : '#7f92a8'} anchor="middle" weight={700}>
        {star ? 'STAR · STARTING · 0–8 s' : delta ? 'DELTA · FULL VOLTAGE RUN' : 'STOPPED · MOTOR 1.5 kW · 400 V'}
      </T>
      <CWire d="M 924 310 H 972 V 300" phase="PE" active={mainOn} flow={false} />
      <Ground x={972} y={300} active={mainOn} />
      <T x={984} y={292} size={8.4} fill="#a3e635" weight={700}>PE</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

export function DahlanderWiring({ state }: { state: SimState }) {
  const on = state.motorOn;
  const low = on && state.speed === 'low';
  const high = on && state.speed === 'high';
  const qx = [46, 70, 94];
  const k1 = [152, 190, 228];
  const k2 = [300, 338, 376];
  const fx = [466, 500, 534];
  const top = 172;
  const bot = 338;
  const mt = [796, 850, 904];
  const mTopY = 250;
  const mBotY = 370;

  const rows: SchedRow[] = [
    { wire: 'W1–W3', from: 'L1, L2, L3 → Q1 1, 3, 5', to: 'Main isolator Q1', note: '400 V · 3~ · 50 Hz' },
    { wire: 'W4–W6', from: 'Q1 2, 4, 6', to: 'KM1 LOW + KM2 HIGH 1, 3, 5', note: 'Both contactors share the feed' },
    { wire: 'W7–W9', from: 'KM1 LOW 2, 4, 6', to: 'F1 1, 3, 5 → U1, V1, W1', note: 'LOW: windings in series · 4P · 750 RPM' },
    { wire: 'W10–W12', from: 'F1 2, 4, 6', to: 'U1, V1, W1 (motor)', note: 'Overload set for LOW current 3.2 A' },
    { wire: 'W13–W15', from: 'U2, V2, W2', to: 'L1, L2, L3 via KM2 HIGH', note: 'HIGH: windings in parallel · 2P · 1500 RPM · 6.8 A' },
  ];

  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>DAHLANDER TWO-SPEED WIRING · 6 LEADS · LOW 750 / HIGH 1500 RPM</T>
      {P.map((p, i) => (
        <T key={p} x={qx[i]} y={40} size={10} fill={['#f0a860', '#b7c4d6', '#d6dee9'][i]} anchor="middle" weight={700}>{p}</T>
      ))}
      <DinRail x={10} y={246} w={624} />

      <Device x={22} y={148} w={92} h={214} title="Q1" sub="MCB 3P" meta="16 A" tone="#93c5fd">
        {qx.map((x, i) => (
          <g key={`q-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={on} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={on} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={128} y={148} w={128} h={214} title="KM1" sub="LOW SPEED" meta="4 poles · 750 RPM" tone="#7cc0ff">
        {k1.map((x, i) => (
          <g key={`k1-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={low} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={low} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={272} y={148} w={128} h={214} title="KM2" sub="HIGH SPEED" meta="2 poles · 1500 RPM" tone="#fbbf24">
        {k2.map((x, i) => (
          <g key={`k2-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={high} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={high} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <Device x={432} y={148} w={128} h={214} title="F1" sub="OVERLOAD" meta="3.2 / 6.8 A" tone="#fbbf24">
        {fx.map((x, i) => (
          <g key={`f-${x}`}><WTerm x={x} y={top} label={['1', '3', '5'][i]} active={on} phase={P[i]} dx={7} /><WTerm x={x} y={bot} label={['2', '4', '6'][i]} active={on} phase={P[i]} dx={7} /></g>
        ))}
      </Device>
      <MotorBox x={760} y={220} w={180} h={180} title="M1 · 2 SPEED" sub={high ? '2P · 1500 RPM' : low ? '4P · 750 RPM' : '4P / 2P · 400 V'} topY={30} bottomY={150} active={on} />

      {qx.map((x, i) => (
        <CWire key={`in-${x}`} d={`M ${x} 48 V ${top}`} phase={P[i]} active label={`W${i + 1}`} lx={x + 5} ly={64} />
      ))}
      {qx.map((x, i) => (
        <g key={`f-${x}`}>
          <CWire d={`M ${x} ${bot} V ${[376, 388, 400][i]} H ${[112, 116, 120][i]} V ${[64, 72, 80][i]} H ${k2[i]} V ${top}`} phase={P[i]} active={on} label={`W${i + 4}`} lx={[112, 116, 120][i] + 5} ly={[360, 370, 380][i]} />
          <CWire d={`M ${[112, 116, 120][i]} ${[64, 72, 80][i]} H ${k1[i]} V ${top}`} phase={P[i]} active={on} />
        </g>
      ))}
      {k1.map((x, i) => (
        <CWire key={`k1o-${x}`} d={`M ${x} ${bot} V ${[414, 426, 438][i]} H ${[418, 422, 426][i]} V ${[96, 104, 112][i]} H ${fx[i]} V ${top}`} phase={P[i]} active={low} />
      ))}
      {k2.map((x, i) => (
        <CWire key={`k2o-${x}`} d={`M ${x} ${bot} V ${[444, 454, 464][i]} H ${[432, 428, 424][i]} V ${[116, 124, 132][i]} H ${fx[i]} V ${top}`} phase={P[i]} active={high} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`fm-${x}`} d={`M ${x} ${bot} V ${[418, 430, 442][i]} H ${[708, 716, 724][i]} V ${[112, 120, 128][i]} H ${mt[i]} V ${mTopY}`} phase={P[i]} active={on} label={`W${i + 10}`} lx={x + 4} ly={356} />
      ))}
      {mt.map((x, i) => (
        <CWire key={`hi-${x}`} d={`M ${x} ${mBotY} V ${[472, 484, 496][i]} H ${[680, 672, 664][i]} V ${[136, 144, 150][i]} H ${k2[i]} V ${top}`} phase={P[i]} active={high} label={`W${i + 13}`} lx={x + 5} ly={400} />
      ))}
      <T x={850} y={424} size={9.4} fill={high ? '#fbbf24' : low ? '#7cc0ff' : '#7f92a8'} anchor="middle" weight={700}>
        {high ? 'HIGH SPEED · 2 POLE · 1500 RPM · 6.8 A' : low ? 'LOW SPEED · 4 POLE · 750 RPM · 3.2 A' : 'STOPPED · KM1 AND KM2 INTERLOCKED'}
      </T>
      <CWire d="M 928 322 H 972 V 314" phase="PE" active={on} flow={false} />
      <Ground x={972} y={314} active={on} />
      <T x={984} y={306} size={8.4} fill="#a3e635" weight={700}>PE</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

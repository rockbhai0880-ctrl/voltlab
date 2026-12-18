import type { SimState } from '../../simulation/engine';
import { FanSym, Ground, LampH, MotorSym, T } from '../primitives';
import { CWire, Device, DinRail, SchedPanel, WTerm, WiringBoard, type SchedRow } from './shared';

/* ------------------------------- 16 DC BOARD ------------------------------ */

export function DcWiring({ state }: { state: SimState }) {
  const supply = state.powerOn;
  const led = supply && state.dcLed;
  const fan = supply && state.dcFan;
  const motor = supply && state.dcMotor;
  const top = 234;
  const bot = 386;
  const sw = [
    { x: 388, col: 430, gap: 380, high: 176, loadY: 466, plusY: 210, minusY: 234, riser: 758, ret: 740, on: led, label: 'S1', w: 'W3' },
    { x: 494, col: 536, gap: 485, high: 186, loadY: 478, plusY: 310, minusY: 334, riser: 766, ret: 746, on: fan, label: 'S2', w: 'W4' },
    { x: 600, col: 642, gap: 591, high: 196, loadY: 490, plusY: 410, minusY: 434, riser: 774, ret: 752, on: motor, label: 'S3', w: 'W5' },
  ];
  const rows: SchedRow[] = [
    { wire: 'W1', from: 'BAT + → S0 main switch', to: 'Main DC isolator', note: '24 V · 18 Ah SLA battery' },
    { wire: 'W2', from: 'S0 → F0 5 A fuse', to: '+24 V distribution bus', note: 'Red wire · 2.5 mm²' },
    { wire: 'W3', from: 'F0 → S1 → R1 330 Ω → LED', to: 'LED load +20 mA', note: 'Return W6 → 0 V bus' },
    { wire: 'W4', from: 'F0 → S2 → fan', to: 'Fan 0.4 A · 2400 RPM', note: 'Return W7 → 0 V bus' },
    { wire: 'W5', from: 'F0 → S3 → DC motor', to: 'DC motor 2.1 A', note: 'Return W8 → 0 V bus · blue / black' },
  ];
  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>DC PANEL WIRING · 24 V · PARALLEL LOADS · DIN RAIL</T>
      <DinRail x={30} y={296} w={710} />

      <Device x={44} y={210} w={120} h={200} title="BAT" sub="24 V · 18 Ah" meta="SLA battery" tone="#fdba74">
        <WTerm x={144} y={top} label="+" active={supply} phase="DC" dx={10} dy={3} />
        <WTerm x={76} y={bot} label="−" active={supply} phase="N" dx={10} dy={3} />
      </Device>
      <Device x={190} y={210} w={84} h={200} title="S0" sub="MAIN" meta="isolator" tone="#fbbf24">
        <WTerm x={232} y={top} label="1" active={supply} phase="DC" dx={8} />
        <WTerm x={232} y={bot} label="2" active={supply} phase="DC" dx={8} />
      </Device>
      <Device x={292} y={210} w={76} h={200} title="F0" sub="FUSE" meta="5 A" tone="#fbbf24">
        <WTerm x={330} y={top} label="1" active={supply} phase="DC" dx={8} />
        <WTerm x={330} y={bot} label="2" active={supply} phase="DC" dx={8} />
      </Device>
      {sw.map((s) => (
        <Device key={s.label} x={s.x} y={210} w={84} h={200} title={s.label} sub="LOAD SW" meta={s.label === 'S1' ? 'LED' : s.label === 'S2' ? 'FAN' : 'MOTOR'} tone={s.on ? '#fbbf24' : '#93c5fd'}>
          <WTerm x={s.col} y={top} label="1" active={s.on} phase="DC" dx={8} />
          <WTerm x={s.col} y={bot} label="2" active={s.on} phase="DC" dx={8} />
        </Device>
      ))}

      <CWire d={`M 144 ${top} V 160 H 232 V ${top}`} phase="DC" active={supply} label="W1" lx={150} ly={152} />
      <CWire d={`M 232 ${bot} V 430 H 282 V 170 H 330 V ${top}`} phase="DC" active={supply} label="W2" lx={286} ly={164} />
      <CWire d={`M 330 ${bot} V 450 H 770`} phase="DC" active={supply} label="+24 V BUS" lx={420} ly={444} />

      {sw.map((s) => (
        <g key={s.w}>
          <CWire d={`M ${s.gap} 450 V ${s.high} H ${s.col} V ${top}`} phase="DC" active={supply} label={s.w} lx={s.gap + 5} ly={s.high - 5} />
          <CWire d={`M ${s.col} ${bot} V ${s.loadY} H ${s.riser} V ${s.plusY} H 800`} phase="DC" active={s.on} label={s.label === 'S1' ? 'W3' : s.label === 'S2' ? 'W4' : 'W5'} lx={s.riser + 4} ly={s.plusY - 5} />
          <CWire d={`M 800 ${s.minusY} H ${s.ret} V 520`} phase="N" active={s.on} flow={false} />
        </g>
      ))}
      <CWire d={`M 76 ${bot} V 520 H 752`} phase="N" active={supply} flow={false} label="0 V RETURN BUS" lx={90} ly={534} />
      {sw.map((s) => (
        <WTerm key={`dot-${s.w}`} x={s.gap} y={450} active={supply} phase="DC" dx={0} dy={0} />
      ))}

      {/* Load boxes */}
      <rect x={800} y={186} width={224} height={72} rx={10} fill="url(#deviceBody)" stroke={led ? '#f87171' : '#4b5f78'} strokeWidth={1.8} />
      <LampH x={822} y={210} active={led} color="#f87171" />
      <T x={892} y={206} size={10} fill={led ? '#fca5a5' : '#cfe0f3'} weight={700}>LED · 20 mA</T>
      <T x={892} y={222} size={8.2} fill="#7f92a8">R1 330 Ω in series</T>
      <T x={892} y={238} size={8.2} fill={led ? '#34d399' : '#7f92a8'} weight={700}>{led ? 'ON' : 'OFF'}</T>
      <WTerm x={800} y={210} active={led} phase="DC" dx={0} dy={0} />
      <WTerm x={800} y={234} active={led} phase="N" dx={0} dy={0} />

      <rect x={800} y={286} width={224} height={72} rx={10} fill="url(#deviceBody)" stroke={fan ? '#38bdf8' : '#4b5f78'} strokeWidth={1.8} />
      <FanSym x={850} y={318} r={20} active={fan} />
      <T x={892} y={306} size={10} fill={fan ? '#bae6fd' : '#cfe0f3'} weight={700}>FAN · 0.4 A</T>
      <T x={892} y={322} size={8.2} fill="#7f92a8">2400 RPM · brushless DC</T>
      <T x={892} y={338} size={8.2} fill={fan ? '#34d399' : '#7f92a8'} weight={700}>{fan ? 'ON' : 'OFF'}</T>
      <WTerm x={800} y={310} active={fan} phase="DC" dx={0} dy={0} />
      <WTerm x={800} y={334} active={fan} phase="N" dx={0} dy={0} />

      <rect x={800} y={386} width={224} height={72} rx={10} fill="url(#deviceBody)" stroke={motor ? '#fdba74' : '#4b5f78'} strokeWidth={1.8} />
      <MotorSym x={850} y={420} r={24} active={motor} label="M" sub="DC" kind="dc" />
      <T x={892} y={406} size={10} fill={motor ? '#fdba74' : '#cfe0f3'} weight={700}>DC MOTOR · 2.1 A</T>
      <T x={892} y={422} size={8.2} fill="#7f92a8">1800 RPM · permanent magnet</T>
      <T x={892} y={438} size={8.2} fill={motor ? '#34d399' : '#7f92a8'} weight={700}>{motor ? 'ON' : 'OFF'}</T>
      <WTerm x={800} y={410} active={motor} phase="DC" dx={0} dy={0} />
      <WTerm x={800} y={434} active={motor} phase="N" dx={0} dy={0} />

      <T x={560} y={76} size={9} fill="#7f92a8">Red = +24 V · Blue = 0 V return. All three loads are in parallel across the DC bus.</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

/* --------------------------- 17 SINGLE-PHASE MOTOR ----------------------- */

export function SinglePhaseWiring({ state }: { state: SimState }) {
  const on = state.motorOn;
  const qx = [68, 120];
  const kx = [200, 270];
  const fx = [368, 428];
  const cx = [524, 584];
  const top = 176;
  const bot = 340;
  const mT = [794, 820, 846];
  const rows: SchedRow[] = [
    { wire: 'W1–W2', from: 'L (brown) + N (blue) → Q1 1, 3', to: '230 V · 1~ supply', note: 'MCB 2P · 16 A · 30 mA RCD upstream' },
    { wire: 'W3–W4', from: 'Q1 2, 4', to: 'KM1 1, 3 (main contacts)', note: 'Motor contactor · 230 V coil' },
    { wire: 'W5–W6', from: 'KM1 2, 4 → F1 1, 3', to: 'F1 2, 4 → M1 U1, V1', note: 'Overload relay set for 68% output' },
    { wire: 'W7', from: 'L tap after Q1 → C1 1', to: 'C1 2 → M1 W1 (auxiliary)', note: 'Brown capacitor feed · 45 µF' },
    { wire: 'W8–W10', from: 'C1 2 → M1 W1 (aux lead)', to: 'PE → motor frame', note: 'Green/yellow 4 mm² · run capacitor 450 V AC' },
  ];
  return (
    <WiringBoard>
      <T x={24} y={24} size={9.4} fill="#5eead4" weight={700} spacing={0.8}>SINGLE-PHASE MOTOR WIRING · 230 V · 1~ · C1 45 µF · STEINMETZ</T>
      <T x={qx[0]} y={40} size={10} fill="#f0a860" anchor="middle" weight={700}>L</T>
      <T x={qx[1]} y={40} size={10} fill="#60a5fa" anchor="middle" weight={700}>N</T>
      <DinRail x={20} y={246} w={630} />

      <Device x={40} y={152} w={104} h={214} title="Q1" sub="MCB 2P · 16 A" meta="230 V~" tone="#93c5fd">
        <WTerm x={qx[0]} y={top} label="1" active phase="L1" dx={8} /><WTerm x={qx[1]} y={top} label="3" active phase="N" dx={8} />
        <WTerm x={qx[0]} y={bot} label="2" active={on} phase="L1" dx={8} /><WTerm x={qx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={170} y={152} w={140} h={214} title="KM1" sub="MOTOR CONTACTOR" meta="230 V coil · A1 / A2" tone="#7cc0ff">
        <WTerm x={kx[0]} y={top} label="1" active={on} phase="L1" dx={8} /><WTerm x={kx[1]} y={top} label="3" active={on} phase="N" dx={8} />
        <WTerm x={kx[0]} y={bot} label="2" active={on} phase="L1" dx={8} /><WTerm x={kx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={338} y={152} w={124} h={214} title="F1" sub="OVERLOAD" meta="4–6.3 A" tone="#fbbf24">
        <WTerm x={fx[0]} y={top} label="1" active={on} phase="L1" dx={8} /><WTerm x={fx[1]} y={top} label="3" active={on} phase="N" dx={8} />
        <WTerm x={fx[0]} y={bot} label="2" active={on} phase="L1" dx={8} /><WTerm x={fx[1]} y={bot} label="4" active={on} phase="N" dx={8} />
      </Device>
      <Device x={490} y={152} w={128} h={214} title="C1" sub="RUN CAPACITOR" meta="45 µF · 450 V AC" tone="#7dd3fc">
        <WTerm x={cx[0]} y={top} label="1" active={on} phase="L1" dx={8} />
        <WTerm x={cx[1]} y={bot} label="2" active={on} phase="L1" dx={8} />
        <T x={554} y={286} size={22} fill="#7dd3fc" anchor="middle" weight={800}>45 µF</T>
        <T x={554} y={304} size={8} fill="#7f92a8" anchor="middle">±5% · 450 V AC</T>
      </Device>

      <CWire d={`M ${qx[0]} 48 V ${top}`} phase="L1" active label="W1" lx={qx[0] + 6} ly={64} />
      <CWire d={`M ${qx[1]} 48 V ${top}`} phase="N" active label="W2" lx={qx[1] + 6} ly={64} />
      {qx.map((x, i) => (
        <CWire key={`qk-${x}`} d={`M ${x} ${bot} V ${[386, 398][i]} H ${[150, 154][i]} V ${[70, 78][i]} H ${kx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 3}`} lx={[150, 154][i] + 5} ly={[370, 382][i]} />
      ))}
      {kx.map((x, i) => (
        <CWire key={`kf-${x}`} d={`M ${x} ${bot} V ${[410, 422][i]} H ${[318, 322][i]} V ${[92, 100][i]} H ${fx[i]} V ${top}`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 5}`} lx={[318, 322][i] + 5} ly={[396, 408][i]} />
      ))}
      {fx.map((x, i) => (
        <CWire key={`fm-${x}`} d={`M ${x} ${bot} V ${[434, 446][i]} H ${mT[i]} V 384`} phase={i === 0 ? 'L1' : 'N'} active={on} label={`W${i + 7}`} lx={x + 5} ly={358} />
      ))}
      <CWire d={`M ${qx[0]} ${bot} V 362 H 132 V 118 H ${cx[0]} V ${top}`} phase="L1" active={on} label="W7" lx={136} ly={112} />
      <CWire d={`M ${cx[1]} ${bot} V 472 H ${mT[2]} V 384`} phase="L1" active={on} label="W8" lx={cx[1] + 5} ly={354} />

      <MotorSym x={820} y={300} r={56} active={on} label="M1" sub="3~ 230V" />
      {mT.map((x, i) => (
        <WTerm key={`mt-${x}`} x={x} y={384} label={['U1', 'V1', 'W1'][i]} active={on} phase={i === 2 ? 'L1' : i === 0 ? 'L1' : 'N'} dx={9} dy={3} />
      ))}
      <T x={820} y={440} size={9.8} fill={on ? '#e0f2fe' : '#7f92a8'} anchor="middle" weight={700}>{on ? 'RUNNING · 1410 RPM · 68% OUTPUT' : 'STOPPED · RESET REQUIRED'}</T>
      <T x={820} y={456} size={8.4} fill="#7f92a8" anchor="middle">C1 between L and auxiliary winding W1</T>
      <CWire d="M 876 300 H 936 V 316" phase="PE" active={on} flow={false} />
      <Ground x={936} y={316} active={on} />
      <T x={948} y={310} size={8.4} fill="#a3e635" weight={700}>PE</T>
      <SchedPanel rows={rows} />
    </WiringBoard>
  );
}

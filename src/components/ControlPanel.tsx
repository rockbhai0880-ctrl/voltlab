import { useState, type ReactNode } from 'react';
import {
  Activity,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  DoorOpen,
  Play,
  Power,
  RotateCcw,
  Square,
  TriangleAlert,
} from 'lucide-react';
import type { Circuit } from '../data/circuits';
import type { SimAction, SimState } from '../simulation/engine';
import {
  BOX_TARGET,
  CYCLE_PAUSE_SECONDS,
  CYCLE_RUN_SECONDS,
  OFF_DELAY_SECONDS,
  SEQUENCE_DELAY_SECONDS,
  STAR_DELTA_SECONDS,
  TANK_HIGH,
  TANK_LOW,
  TRAFFIC_GREEN_SECONDS,
  TRAFFIC_RED_SECONDS,
  TRAFFIC_YELLOW_SECONDS,
} from '../simulation/engine';

type Tone = 'green' | 'red' | 'amber' | 'blue' | 'slate' | 'teal';
type StatusTone = 'ok' | 'idle' | 'warn' | 'bad' | 'info';

interface Props {
  circuit: Circuit;
  state: SimState;
  dispatch: (a: SimAction) => void;
}

/* ------------------------------ buttons ---------------------------------- */

function PanelButton({
  children,
  sub,
  tone = 'slate',
  icon,
  onClick,
  onDown,
  onUp,
  disabled = false,
  active = false,
  wide = false,
}: {
  children: ReactNode;
  sub?: string;
  tone?: Tone;
  icon?: ReactNode;
  onClick?: () => void;
  onDown?: () => void;
  onUp?: () => void;
  disabled?: boolean;
  active?: boolean;
  wide?: boolean;
}) {
  const [held, setHeld] = useState(false);
  const hold = onDown && onUp;
  const release = () => {
    if (held) {
      setHeld(false);
      onUp?.();
    }
  };
  return (
    <button
      type="button"
      className={`pb pb-${tone} ${active || held ? 'is-active' : ''} ${wide ? 'pb-wide' : ''}`}
      onClick={hold ? undefined : onClick}
      disabled={disabled}
      onPointerDown={
        hold
          ? (e) => {
              if (disabled) return;
              e.preventDefault();
              e.currentTarget.setPointerCapture(e.pointerId);
              setHeld(true);
              onDown?.();
            }
          : undefined
      }
      onPointerUp={hold ? release : undefined}
      onPointerCancel={hold ? release : undefined}
      onLostPointerCapture={hold ? release : undefined}
      onKeyDown={
        hold
          ? (e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !disabled) {
                e.preventDefault();
                setHeld(true);
                onDown?.();
              }
            }
          : undefined
      }
      onKeyUp={
        hold
          ? (e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                release();
              }
            }
          : undefined
      }
    >
      {icon && <span className="pb-icon">{icon}</span>}
      <span className="pb-text">
        <b>{children}</b>
        {sub && <small>{sub}</small>}
      </span>
    </button>
  );
}

function Selector({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
}) {
  return (
    <div className="selector-row">
      <span className="selector-label">{label}</span>
      <div className="seg" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.value} type="button" className={value === o.value ? 'on' : ''} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------- process visuals ----------------------------- */

function Bar({
  value,
  max = 100,
  tone = 'teal',
  left,
  right,
}: {
  value: number;
  max?: number;
  tone?: 'teal' | 'amber' | 'blue' | 'red' | 'green';
  left?: string;
  right?: string;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="meter">
      {(left || right) && (
        <div className="meter-labels">
          <span>{left}</span>
          <span>{right}</span>
        </div>
      )}
      <div className="meter-track">
        <i className={`meter-fill tone-${tone}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function TimerBar({ state, total, tone = 'amber', label }: { state: SimState; total: number; tone?: 'amber' | 'teal' | 'blue'; label?: string }) {
  const elapsed = state.timerOn ? total - state.timerLeft : state.timerDone ? total : 0;
  return (
    <div className="timer-module">
      <div className="timer-top">
        <span>{label ?? 'Timer KT'}</span>
        <b className={state.timerOn ? 'blink-soft' : ''}>{state.timerOn ? `${state.timerLeft.toFixed(1)} s` : state.timerDone ? 'DONE' : `${total.toFixed(0)} s`}</b>
      </div>
      <Bar value={elapsed} max={total} tone={tone} />
    </div>
  );
}

function StarDeltaVisual({ state }: { state: SimState }) {
  const elapsed = STAR_DELTA_SECONDS - state.timerLeft;
  const active = state.stage !== 'idle';
  return (
    <div className="process-box">
      <div className="process-title"><span>Starting sequence</span><b>{state.stage === 'delta' ? 'DELTA' : state.stage === 'star' ? 'STAR' : 'IDLE'}</b></div>
      <div className="phase-row">
        <span className={`phase-chip ${state.stage === 'star' ? 'on blue' : ''}`}>STAR · KM2</span>
        <span className="phase-arrow">→</span>
        <span className={`phase-chip ${state.stage === 'delta' ? 'on amber' : ''}`}>DELTA · KM3</span>
      </div>
      <Bar value={active ? elapsed : 0} max={STAR_DELTA_SECONDS} tone="amber" left="0 s" right={`${STAR_DELTA_SECONDS} s`} />
      <div className="process-foot">{active ? (state.stage === 'star' ? `Timer ${state.timerLeft.toFixed(1)} s left. KM1 + KM2 closed.` : 'Full voltage. KM1 + KM3 closed.') : 'Press START. The motor begins in STAR.'}</div>
    </div>
  );
}

function TrafficVisual({ state }: { state: SimState }) {
  const { autoOn, trafficPhase, trafficLeft } = state;
  const secs = autoOn ? Math.ceil(trafficLeft) : 0;
  const rows = [
    { name: 'RED', dur: TRAFFIC_RED_SECONDS, on: autoOn && trafficPhase === 0, color: 'red' },
    { name: 'GREEN', dur: TRAFFIC_GREEN_SECONDS, on: autoOn && trafficPhase === 1, color: 'green' },
    { name: 'YELLOW', dur: TRAFFIC_YELLOW_SECONDS, on: autoOn && trafficPhase === 2, color: 'amber' },
  ];
  const total = TRAFFIC_RED_SECONDS + TRAFFIC_GREEN_SECONDS + TRAFFIC_YELLOW_SECONDS;
  const remainingInCycle = (trafficPhase === 0 ? secs + TRAFFIC_GREEN_SECONDS + TRAFFIC_YELLOW_SECONDS : trafficPhase === 1 ? secs + TRAFFIC_YELLOW_SECONDS : secs) || 0;
  return (
    <div className="process-box">
      <div className="process-title"><span>Auto cycle · {total} s</span><b>{autoOn ? `${secs} s` : 'OFF'}</b></div>
      {rows.map((r) => (
        <div className="phase-bar-row" key={r.name}>
          <span className={`mini-dot dot-${r.color} ${r.on ? 'on' : ''}`} />
          <span className="phase-name">{r.name}</span>
          <div className="meter-track"><i className={`meter-fill tone-${r.color === 'amber' ? 'amber' : r.color === 'green' ? 'green' : 'red'}`} style={{ width: r.on ? `${Math.min(100, (secs / r.dur) * 100)}%` : '0%' }} /></div>
          <span className="phase-dur">{r.dur}s</span>
        </div>
      ))}
      <Bar value={remainingInCycle} max={total} tone="blue" left="Cycle progress" right={`${total - remainingInCycle} / ${total} s`} />
      <div className="process-foot">Only one lamp output can be active. STOP clears the cycle back to RED.</div>
    </div>
  );
}

function TankVisual({ state }: { state: SimState }) {
  const lvl = Math.max(0, Math.min(100, state.level));
  return (
    <div className="process-box">
      <div className="process-title"><span>Water level</span><b className={state.pumpOn ? 't-text' : ''}>{lvl.toFixed(1)}%</b></div>
      <div className="tank-gauge">
        <div className="tank-water" style={{ height: `${lvl}%` }} />
        <span className="tank-mark low" style={{ bottom: `${TANK_LOW}%` }}>LOW {TANK_LOW}%</span>
        <span className="tank-mark high" style={{ bottom: `${TANK_HIGH}%` }}>HIGH {TANK_HIGH}%</span>
        <span className="tank-value">{Math.round(lvl)}%</span>
      </div>
      <div className="phase-row">
        <span className={`phase-chip ${lvl <= TANK_LOW ? 'on amber' : ''}`}>LS-LOW · {lvl <= TANK_LOW ? 'CLOSED' : 'OPEN'}</span>
        <span className={`phase-chip ${lvl >= TANK_HIGH ? 'on green' : ''}`}>LS-HIGH · {lvl >= TANK_HIGH ? 'OPEN' : 'CLOSED'}</span>
      </div>
      <div className="process-foot">{state.pumpOn ? 'Pump is ON. KM1 is sealed through 13–14.' : state.drainOpen ? 'Drain valve open. Pump waits for the LOW float.' : 'Pump OFF. Open the drain valve to test the loop.'}</div>
    </div>
  );
}

function TankGraph({ state }: { state: SimState }) {
  const graph = state.graph.length > 1 ? state.graph : [state.level, state.level];
  const min = 50;
  const max = 100;
  const W = 300;
  const H = 92;
  const x = (i: number) => 8 + (i / (graph.length - 1)) * (W - 16);
  const y = (v: number) => 8 + (1 - (v - min) / (max - min)) * (H - 18);
  const path = graph.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const area = `${path} L ${x(graph.length - 1)} ${H - 8} L ${x(0)} ${H - 8} Z`;
  const bandTop = y(state.setpoint + 4);
  const bandBottom = y(state.setpoint);
  return (
    <div className="process-box">
      <div className="process-title"><span>Live level · history</span><b>{state.level.toFixed(1)}%</b></div>
      <svg viewBox={`0 0 ${W} ${H}`} className="tank-graph" role="img" aria-label="Live tank level graph">
        {[60, 70, 80, 90, 100].map((v) => (
          <g key={v}>
            <line x1="8" y1={y(v)} x2={W - 8} y2={y(v)} stroke="#22364c" strokeDasharray="2 4" />
            <text x={W - 4} y={y(v) + 3} fontSize="6.5" fill="#6f86a0" textAnchor="end">{v}</text>
          </g>
        ))}
        <rect x="8" y={bandTop} width={W - 16} height={Math.max(1, bandBottom - bandTop)} fill="#34d399" opacity="0.13" />
        <line x1="8" y1={y(state.setpoint)} x2={W - 8} y2={y(state.setpoint)} stroke="#fbbf24" strokeWidth="1.2" strokeDasharray="4 3" />
        <text x="11" y={y(state.setpoint) - 4} fontSize="6.6" fill="#fbbf24">SP {state.setpoint.toFixed(0)}%</text>
        <text x="11" y={bandTop - 3} fontSize="6.2" fill="#6ee7b7">SP+4%</text>
        <path d={area} fill="url(#tankFill)" opacity="0.25" />
        <path d={path} fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(graph.length - 1)} cy={y(state.level)} r="3.2" fill={state.pumpOn ? '#2dd4bf' : '#fbbf24'} stroke="#08111c" strokeWidth="1.2" />
      </svg>
      <div className="phase-row">
        <span className={`phase-chip ${state.pumpOn ? 'on teal' : ''}`}>PUMP · {state.pumpOn ? 'ON' : 'OFF'}</span>
        <span className="phase-chip">BAND · SP to SP+4%</span>
      </div>
      <div className="process-foot">Pump starts at or below the setpoint and stops 4% above it. Normal draw-off keeps the graph moving.</div>
    </div>
  );
}

function LiftVisual({ state }: { state: SimState }) {
  const left = ((state.position - 1) / 2) * 100;
  return (
    <div className="process-box">
      <div className="process-title"><span>Lift car</span><b>Floor {state.floor}</b></div>
      <div className="shaft">
        <div className="shaft-rail" />
        <div className="shaft-car" style={{ left: `calc(${Math.max(0, Math.min(100, left))}% - 17px)` }}>
          <DoorOpen size={16} />
        </div>
        {[1, 2, 3].map((f) => (
          <span key={f} className={`shaft-floor ${state.floor === f ? 'on' : ''}`} style={{ left: `${((f - 1) / 2) * 100}%` }}>{f}</span>
        ))}
      </div>
      <div className="phase-row">
        <span className={`phase-chip ${state.liftDir !== 'idle' ? 'on teal' : ''}`}>{state.liftDir === 'up' ? 'MOVING UP' : state.liftDir === 'down' ? 'MOVING DOWN' : 'STANDING'}</span>
        <span className={`phase-chip ${state.doorOpen ? 'on amber' : ''}`}>DOOR {state.doorOpen ? `OPEN · ${state.doorTimer.toFixed(1)} s` : 'CLOSED'}</span>
        <span className="phase-chip">LOAD 320 kg</span>
      </div>
      <div className="process-foot">{state.doorOpen ? 'Door timer running. The door closes by itself after 3 s.' : state.targetFloor != null ? `Travelling to floor ${state.targetFloor}.` : 'Press a floor button to call the lift.'}</div>
    </div>
  );
}

function CraneVisual({ state }: { state: SimState }) {
  const rows = Math.max(0, Math.min(100, state.cranePos));
  return (
    <div className="process-box">
      <div className="process-title"><span>Crane bridge</span><b>{state.estop ? 'E-STOP' : `${Math.round(rows)}% to B`}</b></div>
      <div className="crane-track">
        <div className="crane-line" />
        <div className="crane-car" style={{ left: `calc(${rows}% - 16px)` }}>
          <ArrowDown size={15} />
        </div>
        <span className="crane-end left">A</span>
        <span className="crane-end right">B</span>
      </div>
      <div className="phase-row">
        <span className={`phase-chip ${state.hoist === 'down' ? 'on amber' : state.hoist === 'up' ? 'on teal' : ''}`}>HOIST {state.hoist === 'down' ? 'LOWERING' : state.hoist === 'up' ? 'RAISING' : 'IDLE'}</span>
        <span className="phase-chip">LOAD 500 kg</span>
        <span className={`phase-chip ${state.estop ? 'on red' : 'on green'}`}>{state.estop ? 'E-STOP LATCHED' : 'SAFETY OK'}</span>
      </div>
      <div className="process-foot">{state.estop ? 'Emergency stop is active. Press RESET to release the safety relay.' : state.craneTarget === 100 ? 'Moving A → B. Hoist lowers the 500 kg load.' : state.craneTarget === 0 ? 'Returning B → A. LS-A will stop the bridge.' : 'Bridge is parked. Choose MOVE TO A or MOVE TO B.'}</div>
    </div>
  );
}

function ConveyorVisual({ state }: { state: SimState }) {
  return (
    <div className="process-box">
      <div className="process-title"><span>Batch counter C1</span><b>{state.boxes} / {BOX_TARGET}</b></div>
      <Bar value={state.boxes} max={BOX_TARGET} tone={state.boxes >= BOX_TARGET ? 'green' : 'teal'} left="Boxes counted" right={`${Math.round((state.boxes / BOX_TARGET) * 100)}%`} />
      <div className="phase-row">
        <span className={`phase-chip ${state.autoOn ? 'on teal' : ''}`}>CONVEYOR {state.autoOn ? 'RUN' : 'STOP'}</span>
        <span className={`phase-chip ${state.diverter ? 'on amber' : ''}`}>DIVERTER {state.diverter ? 'PULSE' : 'IDLE'}</span>
        <span className={`phase-chip ${state.boxes >= BOX_TARGET ? 'on green' : ''}`}>BATCH {state.boxes >= BOX_TARGET ? 'COMPLETE' : 'OPEN'}</span>
      </div>
      <div className="process-foot">Every fourth box gets a 0.4 s diverter pulse. At 47 boxes the conveyor stops.</div>
    </div>
  );
}

/* ------------------------------ status data ------------------------------- */

function statusItems(c: Circuit, s: SimState): { label: string; value: string; tone: StatusTone }[] {
  const trip = (v = 'HEALTHY'): { label: string; value: string; tone: StatusTone } => ({ label: 'Overload F1', value: s.fault ? 'TRIPPED' : v, tone: s.fault ? 'bad' : 'ok' });
  switch (c.kind) {
    case 'jog':
    case 'dol':
    case 'jog-run':
    case 'two-places':
    case 'lamps':
      return [
        { label: 'Motor M1', value: s.motorOn ? 'RUNNING' : 'STOPPED', tone: s.motorOn ? 'ok' : 'idle' },
        { label: 'KM1 contactor', value: s.motorOn ? 'ENERGISED' : 'OPEN', tone: s.motorOn ? 'info' : 'idle' },
        trip(),
        { label: 'Control supply', value: c.id === 5 && !s.powerOn ? 'OFF' : '230 V · 50 Hz', tone: c.id === 5 && !s.powerOn ? 'idle' : 'ok' },
      ];
    case 'reversing':
    case 'limits':
      return [
        { label: 'Direction', value: s.direction === 'fwd' ? 'FORWARD' : s.direction === 'rev' ? 'REVERSE' : 'STOPPED', tone: s.motorOn ? 'info' : 'idle' },
        { label: 'KM1 FWD', value: s.direction === 'fwd' && s.motorOn ? 'CLOSED' : 'OPEN', tone: s.direction === 'fwd' ? 'info' : 'idle' },
        { label: 'KM2 REV', value: s.direction === 'rev' && s.motorOn ? 'CLOSED' : 'OPEN', tone: s.direction === 'rev' ? 'warn' : 'idle' },
        trip(),
      ];
    case 'star-delta':
      return [
        { label: 'Starter stage', value: s.stage === 'delta' ? 'DELTA' : s.stage === 'star' ? 'STAR' : 'IDLE', tone: s.stage === 'delta' ? 'warn' : s.stage === 'star' ? 'info' : 'idle' },
        { label: 'Timer KT', value: s.timerOn ? `${s.timerLeft.toFixed(1)} s` : s.timerDone ? 'DONE' : 'READY', tone: s.timerOn ? 'warn' : 'idle' },
        { label: 'Main current', value: s.stage === 'delta' ? '6.8 A' : s.stage === 'star' ? '2.3 A' : '0.0 A', tone: s.motorOn ? 'info' : 'idle' },
        trip(),
      ];
    case 'dahlander':
      return [
        { label: 'Speed', value: s.motorOn ? (s.speed === 'high' ? 'HIGH · 2P' : 'LOW · 4P') : 'STOPPED', tone: s.motorOn ? (s.speed === 'high' ? 'warn' : 'info') : 'idle' },
        { label: 'Shaft speed', value: s.motorOn ? (s.speed === 'high' ? '1500 RPM' : '750 RPM') : '0 RPM', tone: s.motorOn ? 'info' : 'idle' },
        { label: 'Line current', value: s.motorOn ? (s.speed === 'high' ? '6.8 A' : '3.2 A') : '0.0 A', tone: s.motorOn ? 'ok' : 'idle' },
        trip('OK · 4P / 2P'),
      ];
    case 'sequential':
      return [
        { label: 'Motor M1', value: s.motorOn ? 'RUNNING' : 'STOPPED', tone: s.motorOn ? 'ok' : 'idle' },
        { label: 'M1 aux 13–14', value: s.motorOn ? 'CLOSED' : 'OPEN', tone: s.motorOn ? 'info' : 'idle' },
        { label: 'Motor M2', value: s.secondMotorOn ? 'RUNNING' : s.motorOn ? 'READY' : 'BLOCKED', tone: s.secondMotorOn ? 'ok' : s.motorOn ? 'warn' : 'idle' },
        trip(),
      ];
    case 'timed-sequential':
      return [
        { label: 'Motor M1', value: s.motorOn ? 'RUNNING' : 'STOPPED', tone: s.motorOn ? 'ok' : 'idle' },
        { label: 'Timer KT', value: s.timerOn ? `${s.timerLeft.toFixed(1)} s` : s.timerDone ? 'DONE' : 'READY', tone: s.timerOn ? 'warn' : 'idle' },
        { label: 'Motor M2', value: s.secondMotorOn ? 'RUNNING' : 'WAITING', tone: s.secondMotorOn ? 'ok' : s.motorOn ? 'warn' : 'idle' },
        trip(),
      ];
    case 'off-delay':
      return [
        { label: 'Fan M1', value: s.motorOn ? 'RUNNING' : 'STOPPED', tone: s.motorOn ? 'ok' : 'idle' },
        { label: 'Off-delay KT', value: s.timerOn ? `${s.timerLeft.toFixed(1)} s` : s.timerDone ? 'DONE' : 'READY', tone: s.timerOn ? 'warn' : 'idle' },
        { label: 'Hold contact', value: s.motorOn ? 'CLOSED' : 'OPEN', tone: s.motorOn ? 'info' : 'idle' },
        { label: 'Fan current', value: s.motorOn ? '3.6 A' : '0.0 A', tone: s.motorOn ? 'info' : 'idle' },
      ];
    case 'cyclic':
      return [
        { label: 'Cycle phase', value: s.autoOn ? (s.phase === 'run' ? 'RUN' : 'PAUSE') : 'STOPPED', tone: s.autoOn ? (s.phase === 'run' ? 'ok' : 'warn') : 'idle' },
        { label: 'Phase timer', value: s.autoOn ? `${s.timerLeft.toFixed(1)} s` : '--', tone: s.autoOn ? 'info' : 'idle' },
        { label: 'Completed cycles', value: String(s.cycleCount), tone: 'info' },
        { label: 'Load KM1', value: s.motorOn ? 'ON' : 'OFF', tone: s.motorOn ? 'ok' : 'idle' },
      ];
    case 'traffic':
      return [
        { label: 'Active phase', value: s.autoOn ? (s.trafficPhase === 0 ? 'RED' : s.trafficPhase === 1 ? 'GREEN' : 'YELLOW') : 'OFF', tone: s.autoOn ? (s.trafficPhase === 0 ? 'bad' : s.trafficPhase === 1 ? 'ok' : 'warn') : 'idle' },
        { label: 'Time left', value: s.autoOn ? `${Math.ceil(s.trafficLeft)} s` : '--', tone: s.autoOn ? 'info' : 'idle' },
        { label: 'Mode', value: 'AUTO · 60 s', tone: 'info' },
        { label: 'Lamp outputs', value: s.autoOn ? '1 OF 3 ON' : 'ALL OFF', tone: s.autoOn ? 'ok' : 'idle' },
      ];
    case 'tank':
      return [
        { label: 'Level', value: `${s.level.toFixed(1)} %`, tone: 'info' },
        { label: 'Pump P1', value: s.pumpOn ? 'RUNNING' : 'STOPPED', tone: s.pumpOn ? 'ok' : 'idle' },
        { label: 'Float LOW', value: s.level <= TANK_LOW ? 'CLOSED' : 'OPEN', tone: s.level <= TANK_LOW ? 'warn' : 'idle' },
        { label: 'Float HIGH', value: s.level >= TANK_HIGH ? 'OPEN' : 'CLOSED', tone: s.level >= TANK_HIGH ? 'ok' : 'idle' },
      ];
    case 'dc':
      return [
        { label: 'Battery', value: s.powerOn ? '24.0 V' : 'DISCONNECTED', tone: s.powerOn ? 'ok' : 'idle' },
        { label: 'LED branch', value: s.powerOn && s.dcLed ? '20 mA' : 'OFF', tone: s.powerOn && s.dcLed ? 'ok' : 'idle' },
        { label: 'Fan branch', value: s.powerOn && s.dcFan ? '2400 RPM' : 'OFF', tone: s.powerOn && s.dcFan ? 'info' : 'idle' },
        { label: 'Motor branch', value: s.powerOn && s.dcMotor ? '1800 RPM' : 'OFF', tone: s.powerOn && s.dcMotor ? 'warn' : 'idle' },
      ];
    case 'single-phase':
      return [
        { label: 'Motor M1', value: s.motorOn ? 'RUNNING' : 'STOPPED', tone: s.motorOn ? 'ok' : 'idle' },
        { label: 'Capacitor C1', value: '45 µF · 450 V', tone: 'info' },
        { label: 'Output power', value: s.motorOn ? '68% OF RATED' : '--', tone: s.motorOn ? 'warn' : 'idle' },
        trip('HEALTHY'),
      ];
    case 'conveyor':
      return [
        { label: 'Boxes counted', value: `${s.boxes} / ${BOX_TARGET}`, tone: s.boxes >= BOX_TARGET ? 'ok' : 'info' },
        { label: 'Conveyor Q0.0', value: s.autoOn ? 'RUNNING' : s.boxes >= BOX_TARGET ? 'BATCH DONE' : 'STOPPED', tone: s.autoOn ? 'ok' : 'idle' },
        { label: 'Diverter Q0.1', value: s.diverter ? 'PULSE · 0.4 s' : 'IDLE', tone: s.diverter ? 'warn' : 'idle' },
        { label: 'Rejected boxes', value: String(Math.floor(s.boxes / 4)), tone: 'info' },
      ];
    case 'lift':
      return [
        { label: 'Car position', value: `FLOOR ${s.floor}`, tone: 'info' },
        { label: 'Door', value: s.doorOpen ? 'OPEN' : 'CLOSED', tone: s.doorOpen ? 'warn' : 'ok' },
        { label: 'Motion', value: s.liftDir === 'up' ? 'UP' : s.liftDir === 'down' ? 'DOWN' : 'IDLE', tone: s.liftDir === 'idle' ? 'idle' : 'info' },
        { label: 'Car load', value: '320 kg', tone: 'ok' },
      ];
    case 'plc-tank':
      return [
        { label: 'Level PV', value: `${s.level.toFixed(1)} %`, tone: 'info' },
        { label: 'Setpoint SP', value: `${s.setpoint.toFixed(1)} %`, tone: 'warn' },
        { label: 'Pump Q0.0', value: s.pumpOn ? 'ON' : 'OFF', tone: s.pumpOn ? 'ok' : 'idle' },
        { label: 'Auto mode', value: s.autoOn ? 'ACTIVE' : 'PAUSED', tone: s.autoOn ? 'ok' : 'idle' },
      ];
    default:
      return [
        { label: 'Bridge position', value: `${Math.round(s.cranePos)}% A → B`, tone: 'info' },
        { label: 'Hoist', value: s.hoist === 'down' ? 'LOWERING' : s.hoist === 'up' ? 'RAISING' : 'IDLE', tone: s.hoist === 'idle' ? 'idle' : 'warn' },
        { label: 'Load', value: '500 kg', tone: 'ok' },
        { label: 'Safety circuit', value: s.estop ? 'OPEN · E-STOP' : 'HEALTHY', tone: s.estop ? 'bad' : 'ok' },
      ];
  }
}

function heroFor(c: Circuit, s: SimState): { title: string; sub: string; tone: 'ok' | 'warn' | 'bad' | 'idle' | 'info'; spin: boolean } {
  const id = c.id;
  const ramp = Math.max(0, Math.min(100, s.position));
  switch (c.kind) {
    case 'jog':
    case 'dol':
    case 'jog-run':
    case 'two-places':
    case 'lamps':
    case 'single-phase':
      return s.fault
        ? { title: 'Overload tripped', sub: 'F1 95–96 opened the coil circuit. Reset F1 to continue.', tone: 'bad', spin: false }
        : s.motorOn
          ? { title: 'Motor running', sub: id === 17 ? '1410 RPM · 68% output · capacitor in circuit' : '1440 RPM · 6.8 A · KM1 sealed in', tone: 'ok', spin: true }
          : { title: 'Motor stopped', sub: id === 1 ? 'Hold JOG to inch the motor.' : id === 17 ? 'Press START to energise the motor.' : 'Control circuit is ready.', tone: 'idle', spin: false };
    case 'reversing':
      return s.direction === 'fwd'
        ? { title: 'Forward run', sub: 'KM1 closed · L1-L2-L3 · reverse path locked out by KM2 NC', tone: 'info', spin: true }
        : s.direction === 'rev'
          ? { title: 'Reverse run', sub: 'KM2 closed · L2-L1-L3 · forward path locked out by KM1 NC', tone: 'warn', spin: true }
          : { title: 'Motor stopped', sub: 'Press FWD or REV. The interlock blocks the opposite contactor.', tone: 'idle', spin: false };
    case 'limits':
      return s.motorOn
        ? { title: s.direction === 'fwd' ? 'Door opening' : 'Door closing', sub: `Position ${Math.round(ramp)}% · LS1 ${ramp >= 100 ? 'OPEN' : 'closed'} · LS2 ${ramp <= 0 ? 'OPEN' : 'closed'}`, tone: 'info', spin: true }
        : { title: `Door at ${Math.round(ramp)}%`, sub: ramp >= 100 ? 'LS1 is open. Forward is blocked; reverse is available.' : ramp <= 0 ? 'LS2 is open. Reverse is blocked; forward is available.' : 'Press FWD or REV. A limit switch stops the travel.', tone: ramp >= 100 || ramp <= 0 ? 'warn' : 'idle', spin: false };
    case 'star-delta':
      return s.stage === 'delta'
        ? { title: 'Delta run · 400 V', sub: 'KM1 + KM3 closed · 6.8 A line current · full torque', tone: 'ok', spin: true }
        : s.stage === 'star'
          ? { title: 'Star starting · 230 V', sub: `KM1 + KM2 closed · timer ${s.timerLeft.toFixed(1)} s to changeover`, tone: 'info', spin: true }
          : { title: 'Starter idle', sub: `Press START. KT changes STAR → DELTA after ${STAR_DELTA_SECONDS} s.`, tone: 'idle', spin: false };
    case 'dahlander':
      return s.motorOn
        ? s.speed === 'high'
          ? { title: 'High speed · 1500 RPM', sub: '2-pole parallel winding · KM2 closed · 6.8 A', tone: 'warn', spin: true }
          : { title: 'Low speed · 750 RPM', sub: '4-pole series winding · KM1 closed · 3.2 A', tone: 'info', spin: true }
        : { title: 'Two-speed motor stopped', sub: 'Pick LOW or HIGH. Both contactors are interlocked.', tone: 'idle', spin: false };
    case 'sequential':
      return s.secondMotorOn
        ? { title: 'M1 + M2 running', sub: 'M1 aux 13–14 is closed and M2 is sealed in.', tone: 'ok', spin: true }
        : s.motorOn
          ? { title: 'M1 running · M2 ready', sub: 'The M1 permissive contact is closed. Press START M2.', tone: 'info', spin: true }
          : { title: 'Both motors stopped', sub: 'M2 is blocked until M1 runs.', tone: 'idle', spin: false };
    case 'timed-sequential':
      return s.secondMotorOn
        ? { title: 'M1 + M2 running', sub: 'Timer finished. KM2 is now sealed in.', tone: 'ok', spin: true }
        : s.motorOn
          ? { title: 'M1 running · timer counting', sub: `KT has ${s.timerLeft.toFixed(1)} s left before M2 starts.`, tone: 'info', spin: true }
          : { title: 'Sequencer idle', sub: `Press START. M2 follows after ${SEQUENCE_DELAY_SECONDS} s.`, tone: 'idle', spin: false };
    case 'off-delay':
      return s.timerOn
        ? { title: 'Off-delay counting', sub: `STOP pressed. Fan keeps running for ${s.timerLeft.toFixed(1)} more seconds.`, tone: 'warn', spin: true }
        : s.motorOn
          ? { title: 'Fan running', sub: 'KM1 latched. Press STOP to start the off-delay timer.', tone: 'ok', spin: true }
          : { title: 'Fan stopped', sub: `Press START. OFF-DELAY = ${OFF_DELAY_SECONDS} s.`, tone: 'idle', spin: false };
    case 'cyclic':
      return s.autoOn
        ? { title: s.phase === 'run' ? 'Run phase' : 'Pause phase', sub: `${s.phase === 'run' ? 'Load ON' : 'Load OFF'} · ${s.timerLeft.toFixed(1)} s left in this phase · cycle ${s.cycleCount}`, tone: s.phase === 'run' ? 'ok' : 'warn', spin: s.phase === 'run' }
        : { title: 'Cycle stopped', sub: `Press START. RUN ${CYCLE_RUN_SECONDS} s / PAUSE ${CYCLE_PAUSE_SECONDS} s.`, tone: 'idle', spin: false };
    case 'traffic':
      return s.autoOn
        ? { title: s.trafficPhase === 0 ? 'RED phase' : s.trafficPhase === 1 ? 'GREEN phase' : 'YELLOW phase', sub: `${Math.ceil(s.trafficLeft)} s left · auto cycle of 60 s`, tone: s.trafficPhase === 0 ? 'bad' : s.trafficPhase === 1 ? 'ok' : 'warn', spin: false }
        : { title: 'Signals off', sub: 'Press START to begin the automatic sequence at RED.', tone: 'idle', spin: false };
    case 'tank':
      return { title: `${Math.round(s.level)}% water in tank`, sub: s.pumpOn ? 'Pump running · KM1 sealed in' : s.level >= TANK_HIGH ? 'Tank full · HIGH float opened the pump circuit' : 'Pump waiting for the LOW float at 25%', tone: s.pumpOn ? 'info' : 'idle', spin: s.pumpOn };
    case 'dc':
      return { title: s.powerOn ? 'DC board energised' : 'Battery disconnected', sub: s.powerOn ? `LED ${s.dcLed ? 'ON' : 'off'} · fan ${s.dcFan ? '2400 RPM' : 'off'} · motor ${s.dcMotor ? '1800 RPM' : 'off'}` : 'Close S0 to connect 24 V to the bus.', tone: s.powerOn ? 'info' : 'idle', spin: s.powerOn && s.dcMotor };
    case 'conveyor':
      return s.boxes >= BOX_TARGET
        ? { title: 'Batch complete · 47 boxes', sub: 'Counter C1 done bit opened Q0.0. Press RESET for a new batch.', tone: 'ok', spin: false }
        : s.autoOn
          ? { title: `Sorting boxes · ${s.boxes} / 47`, sub: 'Conveyor running. Diverter fires every fourth sensor pulse.', tone: 'info', spin: true }
          : { title: 'Conveyor stopped', sub: s.boxes > 0 ? 'Press START to continue the batch or RESET to clear C1.' : 'Press START to run the conveyor.', tone: 'idle', spin: false };
    case 'lift':
      return s.liftDir !== 'idle'
        ? { title: s.liftDir === 'up' ? 'Lift moving up' : 'Lift moving down', sub: `Heading to floor ${s.targetFloor} · load 320 kg · door closed`, tone: 'info', spin: true }
        : s.doorOpen
          ? { title: `Door open · floor ${s.floor}`, sub: `Auto-close in ${s.doorTimer.toFixed(1)} s · load 320 kg`, tone: 'warn', spin: false }
          : { title: `Lift parked at floor ${s.floor}`, sub: 'Press a floor call button to move the car.', tone: 'idle', spin: false };
    case 'plc-tank':
      return { title: `${s.level.toFixed(1)}% level · SP ${s.setpoint.toFixed(0)}%`, sub: s.pumpOn ? 'Pump Q0.0 ON · level rising toward SP + 4%' : s.autoOn ? 'Pump Q0.0 OFF · normal draw-off lowering the level' : 'Auto mode paused. Pump forced OFF.', tone: s.pumpOn ? 'info' : 'idle', spin: s.pumpOn };
    default:
      return s.estop
        ? { title: 'Emergency stop active', sub: 'Safety relay KA is open. All motion outputs are removed.', tone: 'bad', spin: false }
        : s.craneTarget != null
          ? { title: s.craneTarget === 100 ? 'Crane moving A → B' : 'Crane returning B → A', sub: `Bridge at ${Math.round(s.cranePos)}% · hoist ${s.hoist === 'down' ? 'LOWERING' : s.hoist === 'up' ? 'RAISING' : 'idle'} · load 500 kg`, tone: 'info', spin: true }
          : { title: `Crane parked at ${s.cranePos <= 1 ? 'A' : s.cranePos >= 99 ? 'B' : `${Math.round(s.cranePos)}%`}`, sub: 'Press MOVE TO B: the hoist lowers on the way. E-STOP stops all motion.', tone: 'idle', spin: false };
  }
}

/* ------------------------------- component -------------------------------- */

export function ControlPanel({ circuit, state: s, dispatch }: Props) {
  const id = circuit.id;
  const hero = heroFor(circuit, s);
  const tiles = statusItems(circuit, s);
  const hasOverload = id <= 9 || id === 17;
  const start = () => dispatch({ type: 'START' });
  const stop = () => dispatch({ type: 'STOP' });
  const reset = () => dispatch({ type: 'RESET' });
  const trip = () => dispatch({ type: 'TRIP_OVERLOAD' });
  const resetFault = () => dispatch({ type: 'RESET_FAULT' });
  const faultTone = hero.tone === 'bad' && id !== 14;

  let controls: ReactNode = null;
  let process: ReactNode = null;
  let extra: ReactNode = null;

  switch (id) {
    case 1:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="amber" icon={<Play size={17} />} onDown={() => dispatch({ type: 'JOG_DOWN' })} onUp={() => dispatch({ type: 'JOG_UP' })} disabled={s.fault} active={s.motorOn} sub="Hold to run">JOG</PanelButton>
          <PanelButton tone="slate" icon={<RotateCcw size={16} />} onClick={reset} sub="Clear state">Reset</PanelButton>
        </div>
      );
      break;
    case 2:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.motorOn} sub="Seals through 13–14">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Breaks the hold">STOP</PanelButton>
        </div>
      );
      break;
    case 3:
      controls = (
        <>
          <Selector label="Selector S1" value={s.mode} options={[{ value: 'jog', label: 'JOG' }, { value: 'run', label: 'RUN' }]} onChange={(v) => dispatch({ type: 'SELECT_MODE', mode: v as 'jog' | 'run' })} />
          <div className="control-grid cols-2">
            <PanelButton tone="amber" icon={<Play size={17} />} onDown={() => dispatch({ type: 'JOG_DOWN' })} onUp={() => dispatch({ type: 'JOG_UP' })} disabled={s.mode !== 'jog' || s.fault} active={s.motorOn && s.mode === 'jog'} sub="Momentary">JOG</PanelButton>
            <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.mode !== 'run' || s.fault || s.motorOn} sub="Latched run">START</PanelButton>
            <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Stop motor" wide>STOP</PanelButton>
          </div>
        </>
      );
      break;
    case 4:
      controls = (
        <div className="stations">
          {[1, 2].map((n) => (
            <div className="station" key={n}>
              <div className="station-head"><span>LOC {n}</span><small>{n === 1 ? 'Main panel' : 'Remote station'}</small></div>
              <div className="control-grid cols-2">
                <PanelButton tone="green" icon={<Play size={15} />} onClick={() => dispatch({ type: 'START_STATION', station: n as 1 | 2 })} disabled={s.fault || s.motorOn} sub="Start">START</PanelButton>
                <PanelButton tone="red" icon={<Square size={14} />} onClick={() => dispatch({ type: 'STOP_STATION', station: n as 1 | 2 })} disabled={!s.motorOn} sub="Stop">STOP</PanelButton>
              </div>
            </div>
          ))}
        </div>
      );
      break;
    case 5:
      controls = (
        <>
          <Selector label="Main switch Q1" value={s.powerOn ? 'on' : 'off'} options={[{ value: 'on', label: 'ON' }, { value: 'off', label: 'OFF' }]} onChange={(v) => { if ((v === 'on') !== s.powerOn) dispatch({ type: 'TOGGLE_POWER' }); }} />
          <div className="control-grid cols-2">
            <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={!s.powerOn || s.fault || s.motorOn} sub="Run + green lamp">START</PanelButton>
            <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Stop motor">STOP</PanelButton>
          </div>
        </>
      );
      break;
    case 6:
    case 7:
      controls = (
        <>
          <div className="control-grid cols-2">
            <PanelButton tone="blue" icon={<ArrowLeft size={17} />} onClick={() => dispatch({ type: 'START_FWD' })} disabled={s.fault || s.direction === 'fwd' || (id === 7 && s.position >= 100)} active={s.direction === 'fwd'} sub={id === 7 ? 'Opens to LS1' : 'L1-L2-L3'}>FWD</PanelButton>
            <PanelButton tone="amber" icon={<ArrowRight size={17} />} onClick={() => dispatch({ type: 'START_REV' })} disabled={s.fault || s.direction === 'rev' || (id === 7 && s.position <= 0)} active={s.direction === 'rev'} sub={id === 7 ? 'Closes to LS2' : 'L2-L1-L3'}>REV</PanelButton>
            <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Stop before reversing" wide>STOP</PanelButton>
          </div>
          {id === 7 && (
            <div className="inline-progress">
              <div className="meter-labels"><span>LS2 · door closed</span><span>LS1 · door open</span></div>
              <Bar value={s.position} max={100} tone={s.position >= 100 ? 'green' : s.motorOn ? 'blue' : 'teal'} />
              <div className="process-foot">Door travel {Math.round(s.position)}%. Stop the drive, then press the other direction from the limit.</div>
            </div>
          )}
        </>
      );
      break;
    case 8:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.stage !== 'idle'} sub="Starts in STAR">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={s.stage === 'idle'} sub="Trip all contactors">STOP</PanelButton>
        </div>
      );
      process = <StarDeltaVisual state={s} />;
      break;
    case 9:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="blue" icon={<ArrowDown size={17} />} onClick={() => dispatch({ type: 'LOW' })} disabled={s.fault} active={s.motorOn && s.speed === 'low'} sub="4P · 750 RPM">LOW</PanelButton>
          <PanelButton tone="amber" icon={<ArrowUp size={17} />} onClick={() => dispatch({ type: 'HIGH' })} disabled={s.fault} active={s.motorOn && s.speed === 'high'} sub="2P · 1500 RPM">HIGH</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Stop motor" wide>STOP</PanelButton>
        </div>
      );
      break;
    case 10:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.motorOn} sub="Start drive 1">START M1</PanelButton>
          <PanelButton tone="teal" icon={<Play size={17} />} onClick={() => dispatch({ type: 'START_M2' })} disabled={s.fault || !s.motorOn || s.secondMotorOn} sub={s.motorOn ? 'Permissive closed' : 'Needs M1 first'}>START M2</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn && !s.secondMotorOn} sub="Drops M1 and M2" wide>STOP</PanelButton>
        </div>
      );
      break;
    case 11:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.motorOn} sub={`M2 follows in ${SEQUENCE_DELAY_SECONDS} s`}>START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Resets timer and M2">STOP</PanelButton>
        </div>
      );
      process = (
        <div className="process-box">
          <div className="process-title"><span>M1 → Timer → M2</span><b>{s.secondMotorOn ? 'M2 ON' : s.motorOn ? 'TIMING' : 'IDLE'}</b></div>
          <div className="phase-row">
            <span className={`phase-chip ${s.motorOn ? 'on green' : ''}`}>M1 · {s.motorOn ? 'ON' : 'OFF'}</span>
            <span className={`phase-chip ${s.timerOn ? 'on amber' : s.timerDone ? 'on green' : ''}`}>KT · {s.timerOn ? `${s.timerLeft.toFixed(1)} s` : s.timerDone ? 'DONE' : 'READY'}</span>
            <span className={`phase-chip ${s.secondMotorOn ? 'on green' : ''}`}>M2 · {s.secondMotorOn ? 'ON' : 'OFF'}</span>
          </div>
          <TimerBar state={s} total={SEQUENCE_DELAY_SECONDS} label="On-delay KT" />
          <div className="process-foot">M2 cannot start before the timer finishes. STOP drops both motors.</div>
        </div>
      );
      break;
    case 12:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.motorOn} sub="Starts fan">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn || s.timerOn} active={s.timerOn} sub="Starts 8 s off-delay">STOP</PanelButton>
        </div>
      );
      process = (
        <div className="process-box">
          <div className="process-title"><span>Off-delay timer KT</span><b>{s.timerOn ? `${s.timerLeft.toFixed(1)} s` : s.motorOn ? 'FAN ON' : 'READY'}</b></div>
          <div className="phase-row">
            <span className={`phase-chip ${s.motorOn ? 'on green' : ''}`}>FAN · {s.motorOn ? 'RUNNING' : 'OFF'}</span>
            <span className={`phase-chip ${s.timerOn ? 'on amber' : ''}`}>KT · {s.timerOn ? 'TIMING' : 'IDLE'}</span>
          </div>
          <Bar value={s.timerOn ? OFF_DELAY_SECONDS - s.timerLeft : s.motorOn ? 0 : OFF_DELAY_SECONDS} max={OFF_DELAY_SECONDS} tone={s.timerOn ? 'amber' : 'teal'} left="Elapsed delay" right={`${OFF_DELAY_SECONDS} s`} />
          <div className="process-foot">STOP starts the timer. The fan keeps running until the bar is full.</div>
        </div>
      );
      break;
    case 13:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.autoOn} sub="4 s ON / 2 s OFF">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.autoOn} sub="Ends the cycle">STOP</PanelButton>
        </div>
      );
      process = (
        <div className="process-box">
          <div className="process-title"><span>Cyclic timer</span><b>{s.autoOn ? `${s.phase === 'run' ? 'RUN' : 'PAUSE'} · ${s.timerLeft.toFixed(1)} s` : 'STOPPED'}</b></div>
          <div className="phase-row">
            <span className={`phase-chip ${s.autoOn && s.phase === 'run' ? 'on green' : ''}`}>RUN · {CYCLE_RUN_SECONDS} s</span>
            <span className={`phase-chip ${s.autoOn && s.phase === 'pause' ? 'on amber' : ''}`}>PAUSE · {CYCLE_PAUSE_SECONDS} s</span>
            <span className="phase-chip">CYCLES · {s.cycleCount}</span>
          </div>
          <Bar value={s.autoOn ? (s.phase === 'run' ? CYCLE_RUN_SECONDS - s.timerLeft : CYCLE_PAUSE_SECONDS - s.timerLeft) : 0} max={s.phase === 'run' ? CYCLE_RUN_SECONDS : CYCLE_PAUSE_SECONDS} tone={s.phase === 'run' ? 'green' : 'amber'} left={s.phase === 'run' ? 'Run phase' : 'Pause phase'} right={`${s.timerLeft.toFixed(1)} s left`} />
          <div className="process-foot">The timer reloads itself. The load contactor follows the RUN phase only.</div>
        </div>
      );
      break;
    case 14:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.autoOn} sub="Auto sequence">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.autoOn} sub="All lamps off">STOP</PanelButton>
          <PanelButton tone="slate" icon={<ArrowRight size={16} />} onClick={() => dispatch({ type: 'NEXT_PHASE' })} disabled={!s.autoOn} sub="Skip one phase" wide>NEXT PHASE</PanelButton>
        </div>
      );
      process = <TrafficVisual state={s} />;
      break;
    case 15:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone={s.autoOn ? 'teal' : 'green'} icon={<Power size={16} />} onClick={s.autoOn ? undefined : start} disabled={s.autoOn} active={s.autoOn} sub={s.autoOn ? 'Float logic active' : 'Paused'}>{s.autoOn ? 'AUTO ON' : 'START AUTO'}</PanelButton>
          <PanelButton tone={s.drainOpen ? 'amber' : 'slate'} icon={<DoorOpen size={16} />} onClick={() => dispatch({ type: 'TOGGLE_DRAIN' })} active={s.drainOpen} sub={s.drainOpen ? 'Level falling' : 'Tank is sealed'}>DRAIN {s.drainOpen ? 'OPEN' : 'VALVE'}</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.autoOn} sub="Pause auto control" wide>STOP AUTO</PanelButton>
        </div>
      );
      process = <TankVisual state={s} />;
      break;
    case 16:
      controls = (
        <>
          <div className="switch-grid">
            <button type="button" className={`switch-tile wide ${s.powerOn ? 'on' : ''}`} onClick={() => dispatch({ type: 'TOGGLE_POWER' })}>
              <span className={`toggle ${s.powerOn ? 'on' : ''}`} /><span><b>S0 · MAIN</b><small>{s.powerOn ? '24 V connected' : 'Battery isolated'}</small></span>
            </button>
            {([
              ['dcLed', 'S1 · LED', s.dcLed, s.powerOn && s.dcLed],
              ['dcFan', 'S2 · FAN', s.dcFan, s.powerOn && s.dcFan],
              ['dcMotor', 'S3 · MOTOR', s.dcMotor, s.powerOn && s.dcMotor],
            ] as const).map(([key, label, on, live]) => (
              <button key={key} type="button" className={`switch-tile ${on ? 'on' : ''}`} onClick={() => dispatch({ type: 'TOGGLE_DC', key })}>
                <span className={`toggle ${on ? 'on' : ''}`} /><span><b>{label}</b><small>{live ? 'Load ON' : on && !s.powerOn ? 'Switch on · no supply' : 'Load OFF'}</small></span>
              </button>
            ))}
          </div>
        </>
      );
      break;
    case 17:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.fault || s.motorOn} sub="Uses run capacitor">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.motorOn} sub="Stop motor">STOP</PanelButton>
        </div>
      );
      break;
    case 18:
      controls = (
        <div className="control-grid cols-2">
          <PanelButton tone="green" icon={<Play size={17} />} onClick={start} disabled={s.autoOn || s.boxes >= BOX_TARGET} sub="Q0.0 conveyor">START</PanelButton>
          <PanelButton tone="red" icon={<Square size={15} />} onClick={stop} disabled={!s.autoOn} sub="Pause conveyor">STOP</PanelButton>
          <PanelButton tone="slate" icon={<RotateCcw size={16} />} onClick={reset} sub="Clear counter C1" wide>RESET BATCH</PanelButton>
        </div>
      );
      process = <ConveyorVisual state={s} />;
      break;
    case 19:
      controls = (
        <>
          <div className="floor-grid">
            {[1, 2, 3].map((f) => (
              <button key={f} type="button" className={`floor-btn ${s.targetFloor === f || (s.floor === f && s.doorOpen) ? 'on' : ''}`} onClick={() => dispatch({ type: 'CALL_FLOOR', floor: f })}>
                <b>{f}</b><small>CALL</small>
              </button>
            ))}
          </div>
          <div className="control-grid cols-2">
            <PanelButton tone="amber" icon={<DoorOpen size={16} />} onClick={() => dispatch({ type: 'TOGGLE_DOOR' })} disabled={s.targetFloor !== null} active={s.doorOpen} sub={s.doorOpen ? 'Press to close' : 'Opens for 3 s'}>DOOR {s.doorOpen ? 'OPEN' : 'OPEN'}</PanelButton>
            <PanelButton tone="slate" icon={<RotateCcw size={16} />} onClick={reset} sub="Park at floor 1">RESET</PanelButton>
          </div>
        </>
      );
      process = <LiftVisual state={s} />;
      break;
    case 20:
      controls = (
        <>
          <div className="setpoint-row">
            <div><span className="selector-label">Setpoint SP</span><b>{s.setpoint.toFixed(0)}%</b></div>
            <input type="range" min="60" max="90" step="1" value={s.setpoint} onChange={(e) => dispatch({ type: 'SET_SETPOINT', value: Number(e.target.value) })} aria-label="Tank level setpoint" />
            <div className="range-ends"><span>60%</span><span>90%</span></div>
          </div>
          <div className="control-grid cols-2">
            <PanelButton tone={s.autoOn ? 'teal' : 'green'} icon={<Power size={16} />} onClick={() => dispatch({ type: 'TOGGLE_AUTO' })} active={s.autoOn} sub={s.autoOn ? 'PID block enabled' : 'Paused'}>{s.autoOn ? 'AUTO ON' : 'AUTO OFF'}</PanelButton>
            <PanelButton tone={s.drainOpen ? 'amber' : 'slate'} icon={<DoorOpen size={16} />} onClick={() => dispatch({ type: 'TOGGLE_DRAIN' })} active={s.drainOpen} sub={s.drainOpen ? 'Extra draw-off' : 'Normal draw-off'}>DRAIN {s.drainOpen ? 'OPEN' : 'VALVE'}</PanelButton>
          </div>
          <div className="control-grid cols-1">
            <PanelButton tone="slate" icon={<RotateCcw size={16} />} onClick={reset} sub="Level 72% · SP 75% · pump ON">RESET PROCESS</PanelButton>
          </div>
        </>
      );
      process = <TankGraph state={s} />;
      break;
    case 21:
      controls = (
        <>
          <div className="control-grid cols-2">
            <PanelButton tone="teal" icon={<ArrowLeft size={17} />} onClick={() => dispatch({ type: 'CRANE', target: 0 })} disabled={s.estop || s.craneTarget === 0 || s.cranePos <= 0.01} active={s.craneTarget === 0} sub="Hoist raises">MOVE TO A</PanelButton>
            <PanelButton tone="amber" icon={<ArrowRight size={17} />} onClick={() => dispatch({ type: 'CRANE', target: 100 })} disabled={s.estop || s.craneTarget === 100 || s.cranePos >= 99.99} active={s.craneTarget === 100} sub="Hoist lowers">MOVE TO B</PanelButton>
          </div>
          <button type="button" className={`estop-btn ${s.estop ? 'latched' : ''}`} onClick={() => (s.estop ? dispatch({ type: 'ESTOP' }) : dispatch({ type: 'ESTOP' }))}>
            <span className="estop-cap"><TriangleAlert size={22} /></span>
            <span><b>{s.estop ? 'E-STOP LATCHED' : 'EMERGENCY STOP'}</b><small>{s.estop ? 'Safety relay KA open · outputs removed' : 'Press to stop all motion at once'}</small></span>
          </button>
          {s.estop && (
            <div className="control-grid cols-1">
              <PanelButton tone="green" icon={<RotateCcw size={16} />} onClick={() => dispatch({ type: 'RESET_ESTOP' })} sub="Release safety relay">RESET E-STOP</PanelButton>
            </div>
          )}
        </>
      );
      process = <CraneVisual state={s} />;
      break;
    default:
      controls = null;
  }

  if (hasOverload) {
    extra = (
      <div className="trip-row">
        <button type="button" className={`mini-btn ${s.fault ? 'danger' : ''}`} onClick={trip} disabled={s.fault}>
          <TriangleAlert size={13} /> {s.fault ? 'OVERLOAD TRIPPED' : 'TRIP OVERLOAD F1'}
        </button>
        <button type="button" className="mini-btn" onClick={resetFault} disabled={!s.fault}>
          <RotateCcw size={13} /> RESET F1
        </button>
      </div>
    );
  }

  return (
    <aside className="control-panel" aria-label="Operator controls and live status">
      <div className="panel-head">
        <div>
          <span className="eyebrow">Operator panel</span>
          <h2>Live controls</h2>
        </div>
        <span className={`live-pill ${faultTone ? 'live-bad' : ''}`}><i /> LIVE</span>
      </div>

      <div className={`status-hero hero-${hero.tone}`}>
        <div className={`rotor ${hero.spin ? 'spin' : ''}`} aria-hidden="true">
          <svg viewBox="0 0 56 56">
            <circle cx="28" cy="28" r="26" fill="rgba(13,23,36,.8)" stroke="currentColor" strokeOpacity="0.28" strokeWidth="1.5" />
            <circle cx="28" cy="28" r="21" fill="none" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="5 5" />
            <g className="rotor-blades">
              <path d="M28 28 C20 21 21 10 28 8 C35 10 36 21 28 28Z" fill="currentColor" opacity="0.9" />
              <path d="M28 28 C20 21 21 10 28 8 C35 10 36 21 28 28Z" fill="currentColor" opacity="0.9" transform="rotate(120 28 28)" />
              <path d="M28 28 C20 21 21 10 28 8 C35 10 36 21 28 28Z" fill="currentColor" opacity="0.9" transform="rotate(240 28 28)" />
            </g>
            <circle cx="28" cy="28" r="4.6" fill="#08111c" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </div>
        <div className="hero-copy">
          <span className="hero-kicker">{hero.tone === 'ok' ? 'RUNNING' : faultTone ? 'FAULT' : hero.tone === 'warn' ? 'ATTENTION' : hero.tone === 'info' || hero.tone === 'bad' ? 'ACTIVE' : 'STANDBY'}</span>
          <h3>{hero.title}</h3>
          <p>{hero.sub}</p>
        </div>
      </div>

      <div className="control-zone">
        <div className="zone-label"><Activity size={13} /> Controls</div>
        {controls}
        {extra}
      </div>

      {process && <div className="process-zone">{process}</div>}

      <div className="telemetry-grid">
        {tiles.map((t) => (
          <div className={`tile tile-${t.tone}`} key={t.label}>
            <span>{t.label}</span>
            <b>{t.value}</b>
          </div>
        ))}
      </div>

      <button type="button" className="reset-link" onClick={reset}>
        <RotateCcw size={14} /> Reset simulation
      </button>
    </aside>
  );
}

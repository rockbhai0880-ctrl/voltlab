import { useState, type ReactNode } from 'react';
import type { Circuit } from '../data/circuits';
import type { SimAction, SimState } from '../simulation/engine';
import { BOX_TARGET, TANK_HIGH, TANK_LOW } from '../simulation/engine';
import './real.css';

type Tone = 'green' | 'red' | 'amber' | 'slate' | 'blue' | 'yellow';

interface RealControl {
  key: string;
  label: string;
  sub?: string;
  tone: Tone;
  onDown?: () => void;
  onUp?: () => void;
  onClick?: () => void;
  disabled?: boolean;
}

function RealButton({ control }: { control: RealControl }) {
  const [held, setHeld] = useState(false);
  const hold = !!control.onDown && !!control.onUp;
  const release = () => {
    if (!held) return;
    setHeld(false);
    control.onUp?.();
  };
  return (
    <button
      type="button"
      className={`real-btn real-${control.tone} ${held ? 'is-down' : ''}`}
      disabled={control.disabled}
      onClick={hold ? undefined : control.onClick}
      onPointerDown={
        hold
          ? (e) => {
              if (control.disabled) return;
              e.preventDefault();
              try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* no capture */ }
              setHeld(true);
              control.onDown?.();
            }
          : undefined
      }
      onPointerUp={hold ? release : undefined}
      onPointerCancel={hold ? release : undefined}
      onLostPointerCapture={hold ? release : undefined}
      onKeyDown={
        hold
          ? (e) => {
              if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !control.disabled) {
                e.preventDefault();
                setHeld(true);
                control.onDown?.();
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
      <b>{control.label}</b>
      {control.sub && <small>{control.sub}</small>}
    </button>
  );
}

function controlsFor(circuit: Circuit, s: SimState, dispatch: (a: SimAction) => void): { controls: RealControl[]; selector?: ReactNode } {
  const id = circuit.id;
  const start = (sub?: string, disabled = false): RealControl => ({ key: 'start', label: 'START', sub, tone: 'green', onClick: () => dispatch({ type: 'START' }), disabled: disabled || s.fault || s.estop });
  const stop = (sub?: string, disabled = false): RealControl => ({ key: 'stop', label: 'STOP', sub, tone: 'red', onClick: () => dispatch({ type: 'STOP' }), disabled });
  const reset = (): RealControl => ({ key: 'reset', label: 'RESET', sub: 'Clear state', tone: 'slate', onClick: () => dispatch({ type: 'RESET' }) });
  const resetFault = (): RealControl => ({ key: 'resetf', label: 'RESET F1', sub: 'Overload relay', tone: 'blue', onClick: () => dispatch({ type: 'RESET_FAULT' }), disabled: !s.fault });

  switch (id) {
    case 1:
      return {
        controls: [
          { key: 'jog', label: 'JOG', sub: 'Hold to inch', tone: 'amber', onDown: () => dispatch({ type: 'JOG_DOWN' }), onUp: () => dispatch({ type: 'JOG_UP' }), disabled: s.fault },
          reset(),
        ],
      };
    case 2:
      return { controls: [start('Seals through 13–14', s.motorOn), stop('Break the hold', !s.motorOn), resetFault()] };
    case 3:
      return {
        selector: (
          <div className="real-selector" role="group" aria-label="Selector S1">
            <span>SELECTOR S1</span>
            <div>
              <button type="button" className={s.mode === 'jog' ? 'on' : ''} onClick={() => dispatch({ type: 'SELECT_MODE', mode: 'jog' })}>JOG</button>
              <button type="button" className={s.mode === 'run' ? 'on' : ''} onClick={() => dispatch({ type: 'SELECT_MODE', mode: 'run' })}>RUN</button>
            </div>
          </div>
        ),
        controls: [
          { key: 'jog', label: 'JOG', sub: 'Momentary', tone: 'amber', onDown: () => dispatch({ type: 'JOG_DOWN' }), onUp: () => dispatch({ type: 'JOG_UP' }), disabled: s.mode !== 'jog' || s.fault },
          start(s.mode === 'run' ? 'Latched run' : 'Select RUN first', s.mode !== 'run' || s.motorOn),
          stop('Stop motor', !s.motorOn),
        ],
      };
    case 4:
      return {
        controls: [
          { key: 's1', label: 'START · LOC 1', sub: 'Main panel', tone: 'green', onClick: () => dispatch({ type: 'START_STATION', station: 1 }), disabled: s.fault || s.motorOn },
          { key: 's2', label: 'START · LOC 2', sub: 'Remote station', tone: 'blue', onClick: () => dispatch({ type: 'START_STATION', station: 2 }), disabled: s.fault || s.motorOn },
          { key: 'st', label: 'STOP', sub: 'Either station', tone: 'red', onClick: () => dispatch({ type: 'STOP_STATION', station: 1 }), disabled: !s.motorOn },
          resetFault(),
        ],
      };
    case 5:
      return {
        controls: [
          { key: 'pwr', label: s.powerOn ? 'MAIN SWITCH · ON' : 'MAIN SWITCH · OFF', sub: 'Q1 isolator', tone: s.powerOn ? 'green' : 'slate', onClick: () => dispatch({ type: 'TOGGLE_POWER' }) },
          start('Motor + run lamp', !s.powerOn || s.motorOn),
          stop('Stop motor', !s.motorOn),
          resetFault(),
        ],
      };
    case 6:
      return {
        controls: [
          { key: 'fwd', label: 'FORWARD', sub: 'KM1', tone: 'green', onClick: () => dispatch({ type: 'START_FWD' }), disabled: s.fault || s.direction === 'rev' || s.direction === 'fwd' },
          { key: 'rev', label: 'REVERSE', sub: 'KM2', tone: 'amber', onClick: () => dispatch({ type: 'START_REV' }), disabled: s.fault || s.direction === 'fwd' || s.direction === 'rev' },
          stop('Stop motor', !s.motorOn),
          resetFault(),
        ],
      };
    case 7:
      return {
        controls: [
          { key: 'open', label: 'OPEN', sub: 'FWD · limit LS1', tone: 'green', onClick: () => dispatch({ type: 'START_FWD' }), disabled: s.fault || s.direction === 'rev' || s.position >= 100 },
          { key: 'close', label: 'CLOSE', sub: 'REV · limit LS2', tone: 'amber', onClick: () => dispatch({ type: 'START_REV' }), disabled: s.fault || s.direction === 'fwd' || s.position <= 0 },
          stop('Stop door', !s.motorOn),
          resetFault(),
        ],
      };
    case 8:
      return { controls: [start(s.stage === 'idle' ? 'Star → Delta' : s.stage === 'star' ? 'Star starting…' : 'Delta run', s.stage !== 'idle'), stop('Stop starter', !s.motorOn || s.stage === 'idle'), resetFault()] };
    case 9:
      return {
        controls: [
          { key: 'low', label: 'LOW SPEED', sub: 'KM1 · 4-pole · 750 rpm', tone: 'blue', onClick: () => dispatch({ type: 'LOW' }), disabled: s.fault },
          { key: 'high', label: 'HIGH SPEED', sub: 'KM2 · 2-pole · 1500 rpm', tone: 'amber', onClick: () => dispatch({ type: 'HIGH' }), disabled: s.fault },
          stop('Stop motor', !s.motorOn),
          resetFault(),
        ],
      };
    case 10:
      return {
        controls: [
          start('Start M1', s.motorOn),
          { key: 'm2', label: 'START M2', sub: 'Needs M1 running', tone: 'blue', onClick: () => dispatch({ type: 'START_M2' }), disabled: !s.motorOn || s.secondMotorOn || s.fault },
          stop('Both motors', !s.motorOn),
          resetFault(),
        ],
      };
    case 11:
    case 12:
      return { controls: [start(id === 11 ? 'M2 starts after 5 s' : 'Fan starts', id === 11 ? s.motorOn : s.motorOn && !s.timerOn), stop(id === 12 ? 'Starts 8 s off-delay' : 'Stop sequencer', id === 11 ? !s.motorOn : !s.motorOn && !s.timerOn), resetFault()] };
    case 13:
      return { controls: [start('4 s run / 2 s pause', s.autoOn), stop('Stop cycle', !s.autoOn)] };
    case 14:
      return {
        controls: [
          start('Auto 60 s cycle', s.autoOn),
          { key: 'next', label: 'NEXT PHASE', sub: 'Force next lamp', tone: 'amber', onClick: () => dispatch({ type: 'NEXT_PHASE' }), disabled: !s.autoOn },
          stop('All lamps off', !s.autoOn),
        ],
      };
    case 15:
      return {
        controls: [
          start('Start automatic pump', s.autoOn),
          { key: 'drain', label: s.drainOpen ? 'CLOSE DRAIN' : 'OPEN DRAIN', sub: 'Drain valve', tone: 'blue', onClick: () => dispatch({ type: 'TOGGLE_DRAIN' }) },
          stop('Stop pump', !s.autoOn),
          reset(),
        ],
      };
    case 16:
      return {
        controls: [
          { key: 's0', label: s.powerOn ? 'S0 · ON' : 'S0 · OFF', sub: 'Battery isolator', tone: s.powerOn ? 'green' : 'slate', onClick: () => dispatch({ type: 'TOGGLE_POWER' }) },
          { key: 'led', label: `S1 · LED ${s.dcLed ? 'ON' : 'OFF'}`, sub: '20 mA branch', tone: 'amber', onClick: () => dispatch({ type: 'TOGGLE_DC', key: 'dcLed' }), disabled: !s.powerOn },
          { key: 'fan', label: `S2 · FAN ${s.dcFan ? 'ON' : 'OFF'}`, sub: '2400 rpm', tone: 'blue', onClick: () => dispatch({ type: 'TOGGLE_DC', key: 'dcFan' }), disabled: !s.powerOn },
          { key: 'motor', label: `S3 · MOTOR ${s.dcMotor ? 'ON' : 'OFF'}`, sub: '1800 rpm', tone: 'green', onClick: () => dispatch({ type: 'TOGGLE_DC', key: 'dcMotor' }), disabled: !s.powerOn },
          reset(),
        ],
      };
    case 17:
      return { controls: [start('Capacitor start', s.motorOn), stop('Stop motor', !s.motorOn), resetFault()] };
    case 18:
      return {
        controls: [
          start('Run conveyor', s.autoOn || s.boxes >= BOX_TARGET),
          stop('Stop conveyor', !s.autoOn),
          { key: 'reset', label: 'RESET C1', sub: 'New 47-box batch', tone: 'slate', onClick: () => dispatch({ type: 'RESET' }) },
        ],
      };
    case 19:
      return {
        controls: [
          ...[1, 2, 3].map((f): RealControl => ({ key: `f${f}`, label: `FLOOR ${f}`, sub: s.floor === f ? 'Car here' : 'Call lift', tone: s.floor === f ? 'blue' : 'slate', onClick: () => dispatch({ type: 'CALL_FLOOR', floor: f }), disabled: s.estop || s.targetFloor === f })),
          { key: 'door', label: s.doorOpen ? 'HOLD DOOR' : 'OPEN DOOR', sub: 'Auto-closes in 3 s', tone: 'amber', onClick: () => dispatch({ type: 'TOGGLE_DOOR' }), disabled: s.targetFloor != null || s.estop },
          { key: 'estop', label: 'E-STOP', sub: 'Latch safety', tone: 'red', onClick: () => dispatch({ type: 'ESTOP' }), disabled: s.estop },
          { key: 'resete', label: 'RESET E-STOP', sub: 'Release safety', tone: 'slate', onClick: () => dispatch({ type: 'RESET_ESTOP' }), disabled: !s.estop },
        ],
      };
    case 20:
      return {
        controls: [
          { key: 'auto', label: s.autoOn ? 'AUTO · ON' : 'AUTO · OFF', sub: 'PLC mode', tone: s.autoOn ? 'green' : 'slate', onClick: () => dispatch({ type: 'TOGGLE_AUTO' }), disabled: s.estop },
          { key: 'sp-', label: 'SP −5%', sub: `Setpoint ${s.setpoint}%`, tone: 'blue', onClick: () => dispatch({ type: 'SET_SETPOINT', value: s.setpoint - 5 }), disabled: s.setpoint <= 55 },
          { key: 'sp+', label: 'SP +5%', sub: `Setpoint ${s.setpoint}%`, tone: 'amber', onClick: () => dispatch({ type: 'SET_SETPOINT', value: s.setpoint + 5 }), disabled: s.setpoint >= 92 },
          { key: 'drain', label: s.drainOpen ? 'CLOSE DRAIN' : 'OPEN DRAIN', sub: 'Draw-off valve', tone: 'slate', onClick: () => dispatch({ type: 'TOGGLE_DRAIN' }) },
        ],
      };
    default:
      return {
        controls: [
          { key: 'toa', label: 'MOVE TO A', sub: 'Bridge B → A', tone: 'slate', onClick: () => dispatch({ type: 'CRANE', target: 0 }), disabled: s.estop || s.cranePos <= 0.01 },
          { key: 'tob', label: 'MOVE TO B', sub: 'Bridge A → B', tone: 'green', onClick: () => dispatch({ type: 'CRANE', target: 100 }), disabled: s.estop || s.cranePos >= 99.99 },
          { key: 'estop', label: 'E-STOP', sub: 'Open safety relay', tone: 'red', onClick: () => dispatch({ type: 'ESTOP' }), disabled: s.estop },
          { key: 'resete', label: 'RESET E-STOP', sub: 'Safety relay KA', tone: 'blue', onClick: () => dispatch({ type: 'RESET_ESTOP' }), disabled: !s.estop },
        ],
      };
  }
}

function statusText(circuit: Circuit, s: SimState): { label: string; tone: 'ok' | 'idle' | 'warn' | 'bad' | 'info' } {
  const id = circuit.id;
  if (s.estop) return { label: 'E-STOP LATCHED', tone: 'bad' };
  if (s.fault && (id <= 9 || id === 17)) return { label: 'OVERLOAD TRIPPED', tone: 'bad' };
  switch (circuit.kind) {
    case 'jog':
    case 'dol':
    case 'jog-run':
    case 'two-places':
    case 'lamps':
    case 'single-phase':
      return s.motorOn ? { label: 'MOTOR RUNNING', tone: 'ok' } : { label: 'MOTOR STOPPED', tone: 'idle' };
    case 'reversing':
      return s.direction === 'fwd' ? { label: 'FORWARD RUN', tone: 'info' } : s.direction === 'rev' ? { label: 'REVERSE RUN', tone: 'warn' } : { label: 'MOTOR STOPPED', tone: 'idle' };
    case 'limits':
      return s.motorOn ? { label: s.direction === 'fwd' ? 'DOOR OPENING' : 'DOOR CLOSING', tone: 'info' } : { label: `DOOR ${Math.round(s.position)}%`, tone: 'idle' };
    case 'star-delta':
      return s.stage === 'star' ? { label: 'STAR STARTING', tone: 'info' } : s.stage === 'delta' ? { label: 'DELTA RUN', tone: 'ok' } : { label: 'STARTER IDLE', tone: 'idle' };
    case 'dahlander':
      return s.motorOn ? { label: s.speed === 'high' ? 'HIGH SPEED' : 'LOW SPEED', tone: s.speed === 'high' ? 'warn' : 'info' } : { label: 'MOTOR STOPPED', tone: 'idle' };
    case 'sequential':
    case 'timed-sequential':
      return s.secondMotorOn ? { label: 'M1 + M2 RUNNING', tone: 'ok' } : s.motorOn ? { label: 'M1 RUNNING', tone: 'info' } : { label: 'BOTH STOPPED', tone: 'idle' };
    case 'off-delay':
      return s.timerOn ? { label: 'OFF-DELAY COUNTING', tone: 'warn' } : s.motorOn ? { label: 'FAN RUNNING', tone: 'ok' } : { label: 'FAN STOPPED', tone: 'idle' };
    case 'cyclic':
      return s.autoOn ? { label: s.phase === 'run' ? 'CYCLE · RUN' : 'CYCLE · PAUSE', tone: s.phase === 'run' ? 'ok' : 'warn' } : { label: 'CYCLE STOPPED', tone: 'idle' };
    case 'traffic':
      return s.autoOn ? { label: s.trafficPhase === 0 ? 'RED PHASE' : s.trafficPhase === 1 ? 'GREEN PHASE' : 'YELLOW PHASE', tone: s.trafficPhase === 0 ? 'bad' : s.trafficPhase === 1 ? 'ok' : 'warn' } : { label: 'SIGNALS OFF', tone: 'idle' };
    case 'tank':
      return { label: s.pumpOn ? 'PUMP RUNNING' : 'PUMP STOPPED', tone: s.pumpOn ? 'info' : 'idle' };
    case 'dc':
      return s.powerOn ? { label: 'DC BUS LIVE', tone: 'info' } : { label: 'BATTERY OFF', tone: 'idle' };
    case 'conveyor':
      return s.boxes >= BOX_TARGET ? { label: 'BATCH COMPLETE', tone: 'ok' } : s.autoOn ? { label: 'CONVEYOR RUNNING', tone: 'info' } : { label: 'CONVEYOR STOPPED', tone: 'idle' };
    case 'lift':
      return s.liftDir !== 'idle' ? { label: s.liftDir === 'up' ? 'LIFT MOVING UP' : 'LIFT MOVING DOWN', tone: 'info' } : s.doorOpen ? { label: 'DOOR OPEN', tone: 'warn' } : { label: `LIFT AT FLOOR ${s.floor}`, tone: 'idle' };
    case 'plc-tank':
      return { label: s.pumpOn ? 'PUMP Q0.0 ON' : 'PUMP Q0.0 OFF', tone: s.pumpOn ? 'info' : 'idle' };
    default:
      return s.craneTarget != null ? { label: s.craneTarget === 100 ? 'CRANE A → B' : 'CRANE B → A', tone: 'info' } : { label: 'CRANE PARKED', tone: 'idle' };
  }
}

/* ------------------------------ device strip ------------------------------ */

function deviceRows(circuit: Circuit, s: SimState): { name: string; model: string; on: boolean; tripped?: boolean; tag?: string }[] {
  const id = circuit.id;
  if (id === 16) {
    return [
      { name: 'BATTERY', model: '24 V DC · 7 Ah', on: s.powerOn },
      { name: 'F1 · LED', model: 'Fuse 0.5 A', on: s.powerOn && s.dcLed },
      { name: 'F2 · FAN', model: 'Fuse 2 A', on: s.powerOn && s.dcFan },
      { name: 'F3 · MOTOR', model: 'Fuse 5 A', on: s.powerOn && s.dcMotor },
    ];
  }
  if (id === 14) {
    return [
      { name: 'Q1 · MCB', model: 'C10 · 230 V', on: s.autoOn, tripped: s.fault },
      { name: 'K1 · RED', model: 'Timer relay 30 s', on: s.autoOn && s.trafficPhase === 0 },
      { name: 'K2 · GREEN', model: 'Timer relay 25 s', on: s.autoOn && s.trafficPhase === 1 },
      { name: 'K3 · YELLOW', model: 'Timer relay 5 s', on: s.autoOn && s.trafficPhase === 2 },
    ];
  }
  if (id === 15) {
    return [
      { name: 'Q1 · MCB', model: 'C10 · 1P+N', on: true },
      { name: 'KM1 · PUMP', model: '9 A · 230 V coil', on: s.pumpOn, tag: s.pumpOn ? 'ENERGISED' : 'OPEN' },
      { name: 'F1 · OVERLOAD', model: '2.5–4 A · 95–96', on: true, tripped: false, tag: 'HEALTHY' },
    ];
  }
  const km1On = s.motorOn;
  const trip = s.fault && (id <= 9 || id === 17);
  const rows: { name: string; model: string; on: boolean; tripped?: boolean; tag?: string }[] = [
    { name: 'Q1 · MCB', model: 'C16 · 3P', on: !trip, tripped: trip, tag: trip ? 'TRIPPED' : 'ON' },
  ];
  if (id === 8) {
    rows.push(
      { name: 'KM1 · MAIN', model: '12 A · 3P', on: s.motorOn, tag: s.motorOn ? 'CLOSED' : 'OPEN' },
      { name: 'KM2 · STAR', model: '9 A · 3P', on: s.stage === 'star', tag: s.stage === 'star' ? 'CLOSED' : 'OPEN' },
      { name: 'KM3 · DELTA', model: '9 A · 3P', on: s.stage === 'delta', tag: s.stage === 'delta' ? 'CLOSED' : 'OPEN' },
      { name: 'KT · TIMER', model: '0–10 s · 230 V', on: s.timerOn, tag: s.timerOn ? `${s.timerLeft.toFixed(1)} s` : 'READY' },
    );
  } else if (id === 9) {
    rows.push(
      { name: 'KM1 · LOW', model: '12 A · 3P', on: s.motorOn && s.speed === 'low', tag: s.motorOn && s.speed === 'low' ? 'CLOSED' : 'OPEN' },
      { name: 'KM2 · HIGH', model: '12 A · 3P', on: s.motorOn && s.speed === 'high', tag: s.motorOn && s.speed === 'high' ? 'CLOSED' : 'OPEN' },
    );
  } else if (id === 6 || id === 7) {
    rows.push(
      { name: 'KM1 · FWD', model: '12 A · 3P', on: s.motorOn && s.direction === 'fwd', tag: s.motorOn && s.direction === 'fwd' ? 'CLOSED' : 'OPEN' },
      { name: 'KM2 · REV', model: '12 A · 3P', on: s.motorOn && s.direction === 'rev', tag: s.motorOn && s.direction === 'rev' ? 'CLOSED' : 'OPEN' },
    );
  } else if (id === 10 || id === 11) {
    rows.push(
      { name: 'KM1 · M1', model: '12 A · 3P', on: s.motorOn, tag: s.motorOn ? 'CLOSED' : 'OPEN' },
      { name: 'KM2 · M2', model: '12 A · 3P', on: s.secondMotorOn, tag: s.secondMotorOn ? 'CLOSED' : 'OPEN' },
    );
    if (id === 11) rows.push({ name: 'KT · TIMER', model: '0–10 s on-delay', on: s.timerOn, tag: s.timerOn ? `${s.timerLeft.toFixed(1)} s` : 'READY' });
    if (id === 10) rows.push({ name: 'F1 · OVERLOAD', model: '5.5–8 A · 95–96', on: !trip, tripped: trip, tag: trip ? 'TRIPPED' : 'HEALTHY' });
  } else if (id === 12 || id === 13) {
    rows.push(
      { name: 'KM1 · FAN', model: '12 A · 3P', on: s.motorOn, tag: s.motorOn ? 'CLOSED' : 'OPEN' },
      { name: 'KT · TIMER', model: id === 12 ? 'Off-delay 8 s' : 'Cycle 4 s / 2 s', on: s.timerOn || (id === 13 && s.autoOn), tag: s.timerLeft > 0 ? `${s.timerLeft.toFixed(1)} s` : s.autoOn ? 'ACTIVE' : 'READY' },
    );
  } else {
    rows.push({ name: 'KM1 · MOTOR', model: `${id === 17 ? '9' : '12'} A · 3P`, on: km1On, tag: trip ? 'OPEN' : km1On ? 'ENERGISED' : 'OPEN' });
    rows.push({ name: 'F1 · OVERLOAD', model: id === 17 ? '2.5–4 A' : '5.5–8 A · 95–96', on: !trip, tripped: trip, tag: trip ? 'TRIPPED' : 'HEALTHY' });
  }
  return rows;
}

function plcOutputs(id: number, s: SimState): boolean[] {
  switch (id) {
    case 18: return [s.autoOn && !s.estop, s.diverter && !s.estop];
    case 19: return [s.liftDir === 'up' && !s.estop, s.liftDir === 'down' && !s.estop, s.doorOpen && !s.estop];
    case 20: return [s.pumpOn && !s.estop, s.level >= s.setpoint + 4 && !s.estop];
    default: return [s.craneTarget === 100 && !s.estop, s.hoist === 'down' && !s.estop, s.craneTarget === 0 && !s.estop];
  }
}

function hmiLine(id: number, s: SimState): string {
  switch (id) {
    case 18: return `BOX ${String(s.boxes).padStart(2, '0')}/${BOX_TARGET} · DIVERTER ${s.diverter ? 'PULSE' : 'IDLE'}`;
    case 19: return `FLOOR ${s.floor} · ${s.liftDir === 'idle' ? 'STOPPED' : s.liftDir === 'up' ? 'MOVING UP' : 'MOVING DOWN'} · DOOR ${s.doorOpen ? `OPEN ${s.doorTimer.toFixed(1)}s` : 'CLOSED'} · 320 kg`;
    case 20: return `LEVEL ${s.level.toFixed(1)}% · SP ${s.setpoint.toFixed(0)}% · PUMP ${s.pumpOn ? 'ON' : 'OFF'}`;
    default: return `BRIDGE ${Math.round(s.cranePos)}% · HOIST ${s.hoist === 'down' ? 'LOWERING' : s.hoist === 'up' ? 'RAISING' : 'IDLE'} · LOAD 500 kg`;
  }
}

/* -------------------------------- machine -------------------------------- */

function Motor({ label, on, rpm, current, extra }: { label: string; on: boolean; rpm: number; current: number; extra?: string }) {
  return (
    <div className={`real-machine ${on ? 'on' : ''}`}>
      <div className="real-motor">
        <span className="real-motor-foot" />
        <div className="real-motor-body">
          <div className="real-motor-fan" style={{ animationPlayState: on ? 'running' : 'paused' }} />
          <span className="real-motor-hub" />
        </div>
        <i className={`real-led ${on ? 'on green' : ''}`} />
      </div>
      <div className="real-machine-info">
        <b>{label}</b>
        <span>{on ? `${Math.round(rpm)} rpm · ${current.toFixed(1)} A` : 'STOPPED · 0 rpm'}</span>
        {extra && <em>{extra}</em>}
      </div>
    </div>
  );
}

function RealMachine({ circuit, s }: { circuit: Circuit; s: SimState }) {
  const id = circuit.id;
  if (id === 14) {
    const active = s.autoOn ? s.trafficPhase : -1;
    return (
      <div className="real-machine real-traffic-wrap">
        <div className="real-traffic">
          {[{ i: 0, c: 'red', t: 'RED' }, { i: 1, c: 'amber', t: 'AMBER' }, { i: 2, c: 'green', t: 'GREEN' }].map((l) => (
            <div className="real-lamp-slot" key={l.c}>
              <span className={`real-lamp ${l.c} ${active === l.i ? 'on' : ''}`} />
              <small>{l.t}</small>
            </div>
          ))}
          <span className="real-visor" />
          <span className="real-pole" />
        </div>
        <div className="real-machine-info">
          <b>4-WAY TRAFFIC SIGNAL</b>
          <span>{s.autoOn ? `${Math.ceil(s.trafficLeft)} s left in phase` : 'All lamps off'}</span>
          <em>LED 230 V · red 30 s / green 25 s / amber 5 s</em>
        </div>
      </div>
    );
  }
  if (id === 15 || id === 20) {
    return (
      <div className="real-machine real-tank-wrap">
        <div className="real-tank">
          <div className="real-tank-water" style={{ height: `${Math.max(0, Math.min(100, s.level))}%` }} />
          <span className="real-tank-mark low" style={{ bottom: `${id === 20 ? s.setpoint : TANK_LOW}%` }}>{id === 20 ? `SP ${s.setpoint}%` : 'LOW 25%'}</span>
          {id === 15 && <span className="real-tank-mark high" style={{ bottom: `${TANK_HIGH}%` }}>HIGH 100%</span>}
          <b>{s.level.toFixed(1)}%</b>
        </div>
        <div className="real-machine-info">
          <b>WATER TANK + PUMP P1</b>
          <span>{s.pumpOn ? 'PUMP RUNNING' : 'PUMP STOPPED'} · drain {s.drainOpen ? 'OPEN' : 'CLOSED'}</span>
          <em>{id === 20 ? `PLC hysteresis SP ${s.setpoint}% to SP+4%` : 'Float switch control · 25% start / 100% stop'}</em>
        </div>
      </div>
    );
  }
  if (id === 16) {
    return (
      <div className="real-machine real-dc-wrap">
        <div className="real-dc-board">
          <div className={`real-dc-load led ${s.powerOn && s.dcLed ? 'on' : ''}`}><i /><span>LED</span><small>20 mA</small></div>
          <div className={`real-dc-load fan ${s.powerOn && s.dcFan ? 'on' : ''}`}><i className="real-dc-fan-icon" /><span>FAN</span><small>2400 rpm</small></div>
          <div className={`real-dc-load motor ${s.powerOn && s.dcMotor ? 'on' : ''}`}><i className="real-dc-motor-icon" /><span>MOTOR</span><small>1800 rpm</small></div>
        </div>
        <div className="real-machine-info">
          <b>24 V DC DISTRIBUTION BOARD</b>
          <span>{s.powerOn ? 'Battery connected · bus live' : 'Battery isolated by S0'}</span>
          <em>Three parallel branches · LED / fan / DC motor</em>
        </div>
      </div>
    );
  }
  if (id === 10 || id === 11) {
    return (
      <div className="real-machine real-two-motor">
        <Motor label="M1 · MAIN MOTOR" on={s.motorOn} rpm={s.motorOn ? 1440 : 0} current={s.motorOn ? 6.8 : 0} />
        <Motor label="M2 · SECOND MOTOR" on={s.secondMotorOn} rpm={s.secondMotorOn ? 1440 : 0} current={s.secondMotorOn ? 6.8 : 0} extra={id === 11 && s.timerOn ? `Starts in ${s.timerLeft.toFixed(1)} s` : id === 10 && !s.motorOn ? 'Blocked: M1 must run' : undefined} />
      </div>
    );
  }
  if (id === 18) {
    return (
      <div className="real-machine real-process">
        <div className="real-conveyor">
          <div className={`real-belt ${s.autoOn && !s.estop ? 'on' : ''}`} />
          <span className="real-box" style={{ left: `${s.diverter ? 82 : 38}%` }}>BOX</span>
          <span className="real-diverter" style={{ opacity: s.diverter ? 1 : 0.25 }}>↘</span>
          <div className="real-process-readout"><b>{s.boxes}</b><span>/ {BOX_TARGET} BOXES</span></div>
        </div>
        <div className="real-machine-info">
          <b>CONVEYOR + SORTING DIVERTER</b>
          <span>{s.autoOn ? 'Conveyor running' : s.boxes >= BOX_TARGET ? 'Batch complete' : 'Stopped'} · diverter {s.diverter ? 'PULSING' : 'idle'}</span>
          <em>Every 4th box is rejected · Q0.0 motor / Q0.1 solenoid</em>
        </div>
      </div>
    );
  }
  if (id === 19) {
    const pct = Math.max(0, Math.min(100, ((s.position - 1) / 2) * 100));
    return (
      <div className="real-machine real-process">
        <div className="real-shaft">
          <div className="real-shaft-rail" />
          <div className={`real-shaft-car ${s.doorOpen ? 'open' : ''}`} style={{ left: `${pct}%` }}><span>{s.doorOpen ? '◀ ▶' : '▐▌'}</span></div>
          {[1, 2, 3].map((f) => <span key={f} className={`real-shaft-floor ${s.floor === f ? 'on' : ''}`} style={{ left: `${((f - 1) / 2) * 100}%` }}>{f}F</span>)}
        </div>
        <div className="real-machine-info">
          <b>3-FLOOR LIFT · 320 kg</b>
          <span>{s.doorOpen ? `Door open · closes in ${s.doorTimer.toFixed(1)} s` : s.targetFloor != null ? `Travelling to floor ${s.targetFloor}` : `Parked at floor ${s.floor}`}</span>
          <em>Limit switches LS1–LS3 · door interlock active</em>
        </div>
      </div>
    );
  }
  if (id === 21) {
    return (
      <div className="real-machine real-process">
        <div className="real-crane">
          <div className="real-crane-track" />
          <div className="real-crane-trolley" style={{ left: `${Math.max(0, Math.min(100, s.cranePos))}%` }}>
            <span className="real-crane-rope" />
            <span className={`real-crane-load ${s.hoist === 'down' ? 'down' : ''}`}>500 kg</span>
          </div>
          <span className="real-crane-end left">A</span><span className="real-crane-end right">B</span>
        </div>
        <div className="real-machine-info">
          <b>OVERHEAD CRANE · 500 kg</b>
          <span>{s.estop ? 'E-STOP LATCHED · outputs removed' : s.craneTarget != null ? `Moving ${s.craneTarget === 100 ? 'A → B' : 'B → A'} · hoist ${s.hoist}` : `Parked at ${s.cranePos <= 1 ? 'A' : s.cranePos >= 99 ? 'B' : `${Math.round(s.cranePos)}%`}`}</span>
          <em>Limit switches LS-A / LS-B · safety relay KA</em>
        </div>
      </div>
    );
  }
  const isFan = id === 12 || id === 13;
  const running = s.motorOn;
  const label = isFan ? 'EXHAUST FAN M1' : id === 8 ? `M1 · STAR / DELTA MOTOR` : id === 9 ? 'M1 · DAHLANDER 2-SPEED' : id === 17 ? 'M1 · SINGLE-PHASE MOTOR' : 'M1 · 3~ INDUCTION MOTOR';
  let extra: string | undefined;
  if (id === 8) extra = s.stage === 'delta' ? 'Delta run · 415 V · full torque' : s.stage === 'star' ? `Star starting · timer ${s.timerLeft.toFixed(1)} s` : 'KT changes star → delta after 8 s';
  if (id === 9) extra = running ? (s.speed === 'high' ? '2-pole · 1500 rpm · 6.8 A' : '4-pole · 750 rpm · 3.2 A') : 'Low / high windings interlocked';
  if (id === 17) extra = '45 µF run capacitor · 1410 rpm · 68% output';
  if (id === 12 && s.timerOn) extra = `Off-delay timer: ${s.timerLeft.toFixed(1)} s left`;
  if (id === 13) extra = s.autoOn ? `${s.phase === 'run' ? 'RUN' : 'PAUSE'} phase · ${s.timerLeft.toFixed(1)} s left · cycle ${s.cycleCount}` : 'Run 4 s / pause 2 s';
  if (id === 7) extra = `Door position ${Math.round(s.position)}% · LS1/LS2 limit switches`;
  if (id === 6) extra = running ? (s.direction === 'fwd' ? 'Forward sequence L1-L2-L3 · reverse locked out' : 'Reverse sequence L2-L1-L3 · forward locked out') : 'KM1 / KM2 electrical interlock';
  if (id === 5) extra = s.motorOn ? 'Green run lamp lit · red stop lamp off' : 'Green lamp off · red lamp on';
  return <Motor label={label} on={running} rpm={running ? (id === 9 ? (s.speed === 'high' ? 1500 : 750) : id === 17 ? 1410 : 1440) : 0} current={running ? (id === 9 ? (s.speed === 'high' ? 6.8 : 3.2) : 6.8) : 0} extra={extra} />;
}

/* ---------------------------------- view ---------------------------------- */

export function RealView({ circuit, state, dispatch }: { circuit: Circuit; state: SimState; dispatch: (a: SimAction) => void }) {
  const s = state;
  const id = circuit.id;
  const isPlc = circuit.group === 'E';
  const status = statusText(circuit, s);
  const { controls, selector } = controlsFor(circuit, s, dispatch);
  const devices = deviceRows(circuit, s);
  const outputs = plcOutputs(id, s);
  const outLabels = id === 18 ? ['Q0.0', 'Q0.1'] : id === 19 ? ['Q0.0', 'Q0.1', 'Q0.2'] : id === 20 ? ['Q0.0', 'Q0.1'] : ['Q0.0', 'Q0.1', 'Q0.2'];

  return (
    <div className={`real-wrap real-${circuit.group}`}>
      <div className="real-board">
        <div className="real-board-head">
          <div>
            <span className="real-kicker">REAL EQUIPMENT PANEL · {isPlc ? 'PLC TRAINER' : 'INDUSTRIAL CONTROL PANEL'}</span>
            <b>{circuit.code} · {circuit.title}</b>
          </div>
          <span className={`real-pill ${status.tone}`}><i />{status.label}</span>
        </div>

        <div className="real-cabinet">
          <div className="real-rail">
            {isPlc ? (
              <div className="real-plc-row">
                <div className="real-plc">
                  <div className="real-plc-top"><i /><i /><i /><span>SIEMENS</span></div>
                  <b>SIMATIC S7-1200</b>
                  <small>CPU 1214C · DC/DC/DC</small>
                  <div className="real-plc-leds">{['RUN', 'STOP', 'ERR', 'MAINT'].map((l, i) => <span key={l} className={i === 0 && !s.estop ? 'on' : i === 1 && s.estop ? 'on bad' : ''}>{l}</span>)}</div>
                </div>
                <div className="real-plc-io">
                  <span className="real-io-title">DIGITAL OUTPUTS · 24 V DC</span>
                  {outLabels.map((l, i) => <span key={l} className={`real-io-led ${outputs[i] ? 'on' : ''}`}><i />{l}</span>)}
                </div>
                <div className="real-hmi">
                  <span>HMI · PROCESS</span>
                  <b>{hmiLine(id, s)}</b>
                </div>
              </div>
            ) : (
              devices.map((d) => (
                <div key={d.name} className={`real-device ${d.tripped ? 'tripped' : ''} ${d.on ? 'energised' : ''}`}>
                  <div className="real-device-top"><i className={`real-led ${d.on && !d.tripped ? 'on green' : d.tripped ? 'on red' : ''}`} /><span>{d.model}</span></div>
                  <b>{d.name}</b>
                  <div className="real-device-window">
                    <i /><i /><i />
                  </div>
                  <div className="real-device-foot">
                    <span className={`real-state ${d.tripped ? 'bad' : d.on ? 'ok' : ''}`}>{d.tag ?? (d.tripped ? 'TRIPPED' : d.on ? 'ON' : 'OFF')}</span>
                    <span className="real-screw" />
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="real-cabinet-cable" />
          <div className="real-load-bay">
            <RealMachine circuit={circuit} s={s} />
            {circuit.kind === 'traffic' && (
              <div className="real-lamp-strip"><span>L1</span><span>L2</span><span>L3</span></div>
            )}
          </div>
        </div>

        {(id === 14) && (
          <div className="real-warning">
            <span>⚠</span>
            <p>Real traffic signals use a conflict monitor. This panel runs a 60 s automatic sequence. Press NEXT PHASE to test each lamp.</p>
          </div>
        )}
        {id >= 18 && (
          <div className="real-warning plc">
            <span>i</span>
            <p>{hmiLine(id, s)}. Inputs are read by the PLC every scan; outputs Q0.0+ drive the contactors and solenoids on the right-hand rail.</p>
          </div>
        )}
        {id === 16 && (
          <div className="real-warning">
            <span>i</span>
            <p>DC board: 24 V battery, three fused branches. S0 = main isolator, S1 = LED, S2 = fan, S3 = small DC motor.</p>
          </div>
        )}
      </div>

      <div className="real-station">
        <div className="real-station-head">
          <span className="real-kicker">OPERATOR STATION</span>
          {selector}
        </div>
        <div className={`real-controls ${controls.length > 4 ? 'many' : ''}`}>
          {controls.map((c) => <RealButton key={c.key} control={c} />)}
        </div>
        <p className="real-hint">These are the real panel push buttons. Hold JOG buttons down. START pulses a momentary contact and the contactor seals itself in. {circuit.watch[0]}</p>
      </div>
    </div>
  );
}

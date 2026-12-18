import { useEffect, useReducer, useRef } from 'react';

export const STAR_DELTA_SECONDS = 8;
export const SEQUENCE_DELAY_SECONDS = 5;
export const OFF_DELAY_SECONDS = 8;
export const CYCLE_RUN_SECONDS = 4;
export const CYCLE_PAUSE_SECONDS = 2;
export const TRAFFIC_RED_SECONDS = 30;
export const TRAFFIC_GREEN_SECONDS = 25;
export const TRAFFIC_YELLOW_SECONDS = 5;
export const TANK_LOW = 25;
export const TANK_HIGH = 100;
export const BOX_TARGET = 47;

export type Direction = 'fwd' | 'rev' | 'none';
export type CyclePhase = 'idle' | 'run' | 'pause';
export type HoistState = 'idle' | 'up' | 'down';

export interface SimState {
  motorOn: boolean;
  secondMotorOn: boolean;
  direction: Direction;
  mode: 'jog' | 'run';
  speed: 'low' | 'high';
  stage: 'idle' | 'star' | 'delta';
  timerOn: boolean;
  timerLeft: number;
  timerTotal: number;
  timerDone: boolean;
  phase: CyclePhase;
  autoOn: boolean;
  pumpOn: boolean;
  level: number;
  setpoint: number;
  boxes: number;
  diverter: boolean;
  diverterLeft: number;
  cycleLeft: number;
  floor: number;
  position: number;
  targetFloor: number | null;
  doorOpen: boolean;
  doorTimer: number;
  liftDir: 'idle' | 'up' | 'down';
  cranePos: number;
  craneTarget: number | null;
  hoist: HoistState;
  fault: boolean;
  powerOn: boolean;
  dcLed: boolean;
  dcFan: boolean;
  dcMotor: boolean;
  drainOpen: boolean;
  estop: boolean;
  trafficPhase: 0 | 1 | 2;
  trafficLeft: number;
  cycleCount: number;
  graph: number[];
  graphClock: number;
}

export type SimAction =
  | { type: 'TICK'; dt: number }
  | { type: 'RESET' }
  | { type: 'START' }
  | { type: 'STOP' }
  | { type: 'JOG_DOWN' }
  | { type: 'JOG_UP' }
  | { type: 'SELECT_MODE'; mode: 'jog' | 'run' }
  | { type: 'START_STATION'; station: 1 | 2 }
  | { type: 'STOP_STATION'; station: 1 | 2 }
  | { type: 'START_FWD' }
  | { type: 'START_REV' }
  | { type: 'START_M2' }
  | { type: 'LOW' }
  | { type: 'HIGH' }
  | { type: 'TOGGLE_POWER' }
  | { type: 'TOGGLE_DC'; key: 'dcLed' | 'dcFan' | 'dcMotor' }
  | { type: 'TRIP_OVERLOAD' }
  | { type: 'RESET_FAULT' }
  | { type: 'NEXT_PHASE' }
  | { type: 'TOGGLE_DRAIN' }
  | { type: 'CALL_FLOOR'; floor: number }
  | { type: 'TOGGLE_DOOR' }
  | { type: 'CRANE'; target: 0 | 100 }
  | { type: 'ESTOP' }
  | { type: 'RESET_ESTOP' }
  | { type: 'TOGGLE_AUTO' }
  | { type: 'SET_SETPOINT'; value: number };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const round1 = (v: number) => Math.round(v * 10) / 10;

export function initialState(id: number): SimState {
  const base: SimState = {
    motorOn: false,
    secondMotorOn: false,
    direction: 'none',
    mode: 'run',
    speed: 'low',
    stage: 'idle',
    timerOn: false,
    timerLeft: 0,
    timerTotal: 0,
    timerDone: false,
    phase: 'idle',
    autoOn: false,
    pumpOn: false,
    level: 45,
    setpoint: 75,
    boxes: 0,
    diverter: false,
    diverterLeft: 0,
    cycleLeft: 0,
    floor: 1,
    position: 0,
    targetFloor: null,
    doorOpen: false,
    doorTimer: 0,
    liftDir: 'idle',
    cranePos: 0,
    craneTarget: null,
    hoist: 'idle',
    fault: false,
    powerOn: true,
    dcLed: false,
    dcFan: false,
    dcMotor: false,
    drainOpen: false,
    estop: false,
    trafficPhase: 0,
    trafficLeft: TRAFFIC_RED_SECONDS,
    cycleCount: 0,
    graph: [],
    graphClock: 0,
  };

  switch (id) {
    case 15:
      return { ...base, autoOn: true, level: 45, pumpOn: false };
    case 19:
      return { ...base, floor: 1, position: 1 };
    case 20:
      return { ...base, autoOn: true, level: 72, setpoint: 75, pumpOn: true, graph: [72, 72, 72, 72] };
    default:
      return base;
  }
}

function stopAll(s: SimState): SimState {
  return {
    ...s,
    motorOn: false,
    secondMotorOn: false,
    direction: 'none',
    stage: 'idle',
    timerOn: false,
    timerLeft: 0,
    timerDone: false,
    phase: 'idle',
    autoOn: false,
    pumpOn: false,
    diverter: false,
    diverterLeft: 0,
    cycleLeft: 0,
    targetFloor: null,
    liftDir: 'idle',
    craneTarget: null,
    hoist: 'idle',
  };
}

function tick(id: number, s: SimState, dtIn: number): SimState {
  const dt = Math.min(0.25, Math.max(0, dtIn));

  switch (id) {
    case 7: {
      if (!s.motorOn || s.direction === 'none') return s;
      const step = dt * 42;
      const pos = clamp(s.position + (s.direction === 'fwd' ? step : -step), 0, 100);
      if (s.direction === 'fwd' && pos >= 100) {
        return { ...s, position: 100, motorOn: false, direction: 'none', fault: false };
      }
      if (s.direction === 'rev' && pos <= 0) {
        return { ...s, position: 0, motorOn: false, direction: 'none', fault: false };
      }
      return { ...s, position: pos };
    }

    case 8: {
      if (!s.timerOn) return s;
      const left = s.timerLeft - dt;
      if (left <= 0) {
        return { ...s, timerLeft: 0, timerOn: false, timerDone: true, stage: 'delta' };
      }
      return { ...s, timerLeft: left };
    }

    case 11: {
      if (!s.timerOn) return s;
      const left = s.timerLeft - dt;
      if (left <= 0) {
        return { ...s, timerLeft: 0, timerOn: false, timerDone: true, secondMotorOn: true };
      }
      return { ...s, timerLeft: left };
    }

    case 12: {
      if (!s.timerOn) return s;
      const left = s.timerLeft - dt;
      if (left <= 0) {
        return { ...s, timerLeft: 0, timerOn: false, timerDone: true, motorOn: false };
      }
      return { ...s, timerLeft: left };
    }

    case 13: {
      if (!s.autoOn) return s;
      const left = s.timerLeft - dt;
      if (left <= 0) {
        if (s.phase === 'run') {
          return {
            ...s,
            phase: 'pause',
            timerLeft: CYCLE_PAUSE_SECONDS,
            timerTotal: CYCLE_PAUSE_SECONDS,
            motorOn: false,
          };
        }
        return {
          ...s,
          phase: 'run',
          timerLeft: CYCLE_RUN_SECONDS,
          timerTotal: CYCLE_RUN_SECONDS,
          motorOn: true,
          cycleCount: s.cycleCount + 1,
        };
      }
      return { ...s, timerLeft: left };
    }

    case 14: {
      if (!s.autoOn || s.estop) return s;
      let left = s.trafficLeft - dt;
      let phase = s.trafficPhase;
      if (left <= 0) {
        phase = ((phase + 1) % 3) as 0 | 1 | 2;
        left = phase === 0 ? TRAFFIC_RED_SECONDS : phase === 1 ? TRAFFIC_GREEN_SECONDS : TRAFFIC_YELLOW_SECONDS;
      }
      return { ...s, trafficLeft: left, trafficPhase: phase };
    }

    case 15: {
      if (!s.autoOn) return s;
      let pumpOn = s.pumpOn;
      let level = s.level;
      if (!pumpOn && level <= TANK_LOW) pumpOn = true;
      if (pumpOn && level >= TANK_HIGH) pumpOn = false;
      const rate = (pumpOn ? 13 : 0) - (s.drainOpen ? 20 : 0);
      level = clamp(level + rate * dt, 0, 100);
      if (pumpOn && level >= TANK_HIGH) pumpOn = false;
      return { ...s, pumpOn, level };
    }

    case 18: {
      if (!s.autoOn || s.estop) return s;
      let boxes = s.boxes;
      let cycleLeft = s.cycleLeft - dt;
      let diverterLeft = Math.max(0, s.diverterLeft - dt);
      let autoOn: boolean = s.autoOn;
      if (cycleLeft <= 0 && boxes < BOX_TARGET) {
        boxes += 1;
        cycleLeft = 0.7;
        if (boxes % 4 === 0) diverterLeft = 0.42;
        if (boxes >= BOX_TARGET) autoOn = false;
      }
      return {
        ...s,
        boxes,
        cycleLeft: autoOn ? cycleLeft : 0,
        diverterLeft,
        diverter: diverterLeft > 0,
        autoOn,
      };
    }

    case 19: {
      if (s.estop) return s;
      if (s.targetFloor != null) {
        const target = s.targetFloor;
        const step = dt * 0.85;
        const next = s.position + Math.sign(target - s.position) * step;
        const arrived = Math.abs(target - next) < step;
        if (arrived) {
          return {
            ...s,
            position: target,
            floor: target,
            targetFloor: null,
            liftDir: 'idle',
            doorOpen: true,
            doorTimer: 3,
          };
        }
        return { ...s, position: next };
      }
      if (s.doorOpen) {
        const left = s.doorTimer - dt;
        if (left <= 0) return { ...s, doorOpen: false, doorTimer: 0 };
        return { ...s, doorTimer: left };
      }
      return s;
    }

    case 20: {
      if (!s.autoOn || s.estop) return s;
      let pumpOn = s.pumpOn;
      let level = s.level;
      if (pumpOn && level >= s.setpoint + 4) pumpOn = false;
      if (!pumpOn && level <= s.setpoint + 0.15) pumpOn = true;
      const rate = -3.0 + (pumpOn ? 7.2 : 0) - (s.drainOpen ? 9 : 0);
      level = clamp(level + rate * dt, 0, 100);
      if (pumpOn && level >= s.setpoint + 4) pumpOn = false;
      if (!pumpOn && level <= s.setpoint) pumpOn = true;

      const graphClock = s.graphClock + dt;
      let graph = s.graph;
      let nextClock = graphClock;
      if (graphClock >= 0.25) {
        graph = [...s.graph, round1(level)].slice(-52);
        nextClock = 0;
      }
      return { ...s, pumpOn, level, graph, graphClock: nextClock };
    }

    case 21: {
      if (s.estop || s.craneTarget == null) return s;
      const target = s.craneTarget;
      const step = dt * 32;
      const next = s.cranePos + Math.sign(target - s.cranePos) * step;
      if (Math.abs(target - next) < step || next <= 0 || next >= 100) {
        return { ...s, cranePos: target, craneTarget: null, hoist: 'idle' };
      }
      return { ...s, cranePos: next };
    }

    default:
      return s;
  }
}

export function simReducer(id: number, s: SimState, a: SimAction): SimState {
  switch (a.type) {
    case 'TICK':
      return tick(id, s, a.dt);

    case 'RESET':
      return initialState(id);

    case 'START': {
      if (s.fault || s.estop) return s;
      switch (id) {
        case 2:
        case 17:
          return { ...s, motorOn: true, direction: 'fwd' };
        case 3:
          return s.mode === 'run' ? { ...s, motorOn: true, direction: 'fwd' } : s;
        case 5:
          return s.powerOn ? { ...s, motorOn: true, direction: 'fwd' } : s;
        case 8:
          if (s.stage !== 'idle') return s;
          return {
            ...s,
            motorOn: true,
            direction: 'fwd',
            stage: 'star',
            timerOn: true,
            timerLeft: STAR_DELTA_SECONDS,
            timerTotal: STAR_DELTA_SECONDS,
            timerDone: false,
          };
        case 9:
          return { ...s, motorOn: true, speed: 'low', direction: 'fwd' };
        case 10:
          return { ...s, motorOn: true, direction: 'fwd' };
        case 11:
          if (s.motorOn) return s;
          return {
            ...s,
            motorOn: true,
            secondMotorOn: false,
            direction: 'fwd',
            timerOn: true,
            timerLeft: SEQUENCE_DELAY_SECONDS,
            timerTotal: SEQUENCE_DELAY_SECONDS,
            timerDone: false,
          };
        case 12:
          return { ...s, motorOn: true, timerOn: false, timerLeft: 0, timerDone: false, direction: 'fwd' };
        case 13:
          return {
            ...s,
            autoOn: true,
            phase: 'run',
            motorOn: true,
            timerLeft: CYCLE_RUN_SECONDS,
            timerTotal: CYCLE_RUN_SECONDS,
            timerDone: false,
            cycleCount: s.cycleCount + 1,
          };
        case 14:
          return { ...s, autoOn: true };
        case 15:
          return { ...s, autoOn: true };
        case 18:
          if (s.boxes >= BOX_TARGET) return s;
          return { ...s, autoOn: true, cycleLeft: s.cycleLeft > 0 ? s.cycleLeft : 0.45 };
        case 20:
          return {
            ...s,
            autoOn: true,
            pumpOn: s.level <= s.setpoint + 0.2 ? true : s.pumpOn,
          };
        default:
          return s;
      }
    }

    case 'STOP': {
      switch (id) {
        case 2:
        case 3:
        case 5:
          return { ...s, motorOn: false };
        case 6:
        case 7:
          return { ...s, motorOn: false, direction: 'none' };
        case 8:
          return { ...s, motorOn: false, direction: 'none', stage: 'idle', timerOn: false, timerLeft: 0, timerDone: false };
        case 9:
          return { ...s, motorOn: false, direction: 'none' };
        case 10:
          return { ...s, motorOn: false, secondMotorOn: false };
        case 11:
          return {
            ...s,
            motorOn: false,
            secondMotorOn: false,
            timerOn: false,
            timerLeft: 0,
            timerDone: false,
          };
        case 12:
          if (!s.motorOn || s.timerOn) return s;
          return {
            ...s,
            timerOn: true,
            timerLeft: OFF_DELAY_SECONDS,
            timerTotal: OFF_DELAY_SECONDS,
            timerDone: false,
          };
        case 13:
          return { ...stopAll(s), timerTotal: 0 };
        case 14:
          return { ...s, autoOn: false, trafficPhase: 0, trafficLeft: TRAFFIC_RED_SECONDS };
        case 15:
          return { ...s, autoOn: false, pumpOn: false };
        case 18:
          return { ...s, autoOn: false, diverter: false, diverterLeft: 0 };
        case 20:
          return { ...s, autoOn: false, pumpOn: false };
        default:
          return s;
      }
    }

    case 'JOG_DOWN': {
      if (id === 1) return s.fault ? s : { ...s, motorOn: true, direction: 'fwd' };
      if (id === 3) {
        return s.mode === 'jog' && !s.fault ? { ...s, motorOn: true, direction: 'fwd' } : s;
      }
      return s;
    }

    case 'JOG_UP': {
      if (id === 1) return { ...s, motorOn: false };
      if (id === 3) return s.mode === 'jog' ? { ...s, motorOn: false } : s;
      return s;
    }

    case 'SELECT_MODE': {
      if (id !== 3 || s.mode === a.mode) return s;
      return { ...s, mode: a.mode, motorOn: false };
    }

    case 'START_STATION':
      if (id !== 4 || s.fault) return s;
      return { ...s, motorOn: true, direction: 'fwd' };

    case 'STOP_STATION':
      if (id !== 4) return s;
      return { ...s, motorOn: false };

    case 'START_FWD': {
      if (s.fault) return s;
      if (id === 6) {
        if (s.direction === 'rev') return s;
        return { ...s, motorOn: true, direction: 'fwd' };
      }
      if (id === 7) {
        if (s.direction === 'rev' || s.position >= 100) return s;
        return { ...s, motorOn: true, direction: 'fwd' };
      }
      return s;
    }

    case 'START_REV': {
      if (s.fault) return s;
      if (id === 6) {
        if (s.direction === 'fwd') return s;
        return { ...s, motorOn: true, direction: 'rev' };
      }
      if (id === 7) {
        if (s.direction === 'fwd' || s.position <= 0) return s;
        return { ...s, motorOn: true, direction: 'rev' };
      }
      return s;
    }

    case 'START_M2':
      if (id !== 10 || !s.motorOn || s.secondMotorOn || s.fault) return s;
      return { ...s, secondMotorOn: true };

    case 'LOW':
      if (id !== 9 || s.fault) return s;
      return { ...s, motorOn: true, speed: 'low', direction: 'fwd' };

    case 'HIGH':
      if (id !== 9 || s.fault) return s;
      return { ...s, motorOn: true, speed: 'high', direction: 'fwd' };

    case 'TOGGLE_POWER': {
      if (id === 5) {
        return { ...s, powerOn: !s.powerOn, motorOn: s.powerOn ? false : s.motorOn };
      }
      if (id === 16) {
        return { ...s, powerOn: !s.powerOn };
      }
      return s;
    }

    case 'TOGGLE_DC': {
      if (id !== 16) return s;
      return { ...s, [a.key]: !s[a.key] };
    }

    case 'TRIP_OVERLOAD': {
      if (!((id >= 1 && id <= 9) || id === 17)) return s;
      return {
        ...stopAll(s),
        fault: true,
        timerTotal: 0,
        speed: 'low',
      };
    }

    case 'RESET_FAULT':
      return s.fault ? { ...s, fault: false } : s;

    case 'NEXT_PHASE': {
      if (id !== 14 || !s.autoOn) return s;
      const phase = ((s.trafficPhase + 1) % 3) as 0 | 1 | 2;
      return {
        ...s,
        trafficPhase: phase,
        trafficLeft: phase === 0 ? TRAFFIC_RED_SECONDS : phase === 1 ? TRAFFIC_GREEN_SECONDS : TRAFFIC_YELLOW_SECONDS,
      };
    }

    case 'TOGGLE_DRAIN':
      if (id !== 15 && id !== 20) return s;
      return { ...s, drainOpen: !s.drainOpen };

    case 'CALL_FLOOR': {
      if (id !== 19 || s.estop) return s;
      if (s.targetFloor === a.floor) return s;
      if (s.targetFloor == null && s.floor === a.floor) {
        return { ...s, doorOpen: true, doorTimer: 3 };
      }
      return {
        ...s,
        targetFloor: a.floor,
        liftDir: a.floor > s.position ? 'up' : 'down',
        doorOpen: false,
        doorTimer: 0,
      };
    }

    case 'TOGGLE_DOOR': {
      if (id !== 19 || s.targetFloor != null) return s;
      if (s.doorOpen) return { ...s, doorOpen: false, doorTimer: 0 };
      return { ...s, doorOpen: true, doorTimer: 3 };
    }

    case 'CRANE': {
      if (id !== 21 || s.estop) return s;
      if (Math.abs(s.cranePos - a.target) < 0.01) {
        return { ...s, craneTarget: null, hoist: 'idle' };
      }
      return {
        ...s,
        craneTarget: a.target,
        hoist: a.target === 100 ? 'down' : 'up',
      };
    }

    case 'ESTOP':
      if (id !== 21 && id !== 19) return s;
      return {
        ...s,
        estop: true,
        autoOn: false,
        motorOn: false,
        pumpOn: false,
        craneTarget: null,
        hoist: 'idle',
        targetFloor: null,
        liftDir: 'idle',
        diverter: false,
      };

    case 'RESET_ESTOP':
      return s.estop ? { ...s, estop: false } : s;

    case 'TOGGLE_AUTO': {
      if (id !== 20) return s;
      if (s.autoOn) return { ...s, autoOn: false, pumpOn: false };
      return { ...s, autoOn: true, pumpOn: s.level <= s.setpoint + 0.2 ? true : s.pumpOn };
    }

    case 'SET_SETPOINT': {
      if (id !== 20) return s;
      const setpoint = clamp(a.value, 55, 92);
      let pumpOn = s.pumpOn;
      if (pumpOn && s.level >= setpoint + 4) pumpOn = false;
      if (!pumpOn && s.level <= setpoint) pumpOn = true;
      return { ...s, setpoint, pumpOn };
    }

    default:
      return s;
  }
}

export function useSimulation(id: number) {
  const [state, dispatch] = useReducer(
    (prev: SimState, action: SimAction) => simReducer(id, prev, action),
    id,
    initialState,
  );
  const lastId = useRef(id);
  const lastTs = useRef<number | null>(null);

  useEffect(() => {
    if (lastId.current !== id) {
      lastId.current = id;
      lastTs.current = null;
      dispatch({ type: 'RESET' });
    }
  }, [id]);

  useEffect(() => {
    lastTs.current = null;
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = lastTs.current == null ? 0.05 : (now - lastTs.current) / 1000;
      lastTs.current = now;
      dispatch({ type: 'TICK', dt });
    }, 50);
    return () => window.clearInterval(timer);
  }, []);

  return { state, dispatch };
}

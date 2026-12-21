/* Circuit Studio data model and circuit solver. */

import { EXTRA_BOX_SPEC, EXTRA_LABEL_PREFIX, EXTRA_LIBRARY_GROUPS, extraTerminalDefs } from './electronicsData';
import { SYMBOL_LIBRARY_GROUPS } from './symbolLibraries/catalog';
import { sensorResistanceOhm, solveAnalogNetwork, type AnalogReading } from './analogSolver';
import { solveDigitalNetwork, type DigitalReading } from './digitalSolver';
import { trackExampleProject } from './trackExamples';

export type { AnalogReading, DigitalReading };

export type Kit =
  | 'supply'
  | 'mcb'
  | 'contactor'
  | 'overload'
  | 'pushbutton'
  | 'lamp'
  | 'motor'
  | 'fuse'
  | 'multimeter'
  | 'oscilloscope'
  | 'clampmeter'
  | 'logicanalyzer'
  | 'dc_supply'
  | 'resistor'
  | 'capacitor'
  | 'inductor'
  | 'transformer'
  | 'diode'
  | 'transistor'
  | 'bridge_rect'
  | 'opamp'
  | 'filter_block'
  | 'cond_block'
  | 'regulator'
  | 'sensor'
  | 'daq_block'
  | 'dc_machine'
  | 'dc_part'
  | 'gnd'
  | 'sig_source'
  | 'el_comp'
  | 'el_switch'
  | 'logic_gate'
  | 'digital_io'
  | 'flipflop'
  | 'digital_msi'
  | 'digital_display'
  | 'lib_symbol';

export type AuxType = 'none' | '1NO' | '1NO1NC' | '2NO2NC';
export type PhaseLabel = 'L1' | 'L2' | 'L3';
export type TemplateKey = 'dol' | 'jog' | 'dol-lamp';
export type ViewKey = 'schematic' | 'wiring' | 'ar';
export type MachineKey = 'tank' | 'conveyor' | 'crane' | 'lift' | 'traffic';
export type ModeKey = 'run' | 'edit' | 'view';
export type WireColorKey = 'brown' | 'black' | 'grey' | 'blue' | 'pe' | 'red' | 'orange' | 'violet' | 'yellow';

export interface WBCompProps {
  ratedA?: number;
  aux?: AuxType;
  coilV?: number;
  overloadMin?: number;
  overloadMax?: number;
  overloadSet?: number;
  fla?: number;
  kw?: number;
  delayS?: number;
  role?: 'timer' | 'limit';
  // Power & signal sources
  dcV?: number;
  negV?: number;
  vpp?: number;
  freqHz?: number;
  phaseDeg?: number;
  // Passives & semiconductors
  resistance?: number;
  powerW?: number;
  capUf?: number;
  indMh?: number;
  ratio?: number;
  zenerV?: number;
  betaGain?: number;
  vth?: number;
  // Op-amps, filters, regulators, conditioning
  gain?: number;
  fcHz?: number;
  qFactor?: number;
  idealRails?: boolean;
  regV?: number;
  holdMode?: boolean;
  holdV?: number;
  muxCh?: number;
  // Sensors & accessories
  r0?: number;
  beta?: number;
  tempC?: number;
  lightLux?: number;
  positionPct?: number;
  dispMm?: number;
  accelG?: number;
  phVal?: number;
  hvV?: number;
  valveOpen?: boolean;
  threadSpec?: string;
  pressureBar?: number;
  // Measurement & DAQ
  bits?: number;
  sampleKsps?: number;
  vref?: number;
  dacCode?: number;
  // DC Machines & Parts
  ratedRpm?: number;
  raOhm?: number;
  rfOhm?: number;
  fluxWb?: number;
  // Waveforms, LEDs, Switches, Digital I/O & Programmable Logic
  dutyPct?: number;
  modDepth?: number;
  currentMa?: number;
  ledColor?: string;
  hexLut?: string;
  delayMs?: number;
  pulseSec?: number;
  voltageRating?: number;
  switchClosed?: boolean;
  dpdtPos?: number;
  segDigit?: number;
  waveform?: string;
}

export interface WBComp {
  id: string;
  kit: Kit;
  label: string;
  variant: string;
  x: number;
  y: number;
  rotation: number;
  props: WBCompProps;
  /** Optional orange sub-label drawn beside the schematic symbol (Pump, Forward, Motor…). */
  tag?: string;
}

export interface WBTerminal {
  comp: string;
  term: string;
}

export interface WBWire {
  id: string;
  number: number;
  from: WBTerminal;
  to: WBTerminal;
  color: WireColorKey;
  bend?: number;
  bendX?: number;
  bendY?: number;
  route?: 'auto' | 'hv' | 'vh';
  label?: string;
  sizeMm2?: number;
}

export interface WBSchPart {
  x: number;
  y: number;
}

/** Optional schematic sheet geometry: detached symbol positions and remote terminals. */
export interface WBSch {
  terms?: Record<string, WBSchPart>;
  parts?: Record<string, WBSchPart>;
}

export type AutoMode = 'rev-auto' | 'rev-auto-manual' | 'star-delta' | 'star-delta-manual' | 'traffic' | 'timed-seq' | 'off-delay' | 'cyclic';
export type TimerPhase =
  | 'idle'
  | 'fwd'
  | 'pause-rev'
  | 'rev'
  | 'pause-fwd'
  | 'star'
  | 'sd-pause'
  | 'delta'
  | 'tl-red'
  | 'tl-red-amber'
  | 'tl-green'
  | 'tl-amber'
  | 'seq-1'
  | 'seq-2'
  | 'seq-3'
  | 'off-run'
  | 'off-delay'
  | 'cyc-run'
  | 'cyc-pause';

export interface WBProject {
  name: string;
  template: TemplateKey | 'custom';
  components: WBComp[];
  wires: WBWire[];
  machine?: MachineKey;
  autoMode?: AutoMode;
  timerCfg?: { fwdS: number; pauseS: number; revS: number };
  note?: string;
  sch?: WBSch;
}

export interface WBSettings {
  supplyV: number;
  loadPct: number;
}

export interface WBRuntime {
  pressed: Record<string, boolean>;
  mcbOpen: Record<string, boolean>;
  overloadTripped: Record<string, boolean>;
  contactorTripped: Record<string, boolean>;
  fusesBlown: Record<string, boolean>;
  shortFault: boolean;
  overvoltage: boolean;
  phaseLoss: boolean;
  timerPhase?: TimerPhase;
  digitalMem?: Record<string, { prevClk: boolean; val: number }>;
}

export interface WBSolved {
  roots: Record<string, string>;
  coils: Record<string, boolean>;
  motors: Record<string, { on: boolean; phases: number; voltage: number; current: number; rpm: number; dir: 1 | -1 | 0 }>;
  lamps: Record<string, boolean>;
  rootPhase: Record<string, PhaseLabel>;
  rootNeutral: boolean;
  neutralRoot: string | null;
  shortCircuit: boolean;
  supplyV: number;
  lineV: number;
  phaseV: number;
  nodeV: Record<string, number>;
  nodeAcV: Record<string, number>;
  nodeFreq: Record<string, number>;
  nodeWave: Record<string, string>;
  analog: Record<string, AnalogReading>;
  nodeLogic: Record<string, boolean | null>;
  digital: Record<string, DigitalReading>;
}

export interface WBTerm extends WBTerminal {
  label: string;
  x: number;
  y: number;
  ox: number;
  oy: number;
}

export interface WireDef {
  comp: string;
  term: string;
  label: string;
  x: number;
  y: number;
  ox: number;
  oy: number;
}

export const EMPTY_RUNTIME: WBRuntime = {
  pressed: {},
  mcbOpen: {},
  overloadTripped: {},
  contactorTripped: {},
  fusesBlown: {},
  shortFault: false,
  overvoltage: false,
  phaseLoss: false,
};

export const DEFAULT_SETTINGS: WBSettings = { supplyV: 415, loadPct: 1 };

export const WIRE_COLORS: Record<WireColorKey, { label: string; stroke: string; glow: string }> = {
  brown: { label: 'L1 · Brown', stroke: '#c27a3d', glow: '#ffb066' },
  black: { label: 'L2 · Black', stroke: '#525c6b', glow: '#aab6c8' },
  grey: { label: 'L3 · Grey', stroke: '#9aa6b5', glow: '#e2e8f0' },
  blue: { label: 'N · Blue', stroke: '#3b82f6', glow: '#7db6ff' },
  pe: { label: 'PE · Green/Yellow', stroke: '#3fbf62', glow: '#a7f3d0' },
  red: { label: 'Control · Red', stroke: '#ef5350', glow: '#ff8a80' },
  orange: { label: 'Signal · Orange', stroke: '#fb923c', glow: '#fed7aa' },
  violet: { label: 'Signal · Violet', stroke: '#a78bfa', glow: '#ddd6fe' },
  yellow: { label: 'Aux · Yellow', stroke: '#eab308', glow: '#fef08a' },
};

const center = (x: number, y: number): [number, number] => [x, y];

function contactorTerminals(aux: AuxType): WireDef[] {
  const left = ['13', '14', '33', '34'];
  const right = ['21', '22', '41', '42'];
  const out: WireDef[] = [];
  const hasLeft = aux === '1NO' || aux === '1NO1NC' || aux === '2NO2NC';
  const hasRightNo = aux === '2NO2NC';
  const hasRightNc = aux === '1NO1NC' || aux === '2NO2NC';
  left.forEach((id, i) => {
    if (i > 1 && !hasLeft) return;
    if (i > 1 && aux !== '2NO2NC') return;
    const [x, y] = center(-68, -58 + i * 14);
    out.push({ comp: '', term: id, label: id, x, y, ox: -1, oy: 0 });
  });
  right.forEach((id, i) => {
    const isNo = i < 2;
    if (isNo && !hasRightNo) return;
    if (!isNo && !hasRightNc) return;
    const [x, y] = center(68, -58 + i * 14);
    out.push({ comp: '', term: id, label: id, x, y, ox: 1, oy: 0 });
  });
  out.push({ comp: '', term: 'A1', label: 'A1', x: -68, y: 42, ox: -1, oy: 0 });
  out.push({ comp: '', term: 'A2', label: 'A2', x: 68, y: 42, ox: 1, oy: 0 });
  return out;
}

export function terminalDefs(comp: WBComp): WireDef[] {
  const base: WireDef[] = [];
  switch (comp.kit) {
    case 'supply': {
      const is1Ph = comp.variant === '230V-1P' || comp.variant === '120V-1P';
      const rows: [string, string, number][] = is1Ph
        ? [['L1', 'L', -48], ['N', 'N', 12], ['PE', 'PE', 56]]
        : [['L1', 'L1', -64], ['L2', 'L2', -32], ['L3', 'L3', 0], ['N', 'N', 36], ['PE', 'PE', 68]];
      rows.forEach(([id, lbl, y]) => base.push({ comp: comp.id, term: id, label: lbl, x: 66, y, ox: 1, oy: 0 }));
      break;
    }
    case 'mcb': {
      [-24, 0, 24].forEach((x, i) => {
        base.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -64, ox: 0, oy: -1 });
        base.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: 64, ox: 0, oy: 1 });
      });
      break;
    }
    case 'contactor': {
      [-30, 0, 30].forEach((x, i) => {
        base.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -74, ox: 0, oy: -1 });
        base.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: 74, ox: 0, oy: 1 });
      });
      contactorTerminals(comp.props.aux ?? '1NO1NC').forEach((t) => base.push({ ...t, comp: comp.id }));
      break;
    }
    case 'overload': {
      [-28, 0, 28].forEach((x, i) => {
        base.push({ comp: comp.id, term: String(1 + i * 2), label: String(1 + i * 2), x, y: -62, ox: 0, oy: -1 });
        base.push({ comp: comp.id, term: String(2 + i * 2), label: String(2 + i * 2), x, y: 62, ox: 0, oy: 1 });
      });
      base.push({ comp: comp.id, term: '95', label: '95', x: -64, y: -22, ox: -1, oy: 0 });
      base.push({ comp: comp.id, term: '96', label: '96', x: -64, y: 22, ox: -1, oy: 0 });
      break;
    }
    case 'pushbutton': {
      const termPair: [string, string] =
        comp.variant === 'start' ? ['3', '4']
          : comp.variant === 'float-no' || comp.variant === 'selector' ? ['13', '14']
            : comp.variant === 'float-nc' ? ['11', '12']
              : ['1', '2'];
      base.push({ comp: comp.id, term: termPair[0], label: termPair[0], x: -46, y: 6, ox: -1, oy: 0 });
      base.push({ comp: comp.id, term: termPair[1], label: termPair[1], x: 46, y: 6, ox: 1, oy: 0 });
      break;
    }
    case 'lamp': {
      base.push({ comp: comp.id, term: 'X1', label: 'X1', x: -43, y: 0, ox: -1, oy: 0 });
      base.push({ comp: comp.id, term: 'X2', label: 'X2', x: 43, y: 0, ox: 1, oy: 0 });
      break;
    }
    case 'motor': {
      [-30, 0, 30].forEach((x, i) => base.push({ comp: comp.id, term: ['U', 'V', 'W'][i], label: ['U', 'V', 'W'][i], x, y: -66, ox: 0, oy: -1 }));
      base.push({ comp: comp.id, term: 'PE', label: 'PE', x: 66, y: 46, ox: 1, oy: 0 });
      break;
    }
    case 'fuse': {
      base.push({ comp: comp.id, term: '1', label: '1', x: 0, y: -48, ox: 0, oy: -1 });
      base.push({ comp: comp.id, term: '2', label: '2', x: 0, y: 48, ox: 0, oy: 1 });
      break;
    }
    case 'multimeter': {
      base.push({ comp: comp.id, term: 'V', label: 'V Ω', x: -22, y: 76, ox: 0, oy: 1 });
      base.push({ comp: comp.id, term: 'COM', label: 'COM', x: 22, y: 76, ox: 0, oy: 1 });
      break;
    }
    case 'oscilloscope': {
      [-48, -16, 16, 48].forEach((x, i) => base.push({ comp: comp.id, term: ['CH1', 'GND1', 'CH2', 'GND2'][i], label: ['CH1', 'GND', 'CH2', 'GND'][i], x, y: 62, ox: 0, oy: 1 }));
      break;
    }
    case 'clampmeter': {
      base.push({ comp: comp.id, term: 'JAW', label: 'JAW', x: 0, y: 70, ox: 0, oy: 1 });
      break;
    }
    case 'logicanalyzer': {
      [-48, -24, 0, 24, 48].forEach((x, i) => base.push({ comp: comp.id, term: ['D0', 'D1', 'D2', 'D3', 'GND'][i], label: ['D0', 'D1', 'D2', 'D3', 'GND'][i], x, y: 56, ox: 0, oy: 1 }));
      break;
    }
    default:
      return extraTerminalDefs(comp);
  }
  return base;
}

export interface BoxSpec {
  w: number;
  h: number;
}

export const BOX_SPEC: Record<Kit, BoxSpec> = {
  supply: { w: 132, h: 176 },
  mcb: { w: 92, h: 148 },
  contactor: { w: 118, h: 164 },
  overload: { w: 106, h: 140 },
  pushbutton: { w: 96, h: 96 },
  lamp: { w: 80, h: 80 },
  motor: { w: 128, h: 126 },
  fuse: { w: 56, h: 104 },
  multimeter: { w: 112, h: 152 },
  oscilloscope: { w: 176, h: 124 },
  clampmeter: { w: 116, h: 140 },
  logicanalyzer: { w: 156, h: 112 },
  lib_symbol: { w: 96, h: 96 },
  ...EXTRA_BOX_SPEC,
} as Record<Kit, BoxSpec>;

export function terminalPos(comp: WBComp, termId: string): WireDef | null {
  const def = terminalDefs(comp).find((t) => t.term === termId);
  if (!def) return null;
  const rad = (comp.rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    ...def,
    x: comp.x + def.x * cos - def.y * sin,
    y: comp.y + def.x * sin + def.y * cos,
    ox: def.ox * cos - def.oy * sin,
    oy: def.ox * sin + def.oy * cos,
  };
}

export const termKey = (comp: string, term: string) => `${comp}:${term}`;

export function wirePath(a: { x: number; y: number; ox?: number; oy?: number }, b: { x: number; y: number; ox?: number; oy?: number }): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy) || 1;
  const k = Math.min(120, Math.max(26, dist * 0.34));
  const aox = a.ox ?? dx / dist;
  const aoy = a.oy ?? dy / dist;
  const box = b.ox ?? -dx / dist;
  const boy = b.oy ?? -dy / dist;
  const c1x = a.x + aox * k;
  const c1y = a.y + aoy * k;
  const c2x = b.x + box * k;
  const c2y = b.y + boy * k;
  return `M ${a.x} ${a.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${b.x} ${b.y}`;
}

/* --------------------------------- library -------------------------------- */

export interface LibraryItem {
  key: string;
  kit: Kit;
  title: string;
  sub: string;
  variant: string;
  props: WBComp['props'];
}

export interface LibraryGroup {
  key: string;
  title: string;
  shortTitle?: string;
  items: LibraryItem[];
}

export const LIBRARY: LibraryGroup[] = [
  {
    key: 'power',
    title: 'Power & protection',
    items: [
      { key: 'sup', kit: 'supply', title: '415 V supply', sub: '3P + N + PE', variant: '415V', props: { ratedA: 100 } },
      { key: 'sup1p', kit: 'supply', title: '230 V supply (1~)', sub: 'Single-phase · L + N + PE', variant: '230V-1P', props: { dcV: 230, freqHz: 50, ratedA: 63 } },
      { key: 'mcb10', kit: 'mcb', title: 'MCB C10', sub: '3P · 10 A', variant: 'C10', props: { ratedA: 10 } },
      { key: 'mcb16', kit: 'mcb', title: 'MCB C16', sub: '3P · 16 A', variant: 'C16', props: { ratedA: 16 } },
      { key: 'mcb20', kit: 'mcb', title: 'MCB C20', sub: '3P · 20 A', variant: 'C20', props: { ratedA: 20 } },
      { key: 'mcb25', kit: 'mcb', title: 'MCB C25', sub: '3P · 25 A', variant: 'C25', props: { ratedA: 25 } },
      { key: 'olfuse', kit: 'fuse', title: 'Fuse 2 A', sub: 'Control fuse', variant: '2A', props: { ratedA: 2 } },
      { key: 'fuse16', kit: 'fuse', title: 'Fuse 16 A', sub: 'Power fuse', variant: '16A', props: { ratedA: 16 } },
    ],
  },
  {
    key: 'switch',
    title: 'Contactors & relays',
    items: [
      { key: 'km9', kit: 'contactor', title: 'Contactor 9 A', sub: '13–14 only', variant: '9A|1NO', props: { ratedA: 9, aux: '1NO', coilV: 230 } },
      { key: 'km12', kit: 'contactor', title: 'Contactor 12 A', sub: '13–14 + 21–22', variant: '12A|1NO1NC', props: { ratedA: 12, aux: '1NO1NC', coilV: 230 } },
      { key: 'km12n', kit: 'contactor', title: 'Contactor 12 A', sub: 'No aux contacts', variant: '12A|none', props: { ratedA: 12, aux: 'none', coilV: 230 } },
      { key: 'km18', kit: 'contactor', title: 'Contactor 18 A', sub: '13–14 + 21–22', variant: '18A|1NO1NC', props: { ratedA: 18, aux: '1NO1NC', coilV: 230 } },
      { key: 'km25', kit: 'contactor', title: 'Contactor 25 A', sub: '2 NO + 2 NC aux', variant: '25A|2NO2NC', props: { ratedA: 25, aux: '2NO2NC', coilV: 230 } },
      { key: 'km32', kit: 'contactor', title: 'Contactor 32 A', sub: '13–14 + 21–22', variant: '32A|1NO1NC', props: { ratedA: 32, aux: '1NO1NC', coilV: 230 } },
      { key: 'kt1', kit: 'contactor', title: 'Timer relay (TON)', sub: 'On-delay · A1–A2', variant: 'timer|1NO1NC', props: { ratedA: 5, aux: '1NO1NC', coilV: 230, delayS: 5, role: 'timer' } },
    ],
  },
  {
    key: 'control',
    title: 'Control & overload',
    items: [
      { key: 'pbstart', kit: 'pushbutton', title: 'Start button', sub: 'Green · NO 3–4', variant: 'start', props: {} },
      { key: 'pbstop', kit: 'pushbutton', title: 'Stop button', sub: 'Red · NC 1–2', variant: 'stop', props: {} },
      { key: 'pbestop', kit: 'pushbutton', title: 'E-stop', sub: 'Latching · NC 1–2', variant: 'estop', props: {} },
      { key: 'sel1', kit: 'pushbutton', title: 'Selector switch', sub: 'Latching · NO 13–14', variant: 'selector', props: {} },
      { key: 'fltno', kit: 'pushbutton', title: 'Float switch (NO)', sub: 'Low level · 13–14', variant: 'float-no', props: {} },
      { key: 'fltnc', kit: 'pushbutton', title: 'Float switch (NC)', sub: 'High level · 11–12', variant: 'float-nc', props: {} },
      { key: 'limnc', kit: 'pushbutton', title: 'Limit switch (NC)', sub: 'Roller lever · 11–12', variant: 'float-nc', props: { role: 'limit' } },
      { key: 'ol1', kit: 'overload', title: 'Overload 4–6.3 A', sub: 'Thermal + 95–96', variant: '4-6.3', props: { overloadMin: 4, overloadMax: 6.3, overloadSet: 6.3 } },
      { key: 'ol2', kit: 'overload', title: 'Overload 5.5–8 A', sub: 'Thermal + 95–96', variant: '5.5-8', props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 8 } },
    ],
  },
  {
    key: 'loads',
    title: 'Lamps & machines',
    items: [
      { key: 'hlg', kit: 'lamp', title: 'Lamp · Green', sub: '230 V · 20 W', variant: 'green', props: { coilV: 230 } },
      { key: 'hlr', kit: 'lamp', title: 'Lamp · Red', sub: '230 V · 20 W', variant: 'red', props: { coilV: 230 } },
      { key: 'hla', kit: 'lamp', title: 'Lamp · Amber', sub: '230 V · 20 W', variant: 'amber', props: { coilV: 230 } },
      { key: 'm15', kit: 'motor', title: 'Motor 1.5 kW', sub: '415 V · 3.4 A', variant: '1.5kW', props: { kw: 1.5, fla: 3.4, ratedA: 3.4, coilV: 415 } },
      { key: 'm30', kit: 'motor', title: 'Motor 3 kW', sub: '415 V · 6.8 A', variant: '3kW', props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 } },
    ],
  },
  {
    key: 'instruments',
    title: 'Instruments',
    items: [
      { key: 'dmm', kit: 'multimeter', title: 'Digital multimeter', sub: 'V · A · Ω · continuity', variant: 'dmm', props: {} },
      { key: 'scope', kit: 'oscilloscope', title: 'Oscilloscope', sub: '2 channel · 50 Hz', variant: 'scope', props: {} },
      { key: 'clamp', kit: 'clampmeter', title: 'Clamp meter', sub: 'AC current · jaw', variant: 'clamp', props: {} },
      { key: 'logic', kit: 'logicanalyzer', title: 'Logic analyzer', sub: '6 channel timing', variant: 'logic', props: {} },
    ],
  },
  ...EXTRA_LIBRARY_GROUPS,
  ...SYMBOL_LIBRARY_GROUPS,
];

export function itemFor(key: string): LibraryItem {
  for (const g of LIBRARY) {
    const found = g.items.find((i) => i.key === key);
    if (found) return found;
  }
  return LIBRARY[0].items[0];
}

const LABEL_PREFIX: Record<Kit, string> = EXTRA_LABEL_PREFIX;

export function nextLabel(components: WBComp[], kit: Kit): string {
  let max = 0;
  const prefix = LABEL_PREFIX[kit];
  for (const c of components) {
    if (c.kit !== kit) continue;
    const m = c.label.match(new RegExp(`${prefix}(\\d+)`));
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}${max + 1}`;
}

export function makeComponent(item: LibraryItem, components: WBComp[], x: number, y: number, idSeed: number): WBComp {
  return {
    id: `${item.kit}-${idSeed.toString(36)}`,
    kit: item.kit,
    label: nextLabel(components, item.kit),
    variant: item.variant,
    x,
    y,
    rotation: 0,
    props: { ...item.props },
  };
}

export function findFreeSpot(components: WBComp[], w: number, h: number): { x: number; y: number } {
  const xs = [160, 320, 480, 640, 800, 960, 1100];
  const ys = [120, 300, 460, 620, 720];
  for (const y of ys) {
    for (const x of xs) {
      const clash = components.some((c) => {
        const s = BOX_SPEC[c.kit];
        return Math.abs(c.x - x) < (s.w + w) / 2 + 20 && Math.abs(c.y - y) < (s.h + h) / 2 + 20;
      });
      if (!clash) return { x, y };
    }
  }
  return { x: Math.round((560 + ((components.length * 40) % 360)) / 20) * 20, y: Math.round((400 + ((components.length * 60) % 200)) / 20) * 20 };
}

/* ------------------------------ built-in templates ------------------------- */

interface WireSeed {
  from: [string, string];
  to: [string, string];
  color: WireColorKey;
  bend?: number;
}

function buildWires(seeds: WireSeed[]): WBWire[] {
  return seeds.map((s, i) => ({
    id: `w-${s.from[0]}-${s.from[1]}-${s.to[0]}-${s.to[1]}`,
    number: i + 1,
    from: { comp: s.from[0], term: s.from[1] },
    to: { comp: s.to[0], term: s.to[1] },
    color: s.color,
    ...(s.bend ? { bend: s.bend } : {}),
  }));
}

/** Reference IEC 60617 sheet aligned to 20 px drafting grid: control on left (x=220..620), 3-phase power on right (x=780). */
function canonicalSch(template: TemplateKey): WBSch {
  const parts: Record<string, WBSchPart> = {
    'km1:coil': { x: 220, y: 640 },
    'f1:aux:95': { x: 220, y: 280 },
  };
  if (template !== 'jog') parts['km1:aux:13'] = { x: 360, y: 480 };
  if (template === 'dol-lamp') parts['km1:aux:33'] = { x: 500, y: 480 };
  return {
    terms: {
      'sup:L1': { x: 752, y: 100 },
      'sup:L2': { x: 780, y: 100 },
      'sup:L3': { x: 808, y: 100 },
      'sup:N': { x: 220, y: 740 },
      'sup:PE': { x: 780, y: 720 },
    },
    parts,
  };
}

export function starterProject(template: TemplateKey): WBProject {
  const isLamp = template === 'dol-lamp';
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 780, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C16', x: 780, y: 200, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: isLamp ? '12A|2NO2NC' : '12A|1NO1NC', x: 780, y: 340, rotation: 0, props: { ratedA: 12, aux: isLamp ? '2NO2NC' : '1NO1NC', coilV: 230 }, tag: 'Motor' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 780, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 780, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 220, y: 180, rotation: 0, props: { ratedA: 2 } },
    { id: 'sb1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 220, y: 380, rotation: 0, props: {}, tag: 'Stop' },
    { id: 'sb2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 220, y: 480, rotation: 0, props: {}, tag: template === 'jog' ? 'Jog' : 'Start' },
  ];
  if (isLamp) {
    components.push({ id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 500, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'Running' });
    components.push({ id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 620, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'Power' });
  }

  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['sb1', '1'], color: 'red' },
    { from: ['sb1', '2'], to: ['sb2', '3'], color: 'red' },
    { from: ['sb2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
  ];
  if (template !== 'jog') {
    seeds.push({ from: ['sb1', '2'], to: ['km1', '13'], color: 'red' });
    seeds.push({ from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' });
  }
  if (isLamp) {
    seeds.push({ from: ['fu2', '2'], to: ['km1', '33'], color: 'orange', bend: -102 });
    seeds.push({ from: ['km1', '34'], to: ['hl1', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' });
    seeds.push({ from: ['fu2', '2'], to: ['hl2', 'X1'], color: 'orange', bend: -182 });
    seeds.push({ from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' });
  }

  return {
    name: template === 'dol' ? 'DOL starter · self-holding' : template === 'jog' ? 'JOG control · momentary' : 'DOL starter + run lamp',
    template,
    components,
    wires: buildWires(seeds),
    sch: canonicalSch(template),
  };
}

/** Authentic IEC 60617 Water Tank Level Control schematic (Circuit #15).
    S1 (selector) enables auto fill; S2 (high-level NC float) stops at 100%;
    S3 (low-level NO float) starts at ≤25%; KM1 13–14 seals in between low and high. */
export function waterTankProject(title = 'Water tank level control (pump)', note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 780, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C16', x: 780, y: 200, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 780, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'Pump' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 780, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 780, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Pump' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 220, y: 180, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'selector', x: 220, y: 380, rotation: 0, props: {}, tag: 'On / Off' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'float-nc', x: 220, y: 480, rotation: 0, props: {}, tag: 'High level' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'float-no', x: 220, y: 580, rotation: 0, props: {}, tag: 'Low level' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 500, y: 680, rotation: 0, props: { coilV: 230 }, tag: 'Filling' },
  ];

  const seeds: WireSeed[] = [
    // 3-phase power circuit
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    // 230 V control circuit
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['s1', '13'], color: 'red' },
    { from: ['s1', '14'], to: ['s2', '11'], color: 'red' },
    { from: ['s2', '12'], to: ['s3', '13'], color: 'red' },
    { from: ['s3', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    // Seal-in branch (KM1 13–14 in parallel with low-level float S3)
    { from: ['s2', '12'], to: ['km1', '13'], color: 'red' },
    { from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' },
    // Filling pilot lamp branch (KM1 33–34 → H1)
    { from: ['fu2', '2'], to: ['km1', '33'], color: 'orange', bend: -152 },
    { from: ['km1', '34'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];

  return {
    name: title,
    template: 'custom',
    machine: 'tank',
    note: note ?? 'With S1 on, the pump fills the tank when it falls below S3 (low level) and stops at S2 (high level).',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: {
        'sup:L1': { x: 752, y: 100 },
        'sup:L2': { x: 780, y: 100 },
        'sup:L3': { x: 808, y: 100 },
        'sup:N': { x: 220, y: 780 },
        'sup:PE': { x: 780, y: 720 },
      },
      parts: {
        'f1:aux:95': { x: 220, y: 280 },
        'km1:coil': { x: 220, y: 680 },
        'km1:aux:13': { x: 360, y: 580 },
        'km1:aux:33': { x: 500, y: 580 },
      },
    },
  };
}

/** Genuine IEC 60617 interlocked Forward / Reverse starter (KM1 FWD, KM2 REV).
    Includes L1/L3 phase reversal, NC cross-interlocks (21–22), seal-in (13–14),
    and optional AUTO/MAN selector & signal lamps. */
function reversingProject(title: string, kind: string, note?: string): WBProject {
  const isAuto = kind === 'reversing-auto';
  const isAutoManual = kind === 'reversing-auto-manual';
  const hasLamps = kind === 'reversing-lamps' || isAuto || isAutoManual;
  const autoMode: AutoMode | undefined = isAuto ? 'rev-auto' : isAutoManual ? 'rev-auto-manual' : undefined;
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 940, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C16', x: 940, y: 200, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 840, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'FWD' },
    { id: 'km2', kit: 'contactor', label: '-KM2', variant: '12A|2NO2NC', x: 1040, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'REV' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 940, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 940, y: 640, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 180, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 180, y: 360, rotation: 0, props: {}, tag: 'Stop' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 180, y: 460, rotation: 0, props: {}, tag: isAuto ? 'Start Auto' : 'FWD' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'start', x: 400, y: 460, rotation: 0, props: {}, tag: 'REV' },
  ];
  if (isAuto) {
    components.splice(8, 2,
      { id: 's0', kit: 'pushbutton', label: '-S0', variant: 'selector', x: 180, y: 460, rotation: 0, props: {}, tag: 'Auto Timer' },
    );
  } else if (isAutoManual) {
    components.push({ id: 's0', kit: 'pushbutton', label: '-S0', variant: 'selector', x: 600, y: 460, rotation: 0, props: {}, tag: 'AUTO / MAN' });
  }
  if (hasLamps) {
    components.push({ id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 600, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'FWD' });
    components.push({ id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 720, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'REV' });
  }

  const seeds: WireSeed[] = [
    // 3-phase power feed through Q1 into KM1 (straight) and KM2 (L1/L3 swapped)
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km2', '5'], color: 'brown' },
    { from: ['q1', '4'], to: ['km2', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km2', '1'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['km2', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km2', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km2', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    // Control circuit common supply
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
  ];
  if (isAuto) {
    seeds.push(
      { from: ['s1', '2'], to: ['s0', '13'], color: 'red' },
      { from: ['s0', '14'], to: ['km2', '21'], color: 'red' },
      { from: ['km2', '22'], to: ['km1', 'A1'], color: 'red' },
      { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
      { from: ['s0', '14'], to: ['km1', '21'], color: 'orange' },
      { from: ['km1', '22'], to: ['km2', 'A1'], color: 'orange' },
      { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
    );
  } else {
    seeds.push(
      // FWD branch with seal-in + KM2 NC interlock
      { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
      { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
      { from: ['s2', '4'], to: ['km2', '21'], color: 'red' },
      { from: ['km1', '14'], to: ['km2', '21'], color: 'red' },
      { from: ['km2', '22'], to: ['km1', 'A1'], color: 'red' },
      { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
      // REV branch with seal-in + KM1 NC interlock
      { from: ['s1', '2'], to: ['s3', '3'], color: 'orange' },
      { from: ['s1', '2'], to: ['km2', '13'], color: 'orange' },
      { from: ['s3', '4'], to: ['km1', '21'], color: 'orange' },
      { from: ['km2', '14'], to: ['km1', '21'], color: 'orange' },
      { from: ['km1', '22'], to: ['km2', 'A1'], color: 'orange' },
      { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
    );
  }
  if (isAutoManual) {
    seeds.push({ from: ['s1', '2'], to: ['s0', '13'], color: 'violet' });
  }
  if (hasLamps) {
    seeds.push({ from: ['fu2', '2'], to: ['km1', '33'], color: 'orange', bend: -120 });
    seeds.push({ from: ['km1', '34'], to: ['hl1', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' });
    seeds.push({ from: ['fu2', '2'], to: ['km2', '33'], color: 'orange', bend: -158 });
    seeds.push({ from: ['km2', '34'], to: ['hl2', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' });
  }

  const parts: Record<string, WBSchPart> = isAuto
    ? {
        'f1:aux:95': { x: 180, y: 260 },
        'km2:aux:21': { x: 180, y: 560 },
        'km1:coil': { x: 180, y: 660 },
        'km1:aux:21': { x: 400, y: 560 },
        'km2:coil': { x: 400, y: 660 },
        'km1:aux:33': { x: 600, y: 560 },
        'km2:aux:33': { x: 720, y: 560 },
      }
    : {
        'f1:aux:95': { x: 180, y: 260 },
        'km1:aux:13': { x: 280, y: 460 },
        'km2:aux:21': { x: 180, y: 560 },
        'km1:coil': { x: 180, y: 660 },
        'km2:aux:13': { x: 500, y: 460 },
        'km1:aux:21': { x: 400, y: 560 },
        'km2:coil': { x: 400, y: 660 },
        ...(hasLamps ? { 'km1:aux:33': { x: 600, y: 560 }, 'km2:aux:33': { x: 720, y: 560 } } : {}),
      };

  return {
    name: title,
    template: 'custom',
    autoMode,
    timerCfg: autoMode ? { fwdS: 5, pauseS: 2, revS: 5 } : undefined,
    note: note ?? (autoMode ? 'Automatic reversing timer: 5 s FWD → 2 s PAUSE → 5 s REV → 2 s PAUSE.' : undefined),
    components,
    wires: buildWires(seeds),
    sch: {
      terms: {
        'sup:L1': { x: 912, y: 100 },
        'sup:L2': { x: 940, y: 100 },
        'sup:L3': { x: 968, y: 100 },
        'sup:N': { x: 180, y: 740 },
        'sup:PE': { x: 940, y: 720 },
      },
      parts,
    },
  };
}

/** Genuine IEC 60617 Star–Delta starter (KM1 MAIN, KM2 STAR, KM3 DELTA).
    Automatic mode uses -KT1 On-Delay Timer (Stop + Start only); Manual mode uses STAR (-S2) and DELTA (-S3) buttons. */
function starDeltaProject(title: string, kind: string, note?: string): WBProject {
  const isAuto = kind === 'auto-star-delta';
  const hasLamps = kind === 'star-delta-lamps' || isAuto;
  const starS = 5;
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 960, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C25', x: 960, y: 200, rotation: 0, props: { ratedA: 25 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '25A|2NO2NC', x: 920, y: 340, rotation: 0, props: { ratedA: 25, aux: '2NO2NC', coilV: 230 }, tag: 'MAIN' },
    { id: 'km2', kit: 'contactor', label: '-KM2', variant: '18A|1NO1NC', x: 1080, y: 340, rotation: 0, props: { ratedA: 18, aux: '2NO2NC', coilV: 230 }, tag: 'STAR' },
    { id: 'km3', kit: 'contactor', label: '-KM3', variant: '18A|1NO1NC', x: 1240, y: 340, rotation: 0, props: { ratedA: 18, aux: '2NO2NC', coilV: 230 }, tag: 'DELTA' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '9-13', x: 920, y: 480, rotation: 0, props: { overloadMin: 9, overloadMax: 13, overloadSet: 11.5 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '5.5kW', x: 920, y: 640, rotation: 0, props: { kw: 5.5, fla: 10.5, ratedA: 10.5, coilV: 415 }, tag: 'Y/Δ Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 140, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 140, y: 360, rotation: 0, props: {}, tag: 'Stop' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 140, y: 460, rotation: 0, props: {}, tag: isAuto ? 'Start' : 'Start STAR' },
  ];
  if (isAuto) {
    components.push({
      id: 'kt1',
      kit: 'contactor',
      label: '-KT1',
      variant: 'timer|1NO1NC',
      x: 270,
      y: 660,
      rotation: 0,
      props: { ratedA: 25, aux: '1NO1NC', coilV: 230, delayS: starS, role: 'timer' },
      tag: `${starS}s TON`,
    });
  } else {
    components.push({ id: 's3', kit: 'pushbutton', label: '-S3', variant: 'start', x: 520, y: 460, rotation: 0, props: {}, tag: 'DELTA' });
  }
  if (hasLamps) {
    components.push({ id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 640, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'MAIN' });
    components.push({ id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 720, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'STAR' });
    components.push({ id: 'hl3', kit: 'lamp', label: '-H3', variant: 'blue', x: 800, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'DELTA' });
  }

  const seeds: WireSeed[] = [
    // Main 3-phase supply → Q1 → KM1 → F1 → M1 (and Q1 → KM3 DELTA feeder)
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km3', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km3', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km3', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    // Control power → F1 NC → S1 STOP → S2 START + KM1 13-14 seal-in → KM1 coil
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
    { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
    { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['s2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    // STAR branch through KM3 21–22 NC interlock
    { from: ['km1', 'A1'], to: ['km3', '21'], color: 'orange' },
    { from: ['km3', '22'], to: ['km2', 'A1'], color: 'orange' },
    { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
  ];

  if (isAuto) {
    // On-delay timer relay -KT1 coil powered alongside MAIN contactor -KM1 (switches STAR→DELTA automatically)
    seeds.push(
      { from: ['km1', 'A1'], to: ['kt1', 'A1'], color: 'violet' },
      { from: ['kt1', 'A2'], to: ['sup', 'N'], color: 'blue' },
      { from: ['km1', 'A1'], to: ['kt1', '13'], color: 'violet' },
      { from: ['kt1', '14'], to: ['km2', '21'], color: 'violet' },
      { from: ['km2', '22'], to: ['km3', 'A1'], color: 'violet' },
      { from: ['km3', 'A2'], to: ['sup', 'N'], color: 'blue' },
    );
  } else {
    // Manual DELTA pushbutton -S3 (3–4) + KM3 13–14 seal-in via KM2 21–22 NC interlock
    seeds.push(
      { from: ['km1', 'A1'], to: ['s3', '3'], color: 'violet' },
      { from: ['s3', '4'], to: ['km2', '21'], color: 'violet' },
      { from: ['km1', 'A1'], to: ['km3', '13'], color: 'violet' },
      { from: ['km3', '14'], to: ['km2', '21'], color: 'violet' },
      { from: ['km2', '22'], to: ['km3', 'A1'], color: 'violet' },
      { from: ['km3', 'A2'], to: ['sup', 'N'], color: 'blue' },
    );
  }

  if (hasLamps) {
    seeds.push({ from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' });
    seeds.push({ from: ['km2', 'A1'], to: ['hl2', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' });
    seeds.push({ from: ['km3', 'A1'], to: ['hl3', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl3', 'X2'], to: ['sup', 'N'], color: 'blue' });
  }

  const schParts: Record<string, WBSchPart> = isAuto
    ? {
        'f1:aux:95': { x: 140, y: 260 },
        'km1:aux:13': { x: 270, y: 460 },
        'km1:coil': { x: 140, y: 660 },
        'kt1:coil': { x: 270, y: 660 },
        'km3:aux:21': { x: 400, y: 560 },
        'km2:coil': { x: 400, y: 660 },
        'kt1:aux:13': { x: 520, y: 460 },
        'km2:aux:21': { x: 520, y: 560 },
        'km3:coil': { x: 520, y: 660 },
      }
    : {
        'f1:aux:95': { x: 140, y: 260 },
        'km1:aux:13': { x: 270, y: 460 },
        'km1:coil': { x: 140, y: 660 },
        'km3:aux:21': { x: 400, y: 560 },
        'km2:coil': { x: 400, y: 660 },
        'km3:aux:13': { x: 640, y: 460 },
        'km2:aux:21': { x: 520, y: 560 },
        'km3:coil': { x: 520, y: 660 },
      };

  return {
    name: title,
    template: 'custom',
    autoMode: isAuto ? 'star-delta' : 'star-delta-manual',
    timerCfg: { fwdS: starS, pauseS: isAuto ? 0.4 : 0.15, revS: 0 },
    note: note ?? (isAuto
      ? `Automatic Star–Delta: press Start (-S2) to run STAR for ${starS} s via -KT1 timer, pause 0.4 s, and auto-switch to DELTA.`
      : 'Manual Star–Delta: press Start STAR (-S2) to start in STAR, then press DELTA (-S3) to transfer to full-voltage DELTA.'),
    components,
    wires: buildWires(seeds),
    sch: {
      terms: {
        'sup:L1': { x: 932, y: 100 },
        'sup:L2': { x: 960, y: 100 },
        'sup:L3': { x: 988, y: 100 },
        'sup:N': { x: 140, y: 740 },
        'sup:PE': { x: 920, y: 720 },
      },
      parts: schParts,
    },
  };
}

/** Tailored starter circuits for Soft Starter, VFD, and Slip-Ring Rheostat examples. */
function driveStarterProject(title: string, kind: string, note?: string): WBProject {
  if (kind === 'slip-ring') {
    const components: WBComp[] = [
      { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 840, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
      { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C32', x: 840, y: 200, rotation: 0, props: { ratedA: 32 } },
      { id: 'km1', kit: 'contactor', label: '-KM1', variant: '25A|2NO2NC', x: 840, y: 340, rotation: 0, props: { ratedA: 25, aux: '2NO2NC', coilV: 230 }, tag: 'Stator' },
      { id: 'km2', kit: 'contactor', label: '-KM2', variant: '16A|1NO1NC', x: 1000, y: 340, rotation: 0, props: { ratedA: 16, aux: '1NO1NC', coilV: 230 }, tag: 'Rotor Step' },
      { id: 'f1', kit: 'overload', label: '-F1', variant: '16-24', x: 840, y: 480, rotation: 0, props: { overloadMin: 16, overloadMax: 24, overloadSet: 21 } },
      { id: 'm1', kit: 'motor', label: '-M1', variant: '11kW', x: 840, y: 640, rotation: 0, props: { kw: 11, fla: 21, ratedA: 21, coilV: 415 }, tag: 'Slip-Ring' },
      { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 180, y: 180, rotation: 0, props: { ratedA: 2 } },
      { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 180, y: 360, rotation: 0, props: {}, tag: 'Stop' },
      { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 180, y: 480, rotation: 0, props: {}, tag: 'Start' },
      { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'selector', x: 420, y: 480, rotation: 0, props: {}, tag: 'Short R' },
      { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 560, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'Stator ON' },
      { id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 660, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'R Out' },
    ];
    const seeds: WireSeed[] = [
      { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
      { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
      { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
      { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
      { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
      { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
      { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
      { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
      { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
      { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
      { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
      { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
      { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
      { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
      { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
      { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
      { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
      { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
      { from: ['s2', '4'], to: ['km1', 'A1'], color: 'red' },
      { from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' },
      { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
      // Step 2: rotor rheostat cutout contactor enabled by KM1
      { from: ['km1', 'A1'], to: ['s3', '13'], color: 'orange' },
      { from: ['s3', '14'], to: ['km2', 'A1'], color: 'orange' },
      { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
      { from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' },
      { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
      { from: ['km2', 'A1'], to: ['hl2', 'X1'], color: 'orange' },
      { from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' },
    ];
    return {
      name: title,
      template: 'custom',
      note,
      components,
      wires: buildWires(seeds),
      sch: {
        terms: {
          'sup:L1': { x: 812, y: 100 },
          'sup:L2': { x: 840, y: 100 },
          'sup:L3': { x: 868, y: 100 },
          'sup:N': { x: 180, y: 740 },
          'sup:PE': { x: 840, y: 720 },
        },
        parts: {
          'f1:aux:95': { x: 180, y: 280 },
          'km1:aux:13': { x: 300, y: 480 },
          'km1:coil': { x: 180, y: 640 },
          'km2:coil': { x: 420, y: 640 },
        },
      },
    };
  }

  const base = starterProject('dol-lamp');
  const isVfd = kind === 'vfd';
  const components = base.components.map((c) => {
    if (c.id === 'q1') return { ...c, variant: isVfd ? 'C16' : 'C20', props: { ...c.props, ratedA: isVfd ? 16 : 20 } };
    if (c.id === 'km1') return { ...c, tag: isVfd ? 'Drive EN' : 'Bypass', props: { ...c.props, ratedA: isVfd ? 12 : 18 } };
    if (c.id === 'f1') return { ...c, props: { ...c.props, overloadMin: isVfd ? 8 : 11, overloadMax: isVfd ? 14 : 18, overloadSet: isVfd ? 11.2 : 14.5 } };
    if (c.id === 'm1') return { ...c, tag: isVfd ? 'VFD Motor' : 'Soft Motor', props: { ...c.props, kw: isVfd ? 5.5 : 7.5, fla: isVfd ? 11.2 : 14.5, ratedA: isVfd ? 11.2 : 14.5 } };
    if (c.id === 'hl1') return { ...c, tag: isVfd ? 'Drive RUN' : 'Running' };
    if (c.id === 'hl2') return { ...c, variant: isVfd ? 'blue' : 'amber', tag: isVfd ? 'DC Ready' : 'Ready' };
    return c;
  });
  return { ...base, name: title, template: 'custom', note, components };
}

/** Re-snap components cleanly onto the drafting grid and return wires to the clean orthogonal router. */
export function autoAlignProject(project: WBProject, step = 20): WBProject {
  const snap = (v: number) => Math.round(v / step) * step;
  return {
    ...project,
    components: project.components.map((c) => ({
      ...c,
      x: snap(c.x),
      y: snap(c.y),
    })),
    wires: project.wires.map((w) => ({ ...w, bend: 0, bendX: 0, bendY: 0, route: 'auto' as const })),
  };
}

/* --------------------------------- solver --------------------------------- */

class DSU {
  parent = new Map<string, string>();

  add(key: string) {
    if (!this.parent.has(key)) this.parent.set(key, key);
  }

  find(key: string): string {
    if (!this.parent.has(key)) this.parent.set(key, key);
    let root = key;
    while (this.parent.get(root) !== root) root = this.parent.get(root)!;
    let cur = key;
    while (this.parent.get(cur) !== root) {
      const next = this.parent.get(cur)!;
      this.parent.set(cur, root);
      cur = next;
    }
    return root;
  }

  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

function buildDSU(project: WBProject, runtime: WBRuntime, coilOn: Record<string, boolean>): DSU {
  const dsu = new DSU();
  const k = termKey;
  for (const c of project.components) {
    for (const t of terminalDefs(c)) dsu.add(k(c.id, t.term));
  }
  dsu.add(k('__sys', 'L1'));
  dsu.add(k('__sys', 'L2'));
  dsu.add(k('__sys', 'L3'));
  dsu.add(k('__sys', 'N'));

  for (const w of project.wires) dsu.union(k(w.from.comp, w.from.term), k(w.to.comp, w.to.term));

  for (const c of project.components) {
    const u = (a: string, b: string) => dsu.union(k(c.id, a), k(c.id, b));
    switch (c.kit) {
      case 'mcb':
        if (!runtime.mcbOpen[c.id]) {
          u('1', '2');
          u('3', '4');
          u('5', '6');
        }
        break;
      case 'overload':
        if (!runtime.overloadTripped[c.id]) {
          u('1', '2');
          u('3', '4');
          u('5', '6');
          u('95', '96');
        }
        break;
      case 'contactor': {
        const energized = !!coilOn[c.id] && !runtime.contactorTripped[c.id];
        const aux = c.props.aux ?? '1NO1NC';
        if (energized) {
          u('1', '2');
          u('3', '4');
          u('5', '6');
          if (aux === '1NO' || aux === '1NO1NC' || aux === '2NO2NC') u('13', '14');
          if (aux === '2NO2NC') u('33', '34');
        }
        if (aux === '1NO1NC' || aux === '2NO2NC') {
          if (!energized) u('21', '22');
        }
        if (aux === '2NO2NC' && !energized) u('41', '42');
        break;
      }
      case 'fuse':
        if (!runtime.fusesBlown[c.id]) u('1', '2');
        break;
      case 'pushbutton': {
        const pressed = !!runtime.pressed[c.id];
        if (c.variant === 'start') {
          if (pressed) u('3', '4');
        } else if (c.variant === 'float-no' || c.variant === 'selector') {
          if (pressed) u('13', '14');
        } else if (c.variant === 'float-nc') {
          if (!pressed) u('11', '12');
        } else if (!pressed) {
          u('1', '2');
        }
        break;
      }
      case 'el_switch': {
        if (c.variant === 'el-switch') {
          if (c.props.switchClosed || runtime.pressed[c.id]) u('1', '2');
        } else if (c.variant === 'el-pushbutton') {
          if (runtime.pressed[c.id]) u('1', '2');
        } else if (c.variant === 'el-fuse') {
          if (!runtime.fusesBlown[c.id]) u('1', '2');
        } else if (c.variant === 'dpdt-switch') {
          const pos = (c.props.dpdtPos ?? 0) === 1 || !!runtime.pressed[c.id];
          u('COM1', pos ? 'NO1' : 'NC1');
          u('COM2', pos ? 'NO2' : 'NC2');
        } else if (c.variant === 'el-relay') {
          if (coilOn[c.id]) u('COM', 'NO');
          else u('COM', 'NC');
        }
        break;
      }
      case 'el_comp': {
        if (c.variant === 'wattmeter') {
          u('I+', 'I-');
        }
        break;
      }
      default:
        break;
    }
  }
  return dsu;
}

export function solve(project: WBProject, runtime: WBRuntime, settings: WBSettings, coilHint?: Record<string, boolean>, clockSec = 0): WBSolved {
  const k = termKey;
  const supply = project.components.find((c) => c.kit === 'supply');
  const is1Ph = supply?.variant === '230V-1P' || supply?.variant === '120V-1P';
  const contactors = project.components.filter((c) => c.kit === 'contactor');
  const baseSupplyV = is1Ph ? (supply?.props.dcV ?? (supply?.variant === '120V-1P' ? 120 : 230)) : settings.supplyV;
  const effSupply = baseSupplyV * (runtime.overvoltage ? 1.15 : 1);
  const lineV = effSupply;
  const phaseV = is1Ph ? effSupply : effSupply / Math.sqrt(3);

  const coilOn: Record<string, boolean> = {};
  // A sealing (self-holding) relay has two stable states. Start from the previous coil state
  // so an energised contactor can hold itself through its 13–14 auxiliary contact.
  contactors.forEach((c) => { coilOn[c.id] = !!coilHint?.[c.id]; });
  let dsu = buildDSU(project, runtime, coilOn);

  const getPhaseRoots = (d: DSU) => {
    if (!supply) return { L1: null as string | null, L2: null as string | null, L3: null as string | null, N: null as string | null };
    const r = (name: string) => d.find(k(supply.id, name));
    if (is1Ph) {
      return {
        L1: r('L1') as string | null,
        L2: null as string | null,
        L3: null as string | null,
        N: r('N') as string | null,
      };
    }
    return {
      L1: r('L1') as string | null,
      L2: r('L2') as string | null,
      L3: runtime.phaseLoss ? null : (r('L3') as string | null),
      N: r('N') as string | null,
    };
  };

  for (let iter = 0; iter < 14; iter++) {
    dsu = buildDSU(project, runtime, coilOn);
    const { L1, L2, L3, N } = getPhaseRoots(dsu);
    const phaseSet = new Set([L1, L2, L3].filter(Boolean) as string[]);
    const stopComp = project.components.find((c) => c.id === 's1' && c.kit === 'pushbutton' && c.variant === 'stop');
    const autoCtrlLive = !!project.autoMode && !!stopComp && phaseSet.has(dsu.find(k(stopComp.id, '2')));
    const tPhase = runtime.timerPhase;
    const timerActive = !!project.autoMode && tPhase && tPhase !== 'idle';
    const next: Record<string, boolean> = { ...coilOn };
    let changed = false;
    for (const c of contactors) {
      const a1 = dsu.find(k(c.id, 'A1'));
      const a2 = dsu.find(k(c.id, 'A2'));
      let on = phaseSet.has(a1) && a2 === N && a1 !== N && !runtime.contactorTripped[c.id];
      if ((project.autoMode === 'star-delta' || project.autoMode === 'star-delta-manual') && (c.id === 'km2' || c.id === 'km3' || c.id === 'kt1')) {
        const km1Active = !!coilOn.km1 || !!next.km1;
        if (!km1Active) {
          on = false;
        } else if (c.id === 'kt1') {
          on = project.autoMode === 'star-delta' && !runtime.contactorTripped[c.id];
        } else if (tPhase === 'star') {
          on = c.id === 'km2' && !runtime.contactorTripped[c.id] && !coilOn.km3;
        } else if (tPhase === 'sd-pause') {
          on = false;
        } else if (tPhase === 'delta') {
          on = c.id === 'km3' && !runtime.contactorTripped[c.id] && !coilOn.km2;
        } else {
          // Initial / before first tick: keep STAR ready and prevent KM2/KM3 racing
          on = c.id === 'km2' && !runtime.contactorTripped[c.id] && !coilOn.km3;
        }
      } else if (project.autoMode === 'rev-auto' && (c.id === 'km1' || c.id === 'km2')) {
        if (!timerActive || tPhase === 'pause-rev' || tPhase === 'pause-fwd') {
          on = false;
        } else if (tPhase === 'fwd') {
          on = c.id === 'km1' && autoCtrlLive && !runtime.contactorTripped[c.id] && !coilOn.km2;
        } else if (tPhase === 'rev') {
          on = c.id === 'km2' && autoCtrlLive && !runtime.contactorTripped[c.id] && !coilOn.km1;
        }
      } else if (project.autoMode === 'rev-auto-manual' && timerActive && (c.id === 'km1' || c.id === 'km2')) {
        if (tPhase === 'pause-rev' || tPhase === 'pause-fwd') {
          on = false;
        } else if (tPhase === 'fwd') {
          on = c.id === 'km1' && autoCtrlLive && !runtime.contactorTripped[c.id] && !coilOn.km2;
        } else if (tPhase === 'rev') {
          on = c.id === 'km2' && autoCtrlLive && !runtime.contactorTripped[c.id] && !coilOn.km1;
        }
      } else if (project.autoMode === 'timed-seq' && (c.id === 'km2' || c.id === 'km3')) {
        const km1Active = !!coilOn.km1 || !!next.km1;
        if (!km1Active || runtime.contactorTripped[c.id]) {
          on = false;
        } else if (c.id === 'km2') {
          on = tPhase === 'seq-2' || tPhase === 'seq-3';
        } else if (c.id === 'km3') {
          on = tPhase === 'seq-3';
        }
      } else if (project.autoMode === 'off-delay' && c.id === 'km1') {
        if (tPhase === 'off-delay' && !runtime.contactorTripped[c.id]) {
          on = true;
        }
      } else if (project.autoMode === 'cyclic' && c.id === 'km1') {
        if (tPhase === 'cyc-run' && !runtime.contactorTripped[c.id]) {
          on = true;
        } else if (tPhase === 'cyc-pause') {
          on = false;
        }
      } else if (project.autoMode === 'traffic') {
        const s0 = project.components.find((x) => x.id === 's0');
        const autoOn = !!s0 && !!runtime.pressed[s0.id];
        if (!autoOn || runtime.contactorTripped[c.id]) {
          on = false;
        } else if (c.id === 'km1') {
          on = tPhase === 'tl-red' || tPhase === 'tl-red-amber';
        } else if (c.id === 'km2') {
          on = tPhase === 'tl-red-amber' || tPhase === 'tl-amber';
        } else if (c.id === 'km3') {
          on = tPhase === 'tl-green';
        }
      }
      if (on !== !!next[c.id]) {
        next[c.id] = on;
        changed = true;
      }
    }
    for (const c of contactors) coilOn[c.id] = !!next[c.id];
    if (!changed) break;
  }
  dsu = buildDSU(project, runtime, coilOn);

  const roots: Record<string, string> = {};
  for (const c of project.components) {
    for (const t of terminalDefs(c)) roots[k(c.id, t.term)] = dsu.find(k(c.id, t.term));
  }

  const { L1, L2, L3, N } = getPhaseRoots(dsu);
  const rootPhase: Record<string, PhaseLabel> = {};
  if (L1) rootPhase[L1] = 'L1';
  if (L2) rootPhase[L2] = 'L2';
  if (L3) rootPhase[L3] = 'L3';
  const phaseRootList = [L1, L2, L3].filter(Boolean) as string[];
  const phaseCollision = new Set(phaseRootList).size !== phaseRootList.length;
  const neutralCollision = N != null && phaseRootList.some((r) => r === N);
  const shortCircuit = runtime.shortFault || phaseCollision || neutralCollision;

  const motors: WBSolved['motors'] = {};
  const isStarDelta = project.autoMode === 'star-delta' || project.autoMode === 'star-delta-manual';
  const sdStar = isStarDelta && !!coilOn.km2 && !coilOn.km3;
  const sdOpen = isStarDelta && !coilOn.km2 && !coilOn.km3;
  for (const c of project.components) {
    if (c.kit !== 'motor') continue;
    const seq: (PhaseLabel | undefined)[] = ['U', 'V', 'W'].map((t) => rootPhase[roots[k(c.id, t)]]);
    const labels = new Set(seq.filter(Boolean) as PhaseLabel[]);
    const phases = labels.size;
    const fla = c.props.fla ?? 6.8;
    if (phases >= 2 && !sdOpen) {
      let dir: 1 | -1 | 0 = 1;
      if (phases === 3) {
        const key = seq.join(',');
        dir = key === 'L3,L2,L1' || key === 'L2,L1,L3' || key === 'L1,L3,L2' ? -1 : 1;
      }
      const baseV = phases === 3 ? lineV : lineV * 0.5;
      const voltage = sdStar ? phaseV : baseV;
      const starFactor = sdStar ? 0.34 : 1;
      const current = fla * settings.loadPct * (lineV / 415) * (phases === 3 ? 1 : 1.25) * starFactor;
      const rpm = phases === 3 ? (sdStar ? 1360 : 1440) * Math.max(0.2, Math.min(1.25, settings.loadPct)) : 980;
      motors[c.id] = { on: true, phases, voltage, current, rpm, dir };
    } else {
      motors[c.id] = { on: false, phases, voltage: 0, current: 0, rpm: 0, dir: 0 };
    }
  }

  const analogSolved = solveAnalogNetwork(project, runtime, settings, roots, rootPhase, N, (key) => dsu.find(key), clockSec);

  const lamps: Record<string, boolean> = {};
  for (const c of project.components) {
    if (c.kit !== 'lamp') continue;
    const r1 = roots[k(c.id, 'X1')];
    const r2 = roots[k(c.id, 'X2')];
    if (!r1 || !r2 || r1 === r2) {
      lamps[c.id] = false;
      continue;
    }
    const mainsLit = (!!rootPhase[r1] && r2 === N) || (!!rootPhase[r2] && r1 === N);
    if (mainsLit) {
      lamps[c.id] = true;
      continue;
    }
    // Also support lamps driven by closed DC/AC analog branches ONLY when both X1 and X2 have closed return paths
    const v1 = analogSolved.nodeV[r1];
    const v2 = analogSolved.nodeV[r2];
    const dcDv = v1 !== undefined && v2 !== undefined ? Math.abs(v1 - v2) : 0;
    const ac1 = analogSolved.nodeAcV[r1];
    const ac2 = analogSolved.nodeAcV[r2];
    const ref1 = r1 === N || v1 !== undefined || ac1 !== undefined || !!rootPhase[r1];
    const ref2 = r2 === N || v2 !== undefined || ac2 !== undefined || !!rootPhase[r2];
    const acDv = ref1 && ref2 ? Math.abs((ac1 ?? 0) - (ac2 ?? 0)) : 0;
    const threshold = Math.max(6, (c.props.coilV ?? 230) * 0.25);
    lamps[c.id] = dcDv >= threshold || acDv >= threshold;
  }

  const digitalSolved = solveDigitalNetwork(
    project,
    runtime,
    roots,
    analogSolved.nodeV,
    analogSolved.nodeAcV,
    analogSolved.nodeFreq,
    analogSolved.analog,
    clockSec,
  );

  return {
    roots,
    coils: coilOn,
    motors,
    lamps,
    rootPhase,
    rootNeutral: N != null,
    neutralRoot: N,
    shortCircuit,
    supplyV: effSupply,
    lineV,
    phaseV,
    ...analogSolved,
    ...digitalSolved,
  };
}

export function netState(solved: WBSolved, comp: string, term: string): 'live' | 'neutral' | 'off' {
  const root = solved.roots[termKey(comp, term)];
  if (!root) return 'off';
  if (solved.rootPhase[root]) return 'live';
  if (root === solved.neutralRoot) return 'neutral';
  if (solved.nodeLogic[root] === true) return 'live';
  if (solved.nodeLogic[root] === false) return 'neutral';
  if (solved.nodeV[root] !== undefined && Math.abs(solved.nodeV[root]) > 0.05) return 'live';
  if (solved.nodeAcV[root] !== undefined && solved.nodeAcV[root] > 0.05) return 'live';
  if (solved.nodeV[root] === 0) return 'neutral';
  return 'off';
}

export function phaseAt(solved: WBSolved, comp: string, term: string): PhaseLabel | null {
  const root = solved.roots[termKey(comp, term)];
  return root ? solved.rootPhase[root] ?? null : null;
}

export function isNeutralAt(solved: WBSolved, comp: string, term: string): boolean {
  const root = solved.roots[termKey(comp, term)];
  return !!root && root === solved.neutralRoot;
}

export function voltageBetween(solved: WBSolved, compA: string, termA: string, compB: string, termB: string): number {
  const ra = solved.roots[termKey(compA, termA)];
  const rb = solved.roots[termKey(compB, termB)];
  if (!ra || !rb || ra === rb) return 0;
  const va = solved.nodeV[ra];
  const vb = solved.nodeV[rb];
  const acA = solved.nodeAcV[ra];
  const acB = solved.nodeAcV[rb];
  const pa: string | null = solved.rootPhase[ra] ?? (ra === solved.neutralRoot ? 'N' : null);
  const pb: string | null = solved.rootPhase[rb] ?? (rb === solved.neutralRoot ? 'N' : null);
  if (pa && pb) {
    if (pa === pb) return 0;
    if (pa === 'N' || pb === 'N') return Math.round(solved.phaseV * 10) / 10;
    return Math.round(solved.lineV * 10) / 10;
  }
  if (va !== undefined && vb !== undefined) return Math.round(Math.abs(va - vb) * 100) / 100;
  if (acA !== undefined && acA > 0 && (vb === 0 || pb === 'N' || rb === solved.neutralRoot)) return Math.round(acA * 100) / 100;
  if (acB !== undefined && acB > 0 && (va === 0 || pa === 'N' || ra === solved.neutralRoot)) return Math.round(acB * 100) / 100;
  return 0;
}

function passiveEdgesForComp(c: WBComp): [string, string, number][] {
  const out: [string, string, number][] = [];
  switch (c.kit) {
    case 'contactor':
      out.push(['A1', 'A2', 178]);
      break;
    case 'lamp':
      out.push(['X1', 'X2', 1210]);
      break;
    case 'motor':
      out.push(['U', 'V', 14.5], ['V', 'W', 14.5], ['U', 'W', 14.5]);
      break;
    case 'inductor':
      out.push(['1', '2', 1.2]);
      break;
    case 'resistor': {
      const rTot = Math.max(1, c.props.resistance ?? 1000);
      if (c.variant === 'potentiometer' || c.variant === 'trimmer' || c.variant === 'divider') {
        const pct = Math.min(99, Math.max(1, c.props.positionPct ?? 50)) / 100;
        out.push(['1', 'W', Math.round(rTot * (1 - pct))], ['W', '2', Math.round(rTot * pct)], ['1', '2', rTot]);
      } else {
        out.push(['1', '2', rTot]);
      }
      break;
    }
    case 'sensor':
      if (c.variant === 'thermistor-ntc' || c.variant === 'thermistor-ptc' || c.variant === 'ldr') {
        out.push(['1', '2', sensorResistanceOhm(c)]);
      } else if (c.variant === 'potentiometer') {
        const rTot = Math.max(10, c.props.resistance ?? 10000);
        const pct = Math.min(99, Math.max(1, c.props.positionPct ?? 50)) / 100;
        out.push(['VCC', 'SIG', Math.round(rTot * (1 - pct))], ['SIG', 'GND', Math.round(rTot * pct)], ['VCC', 'GND', rTot]);
      } else if (c.variant === 'shutoff-valve' && c.props.valveOpen !== false) {
        out.push(['P1', 'P2', 0.1]);
      }
      break;
    case 'dc_machine':
      out.push(['A1', 'A2', c.props.raOhm ?? 1.2], ['F1', 'F2', c.props.rfOhm ?? 180]);
      break;
    case 'dc_part':
      if (c.variant === 'field-winding' || c.variant === 'field-pole') out.push(['F1', 'F2', c.props.rfOhm ?? 180]);
      else if (c.variant === 'auxiliary-pole') out.push(['B1', 'B2', c.props.resistance ?? 0.35]);
      else if (c.variant === 'armature-winding' || c.variant === 'armature-core' || c.variant === 'commutator' || c.variant === 'brushes') {
        out.push(['A1', 'A2', c.props.raOhm ?? 1.2]);
      }
      break;
    case 'el_switch':
      if (c.variant === 'bulb') out.push(['X1', 'X2', c.props.resistance ?? 48]);
      else if (c.variant === 'buzzer') out.push(['+', '-', 32]);
      else if (c.variant === 'el-relay') out.push(['A1', 'A2', 185]);
      break;
    case 'transformer':
      out.push(['P1', 'P2', 24]);
      if (c.variant === 'center-tap') out.push(['S1', 'CT', 2.4], ['CT', 'S2', 2.4], ['S1', 'S2', 4.8]);
      else out.push(['S1', 'S2', 3.6]);
      break;
    default:
      break;
  }
  return out;
}

export function resistanceBetween(project: WBProject, solved: WBSolved, a: WBTerminal, b: WBTerminal): number {
  const ra = solved.roots[termKey(a.comp, a.term)];
  const rb = solved.roots[termKey(b.comp, b.term)];
  if (!ra || !rb) return Infinity;
  if (ra === rb) return 0;

  // Shortest resistance path over DSU roots (wire/closed-switch classes) + passive 2-terminal branches
  const adj = new Map<string, { to: string; r: number }[]>();
  const addEdge = (u: string, v: string, r: number) => {
    if (!u || !v || u === v || !Number.isFinite(r)) return;
    if (!adj.has(u)) adj.set(u, []);
    if (!adj.has(v)) adj.set(v, []);
    adj.get(u)!.push({ to: v, r });
    adj.get(v)!.push({ to: u, r });
  };
  for (const c of project.components) {
    for (const [t1, t2, r] of passiveEdgesForComp(c)) {
      const r1 = solved.roots[termKey(c.id, t1)];
      const r2 = solved.roots[termKey(c.id, t2)];
      if (r1 && r2) addEdge(r1, r2, r);
    }
  }

  const dist = new Map<string, number>([[ra, 0]]);
  const visited = new Set<string>();
  const queue: string[] = [ra];
  while (queue.length > 0) {
    queue.sort((u, v) => (dist.get(u) ?? Infinity) - (dist.get(v) ?? Infinity));
    const u = queue.shift()!;
    if (u === rb) return dist.get(u) ?? Infinity;
    if (visited.has(u)) continue;
    visited.add(u);
    const dU = dist.get(u) ?? Infinity;
    for (const e of adj.get(u) ?? []) {
      const alt = dU + e.r;
      if (alt < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, alt);
        queue.push(e.to);
      }
    }
  }
  return Infinity;
}

export function defaultRuntime(): WBRuntime {
  return {
    pressed: {},
    mcbOpen: {},
    overloadTripped: {},
    contactorTripped: {},
    fusesBlown: {},
    shortFault: false,
    overvoltage: false,
    phaseLoss: false,
  };
}

export function emptyProject(): WBProject {
  return { name: 'Untitled circuit', template: 'custom', components: [], wires: [] };
}

/** Jog & Continuous Run: selector S0, STOP S1, continuous START S2 (latched), and momentary JOG S3 (bypasses seal-in). */
function jogRunProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 840, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C16', x: 840, y: 200, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 840, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'Motor' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 840, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 840, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 200, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 200, y: 360, rotation: 0, props: {}, tag: 'Stop' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 200, y: 480, rotation: 0, props: {}, tag: 'Run' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'start', x: 480, y: 480, rotation: 0, props: {}, tag: 'Jog' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 600, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'Run' },
  ];
  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
    // Continuous RUN path (latched through KM1 13-14)
    { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
    { from: ['s2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['km1', '14'], to: ['s2', '4'], color: 'red' },
    // Momentary JOG path (holds only while S3 is pressed)
    { from: ['f1', '96'], to: ['s3', '3'], color: 'orange' },
    { from: ['s3', '4'], to: ['km1', 'A1'], color: 'orange' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    note: note ?? 'Press S2 (Run) to latch continuous operation, or hold S3 (Jog) for momentary inching.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 812, y: 100 }, 'sup:L2': { x: 840, y: 100 }, 'sup:L3': { x: 868, y: 100 }, 'sup:N': { x: 200, y: 740 }, 'sup:PE': { x: 840, y: 720 } },
      parts: { 'f1:aux:95': { x: 200, y: 260 }, 'km1:aux:13': { x: 340, y: 480 }, 'km1:coil': { x: 200, y: 640 } },
    },
  };
}

/** Control from two stations: STOP1 (S1) + STOP2 (S3) in series; START1 (S2) + START2 (S4) in parallel with KM1 seal-in. */
function twoPlacesProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 840, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C16', x: 840, y: 200, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 840, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'Motor' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 840, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 840, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 200, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 200, y: 340, rotation: 0, props: {}, tag: 'Stop 1' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'stop', x: 200, y: 420, rotation: 0, props: {}, tag: 'Stop 2' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 200, y: 520, rotation: 0, props: {}, tag: 'Start 1' },
    { id: 's4', kit: 'pushbutton', label: '-S4', variant: 'start', x: 340, y: 520, rotation: 0, props: {}, tag: 'Start 2' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 600, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'Running' },
  ];
  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    // Series STOP1 & STOP2
    { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
    { from: ['s1', '2'], to: ['s3', '1'], color: 'red' },
    // Parallel START1, START2, and KM1 13-14 seal-in
    { from: ['s3', '2'], to: ['s2', '3'], color: 'red' },
    { from: ['s3', '2'], to: ['s4', '3'], color: 'red' },
    { from: ['s3', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['s2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['s4', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    note: note ?? 'Two control stations: STOP 1 & STOP 2 wired in series; START 1 & START 2 wired in parallel.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 812, y: 100 }, 'sup:L2': { x: 840, y: 100 }, 'sup:L3': { x: 868, y: 100 }, 'sup:N': { x: 200, y: 740 }, 'sup:PE': { x: 840, y: 720 } },
      parts: { 'f1:aux:95': { x: 200, y: 260 }, 'km1:aux:13': { x: 480, y: 520 }, 'km1:coil': { x: 200, y: 640 } },
    },
  };
}

/** Forward / Reverse with end-travel NC limit switches SQ1 (FWD) and SQ2 (REV). */
function revLimitsProject(title: string, note?: string): WBProject {
  const proj = reversingProject(title, 'reversing-lamps', note ?? 'KM1 (FWD) and KM2 (REV) cross-interlocked with end-of-travel NC limit switches SQ1 and SQ2.');
  const components: WBComp[] = [
    ...proj.components,
    { id: 'sq1', kit: 'pushbutton', label: '-SQ1', variant: 'float-nc', x: 180, y: 590, rotation: 0, props: { role: 'limit' }, tag: 'FWD Limit' },
    { id: 'sq2', kit: 'pushbutton', label: '-SQ2', variant: 'float-nc', x: 400, y: 590, rotation: 0, props: { role: 'limit' }, tag: 'REV Limit' },
  ];
  const wires = proj.wires.filter((w) => !(w.from.comp === 'km2' && w.from.term === '22' && w.to.comp === 'km1' && w.to.term === 'A1') && !(w.from.comp === 'km1' && w.from.term === '22' && w.to.comp === 'km2' && w.to.term === 'A1'));
  const extra: WireSeed[] = [
    { from: ['km2', '22'], to: ['sq1', '11'], color: 'red' },
    { from: ['sq1', '12'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', '22'], to: ['sq2', '11'], color: 'orange' },
    { from: ['sq2', '12'], to: ['km2', 'A1'], color: 'orange' },
  ];
  const maxN = Math.max(0, ...wires.map((w) => w.number));
  const extraWires = buildWires(extra).map((w, i) => ({ ...w, number: maxN + i + 1 }));
  return {
    ...proj,
    machine: 'crane',
    components,
    wires: [...wires, ...extraWires],
    sch: proj.sch
      ? {
          terms: proj.sch.terms,
          parts: {
            ...proj.sch.parts,
            'km2:aux:21': { x: 180, y: 520 },
            'km1:aux:21': { x: 400, y: 520 },
            'km1:coil': { x: 180, y: 690 },
            'km2:coil': { x: 400, y: 690 },
          },
        }
      : undefined,
  };
}

/** Dahlander two-speed starter: LOW (KM1, 750 RPM) and HIGH (KM2/KM3, 1500 RPM) with electrical interlocks. */
function twoSpeedProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 920, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C20', x: 920, y: 200, rotation: 0, props: { ratedA: 20 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 840, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'LOW 4P' },
    { id: 'km2', kit: 'contactor', label: '-KM2', variant: '16A|2NO2NC', x: 1020, y: 340, rotation: 0, props: { ratedA: 16, aux: '2NO2NC', coilV: 230 }, tag: 'HIGH 2P' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 840, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '4kW', x: 920, y: 620, rotation: 0, props: { kw: 4, fla: 7.5, ratedA: 7.5, coilV: 415 }, tag: '2-Speed' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 180, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 180, y: 340, rotation: 0, props: {}, tag: 'Stop' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 180, y: 440, rotation: 0, props: {}, tag: 'LOW' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'start', x: 400, y: 440, rotation: 0, props: {}, tag: 'HIGH' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 560, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'LOW' },
    { id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 660, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'HIGH' },
  ];
  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km2', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km2', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km2', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['km2', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['km2', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['km2', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['s1', '1'], color: 'red' },
    // LOW speed branch
    { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
    { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['s2', '4'], to: ['km2', '21'], color: 'red' },
    { from: ['km1', '14'], to: ['km2', '21'], color: 'red' },
    { from: ['km2', '22'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    // HIGH speed branch
    { from: ['s1', '2'], to: ['s3', '3'], color: 'orange' },
    { from: ['s1', '2'], to: ['km2', '13'], color: 'orange' },
    { from: ['s3', '4'], to: ['km1', '21'], color: 'orange' },
    { from: ['km2', '14'], to: ['km1', '21'], color: 'orange' },
    { from: ['km1', '22'], to: ['km2', 'A1'], color: 'orange' },
    { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
    // Speed lamps
    { from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km2', 'A1'], to: ['hl2', 'X1'], color: 'orange' },
    { from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    note: note ?? 'Select LOW (KM1, 750 RPM) or HIGH (KM2, 1500 RPM). Cross-interlocked so both speeds never energize together.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 892, y: 100 }, 'sup:L2': { x: 920, y: 100 }, 'sup:L3': { x: 948, y: 100 }, 'sup:N': { x: 180, y: 740 }, 'sup:PE': { x: 920, y: 720 } },
      parts: {
        'f1:aux:95': { x: 180, y: 260 },
        'km1:aux:13': { x: 280, y: 440 },
        'km2:aux:21': { x: 180, y: 540 },
        'km1:coil': { x: 180, y: 660 },
        'km2:aux:13': { x: 500, y: 440 },
        'km1:aux:21': { x: 400, y: 540 },
        'km2:coil': { x: 400, y: 660 },
      },
    },
  };
}

/** Sequential interlock starter: M1 starts independently; M2 requires KM1 33-34 permissive. */
function sequentialProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY', variant: '415V', x: 920, y: 100, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: '-Q1', variant: 'C20', x: 920, y: 200, rotation: 0, props: { ratedA: 20 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|2NO2NC', x: 820, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'M1' },
    { id: 'km2', kit: 'contactor', label: '-KM2', variant: '12A|2NO2NC', x: 1020, y: 340, rotation: 0, props: { ratedA: 12, aux: '2NO2NC', coilV: 230 }, tag: 'M2' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 820, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'f2', kit: 'overload', label: '-F2', variant: '5.5-8', x: 1020, y: 480, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 6.8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 820, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor 1' },
    { id: 'm2', kit: 'motor', label: '-M2', variant: '3kW', x: 1020, y: 620, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor 2' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 160, y: 160, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 160, y: 360, rotation: 0, props: {}, tag: 'Stop All' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'start', x: 160, y: 480, rotation: 0, props: {}, tag: 'Start M1' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'start', x: 420, y: 480, rotation: 0, props: {}, tag: 'Start M2' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 580, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'M1' },
    { id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 680, y: 660, rotation: 0, props: { coilV: 230 }, tag: 'M2' },
  ];
  const seeds: WireSeed[] = [
    // Power M1
    { from: ['sup', 'L1'], to: ['q1', '1'], color: 'brown' },
    { from: ['sup', 'L2'], to: ['q1', '3'], color: 'black' },
    { from: ['sup', 'L3'], to: ['q1', '5'], color: 'grey' },
    { from: ['q1', '2'], to: ['km1', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km1', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km1', '5'], color: 'grey' },
    { from: ['km1', '2'], to: ['f1', '1'], color: 'brown' },
    { from: ['km1', '4'], to: ['f1', '3'], color: 'black' },
    { from: ['km1', '6'], to: ['f1', '5'], color: 'grey' },
    { from: ['f1', '2'], to: ['m1', 'U'], color: 'brown' },
    { from: ['f1', '4'], to: ['m1', 'V'], color: 'black' },
    { from: ['f1', '6'], to: ['m1', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
    // Power M2
    { from: ['q1', '2'], to: ['km2', '1'], color: 'brown' },
    { from: ['q1', '4'], to: ['km2', '3'], color: 'black' },
    { from: ['q1', '6'], to: ['km2', '5'], color: 'grey' },
    { from: ['km2', '2'], to: ['f2', '1'], color: 'brown' },
    { from: ['km2', '4'], to: ['f2', '3'], color: 'black' },
    { from: ['km2', '6'], to: ['f2', '5'], color: 'grey' },
    { from: ['f2', '2'], to: ['m2', 'U'], color: 'brown' },
    { from: ['f2', '4'], to: ['m2', 'V'], color: 'black' },
    { from: ['f2', '6'], to: ['m2', 'W'], color: 'grey' },
    { from: ['sup', 'PE'], to: ['m2', 'PE'], color: 'pe' },
    // Control M1
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['f1', '95'], color: 'red' },
    { from: ['f1', '96'], to: ['f2', '95'], color: 'red' },
    { from: ['f2', '96'], to: ['s1', '1'], color: 'red' },
    { from: ['s1', '2'], to: ['s2', '3'], color: 'red' },
    { from: ['s1', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['s2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    // Control M2 — permissive via KM1 33-34!
    { from: ['s1', '2'], to: ['km1', '33'], color: 'orange' },
    { from: ['km1', '34'], to: ['s3', '3'], color: 'orange' },
    { from: ['km1', '34'], to: ['km2', '13'], color: 'orange' },
    { from: ['s3', '4'], to: ['km2', 'A1'], color: 'orange' },
    { from: ['km2', '14'], to: ['km2', 'A1'], color: 'orange' },
    { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km1', 'A1'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km2', 'A1'], to: ['hl2', 'X1'], color: 'orange' },
    { from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    note: note ?? 'Start M1 first. KM1 33–34 enables the Start M2 button; stopping M1 stops both motors.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 892, y: 100 }, 'sup:L2': { x: 920, y: 100 }, 'sup:L3': { x: 948, y: 100 }, 'sup:N': { x: 160, y: 740 }, 'sup:PE': { x: 920, y: 720 } },
      parts: {
        'f1:aux:95': { x: 160, y: 240 },
        'f2:aux:95': { x: 160, y: 300 },
        'km1:aux:13': { x: 280, y: 480 },
        'km1:coil': { x: 160, y: 660 },
        'km1:aux:33': { x: 420, y: 380 },
        'km2:aux:13': { x: 540, y: 480 },
        'km2:coil': { x: 420, y: 660 },
      },
    },
  };
}

/** Timed sequential starter: START energizes M1 immediately, then timer starts M2 after 3 s and M3 after 6 s. */
function timedSeqProject(title: string, note?: string): WBProject {
  const base = sequentialProject(title, note ?? 'Automatic timed sequence: M1 starts immediately, then M2 after 3 s.');
  return {
    ...base,
    autoMode: 'timed-seq',
    timerCfg: { fwdS: 4, pauseS: 0, revS: 0 },
  };
}

/** Off-delay fan: runs immediately on Start; pressing Stop starts an 8 s off-delay run-on before stopping. */
function offDelayProject(title: string, note?: string): WBProject {
  const base = starterProject('dol-lamp');
  const components = base.components.map((c) => (c.id === 'm1' ? { ...c, tag: 'Fan' } : c.id === 'km1' ? { ...c, tag: 'Fan' } : c));
  return {
    ...base,
    name: title,
    template: 'custom',
    autoMode: 'off-delay',
    timerCfg: { fwdS: 0, pauseS: 6, revS: 0 },
    note: note ?? 'Press Start to run the fan. Press Stop to begin the 6 s off-delay countdown before shutdown.',
    components,
  };
}

/** Cyclic run/pause relay: alternates RUN (4 s) and PAUSE (2 s) automatically while AUTO S0 is ON. */
function cyclicProject(title: string, note?: string): WBProject {
  const base = starterProject('dol-lamp');
  const components: WBComp[] = [
    ...base.components.filter((c) => c.id !== 'sb2'),
    { id: 's0', kit: 'pushbutton', label: '-S0', variant: 'selector', x: 220, y: 480, rotation: 0, props: {}, tag: 'Auto' },
  ];
  const wires = base.wires.map((w) => ({
    ...w,
    from: w.from.comp === 'sb2' ? { comp: 's0', term: w.from.term === '3' ? '13' : '14' } : w.from,
    to: w.to.comp === 'sb2' ? { comp: 's0', term: w.to.term === '3' ? '13' : '14' } : w.to,
  }));
  return {
    ...base,
    name: title,
    template: 'custom',
    autoMode: 'cyclic',
    timerCfg: { fwdS: 4, pauseS: 2, revS: 0 },
    note: note ?? 'Switch S0 ON to cycle automatically: RUN 4 s → PAUSE 2 s → repeat.',
    components,
    wires,
  };
}

/** Traffic Lights controller — NO MOTOR! 3 signal lamps (Red, Amber, Green) sequenced automatically. */
function trafficProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: '230V 1~', variant: '230V', x: 180, y: 100, rotation: 0, props: { ratedA: 16, coilV: 230 } },
    { id: 'fu2', kit: 'fuse', label: '-FU1', variant: '4A', x: 180, y: 200, rotation: 0, props: { ratedA: 4 } },
    { id: 's0', kit: 'pushbutton', label: '-S0', variant: 'selector', x: 180, y: 340, rotation: 0, props: {}, tag: 'Auto' },
    { id: 'km1', kit: 'contactor', label: '-K1', variant: '12A|1NO1NC', x: 340, y: 480, rotation: 0, props: { ratedA: 10, aux: '1NO1NC', coilV: 230 }, tag: 'RED' },
    { id: 'km2', kit: 'contactor', label: '-K2', variant: '12A|1NO1NC', x: 500, y: 480, rotation: 0, props: { ratedA: 10, aux: '1NO1NC', coilV: 230 }, tag: 'AMBER' },
    { id: 'km3', kit: 'contactor', label: '-K3', variant: '12A|1NO1NC', x: 660, y: 480, rotation: 0, props: { ratedA: 10, aux: '1NO1NC', coilV: 230 }, tag: 'GREEN' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'red', x: 340, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'RED' },
    { id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 500, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'AMBER' },
    { id: 'hl3', kit: 'lamp', label: '-H3', variant: 'green', x: 660, y: 640, rotation: 0, props: { coilV: 230 }, tag: 'GREEN' },
  ];
  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['s0', '13'], color: 'red' },
    { from: ['s0', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['s0', '14'], to: ['km2', 'A1'], color: 'orange' },
    { from: ['s0', '14'], to: ['km3', 'A1'], color: 'orange' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km2', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['km3', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['s0', '14'], to: ['km1', '13'], color: 'red' },
    { from: ['km1', '14'], to: ['hl1', 'X1'], color: 'red' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['s0', '14'], to: ['km2', '13'], color: 'orange' },
    { from: ['km2', '14'], to: ['hl2', 'X1'], color: 'orange' },
    { from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['s0', '14'], to: ['km3', '13'], color: 'orange' },
    { from: ['km3', '14'], to: ['hl3', 'X1'], color: 'orange' },
    { from: ['hl3', 'X2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    machine: 'traffic',
    autoMode: 'traffic',
    timerCfg: { fwdS: 4, pauseS: 1.5, revS: 4 },
    note: note ?? 'Automatic traffic signal sequence (no motor): RED → RED+AMBER → GREEN → AMBER.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 180, y: 100 }, 'sup:N': { x: 180, y: 740 } },
      parts: {
        'km1:coil': { x: 340, y: 500 },
        'km2:coil': { x: 500, y: 500 },
        'km3:coil': { x: 660, y: 500 },
      },
    },
  };
}

/** 24 V DC control & load board — NO 3-phase AC motor! */
function dcCircuitProject(title: string, note?: string): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: '24V DC', variant: '24VDC', x: 240, y: 100, rotation: 0, props: { ratedA: 10, coilV: 24 } },
    { id: 'fu2', kit: 'fuse', label: '-F1', variant: '2A', x: 240, y: 200, rotation: 0, props: { ratedA: 2 } },
    { id: 's1', kit: 'pushbutton', label: '-S1', variant: 'selector', x: 240, y: 380, rotation: 0, props: {}, tag: 'LED' },
    { id: 's2', kit: 'pushbutton', label: '-S2', variant: 'selector', x: 420, y: 380, rotation: 0, props: {}, tag: 'Beacon' },
    { id: 's3', kit: 'pushbutton', label: '-S3', variant: 'selector', x: 600, y: 380, rotation: 0, props: {}, tag: 'Relay' },
    { id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 240, y: 580, rotation: 0, props: { coilV: 24 }, tag: 'LED' },
    { id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 420, y: 580, rotation: 0, props: { coilV: 24 }, tag: 'Beacon' },
    { id: 'km1', kit: 'contactor', label: '-K1', variant: '12A|1NO1NC', x: 600, y: 580, rotation: 0, props: { ratedA: 10, aux: '1NO1NC', coilV: 24 }, tag: 'DC Relay' },
  ];
  const seeds: WireSeed[] = [
    { from: ['sup', 'L1'], to: ['fu2', '1'], color: 'red' },
    { from: ['fu2', '2'], to: ['s1', '13'], color: 'red' },
    { from: ['fu2', '2'], to: ['s2', '13'], color: 'red' },
    { from: ['fu2', '2'], to: ['s3', '13'], color: 'red' },
    { from: ['s1', '14'], to: ['hl1', 'X1'], color: 'orange' },
    { from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['s2', '14'], to: ['hl2', 'X1'], color: 'orange' },
    { from: ['hl2', 'X2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['s3', '14'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
  ];
  return {
    name: title,
    template: 'custom',
    note: note ?? '24 V DC supply feeding three independent parallel branches: LED, Beacon, and DC Relay coil.',
    components,
    wires: buildWires(seeds),
    sch: {
      terms: { 'sup:L1': { x: 240, y: 100 }, 'sup:N': { x: 240, y: 720 } },
      parts: { 'km1:coil': { x: 600, y: 580 } },
    },
  };
}

/** Single-phase 230 V AC capacitor-run motor starter (Steinmetz / 1~ L1 + N + PE). */
function singlePhaseCapProject(title: string, note?: string): WBProject {
  const base = starterProject('dol-lamp');
  const components = base.components.map((c) => {
    if (c.id === 'sup') return { ...c, label: '230V 1~', variant: '230V', props: { ratedA: 32, coilV: 230 } };
    if (c.id === 'm1') return { ...c, tag: '1~ Cap 45µF', props: { kw: 1.5, fla: 8.5, ratedA: 8.5, coilV: 230 } };
    if (c.id === 'km1') return { ...c, tag: '1~ Motor' };
    return c;
  });
  return {
    ...base,
    name: title,
    template: 'custom',
    note: note ?? 'Single-phase 230 V AC motor starter with 45 µF run capacitor phase-shift connection.',
    components,
  };
}

/** Maps every example circuit to its own authentic project in the editor. */
export function exampleProject(title: string, kind: string, note?: string): WBProject {
  const track = trackExampleProject(title, kind, note);
  if (track) return track;
  if (kind === 'tank' || kind === 'plc-tank') return waterTankProject(title, note);
  if (kind === 'traffic') return trafficProject(title, note);
  if (kind === 'dc') return dcCircuitProject(title, note);
  if (kind === 'single-phase') return singlePhaseCapProject(title, note);
  if (kind === 'jog-run') return jogRunProject(title, note);
  if (kind === 'two-places') return twoPlacesProject(title, note);
  if (kind === 'limits') return revLimitsProject(title, note);
  if (kind === 'dahlander') return twoSpeedProject(title, note);
  if (kind === 'sequential') return sequentialProject(title, note);
  if (kind === 'timed-sequential') return timedSeqProject(title, note);
  if (kind === 'off-delay') return offDelayProject(title, note);
  if (kind === 'cyclic') return cyclicProject(title, note);
  if (kind === 'reversing' || kind === 'reversing-lamps' || kind === 'reversing-auto' || kind === 'reversing-auto-manual') {
    return reversingProject(title, kind, note);
  }
  if (kind === 'star-delta' || kind === 'auto-star-delta' || kind === 'star-delta-lamps') {
    return starDeltaProject(title, kind, note);
  }
  if (kind === 'soft-starter' || kind === 'vfd' || kind === 'slip-ring') {
    return driveStarterProject(title, kind, note);
  }
  const tpl: TemplateKey = kind === 'jog' ? 'jog' : kind === 'lamps' || kind === 'dol-lamp' ? 'dol-lamp' : 'dol';
  const project = starterProject(tpl);
  const machine: MachineKey | undefined =
    kind === 'conveyor' ? 'conveyor'
      : kind === 'crane' ? 'crane'
        : kind === 'lift' ? 'lift'
          : undefined;
  const tagMap: Record<MachineKey, string> = { tank: 'Pump', conveyor: 'Conveyor', crane: 'Hoist', lift: 'Lift', traffic: 'Signal' };
  const tag = machine ? tagMap[machine] : 'Motor';
  const components = project.components.map((c) => (c.id === 'km1' ? { ...c, tag } : c.id === 'm1' ? { ...c, tag } : c));
  return { ...project, name: title, template: 'custom', machine, note, components };
}

/* Circuit Studio data model and circuit solver. */

export type Kit = 'supply' | 'mcb' | 'contactor' | 'overload' | 'pushbutton' | 'lamp' | 'motor' | 'fuse' | 'multimeter' | 'oscilloscope' | 'clampmeter' | 'logicanalyzer';
export type AuxType = 'none' | '1NO' | '1NO1NC' | '2NO2NC';
export type PhaseLabel = 'L1' | 'L2' | 'L3';
export type TemplateKey = 'dol' | 'jog' | 'dol-lamp';
export type ViewKey = 'schematic' | 'wiring' | 'ar';
export type MachineKey = 'tank' | 'conveyor' | 'crane' | 'lift';
export type ModeKey = 'run' | 'edit' | 'view';
export type WireColorKey = 'brown' | 'black' | 'grey' | 'blue' | 'pe' | 'red' | 'orange' | 'violet' | 'yellow';

export interface WBComp {
  id: string;
  kit: Kit;
  label: string;
  variant: string;
  x: number;
  y: number;
  rotation: number;
  props: {
    ratedA?: number;
    aux?: AuxType;
    coilV?: number;
    overloadMin?: number;
    overloadMax?: number;
    overloadSet?: number;
    fla?: number;
    kw?: number;
  };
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

export interface WBProject {
  name: string;
  template: TemplateKey | 'custom';
  components: WBComp[];
  wires: WBWire[];
  machine?: MachineKey;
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
}

export interface WBSolved {
  roots: Record<string, string>;
  coils: Record<string, boolean>;
  motors: Record<string, { on: boolean; phases: number; voltage: number; current: number; rpm: number }>;
  lamps: Record<string, boolean>;
  rootPhase: Record<string, PhaseLabel>;
  rootNeutral: boolean;
  neutralRoot: string | null;
  shortCircuit: boolean;
  supplyV: number;
  lineV: number;
  phaseV: number;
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
  const left = ['13', '14', '31', '32'];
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
      const rows: [string, number][] = [['L1', -64], ['L2', -32], ['L3', 0], ['N', 36], ['PE', 68]];
      rows.forEach(([id, y]) => base.push({ comp: comp.id, term: id, label: id, x: 66, y, ox: 1, oy: 0 }));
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
      const isNo = comp.variant === 'start';
      base.push({ comp: comp.id, term: isNo ? '3' : '1', label: isNo ? '3' : '1', x: -46, y: 6, ox: -1, oy: 0 });
      base.push({ comp: comp.id, term: isNo ? '4' : '2', label: isNo ? '4' : '2', x: 46, y: 6, ox: 1, oy: 0 });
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
      break;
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
};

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
  items: LibraryItem[];
}

export const LIBRARY: LibraryGroup[] = [
  {
    key: 'power',
    title: 'Power & protection',
    items: [
      { key: 'sup', kit: 'supply', title: '415 V supply', sub: '3P + N + PE', variant: '415V', props: { ratedA: 100 } },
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
    ],
  },
  {
    key: 'control',
    title: 'Control & overload',
    items: [
      { key: 'pbstart', kit: 'pushbutton', title: 'Start button', sub: 'Green · NO 3–4', variant: 'start', props: {} },
      { key: 'pbstop', kit: 'pushbutton', title: 'Stop button', sub: 'Red · NC 1–2', variant: 'stop', props: {} },
      { key: 'pbestop', kit: 'pushbutton', title: 'E-stop', sub: 'Latching · NC 1–2', variant: 'estop', props: {} },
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
];

export function itemFor(key: string): LibraryItem {
  for (const g of LIBRARY) {
    const found = g.items.find((i) => i.key === key);
    if (found) return found;
  }
  return LIBRARY[0].items[0];
}

const LABEL_PREFIX: Record<Kit, string> = {
  supply: 'SUP',
  mcb: 'Q',
  contactor: 'KM',
  overload: 'F',
  pushbutton: 'SB',
  lamp: 'HL',
  motor: 'M',
  fuse: 'FU',
  multimeter: 'DMM',
  oscilloscope: 'OSC',
  clampmeter: 'CM',
  logicanalyzer: 'LA',
};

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
  const xs = [160, 330, 500, 670, 840, 1010, 1110];
  const ys = [120, 350, 470, 640, 700];
  for (const y of ys) {
    for (const x of xs) {
      const clash = components.some((c) => {
        const s = BOX_SPEC[c.kit];
        return Math.abs(c.x - x) < (s.w + w) / 2 + 18 && Math.abs(c.y - y) < (s.h + h) / 2 + 18;
      });
      if (!clash) return { x, y };
    }
  }
  return { x: 560 + ((components.length * 37) % 340), y: 400 + ((components.length * 53) % 200) };
}

/* ------------------------------ built-in templates ------------------------- */

interface WireSeed {
  from: [string, string];
  to: [string, string];
  color: WireColorKey;
}

function buildWires(seeds: WireSeed[]): WBWire[] {
  return seeds.map((s, i) => ({
    id: `w-${s.from[0]}-${s.from[1]}-${s.to[0]}-${s.to[1]}`,
    number: i + 1,
    from: { comp: s.from[0], term: s.from[1] },
    to: { comp: s.to[0], term: s.to[1] },
    color: s.color,
  }));
}

/** Reference-style sheet: control column on the left, power column on the right. */
function canonicalSch(template: TemplateKey): WBSch {
  const parts: Record<string, WBSchPart> = {
    'km1:coil': { x: 260, y: 640 },
    'f1:aux:95': { x: 260, y: 325 },
  };
  if (template !== 'jog') parts['km1:aux:13'] = { x: 330, y: 555 };
  return {
    terms: {
      'sup:L1': { x: 736, y: 90 },
      'sup:L2': { x: 760, y: 90 },
      'sup:L3': { x: 784, y: 90 },
      'sup:N': { x: 260, y: 718 },
      'sup:PE': { x: 760, y: 748 },
    },
    parts,
  };
}

export function starterProject(template: TemplateKey): WBProject {
  const components: WBComp[] = [
    { id: 'sup', kit: 'supply', label: 'SUPPLY 415V', variant: '415V', x: 760, y: 120, rotation: 0, props: { ratedA: 100, coilV: 415 } },
    { id: 'q1', kit: 'mcb', label: 'Q1', variant: 'C16', x: 760, y: 205, rotation: 0, props: { ratedA: 16 } },
    { id: 'km1', kit: 'contactor', label: '-KM1', variant: '12A|1NO1NC', x: 760, y: 420, rotation: 0, props: { ratedA: 12, aux: '1NO1NC', coilV: 230 }, tag: 'Motor' },
    { id: 'f1', kit: 'overload', label: '-F1', variant: '5.5-8', x: 760, y: 530, rotation: 0, props: { overloadMin: 5.5, overloadMax: 8, overloadSet: 8 } },
    { id: 'm1', kit: 'motor', label: '-M1', variant: '3kW', x: 760, y: 655, rotation: 0, props: { kw: 3, fla: 6.8, ratedA: 6.8, coilV: 415 }, tag: 'Motor' },
    { id: 'fu2', kit: 'fuse', label: '-FU2', variant: '2A', x: 260, y: 200, rotation: 0, props: { ratedA: 2 } },
    { id: 'sb1', kit: 'pushbutton', label: '-S1', variant: 'stop', x: 260, y: 430, rotation: 0, props: {} },
    { id: 'sb2', kit: 'pushbutton', label: template === 'jog' ? '-S2' : '-S2', variant: 'start', x: 190, y: 555, rotation: 0, props: {} },
  ];
  if (template === 'dol-lamp') {
    components.push({ id: 'hl1', kit: 'lamp', label: '-H1', variant: 'green', x: 560, y: 600, rotation: 0, props: { coilV: 230 }, tag: 'Running' });
    components.push({ id: 'hl2', kit: 'lamp', label: '-H2', variant: 'amber', x: 560, y: 710, rotation: 0, props: { coilV: 230 }, tag: 'Power' });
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
    { from: ['sb1', '2'], to: ['km1', '13'], color: 'red' },
    { from: ['sb2', '4'], to: ['km1', 'A1'], color: 'red' },
    { from: ['km1', 'A2'], to: ['sup', 'N'], color: 'blue' },
    { from: ['sup', 'PE'], to: ['m1', 'PE'], color: 'pe' },
  ];
  if (template !== 'jog') seeds.push({ from: ['km1', '14'], to: ['km1', 'A1'], color: 'red' });
  if (template === 'dol-lamp') {
    seeds.push({ from: ['km1', '14'], to: ['hl1', 'X1'], color: 'orange' });
    seeds.push({ from: ['hl1', 'X2'], to: ['sup', 'N'], color: 'blue' });
    seeds.push({ from: ['q1', '2'], to: ['hl2', 'X1'], color: 'orange' });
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
          if (aux === '2NO2NC') u('31', '32');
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
        } else if (!pressed) {
          u('1', '2');
        }
        break;
      }
      default:
        break;
    }
  }
  return dsu;
}

export function solve(project: WBProject, runtime: WBRuntime, settings: WBSettings, coilHint?: Record<string, boolean>): WBSolved {
  const k = termKey;
  const supply = project.components.find((c) => c.kit === 'supply');
  const contactors = project.components.filter((c) => c.kit === 'contactor');
  const effSupply = settings.supplyV * (runtime.overvoltage ? 1.15 : 1);
  const lineV = effSupply;
  const phaseV = effSupply / Math.sqrt(3);

  const coilOn: Record<string, boolean> = {};
  // A sealing (self-holding) relay has two stable states. Start from the previous coil state
  // so an energised contactor can hold itself through its 13–14 auxiliary contact.
  contactors.forEach((c) => { coilOn[c.id] = !!coilHint?.[c.id]; });
  let dsu = buildDSU(project, runtime, coilOn);

  const getPhaseRoots = (d: DSU) => {
    if (!supply) return { L1: null as string | null, L2: null as string | null, L3: null as string | null, N: null as string | null };
    const r = (name: string) => d.find(k(supply.id, name));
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
    const next: Record<string, boolean> = { ...coilOn };
    let changed = false;
    for (const c of contactors) {
      const a1 = dsu.find(k(c.id, 'A1'));
      const a2 = dsu.find(k(c.id, 'A2'));
      const on = phaseSet.has(a1) && a2 === N && a1 !== N && !runtime.contactorTripped[c.id];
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
  for (const c of project.components) {
    if (c.kit !== 'motor') continue;
    const labels = new Set<PhaseLabel>();
    for (const t of ['U', 'V', 'W']) {
      const root = roots[k(c.id, t)];
      const p = rootPhase[root];
      if (p) labels.add(p);
    }
    const phases = labels.size;
    const fla = c.props.fla ?? 6.8;
    if (phases >= 2) {
      const voltage = phases === 3 ? lineV : lineV * 0.5;
      const current = fla * settings.loadPct * (lineV / 415) * (phases === 3 ? 1 : 1.25);
      const rpm = phases === 3 ? 1440 * Math.max(0.2, Math.min(1.25, settings.loadPct)) : 980;
      motors[c.id] = { on: true, phases, voltage, current, rpm };
    } else {
      motors[c.id] = { on: false, phases, voltage: 0, current: 0, rpm: 0 };
    }
  }

  const lamps: Record<string, boolean> = {};
  for (const c of project.components) {
    if (c.kit !== 'lamp') continue;
    const r1 = roots[k(c.id, 'X1')];
    const r2 = roots[k(c.id, 'X2')];
    lamps[c.id] = (!!rootPhase[r1] && r2 === N) || (!!rootPhase[r2] && r1 === N);
  }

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
  };
}

export function netState(solved: WBSolved, comp: string, term: string): 'live' | 'neutral' | 'off' {
  const root = solved.roots[termKey(comp, term)];
  if (!root) return 'off';
  if (solved.rootPhase[root]) return 'live';
  if (root === solved.neutralRoot) return 'neutral';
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
  const pa: string | null = solved.rootPhase[ra] ?? (ra === solved.neutralRoot ? 'N' : null);
  const pb: string | null = solved.rootPhase[rb] ?? (rb === solved.neutralRoot ? 'N' : null);
  if (!pa || !pb) return 0;
  if (pa === pb) return 0;
  if (pa === 'N' || pb === 'N') return Math.round((solved.lineV / Math.sqrt(3)) * 10) / 10;
  return Math.round(solved.lineV * 10) / 10;
}

export function resistanceBetween(project: WBProject, solved: WBSolved, a: WBTerminal, b: WBTerminal): number {
  const ra = solved.roots[termKey(a.comp, a.term)];
  const rb = solved.roots[termKey(b.comp, b.term)];
  if (ra && rb && ra === rb) return 0;
  const ca = project.components.find((c) => c.id === a.comp);
  const cb = project.components.find((c) => c.id === b.comp);
  if (ca && cb && ca.id === cb.id) {
    const pair = new Set([a.term, b.term]);
    if (ca.kit === 'contactor' && pair.has('A1') && pair.has('A2')) return 178;
    if (ca.kit === 'lamp' && pair.has('X1') && pair.has('X2')) return 1210;
    if (ca.kit === 'motor') {
      const windings = new Set(['U', 'V', 'W']);
      if (windings.has(a.term) && windings.has(b.term)) return 14.5;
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

/** Maps any example circuit to a starter project that opens in the editor. */
export function exampleProject(title: string, kind: string, note?: string): WBProject {
  const tpl: TemplateKey = kind === 'jog' ? 'jog' : kind === 'lamps' || kind === 'dol-lamp' ? 'dol-lamp' : 'dol';
  const project = starterProject(tpl);
  const machine: MachineKey | undefined =
    kind === 'tank' || kind === 'plc-tank' ? 'tank'
      : kind === 'conveyor' ? 'conveyor'
        : kind === 'crane' ? 'crane'
          : kind === 'lift' ? 'lift'
            : undefined;
  const tagMap: Record<MachineKey, string> = { tank: 'Pump', conveyor: 'Conveyor', crane: 'Hoist', lift: 'Lift' };
  const tag = machine ? tagMap[machine] : 'Motor';
  const components = project.components.map((c) => (c.id === 'km1' ? { ...c, tag } : c.id === 'm1' ? { ...c, tag } : c));
  return { ...project, name: title, template: 'custom', machine, note, components };
}

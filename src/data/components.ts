export type PartCategory =
  | 'Contactors'
  | 'Overloads'
  | 'Protection'
  | 'Pushbuttons'
  | 'Pilot devices'
  | 'Motors'
  | 'Drives'
  | 'PLC'
  | 'Timers'
  | 'Fuses';

export type ArtKind =
  | 'contactor'
  | 'overload'
  | 'mcb'
  | 'pushbutton'
  | 'lamp'
  | 'motor'
  | 'vfd'
  | 'softstarter'
  | 'plc'
  | 'timer'
  | 'fuse';

export interface PartSpec {
  label: string;
  value: string;
}

export interface PartPin {
  id: string;
  label: string;
  name: string;
  group?: string;
}

export interface Part {
  id: string;
  brand: string;
  model: string;
  name: string;
  category: PartCategory;
  series: string;
  art: ArtKind;
  ratedA: number;
  coilV?: number;
  voltage: number;
  poles?: number;
  kw?: number;
  breakingKa?: number;
  aux?: string;
  mounting: string;
  description: string;
  specs: PartSpec[];
  pins: PartPin[];
  tags: string[];
}

const coilPins: PartPin[] = [
  { id: 'A1', label: 'A1', name: 'Coil supply', group: 'Coil' },
  { id: 'A2', label: 'A2', name: 'Coil neutral / return', group: 'Coil' },
];
const mainPins: PartPin[] = [
  { id: '1', label: '1 / L1', name: 'Main pole 1 line', group: 'Main' },
  { id: '2', label: '2 / T1', name: 'Main pole 1 load', group: 'Main' },
  { id: '3', label: '3 / L2', name: 'Main pole 2 line', group: 'Main' },
  { id: '4', label: '4 / T2', name: 'Main pole 2 load', group: 'Main' },
  { id: '5', label: '5 / L3', name: 'Main pole 3 line', group: 'Main' },
  { id: '6', label: '6 / T3', name: 'Main pole 3 load', group: 'Main' },
];
const auxPins: PartPin[] = [
  { id: '13', label: '13', name: 'Auxiliary NO common', group: 'Aux' },
  { id: '14', label: '14', name: 'Auxiliary NO output', group: 'Aux' },
  { id: '21', label: '21', name: 'Auxiliary NC common', group: 'Aux' },
  { id: '22', label: '22', name: 'Auxiliary NC output', group: 'Aux' },
];

function contactor(
  id: string,
  brand: string,
  model: string,
  series: string,
  ratedA: number,
  coilV: number,
  aux: string,
  description: string,
  extra: Partial<Part> = {},
): Part {
  return {
    id,
    brand,
    model,
    name: `${series} ${ratedA} A contactor`,
    category: 'Contactors',
    series,
    art: 'contactor',
    ratedA,
    coilV,
    voltage: 690,
    poles: 3,
    aux,
    mounting: '35 mm DIN rail',
    description,
    specs: [
      { label: 'Rated operational current AC-3', value: `${ratedA} A at 400 V` },
      { label: 'Rated coil voltage', value: `${coilV} V AC 50/60 Hz` },
      { label: 'Main contacts', value: '3 NO power poles' },
      { label: 'Auxiliary contacts', value: aux },
      { label: 'Rated insulation voltage', value: '690 V AC' },
      { label: 'Mechanical life', value: '10 million operations' },
      { label: 'Terminal capacity', value: '1.5–6 mm²' },
      { label: 'Standards', value: 'IEC 60947-4-1, EN 60947-4-1' },
    ],
    pins: [...mainPins, ...auxPins, ...coilPins],
    tags: ['contactor', 'DOL', 'motor starter', 'DIN rail', 'TeSys', '3RT', 'AX'],
    ...extra,
  };
}

function overload(
  id: string,
  brand: string,
  model: string,
  series: string,
  min: number,
  max: number,
  description: string,
): Part {
  return {
    id,
    brand,
    model,
    name: `${series} thermal overload ${min}–${max} A`,
    category: 'Overloads',
    series,
    art: 'overload',
    ratedA: max,
    voltage: 690,
    poles: 3,
    mounting: 'Direct mount under contactor or DIN rail',
    description,
    specs: [
      { label: 'Setting range', value: `${min}–${max} A` },
      { label: 'Trip class', value: 'Class 10A (10 s at 7.2 × Ir)' },
      { label: 'Phase loss sensitivity', value: 'Differential tripping' },
      { label: 'Auxiliary contacts', value: '95–96 NC, 97–98 NO' },
      { label: 'Reset', value: 'Manual or automatic selectable' },
      { label: 'Rated insulation voltage', value: '690 V AC' },
    ],
    pins: [
      { id: '1', label: '1 / L1', name: 'Line 1', group: 'Main' },
      { id: '2', label: '2 / T1', name: 'Load 1', group: 'Main' },
      { id: '3', label: '3 / L2', name: 'Line 2', group: 'Main' },
      { id: '4', label: '4 / T2', name: 'Load 2', group: 'Main' },
      { id: '5', label: '5 / L3', name: 'Line 3', group: 'Main' },
      { id: '6', label: '6 / T3', name: 'Load 3', group: 'Main' },
      { id: '95', label: '95', name: 'NC trip contact common', group: 'Aux' },
      { id: '96', label: '96', name: 'NC trip contact output', group: 'Aux' },
      { id: '97', label: '97', name: 'NO alarm contact common', group: 'Aux' },
      { id: '98', label: '98', name: 'NO alarm contact output', group: 'Aux' },
    ],
    tags: ['overload', 'thermal', 'relay', 'LRD', '3RU', 'motor protection'],
  };
}

function mcb(id: string, brand: string, model: string, series: string, ratedA: number, poles: number, breakingKa: number): Part {
  return {
    id,
    brand,
    model,
    name: `${series} C${ratedA} miniature circuit breaker`,
    category: 'Protection',
    series,
    art: 'mcb',
    ratedA,
    voltage: 400,
    poles,
    breakingKa,
    mounting: '35 mm DIN rail',
    description: `Thermal-magnetic ${poles}-pole MCB with C curve for motor and distribution feeders. Protects cables against overload and short circuit.`,
    specs: [
      { label: 'Rated current', value: `${ratedA} A` },
      { label: 'Trip curve', value: 'C (5–10 × In magnetic)' },
      { label: 'Poles', value: `${poles}P` },
      { label: 'Rated voltage', value: '400/415 V AC' },
      { label: 'Breaking capacity', value: `${breakingKa} kA IEC 60898-1` },
      { label: 'Terminal capacity', value: '1–25 mm²' },
    ],
    pins: [
      { id: '1', label: '1 / L1', name: 'Line 1', group: 'Main' },
      { id: '2', label: '2 / T1', name: 'Load 1', group: 'Main' },
      { id: '3', label: '3 / L2', name: 'Line 2', group: 'Main' },
      { id: '4', label: '4 / T2', name: 'Load 2', group: 'Main' },
      ...(poles >= 3
        ? [
            { id: '5', label: '5 / L3', name: 'Line 3', group: 'Main' },
            { id: '6', label: '6 / T3', name: 'Load 3', group: 'Main' },
          ]
        : []),
    ],
    tags: ['MCB', 'breaker', 'protection', 'C curve', 'iC60', '5SL'],
  };
}

function pushbutton(id: string, brand: string, model: string, series: string, variant: 'start' | 'stop' | 'estop', description: string): Part {
  const isStart = variant === 'start';
  const isEstop = variant === 'estop';
  return {
    id,
    brand,
    model,
    name: `${series} ${isStart ? 'green start' : isEstop ? 'red emergency stop' : 'red stop'} pushbutton`,
    category: 'Pushbuttons',
    series,
    art: 'pushbutton',
    ratedA: 10,
    voltage: 600,
    mounting: '22 mm panel cut-out',
    description,
    specs: [
      { label: 'Bezel', value: '22 mm chromium plated' },
      { label: 'Contact block', value: isStart ? '1 NO (3–4)' : '1 NC (1–2)' },
      { label: 'Operation', value: isEstop ? 'Latching turn-to-release' : 'Momentary spring return' },
      { label: 'Rated current', value: '10 A AC-15 at 240 V' },
      { label: 'Rated voltage', value: '600 V AC' },
      { label: 'Protection', value: 'IP66 / IP69K' },
    ],
    pins: [
      { id: '1', label: '1', name: isStart ? 'NO common' : 'NC common', group: 'Contact' },
      { id: '2', label: '2', name: isStart ? 'NO output' : 'NC output', group: 'Contact' },
      { id: '3', label: '3', name: 'NO common (spare)', group: 'Contact' },
      { id: '4', label: '4', name: 'NO output (spare)', group: 'Contact' },
    ],
    tags: ['pushbutton', 'XB4', '22 mm', 'start', 'stop', 'estop', 'control'],
  };
}

function lamp(id: string, brand: string, model: string, series: string, colour: string, meaning: string): Part {
  return {
    id,
    brand,
    model,
    name: `${series} ${colour} pilot lamp`,
    category: 'Pilot devices',
    series,
    art: 'lamp',
    ratedA: 0.087,
    voltage: 230,
    mounting: '22 mm panel cut-out',
    description: `LED pilot lamp with ${colour.toLowerCase()} lens. ${meaning}`,
    specs: [
      { label: 'Lens colour', value: colour },
      { label: 'Rated voltage', value: '230 V AC' },
      { label: 'Power consumption', value: '20 W equivalent LED' },
      { label: 'Bezel', value: '22 mm chromium plated' },
      { label: 'Protection', value: 'IP66' },
      { label: 'Life', value: '100,000 hours' },
    ],
    pins: [
      { id: 'X1', label: 'X1', name: 'Lamp line', group: 'Lamp' },
      { id: 'X2', label: 'X2', name: 'Lamp neutral', group: 'Lamp' },
    ],
    tags: ['lamp', 'pilot', 'indicator', 'XB4', 'LED', colour.toLowerCase()],
  };
}

function motor(id: string, brand: string, model: string, series: string, kw: number, fla: number, rpm: number): Part {
  return {
    id,
    brand,
    model,
    name: `${series} ${kw} kW 3-phase induction motor`,
    category: 'Motors',
    series,
    art: 'motor',
    ratedA: fla,
    voltage: 400,
    kw,
    mounting: 'B3 foot mount / B5 flange option',
    description: `Totally enclosed fan-cooled (TEFC) squirrel-cage induction motor. ${kw} kW, 4-pole, ${rpm} rpm at 50 Hz.`,
    specs: [
      { label: 'Rated output', value: `${kw} kW` },
      { label: 'Rated voltage', value: '400 V Δ / 690 V Y, 50 Hz' },
      { label: 'Full-load current', value: `${fla} A` },
      { label: 'Rated speed', value: `${rpm} rpm (4-pole)` },
      { label: 'Power factor', value: '0.86' },
      { label: 'Efficiency', value: 'IE3 · 89.5 %' },
      { label: 'Insulation class', value: 'F · IP55' },
      { label: 'Starting current', value: '≈ 6.5 × FLA direct on line' },
    ],
    pins: [
      { id: 'U1', label: 'U1', name: 'Winding U start', group: 'Winding' },
      { id: 'V1', label: 'V1', name: 'Winding V start', group: 'Winding' },
      { id: 'W1', label: 'W1', name: 'Winding W start', group: 'Winding' },
      { id: 'U2', label: 'U2', name: 'Winding U end', group: 'Winding' },
      { id: 'V2', label: 'V2', name: 'Winding V end', group: 'Winding' },
      { id: 'W2', label: 'W2', name: 'Winding W end', group: 'Winding' },
      { id: 'PE', label: 'PE', name: 'Protective earth', group: 'Earth' },
    ],
    tags: ['motor', 'induction', '3-phase', 'TEFC', 'IE3', '1LE1'],
  };
}

function drive(id: string, brand: string, model: string, series: string, kind: 'vfd' | 'softstarter', kw: number, ratedA: number, description: string): Part {
  const isVfd = kind === 'vfd';
  return {
    id,
    brand,
    model,
    name: `${series} ${kw} kW ${isVfd ? 'variable frequency drive' : 'soft starter'}`,
    category: 'Drives',
    series,
    art: kind,
    ratedA,
    voltage: 400,
    kw,
    mounting: 'Wall mount / DIN rail kit',
    description,
    specs: isVfd
      ? [
          { label: 'Rated motor power', value: `${kw} kW` },
          { label: 'Rated output current', value: `${ratedA} A` },
          { label: 'Supply voltage', value: '380–480 V AC, 3-phase' },
          { label: 'Output frequency', value: '0.1–599 Hz' },
          { label: 'Control law', value: 'V/f, V/f with encoder, sensorless vector' },
          { label: 'Overload', value: '150 % for 60 s · 180 % for 2 s' },
          { label: 'Communications', value: 'Modbus RTU, CANopen' },
          { label: 'Protection', value: 'IP20 · DC bus overvoltage / overcurrent' },
        ]
      : [
          { label: 'Rated motor power', value: `${kw} kW` },
          { label: 'Rated operating current', value: `${ratedA} A` },
          { label: 'Supply voltage', value: '208–690 V AC, 3-phase' },
          { label: 'Starting torque', value: '0.5 × Tn (adjustable)' },
          { label: 'Ramp time', value: '1–60 s adjustable' },
          { label: 'Current limit', value: '200–500 % FLA adjustable' },
          { label: 'Bypass', value: 'Internal bypass contactor' },
          { label: 'Protection', value: 'Thermal, phase loss, stall, overcurrent' },
        ],
    pins: [
      { id: 'L1', label: 'L1', name: 'Supply L1', group: 'Power' },
      { id: 'L2', label: 'L2', name: 'Supply L2', group: 'Power' },
      { id: 'L3', label: 'L3', name: 'Supply L3', group: 'Power' },
      { id: 'U', label: 'U', name: 'Motor U', group: 'Motor' },
      { id: 'V', label: 'V', name: 'Motor V', group: 'Motor' },
      { id: 'W', label: 'W', name: 'Motor W', group: 'Motor' },
      { id: 'PE', label: 'PE', name: 'Protective earth', group: 'Earth' },
      { id: 'AI1', label: 'AI1', name: 'Analog speed reference 0–10 V', group: 'Control' },
      { id: 'DI1', label: 'DI1', name: 'Run command', group: 'Control' },
      { id: 'DI2', label: 'DI2', name: 'Stop / fault reset', group: 'Control' },
      { id: 'COM', label: 'COM', name: 'Control common', group: 'Control' },
      { id: 'RL1', label: 'RL1', name: 'Relay output (fault)', group: 'Control' },
    ],
    tags: isVfd ? ['VFD', 'inverter', 'variable frequency', 'ATV320', 'ATV930', 'speed control'] : ['soft starter', 'ATS22', '3RW4', 'ramp', 'reduced voltage'],
  };
}

function plc(id: string, brand: string, model: string, series: string, name: string, description: string): Part {
  return {
    id,
    brand,
    model,
    name,
    category: 'PLC',
    series,
    art: 'plc',
    ratedA: 0.5,
    voltage: 24,
    mounting: '35 mm DIN rail',
    description,
    specs: [
      { label: 'Supply', value: '24 V DC (DC/DC/DC)' },
      { label: 'Digital inputs', value: '14 × 24 V DC sink/source' },
      { label: 'Digital outputs', value: '10 × 24 V DC transistor 0.5 A' },
      { label: 'Analog inputs', value: '2 × 0–10 V' },
      { label: 'Program memory', value: '100 KB work / 4 MB load' },
      { label: 'Communication', value: 'PROFINET RJ45, RS485 option' },
      { label: 'High-speed counters', value: '6 × 100 kHz' },
      { label: 'Programming', value: 'TIA Portal · LAD / FBD / SCL' },
    ],
    pins: [
      { id: 'L+', label: 'L+', name: '24 V DC supply +', group: 'Power' },
      { id: 'M', label: 'M', name: '24 V DC supply −', group: 'Power' },
      { id: 'PE', label: 'PE', name: 'Functional earth', group: 'Power' },
      { id: 'I0.0', label: 'I0.0', name: 'Digital input 0', group: 'Inputs' },
      { id: 'I0.1', label: 'I0.1', name: 'Digital input 1', group: 'Inputs' },
      { id: 'I0.2', label: 'I0.2', name: 'Digital input 2', group: 'Inputs' },
      { id: 'I0.3', label: 'I0.3', name: 'Digital input 3', group: 'Inputs' },
      { id: 'Q0.0', label: 'Q0.0', name: 'Digital output 0', group: 'Outputs' },
      { id: 'Q0.1', label: 'Q0.1', name: 'Digital output 1', group: 'Outputs' },
      { id: 'Q0.2', label: 'Q0.2', name: 'Digital output 2', group: 'Outputs' },
      { id: 'Q0.3', label: 'Q0.3', name: 'Digital output 3', group: 'Outputs' },
      { id: 'RJ45', label: 'X1 P1', name: 'PROFINET port', group: 'Comms' },
    ],
    tags: ['PLC', 'S7-1200', 'Siemens', 'ladder', 'automation', 'TIA Portal'],
  };
}

function timer(id: string, brand: string, model: string, series: string, fn: string): Part {
  return {
    id,
    brand,
    model,
    name: `${series} ${fn} timer`,
    category: 'Timers',
    series,
    art: 'timer',
    ratedA: 5,
    voltage: 230,
    mounting: '35 mm DIN rail / 8-pin socket',
    description: `Industrial timing relay with ${fn.toLowerCase()} function. Used for star-delta changeover, off-delay fans and sequential starting.`,
    specs: [
      { label: 'Function', value: fn },
      { label: 'Time range', value: '0.1 s – 100 h (multi-range)' },
      { label: 'Supply voltage', value: '230 V AC 50/60 Hz' },
      { label: 'Output contacts', value: '2 C/O (DPDT) · 5 A' },
      { label: 'Repeat accuracy', value: '± 0.5 %' },
      { label: 'Mounting', value: 'DIN rail or socket' },
    ],
    pins: [
      { id: 'A1', label: 'A1', name: 'Timer supply', group: 'Supply' },
      { id: 'A2', label: 'A2', name: 'Timer neutral', group: 'Supply' },
      { id: '15', label: '15', name: 'Output 1 common', group: 'Output' },
      { id: '16', label: '16', name: 'Output 1 NO', group: 'Output' },
      { id: '18', label: '18', name: 'Output 1 NC', group: 'Output' },
      { id: '25', label: '25', name: 'Output 2 common', group: 'Output' },
      { id: '26', label: '26', name: 'Output 2 NO', group: 'Output' },
      { id: '28', label: '28', name: 'Output 2 NC', group: 'Output' },
    ],
    tags: ['timer', 'relay', 'on-delay', 'off-delay', 'star-delta', 'RE22', 'H3Y'],
  };
}

function fuse(id: string, brand: string, model: string, series: string, ratedA: number): Part {
  return {
    id,
    brand,
    model,
    name: `${series} ${ratedA} A gG fuse link`,
    category: 'Fuses',
    series,
    art: 'fuse',
    ratedA,
    voltage: 500,
    breakingKa: 100,
    mounting: '10 × 38 mm fuse holder',
    description: `Cylindrical gG fuse link for control circuit and motor feeder short-circuit protection.`,
    specs: [
      { label: 'Rated current', value: `${ratedA} A` },
      { label: 'Characteristic', value: 'gG (general purpose)' },
      { label: 'Rated voltage', value: '500 V AC' },
      { label: 'Breaking capacity', value: '100 kA' },
      { label: 'Size', value: '10 × 38 mm' },
      { label: 'Power loss', value: '< 2.5 W at rated current' },
    ],
    pins: [
      { id: '1', label: '1', name: 'Fuse terminal 1', group: 'Fuse' },
      { id: '2', label: '2', name: 'Fuse terminal 2', group: 'Fuse' },
    ],
    tags: ['fuse', 'gG', 'protection', 'control circuit', 'Mersen', 'DF2'],
  };
}

export const PARTS: Part[] = [
  contactor('lc1d09bd', 'Schneider Electric', 'LC1D09BD', 'TeSys D', 9, 24, '1 NO (13–14)', 'Compact 9 A contactor with 24 V DC coil for PLC-driven motor starters and safety circuits.'),
  contactor('lc1d18m7', 'Schneider Electric', 'LC1D18M7', 'TeSys D', 18, 220, '1 NO (13–14)', 'Industry-standard 18 A contactor with 220 V AC coil. Common in DOL and reversing starters up to 7.5 kW.'),
  contactor('lc1d25m7', 'Schneider Electric', 'LC1D25M7', 'TeSys D', 25, 220, '1 NO + 1 NC', '25 A contactor for 11 kW motors. Add auxiliary contact blocks for seal-in and interlocking.'),
  contactor('lc1d32m7', 'Schneider Electric', 'LC1D32M7', 'TeSys D', 32, 220, '1 NO + 1 NC', '32 A frame contactor for 15 kW motors and heavy inductive loads.'),
  contactor('3rt2015-1bb41', 'Siemens', '3RT2015-1BB41', 'SIRIUS 3RT2', 7, 24, '1 NO (13–14)', 'SIRIUS 7 A contactor with 24 V DC coil and screw terminals. Compact 45 mm width.'),
  contactor('3rt2026-1al20', 'Siemens', '3RT2026-1AL20', 'SIRIUS 3RT2', 25, 230, '1 NO + 1 NC', 'SIRIUS 25 A contactor with 230 V AC coil, 3 NO main contacts and integrated auxiliary contacts.'),
  contactor('ax18-30-10-80', 'ABB', 'AX18-30-10-80', 'AX Series', 18, 220, '1 NO (13–14)', 'ABB AX 18 A contactor with 220–230 V AC coil and front-mounted auxiliary contact.'),
  overload('lrd06', 'Schneider Electric', 'LRD06', 'TeSys LRD', 1.6, 2.5, 'Thermal overload relay for small motors from 0.75 to 1.1 kW. Direct mounts under TeSys D contactors.'),
  overload('lrd08', 'Schneider Electric', 'LRD08', 'TeSys LRD', 2.5, 4, 'Thermal overload relay for 1.5 kW motors. Class 10A trip curve with phase-loss protection.'),
  overload('lrd16', 'Schneider Electric', 'LRD16', 'TeSys LRD', 9, 13, 'Thermal overload relay for 4–5.5 kW motors. Dial setting 9–13 A.'),
  overload('lrd21', 'Schneider Electric', 'LRD21', 'TeSys LRD', 12, 18, 'Thermal overload relay for 5.5–7.5 kW motors. Dial setting 12–18 A.'),
  overload('lrd32', 'Schneider Electric', 'LRD32', 'TeSys LRD', 23, 32, 'Thermal overload relay for 11–15 kW motors. Dial setting 23–32 A.'),
  overload('3ru2116-1jb0', 'Siemens', '3RU2116-1JB0', 'SIRIUS 3RU2', 7, 10, 'SIRIUS thermal overload relay for 3–4 kW motors, 7–10 A setting range.'),
  mcb('ic60n-c16', 'Schneider Electric', 'A9F54316', 'Acti9 iC60N', 16, 3, 6),
  mcb('ic60n-c20', 'Schneider Electric', 'A9F54320', 'Acti9 iC60N', 20, 3, 6),
  mcb('ic60n-c32', 'Schneider Electric', 'A9F54332', 'Acti9 iC60N', 32, 3, 6),
  mcb('5sl6-c10', 'Siemens', '5SL6310-7', '5SL6', 10, 3, 10),
  pushbutton('xb4ba21', 'Schneider Electric', 'XB4BA21', 'Harmony XB4', 'start', 'Green flush pushbutton with 1 NO contact. Colour psychology: green means start / safe to run.'),
  pushbutton('xb4ba42', 'Schneider Electric', 'XB4BA42', 'Harmony XB4', 'stop', 'Red flush pushbutton with 1 NC contact. Red means stop / danger.'),
  pushbutton('xb4bs8442', 'Schneider Electric', 'XB4BS8442', 'Harmony XB4', 'estop', 'Red mushroom emergency stop with latching turn-to-release mechanism and 1 NC contact.'),
  lamp('xb4bvm3', 'Schneider Electric', 'XB4BVM3', 'Harmony XB4', 'Green', 'Green = running or healthy.'),
  lamp('xb4bvm4', 'Schneider Electric', 'XB4BVM4', 'Harmony XB4', 'Red', 'Red = stopped, fault or danger.'),
  lamp('xb4bvm5', 'Schneider Electric', 'XB4BVM5', 'Harmony XB4', 'Amber', 'Amber = warning, ready or standby.'),
  motor('1le1001-1.5', 'Siemens', '1LE1001-1DB23-4AA4', 'SIMOTICS 1LE1', 1.5, 3.4, 1440),
  motor('1le1001-3', 'Siemens', '1LE1001-1DB23-4AB4', 'SIMOTICS 1LE1', 3, 6.8, 1440),
  motor('1le1001-5.5', 'Siemens', '1LE1001-1DB23-4AC4', 'SIMOTICS 1LE1', 5.5, 11.5, 1450),
  motor('1le1001-7.5', 'Siemens', '1LE1001-1DB23-4AD4', 'SIMOTICS 1LE1', 7.5, 15.2, 1450),
  drive('atv320u15n4b', 'Schneider Electric', 'ATV320U15N4B', 'Altivar ATV320', 'vfd', 1.5, 4.1, 'Compact 1.5 kW variable frequency drive for conveyors, pumps and fans. V/f and sensorless vector control.'),
  drive('atv320u30n4b', 'Schneider Electric', 'ATV320U30N4B', 'Altivar ATV320', 'vfd', 3, 7.2, '3 kW wall-mount VFD with 0.1–599 Hz output and integrated EMC filter.'),
  drive('atv930d15n4', 'Schneider Electric', 'ATV930D15N4', 'Altivar Process ATV930', 'vfd', 15, 31.7, '15 kW process drive with graphic display, energy monitoring and advanced pump/fan functions.'),
  drive('ats22d17q', 'Schneider Electric', 'ATS22D17Q', 'Altistart ATS22', 'softstarter', 7.5, 17, '7.5 kW soft starter with adjustable ramp, current limit and internal bypass.'),
  drive('ats22d32q', 'Schneider Electric', 'ATS22D32Q', 'Altistart ATS22', 'softstarter', 15, 32, '15 kW soft starter for heavy pumps and compressors. Reduces starting current to 3–4 × FLA.'),
  drive('3rw4026-1bb04', 'Siemens', '3RW4026-1BB04', 'SIRIUS 3RW40', 'softstarter', 11, 25, '11 kW SIRIUS soft starter with 24 V DC control and integrated bypass.'),
  plc('6es7214-1ag40-0xb0', 'Siemens', '6ES7214-1AG40-0XB0', 'SIMATIC S7-1200', 'CPU 1214C DC/DC/DC', 'Compact PLC with 14 digital inputs, 10 transistor outputs and 2 analog inputs. The core controller for conveyor, lift and tank labs.'),
  plc('6es7211-1ae40-0xb0', 'Siemens', '6ES7211-1AE40-0XB0', 'SIMATIC S7-1200', 'CPU 1211C DC/DC/DC', 'Entry-level S7-1200 PLC with 6 digital inputs and 4 transistor outputs for small machines.'),
  timer('re22r2amr', 'Schneider Electric', 'RE22R2AMR', 'Zelio RE22', 'On-delay'),
  timer('re22r2mmw', 'Schneider Electric', 'RE22R2MMW', 'Zelio RE22', 'Multifunction'),
  timer('h3y-2', 'Omron', 'H3Y-2 AC230', 'H3Y', 'On-delay'),
  fuse('df2ca02', 'Schneider Electric', 'DF2CA02', 'DF2', 2),
  fuse('df2ca16', 'Schneider Electric', 'DF2CA16', 'DF2', 16),
  fuse('mersen-10x38-6', 'Mersen', 'FR10GG69V6', 'Protistor gG', 6),
];

export const PART_CATEGORIES: PartCategory[] = [
  'Contactors',
  'Overloads',
  'Protection',
  'Pushbuttons',
  'Pilot devices',
  'Motors',
  'Drives',
  'PLC',
  'Timers',
  'Fuses',
];

export const PART_BRANDS = Array.from(new Set(PARTS.map((p) => p.brand))).sort();

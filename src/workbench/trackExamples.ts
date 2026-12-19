/* Built-in studio projects for the learning-track circuits (sensors, measurement, DC machines,
   analog electronics, digital combinational and sequential). PLC circuits reuse the motor examples. */

import { itemFor, makeComponent, type WBComp, type WBCompProps, type WBProject, type WireColorKey } from './model';

interface Def {
  id: string;
  key: string;
  x: number;
  y: number;
  props?: Partial<WBCompProps>;
  label?: string;
  tag?: string;
}
type Link = [[string, string], [string, string], WireColorKey?];

function build(title: string, note: string, defs: Def[], links: Link[]): WBProject {
  const components: WBComp[] = [];
  defs.forEach((d, i) => {
    const seed = makeComponent(itemFor(d.key), components, d.x, d.y, i + 1);
    const comp: WBComp = {
      ...seed,
      id: d.id,
      props: { ...seed.props, ...(d.props ?? {}) },
      ...(d.label ? { label: d.label } : {}),
      ...(d.tag ? { tag: d.tag } : {}),
    };
    components.push(comp);
  });
  const wires = links.map((l, i) => ({
    id: `wt-${i + 1}`,
    number: i + 1,
    from: { comp: l[0][0], term: l[0][1] },
    to: { comp: l[1][0], term: l[1][1] },
    color: l[2] ?? 'red',
  }));
  return { name: title, template: 'custom', note, components, wires };
}

/* Shared layout helpers: place a source on the left, stages across the sheet, returns in blue. */

function sensorDivider(sensorKey: string, sensorProps: Partial<WBCompProps>, rProps: Partial<WBCompProps>): Def[] {
  return [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 5 } },
    { id: 'sen', key: sensorKey, x: 340, y: 220, ...(Object.keys(sensorProps).length ? { props: sensorProps } : {}) },
    { id: 'r1', key: 'ana-res', x: 340, y: 400, props: { resistance: 10000, ...rProps } },
  ];
}
const dividerLinks = (p: string): Link[] => [
  [['ps', 'VCC'], [p, '1']],
  [[p, '2'], ['r1', '1']],
  [['r1', '2'], ['ps', 'GND'], 'blue'],
];

const BUILDERS: Record<string, (title: string, note: string) => WBProject> = {
  /* ------------------------------ SENSORS ------------------------------ */
  'trk-sen-divider': (title, note) => build(title, note, [
    ...sensorDivider('sen-ntc', {}, {}),
    { id: 'adc', key: 'daq-adc', x: 560, y: 300, props: { bits: 12, vref: 5 } },
  ], [
    ...dividerLinks('sen'),
    [['sen', '2'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
  ]),
  'trk-sen-tia': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 5 } },
    { id: 'sen', key: 'sen-ldr', x: 320, y: 220 },
    { id: 'i2v', key: 'sc-i2v', x: 500, y: 300 },
    { id: 'disp', key: 'mea-disp', x: 700, y: 300 },
  ], [
    [['ps', 'VCC'], ['sen', '1']],
    [['sen', '2'], ['i2v', 'IN']],
    [['ps', 'VCC'], ['i2v', 'VCC']],
    [['ps', 'GND'], ['i2v', 'GND'], 'blue'],
    [['i2v', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-sen-bridge': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-dual', x: 140, y: 300, props: { dcV: 12, negV: -12 } },
    { id: 'r1', key: 'ana-res', x: 320, y: 200, props: { resistance: 3500 } },
    { id: 'r2', key: 'ana-res', x: 320, y: 420, props: { resistance: 3500 } },
    { id: 'r3', key: 'ana-res', x: 440, y: 200, props: { resistance: 3600 } },
    { id: 'r4', key: 'ana-res', x: 440, y: 420, props: { resistance: 3500 } },
    { id: 'ina', key: 'sc-inamp', x: 620, y: 300, props: { gain: 100, dcV: 12, negV: -12, idealRails: true } },
    { id: 'disp', key: 'mea-disp', x: 820, y: 300 },
  ], [
    [['ps', 'VCC'], ['r1', '1']],
    [['r1', '2'], ['r2', '1']],
    [['r2', '2'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['r3', '1']],
    [['r3', '2'], ['r4', '1']],
    [['r4', '2'], ['ps', 'GND'], 'blue'],
    [['r1', '2'], ['ina', 'IN+']],
    [['r3', '2'], ['ina', 'IN-']],
    [['ina', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-sen-aa': (title, note) => build(title, note, [
    { id: 'gen', key: 'ps-func', x: 140, y: 300, props: { vpp: 10, freqHz: 2000 } },
    { id: 'flt', key: 'flt-lp', x: 360, y: 300, props: { fcHz: 1000 } },
    { id: 'adc', key: 'daq-adc', x: 580, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 780, y: 300 },
  ], [
    [['gen', 'SIG'], ['flt', 'IN']],
    [['gen', 'GND'], ['flt', 'GND'], 'blue'],
    [['flt', 'OUT'], ['adc', 'IN']],
    [['gen', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['disp', 'IN+']],
    [['gen', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-sen-pga': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 5 } },
    { id: 'sen', key: 'sen-pot', x: 320, y: 300, props: { positionPct: 40 } },
    { id: 'op', key: 'ana-opnon', x: 540, y: 300, props: { gain: 5, dcV: 5, negV: 0, idealRails: true } },
    { id: 'adc', key: 'daq-adc', x: 740, y: 300, props: { bits: 12, vref: 5 } },
  ], [
    [['ps', 'VCC'], ['sen', 'VCC']],
    [['ps', 'GND'], ['sen', 'GND'], 'blue'],
    [['sen', 'SIG'], ['op', 'IN+']],
    [['ps', 'GND'], ['op', 'IN-'], 'blue'],
    [['op', 'OUT'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
  ]),
  'trk-sen-iso': (title, note) => build(title, note, [
    ...sensorDivider('sen-ntc', {}, {}),
    { id: 'iso', key: 'sc-iso', x: 540, y: 300 },
    { id: 'adc', key: 'daq-adc', x: 740, y: 300, props: { bits: 12, vref: 5 } },
  ], [
    ...dividerLinks('sen'),
    [['sen', '2'], ['iso', 'IN+']],
    [['ps', 'GND'], ['iso', 'IN-'], 'blue'],
    [['iso', 'OUT+'], ['adc', 'IN']],
    [['iso', 'OUT-'], ['adc', 'GND'], 'blue'],
    [['adc', 'VREF'], ['ps', 'VCC']],
  ]),
  'trk-sen-mux': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 320, props: { dcV: 5 } },
    { id: 'ntc', key: 'sen-ntc', x: 320, y: 180 },
    { id: 'r1', key: 'ana-res', x: 320, y: 280, props: { resistance: 10000 } },
    { id: 'ldr', key: 'sen-ldr', x: 320, y: 420 },
    { id: 'r2', key: 'ana-res', x: 320, y: 520, props: { resistance: 10000 } },
    { id: 'mux', key: 'sc-mux', x: 560, y: 320 }, { id: 'adc', key: 'daq-adc', x: 760, y: 320, props: { bits: 12, vref: 5 } },
  ], [
    [['ps', 'VCC'], ['ntc', '1']],
    [['ntc', '2'], ['r1', '1']],
    [['r1', '2'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['ldr', '1']],
    [['ldr', '2'], ['r2', '1']],
    [['r2', '2'], ['ps', 'GND'], 'blue'],
    [['ntc', '2'], ['mux', 'IN0']],
    [['ldr', '2'], ['mux', 'IN1']],
    [['mux', 'GND'], ['ps', 'GND'], 'blue'],
    [['mux', 'OUT'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
  ]),
  'trk-sen-cal': (title, note) => build(title, note, [
    ...sensorDivider('sen-ntc', {}, {}),
    { id: 'adc', key: 'daq-adc', x: 540, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'mcu', key: 'daq-mcu', x: 700, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'dac', key: 'daq-dac', x: 860, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 1020, y: 300 },
  ], [
    ...dividerLinks('sen'),
    [['sen', '2'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['mcu', 'IN']],
    [['ps', 'GND'], ['mcu', 'GND'], 'blue'],
    [['mcu', 'OUT'], ['dac', 'IN']],
    [['ps', 'GND'], ['dac', 'GND'], 'blue'],
    [['dac', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),

  /* ---------------------------- MEASUREMENT ---------------------------- */
  'trk-mea-volt': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 5 } },
    { id: 'r1', key: 'ana-res', x: 320, y: 200, props: { resistance: 10000 } },
    { id: 'r2', key: 'ana-res', x: 320, y: 400, props: { resistance: 10000 } },
    { id: 'disp', key: 'mea-disp', x: 540, y: 300 },
  ], [
    [['ps', 'VCC'], ['r1', '1']],
    [['r1', '2'], ['r2', '1']],
    [['r2', '2'], ['ps', 'GND'], 'blue'],
    [['r1', '2'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-mea-meter': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 5 } },
    { id: 'pot', key: 'ana-pot', x: 320, y: 300, props: { resistance: 10000, positionPct: 65 } },
    { id: 'meter', key: 'mea-scale', x: 540, y: 300 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['ps', 'GND'], ['pot', '2'], 'blue'],
    [['pot', 'W'], ['meter', 'IN+']],
    [['ps', 'GND'], ['meter', 'IN-'], 'blue'],
  ]),
  'trk-mea-adc': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 300, props: { dcV: 5 } },
    { id: 'pot', key: 'ana-pot', x: 260, y: 300, props: { resistance: 10000, positionPct: 50 } },
    { id: 'adc', key: 'daq-adc', x: 420, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'mcu', key: 'daq-mcu', x: 580, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'dac', key: 'daq-dac', x: 740, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 900, y: 300 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['ps', 'GND'], ['pot', '2'], 'blue'],
    [['pot', 'W'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['mcu', 'IN']],
    [['ps', 'GND'], ['mcu', 'GND'], 'blue'],
    [['mcu', 'OUT'], ['dac', 'IN']],
    [['ps', 'GND'], ['dac', 'GND'], 'blue'],
    [['dac', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-mea-sh': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 300, props: { dcV: 5 } },
    { id: 'gen', key: 'ps-func', x: 120, y: 480, props: { vpp: 8, freqHz: 5 } },
    { id: 'sh', key: 'sc-sh', x: 320, y: 340 },
    { id: 'adc', key: 'daq-adc', x: 520, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'mcu', key: 'daq-mcu', x: 700, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 880, y: 300 },
  ], [
    [['gen', 'SIG'], ['sh', 'IN']],
    [['gen', 'GND'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['sh', 'VCC']],
    [['ps', 'GND'], ['sh', 'GND'], 'blue'],
    [['sh', 'OUT'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['mcu', 'IN']],
    [['ps', 'GND'], ['mcu', 'GND'], 'blue'],
    [['mcu', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-mea-mux': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 320, props: { dcV: 5 } },
    { id: 'p1', key: 'sen-pot', x: 300, y: 200, props: { positionPct: 30 } },
    { id: 'p2', key: 'sen-pot', x: 300, y: 440, props: { positionPct: 70 } },
    { id: 'mux', key: 'sc-mux', x: 520, y: 320 },
    { id: 'adc', key: 'daq-adc', x: 700, y: 320, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 880, y: 320 },
  ], [
    [['ps', 'VCC'], ['p1', 'VCC']],
    [['ps', 'VCC'], ['p2', 'VCC']],
    [['ps', 'GND'], ['p1', 'GND'], 'blue'],
    [['ps', 'GND'], ['p2', 'GND'], 'blue'],
    [['p1', 'SIG'], ['mux', 'IN0']],
    [['p2', 'SIG'], ['mux', 'IN1']],
    [['mux', 'GND'], ['ps', 'GND'], 'blue'],
    [['mux', 'OUT'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-mea-loop': (title, note) => build(title, note, [
    ...sensorDivider('sen-ntc', {}, {}),
    { id: 'op', key: 'ana-opnon', x: 500, y: 300, props: { gain: 2, dcV: 5, negV: 0, idealRails: true } },
    { id: 'adc', key: 'daq-adc', x: 660, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'mcu', key: 'daq-mcu', x: 820, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'dac', key: 'daq-dac', x: 980, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 1140, y: 300 },
  ], [
    ...dividerLinks('sen'),
    [['sen', '2'], ['op', 'IN+']],
    [['ps', 'GND'], ['op', 'IN-'], 'blue'],
    [['op', 'OUT'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['mcu', 'IN']],
    [['ps', 'GND'], ['mcu', 'GND'], 'blue'],
    [['mcu', 'OUT'], ['dac', 'IN']],
    [['ps', 'GND'], ['dac', 'GND'], 'blue'],
    [['dac', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-mea-net': (title, note) => build(title, note, [
    ...sensorDivider('sen-ntc', {}, {}),
    { id: 'adc', key: 'daq-adc', x: 540, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'mcu', key: 'daq-mcu', x: 700, y: 300, props: { bits: 12, vref: 5 } },
    { id: 'scada', key: 'daq-scada', x: 860, y: 300, props: { vref: 5 } },
    { id: 'disp', key: 'mea-disp', x: 1020, y: 300 },
  ], [
    ...dividerLinks('sen'),
    [['sen', '2'], ['adc', 'IN']],
    [['adc', 'VREF'], ['ps', 'VCC']],
    [['ps', 'GND'], ['adc', 'GND'], 'blue'],
    [['adc', 'OUT'], ['mcu', 'IN']],
    [['ps', 'GND'], ['mcu', 'GND'], 'blue'],
    [['mcu', 'OUT'], ['scada', 'IN']],
    [['ps', 'GND'], ['scada', 'GND'], 'blue'],
    [['scada', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),

  /* ----------------------------- DC MACHINES ---------------------------- */
  'trk-dcm-field': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 220, y: 300, props: { dcV: 220 } },
    { id: 'dcm', key: 'dcm-shunt', x: 500, y: 300, props: { dcV: 220, ratedRpm: 1500, raOhm: 1.2, rfOhm: 180 } },
  ], [
    [['ps', 'VCC'], ['dcm', 'F1']],
    [['dcm', 'F2'], ['ps', 'GND'], 'blue'],
  ]),
  'trk-dcm-fieldspeed': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 220 } },
    { id: 'pot', key: 'ana-pot', x: 320, y: 200, props: { resistance: 200 } },
    { id: 'dcm', key: 'dcm-shunt', x: 600, y: 320, props: { dcV: 220, ratedRpm: 1500, raOhm: 1.2, rfOhm: 180 } },
    { id: 'disp', key: 'mea-disp', x: 840, y: 320 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['pot', '2'], ['dcm', 'F1']],
    [['dcm', 'F2'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['dcm', 'A1']],
    [['dcm', 'A2'], ['ps', 'GND'], 'blue'],
  ]),
  'trk-dcm-gen': (title, note) => build(title, note, [
    { id: 'gen', key: 'gen-dc', x: 220, y: 300, props: { dcV: 24 } },
    { id: 'load', key: 'ana-res', x: 480, y: 300, props: { resistance: 12 } },
    { id: 'disp', key: 'mea-disp', x: 700, y: 300 },
  ], [
    [['gen', '+'], ['load', '1']],
    [['load', '2'], ['gen', '-'], 'blue'],
    [['gen', '+'], ['disp', 'IN+']],
    [['gen', '-'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-dcm-drive': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-dual', x: 140, y: 300, props: { dcV: 12, negV: -12 } },
    { id: 'ref', key: 'sen-pot', x: 320, y: 200, props: { positionPct: 60 } },
    { id: 'cmp', key: 'ana-cmp', x: 520, y: 300, props: { dcV: 12, negV: 0, idealRails: true } },
    { id: 'dcm', key: 'dcm-shunt', x: 760, y: 300, props: { dcV: 24, ratedRpm: 1500, raOhm: 1.2, rfOhm: 180 } },
  ], [
    [['ps', 'VCC'], ['ref', 'VCC']],
    [['ps', 'GND'], ['ref', 'GND'], 'blue'],
    [['ref', 'SIG'], ['cmp', 'IN+']],
    [['ps', 'VCC'], ['dcm', 'A1']],
    [['dcm', 'A1'], ['cmp', 'IN-']],
    [['dcm', 'A2'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['dcm', 'F1']],
    [['dcm', 'F2'], ['ps', 'GND'], 'blue'],
  ]),
  'trk-dcm-regen': (title, note) => build(title, note, [
    { id: 'dcm', key: 'dcm-shunt', x: 200, y: 300, props: { dcV: 24, ratedRpm: 1500, raOhm: 1.2, rfOhm: 180 } },
    { id: 'br', key: 'ana-bridge', x: 480, y: 300 },
    { id: 'load', key: 'ana-res', x: 720, y: 300, props: { resistance: 20 } },
  ], [
    [['dcm', 'A1'], ['br', 'AC1']],
    [['dcm', 'A2'], ['br', 'AC2']],
    [['br', '+'], ['load', '1']],
    [['load', '2'], ['br', '-'], 'blue'],
  ]),

  /* ------------------------------ ANALOG ------------------------------- */
  'trk-ana-rect': (title, note) => build(title, note, [
    { id: 'gen', key: 'ps-func', x: 120, y: 300, props: { vpp: 28.28, freqHz: 50 } },
    { id: 'tr', key: 'ana-xfmr', x: 280, y: 300, props: { ratio: 1 } },
    { id: 'br', key: 'ana-bridge', x: 440, y: 300 },
    { id: 'cap', key: 'ana-elec', x: 620, y: 200, props: { capUf: 470 } },
    { id: 'load', key: 'ana-res', x: 640, y: 420, props: { resistance: 220 } },
    { id: 'disp', key: 'mea-disp', x: 860, y: 300 },
  ], [
    [['gen', 'SIG'], ['tr', 'P1']],
    [['gen', 'GND'], ['tr', 'P2'], 'blue'],
    [['tr', 'S1'], ['br', 'AC1']],
    [['tr', 'S2'], ['br', 'AC2']],
    [['br', '+'], ['load', '1']],
    [['load', '2'], ['br', '-'], 'blue'],
    [['br', '+'], ['cap', '1']],
    [['cap', '2'], ['br', '-'], 'blue'],
    [['br', '-'], ['gen', 'GND'], 'blue'],
    [['br', '+'], ['disp', 'IN+']],
    [['br', '-'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-ce': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 300, props: { dcV: 5 } },
    { id: 'rb', key: 'ana-res', x: 320, y: 180, props: { resistance: 220000 } },
    { id: 'rc', key: 'ana-res', x: 560, y: 160, props: { resistance: 2200 } },
    { id: 'q1', key: 'ana-npn', x: 460, y: 340, props: { betaGain: 150 } },
    { id: 'disp', key: 'mea-disp', x: 720, y: 340 },
  ], [
    [['ps', 'VCC'], ['rb', '1']],
    [['rb', '2'], ['q1', 'BG']],
    [['ps', 'VCC'], ['rc', '1']],
    [['rc', '2'], ['q1', 'CD']],
    [['q1', 'ES'], ['ps', 'GND'], 'blue'],
    [['q1', 'CD'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-reg': (title, note) => build(title, note, [
    { id: 'gen', key: 'ps-func', x: 120, y: 300, props: { vpp: 28.28, freqHz: 50 } },
    { id: 'tr', key: 'ana-xfmr', x: 280, y: 300, props: { ratio: 1 } },
    { id: 'br', key: 'ana-bridge', x: 440, y: 300 },
    { id: 'reg', key: 'reg-7805', x: 620, y: 300, props: { regV: 5 } },
    { id: 'load', key: 'ana-res', x: 820, y: 300, props: { resistance: 100 } },
  ], [
    [['gen', 'SIG'], ['tr', 'P1']],
    [['gen', 'GND'], ['tr', 'P2'], 'blue'],
    [['tr', 'S1'], ['br', 'AC1']],
    [['tr', 'S2'], ['br', 'AC2']],
    [['br', '+'], ['reg', 'IN']],
    [['br', '-'], ['reg', 'ADJ'], 'blue'],
    [['br', '-'], ['gen', 'GND'], 'blue'],
    [['reg', 'OUT'], ['load', '1']],
    [['load', '2'], ['br', '-'], 'blue'],
  ]),
  'trk-ana-emitter': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 300, props: { dcV: 12 } },
    { id: 'rb1', key: 'ana-res', x: 300, y: 160, props: { resistance: 47000 } },
    { id: 'rb2', key: 'ana-res', x: 300, y: 420, props: { resistance: 10000 } },
    { id: 'rc', key: 'ana-res', x: 620, y: 160, props: { resistance: 2200 } },
    { id: 're', key: 'ana-res', x: 620, y: 480, props: { resistance: 470 } },
    { id: 'q1', key: 'ana-npn', x: 480, y: 320, props: { betaGain: 150 } },
    { id: 'disp', key: 'mea-disp', x: 800, y: 320 },
  ], [
    [['ps', 'VCC'], ['rb1', '1']],
    [['rb1', '2'], ['q1', 'BG']],
    [['q1', 'BG'], ['rb2', '1']],
    [['rb2', '2'], ['ps', 'GND'], 'blue'],
    [['ps', 'VCC'], ['rc', '1']],
    [['rc', '2'], ['q1', 'CD']],
    [['q1', 'ES'], ['re', '1']],
    [['re', '2'], ['ps', 'GND'], 'blue'],
    [['q1', 'CD'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-inv': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-dual', x: 120, y: 300, props: { dcV: 12, negV: -12 } },
    { id: 'pot', key: 'ana-pot', x: 300, y: 300, props: { positionPct: 40 } },
    { id: 'op', key: 'ana-opinv', x: 540, y: 300, props: { gain: -10, dcV: 12, negV: -12, idealRails: true } },
    { id: 'disp', key: 'mea-disp', x: 760, y: 300 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['ps', 'GND'], ['pot', '2'], 'blue'],
    [['pot', 'W'], ['op', 'IN-']],
    [['ps', 'GND'], ['op', 'IN+'], 'blue'],
    [['op', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-ina': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-dual', x: 120, y: 300, props: { dcV: 12, negV: -12 } },
    { id: 'pot', key: 'ana-pot', x: 300, y: 300, props: { positionPct: 50 } },
    { id: 'ina', key: 'sc-inamp', x: 540, y: 300, props: { gain: 100, dcV: 12, negV: -12, idealRails: true } },
    { id: 'disp', key: 'mea-disp', x: 760, y: 300 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['ps', 'GND'], ['pot', '2'], 'blue'],
    [['pot', 'W'], ['ina', 'IN+']],
    [['ps', 'GND'], ['ina', 'IN-'], 'blue'],
    [['ina', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-cmp': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 120, y: 300, props: { dcV: 5 } },
    { id: 'pot', key: 'ana-pot', x: 300, y: 300, props: { positionPct: 30 } },
    { id: 'cmp', key: 'ana-cmp', x: 520, y: 300, props: { dcV: 5, negV: 0, idealRails: true } },
    { id: 'r1', key: 'ana-res', x: 720, y: 240, props: { resistance: 220 } },
    { id: 'led', key: 'ana-led', x: 880, y: 260 },
  ], [
    [['ps', 'VCC'], ['pot', '1']],
    [['ps', 'GND'], ['pot', '2'], 'blue'],
    [['pot', 'W'], ['cmp', 'IN+']],
    [['ps', 'GND'], ['cmp', 'IN-'], 'blue'],
    [['cmp', 'OUT'], ['r1', '1']],
    [['r1', '2'], ['led', 'A']],
    [['led', 'K'], ['ps', 'GND'], 'blue'],
  ]),
  'trk-ana-osc': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 12 } },
    { id: 'osc', key: 'ana-osc', x: 380, y: 300, props: { fcHz: 1000 } },
    { id: 'disp', key: 'mea-disp', x: 620, y: 300 },
  ], [
    [['ps', 'VCC'], ['osc', 'VCC']],
    [['ps', 'GND'], ['osc', 'GND'], 'blue'],
    [['osc', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),
  'trk-ana-amp': (title, note) => build(title, note, [
    { id: 'gen', key: 'ps-func', x: 100, y: 300, props: { vpp: 4, freqHz: 1000 } },
    { id: 'ps', key: 'ps-dual', x: 100, y: 500, props: { dcV: 12, negV: -12 } },
    { id: 'op', key: 'ana-opnon', x: 320, y: 300, props: { gain: 2, dcV: 12, negV: -12, idealRails: true } },
    { id: 'qn', key: 'ana-npn', x: 540, y: 220, props: { betaGain: 150 } },
    { id: 'qp', key: 'ana-pnp', x: 540, y: 420, props: { betaGain: 120 } },
    { id: 'load', key: 'ana-res', x: 760, y: 320, props: { resistance: 100 } },
  ], [
    [['gen', 'SIG'], ['op', 'IN+']],
    [['gen', 'GND'], ['op', 'IN-'], 'blue'],
    [['op', 'OUT'], ['qn', 'BG']],
    [['op', 'OUT'], ['qp', 'BG']],
    [['ps', 'VCC'], ['qn', 'CD']],
    [['qn', 'ES'], ['load', '1']],
    [['ps', 'VEE'], ['qp', 'ES'], 'blue'],
    [['qp', 'CD'], ['load', '1']],
    [['load', '2'], ['ps', 'GND'], 'blue'],
    [['gen', 'GND'], ['ps', 'GND'], 'blue'],
  ]),
  'trk-ana-buck': (title, note) => build(title, note, [
    { id: 'ps', key: 'ps-single', x: 140, y: 300, props: { dcV: 12 } },
    { id: 'buck', key: 'reg-buck', x: 380, y: 300, props: { regV: 3.3 } },
    { id: 'load', key: 'ana-res', x: 600, y: 300, props: { resistance: 100 } },
    { id: 'disp', key: 'mea-disp', x: 820, y: 300 },
  ], [
    [['ps', 'VCC'], ['buck', 'IN']],
    [['ps', 'GND'], ['buck', 'ADJ'], 'blue'],
    [['buck', 'OUT'], ['load', '1']],
    [['load', '2'], ['ps', 'GND'], 'blue'],
    [['buck', 'OUT'], ['disp', 'IN+']],
    [['ps', 'GND'], ['disp', 'IN-'], 'blue'],
  ]),

  /* --------------------------- COMBINATIONAL --------------------------- */
  'trk-comb-halfadder': (title, note) => build(title, note, [
    { id: 'swA', key: 'dio-sw', x: 180, y: 220, tag: 'A' },
    { id: 'swB', key: 'dio-sw', x: 180, y: 400, tag: 'B' },
    { id: 'xor', key: 'lg-xor', x: 420, y: 220, tag: 'SUM' },
    { id: 'and', key: 'lg-and', x: 420, y: 400, tag: 'CARRY' },
    { id: 'outS', key: 'dio-out', x: 640, y: 220, tag: 'SUM' },
    { id: 'outC', key: 'dio-out', x: 640, y: 400, tag: 'CARRY' },
  ], [
    [['swA', 'OUT'], ['xor', 'A']],
    [['swB', 'OUT'], ['xor', 'B']],
    [['swA', 'OUT'], ['and', 'A']],
    [['swB', 'OUT'], ['and', 'B']],
    [['xor', 'Y'], ['outS', 'IN']],
    [['and', 'Y'], ['outC', 'IN']],
  ]),
  'trk-comb-gates': (title, note) => build(title, note, [
    { id: 'swA', key: 'dio-sw', x: 160, y: 200, tag: 'A' },
    { id: 'swB', key: 'dio-sw', x: 160, y: 320, tag: 'B' },
    { id: 'gAnd', key: 'lg-and', x: 400, y: 140, tag: 'AND' },
    { id: 'gOr', key: 'lg-or', x: 400, y: 260, tag: 'OR' },
    { id: 'gXor', key: 'lg-xor', x: 400, y: 380, tag: 'XOR' },
    { id: 'gNand', key: 'lg-nand', x: 400, y: 500, tag: 'NAND' },
    { id: 'gNot', key: 'lg-not', x: 400, y: 620, tag: 'NOT' },
    { id: 'oAnd', key: 'dio-out', x: 640, y: 140 },
    { id: 'oOr', key: 'dio-out', x: 640, y: 260 },
    { id: 'oXor', key: 'dio-out', x: 640, y: 380 },
    { id: 'oNand', key: 'dio-out', x: 640, y: 500 },
    { id: 'oNot', key: 'dio-out', x: 640, y: 620 },
  ], [
    [['swA', 'OUT'], ['gAnd', 'A']], [['swB', 'OUT'], ['gAnd', 'B']],
    [['swA', 'OUT'], ['gOr', 'A']], [['swB', 'OUT'], ['gOr', 'B']],
    [['swA', 'OUT'], ['gXor', 'A']], [['swB', 'OUT'], ['gXor', 'B']],
    [['swA', 'OUT'], ['gNand', 'A']], [['swB', 'OUT'], ['gNand', 'B']],
    [['swA', 'OUT'], ['gNot', 'A']],
    [['gAnd', 'Y'], ['oAnd', 'IN']], [['gOr', 'Y'], ['oOr', 'IN']], [['gXor', 'Y'], ['oXor', 'IN']],
    [['gNand', 'Y'], ['oNand', 'IN']], [['gNot', 'Y'], ['oNot', 'IN']],
  ]),
  'trk-comb-fulladder': (title, note) => build(title, note, [
    { id: 'swA', key: 'dio-sw', x: 180, y: 160, tag: 'A' },
    { id: 'swB', key: 'dio-sw', x: 180, y: 300, tag: 'B' },
    { id: 'swC', key: 'dio-sw', x: 180, y: 440, tag: 'CIN' },
    { id: 'add', key: 'msi-add', x: 480, y: 300 },
    { id: 'outS', key: 'dio-out', x: 720, y: 240, tag: 'SUM' },
    { id: 'outC', key: 'dio-out', x: 720, y: 380, tag: 'COUT' },
  ], [
    [['swA', 'OUT'], ['add', 'A']],
    [['swB', 'OUT'], ['add', 'B']],
    [['swC', 'OUT'], ['add', 'CIN']],
    [['add', 'SUM'], ['outS', 'IN']],
    [['add', 'COUT'], ['outC', 'IN']],
  ]),
  'trk-comb-mux': (title, note) => build(title, note, [
    { id: 'sw0', key: 'dio-sw', x: 180, y: 160, tag: 'D0' },
    { id: 'sw1', key: 'dio-sw', x: 180, y: 280, tag: 'D1' },
    { id: 'lo', key: 'dio-lo', x: 180, y: 400, tag: '0' },
    { id: 'sel', key: 'dio-sw', x: 180, y: 560, tag: 'S0' },
    { id: 'mux', key: 'msi-mux', x: 500, y: 300 },
    { id: 'out', key: 'dio-out', x: 760, y: 300, tag: 'Y' },
  ], [
    [['sw0', 'OUT'], ['mux', 'D0']],
    [['sw1', 'OUT'], ['mux', 'D1']],
    [['lo', 'OUT'], ['mux', 'D2']],
    [['lo', 'OUT'], ['mux', 'D3']],
    [['sel', 'OUT'], ['mux', 'S0']],
    [['lo', 'OUT'], ['mux', 'S1']],
    [['mux', 'Y'], ['out', 'IN']],
  ]),
  'trk-comb-comp': (title, note) => {
    const defs: Def[] = [
      { id: 'swA', key: 'dio-7sw', x: 160, y: 220, props: { segDigit: 5 }, tag: 'A' },
      { id: 'swB', key: 'dio-7sw', x: 160, y: 480, props: { segDigit: 5 }, tag: 'B' },
    ];
    const links: Link[] = [];
    [0, 1, 2, 3].forEach((i) => {
      defs.push({ id: `x${i}`, key: 'lg-xor', x: 400, y: 150 + i * 120, tag: `A${i}⊕B${i}` });
      links.push([[`swA`, `Q${i}`], [`x${i}`, 'A']], [[`swB`, `Q${i}`], [`x${i}`, 'B']]);
    });
    defs.push(
      { id: 'a01', key: 'lg-or', x: 600, y: 210 },
      { id: 'a23', key: 'lg-or', x: 600, y: 450 },
      { id: 'aAll', key: 'lg-or', x: 780, y: 330 },
      { id: 'inv', key: 'lg-not', x: 780, y: 560, tag: 'EQUAL' },
      { id: 'out', key: 'dio-out', x: 980, y: 560, tag: 'A = B' },
    );
    links.push([['x0', 'Y'], ['a01', 'A']], [['x1', 'Y'], ['a01', 'B']], [['x2', 'Y'], ['a23', 'A']], [['x3', 'Y'], ['a23', 'B']], [['a01', 'Y'], ['aAll', 'A']], [['a23', 'Y'], ['aAll', 'B']], [['aAll', 'Y'], ['inv', 'A']], [['inv', 'Y'], ['out', 'IN']]);
    return build(title, note, defs, links);
  },
  'trk-comb-ripple': (title, note) => {
    const defs: Def[] = [
      { id: 'lo', key: 'dio-lo', x: 180, y: 840, tag: '0' },
      { id: 'hi', key: 'dio-hi', x: 180, y: 760, tag: '1' },
    ];
    const links: Link[] = [[['lo', 'OUT'], ['ad0', 'CIN']], [['hi', 'OUT'], ['ad0', 'B']], [['lo', 'OUT'], ['ad1', 'B']], [['lo', 'OUT'], ['ad2', 'B']], [['lo', 'OUT'], ['ad3', 'B']]];
    [0, 1, 2, 3].forEach((i) => {
      const y = 160 + i * 170;
      defs.push({ id: `swA${i}`, key: 'dio-sw', x: 180, y: y - 40, tag: `A${i}` });
      defs.push({ id: `ad${i}`, key: 'msi-add', x: 500, y, tag: `BIT ${i}` });
      defs.push({ id: `outS${i}`, key: 'dio-out', x: 760, y: y - 30, tag: `S${i}` });
      links.push([[`swA${i}`, 'OUT'], [`ad${i}`, 'A']], [[`ad${i}`, 'SUM'], [`outS${i}`, 'IN']]);
    });
    links.push([['ad0', 'COUT'], ['ad1', 'CIN']], [['ad1', 'COUT'], ['ad2', 'CIN']], [['ad2', 'COUT'], ['ad3', 'CIN']]);
    defs.push({ id: 'outC', key: 'dio-out', x: 760, y: 720, tag: 'CARRY OUT' });
    links.push([['ad3', 'COUT'], ['outC', 'IN']]);
    return build(title, note, defs, links);
  },
  'trk-comb-ctrl': (title, note) => build(title, note, [
    { id: 'swA', key: 'dio-sw', x: 160, y: 180, tag: 'A' },
    { id: 'swB', key: 'dio-sw', x: 160, y: 320, tag: 'B' },
    { id: 'swC', key: 'dio-sw', x: 160, y: 460, tag: 'C' },
    { id: 'gAnd', key: 'lg-and', x: 400, y: 220, tag: 'A·B' },
    { id: 'gOr', key: 'lg-or', x: 400, y: 400, tag: 'B+C' },
    { id: 'gNot', key: 'lg-not', x: 400, y: 560, tag: 'C̄' },
    { id: 'gMix', key: 'lg-and', x: 600, y: 320, tag: 'RUN' },
    { id: 'o1', key: 'dio-out', x: 820, y: 200, tag: 'A·B' },
    { id: 'o2', key: 'dio-out', x: 820, y: 320, tag: 'RUN' },
    { id: 'o3', key: 'dio-out', x: 820, y: 560, tag: 'STOP' },
  ], [
    [['swA', 'OUT'], ['gAnd', 'A']], [['swB', 'OUT'], ['gAnd', 'B']],
    [['swB', 'OUT'], ['gOr', 'A']], [['swC', 'OUT'], ['gOr', 'B']],
    [['swC', 'OUT'], ['gNot', 'A']],
    [['gAnd', 'Y'], ['gMix', 'A']], [['gOr', 'Y'], ['gMix', 'B']],
    [['gAnd', 'Y'], ['o1', 'IN']], [['gMix', 'Y'], ['o2', 'IN']], [['gNot', 'Y'], ['o3', 'IN']],
  ]),

  /* ----------------------------- SEQUENTIAL ---------------------------- */
  'trk-seq-sr': (title, note) => build(title, note, [
    { id: 'swS', key: 'dio-btn', x: 180, y: 240, tag: 'SET' },
    { id: 'swR', key: 'dio-btn', x: 180, y: 440, tag: 'RESET' },
    { id: 'ff', key: 'ff-srl', x: 460, y: 340 },
    { id: 'oQ', key: 'dio-out', x: 700, y: 260, tag: 'Q' },
    { id: 'oQN', key: 'dio-out', x: 700, y: 420, tag: 'Q̅' },
  ], [
    [['swS', 'OUT'], ['ff', 'S']],
    [['swR', 'OUT'], ['ff', 'R']],
    [['ff', 'Q'], ['oQ', 'IN']],
    [['ff', 'QN'], ['oQN', 'IN']],
  ]),
  'trk-seq-dlatch': (title, note) => build(title, note, [
    { id: 'swD', key: 'dio-sw', x: 180, y: 220, tag: 'D' },
    { id: 'en', key: 'dio-btn', x: 180, y: 440, tag: 'ENABLE' },
    { id: 'ff', key: 'ff-dl', x: 460, y: 340 },
    { id: 'oQ', key: 'dio-out', x: 700, y: 260, tag: 'Q' },
    { id: 'oQN', key: 'dio-out', x: 700, y: 420, tag: 'Q̅' },
  ], [
    [['swD', 'OUT'], ['ff', 'D']],
    [['en', 'OUT'], ['ff', 'CLK']],
    [['ff', 'Q'], ['oQ', 'IN']],
    [['ff', 'QN'], ['oQN', 'IN']],
  ]),
  'trk-seq-shift': (title, note) => build(title, note, [
    { id: 'clk', key: 'dio-clk', x: 180, y: 460, props: { freqHz: 1 }, tag: 'CLK 1 Hz' },
    { id: 'swD', key: 'dio-sw', x: 180, y: 200, tag: 'SERIAL IN' },
    { id: 'lo', key: 'dio-lo', x: 180, y: 600, tag: '0' },
    { id: 'sipo', key: 'msi-sipo', x: 460, y: 340 },
    { id: 'o0', key: 'dio-out', x: 720, y: 200, tag: 'Q0' },
    { id: 'o1', key: 'dio-out', x: 720, y: 290, tag: 'Q1' },
    { id: 'o2', key: 'dio-out', x: 720, y: 380, tag: 'Q2' },
    { id: 'o3', key: 'dio-out', x: 720, y: 470, tag: 'Q3' },
  ], [
    [['swD', 'OUT'], ['sipo', 'DIN']],
    [['clk', 'OUT'], ['sipo', 'CLK']],
    [['lo', 'OUT'], ['sipo', 'RST']],
    [['sipo', 'Q0'], ['o0', 'IN']], [['sipo', 'Q1'], ['o1', 'IN']], [['sipo', 'Q2'], ['o2', 'IN']], [['sipo', 'Q3'], ['o3', 'IN']],
  ]),
  'trk-seq-modn': (title, note) => build(title, note, [
    { id: 'clk', key: 'dio-clk', x: 180, y: 300, props: { freqHz: 2 }, tag: 'CLK 2 Hz' },
    { id: 'lo', key: 'dio-lo', x: 180, y: 520, tag: 'RST = 0' },
    { id: 'cnt', key: 'msi-cnt', x: 460, y: 340 },
    { id: 'o3', key: 'dio-out', x: 720, y: 180, tag: 'Q3 · 8' },
    { id: 'o2', key: 'dio-out', x: 720, y: 270, tag: 'Q2 · 4' },
    { id: 'o1', key: 'dio-out', x: 720, y: 360, tag: 'Q1 · 2' },
    { id: 'o0', key: 'dio-out', x: 720, y: 450, tag: 'Q0 · 1' },
  ], [
    [['clk', 'OUT'], ['cnt', 'CLK']],
    [['lo', 'OUT'], ['cnt', 'RST']],
    [['cnt', 'Q3'], ['o3', 'IN']], [['cnt', 'Q2'], ['o2', 'IN']], [['cnt', 'Q1'], ['o1', 'IN']], [['cnt', 'Q0'], ['o0', 'IN']],
  ]),
  'trk-seq-dff': (title, note) => build(title, note, [
    { id: 'clk', key: 'dio-clk', x: 180, y: 480, props: { freqHz: 1 }, tag: 'CLK 1 Hz' },
    { id: 'swD', key: 'dio-sw', x: 180, y: 220, tag: 'D' },
    { id: 'ff', key: 'ff-dff', x: 460, y: 340 },
    { id: 'oQ', key: 'dio-out', x: 700, y: 260, tag: 'Q' },
    { id: 'oQN', key: 'dio-out', x: 700, y: 420, tag: 'Q̅' },
  ], [
    [['swD', 'OUT'], ['ff', 'D']],
    [['clk', 'OUT'], ['ff', 'CLK']],
    [['ff', 'Q'], ['oQ', 'IN']],
    [['ff', 'QN'], ['oQN', 'IN']],
  ]),
  'trk-seq-fsm': (title, note) => build(title, note, [
    { id: 'swIn', key: 'dio-sw', x: 160, y: 200, tag: 'INPUT X' },
    { id: 'clk', key: 'dio-clk', x: 160, y: 620, props: { freqHz: 1 }, tag: 'CLK 1 Hz' },
    { id: 'ff1', key: 'ff-dff', x: 400, y: 260, tag: 'STATE A' },
    { id: 'ff2', key: 'ff-dff', x: 400, y: 480, tag: 'STATE B' },
    { id: 'gAnd', key: 'lg-and', x: 640, y: 380, tag: 'A·B' },
    { id: 'oQ1', key: 'dio-out', x: 860, y: 180, tag: 'Q1' },
    { id: 'oQ2', key: 'dio-out', x: 860, y: 300, tag: 'Q2' },
    { id: 'oAnd', key: 'dio-out', x: 860, y: 420, tag: 'Q1·Q2' },
  ], [
    [['swIn', 'OUT'], ['ff1', 'D']],
    [['clk', 'OUT'], ['ff1', 'CLK']],
    [['clk', 'OUT'], ['ff2', 'CLK']],
    [['ff1', 'Q'], ['ff2', 'D']],
    [['ff1', 'Q'], ['gAnd', 'A']],
    [['ff2', 'Q'], ['gAnd', 'B']],
    [['ff1', 'Q'], ['oQ1', 'IN']],
    [['ff2', 'Q'], ['oQ2', 'IN']],
    [['gAnd', 'Y'], ['oAnd', 'IN']],
  ]),
  'trk-seq-cascade': (title, note) => build(title, note, [
    { id: 'clk', key: 'dio-clk', x: 160, y: 300, props: { freqHz: 1 }, tag: 'CLK 1 Hz' },
    { id: 'lo', key: 'dio-lo', x: 160, y: 480, tag: 'RST = 0' },
    { id: 'cnt1', key: 'msi-cnt', x: 440, y: 300, tag: 'LOW NIBBLE' },
    { id: 'cnt2', key: 'msi-cnt', x: 700, y: 300, tag: 'HIGH NIBBLE' },
    { id: 'o1', key: 'dio-out', x: 940, y: 240, tag: 'Q0 LOW' },
    { id: 'o2', key: 'dio-out', x: 940, y: 400, tag: 'Q0 HIGH' },
  ], [
    [['clk', 'OUT'], ['cnt1', 'CLK']],
    [['cnt1', 'Q3'], ['cnt2', 'CLK']],
    [['lo', 'OUT'], ['cnt1', 'RST']],
    [['lo', 'OUT'], ['cnt2', 'RST']],
    [['cnt1', 'Q0'], ['o1', 'IN']],
    [['cnt2', 'Q0'], ['o2', 'IN']],
  ]),
  'trk-seq-sync': (title, note) => build(title, note, [
    { id: 'clk', key: 'dio-clk', x: 160, y: 360, props: { freqHz: 1 }, tag: 'SYSTEM CLK' },
    { id: 'swD', key: 'dio-sw', x: 160, y: 180, tag: 'DATA IN' },
    { id: 'lo', key: 'dio-lo', x: 160, y: 560, tag: 'RST = 0' },
    { id: 'sipo', key: 'msi-sipo', x: 440, y: 260, tag: 'REGISTER' },
    { id: 'cnt', key: 'msi-cnt', x: 440, y: 540, tag: 'COUNTER' },
    { id: 'oReg', key: 'dio-out', x: 720, y: 200, tag: 'Q0 REG' },
    { id: 'oCnt', key: 'dio-out', x: 720, y: 540, tag: 'Q0 COUNT' },
  ], [
    [['swD', 'OUT'], ['sipo', 'DIN']],
    [['clk', 'OUT'], ['sipo', 'CLK']],
    [['clk', 'OUT'], ['cnt', 'CLK']],
    [['lo', 'OUT'], ['sipo', 'RST']],
    [['lo', 'OUT'], ['cnt', 'RST']],
    [['sipo', 'Q0'], ['oReg', 'IN']],
    [['cnt', 'Q0'], ['oCnt', 'IN']],
  ]),
};

/** Returns a studio project for a track circuit kind, or null when the kind uses a motor example. */
export function trackExampleProject(title: string, kind: string, note?: string): WBProject | null {
  const fn = BUILDERS[kind];
  if (!fn) return null;
  return fn(title, note ?? '');
}

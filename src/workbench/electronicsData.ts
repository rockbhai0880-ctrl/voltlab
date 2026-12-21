/* Extended engineering catalog, terminal pinouts, footprints, and variants for:
   1. Sensors & Signal Conditioning
   2. Measurement & Instrumentation / DAQ
   3. DC Machines (complete machines & stator/rotor sub-assemblies)
   4. Analog Electronics (passives, semiconductors, op-amps, functional blocks) */

import type { Kit, LibraryGroup, WBComp, WBCompProps, WireDef } from './model';
import {
  DIGITAL_BOX_SPEC,
  DIGITAL_KITS,
  DIGITAL_LABEL_PREFIX,
  DIGITAL_LIBRARY_GROUPS,
  DIGITAL_WIRING_SIZE,
  digitalTerminalDefs,
} from './digitalData';

export { DIGITAL_KITS };

export const EXTRA_KITS: Kit[] = [
  'dc_supply',
  'resistor',
  'capacitor',
  'inductor',
  'transformer',
  'diode',
  'transistor',
  'bridge_rect',
  'opamp',
  'filter_block',
  'cond_block',
  'regulator',
  'sensor',
  'daq_block',
  'dc_machine',
  'dc_part',
];

export const ALL_EXTRA_KITS: Kit[] = [...EXTRA_KITS, ...DIGITAL_KITS];

export const EXTRA_LABEL_PREFIX: Record<Kit, string> = {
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
  dc_supply: 'PS',
  resistor: 'R',
  capacitor: 'C',
  inductor: 'L',
  transformer: 'T',
  diode: 'D',
  transistor: 'Q',
  bridge_rect: 'BR',
  opamp: 'U',
  filter_block: 'FLT',
  cond_block: 'SC',
  regulator: 'VR',
  sensor: 'SEN',
  daq_block: 'DAQ',
  dc_machine: 'DCM',
  dc_part: 'DC',
  lib_symbol: 'SYM',
  ...DIGITAL_LABEL_PREFIX,
} as Record<Kit, string>;

export const EXTRA_BOX_SPEC: Record<string, { w: number; h: number }> = {
  dc_supply: { w: 120, h: 124 },
  resistor: { w: 96, h: 64 },
  capacitor: { w: 88, h: 64 },
  inductor: { w: 96, h: 64 },
  transformer: { w: 112, h: 112 },
  diode: { w: 88, h: 64 },
  transistor: { w: 96, h: 96 },
  bridge_rect: { w: 108, h: 108 },
  opamp: { w: 116, h: 104 },
  filter_block: { w: 116, h: 92 },
  cond_block: { w: 120, h: 100 },
  regulator: { w: 108, h: 88 },
  sensor: { w: 116, h: 96 },
  daq_block: { w: 128, h: 104 },
  dc_machine: { w: 136, h: 132 },
  dc_part: { w: 114, h: 94 },
  lib_symbol: { w: 96, h: 96 },
  ...DIGITAL_BOX_SPEC,
};

export const EXTRA_WIRING_SIZE: Record<string, { w: number; h: number }> = {
  dc_supply: { w: 112, h: 96 },
  resistor: { w: 88, h: 52 },
  capacitor: { w: 80, h: 56 },
  inductor: { w: 88, h: 54 },
  transformer: { w: 108, h: 98 },
  diode: { w: 80, h: 52 },
  transistor: { w: 84, h: 78 },
  bridge_rect: { w: 92, h: 82 },
  opamp: { w: 106, h: 86 },
  filter_block: { w: 106, h: 80 },
  cond_block: { w: 112, h: 88 },
  regulator: { w: 98, h: 78 },
  sensor: { w: 104, h: 86 },
  daq_block: { w: 120, h: 92 },
  dc_machine: { w: 138, h: 130 },
  dc_part: { w: 108, h: 82 },
  lib_symbol: { w: 96, h: 96 },
  ...DIGITAL_WIRING_SIZE,
};

export function extraTerminalDefs(comp: WBComp): WireDef[] {
  const id = comp.id;
  const t = (term: string, label: string, x: number, y: number, ox: number, oy: number): WireDef => ({
    comp: id,
    term,
    label,
    x,
    y,
    ox,
    oy,
  });

  switch (comp.kit) {
    case 'dc_supply': {
      if (comp.variant === 'dual-rail') {
        return [
          t('VCC', '+V', 60, -32, 1, 0),
          t('GND', 'GND', 60, 0, 1, 0),
          t('VEE', '-V', 60, 32, 1, 0),
        ];
      }
      if (comp.variant === 'ac-func') {
        return [
          t('SIG', 'SIG', 60, -24, 1, 0),
          t('GND', 'GND', 60, 24, 1, 0),
        ];
      }
      return [
        t('VCC', '+', 60, -24, 1, 0),
        t('GND', '-', 60, 24, 1, 0),
      ];
    }

    case 'resistor': {
      if (comp.variant === 'potentiometer' || comp.variant === 'trimmer' || comp.variant === 'divider') {
        return [
          t('1', '1', -48, 0, -1, 0),
          t('W', comp.variant === 'divider' ? 'OUT' : 'W', 0, -36, 0, -1),
          t('2', '2', 48, 0, 1, 0),
        ];
      }
      return [
        t('1', '1', -48, 0, -1, 0),
        t('2', '2', 48, 0, 1, 0),
      ];
    }

    case 'capacitor': {
      const pol = comp.variant === 'electrolytic' || comp.variant === 'tantalum';
      return [
        t('1', pol ? '+' : '1', -44, 0, -1, 0),
        t('2', pol ? '-' : '2', 44, 0, 1, 0),
      ];
    }

    case 'inductor':
      return [
        t('1', '1', -48, 0, -1, 0),
        t('2', '2', 48, 0, 1, 0),
      ];

    case 'transformer':
      if (comp.variant === 'center-tap') {
        return [
          t('P1', 'P1', -56, -28, -1, 0),
          t('P2', 'P2', -56, 28, -1, 0),
          t('S1', 'S1', 56, -32, 1, 0),
          t('CT', 'CT', 56, 0, 1, 0),
          t('S2', 'S2', 56, 32, 1, 0),
        ];
      }
      return [
        t('P1', 'P1', -56, -28, -1, 0),
        t('P2', 'P2', -56, 28, -1, 0),
        t('S1', 'S1', 56, -28, 1, 0),
        t('S2', 'S2', 56, 28, 1, 0),
      ];

    case 'diode':
      return [
        t('A', 'A', -44, 0, -1, 0),
        t('K', 'K', 44, 0, 1, 0),
      ];

    case 'transistor': {
      const isFet = comp.variant === 'n-mosfet' || comp.variant === 'p-mosfet' || comp.variant === 'jfet';
      return [
        t('BG', isFet ? 'G' : 'B', -48, 0, -1, 0),
        t('CD', isFet ? 'D' : 'C', 20, -48, 0, -1),
        t('ES', isFet ? 'S' : 'E', 20, 48, 0, 1),
      ];
    }

    case 'bridge_rect':
      return [
        t('AC1', 'AC1', -54, -24, -1, 0),
        t('AC2', 'AC2', -54, 24, -1, 0),
        t('+', '+', 54, -24, 1, 0),
        t('-', '-', 54, 24, 1, 0),
      ];

    case 'opamp':
      return [
        t('IN+', '+', -58, -24, -1, 0),
        t('IN-', '-', -58, 24, -1, 0),
        t('V+', 'V+', 0, -52, 0, -1),
        t('V-', 'V-', 0, 52, 0, 1),
        t('OUT', 'OUT', 58, 0, 1, 0),
      ];

    case 'filter_block':
      return [
        t('IN', 'IN', -58, 0, -1, 0),
        t('GND', 'GND', 0, 46, 0, 1),
        t('OUT', 'OUT', 58, 0, 1, 0),
      ];

    case 'cond_block': {
      if (comp.variant === 'mux') {
        return [
          t('IN0', 'I0', -60, -30, -1, 0),
          t('IN1', 'I1', -60, -10, -1, 0),
          t('IN2', 'I2', -60, 10, -1, 0),
          t('IN3', 'I3', -60, 30, -1, 0),
          t('GND', 'GND', 0, 50, 0, 1),
          t('OUT', 'OUT', 60, 0, 1, 0),
        ];
      }
      if (comp.variant === 'isolator' || comp.variant === 'demodulator' || comp.variant === 'ov-oc-guard') {
        return [
          t('IN+', 'IN+', -60, -22, -1, 0),
          t('IN-', 'IN-', -60, 22, -1, 0),
          t('OUT+', 'OUT+', 60, -22, 1, 0),
          t('OUT-', 'OUT-', 60, 22, 1, 0),
        ];
      }
      return [
        t('IN', 'IN', -60, -18, -1, 0),
        t('VCC', 'V+', 0, -50, 0, -1),
        t('GND', 'GND', -60, 22, -1, 0),
        t('OUT', 'OUT', 60, 0, 1, 0),
      ];
    }

    case 'regulator':
      return [
        t('IN', 'IN', -54, 0, -1, 0),
        t('ADJ', comp.variant === 'lm317' || comp.variant === 'lm337' ? 'ADJ' : 'GND', 0, 44, 0, 1),
        t('OUT', 'OUT', 54, 0, 1, 0),
      ];

    case 'sensor': {
      if (comp.variant === 'thermistor-ntc' || comp.variant === 'thermistor-ptc' || comp.variant === 'ldr') {
        return [
          t('1', '1', -54, 0, -1, 0),
          t('2', '2', 54, 0, 1, 0),
        ];
      }
      if (comp.variant === 'lvdt') {
        return [
          t('EX+', 'EX+', -58, -22, -1, 0),
          t('EX-', 'EX-', -58, 22, -1, 0),
          t('SIG+', 'S+', 58, -22, 1, 0),
          t('SIG-', 'S-', 58, 22, 1, 0),
        ];
      }
      if (comp.variant === 'sensor-nut' || comp.variant === 'sensor-nipple' || comp.variant === 'shutoff-valve' || comp.variant === 'sensor-plug' || comp.variant === 'protective-cover') {
        return [
          t('P1', 'P1', -54, 0, -1, 0),
          t('P2', 'P2', 54, 0, 1, 0),
        ];
      }
      if (comp.variant === 'potentiometer') {
        return [
          t('VCC', '1', -58, -22, -1, 0),
          t('GND', '3', -58, 22, -1, 0),
          t('SIG', 'W', 58, 0, 1, 0),
        ];
      }
      return [
        t('VCC', 'V+', -58, -22, -1, 0),
        t('GND', 'GND', -58, 22, -1, 0),
        t('SIG', 'SIG', 58, 0, 1, 0),
      ];
    }

    case 'daq_block': {
      if (comp.variant === 'digital-display' || comp.variant === 'analog-meter') {
        return [
          t('IN+', '+', -64, -20, -1, 0),
          t('IN-', '-', -64, 20, -1, 0),
        ];
      }
      return [
        t('IN', comp.variant === 'dac' ? 'DIN' : 'AIN', -64, -20, -1, 0),
        t('VREF', 'VREF', 0, -52, 0, -1),
        t('GND', 'GND', -64, 22, -1, 0),
        t('OUT', comp.variant === 'adc' ? 'DOUT' : 'OUT', 64, 0, 1, 0),
      ];
    }

    case 'dc_machine':
      return [
        t('A1', 'A1', -44, -66, 0, -1),
        t('A2', 'A2', -12, -66, 0, -1),
        t('F1', 'F1', 20, -66, 0, -1),
        t('F2', 'F2', 52, -66, 0, -1),
        t('PE', 'PE', 68, 44, 1, 0),
      ];

    case 'dc_part': {
      if (comp.variant === 'rotating-rectifier') {
        return [
          t('AC1', 'AC1', -56, -20, -1, 0),
          t('AC2', 'AC2', -56, 20, -1, 0),
          t('F+', 'F+', 56, -20, 1, 0),
          t('F-', 'F-', 56, 20, 1, 0),
        ];
      }
      if (comp.variant === 'terminal-box') {
        return [
          t('A1', 'A1', -56, -22, -1, 0),
          t('A2', 'A2', -56, 22, -1, 0),
          t('F1', 'F1', 56, -22, 1, 0),
          t('F2', 'F2', 56, 22, 1, 0),
        ];
      }
      const isField = comp.variant === 'field-winding' || comp.variant === 'field-pole';
      const isInter = comp.variant === 'auxiliary-pole';
      const isArm = comp.variant === 'armature-winding' || comp.variant === 'armature-core' || comp.variant === 'commutator' || comp.variant === 'brushes';
      const leftLabel = isField ? 'F1' : isInter ? 'B1' : isArm ? 'A1' : 'M1';
      const rightLabel = isField ? 'F2' : isInter ? 'B2' : isArm ? 'A2' : 'M2';
      return [
        t(leftLabel, leftLabel, -56, 0, -1, 0),
        t(rightLabel, rightLabel, 56, 0, 1, 0),
      ];
    }

    default:
      return digitalTerminalDefs(comp);
  }
}

export const EXTRA_LIBRARY_GROUPS: LibraryGroup[] = [
  {
    key: 'sensors',
    title: 'Sensors & Signal Conditioning',
    shortTitle: 'Sensors',
    items: [
      // Primary Sensors
      { key: 'sen-ntc', kit: 'sensor', title: 'Thermistor (NTC)', sub: '10 kΩ @ 25°C · β=3950', variant: 'thermistor-ntc', props: { tempC: 25, r0: 10000, beta: 3950 } },
      { key: 'sen-ptc', kit: 'sensor', title: 'Thermistor (PTC)', sub: '1 kΩ · +0.7%/°C', variant: 'thermistor-ptc', props: { tempC: 25, r0: 1000 } },
      { key: 'sen-ldr', kit: 'sensor', title: 'Photoresistor (LDR)', sub: 'Light sensor · lux', variant: 'ldr', props: { lightLux: 500, r0: 10000 } },
      { key: 'sen-pot', kit: 'sensor', title: 'Potentiometer Sensor', sub: 'Linear / rotary position', variant: 'potentiometer', props: { resistance: 10000, positionPct: 50 } },
      { key: 'sen-lvdt', kit: 'sensor', title: 'LVDT Displacement', sub: 'AC diff transformer ±10 mm', variant: 'lvdt', props: { dispMm: 2.5, gain: 0.4, freqHz: 2500 } },
      { key: 'sen-acc', kit: 'sensor', title: 'Accelerometer (MEMS)', sub: '300 mV/g · ±5 g axis', variant: 'accelerometer', props: { accelG: 1.0, dcV: 3.3 } },
      // Sensor Accessories
      { key: 'acc-nut', kit: 'sensor', title: 'Sensor Nut', sub: 'M12 / G½ lock nut fitting', variant: 'sensor-nut', props: { threadSpec: 'G1/2 · Brass', pressureBar: 16 } },
      { key: 'acc-nip', kit: 'sensor', title: 'Sensor Nipple', sub: 'G½ process hex nipple', variant: 'sensor-nipple', props: { threadSpec: 'G1/2 × M20 SS316', pressureBar: 25 } },
      { key: 'acc-val', kit: 'sensor', title: 'Shut-off Valve', sub: 'Process isolation ball valve', variant: 'shutoff-valve', props: { valveOpen: true, pressureBar: 40 } },
      { key: 'acc-plg', kit: 'sensor', title: 'Sensor Plug', sub: 'Blanking / M12 sealing plug', variant: 'sensor-plug', props: { threadSpec: 'M12×1 IP68' } },
      { key: 'acc-cov', kit: 'sensor', title: 'Protective Cover', sub: 'IP67 thermowell / guard', variant: 'protective-cover', props: { threadSpec: 'SS316L Hood · IP67' } },
      // Signal Conditioning
      { key: 'sc-inamp', kit: 'opamp', title: 'Instrumentation Amp', sub: 'High-CMRR 3-opamp INA', variant: 'inamp', props: { gain: 100, dcV: 12, negV: -12, idealRails: true } },
      { key: 'sc-chg', kit: 'opamp', title: 'Charge Amplifier', sub: 'Piezo pC → V converter', variant: 'charge-amp', props: { capUf: 0.001, gain: 10, dcV: 12, negV: -12, idealRails: true } },
      { key: 'flt-lp', kit: 'filter_block', title: 'Low-Pass Filter', sub: 'Anti-aliasing · fc cut-off', variant: 'low-pass', props: { fcHz: 1000, qFactor: 0.707 } },
      { key: 'flt-hp', kit: 'filter_block', title: 'High-Pass Filter', sub: 'DC blocking · fc cut-off', variant: 'high-pass', props: { fcHz: 50, qFactor: 0.707 } },
      { key: 'flt-bp', kit: 'filter_block', title: 'Band-Pass Filter', sub: 'Narrowband carrier filter', variant: 'band-pass', props: { fcHz: 1000, qFactor: 5 } },
      { key: 'flt-bs', kit: 'filter_block', title: 'Band-Stop (Notch)', sub: '50/60 Hz hum rejection', variant: 'band-stop', props: { fcHz: 50, qFactor: 8 } },
      { key: 'sc-iso', kit: 'cond_block', title: 'Electrical Isolator', sub: '2500 Vrms galvanic/opto', variant: 'isolator', props: { gain: 1 } },
      { key: 'sc-div', kit: 'resistor', title: 'Voltage Divider', sub: 'Precision R1 / R2 tap', variant: 'divider', props: { resistance: 10000, positionPct: 50 } },
      { key: 'sc-i2v', kit: 'cond_block', title: 'I-to-V Converter', sub: 'Transimpedance / 4–20mA→V', variant: 'i2v', props: { gain: 250, dcV: 5 } },
      { key: 'sc-tvs', kit: 'diode', title: 'Overvoltage TVS', sub: 'Bidirectional clamp guard', variant: 'tvs', props: { zenerV: 15 } },
      { key: 'sc-psd', kit: 'cond_block', title: 'Phase Demodulator', sub: 'PSD synchronous lock-in', variant: 'demodulator', props: { gain: 1.5, phaseDeg: 0 } },
      { key: 'sc-sh', kit: 'cond_block', title: 'Sample & Hold (S/H)', sub: 'Track / hold analog latch', variant: 'sample-hold', props: { holdMode: false, holdV: 0 } },
      { key: 'sc-mux', kit: 'cond_block', title: 'Analog Multiplexer', sub: '4:1 channel selector', variant: 'mux', props: { muxCh: 0 } },
    ],
  },
  {
    key: 'measurement',
    title: 'Measurement & Instrumentation',
    shortTitle: 'Measurement',
    items: [
      // Conversion Devices
      { key: 'mea-ph', kit: 'sensor', title: 'pH Electrode', sub: 'Nernst −59.16 mV/pH · 0–14', variant: 'ph-electrode', props: { phVal: 7.0, tempC: 25 } },
      { key: 'mea-pmt', kit: 'sensor', title: 'Photomultiplier (PMT)', sub: 'HV dynode photon sensor', variant: 'pmt', props: { lightLux: 20, hvV: 800 } },
      { key: 'mea-v2i', kit: 'cond_block', title: 'V-to-I Transmitter', sub: '0–10 V → 4–20 mA loop', variant: 'v2i', props: { gain: 10 } },
      { key: 'mea-disp', kit: 'daq_block', title: 'Digital Readout', sub: '4½-digit panel LED meter', variant: 'digital-display', props: { vref: 10 } },
      { key: 'mea-scale', kit: 'daq_block', title: 'Analog Meter Scale', sub: 'Moving-coil needle scale', variant: 'analog-meter', props: { vref: 10 } },
      // Data Acquisition & Processing
      { key: 'daq-adc', kit: 'daq_block', title: 'ADC Converter', sub: '12-bit SAR · 100 kSPS', variant: 'adc', props: { bits: 12, sampleKsps: 100, vref: 5 } },
      { key: 'daq-dac', kit: 'daq_block', title: 'DAC Converter', sub: '12-bit buffered Vout', variant: 'dac', props: { bits: 12, dacCode: 2048, vref: 5 } },
      { key: 'daq-mcu', kit: 'daq_block', title: 'MCU / DSP Core', sub: 'Embedded 32-bit processor', variant: 'mcu', props: { bits: 12, vref: 3.3, fcHz: 1000, gain: 1 } },
      { key: 'daq-ctrl', kit: 'daq_block', title: 'DAQ Controller', sub: 'Acquisition & pre-process', variant: 'daq-controller', props: { sampleKsps: 50, vref: 10 } },
      { key: 'daq-scada', kit: 'daq_block', title: 'SCADA / Telemetry', sub: 'Modbus/RF alarm & actuator', variant: 'scada', props: { vref: 10 } },
      // Power Supply & Support
      { key: 'ps-dual', kit: 'dc_supply', title: 'DC Rail Supply (±V)', sub: '+12V / GND / −12V bench', variant: 'dual-rail', props: { dcV: 12, negV: -12 } },
      { key: 'ps-single', kit: 'dc_supply', title: 'DC Supply (+5 / 24V)', sub: 'Regulated single rail', variant: 'single-rail', props: { dcV: 5 } },
      { key: 'ps-func', kit: 'dc_supply', title: 'AC Signal Generator', sub: 'Sine / Square / Tri source', variant: 'ac-func', props: { vpp: 10, freqHz: 1000 } },
      { key: 'reg-317', kit: 'regulator', title: 'LM317 Regulator', sub: '+1.25 to +37 V adj pos', variant: 'lm317', props: { regV: 5.0 } },
      { key: 'reg-337', kit: 'regulator', title: 'LM337 Regulator', sub: '−1.25 to −37 V adj neg', variant: 'lm337', props: { regV: -5.0 } },
      { key: 'reg-7805', kit: 'regulator', title: '78xx Pos Regulator', sub: '+5/+9/+12/+15 V fixed', variant: '78xx', props: { regV: 5.0 } },
      { key: 'reg-7905', kit: 'regulator', title: '79xx Neg Regulator', sub: '−5/−9/−12/−15 V fixed', variant: '79xx', props: { regV: -5.0 } },
      { key: 'flt-pwr', kit: 'filter_block', title: 'Power EMI Filter', sub: 'LC Pi rail noise filter', variant: 'power-filter', props: { fcHz: 100, qFactor: 0.8 } },
      { key: 'sc-prot', kit: 'cond_block', title: 'OV / OC Protection', sub: 'Overvoltage / overcurrent', variant: 'ov-oc-guard', props: { regV: 24, ratedA: 2 } },
    ],
  },
  {
    key: 'dc_machines',
    title: 'DC Machines',
    shortTitle: 'DC Machines',
    items: [
      // Complete Machines
      { key: 'dcm-shunt', kit: 'dc_machine', title: 'DC Shunt Motor', sub: 'A1-A2 & F1-F2 parallel', variant: 'shunt', props: { kw: 2.2, dcV: 220, ratedRpm: 1500, raOhm: 1.4, rfOhm: 180 } },
      { key: 'dcm-ser', kit: 'dc_machine', title: 'DC Series Motor', sub: 'High starting torque', variant: 'series', props: { kw: 3.0, dcV: 220, ratedRpm: 1800, raOhm: 0.9, rfOhm: 0.6 } },
      { key: 'dcm-cmp', kit: 'dc_machine', title: 'DC Compound Machine', sub: 'Shunt + series field', variant: 'compound', props: { kw: 4.0, dcV: 220, ratedRpm: 1450, raOhm: 1.1, rfOhm: 160 } },
      { key: 'dcm-sep', kit: 'dc_machine', title: 'Separately Excited DC', sub: 'Independent armature/field', variant: 'separately-excited', props: { kw: 2.5, dcV: 220, ratedRpm: 1500, raOhm: 1.2, rfOhm: 200 } },
      // Stator Side
      { key: 'dc-yoke', kit: 'dc_part', title: 'Stator Yoke (Frame)', sub: 'Cast steel magnetic return', variant: 'yoke', props: { fluxWb: 0.018 } },
      { key: 'dc-pole', kit: 'dc_part', title: 'Field Poles & Shoe', sub: 'Laminated annealed steel', variant: 'field-pole', props: { fluxWb: 0.02 } },
      { key: 'dc-fwnd', kit: 'dc_part', title: 'Field Windings (F1–F2)', sub: 'Copper excitation poles', variant: 'field-winding', props: { rfOhm: 180, indMh: 420 } },
      { key: 'dc-ipole', kit: 'dc_part', title: 'Auxiliary Interpoles', sub: 'Commutation improvement', variant: 'auxiliary-pole', props: { resistance: 0.35 } },
      // Rotor Side
      { key: 'dc-acore', kit: 'dc_part', title: 'Armature Core', sub: 'Laminated silicon steel', variant: 'armature-core', props: { fluxWb: 0.018 } },
      { key: 'dc-awnd', kit: 'dc_part', title: 'Armature Windings', sub: 'Lap / wave copper coils', variant: 'armature-winding', props: { raOhm: 1.2, indMh: 14 } },
      { key: 'dc-comm', kit: 'dc_part', title: 'Commutator', sub: 'Mica-insulated Cu segments', variant: 'commutator', props: { ratedA: 25 } },
      { key: 'dc-brush', kit: 'dc_part', title: 'Carbon Brushes', sub: 'Spring-loaded graphite contact', variant: 'brushes', props: { ratedA: 25 } },
      { key: 'dc-shaft', kit: 'dc_part', title: 'Drive Shaft', sub: 'Alloy steel rotor drive shaft', variant: 'shaft', props: { ratedRpm: 1500 } },
      // Other DC Machine Elements
      { key: 'dc-tbox', kit: 'dc_part', title: 'DC Terminal Box', sub: 'A1/A2/F1/F2 lead-out block', variant: 'terminal-box', props: {} },
      { key: 'dc-brg', kit: 'dc_part', title: 'Machine Bearings', sub: 'DE / NDE ball bearing support', variant: 'bearings', props: { ratedRpm: 1500 } },
      { key: 'dc-rrect', kit: 'dc_part', title: 'Rotating Rectifier', sub: 'Brushless excitation bridge', variant: 'rotating-rectifier', props: { ratedA: 15 } },
    ],
  },
  {
    key: 'analog',
    title: 'Analog Electronics',
    shortTitle: 'Analog',
    items: [
      // Passive Components
      { key: 'ana-res', kit: 'resistor', title: 'Resistor (Fixed)', sub: '1 kΩ · ¼ W metal film', variant: 'fixed', props: { resistance: 1000, powerW: 0.25 } },
      { key: 'ana-pot', kit: 'resistor', title: 'Potentiometer / Trimmer', sub: '10 kΩ · 3-pin adjustable', variant: 'potentiometer', props: { resistance: 10000, positionPct: 50 } },
      { key: 'ana-cer', kit: 'capacitor', title: 'Ceramic Capacitor', sub: '100 nF · 50 V non-pol', variant: 'ceramic', props: { capUf: 0.1, dcV: 50 } },
      { key: 'ana-elec', kit: 'capacitor', title: 'Electrolytic Capacitor', sub: '100 µF · polarized', variant: 'electrolytic', props: { capUf: 100, dcV: 35 } },
      { key: 'ana-tant', kit: 'capacitor', title: 'Tantalum Capacitor', sub: '10 µF · low-ESR pol', variant: 'tantalum', props: { capUf: 10, dcV: 25 } },
      { key: 'ana-ind', kit: 'inductor', title: 'Inductor / Choke', sub: '10 mH · magnetic core', variant: 'choke', props: { indMh: 10 } },
      { key: 'ana-xfmr', kit: 'transformer', title: 'Transformer (10:1)', sub: 'Isolation / step-down', variant: 'step-down', props: { ratio: 0.1, ratedA: 2 } },
      { key: 'ana-ctxf', kit: 'transformer', title: 'Center-Tap Transformer', sub: 'Split secondary S1–CT–S2', variant: 'center-tap', props: { ratio: 0.1, ratedA: 2 } },
      // Active Components
      { key: 'ana-d', kit: 'diode', title: 'Rectifier Diode', sub: '1N4007 · 1000 V / 1 A', variant: 'rectifier', props: { zenerV: 0.7 } },
      { key: 'ana-clamp', kit: 'diode', title: 'Clamping Diode', sub: 'Fast Schottky · Vf=0.3V', variant: 'clamping', props: { zenerV: 0.3 } },
      { key: 'ana-zen', kit: 'diode', title: 'Zener Diode', sub: '5.1 V shunt reference', variant: 'zener', props: { zenerV: 5.1 } },
      { key: 'ana-zen33', kit: 'diode', title: 'Zener Diode · 3.3 V', sub: 'Low-voltage logic clamp', variant: 'zener', props: { zenerV: 3.3 } },
      { key: 'ana-zen12', kit: 'diode', title: 'Zener Diode · 12 V', sub: '1N4742A · clamp / reference', variant: 'zener', props: { zenerV: 12 } },
      { key: 'ana-led', kit: 'diode', title: 'LED · Red', sub: 'Vf = 2.0 V · 635 nm', variant: 'led-red', props: { zenerV: 2.0, ledColor: 'red' } },
      { key: 'ana-ledg', kit: 'diode', title: 'LED · Green', sub: 'Vf = 2.1 V · 565 nm', variant: 'led-green', props: { zenerV: 2.1, ledColor: 'green' } },
      { key: 'ana-ledb', kit: 'diode', title: 'LED · Blue', sub: 'Vf = 3.1 V · 470 nm', variant: 'led-blue', props: { zenerV: 3.1, ledColor: 'blue' } },
      { key: 'ana-ledy', kit: 'diode', title: 'LED · Yellow', sub: 'Vf = 2.0 V · 585 nm', variant: 'led-yellow', props: { zenerV: 2.0, ledColor: 'yellow' } },
      { key: 'ana-ledw', kit: 'diode', title: 'LED · White', sub: 'Vf = 3.2 V · high bright', variant: 'led-white', props: { zenerV: 3.2, ledColor: 'white' } },
      { key: 'ana-npn', kit: 'transistor', title: 'BJT NPN Transistor', sub: 'β = 150 · switch / amp', variant: 'npn', props: { betaGain: 150 } },
      { key: 'ana-pnp', kit: 'transistor', title: 'BJT PNP Transistor', sub: 'β = 120 · high-side', variant: 'pnp', props: { betaGain: 120 } },
      { key: 'ana-nmos', kit: 'transistor', title: 'N-Channel MOSFET', sub: 'Vth = 2.0 V · low Rds', variant: 'n-mosfet', props: { vth: 2.0 } },
      { key: 'ana-pmos', kit: 'transistor', title: 'P-Channel MOSFET', sub: 'Vth = −2.0 V · high-side', variant: 'p-mosfet', props: { vth: 2.0 } },
      { key: 'ana-jfet', kit: 'transistor', title: 'JFET Transistor', sub: 'Depletion low-noise input', variant: 'jfet', props: { vth: 2.5 } },
      { key: 'ana-opinv', kit: 'opamp', title: 'Op-Amp (Inverting)', sub: 'Gain −Av · summing / amp', variant: 'inverting', props: { gain: 10, dcV: 12, negV: -12, idealRails: true } },
      { key: 'ana-opnon', kit: 'opamp', title: 'Op-Amp (Non-Inv)', sub: 'Gain +Av · high Zin', variant: 'non-inverting', props: { gain: 11, dcV: 12, negV: -12, idealRails: true } },
      { key: 'ana-opdif', kit: 'opamp', title: 'Op-Amp (Differential)', sub: 'Av · (V+ − V−)', variant: 'differential', props: { gain: 5, dcV: 12, negV: -12, idealRails: true } },
      { key: 'ana-int', kit: 'opamp', title: 'Op-Amp Integrator', sub: 'Time-constant RC integral', variant: 'integrator', props: { gain: 1, fcHz: 100, dcV: 12, negV: -12, idealRails: true } },
      { key: 'ana-diff', kit: 'opamp', title: 'Op-Amp Differentiator', sub: 'Rate-of-change dV/dt', variant: 'differentiator', props: { gain: 1, fcHz: 100, dcV: 12, negV: -12, idealRails: true } },
      { key: 'ana-cmp', kit: 'opamp', title: 'Comparator', sub: 'V+ > V− rail output', variant: 'comparator', props: { dcV: 12, negV: -12, idealRails: true } },
      { key: 'reg-ldo', kit: 'regulator', title: 'Linear Regulator (LDO)', sub: '+5.0 V / +3.3 V fixed', variant: 'ldo', props: { regV: 5.0 } },
      { key: 'reg-buck', kit: 'regulator', title: 'DC/DC Buck / Boost', sub: 'Switching converter', variant: 'dcdc', props: { regV: 5.0 } },
      // Functional Blocks
      { key: 'ana-bridge', kit: 'bridge_rect', title: 'Bridge Rectifier', sub: 'Full-wave 4-diode block', variant: 'full-wave', props: { ratedA: 4 } },
      { key: 'flt-sk', kit: 'filter_block', title: 'Sallen-Key Active Filter', sub: '2nd-order Butterworth', variant: 'sallen-key', props: { fcHz: 1000, qFactor: 0.707 } },
      { key: 'flt-sv', kit: 'filter_block', title: 'State-Variable Filter', sub: 'Universal resonant filter', variant: 'state-variable', props: { fcHz: 1000, qFactor: 2.0 } },
      { key: 'ana-osc', kit: 'cond_block', title: 'Phase-Shift Oscillator', sub: 'RC ladder sine generator', variant: 'oscillator', props: { freqHz: 1000, vpp: 10, dcV: 12 } },
      { key: 'ana-sch', kit: 'opamp', title: 'Schmitt Trigger', sub: 'Hysteresis comparator ±Vth', variant: 'schmitt', props: { vth: 2.0, dcV: 5, negV: 0, idealRails: true } },
    ],
  },
  ...DIGITAL_LIBRARY_GROUPS,
];

export type { WBCompProps };

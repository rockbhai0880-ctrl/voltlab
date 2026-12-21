/* Expanded component catalog, terminal pinouts, footprints, and labels for:
   - Sources, Generators & Ground (AC/DC, Battery, GND, Generators, Current, Waveforms)
   - Electronic Passives, Switches, Opto & Timer/Power ICs (Varistor, 555, Relay, DPDT, Switch, Pushbutton, Fuse, Bulb, Buzzer, RGB LED, Crystal, Optocoupler, Wattmeter, Timer/Delay)
   - Digital Combinational Logic (AND, OR, NOT, NAND, NOR, XOR, XNOR, BUF, Adder, MUX, DEMUX)
   - Digital Sources & Displays (High/Low, Clock, Signal Senders, 7-Seg Switch, Output, Freq Meter, 7-Seg, 14-Seg, LED Dot Matrix)
   - Digital Sequential & Programmable Logic (SR/D/JK/T Latches & Flip-Flops, Counter, PISO/SIPO, PLA, PAL, PROM) */

import type { Kit, LibraryGroup, WBComp, WireDef } from './model';

export const DIGITAL_KITS: Kit[] = [
  'gnd',
  'sig_source',
  'el_comp',
  'el_switch',
  'logic_gate',
  'digital_io',
  'flipflop',
  'digital_msi',
  'digital_display',
];

export const DIGITAL_LABEL_PREFIX: Record<string, string> = {
  gnd: 'GND',
  sig_source: 'SRC',
  el_comp: 'U',
  el_switch: 'SW',
  logic_gate: 'G',
  digital_io: 'IO',
  flipflop: 'FF',
  digital_msi: 'IC',
  digital_display: 'DSP',
};

export const DIGITAL_BOX_SPEC: Record<string, { w: number; h: number }> = {
  gnd: { w: 68, h: 64 },
  sig_source: { w: 108, h: 92 },
  el_comp: { w: 112, h: 104 },
  el_switch: { w: 108, h: 96 },
  logic_gate: { w: 108, h: 76 },
  digital_io: { w: 104, h: 84 },
  flipflop: { w: 116, h: 108 },
  digital_msi: { w: 124, h: 124 },
  digital_display: { w: 118, h: 120 },
};

export const DIGITAL_WIRING_SIZE: Record<string, { w: number; h: number }> = {
  gnd: { w: 64, h: 58 },
  sig_source: { w: 104, h: 84 },
  el_comp: { w: 106, h: 96 },
  el_switch: { w: 102, h: 88 },
  logic_gate: { w: 100, h: 70 },
  digital_io: { w: 96, h: 78 },
  flipflop: { w: 108, h: 98 },
  digital_msi: { w: 116, h: 112 },
  digital_display: { w: 108, h: 108 },
};

export function digitalTerminalDefs(comp: WBComp): WireDef[] {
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
    case 'gnd':
      return [t('GND', 'GND', 0, -28, 0, -1)];

    case 'sig_source': {
      if (comp.variant === 'vcc-rail') {
        return [t('OUT', '+VCC', 0, 32, 0, 1)];
      }
      if (comp.variant === 'ac-source' || comp.variant === 'ac-gen' || comp.variant.startsWith('sig-')) {
        return [
          t('OUT', 'SIG+', 54, -18, 1, 0),
          t('REF', 'COM', 54, 18, 1, 0),
        ];
      }
      // dc-source, battery, dc-gen, current-source
      return [
        t('+', '+', 54, -18, 1, 0),
        t('-', '-', 54, 18, 1, 0),
      ];
    }

    case 'el_comp': {
      switch (comp.variant) {
        case 'varistor':
        case 'crystal':
          return [t('1', '1', -48, 0, -1, 0), t('2', '2', 48, 0, 1, 0)];
        case 'rgb-led':
          return [
            t('R', 'R', -52, -24, -1, 0),
            t('G', 'G', -52, 0, -1, 0),
            t('B', 'B', -52, 24, -1, 0),
            t('COM', 'K', 52, 0, 1, 0),
          ];
        case 'optocoupler':
          return [
            t('A', 'A', -54, -22, -1, 0),
            t('K', 'K', -54, 22, -1, 0),
            t('C', 'C', 54, -22, 1, 0),
            t('E', 'E', 54, 22, 1, 0),
          ];
        case 'ic-555':
          return [
            t('VCC', 'VCC', 0, -52, 0, -1),
            t('TRIG', 'TRG', -56, -18, -1, 0),
            t('THRS', 'THR', -56, 18, -1, 0),
            t('GND', 'GND', 0, 52, 0, 1),
            t('OUT', 'OUT', 56, 0, 1, 0),
          ];
        case 'timer-delay':
          return [
            t('IN', 'TRIG', -54, -18, -1, 0),
            t('GND', 'GND', -54, 22, -1, 0),
            t('OUT', 'OUT', 54, 0, 1, 0),
          ];
        case 'wattmeter':
          return [
            t('I+', 'I+', -54, -24, -1, 0),
            t('I-', 'I-', 54, -24, 1, 0),
            t('V+', 'V+', -54, 24, -1, 0),
            t('V-', 'V-', 54, 24, 1, 0),
          ];
        default:
          return [t('1', '1', -48, 0, -1, 0), t('2', '2', 48, 0, 1, 0)];
      }
    }

    case 'el_switch': {
      switch (comp.variant) {
        case 'dpdt-switch':
          return [
            t('COM1', 'C1', -54, -20, -1, 0),
            t('NO1', 'NO1', 54, -32, 1, 0),
            t('NC1', 'NC1', 54, -10, 1, 0),
            t('COM2', 'C2', -54, 22, -1, 0),
            t('NO2', 'NO2', 54, 12, 1, 0),
            t('NC2', 'NC2', 54, 34, 1, 0),
          ];
        case 'el-relay':
          return [
            t('A1', 'A1', -54, -22, -1, 0),
            t('A2', 'A2', -54, 22, -1, 0),
            t('COM', 'COM', 54, -28, 1, 0),
            t('NO', 'NO', 54, 0, 1, 0),
            t('NC', 'NC', 54, 28, 1, 0),
          ];
        case 'bulb':
          return [t('X1', 'X1', -48, 0, -1, 0), t('X2', 'X2', 48, 0, 1, 0)];
        case 'buzzer':
          return [t('+', '+', -48, 0, -1, 0), t('-', '-', 48, 0, 1, 0)];
        default:
          // el-switch, el-pushbutton, el-fuse
          return [t('1', '1', -48, 0, -1, 0), t('2', '2', 48, 0, 1, 0)];
      }
    }

    case 'logic_gate': {
      if (comp.variant === 'not' || comp.variant === 'buffer') {
        return [
          t('A', 'A', -54, 0, -1, 0),
          t('Y', 'Y', 54, 0, 1, 0),
        ];
      }
      return [
        t('A', 'A', -54, -16, -1, 0),
        t('B', 'B', -54, 16, -1, 0),
        t('Y', 'Y', 54, 0, 1, 0),
      ];
    }

    case 'digital_io': {
      if (comp.variant === 'seg7-switch') {
        return [
          t('Q3', 'B3', 52, -30, 1, 0),
          t('Q2', 'B2', 52, -10, 1, 0),
          t('Q1', 'B1', 52, 10, 1, 0),
          t('Q0', 'B0', 52, 30, 1, 0),
        ];
      }
      if (comp.variant === 'logic-out' || comp.variant === 'freq-meter') {
        return [t('IN', 'IN', -52, 0, -1, 0)];
      }
      // high, low, clock, sender-switch, sender-button
      return [t('OUT', 'OUT', 52, 0, 1, 0)];
    }

    case 'flipflop': {
      switch (comp.variant) {
        case 'sr-latch':
          return [
            t('S', 'S', -58, -22, -1, 0),
            t('R', 'R', -58, 22, -1, 0),
            t('Q', 'Q', 58, -22, 1, 0),
            t('QN', 'Q̅', 58, 22, 1, 0),
          ];
        case 'sr-gated':
          return [
            t('S', 'S', -58, -28, -1, 0),
            t('CLK', 'EN', -58, 0, -1, 0),
            t('R', 'R', -58, 28, -1, 0),
            t('Q', 'Q', 58, -22, 1, 0),
            t('QN', 'Q̅', 58, 22, 1, 0),
          ];
        case 'jk-latch':
        case 'jk-ff':
          return [
            t('J', 'J', -58, -28, -1, 0),
            t('CLK', comp.variant === 'jk-latch' ? 'EN' : 'CLK', -58, 0, -1, 0),
            t('K', 'K', -58, 28, -1, 0),
            t('Q', 'Q', 58, -22, 1, 0),
            t('QN', 'Q̅', 58, 22, 1, 0),
          ];
        case 't-latch':
        case 't-ff':
          return [
            t('T', 'T', -58, -22, -1, 0),
            t('CLK', comp.variant === 't-latch' ? 'EN' : 'CLK', -58, 22, -1, 0),
            t('Q', 'Q', 58, -22, 1, 0),
            t('QN', 'Q̅', 58, 22, 1, 0),
          ];
        default:
          // d-latch, d-ff
          return [
            t('D', 'D', -58, -22, -1, 0),
            t('CLK', comp.variant === 'd-latch' ? 'EN' : 'CLK', -58, 22, -1, 0),
            t('Q', 'Q', 58, -22, 1, 0),
            t('QN', 'Q̅', 58, 22, 1, 0),
          ];
      }
    }

    case 'digital_msi': {
      switch (comp.variant) {
        case 'adder':
          return [
            t('A', 'A', -62, -28, -1, 0),
            t('B', 'B', -62, 0, -1, 0),
            t('CIN', 'Cin', -62, 28, -1, 0),
            t('SUM', 'S', 62, -20, 1, 0),
            t('COUT', 'Cout', 62, 20, 1, 0),
          ];
        case 'mux':
          return [
            t('D0', 'D0', -62, -36, -1, 0),
            t('D1', 'D1', -62, -14, -1, 0),
            t('D2', 'D2', -62, 8, -1, 0),
            t('D3', 'D3', -62, 30, -1, 0),
            t('S0', 'S0', -16, 62, 0, 1),
            t('S1', 'S1', 16, 62, 0, 1),
            t('Y', 'Y', 62, 0, 1, 0),
          ];
        case 'demux':
          return [
            t('IN', 'IN', -62, 0, -1, 0),
            t('S0', 'S0', -16, 62, 0, 1),
            t('S1', 'S1', 16, 62, 0, 1),
            t('Y0', 'Y0', 62, -36, 1, 0),
            t('Y1', 'Y1', 62, -12, 1, 0),
            t('Y2', 'Y2', 62, 12, 1, 0),
            t('Y3', 'Y3', 62, 36, 1, 0),
          ];
        case 'counter':
          return [
            t('CLK', 'CLK', -62, -20, -1, 0),
            t('RST', 'RST', -62, 20, -1, 0),
            t('Q3', 'Q3', 62, -36, 1, 0),
            t('Q2', 'Q2', 62, -12, 1, 0),
            t('Q1', 'Q1', 62, 12, 1, 0),
            t('Q0', 'Q0', 62, 36, 1, 0),
          ];
        case 'piso':
          return [
            t('D3', 'D3', -62, -40, -1, 0),
            t('D2', 'D2', -62, -20, -1, 0),
            t('D1', 'D1', -62, 0, -1, 0),
            t('D0', 'D0', -62, 20, -1, 0),
            t('LOAD', 'SH/LD', -62, 42, -1, 0),
            t('CLK', 'CLK', 0, 62, 0, 1),
            t('Q', 'Qout', 62, 0, 1, 0),
          ];
        case 'sipo':
          return [
            t('DIN', 'DIN', -62, -28, -1, 0),
            t('CLK', 'CLK', -62, 0, -1, 0),
            t('RST', 'RST', -62, 28, -1, 0),
            t('Q3', 'Q3', 62, -36, 1, 0),
            t('Q2', 'Q2', 62, -12, 1, 0),
            t('Q1', 'Q1', 62, 12, 1, 0),
            t('Q0', 'Q0', 62, 36, 1, 0),
          ];
        case 'pla':
        case 'pal':
          return [
            t('A2', 'A2', -62, -28, -1, 0),
            t('A1', 'A1', -62, 0, -1, 0),
            t('A0', 'A0', -62, 28, -1, 0),
            t('F1', 'F1', 62, -20, 1, 0),
            t('F0', 'F0', 62, 20, 1, 0),
          ];
        case 'prom':
        default:
          return [
            t('A2', 'A2', -62, -28, -1, 0),
            t('A1', 'A1', -62, 0, -1, 0),
            t('A0', 'A0', -62, 28, -1, 0),
            t('D3', 'D3', 62, -36, 1, 0),
            t('D2', 'D2', 62, -12, 1, 0),
            t('D1', 'D1', 62, 12, 1, 0),
            t('D0', 'D0', 62, 36, 1, 0),
          ];
      }
    }

    case 'digital_display':
      return [
        t('D3', 'D3', -59, -36, -1, 0),
        t('D2', 'D2', -59, -12, -1, 0),
        t('D1', 'D1', -59, 12, -1, 0),
        t('D0', 'D0', -59, 36, -1, 0),
      ];

    default:
      return [];
  }
}

export const DIGITAL_LIBRARY_GROUPS: LibraryGroup[] = [
  {
    key: 'sources_gen',
    title: 'Sources & Waveforms',
    shortTitle: 'Sources',
    items: [
      { key: 'src-dc', kit: 'sig_source', title: 'DC Voltage Source', sub: 'Adjustable +V / − source', variant: 'dc-source', props: { dcV: 12 } },
      { key: 'src-ac', kit: 'sig_source', title: 'AC Voltage Source', sub: 'RMS sine · V / Hz', variant: 'ac-source', props: { vpp: 24, freqHz: 50 } },
      { key: 'src-bat', kit: 'sig_source', title: 'Battery Cell / Pack', sub: '9 V / 12 V DC cell', variant: 'battery', props: { dcV: 9 } },
      { key: 'src-gnd', kit: 'gnd', title: 'Ground (GND)', sub: '0 V circuit reference', variant: 'gnd', props: {} },
      { key: 'src-vcc', kit: 'sig_source', title: '+ Voltage Rail (+V)', sub: '+5 V / +12 V fixed rail', variant: 'vcc-rail', props: { dcV: 5 } },
      { key: 'src-cur', kit: 'sig_source', title: 'Current Source', sub: 'Constant mA / A feed', variant: 'current-source', props: { currentMa: 20, dcV: 12 } },
      { key: 'gen-dc', kit: 'sig_source', title: 'DC Generator (G⎓)', sub: 'Rotary DC dynamo source', variant: 'dc-gen', props: { dcV: 24, ratedRpm: 1500 } },
      { key: 'gen-ac', kit: 'sig_source', title: 'AC Alternator (G~)', sub: 'Sine synchronous gen', variant: 'ac-gen', props: { vpp: 325, freqHz: 50, ratedRpm: 1500 } },
      { key: 'wf-sq', kit: 'sig_source', title: 'Square Wave Source', sub: '50% bipolar square', variant: 'sig-square', props: { vpp: 10, freqHz: 1000, dutyPct: 50, waveform: 'square' } },
      { key: 'wf-pwm', kit: 'sig_source', title: 'PWM Generator', sub: 'Variable duty · 20 kHz', variant: 'sig-pulse', props: { vpp: 5, freqHz: 20000, dutyPct: 35, waveform: 'pulse' } },
      { key: 'wf-pls', kit: 'sig_source', title: 'Pulse Generator', sub: 'Adjustable duty PWM', variant: 'sig-pulse', props: { vpp: 5, freqHz: 500, dutyPct: 25, waveform: 'pulse' } },
      { key: 'wf-tri', kit: 'sig_source', title: 'Triangle Wave Source', sub: 'Linear ±Vpp triangle', variant: 'sig-triangle', props: { vpp: 10, freqHz: 1000, waveform: 'triangle' } },
      { key: 'wf-saw', kit: 'sig_source', title: 'Sawtooth Wave Source', sub: 'Ramp / sweep generator', variant: 'sig-sawtooth', props: { vpp: 10, freqHz: 1000, waveform: 'sawtooth' } },
      { key: 'wf-noi', kit: 'sig_source', title: 'White Noise Source', sub: 'Broadband noise mVpp', variant: 'sig-noise', props: { vpp: 2, freqHz: 5000, waveform: 'noise' } },
      { key: 'wf-am', kit: 'sig_source', title: 'AM Signal Source', sub: 'Amplitude modulated', variant: 'sig-am', props: { vpp: 10, freqHz: 2000, modDepth: 60, waveform: 'am' } },
      { key: 'wf-fm', kit: 'sig_source', title: 'FM Signal Source', sub: 'Frequency modulated', variant: 'sig-fm', props: { vpp: 10, freqHz: 2000, modDepth: 50, waveform: 'fm' } },
      { key: 'wf-frq', kit: 'sig_source', title: 'Frequency Oscillator', sub: 'Programmable Hz clock', variant: 'sig-freq', props: { vpp: 5, freqHz: 100, waveform: 'square' } },
    ],
  },
  {
    key: 'el_switches',
    title: 'Switches, Timers & Special ICs',
    shortTitle: 'Switches & ICs',
    items: [
      { key: 'sw-spst', kit: 'el_switch', title: 'Toggle Switch (SPST)', sub: 'Manual ON / OFF 1–2', variant: 'el-switch', props: { switchClosed: false } },
      { key: 'sw-pb', kit: 'el_switch', title: 'Push Button (Tact)', sub: 'Momentary NO contact', variant: 'el-pushbutton', props: {} },
      { key: 'sw-reed', kit: 'el_switch', title: 'Reed Switch', sub: 'Magnetic NO contact 1–2', variant: 'el-switch', props: { switchClosed: false } },
      { key: 'sw-dpdt', kit: 'el_switch', title: 'DPDT Switch', sub: '2-pole changeover 6-pin', variant: 'dpdt-switch', props: { dpdtPos: 0 } },
      { key: 'sw-rel', kit: 'el_switch', title: 'Relay (SPDT PCB)', sub: 'Coil A1/A2 → COM/NO/NC', variant: 'el-relay', props: { coilV: 12 } },
      { key: 'sw-fuse', kit: 'el_switch', title: 'Cartridge Fuse', sub: 'Glass fast-blow fuse', variant: 'el-fuse', props: { ratedA: 1.5 } },
      { key: 'sw-bulb', kit: 'el_switch', title: 'Filament Bulb', sub: 'Incandescent pilot lamp', variant: 'bulb', props: { dcV: 12, resistance: 48 } },
      { key: 'sw-buz', kit: 'el_switch', title: 'Piezo Buzzer', sub: 'Audible tone > 2.5 V', variant: 'buzzer', props: { dcV: 5, freqHz: 2400 } },
      { key: 'cmp-rgb', kit: 'el_comp', title: 'RGB LED (Common K)', sub: '4-pin R / G / B / COM', variant: 'rgb-led', props: { zenerV: 2.0 } },
      { key: 'cmp-var', kit: 'el_comp', title: 'Varistor (MOV)', sub: 'Surge clamp > Vclamp', variant: 'varistor', props: { zenerV: 275 } },
      { key: 'cmp-xtal', kit: 'el_comp', title: 'Quartz Crystal', sub: 'High-Q MHz resonator', variant: 'crystal', props: { freqHz: 16000000 } },
      { key: 'cmp-opto', kit: 'el_comp', title: 'Optocoupler (4N35)', sub: 'LED A/K → BJT C/E iso', variant: 'optocoupler', props: {} },
      { key: 'cmp-555', kit: 'el_comp', title: '555 Timer IC', sub: 'Astable / Monostable', variant: 'ic-555', props: { freqHz: 2, dutyPct: 50, dcV: 5 } },
      { key: 'cmp-dly', kit: 'el_comp', title: 'Electronic Delay Timer', sub: 'RC / digital ms–s delay', variant: 'timer-delay', props: { delayS: 2.0 } },
      { key: 'cmp-watt', kit: 'el_comp', title: 'Wattmeter (W)', sub: 'True power V·I readout', variant: 'wattmeter', props: {} },
    ],
  },
  {
    key: 'logic_gates',
    title: 'Logic Gates & Digital I/O',
    shortTitle: 'Logic',
    items: [
      { key: 'lg-and', kit: 'logic_gate', title: 'AND Gate', sub: 'Y = A · B', variant: 'and', props: {} },
      { key: 'lg-or', kit: 'logic_gate', title: 'OR Gate', sub: 'Y = A + B', variant: 'or', props: {} },
      { key: 'lg-not', kit: 'logic_gate', title: 'NOT Inverter', sub: 'Y = A̅', variant: 'not', props: {} },
      { key: 'lg-nand', kit: 'logic_gate', title: 'NAND Gate', sub: 'Y = (A · B)̅', variant: 'nand', props: {} },
      { key: 'lg-nor', kit: 'logic_gate', title: 'NOR Gate', sub: 'Y = (A + B)̅', variant: 'nor', props: {} },
      { key: 'lg-xor', kit: 'logic_gate', title: 'XOR Gate', sub: 'Y = A ⊕ B', variant: 'xor', props: {} },
      { key: 'lg-xnor', kit: 'logic_gate', title: 'XNOR Gate', sub: 'Y = (A ⊕ B)̅', variant: 'xnor', props: {} },
      { key: 'lg-buf', kit: 'logic_gate', title: 'Buffer Gate', sub: 'Y = A driver', variant: 'buffer', props: {} },
      { key: 'dio-hi', kit: 'digital_io', title: 'High Constant (1)', sub: 'Fixed logic HIGH (+5V)', variant: 'high', props: {} },
      { key: 'dio-lo', kit: 'digital_io', title: 'Low Constant (0)', sub: 'Fixed logic LOW (0V)', variant: 'low', props: {} },
      { key: 'dio-clk', kit: 'digital_io', title: 'Digital Clock', sub: 'Square pulse 0.5–10 Hz', variant: 'clock', props: { freqHz: 1 } },
      { key: 'dio-sw', kit: 'digital_io', title: 'Logic Toggle Sender', sub: 'Click to toggle 0 / 1', variant: 'sender-switch', props: {} },
      { key: 'dio-btn', kit: 'digital_io', title: 'Logic Button Sender', sub: 'Hold for logic 1', variant: 'sender-button', props: {} },
      { key: 'dio-7sw', kit: 'digital_io', title: '7-Seg Hex Sender', sub: '4-bit BCD/Hex (0–F)', variant: 'seg7-switch', props: { segDigit: 5 } },
      { key: 'dio-out', kit: 'digital_io', title: 'Logic Output Probe', sub: 'Green HIGH / Gray LOW', variant: 'logic-out', props: {} },
      { key: 'dio-frq', kit: 'digital_io', title: 'Frequency Counter', sub: 'Digital Hz / kHz meter', variant: 'freq-meter', props: {} },
    ],
  },
  {
    key: 'seq_msi',
    title: 'Latches, Flip-Flops, MSI & Displays',
    shortTitle: 'Seq & Mem',
    items: [
      { key: 'ff-srl', kit: 'flipflop', title: 'SR Latch', sub: 'Async Set / Reset', variant: 'sr-latch', props: {} },
      { key: 'ff-srg', kit: 'flipflop', title: 'SR Gated Latch', sub: 'Enable-gated SR latch', variant: 'sr-gated', props: {} },
      { key: 'ff-dl', kit: 'flipflop', title: 'D Latch', sub: 'Transparent level latch', variant: 'd-latch', props: {} },
      { key: 'ff-jkl', kit: 'flipflop', title: 'JK Latch', sub: 'Level-enabled JK latch', variant: 'jk-latch', props: {} },
      { key: 'ff-tl', kit: 'flipflop', title: 'T Latch', sub: 'Level-enabled T latch', variant: 't-latch', props: {} },
      { key: 'ff-dff', kit: 'flipflop', title: 'D Flip-Flop', sub: 'Rising-edge D register', variant: 'd-ff', props: {} },
      { key: 'ff-tff', kit: 'flipflop', title: 'T Flip-Flop', sub: 'Rising-edge toggle / ÷2', variant: 't-ff', props: {} },
      { key: 'ff-jkff', kit: 'flipflop', title: 'JK Flip-Flop', sub: 'Rising-edge universal FF', variant: 'jk-ff', props: {} },
      { key: 'msi-add', kit: 'digital_msi', title: 'Full Adder (1-Bit)', sub: 'A + B + Cin → S, Cout', variant: 'adder', props: {} },
      { key: 'msi-mux', kit: 'digital_msi', title: 'Multiplexer (4:1)', sub: 'D0..D3 + S1..S0 → Y', variant: 'mux', props: {} },
      { key: 'msi-dmx', kit: 'digital_msi', title: 'Demultiplexer (1:4)', sub: 'IN + S1..S0 → Y0..Y3', variant: 'demux', props: {} },
      { key: 'msi-cnt', kit: 'digital_msi', title: '4-Bit Counter', sub: 'Mod-16 rising CLK Q3..0', variant: 'counter', props: {} },
      { key: 'msi-piso', kit: 'digital_msi', title: 'PISO Shift Register', sub: '4-bit parallel → serial', variant: 'piso', props: {} },
      { key: 'msi-sipo', kit: 'digital_msi', title: 'SIPO Shift Register', sub: 'Serial → 4-bit Q3..Q0', variant: 'sipo', props: {} },
      { key: 'msi-pla', kit: 'digital_msi', title: 'PLA Programmable', sub: 'Sum-of-products LUT', variant: 'pla', props: { hexLut: '6,9,C,3,5,A,F,0' } },
      { key: 'msi-pal', kit: 'digital_msi', title: 'PAL Programmable', sub: 'Fixed-OR array logic', variant: 'pal', props: { hexLut: '3,5,6,9,A,C,E,1' } },
      { key: 'msi-prom', kit: 'digital_msi', title: 'PROM (8×4 Memory)', sub: '3-bit addr → 4-bit ROM', variant: 'prom', props: { hexLut: '0,1,2,4,8,C,E,F' } },
      { key: 'dsp-7seg', kit: 'digital_display', title: '7-Segment Display', sub: '4-bit BCD/Hex LED digit', variant: 'seg7', props: {} },
      { key: 'dsp-14seg', kit: 'digital_display', title: '14-Segment Display', sub: 'Alphanumeric starburst', variant: 'seg14', props: {} },
      { key: 'dsp-mtx', kit: 'digital_display', title: 'LED Dot Matrix (5×7)', sub: '4-bit hex glyph matrix', variant: 'dot-matrix', props: {} },
    ],
  },
];

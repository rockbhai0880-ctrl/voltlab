import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SETTINGS,
  LIBRARY,
  defaultRuntime,
  itemFor,
  makeComponent,
  resistanceBetween,
  solve,
  terminalDefs,
  voltageBetween,
  type WBComp,
  type WBProject,
  type WBWire,
} from '../src/workbench/model';
import { computeWiringLayout, wiringLocalTerms } from '../src/workbench/wiringLayout';
import { sensorResistanceOhm } from '../src/workbench/analogSolver';
import { runDrc } from '../src/workbench/drc';
import { meterReading } from '../src/workbench/Instruments';

function mkWire(n: number, fc: string, ft: string, tc: string, tt: string): WBWire {
  return { id: `w${n}`, number: n, from: { comp: fc, term: ft }, to: { comp: tc, term: tt }, color: 'red' };
}

test('Catalog contains all 4 new engineering domains and valid schematic/wiring terminals', () => {
  const keys = LIBRARY.map((g) => g.key);
  for (const k of ['sensors', 'measurement', 'dc_machines', 'analog']) {
    assert.ok(keys.includes(k), `Missing library category ${k}`);
  }
  const newItems = LIBRARY.filter((g) => ['sensors', 'measurement', 'dc_machines', 'analog'].includes(g.key)).flatMap((g) => g.items);
  assert.ok(newItems.length >= 65, `Expected full catalog of new items, got ${newItems.length}`);

  const comps: WBComp[] = [];
  newItems.forEach((item, i) => {
    const c = makeComponent(item, comps, 200 + (i % 6) * 140, 140 + Math.floor(i / 6) * 120, i + 100);
    comps.push(c);
    const terms = terminalDefs(c);
    assert.ok(terms.length >= 2, `${item.key} must expose >= 2 terminals`);
    const wTerms = wiringLocalTerms(c);
    assert.equal(wTerms.length, terms.length, `${item.key} wiring terminals must match schematic terminal count`);
  });

  const proj: WBProject = { name: 'All parts test', template: 'custom', components: comps, wires: [] };
  const layout = computeWiringLayout(proj);
  assert.equal(layout.size, comps.length, 'Every new component must get a valid 2D wiring position');
  for (const [id, p] of layout) {
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y), `Layout coordinates must be finite for ${id}`);
  }
});

test('Sensors physics: NTC, PTC, LDR, pH Nernst slope, and Shut-off Valve gating', () => {
  const ntc25 = makeComponent(itemFor('sen-ntc'), [], 200, 200, 1);
  const ntc80: WBComp = { ...ntc25, props: { ...ntc25.props, tempC: 80 } };
  assert.ok(Math.abs(sensorResistanceOhm(ntc25) - 10000) < 20);
  assert.ok(sensorResistanceOhm(ntc80) < 2000, 'NTC resistance must drop strongly at 80°C');

  const ptc25 = makeComponent(itemFor('sen-ptc'), [], 200, 200, 2);
  const ptc85: WBComp = { ...ptc25, props: { ...ptc25.props, tempC: 85 } };
  assert.ok(sensorResistanceOhm(ptc85) > sensorResistanceOhm(ptc25), 'PTC resistance must rise with temperature');

  const ldrDark: WBComp = { ...makeComponent(itemFor('sen-ldr'), [], 200, 200, 3), props: { lightLux: 20, r0: 10000 } };
  const ldrBright: WBComp = { ...ldrDark, props: { lightLux: 1500, r0: 10000 } };
  assert.ok(sensorResistanceOhm(ldrBright) < sensorResistanceOhm(ldrDark), 'LDR resistance must fall with higher illumination');

  const ps = { ...makeComponent(itemFor('ps-single'), [], 100, 200, 4), id: 'ps1', props: { dcV: 12 } };
  const valveOpen: WBComp = { ...makeComponent(itemFor('acc-val'), [], 260, 200, 5), id: 'v1', props: { valveOpen: true } };
  const valveClosed: WBComp = { ...valveOpen, props: { valveOpen: false } };
  const ph = { ...makeComponent(itemFor('mea-ph'), [], 420, 200, 6), id: 'ph1', props: { phVal: 4.0, tempC: 25 } };

  const solOpen = solve(
    { name: 'Valve Open', template: 'custom', components: [ps, valveOpen, ph], wires: [mkWire(1, 'ps1', 'VCC', 'v1', 'P1'), mkWire(2, 'ps1', 'GND', 'ph1', 'GND')] },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.ok((solOpen.analog.v1.vOut ?? 0) > 11.5);
  assert.ok(Math.abs((solOpen.analog.ph1.vOut ?? 0) - 0.177) < 0.01, 'pH 4.0 should produce ~+177 mV');

  const solClosed = solve(
    { name: 'Valve Closed', template: 'custom', components: [ps, valveClosed], wires: [mkWire(1, 'ps1', 'VCC', 'v1', 'P1')] },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.equal(solClosed.analog.v1.active, false);
  assert.equal(solClosed.analog.v1.vOut, 0);
});

test('Analog electronics chain: Divider, Op-Amp, Active Filter, Bridge Rectifier & LM317 Regulator', () => {
  const ps: WBComp = { ...makeComponent(itemFor('ps-single'), [], 100, 200, 10), id: 'ps', props: { dcV: 10 } };
  const pot: WBComp = { ...makeComponent(itemFor('ana-pot'), [], 260, 200, 11), id: 'pot', props: { resistance: 10000, positionPct: 30 } };
  const op: WBComp = { ...makeComponent(itemFor('ana-opnon'), [], 420, 200, 12), id: 'op', props: { gain: 3, dcV: 12, negV: -12, idealRails: true } };
  const adc: WBComp = { ...makeComponent(itemFor('daq-adc'), [], 580, 200, 13), id: 'adc', props: { bits: 12, vref: 10 } };

  const wires = [
    mkWire(1, 'ps', 'VCC', 'pot', '1'),
    mkWire(2, 'ps', 'GND', 'pot', '2'),
    mkWire(3, 'pot', 'W', 'op', 'IN+'),
    mkWire(4, 'ps', 'GND', 'op', 'IN-'),
    mkWire(5, 'op', 'OUT', 'adc', 'IN'),
    mkWire(6, 'ps', 'GND', 'adc', 'GND'),
  ];
  const sol = solve({ name: 'Signal Chain', template: 'custom', components: [ps, pot, op, adc], wires }, defaultRuntime(), DEFAULT_SETTINGS);
  // 30% of 10 V = 3.0 V -> x3 gain = 9.0 V -> 9/10 * 4095 = 3686
  assert.ok(Math.abs(voltageBetween(sol, 'pot', 'W', 'ps', 'GND') - 3.0) < 0.1);
  assert.ok(Math.abs(voltageBetween(sol, 'op', 'OUT', 'ps', 'GND') - 9.0) < 0.25);
  assert.ok((sol.analog.adc.code ?? 0) > 3500 && (sol.analog.adc.code ?? 0) < 3800);
  assert.equal(resistanceBetween({ name: 'R', template: 'custom', components: [pot], wires: [] }, sol, { comp: 'pot', term: '1' }, { comp: 'pot', term: '2' }), 10000);

  // AC Transformer -> Bridge -> LM317
  const gen: WBComp = { ...makeComponent(itemFor('ps-func'), [], 100, 420, 20), id: 'gen', props: { vpp: 282.8, freqHz: 50 } }; // 100 Vrms
  const xfmr: WBComp = { ...makeComponent(itemFor('ana-xfmr'), [], 240, 420, 21), id: 'tr', props: { ratio: 0.1 } }; // 10 Vrms sec
  const br: WBComp = { ...makeComponent(itemFor('ana-bridge'), [], 380, 420, 22), id: 'br', props: {} }; // ~12.7 Vdc
  const lm317: WBComp = { ...makeComponent(itemFor('reg-317'), [], 520, 420, 23), id: 'reg', props: { regV: 5.0 } };
  const pwrWires = [
    mkWire(10, 'gen', 'SIG', 'tr', 'P1'),
    mkWire(11, 'gen', 'GND', 'tr', 'P2'),
    mkWire(12, 'tr', 'S1', 'br', 'AC1'),
    mkWire(13, 'tr', 'S2', 'br', 'AC2'),
    mkWire(14, 'br', '+', 'reg', 'IN'),
    mkWire(15, 'br', '-', 'reg', 'ADJ'),
  ];
  const solPwr = solve({ name: 'PSU', template: 'custom', components: [gen, xfmr, br, lm317], wires: pwrWires }, defaultRuntime(), DEFAULT_SETTINGS);
  assert.ok(Math.abs((solPwr.analog.tr.vOut ?? 0) - 10) < 0.2);
  assert.ok((solPwr.analog.br.vOut ?? 0) > 11.5);
  assert.ok(Math.abs((solPwr.analog.reg.vOut ?? 0) - 5.0) < 0.05);
});

test('DC Shunt Machine: CW/CCW reversal, Field-Loss protection, and DRC integration', () => {
  const ps: WBComp = { ...makeComponent(itemFor('ps-single'), [], 120, 200, 30), id: 'ps', props: { dcV: 220 } };
  const dcm: WBComp = { ...makeComponent(itemFor('dcm-shunt'), [], 340, 200, 31), id: 'dcm', props: { dcV: 220, ratedRpm: 1500, raOhm: 1.2, rfOhm: 180 } };

  const cwProj: WBProject = {
    name: 'DC Shunt CW',
    template: 'custom',
    components: [ps, dcm],
    wires: [
      mkWire(1, 'ps', 'VCC', 'dcm', 'A1'),
      mkWire(2, 'ps', 'GND', 'dcm', 'A2'),
      mkWire(3, 'ps', 'VCC', 'dcm', 'F1'),
      mkWire(4, 'ps', 'GND', 'dcm', 'F2'),
    ],
  };
  const solCw = solve(cwProj, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solCw.analog.dcm.active, true);
  assert.equal(solCw.analog.dcm.dir, 1);
  assert.ok((solCw.analog.dcm.rpm ?? 0) >= 1400);

  // Reverse armature A1/A2 polarity -> CCW rotation
  const ccwProj: WBProject = {
    ...cwProj,
    wires: [
      mkWire(1, 'ps', 'GND', 'dcm', 'A1'),
      mkWire(2, 'ps', 'VCC', 'dcm', 'A2'),
      mkWire(3, 'ps', 'VCC', 'dcm', 'F1'),
      mkWire(4, 'ps', 'GND', 'dcm', 'F2'),
    ],
  };
  const solCcw = solve(ccwProj, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solCcw.analog.dcm.dir, -1);

  // Field loss warning when F1/F2 unwired
  const noFieldProj: WBProject = {
    name: 'DC Field Loss',
    template: 'custom',
    components: [ps, dcm],
    wires: [mkWire(1, 'ps', 'VCC', 'dcm', 'A1'), mkWire(2, 'ps', 'GND', 'dcm', 'A2')],
  };
  const solNoField = solve(noFieldProj, defaultRuntime(), DEFAULT_SETTINGS);
  assert.ok(solNoField.analog.dcm.warning?.includes('FIELD LOSS'));

  const drc = runDrc(cwProj, solCw, defaultRuntime());
  assert.equal(drc.some((d) => d.rule === 'DRC-001' && d.severity === 'error'), false, 'DC machine project must not complain about missing 3-phase supply');
});

test('Phase 2 catalog: Sources, Switches/ICs, Logic Gates, Seq & Mem expose valid terminals and layout', () => {
  const keys = LIBRARY.map((g) => g.key);
  for (const k of ['sources_gen', 'el_switches', 'logic_gates', 'seq_msi']) {
    assert.ok(keys.includes(k), `Missing Phase 2 library category ${k}`);
  }
  const phase2Items = LIBRARY.filter((g) => ['sources_gen', 'el_switches', 'logic_gates', 'seq_msi'].includes(g.key)).flatMap((g) => g.items);
  assert.ok(phase2Items.length >= 55, `Expected full Phase 2 catalog, got ${phase2Items.length}`);

  const comps: WBComp[] = [];
  phase2Items.forEach((item, i) => {
    const c = makeComponent(item, comps, 140 + (i % 7) * 140, 120 + Math.floor(i / 7) * 120, i + 500);
    comps.push(c);
    const terms = terminalDefs(c);
    assert.ok(terms.length >= 1, `${item.key} must expose >= 1 terminal`);
    const wTerms = wiringLocalTerms(c);
    assert.equal(wTerms.length, terms.length, `${item.key} wiring terminals must match schematic terminal count`);
  });

  const proj: WBProject = { name: 'Phase 2 catalog layout', template: 'custom', components: comps, wires: [] };
  const layout = computeWiringLayout(proj);
  assert.equal(layout.size, comps.length);
});

test('Sources, Waveforms, 555 Timer, Center-Tap Transformer, DPDT & Relay solver logic', () => {
  const gnd: WBComp = { ...makeComponent(itemFor('src-gnd'), [], 100, 300, 1), id: 'gnd' };
  const sq: WBComp = { ...makeComponent(itemFor('wf-sq'), [], 100, 160, 2), id: 'sq', props: { vpp: 10, freqHz: 1000, waveform: 'square' } };
  const ic555: WBComp = { ...makeComponent(itemFor('cmp-555'), [], 280, 160, 3), id: 'u555', props: { freqHz: 2, dutyPct: 50, dcV: 5 } };
  const vcc: WBComp = { ...makeComponent(itemFor('src-vcc'), [], 280, 60, 4), id: 'vcc', props: { dcV: 5 } };
  const rel: WBComp = { ...makeComponent(itemFor('sw-rel'), [], 460, 160, 5), id: 'rel', props: { coilV: 12 } };
  const src12: WBComp = { ...makeComponent(itemFor('src-dc'), [], 460, 280, 6), id: 'src12', props: { dcV: 12 } };
  const bulb: WBComp = { ...makeComponent(itemFor('sw-bulb'), [], 640, 160, 7), id: 'bulb', props: { dcV: 12, resistance: 48 } };
  const dpdt: WBComp = { ...makeComponent(itemFor('sw-dpdt'), [], 640, 300, 8), id: 'dpdt', props: { dpdtPos: 1 } };

  const wires = [
    mkWire(1, 'sq', 'REF', 'gnd', 'GND'),
    mkWire(2, 'vcc', 'OUT', 'u555', 'VCC'),
    mkWire(3, 'gnd', 'GND', 'u555', 'GND'),
    mkWire(4, 'src12', '+', 'rel', 'A1'),
    mkWire(5, 'src12', '-', 'rel', 'A2'),
    mkWire(6, 'src12', '+', 'rel', 'COM'),
    mkWire(7, 'rel', 'NO', 'bulb', 'X1'),
    mkWire(8, 'src12', '-', 'bulb', 'X2'),
    mkWire(9, 'src12', '+', 'dpdt', 'COM1'),
  ];
  const solHi = solve({ name: 'Analog/IC bench', template: 'custom', components: [gnd, sq, ic555, vcc, rel, src12, bulb, dpdt], wires }, defaultRuntime(), DEFAULT_SETTINGS, undefined, 0.1);
  assert.equal(solHi.analog.sq.active, true);
  assert.equal(solHi.nodeWave[solHi.roots['sq:OUT']], 'square');
  assert.equal(solHi.analog.u555.active, true);
  assert.ok((solHi.analog.u555.vOut ?? 0) >= 4.0 && (solHi.analog.u555.vOut ?? 0) <= 5.0);
  assert.equal(solHi.analog.rel.active, true);
  assert.equal(solHi.analog.bulb.active, true);
  assert.ok(Math.abs(voltageBetween(solHi, 'dpdt', 'NO1', 'src12', '-') - 12) < 0.2);

  // At t=0.35s for 2Hz 50% duty cycle, 555 output must be LOW (0 V)
  const solLo = solve({ name: 'Analog/IC bench', template: 'custom', components: [gnd, ic555, vcc], wires: [wires[1], wires[2]] }, defaultRuntime(), DEFAULT_SETTINGS, undefined, 0.35);
  assert.equal(solLo.analog.u555.vOut, 0);

  // Center-tap transformer yields half voltage at each half-winding
  const ac: WBComp = { ...makeComponent(itemFor('src-ac'), [], 100, 500, 10), id: 'ac', props: { vpp: 282.84, freqHz: 50 } };
  const ct: WBComp = { ...makeComponent(itemFor('ana-ctxf'), [], 280, 500, 11), id: 'ct', props: { ratio: 0.2 } };
  const solCt = solve(
    { name: 'CT', template: 'custom', components: [ac, ct], wires: [mkWire(20, 'ac', 'OUT', 'ct', 'P1'), mkWire(21, 'ac', 'REF', 'ct', 'P2')] },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.equal(solCt.analog.ct.active, true);
  assert.ok(Math.abs((solCt.analog.ct.vOut ?? 0) - 20) < 0.5);
});

test('Combinational gates, rising-edge flip-flops, MSI adder/MUX/counter/PROM, and 7-seg displays', () => {
  const hi: WBComp = { ...makeComponent(itemFor('dio-hi'), [], 80, 100, 1), id: 'hi' };
  const lo: WBComp = { ...makeComponent(itemFor('dio-lo'), [], 80, 180, 2), id: 'lo' };
  const gAnd: WBComp = { ...makeComponent(itemFor('lg-and'), [], 220, 100, 3), id: 'gAnd' };
  const gXor: WBComp = { ...makeComponent(itemFor('lg-xor'), [], 220, 180, 4), id: 'gXor' };
  const gNot: WBComp = { ...makeComponent(itemFor('lg-not'), [], 220, 260, 5), id: 'gNot' };
  const add: WBComp = { ...makeComponent(itemFor('msi-add'), [], 380, 140, 6), id: 'add' };
  const hexSw: WBComp = { ...makeComponent(itemFor('dio-7sw'), [], 80, 360, 7), id: 'hexSw', props: { segDigit: 0xa } };
  const seg7: WBComp = { ...makeComponent(itemFor('dsp-7seg'), [], 260, 360, 8), id: 'seg7' };
  const seg14: WBComp = { ...makeComponent(itemFor('dsp-14seg'), [], 440, 360, 9), id: 'seg14' };
  const prom: WBComp = { ...makeComponent(itemFor('msi-prom'), [], 260, 500, 10), id: 'prom', props: { hexLut: '0,1,2,4,8,C,E,F' } };

  const wires = [
    mkWire(1, 'hi', 'OUT', 'gAnd', 'A'),
    mkWire(2, 'lo', 'OUT', 'gAnd', 'B'),
    mkWire(3, 'hi', 'OUT', 'gXor', 'A'),
    mkWire(4, 'lo', 'OUT', 'gXor', 'B'),
    mkWire(5, 'lo', 'OUT', 'gNot', 'A'),
    // Adder: 1 + 1 + 0 => SUM=0, COUT=1
    mkWire(6, 'hi', 'OUT', 'add', 'A'),
    mkWire(7, 'hi', 'OUT', 'add', 'B'),
    mkWire(8, 'lo', 'OUT', 'add', 'CIN'),
    // 7-seg & 14-seg fed by hexSw (0xA)
    mkWire(9, 'hexSw', 'Q3', 'seg7', 'D3'),
    mkWire(10, 'hexSw', 'Q2', 'seg7', 'D2'),
    mkWire(11, 'hexSw', 'Q1', 'seg7', 'D1'),
    mkWire(12, 'hexSw', 'Q0', 'seg7', 'D0'),
    mkWire(13, 'hexSw', 'Q3', 'seg14', 'D3'),
    mkWire(14, 'hexSw', 'Q2', 'seg14', 'D2'),
    mkWire(15, 'hexSw', 'Q1', 'seg14', 'D1'),
    mkWire(16, 'hexSw', 'Q0', 'seg14', 'D0'),
    // PROM addr 5 (101) -> 'C' (12)
    mkWire(17, 'hi', 'OUT', 'prom', 'A2'),
    mkWire(18, 'lo', 'OUT', 'prom', 'A1'),
    mkWire(19, 'hi', 'OUT', 'prom', 'A0'),
  ];
  const sol = solve({ name: 'Comb/Display', template: 'custom', components: [hi, lo, gAnd, gXor, gNot, add, hexSw, seg7, seg14, prom], wires }, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(sol.digital.gAnd.logicOut, false);
  assert.equal(sol.digital.gXor.logicOut, true);
  assert.equal(sol.digital.gNot.logicOut, true);
  assert.equal(sol.digital.add.bits, 2); // SUM=0, COUT=1
  assert.equal(sol.digital.seg7.bits, 0xa);
  assert.equal(sol.digital.seg14.hexText, 'A');
  assert.equal(sol.digital.prom.bits, 0xc);

  // Rising-edge D Flip-Flop & 4-bit Counter state persistence via digitalMem
  const clk: WBComp = { ...makeComponent(itemFor('dio-clk'), [], 80, 620, 20), id: 'clk', props: { freqHz: 1 } };
  const dff: WBComp = { ...makeComponent(itemFor('ff-dff'), [], 240, 620, 21), id: 'dff' };
  const cnt: WBComp = { ...makeComponent(itemFor('msi-cnt'), [], 240, 740, 22), id: 'cnt' };
  const seqRt = { ...defaultRuntime(), digitalMem: {} as Record<string, { prevClk: boolean; val: number }> };
  const seqComps = [hi, clk, dff, cnt];
  const seqWires = [mkWire(30, 'hi', 'OUT', 'dff', 'D'), mkWire(31, 'clk', 'OUT', 'dff', 'CLK'), mkWire(32, 'clk', 'OUT', 'cnt', 'CLK')];

  // t=0.6s -> CLK=0, D=1 -> Q stays 0
  const s0 = solve({ name: 'Seq', template: 'custom', components: seqComps, wires: seqWires }, seqRt, DEFAULT_SETTINGS, undefined, 0.6);
  assert.equal(s0.digital.dff.qOut, false);
  assert.equal(s0.digital.cnt.bits, 0);

  // t=1.1s -> CLK rising edge 0 -> 1 -> D-FF latches 1, Counter steps to 1
  const s1 = solve({ name: 'Seq', template: 'custom', components: seqComps, wires: seqWires }, seqRt, DEFAULT_SETTINGS, undefined, 1.1);
  assert.equal(s1.digital.dff.qOut, true);
  assert.equal(s1.digital.cnt.bits, 1);

  // t=1.6s -> CLK falling edge 1 -> 0 -> Counter holds 1
  solve({ name: 'Seq', template: 'custom', components: seqComps, wires: seqWires }, seqRt, DEFAULT_SETTINGS, undefined, 1.6);
  // t=2.1s -> Second rising edge -> Counter steps to 2
  const s2 = solve({ name: 'Seq', template: 'custom', components: seqComps, wires: seqWires }, seqRt, DEFAULT_SETTINGS, undefined, 2.1);
  assert.equal(s2.digital.cnt.bits, 2);
});

test('Closed-circuit rule: LEDs, RGB LED, optocoupler, bulbs, buzzers & lamps require return path', () => {
  const src: WBComp = { ...makeComponent(itemFor('src-dc'), [], 80, 200, 1), id: 'bat', props: { dcV: 5 } };
  const led: WBComp = { ...makeComponent(itemFor('ana-led'), [], 240, 200, 2), id: 'ledR' };
  const res: WBComp = { ...makeComponent(itemFor('ana-res'), [], 380, 200, 3), id: 'r1', props: { resistance: 150 } };
  const sw: WBComp = { ...makeComponent(itemFor('sw-spst'), [], 500, 200, 4), id: 'sw1', props: { switchClosed: false } };
  const bulb: WBComp = { ...makeComponent(itemFor('sw-bulb'), [], 240, 340, 5), id: 'b1', props: { dcV: 5, resistance: 25 } };
  const buz: WBComp = { ...makeComponent(itemFor('sw-buz'), [], 240, 440, 6), id: 'bz1', props: { freqHz: 2400 } };
  const opto: WBComp = { ...makeComponent(itemFor('cmp-opto'), [], 240, 540, 7), id: 'op1' };
  const rgb: WBComp = { ...makeComponent(itemFor('cmp-rgb'), [], 240, 640, 8), id: 'rgb1' };

  // Open cathode LED, single-wire bulb/buzzer/opto/rgb => ALL OFF
  const openSol = solve(
    {
      name: 'Open loads',
      template: 'custom',
      components: [src, led, res, sw, bulb, buz, opto, rgb],
      wires: [
        mkWire(1, 'bat', '+', 'ledR', 'A'),
        mkWire(2, 'bat', '+', 'b1', 'X1'),
        mkWire(3, 'bat', '+', 'bz1', '+'),
        mkWire(4, 'bat', '+', 'op1', 'A'),
        mkWire(5, 'bat', '+', 'rgb1', 'R'),
      ],
    },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.equal(openSol.analog.ledR.ledOn, false, 'Unwired cathode LED must stay OFF');
  assert.equal(openSol.analog.b1.ledOn, false, 'Single-wire bulb must stay OFF');
  assert.equal(openSol.analog.bz1.active, false, 'Single-wire buzzer must stay silent');
  assert.equal(openSol.analog.op1.ledOn, false, 'Single-wire optocoupler must stay OFF');
  assert.equal(openSol.analog.rgb1.ledOn, false, 'Single-wire RGB LED must stay OFF');

  // +5V -> LED -> R -> OpenSwitch -> GND => still OFF
  const seriesOpenProj: WBProject = {
    name: 'Series switch open',
    template: 'custom',
    components: [src, led, res, sw],
    wires: [
      mkWire(1, 'bat', '+', 'ledR', 'A'),
      mkWire(2, 'ledR', 'K', 'r1', '1'),
      mkWire(3, 'r1', '2', 'sw1', '1'),
      mkWire(4, 'sw1', '2', 'bat', '-'),
    ],
  };
  const solSwOpen = solve(seriesOpenProj, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solSwOpen.analog.ledR.ledOn, false, 'LED behind open switch must stay OFF');

  // Close the switch => LED turns ON with current > 0
  const swClosed: WBComp = { ...sw, props: { switchClosed: true } };
  const seriesClosedProj: WBProject = { ...seriesOpenProj, components: [src, led, res, swClosed] };
  const solSwClosed = solve(seriesClosedProj, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solSwClosed.analog.ledR.ledOn, true, 'Closed loop LED must illuminate');
  assert.ok((solSwClosed.analog.ledR.currentMa ?? 0) > 1, 'Closed loop LED must draw real current');

  // Order reversed: +5V -> R -> LED -> GND => ALSO turns ON
  const revOrderSol = solve(
    {
      name: 'Resistor before LED',
      template: 'custom',
      components: [src, res, led],
      wires: [
        mkWire(1, 'bat', '+', 'r1', '1'),
        mkWire(2, 'r1', '2', 'ledR', 'A'),
        mkWire(3, 'ledR', 'K', 'bat', '-'),
      ],
    },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.equal(revOrderSol.analog.ledR.ledOn, true, 'LED after series resistor must illuminate');

  // Closed RGB (R+B) => mixed 'R+B' physicalText, buzzer & bulb ON
  const closedExtras = solve(
    {
      name: 'Closed extras',
      template: 'custom',
      components: [src, bulb, buz, opto, rgb],
      wires: [
        mkWire(1, 'bat', '+', 'b1', 'X1'),
        mkWire(2, 'bat', '-', 'b1', 'X2'),
        mkWire(3, 'bat', '+', 'bz1', '+'),
        mkWire(4, 'bat', '-', 'bz1', '-'),
        mkWire(5, 'bat', '+', 'op1', 'A'),
        mkWire(6, 'bat', '-', 'op1', 'K'),
        mkWire(7, 'bat', '+', 'rgb1', 'R'),
        mkWire(8, 'bat', '+', 'rgb1', 'B'),
        mkWire(9, 'bat', '-', 'rgb1', 'COM'),
      ],
    },
    defaultRuntime(),
    DEFAULT_SETTINGS,
  );
  assert.equal(closedExtras.analog.b1.ledOn, true);
  assert.ok((closedExtras.analog.b1.currentMa ?? 0) > 100);
  assert.equal(closedExtras.analog.bz1.active, true);
  assert.equal(closedExtras.analog.op1.ledOn, true);
  assert.equal(closedExtras.analog.rgb1.ledOn, true);
  assert.equal(closedExtras.analog.rgb1.physicalText, 'R+B');
});

test('Smart multimeter: diode bias (fwd Vf, rev 0.00), open-circuit safety, and no leaked current', () => {
  const dSi: WBComp = { ...makeComponent(itemFor('ana-d'), [], 100, 100, 1), id: 'd1' };
  const ledR: WBComp = { ...makeComponent(itemFor('ana-led'), [], 240, 100, 2), id: 'led1' };
  const opto: WBComp = { ...makeComponent(itemFor('cmp-opto'), [], 380, 100, 3), id: 'op1' };
  const rgb: WBComp = { ...makeComponent(itemFor('cmp-rgb'), [], 520, 100, 4), id: 'rgb1' };
  const br: WBComp = { ...makeComponent(itemFor('ana-bridge'), [], 660, 100, 5), id: 'br1' };
  const motor: WBComp = { ...makeComponent(itemFor('m30'), [], 100, 300, 6), id: 'm1' };
  const sup: WBComp = { ...makeComponent(itemFor('sup'), [], 100, 450, 7), id: 'sup1' };
  const swOpen: WBComp = { ...makeComponent(itemFor('sw-spst'), [], 300, 300, 8), id: 'sw1', props: { switchClosed: false } };

  const benchProj: WBProject = {
    name: 'DMM Test',
    template: 'custom',
    components: [dSi, ledR, opto, rgb, br, motor, sup, swOpen],
    wires: [
      mkWire(1, 'sup1', 'L1', 'm1', 'U'),
      mkWire(2, 'sup1', 'L2', 'm1', 'V'),
      mkWire(3, 'sup1', 'L3', 'm1', 'W'),
    ],
  };
  const benchSol = solve(benchProj, defaultRuntime(), DEFAULT_SETTINGS);

  // Diode forward bias reads Vf, reverse bias reads 0.00
  const siFwd = meterReading(benchProj, benchSol, [{ comp: 'd1', term: 'A' }, { comp: 'd1', term: 'K' }], 'diode');
  assert.equal(siFwd.numeric, 0.68);
  assert.equal(siFwd.text, '0.68');
  const siRev = meterReading(benchProj, benchSol, [{ comp: 'd1', term: 'K' }, { comp: 'd1', term: 'A' }], 'diode');
  assert.equal(siRev.numeric, 0);
  assert.equal(siRev.text, '0.00');

  const ledFwd = meterReading(benchProj, benchSol, [{ comp: 'led1', term: 'A' }, { comp: 'led1', term: 'K' }], 'diode');
  assert.equal(ledFwd.numeric, 1.95);
  const ledRev = meterReading(benchProj, benchSol, [{ comp: 'led1', term: 'K' }, { comp: 'led1', term: 'A' }], 'diode');
  assert.equal(ledRev.text, '0.00');

  const optoFwd = meterReading(benchProj, benchSol, [{ comp: 'op1', term: 'A' }, { comp: 'op1', term: 'K' }], 'diode');
  assert.equal(optoFwd.numeric, 1.15);
  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'op1', term: 'K' }, { comp: 'op1', term: 'A' }], 'diode').text, '0.00');

  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'rgb1', term: 'B' }, { comp: 'rgb1', term: 'COM' }], 'diode').numeric, 3.05);
  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'rgb1', term: 'COM' }, { comp: 'rgb1', term: 'B' }], 'diode').text, '0.00');

  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'br1', term: '-' }, { comp: 'br1', term: '+' }], 'diode').numeric, 1.36);
  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'br1', term: '+' }, { comp: 'br1', term: '-' }], 'diode').text, '0.00');

  // Even while motor M1 is running, probing an OPEN switch or floating diode must read 0.000 A (no global leakage!)
  assert.equal(benchSol.motors.m1.on, true);
  const leakCheck = meterReading(benchProj, benchSol, [{ comp: 'sw1', term: '1' }, { comp: 'sw1', term: '2' }], 'A');
  assert.equal(leakCheck.text, '0.000');
  assert.equal(leakCheck.numeric, 0);

  // Floating reference probe in V mode reports 0 and notes open circuit
  const floatV = meterReading(benchProj, benchSol, [{ comp: 'sup1', term: 'L1' }, { comp: 'sw1', term: '2' }], 'V');
  assert.equal(floatV.numeric, 0);
  assert.ok(floatV.note.toLowerCase().includes('floating') || floatV.note.toLowerCase().includes('open'));

  // Continuity / resistance across open switch reports OPEN / OL
  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'sw1', term: '1' }, { comp: 'sw1', term: '2' }], 'cont').text, 'OPEN');
  assert.equal(meterReading(benchProj, benchSol, [{ comp: 'sw1', term: '1' }, { comp: 'sw1', term: '2' }], 'Ω').text, 'OL');
});

test('Alternative 230 V single-phase supply: terminals, solver, lamp/bulb, and multimeter readout', () => {
  const sup1p: WBComp = { ...makeComponent(itemFor('sup1p'), [], 100, 200, 1), id: 's1' };
  const sw: WBComp = { ...makeComponent(itemFor('sw-spst'), [], 240, 200, 2), id: 'sw1', props: { switchClosed: false } };
  const bulb: WBComp = { ...makeComponent(itemFor('sw-bulb'), [], 380, 200, 3), id: 'b1', props: { resistance: 100 } };
  const lamp: WBComp = { ...makeComponent(itemFor('hlg'), [], 380, 320, 4), id: 'hl1', props: { coilV: 230 } };

  assert.deepEqual(
    terminalDefs(sup1p).map((t) => t.term),
    ['L1', 'N', 'PE'],
  );

  const projOpen: WBProject = {
    name: '1P Lighting',
    template: 'custom',
    components: [sup1p, sw, bulb, lamp],
    wires: [
      mkWire(1, 's1', 'L1', 'sw1', '1'),
      mkWire(2, 'sw1', '2', 'b1', 'X1'),
      mkWire(3, 's1', 'N', 'b1', 'X2'),
      mkWire(4, 'sw1', '2', 'hl1', 'X1'),
      mkWire(5, 's1', 'N', 'hl1', 'X2'),
    ],
  };
  const solOpen = solve(projOpen, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solOpen.lineV, 230);
  assert.equal(solOpen.phaseV, 230);
  assert.equal(solOpen.analog.b1.ledOn, false);
  assert.equal(solOpen.lamps.hl1, false);

  const vSup = meterReading(projOpen, solOpen, [{ comp: 's1', term: 'L1' }, { comp: 's1', term: 'N' }], 'V');
  assert.equal(vSup.numeric, 230);
  assert.ok(vSup.note.toLowerCase().includes('single-phase'));

  const projClosed: WBProject = { ...projOpen, components: [sup1p, { ...sw, props: { switchClosed: true } }, bulb, lamp] };
  const solClosed = solve(projClosed, defaultRuntime(), DEFAULT_SETTINGS);
  assert.equal(solClosed.analog.b1.ledOn, true);
  assert.equal(solClosed.lamps.hl1, true);
  const drc = runDrc(projClosed, solClosed, defaultRuntime());
  assert.equal(drc.some((d) => d.rule === 'DRC-002' && d.severity === 'error'), false, 'Simple 1P lighting circuit should not error demanding 3P MCB');
});



/* Digital combinational, sequential (latch/flip-flop/counter/shift-register),
   programmable memory (PLA/PAL/PROM), and display (7-seg/14-seg/dot-matrix) solver. */

import type { WBProject, WBRuntime } from './model';

export interface DigitalReading {
  active: boolean;
  logicOut?: boolean;
  bits?: number; // 4-bit nibble for displays/counters/switches (0..15)
  qOut?: boolean;
  qnOut?: boolean;
  freqHz?: number;
  statusText: string;
  hexText?: string;
}

export interface DigitalSolveResult {
  nodeLogic: Record<string, boolean | null>;
  digital: Record<string, DigitalReading>;
}

const tk = (comp: string, term: string) => `${comp}:${term}`;

/** Decode comma-separated hex LUT string (e.g. "0,1,2,4,8,C,E,F") for 3-bit address 0..7. */
export function lookupHexTable(hexLut: string | undefined, addr: number, fallback: number[]): number {
  if (!hexLut) return fallback[addr & 7] ?? 0;
  const parts = hexLut.split(/[\s,;]+/).filter(Boolean);
  if (parts.length === 0) return fallback[addr & 7] ?? 0;
  const raw = parts[addr % parts.length];
  const parsed = parseInt(raw, 16);
  return Number.isFinite(parsed) ? parsed & 0xf : 0;
}

export function solveDigitalNetwork(
  project: WBProject,
  runtime: WBRuntime,
  roots: Record<string, string>,
  nodeV: Record<string, number>,
  nodeAcV: Record<string, number>,
  nodeFreq: Record<string, number>,
  analogOut: Record<string, { active: boolean; vOut?: number }>,
  clockSec = 0,
): DigitalSolveResult {
  const nodeLogic: Record<string, boolean | null> = {};
  const digital: Record<string, DigitalReading> = {};
  const mem = runtime.digitalMem ?? {};

  const rootOf = (compId: string, term: string): string => roots[tk(compId, term)] ?? '';

  const setLogic = (compId: string, term: string, val: boolean) => {
    const r = rootOf(compId, term);
    if (r) nodeLogic[r] = val;
  };

  const getLogic = (compId: string, term: string): boolean => {
    const r = rootOf(compId, term);
    if (!r) return false;
    if (nodeLogic[r] !== undefined && nodeLogic[r] !== null) return !!nodeLogic[r];
    if (nodeV[r] !== undefined && nodeV[r] >= 2.2) return true;
    if (nodeAcV[r] !== undefined && nodeAcV[r] >= 2.0) return true;
    return false;
  };

  const hasSignal = (compId: string, term: string): boolean => {
    const r = rootOf(compId, term);
    if (!r) return false;
    return nodeLogic[r] !== undefined && nodeLogic[r] !== null
      ? true
      : nodeV[r] !== undefined || (nodeAcV[r] ?? 0) > 0.1;
  };

  // Seed analog sources & active ICs into digital logic domain (TTL/CMOS > 2.2V => 1)
  for (const [r, v] of Object.entries(nodeV)) {
    if (v >= 2.2) nodeLogic[r] = true;
    else if (v <= 0.8 && v >= -0.5) nodeLogic[r] = false;
  }

  for (const c of project.components) {
    if (c.kit === 'el_comp' && (c.variant === 'ic-555' || c.variant === 'timer-delay')) {
      const a = analogOut[c.id];
      if (a) {
        const hi = (a.vOut ?? 0) >= 2.2;
        setLogic(c.id, 'OUT', hi);
      }
    }
  }

  // Digital sources (constants, clocks, sender switches, sender buttons, 7-seg hex switch)
  for (const c of project.components) {
    if (c.kit !== 'digital_io') continue;
    if (c.variant === 'high') {
      setLogic(c.id, 'OUT', true);
      const r = rootOf(c.id, 'OUT');
      if (r && nodeV[r] === undefined) nodeV[r] = 5;
      digital[c.id] = { active: true, logicOut: true, statusText: 'HIGH · 1 (+5V)' };
    } else if (c.variant === 'low') {
      setLogic(c.id, 'OUT', false);
      const r = rootOf(c.id, 'OUT');
      if (r && nodeV[r] === undefined) nodeV[r] = 0;
      digital[c.id] = { active: false, logicOut: false, statusText: 'LOW · 0 (0V)' };
    } else if (c.variant === 'clock') {
      const freq = Math.max(0.2, Math.min(20, c.props.freqHz ?? 1));
      const phase = (clockSec * freq) % 1;
      const hi = phase < (c.props.dutyPct ?? 50) / 100;
      setLogic(c.id, 'OUT', hi);
      const r = rootOf(c.id, 'OUT');
      if (r) {
        nodeV[r] = hi ? 5 : 0;
        nodeFreq[r] = freq;
      }
      digital[c.id] = {
        active: hi,
        logicOut: hi,
        freqHz: freq,
        statusText: `${freq >= 1 ? `${freq.toFixed(1)} Hz` : `${freq} Hz`} · ${hi ? '1' : '0'}`,
      };
    } else if (c.variant === 'sender-switch' || c.variant === 'sender-button') {
      const hi = !!runtime.pressed[c.id];
      setLogic(c.id, 'OUT', hi);
      const r = rootOf(c.id, 'OUT');
      if (r) nodeV[r] = hi ? 5 : 0;
      digital[c.id] = { active: hi, logicOut: hi, statusText: hi ? 'OUT = 1 (HIGH)' : 'OUT = 0 (LOW)' };
    } else if (c.variant === 'seg7-switch') {
      const nib = (c.props.segDigit ?? 0) & 0xf;
      const b3 = Boolean((nib >> 3) & 1);
      const b2 = Boolean((nib >> 2) & 1);
      const b1 = Boolean((nib >> 1) & 1);
      const b0 = Boolean(nib & 1);
      setLogic(c.id, 'Q3', b3);
      setLogic(c.id, 'Q2', b2);
      setLogic(c.id, 'Q1', b1);
      setLogic(c.id, 'Q0', b0);
      digital[c.id] = {
        active: nib > 0,
        bits: nib,
        hexText: nib.toString(16).toUpperCase(),
        statusText: `HEX ${nib.toString(16).toUpperCase()} (${nib.toString(2).padStart(4, '0')})`,
      };
    }
  }

  // Iterative propagation pass for gates, latches, flip-flops, and MSI logic
  for (let pass = 0; pass < 6; pass++) {
    // 1. Logic Gates
    for (const c of project.components) {
      if (c.kit !== 'logic_gate') continue;
      const a = getLogic(c.id, 'A');
      const b = getLogic(c.id, 'B');
      let y = false;
      switch (c.variant) {
        case 'and': y = a && b; break;
        case 'or': y = a || b; break;
        case 'not': y = !a; break;
        case 'nand': y = !(a && b); break;
        case 'nor': y = !(a || b); break;
        case 'xor': y = a !== b; break;
        case 'xnor': y = a === b; break;
        case 'buffer': default: y = a; break;
      }
      setLogic(c.id, 'Y', y);
      const rY = rootOf(c.id, 'Y');
      if (rY) nodeV[rY] = y ? 5 : 0;
      digital[c.id] = { active: y, logicOut: y, statusText: `Y = ${y ? '1' : '0'}` };
    }

    // 2. Latches & Edge-Triggered Flip-Flops
    for (const c of project.components) {
      if (c.kit !== 'flipflop') continue;
      const prev = mem[c.id] ?? { prevClk: false, val: 0 };
      let q = Boolean(prev.val & 1);
      const clk = getLogic(c.id, 'CLK');
      const rising = clk && !prev.prevClk;

      if (c.variant === 'sr-latch') {
        const s = getLogic(c.id, 'S');
        const r = getLogic(c.id, 'R');
        if (s && !r) q = true;
        else if (!s && r) q = false;
        else if (s && r) q = false;
      } else if (c.variant === 'sr-gated') {
        const s = getLogic(c.id, 'S');
        const r = getLogic(c.id, 'R');
        if (clk) {
          if (s && !r) q = true;
          else if (!s && r) q = false;
        }
      } else if (c.variant === 'd-latch') {
        if (clk) q = getLogic(c.id, 'D');
      } else if (c.variant === 'jk-latch') {
        const j = getLogic(c.id, 'J');
        const k = getLogic(c.id, 'K');
        if (clk) {
          if (j && !k) q = true;
          else if (!j && k) q = false;
          else if (j && k) q = rising ? !q : q;
        }
      } else if (c.variant === 't-latch') {
        const t = getLogic(c.id, 'T');
        if (clk && t && rising) q = !q;
      } else if (c.variant === 'd-ff') {
        if (rising) q = getLogic(c.id, 'D');
      } else if (c.variant === 't-ff') {
        if (rising && getLogic(c.id, 'T')) q = !q;
      } else if (c.variant === 'jk-ff') {
        if (rising) {
          const j = getLogic(c.id, 'J');
          const k = getLogic(c.id, 'K');
          if (j && !k) q = true;
          else if (!j && k) q = false;
          else if (j && k) q = !q;
        }
      }

      if (pass === 0) mem[c.id] = { prevClk: clk, val: q ? 1 : 0 };
      setLogic(c.id, 'Q', q);
      setLogic(c.id, 'QN', !q);
      digital[c.id] = {
        active: q,
        qOut: q,
        qnOut: !q,
        logicOut: q,
        statusText: `Q=${q ? '1' : '0'} · Q̅=${!q ? '1' : '0'}`,
      };
    }

    // 3. Combinational, Sequential & Programmable MSI ICs
    for (const c of project.components) {
      if (c.kit !== 'digital_msi') continue;
      if (c.variant === 'adder') {
        const a = getLogic(c.id, 'A') ? 1 : 0;
        const b = getLogic(c.id, 'B') ? 1 : 0;
        const cin = getLogic(c.id, 'CIN') ? 1 : 0;
        const total = a + b + cin;
        const sum = Boolean(total & 1);
        const cout = Boolean((total >> 1) & 1);
        setLogic(c.id, 'SUM', sum);
        setLogic(c.id, 'COUT', cout);
        digital[c.id] = {
          active: sum || cout,
          bits: total,
          logicOut: sum,
          statusText: `${a}+${b}+${cin} → S=${sum ? 1 : 0} C=${cout ? 1 : 0}`,
        };
      } else if (c.variant === 'mux') {
        const sel = (getLogic(c.id, 'S1') ? 2 : 0) + (getLogic(c.id, 'S0') ? 1 : 0);
        const y = getLogic(c.id, `D${sel}`);
        setLogic(c.id, 'Y', y);
        digital[c.id] = { active: y, logicOut: y, statusText: `SEL=D${sel} → Y=${y ? 1 : 0}` };
      } else if (c.variant === 'demux') {
        const inp = getLogic(c.id, 'IN');
        const sel = (getLogic(c.id, 'S1') ? 2 : 0) + (getLogic(c.id, 'S0') ? 1 : 0);
        for (let i = 0; i < 4; i++) setLogic(c.id, `Y${i}`, i === sel && inp);
        digital[c.id] = { active: inp, logicOut: inp, statusText: `Y${sel} ← ${inp ? 1 : 0}` };
      } else if (c.variant === 'counter') {
        const clk = getLogic(c.id, 'CLK');
        const rst = getLogic(c.id, 'RST');
        const prev = mem[c.id] ?? { prevClk: false, val: 0 };
        let val = prev.val & 0xf;
        if (pass === 0) {
          if (rst) val = 0;
          else if (clk && !prev.prevClk) val = (val + 1) & 0xf;
          mem[c.id] = { prevClk: clk, val };
        }
        setLogic(c.id, 'Q3', Boolean((val >> 3) & 1));
        setLogic(c.id, 'Q2', Boolean((val >> 2) & 1));
        setLogic(c.id, 'Q1', Boolean((val >> 1) & 1));
        setLogic(c.id, 'Q0', Boolean(val & 1));
        digital[c.id] = {
          active: val > 0,
          bits: val,
          hexText: val.toString(16).toUpperCase(),
          statusText: `CNT = ${val} (0x${val.toString(16).toUpperCase()})`,
        };
      } else if (c.variant === 'piso') {
        const load = getLogic(c.id, 'LOAD');
        const clk = getLogic(c.id, 'CLK');
        const prev = mem[c.id] ?? { prevClk: false, val: 0 };
        let val = prev.val & 0xf;
        if (pass === 0) {
          if (load) {
            val =
              (getLogic(c.id, 'D3') ? 8 : 0) |
              (getLogic(c.id, 'D2') ? 4 : 0) |
              (getLogic(c.id, 'D1') ? 2 : 0) |
              (getLogic(c.id, 'D0') ? 1 : 0);
          } else if (clk && !prev.prevClk) {
            val = (val << 1) & 0xf;
          }
          mem[c.id] = { prevClk: clk, val };
        }
        const qout = Boolean((val >> 3) & 1);
        setLogic(c.id, 'Q', qout);
        digital[c.id] = {
          active: val > 0,
          bits: val,
          logicOut: qout,
          statusText: `REG=${val.toString(2).padStart(4, '0')} → Q=${qout ? 1 : 0}`,
        };
      } else if (c.variant === 'sipo') {
        const din = getLogic(c.id, 'DIN') ? 1 : 0;
        const clk = getLogic(c.id, 'CLK');
        const rst = getLogic(c.id, 'RST');
        const prev = mem[c.id] ?? { prevClk: false, val: 0 };
        let val = prev.val & 0xf;
        if (pass === 0) {
          if (rst) val = 0;
          else if (clk && !prev.prevClk) val = ((val << 1) | din) & 0xf;
          mem[c.id] = { prevClk: clk, val };
        }
        setLogic(c.id, 'Q3', Boolean((val >> 3) & 1));
        setLogic(c.id, 'Q2', Boolean((val >> 2) & 1));
        setLogic(c.id, 'Q1', Boolean((val >> 1) & 1));
        setLogic(c.id, 'Q0', Boolean(val & 1));
        digital[c.id] = {
          active: val > 0,
          bits: val,
          statusText: `Q=${val.toString(2).padStart(4, '0')}`,
        };
      } else if (c.variant === 'pla' || c.variant === 'pal') {
        const addr = (getLogic(c.id, 'A2') ? 4 : 0) | (getLogic(c.id, 'A1') ? 2 : 0) | (getLogic(c.id, 'A0') ? 1 : 0);
        const def = c.variant === 'pla' ? [6, 9, 12, 3, 5, 10, 15, 0] : [3, 5, 6, 9, 10, 12, 14, 1];
        const word = lookupHexTable(c.props.hexLut, addr, def);
        const f1 = Boolean((word >> 1) & 1);
        const f0 = Boolean(word & 1);
        setLogic(c.id, 'F1', f1);
        setLogic(c.id, 'F0', f0);
        digital[c.id] = {
          active: f1 || f0,
          bits: word & 3,
          statusText: `A=${addr} → F=${f1 ? 1 : 0}${f0 ? 1 : 0}`,
        };
      } else if (c.variant === 'prom') {
        const addr = (getLogic(c.id, 'A2') ? 4 : 0) | (getLogic(c.id, 'A1') ? 2 : 0) | (getLogic(c.id, 'A0') ? 1 : 0);
        const data = lookupHexTable(c.props.hexLut, addr, [0, 1, 2, 4, 8, 12, 14, 15]);
        setLogic(c.id, 'D3', Boolean((data >> 3) & 1));
        setLogic(c.id, 'D2', Boolean((data >> 2) & 1));
        setLogic(c.id, 'D1', Boolean((data >> 1) & 1));
        setLogic(c.id, 'D0', Boolean(data & 1));
        digital[c.id] = {
          active: data > 0,
          bits: data,
          hexText: data.toString(16).toUpperCase(),
          statusText: `[${addr}] → 0x${data.toString(16).toUpperCase()}`,
        };
      }
    }
  }

  // Digital Outputs, Frequency Counters & Multi-Segment / Dot-Matrix Displays
  for (const c of project.components) {
    if (c.kit === 'digital_io') {
      if (c.variant === 'logic-out') {
        const active = getLogic(c.id, 'IN');
        const sig = hasSignal(c.id, 'IN');
        digital[c.id] = {
          active,
          logicOut: active,
          statusText: sig ? (active ? '1 · HIGH' : '0 · LOW') : 'Z · FLOAT',
        };
      } else if (c.variant === 'freq-meter') {
        const r = rootOf(c.id, 'IN');
        const f = r ? nodeFreq[r] ?? 0 : 0;
        const active = f > 0.01;
        digital[c.id] = {
          active,
          freqHz: f,
          statusText: active ? (f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f.toFixed(1)} Hz`) : '0.0 Hz',
        };
      }
    } else if (c.kit === 'digital_display') {
      const nib =
        (getLogic(c.id, 'D3') ? 8 : 0) |
        (getLogic(c.id, 'D2') ? 4 : 0) |
        (getLogic(c.id, 'D1') ? 2 : 0) |
        (getLogic(c.id, 'D0') ? 1 : 0);
      const hex = nib.toString(16).toUpperCase();
      const anyWired =
        hasSignal(c.id, 'D3') || hasSignal(c.id, 'D2') || hasSignal(c.id, 'D1') || hasSignal(c.id, 'D0');
      digital[c.id] = {
        active: anyWired,
        bits: nib,
        hexText: hex,
        statusText: anyWired ? `HEX ${hex} (${nib.toString(2).padStart(4, '0')})` : 'HEX 0 (IDLE)',
      };
    }
  }

  return { nodeLogic, digital };
}

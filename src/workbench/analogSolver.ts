/* Pure physics & nodal signal solver for:
   - Sensors & Sensor Accessories & Signal Conditioning
   - Measurement, Instrumentation, DAQ & Power Regulation
   - Analog Electronics (Passives, Semiconductors, Op-Amps, Filters, Blocks)
   - DC Machines & DC Machine Stator/Rotor Sub-Assemblies */

import type { PhaseLabel, WBComp, WBProject, WBRuntime, WBSettings } from './model';

export interface AnalogReading {
  active: boolean;
  vIn?: number;
  vOut?: number;
  currentMa?: number;
  powerMw?: number;
  freqHz?: number;
  gainDb?: number;
  resistanceOhm?: number;
  code?: number;
  codeHex?: string;
  rpm?: number;
  dir?: 1 | -1 | 0;
  torqueNm?: number;
  physicalText?: string;
  statusText: string;
  warning?: string;
  ledOn?: boolean;
  relayTripped?: boolean;
}

export interface AnalogSolveResult {
  nodeV: Record<string, number>;
  nodeAcV: Record<string, number>;
  nodeFreq: Record<string, number>;
  nodeWave: Record<string, string>;
  analog: Record<string, AnalogReading>;
}

const tk = (comp: string, term: string) => `${comp}:${term}`;

/** Compute real-world resistance for NTC / PTC / LDR / Potentiometer sensors. */
export function sensorResistanceOhm(c: WBComp): number {
  const p = c.props;
  if (c.variant === 'thermistor-ntc') {
    const r0 = p.r0 ?? 10000;
    const beta = p.beta ?? 3950;
    const tK = (p.tempC ?? 25) + 273.15;
    const t0 = 298.15;
    return Math.max(10, Math.round(r0 * Math.exp(beta * (1 / tK - 1 / t0))));
  }
  if (c.variant === 'thermistor-ptc') {
    const r0 = p.r0 ?? 1000;
    const dT = (p.tempC ?? 25) - 25;
    return Math.max(50, Math.round(r0 * (1 + 0.007 * dT)));
  }
  if (c.variant === 'ldr') {
    const lux = Math.max(1, p.lightLux ?? 500);
    const r0 = p.r0 ?? 10000;
    return Math.max(80, Math.round(r0 * Math.pow(500 / lux, 0.75)));
  }
  if (c.variant === 'potentiometer') {
    return Math.max(10, p.resistance ?? 10000);
  }
  return Infinity;
}

export function solveAnalogNetwork(
  project: WBProject,
  runtime: WBRuntime,
  _settings: WBSettings,
  roots: Record<string, string>,
  rootPhase: Record<string, PhaseLabel>,
  neutralRoot: string | null,
  dsuFind: (key: string) => string,
  clockSec = 0,
): AnalogSolveResult {
  const nodeV: Record<string, number> = {};
  const nodeAcV: Record<string, number> = {};
  const nodeFreq: Record<string, number> = {};
  const nodeWave: Record<string, string> = {};
  const analog: Record<string, AnalogReading> = {};

  const rootOf = (compId: string, term: string): string => {
    const k = tk(compId, term);
    return roots[k] ?? dsuFind(k);
  };
  const setV = (compId: string, term: string, v: number) => {
    const r = rootOf(compId, term);
    if (r) nodeV[r] = v;
  };
  const setAc = (compId: string, term: string, vrms: number, freq: number) => {
    const r = rootOf(compId, term);
    if (r) {
      nodeAcV[r] = vrms;
      nodeFreq[r] = freq;
    }
  };
  const getV = (compId: string, term: string): number | undefined => {
    const r = rootOf(compId, term);
    if (!r) return undefined;
    if (nodeV[r] !== undefined) return nodeV[r];
    if (r === neutralRoot) return 0;
    return undefined;
  };
  const isRef = (r: string | undefined): boolean =>
    !!r && (r === neutralRoot || !!rootPhase[r] || nodeV[r] !== undefined || nodeAcV[r] !== undefined);

  const getAc = (compId: string, term: string): { v: number; f: number } => {
    const r = rootOf(compId, term);
    if (!r) return { v: 0, f: 0 };
    if (nodeAcV[r] !== undefined) return { v: nodeAcV[r], f: nodeFreq[r] ?? 50 };
    if (rootPhase[r]) {
      const supply = project.components.find((c) => c.kit === 'supply');
      const is1Ph = supply?.variant === '230V-1P' || supply?.variant === '120V-1P';
      const baseV = is1Ph ? (supply?.props.dcV ?? (supply?.variant === '120V-1P' ? 120 : 230)) : _settings.supplyV / Math.sqrt(3);
      return { v: baseV * (runtime.overvoltage ? 1.15 : 1), f: supply?.props.freqHz ?? 50 };
    }
    return { v: 0, f: 0 };
  };

  /** AC RMS difference between two terminals ONLY when both terminals form a closed referenced path. */
  const closedAcDiff = (compId: string, t1: string, t2: string): number => {
    const r1 = rootOf(compId, t1);
    const r2 = rootOf(compId, t2);
    if (!r1 || !r2 || r1 === r2) return 0;
    if (!isRef(r1) || !isRef(r2)) return 0;
    const p1 = rootPhase[r1];
    const p2 = rootPhase[r2];
    if (p1 && p2 && p1 !== p2) {
      return _settings.supplyV * (runtime.overvoltage ? 1.15 : 1);
    }
    const a1 = getAc(compId, t1).v;
    const a2 = getAc(compId, t2).v;
    if (a1 === 0 && a2 === 0) return 0;
    return Math.abs(a1 - a2);
  };

  // Seed AC neutral & supplies if present
  if (neutralRoot) nodeV[neutralRoot] = 0;
  for (const c of project.components) {
    if (c.kit === 'supply' && c.variant === '24VDC') {
      setV(c.id, 'L1', 24);
      setV(c.id, 'N', 0);
      setV(c.id, 'PE', 0);
    } else if (c.kit === 'supply' && (c.variant === '230V-1P' || c.variant === '120V-1P')) {
      const v = (c.props.dcV ?? (c.variant === '120V-1P' ? 120 : 230)) * (runtime.overvoltage ? 1.15 : 1);
      setAc(c.id, 'L1', v, c.props.freqHz ?? 50);
      setV(c.id, 'N', 0);
      setV(c.id, 'PE', 0);
    } else if (c.kit === 'supply') {
      const vp = (_settings.supplyV / Math.sqrt(3)) * (runtime.overvoltage ? 1.15 : 1);
      setAc(c.id, 'L1', vp, 50);
      setAc(c.id, 'L2', vp, 50);
      setAc(c.id, 'L3', vp, 50);
      setV(c.id, 'N', 0);
      setV(c.id, 'PE', 0);
    }
  }

  // Fixed voltage & signal sources
  const fixedNodes = new Set<string>();
  const markFixed = (compId: string, term: string, v: number) => {
    const r = rootOf(compId, term);
    if (r) {
      nodeV[r] = v;
      fixedNodes.add(r);
    }
  };

  for (const c of project.components) {
    if (c.kit === 'gnd') {
      markFixed(c.id, 'GND', 0);
      analog[c.id] = { active: true, vOut: 0, statusText: '0.00 V REF' };
    } else if (c.kit === 'dc_supply') {
      if (c.variant === 'dual-rail') {
        const vp = c.props.dcV ?? 12;
        const vn = c.props.negV ?? -12;
        markFixed(c.id, 'VCC', vp);
        markFixed(c.id, 'GND', 0);
        markFixed(c.id, 'VEE', vn);
        analog[c.id] = {
          active: true,
          vOut: vp,
          statusText: `+${vp.toFixed(1)} V / ${vn.toFixed(1)} V`,
        };
      } else if (c.variant === 'ac-func') {
        const vpp = c.props.vpp ?? 10;
        const f = c.props.freqHz ?? 1000;
        const vrms = vpp / (2 * Math.SQRT2);
        markFixed(c.id, 'GND', 0);
        setV(c.id, 'SIG', 0);
        setAc(c.id, 'SIG', vrms, f);
        const rs = rootOf(c.id, 'SIG');
        if (rs) nodeWave[rs] = c.props.waveform ?? 'sine';
        analog[c.id] = {
          active: true,
          vOut: vrms,
          freqHz: f,
          statusText: `${vpp.toFixed(1)} Vpp @ ${f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f} Hz`}`,
        };
      } else {
        const vp = c.props.dcV ?? 5;
        markFixed(c.id, 'VCC', vp);
        markFixed(c.id, 'GND', 0);
        analog[c.id] = {
          active: true,
          vOut: vp,
          statusText: `+${vp.toFixed(1)} V DC`,
        };
      }
    } else if (c.kit === 'sig_source') {
      if (c.variant === 'vcc-rail') {
        const vp = c.props.dcV ?? 5;
        markFixed(c.id, 'OUT', vp);
        analog[c.id] = { active: true, vOut: vp, statusText: `+${vp.toFixed(2)} V RAIL` };
      } else if (c.variant === 'dc-source' || c.variant === 'battery' || c.variant === 'dc-gen') {
        const vp = c.props.dcV ?? (c.variant === 'battery' ? 9 : c.variant === 'dc-gen' ? 24 : 12);
        const rNeg = rootOf(c.id, '-');
        const vNeg = rNeg && nodeV[rNeg] !== undefined ? nodeV[rNeg] : 0;
        markFixed(c.id, '-', vNeg);
        markFixed(c.id, '+', vNeg + vp);
        analog[c.id] = {
          active: true,
          vOut: vp,
          rpm: c.variant === 'dc-gen' ? c.props.ratedRpm ?? 1500 : undefined,
          statusText: c.variant === 'dc-gen'
            ? `${vp.toFixed(1)} V DC · ${c.props.ratedRpm ?? 1500} rpm`
            : `${vp.toFixed(1)} V DC`,
        };
      } else if (c.variant === 'current-source') {
        const ima = c.props.currentMa ?? 20;
        const compliance = c.props.dcV ?? 12;
        markFixed(c.id, '-', 0);
        markFixed(c.id, '+', compliance);
        analog[c.id] = {
          active: true,
          vOut: compliance,
          currentMa: ima,
          statusText: `${ima.toFixed(1)} mA · ${compliance}V max`,
        };
      } else {
        // ac-source, ac-gen, sig-square, sig-pulse, sig-triangle, sig-sawtooth, sig-noise, sig-am, sig-fm, sig-freq
        const vpp = c.props.vpp ?? (c.variant === 'ac-source' ? 24 : c.variant === 'ac-gen' ? 325 : 5);
        const f = c.props.freqHz ?? (c.variant === 'ac-source' || c.variant === 'ac-gen' ? 50 : 1000);
        const vrms = vpp / (2 * Math.SQRT2);
        const waveMap: Record<string, string> = {
          'sig-square': 'square',
          'sig-freq': 'square',
          'sig-pulse': 'pulse',
          'sig-triangle': 'triangle',
          'sig-sawtooth': 'sawtooth',
          'sig-noise': 'noise',
          'sig-am': 'am',
          'sig-fm': 'fm',
        };
        const wf = c.props.waveform ?? waveMap[c.variant] ?? 'sine';
        markFixed(c.id, 'REF', 0);
        setV(c.id, 'OUT', wf === 'square' || wf === 'pulse' ? vpp / 2 : 0);
        setAc(c.id, 'OUT', vrms, f);
        const rs = rootOf(c.id, 'OUT');
        if (rs) nodeWave[rs] = wf;
        analog[c.id] = {
          active: true,
          vOut: vrms,
          freqHz: f,
          physicalText: wf.toUpperCase(),
          statusText: `${wf.toUpperCase()} ${vpp.toFixed(1)}Vpp · ${f >= 1000 ? `${(f / 1000).toFixed(1)}kHz` : `${f}Hz`}`,
        };
      }
    }
  }

  // Iterative multi-pass solver (DC nodal conductances + AC coupling + active blocks)
  for (let pass = 0; pass < 40; pass++) {
    // 1. Sensor accessories (shut-off valve, nuts, nipples, plugs, covers)
    for (const c of project.components) {
      if (c.kit !== 'sensor') continue;
      const v = c.variant;
      if (v === 'shutoff-valve' || v === 'sensor-nut' || v === 'sensor-nipple' || v === 'sensor-plug' || v === 'protective-cover') {
        const isClosed = v === 'shutoff-valve' && c.props.valveOpen === false;
        const v1 = getV(c.id, 'P1');
        const v2 = getV(c.id, 'P2');
        const ac1 = getAc(c.id, 'P1');
        if (!isClosed && v !== 'sensor-plug') {
          if (v1 !== undefined && v2 === undefined) setV(c.id, 'P2', v1);
          else if (v2 !== undefined && v1 === undefined) setV(c.id, 'P1', v2);
          if (ac1.v > 0) setAc(c.id, 'P2', ac1.v, ac1.f);
        }
        analog[c.id] = {
          active: !isClosed && v !== 'sensor-plug',
          vIn: v1,
          vOut: isClosed || v === 'sensor-plug' ? 0 : v1 ?? v2,
          physicalText: c.props.threadSpec ?? (v === 'shutoff-valve' ? (isClosed ? 'CLOSED' : 'OPEN') : 'FITTING'),
          statusText: v === 'shutoff-valve'
            ? (isClosed ? 'VALVE SHUT · ISOLATED' : `OPEN · ${c.props.pressureBar ?? 40} bar`)
            : v === 'sensor-plug'
              ? 'SEALED · BLANKING PLUG'
              : `PASS-THRU · ${c.props.threadSpec ?? 'IP67'}`,
        };
      }
    }

    // 2. Transformers & Bridge Rectifiers & Linear/Switching Regulators
    for (const c of project.components) {
      if (c.kit === 'transformer') {
        const ratio = c.props.ratio ?? 0.1;
        const acP1 = getAc(c.id, 'P1');
        const acP2 = getAc(c.id, 'P2');
        const vp1 = getV(c.id, 'P1') ?? 0;
        const vp2 = getV(c.id, 'P2') ?? 0;
        const vPriRms = acP1.v > 0 ? acP1.v : Math.abs(vp1 - vp2);
        const fPri = acP1.f || acP2.f || 50;
        const vSecRms = vPriRms * ratio;
        if (c.variant === 'center-tap') {
          setV(c.id, 'CT', 0);
          setAc(c.id, 'S1', vSecRms * 0.5, fPri);
          setAc(c.id, 'S2', vSecRms * 0.5, fPri);
          setAc(c.id, 'CT', 0, fPri);
          analog[c.id] = {
            active: vPriRms > 0.05,
            vIn: vPriRms,
            vOut: vSecRms,
            freqHz: fPri,
            statusText: `${vPriRms.toFixed(1)}V → ${(vSecRms * 0.5).toFixed(1)}-0-${(vSecRms * 0.5).toFixed(1)}V`,
          };
        } else {
          setV(c.id, 'S2', 0);
          setAc(c.id, 'S1', vSecRms, fPri);
          setAc(c.id, 'S2', 0, fPri);
          analog[c.id] = {
            active: vPriRms > 0.05,
            vIn: vPriRms,
            vOut: vSecRms,
            freqHz: fPri,
            statusText: `${vPriRms.toFixed(1)} V → ${vSecRms.toFixed(2)} V AC`,
          };
        }
      } else if (c.kit === 'bridge_rect') {
        const ac1 = getAc(c.id, 'AC1');
        const ac2 = getAc(c.id, 'AC2');
        const v1 = getV(c.id, 'AC1') ?? 0;
        const v2 = getV(c.id, 'AC2') ?? 0;
        const vacRms = Math.max(ac1.v, ac2.v, Math.abs(v1 - v2));
        const vPeak = vacRms * Math.SQRT2;
        const vDc = Math.max(0, vPeak - 1.4);
        const rNeg = rootOf(c.id, '-');
        const vNeg = rNeg && nodeV[rNeg] !== undefined ? nodeV[rNeg] : 0;
        if (rNeg && nodeV[rNeg] === undefined) setV(c.id, '-', 0);
        if (vacRms > 1.1) {
          setV(c.id, '+', vNeg + vDc);
          // When the bridge negative is tied to a fixed reference, its + output is a stiff rail.
          const rPos = rootOf(c.id, '+');
          if (rPos && rNeg && fixedNodes.has(rNeg)) fixedNodes.add(rPos);
        }
        analog[c.id] = {
          active: vacRms > 1.1,
          vIn: vacRms,
          vOut: vDc,
          freqHz: (ac1.f || 50) * 2,
          statusText: vacRms > 1.1 ? `${vacRms.toFixed(1)} Vac → +${vDc.toFixed(2)} Vdc` : 'NO AC INPUT',
        };
      } else if (c.kit === 'regulator') {
        const vin = getV(c.id, 'IN');
        const vgnd = getV(c.id, 'ADJ') ?? 0;
        const isNeg = c.variant === 'lm337' || c.variant === '79xx';
        const target = c.props.regV ?? (isNeg ? -5 : 5);
        const isSwitch = c.variant === 'dcdc';
        let vout = 0;
        let warning: string | undefined;
        if (vin !== undefined) {
          if (isNeg) {
            if (vin < target - 1.5) vout = target;
            else if (vin < 0) {
              vout = vin + 1.2;
              warning = 'Low headroom';
            } else {
              warning = 'Needs −Vin';
            }
          } else if (isSwitch) {
            vout = Math.abs(vin) >= 2.5 ? target : 0;
            if (Math.abs(vin) < 2.5) warning = 'UVLO < 2.5V';
          } else {
            const drop = c.variant === 'ldo' ? 0.35 : 1.7;
            if (vin - vgnd >= target + drop) vout = vgnd + target;
            else if (vin > vgnd) {
              vout = Math.max(0, vin - drop);
              warning = 'In dropout';
            } else {
              warning = 'No Vin';
            }
          }
          setV(c.id, 'OUT', vout);
          // A regulator output is a stiff voltage source: keep the load conductance solver
          // from dragging it toward ground, so meters and loads read the regulated rail.
          const rOut = rootOf(c.id, 'OUT');
          if (rOut) fixedNodes.add(rOut);
        }
        analog[c.id] = {
          active: Math.abs(vout) > 0.1,
          vIn: vin,
          vOut: vout,
          warning,
          statusText: vin !== undefined ? `Vin ${vin.toFixed(1)}V → ${vout.toFixed(2)}V` : `Target ${target.toFixed(2)} V`,
        };
      }
    }

    // 3. Conductance nodal solve for Resistors, Dividers, Pots, NTC/PTC/LDR, Inductors
    for (let gs = 0; gs < 8; gs++) {
      const accumNum = new Map<string, number>();
      const accumDen = new Map<string, number>();
      const addEdge = (r1: string, r2: string, g: number) => {
        if (!r1 || !r2 || r1 === r2 || g <= 0) return;
        const v1 = nodeV[r1];
        const v2 = nodeV[r2];
        if (v2 !== undefined && !fixedNodes.has(r1)) {
          accumNum.set(r1, (accumNum.get(r1) ?? 0) + g * v2);
          accumDen.set(r1, (accumDen.get(r1) ?? 0) + g);
        }
        if (v1 !== undefined && !fixedNodes.has(r2)) {
          accumNum.set(r2, (accumNum.get(r2) ?? 0) + g * v1);
          accumDen.set(r2, (accumDen.get(r2) ?? 0) + g);
        }
      };

      for (const c of project.components) {
        if (c.kit === 'resistor') {
          const rTot = Math.max(1, c.props.resistance ?? 1000);
          if (c.variant === 'potentiometer' || c.variant === 'trimmer' || c.variant === 'divider') {
            const pct = Math.min(99, Math.max(1, c.props.positionPct ?? 50)) / 100;
            const rTop = rTot * (1 - pct);
            const rBot = rTot * pct;
            const r1 = rootOf(c.id, '1');
            const rw = rootOf(c.id, 'W');
            const r2 = rootOf(c.id, '2');
            addEdge(r1, rw, 1 / Math.max(1, rTop));
            addEdge(rw, r2, 1 / Math.max(1, rBot));
          } else {
            addEdge(rootOf(c.id, '1'), rootOf(c.id, '2'), 1 / rTot);
          }
        } else if (c.kit === 'inductor') {
          // DC winding resistance ~1 ohm
          addEdge(rootOf(c.id, '1'), rootOf(c.id, '2'), 1);
        } else if (c.kit === 'sensor') {
          if (c.variant === 'thermistor-ntc' || c.variant === 'thermistor-ptc' || c.variant === 'ldr') {
            const rVal = sensorResistanceOhm(c);
            addEdge(rootOf(c.id, '1'), rootOf(c.id, '2'), 1 / rVal);
          } else if (c.variant === 'potentiometer') {
            const rTot = Math.max(10, c.props.resistance ?? 10000);
            const pct = Math.min(99, Math.max(1, c.props.positionPct ?? 50)) / 100;
            addEdge(rootOf(c.id, 'VCC'), rootOf(c.id, 'SIG'), 1 / Math.max(1, rTot * (1 - pct)));
            addEdge(rootOf(c.id, 'SIG'), rootOf(c.id, 'GND'), 1 / Math.max(1, rTot * pct));
          }
        }
      }
      accumDen.forEach((den, r) => {
        if (den > 0 && !fixedNodes.has(r)) {
          nodeV[r] = (accumNum.get(r) ?? 0) / den;
        }
      });
    }

    // 4. Primary active/passive sensors
    for (const c of project.components) {
      if (c.kit !== 'sensor') continue;
      const v = c.variant;
      if (v === 'thermistor-ntc' || v === 'thermistor-ptc' || v === 'ldr') {
        const rVal = sensorResistanceOhm(c);
        const v1 = getV(c.id, '1');
        const v2 = getV(c.id, '2');
        const dv = v1 !== undefined && v2 !== undefined ? Math.abs(v1 - v2) : 0;
        const ima = (dv / rVal) * 1000;
        analog[c.id] = {
          active: v1 !== undefined || v2 !== undefined,
          vIn: v1,
          vOut: v2,
          currentMa: ima,
          resistanceOhm: rVal,
          physicalText: v === 'ldr' ? `${c.props.lightLux ?? 500} lx` : `${c.props.tempC ?? 25} °C`,
          statusText: `${rVal >= 1000 ? `${(rVal / 1000).toFixed(2)} kΩ` : `${rVal} Ω`} · ${v === 'ldr' ? `${c.props.lightLux ?? 500} lx` : `${c.props.tempC ?? 25}°C`}`,
        };
      } else if (v === 'potentiometer') {
        const pct = c.props.positionPct ?? 50;
        const vcc = getV(c.id, 'VCC');
        const gnd = getV(c.id, 'GND') ?? 0;
        const vsig = vcc !== undefined ? gnd + ((vcc - gnd) * pct) / 100 : getV(c.id, 'SIG');
        if (vsig !== undefined) setV(c.id, 'SIG', vsig);
        analog[c.id] = {
          active: vcc !== undefined,
          vIn: vcc,
          vOut: vsig,
          resistanceOhm: c.props.resistance ?? 10000,
          physicalText: `${pct}%`,
          statusText: vsig !== undefined ? `${pct}% → ${vsig.toFixed(2)} V` : `${pct}%`,
        };
      } else if (v === 'lvdt') {
        const ex1 = getAc(c.id, 'EX+');
        const vex = ex1.v > 0 ? ex1.v : Math.abs((getV(c.id, 'EX+') ?? 0) - (getV(c.id, 'EX-') ?? 0));
        const disp = c.props.dispMm ?? 2.5;
        const sens = c.props.gain ?? 0.4; // V_out / (mm * V_ex) or V/mm
        const vDiff = vex > 0 ? disp * sens : 0;
        setV(c.id, 'SIG-', 0);
        setV(c.id, 'SIG+', vDiff);
        setAc(c.id, 'SIG+', Math.abs(vDiff), ex1.f || c.props.freqHz || 2500);
        analog[c.id] = {
          active: vex > 0.1,
          vIn: vex,
          vOut: vDiff,
          freqHz: ex1.f || c.props.freqHz || 2500,
          physicalText: `${disp >= 0 ? '+' : ''}${disp.toFixed(1)} mm`,
          statusText: vex > 0.1 ? `${disp.toFixed(1)} mm → ${vDiff.toFixed(2)} V` : 'EXCITATION OFF',
        };
      } else if (v === 'accelerometer') {
        const vcc = getV(c.id, 'VCC');
        const gnd = getV(c.id, 'GND') ?? 0;
        const g = c.props.accelG ?? 1.0;
        const powered = vcc !== undefined && vcc - gnd >= 1.8;
        const vout = powered ? gnd + (vcc! - gnd) * 0.5 + g * 0.3 : 0;
        if (powered) setV(c.id, 'SIG', vout);
        analog[c.id] = {
          active: powered,
          vIn: vcc,
          vOut: vout,
          physicalText: `${g.toFixed(2)} g`,
          statusText: powered ? `${g.toFixed(2)} g → ${vout.toFixed(2)} V` : 'UNPOWERED',
        };
      } else if (v === 'ph-electrode') {
        const ph = c.props.phVal ?? 7.0;
        const tempC = c.props.tempC ?? 25;
        const slope = 0.05916 * ((tempC + 273.15) / 298.15);
        const emfV = (7.0 - ph) * slope;
        const gnd = getV(c.id, 'GND') ?? 0;
        setV(c.id, 'SIG', gnd + emfV);
        analog[c.id] = {
          active: true,
          vOut: emfV,
          physicalText: `pH ${ph.toFixed(1)}`,
          statusText: `pH ${ph.toFixed(1)} → ${(emfV * 1000).toFixed(1)} mV`,
        };
      } else if (v === 'pmt') {
        const vcc = getV(c.id, 'VCC');
        const lux = c.props.lightLux ?? 20;
        const hv = c.props.hvV ?? 800;
        const powered = vcc !== undefined && Math.abs(vcc) >= 3;
        const vout = powered ? Math.min(10, (lux / 100) * (hv / 800) * 2.5) : 0;
        if (powered) setV(c.id, 'SIG', vout);
        analog[c.id] = {
          active: powered,
          vIn: vcc,
          vOut: vout,
          physicalText: `${lux} lx · ${hv} V`,
          statusText: powered ? `${lux} lx → ${vout.toFixed(2)} V` : 'HV BIAS OFF',
        };
      }
    }

    // 5. Resistors / Capacitors / Inductors / Diodes / Transistors readouts & coupling
    for (const c of project.components) {
      if (c.kit === 'resistor') {
        const rTot = Math.max(1, c.props.resistance ?? 1000);
        const v1 = getV(c.id, '1');
        const v2 = getV(c.id, '2');
        const vw = c.variant === 'potentiometer' || c.variant === 'trimmer' || c.variant === 'divider' ? getV(c.id, 'W') : undefined;
        const dv = v1 !== undefined && v2 !== undefined ? Math.abs(v1 - v2) : 0;
        const ima = (dv / rTot) * 1000;
        const pmw = dv * ima;
        const powerW = c.props.powerW ?? 0.25;
        analog[c.id] = {
          active: v1 !== undefined || v2 !== undefined,
          vIn: v1,
          vOut: vw ?? v2,
          currentMa: ima,
          powerMw: pmw,
          resistanceOhm: rTot,
          warning: pmw > powerW * 1000 ? 'Over-dissipation' : undefined,
          statusText: vw !== undefined
            ? `W=${vw.toFixed(2)} V (${c.props.positionPct ?? 50}%)`
            : `${rTot >= 1000 ? `${(rTot / 1000).toFixed(1)} kΩ` : `${rTot} Ω`} · ${ima.toFixed(2)} mA`,
        };
      } else if (c.kit === 'capacitor') {
        const cap = c.props.capUf ?? 0.1;
        const v1 = getV(c.id, '1');
        const v2 = getV(c.id, '2');
        const ac1 = getAc(c.id, '1');
        if (ac1.v > 0 && ac1.f > 0) setAc(c.id, '2', ac1.v, ac1.f);
        const dv = v1 !== undefined && v2 !== undefined ? v1 - v2 : 0;
        const pol = c.variant === 'electrolytic' || c.variant === 'tantalum';
        const revWarning = pol && dv < -0.5 ? 'Reverse polarity!' : undefined;
        const maxV = c.props.dcV ?? 50;
        const ovWarning = Math.abs(dv) > maxV ? `>${maxV}V rating` : revWarning;
        analog[c.id] = {
          active: Math.abs(dv) > 0.01 || ac1.v > 0,
          vIn: v1,
          vOut: v2,
          warning: ovWarning,
          statusText: `${cap >= 1 ? `${cap} µF` : `${Math.round(cap * 1000)} nF`} · ΔV=${Math.abs(dv).toFixed(2)}V`,
        };
      } else if (c.kit === 'inductor') {
        const lMh = c.props.indMh ?? 10;
        const ac1 = getAc(c.id, '1');
        const xl = 2 * Math.PI * (ac1.f || 50) * (lMh / 1000);
        if (ac1.v > 0) setAc(c.id, '2', ac1.v * (xl < 5000 ? 0.92 : 0.25), ac1.f);
        analog[c.id] = {
          active: getV(c.id, '1') !== undefined || ac1.v > 0,
          vIn: getV(c.id, '1'),
          vOut: getV(c.id, '2'),
          freqHz: ac1.f || undefined,
          statusText: `${lMh} mH · X_L=${xl.toFixed(1)} Ω`,
        };
      } else if (c.kit === 'diode') {
        const va = getV(c.id, 'A');
        const vk = getV(c.id, 'K');
        const rA = rootOf(c.id, 'A');
        const rK = rootOf(c.id, 'K');
        const closed = !!rA && !!rK && rA !== rK;
        const isLed = c.variant === 'led' || c.variant.startsWith('led-');
        const defVf =
          c.variant === 'clamping'
            ? 0.32
            : c.variant === 'led-blue'
              ? 3.1
              : c.variant === 'led-white'
                ? 3.2
                : c.variant === 'led-red' || c.variant === 'led-yellow'
                  ? 1.95
                  : isLed
                    ? 2.2
                    : c.variant === 'zener'
                      ? 5.1
                      : c.variant === 'tvs'
                        ? 15
                        : 0.68;
        const vz = c.props.zenerV ?? defVf;
        const acDv = closed ? closedAcDiff(c.id, 'A', 'K') : 0;
        let conducting = false;
        let clamped = false;
        let dvEff = 0;
        if (closed && va !== undefined && vk !== undefined) {
          const dv = va - vk;
          if (c.variant === 'zener') {
            if (dv >= 0.68) {
              conducting = true;
              dvEff = dv;
              if (!fixedNodes.has(rK)) setV(c.id, 'K', Math.max(vk, va - 0.68));
            } else if (vk - va >= vz) {
              clamped = true;
              dvEff = vk - va;
              if (!fixedNodes.has(rK)) {
                setV(c.id, 'K', va + vz);
                // A clamping zener holds its cathode node like a stiff voltage reference.
                fixedNodes.add(rK);
              }
            }
          } else if (c.variant === 'tvs') {
            if (Math.abs(dv) > vz) {
              clamped = true;
              dvEff = Math.abs(dv);
              if (!fixedNodes.has(rK)) setV(c.id, 'K', va > vk ? va - vz : va + vz);
            }
          } else if (dv >= vz) {
            conducting = true;
            dvEff = dv;
            if (!fixedNodes.has(rK)) setV(c.id, 'K', Math.max(vk, va - vz));
          }
        }
        // AC conduction on half-cycle when both sides form a closed AC/return path
        if (!conducting && !clamped && c.variant !== 'tvs' && c.variant !== 'zener' && acDv >= vz) {
          conducting = true;
          dvEff = acDv;
        }
        // Estimate branch current through series resistor if connected to A or K, else nominal 20 mA
        let currentMa = 0;
        if (conducting || clamped) {
          const seriesR = project.components.find(
            (rc) =>
              rc.kit === 'resistor' &&
              ([rootOf(rc.id, '1'), rootOf(rc.id, '2')].includes(rA) ||
                [rootOf(rc.id, '1'), rootOf(rc.id, '2')].includes(rK)),
          );
          const vfDrop = c.variant === 'zener' && clamped ? vz : c.variant === 'tvs' ? vz : vz;
          if (seriesR) {
            const rVal = Math.max(10, seriesR.props.resistance ?? 330);
            currentMa = Math.max(1, ((Math.max(0.5, dvEff - vfDrop)) / rVal) * 1000);
          } else {
            currentMa = Math.max(1, Math.min(50, (dvEff / Math.max(1, vz)) * 18));
          }
        }
        analog[c.id] = {
          active: conducting || clamped,
          vIn: va,
          vOut: getV(c.id, 'K'),
          currentMa,
          ledOn: isLed && conducting && currentMa > 0.2,
          statusText: clamped
            ? `CLAMP @ ${vz.toFixed(1)} V · ${currentMa.toFixed(1)} mA`
            : conducting
              ? (isLed ? `LED ON · ${currentMa.toFixed(1)} mA` : `FWD · ${currentMa.toFixed(1)} mA`)
              : closed
                ? 'BLOCKING · 0 mA'
                : 'OPEN CIRCUIT',
        };
      } else if (c.kit === 'transistor') {
        const vb = getV(c.id, 'BG');
        const vc = getV(c.id, 'CD');
        const ve = getV(c.id, 'ES') ?? 0;
        const vth = c.props.vth ?? 2.0;
        let on = false;
        let vOut = vc;
        if (vb !== undefined) {
          if (c.variant === 'npn') on = vb - ve >= 0.65;
          else if (c.variant === 'pnp') on = ve - vb >= 0.65;
          else if (c.variant === 'n-mosfet') on = vb - ve >= vth;
          else if (c.variant === 'p-mosfet') on = ve - vb >= vth;
          else on = vb - ve >= -vth; // JFET normally ON above pinch-off
        }
        if (on && rootOf(c.id, 'ES') && nodeV[rootOf(c.id, 'ES')] !== undefined) {
          vOut = ve + (c.variant === 'npn' || c.variant === 'pnp' ? 0.2 : 0.05);
          setV(c.id, 'CD', vOut);
        }
        analog[c.id] = {
          active: on,
          vIn: vb,
          vOut,
          statusText: on ? 'ACTIVE / ON' : 'CUTOFF / OFF',
        };
      }
    }

    // 6. Op-Amps, Filters, Conditioning Blocks
    for (const c of project.components) {
      if (c.kit === 'opamp') {
        const vp = getV(c.id, 'IN+') ?? 0;
        const vn = getV(c.id, 'IN-') ?? 0;
        const useRealRails = c.props.idealRails === false;
        const vRailHi = useRealRails ? (getV(c.id, 'V+') ?? 0) : (getV(c.id, 'V+') ?? c.props.dcV ?? 12);
        const vRailLo = useRealRails ? (getV(c.id, 'V-') ?? 0) : (getV(c.id, 'V-') ?? c.props.negV ?? -12);
        const gain = c.props.gain ?? 10;
        const acInP = getAc(c.id, 'IN+');
        const acInN = getAc(c.id, 'IN-');
        let rawOut = 0;
        let outAc = 0;
        const fIn = Math.max(acInP.f, acInN.f);
        if (c.variant === 'inverting') {
          rawOut = -gain * vn + vp;
          outAc = acInN.v * gain;
        } else if (c.variant === 'non-inverting') {
          rawOut = gain * vp;
          outAc = acInP.v * gain;
        } else if (c.variant === 'differential' || c.variant === 'inamp') {
          rawOut = gain * (vp - vn);
          outAc = Math.abs(acInP.v - acInN.v) * gain;
        } else if (c.variant === 'charge-amp') {
          rawOut = -gain * vn;
          outAc = acInN.v * gain;
        } else if (c.variant === 'integrator') {
          const fc = Math.max(1, c.props.fcHz ?? 100);
          rawOut = -gain * vn * (fc / Math.max(10, fIn || fc));
          outAc = acInN.v * gain * (fc / Math.max(10, fIn || fc));
        } else if (c.variant === 'differentiator') {
          const fc = Math.max(1, c.props.fcHz ?? 100);
          rawOut = -gain * vn * ((fIn || fc) / fc);
          outAc = acInN.v * gain * ((fIn || fc) / fc);
        } else if (c.variant === 'comparator') {
          rawOut = vp >= vn ? vRailHi : vRailLo;
        } else if (c.variant === 'schmitt') {
          const hys = c.props.vth ?? 2.0;
          rawOut = vp >= vn + hys * 0.25 ? vRailHi : vp <= vn - hys * 0.25 ? vRailLo : vRailHi;
        }
        const powered = vRailHi > vRailLo + 0.5;
        const sat = powered ? Math.max(vRailLo, Math.min(vRailHi, rawOut)) : 0;
        const clipped = powered && (rawOut > vRailHi || rawOut < vRailLo);
        if (powered) {
          setV(c.id, 'OUT', sat);
          if (outAc > 0 && fIn > 0) setAc(c.id, 'OUT', Math.min(Math.abs(vRailHi - vRailLo) * 0.35, outAc), fIn);
        }
        analog[c.id] = {
          active: powered,
          vIn: c.variant === 'inverting' ? vn : vp - vn,
          vOut: sat,
          freqHz: fIn || undefined,
          warning: !powered ? 'Rails unpowered' : clipped ? 'Rail saturated' : undefined,
          statusText: powered ? `Vout = ${sat >= 0 ? '+' : ''}${sat.toFixed(2)} V` : 'NO RAIL POWER',
        };
      } else if (c.kit === 'filter_block') {
        const vin = getV(c.id, 'IN');
        const acIn = getAc(c.id, 'IN');
        const f = acIn.f || 1000;
        const fc = Math.max(0.5, c.props.fcHz ?? 1000);
        const q = Math.max(0.2, c.props.qFactor ?? 0.707);
        const u = f / fc;
        let mag = 1;
        if (c.variant === 'low-pass' || c.variant === 'sallen-key' || c.variant === 'power-filter') {
          mag = 1 / Math.hypot(1 - u * u, u / q);
        } else if (c.variant === 'high-pass') {
          mag = (u * u) / Math.hypot(1 - u * u, u / q);
        } else if (c.variant === 'band-pass' || c.variant === 'state-variable') {
          mag = (u / q) / Math.hypot(1 - u * u, u / q);
        } else if (c.variant === 'band-stop') {
          mag = Math.abs(1 - u * u) / Math.hypot(1 - u * u, u / q);
        }
        const dcMag = c.variant === 'high-pass' || c.variant === 'band-pass' ? 0 : 1;
        const vout = vin !== undefined ? vin * dcMag : 0;
        const acOut = acIn.v * mag;
        if (vin !== undefined) setV(c.id, 'OUT', vout);
        if (acOut > 0) setAc(c.id, 'OUT', acOut, f);
        const gainDb = 20 * Math.log10(Math.max(1e-4, mag));
        analog[c.id] = {
          active: vin !== undefined || acIn.v > 0,
          vIn: acIn.v > 0 ? acIn.v : vin,
          vOut: acIn.v > 0 ? acOut : vout,
          freqHz: f,
          gainDb,
          statusText: `fc=${fc >= 1000 ? `${(fc / 1000).toFixed(1)}kHz` : `${fc}Hz`} · ${gainDb.toFixed(1)} dB`,
        };
      } else if (c.kit === 'cond_block') {
        const gain = c.props.gain ?? 1;
        if (c.variant === 'oscillator') {
          const vcc = getV(c.id, 'VCC') ?? c.props.dcV ?? 12;
          const f = c.props.freqHz ?? 1000;
          const vpp = Math.min(vcc, c.props.vpp ?? 10);
          const vrms = vpp / (2 * Math.SQRT2);
          setV(c.id, 'OUT', 0);
          setAc(c.id, 'OUT', vrms, f);
          analog[c.id] = {
            active: vcc >= 3,
            vIn: vcc,
            vOut: vrms,
            freqHz: f,
            statusText: `${vpp.toFixed(1)} Vpp @ ${f >= 1000 ? `${(f / 1000).toFixed(2)} kHz` : `${f} Hz`}`,
          };
        } else if (c.variant === 'mux') {
          const ch = Math.max(0, Math.min(3, Math.round(c.props.muxCh ?? 0)));
          const termName = `IN${ch}`;
          const vin = getV(c.id, termName) ?? 0;
          const acIn = getAc(c.id, termName);
          setV(c.id, 'OUT', vin);
          if (acIn.v > 0) setAc(c.id, 'OUT', acIn.v, acIn.f);
          analog[c.id] = {
            active: true,
            vIn: vin,
            vOut: vin,
            statusText: `CH${ch} → ${vin.toFixed(2)} V`,
          };
        } else if (c.variant === 'sample-hold') {
          const vin = getV(c.id, 'IN');
          const held = !!c.props.holdMode;
          const vout = held ? (c.props.holdV ?? vin ?? 0) : (vin ?? 0);
          if (vin !== undefined || held) setV(c.id, 'OUT', vout);
          analog[c.id] = {
            active: vin !== undefined || held,
            vIn: vin,
            vOut: vout,
            statusText: `${held ? 'HOLD' : 'TRACK'} · ${vout.toFixed(2)} V`,
          };
        } else if (c.variant === 'isolator' || c.variant === 'demodulator' || c.variant === 'ov-oc-guard') {
          const vp = getV(c.id, 'IN+') ?? 0;
          const vn = getV(c.id, 'IN-') ?? 0;
          const diff = vp - vn;
          const acIn = getAc(c.id, 'IN+');
          let vout = diff * gain;
          let tripped = false;
          if (c.variant === 'demodulator') {
            const phRad = ((c.props.phaseDeg ?? 0) * Math.PI) / 180;
            vout = (acIn.v > 0 ? acIn.v : diff) * gain * Math.cos(phRad);
          } else if (c.variant === 'ov-oc-guard') {
            const limitV = c.props.regV ?? 24;
            tripped = Math.abs(diff) > limitV * 1.15;
            vout = tripped ? 0 : diff;
          }
          setV(c.id, 'OUT-', 0);
          setV(c.id, 'OUT+', vout);
          analog[c.id] = {
            active: Math.abs(diff) > 0.001 || acIn.v > 0,
            vIn: diff,
            vOut: vout,
            relayTripped: tripped,
            warning: tripped ? 'OV TRIPPED' : undefined,
            statusText: tripped ? 'TRIPPED · ISOLATED' : `OUT = ${vout.toFixed(2)} V`,
          };
        } else if (c.variant === 'i2v') {
          const vin = getV(c.id, 'IN') ?? 0;
          const gnd = getV(c.id, 'GND') ?? 0;
          const ima = Math.max(0, ((vin - gnd) / 250) * 1000);
          const vout = Math.min(10, (ima / 1000) * (c.props.gain ?? 250));
          setV(c.id, 'OUT', vout);
          analog[c.id] = {
            active: vin > gnd,
            vIn: vin,
            vOut: vout,
            currentMa: ima,
            statusText: `${ima.toFixed(1)} mA → ${vout.toFixed(2)} V`,
          };
        } else if (c.variant === 'v2i') {
          const vin = getV(c.id, 'IN') ?? 0;
          const gnd = getV(c.id, 'GND') ?? 0;
          const span = Math.max(1, c.props.gain ?? 10);
          const frac = Math.max(0, Math.min(1, (vin - gnd) / span));
          const ima = 4 + frac * 16;
          setV(c.id, 'OUT', ima);
          analog[c.id] = {
            active: vin >= gnd,
            vIn: vin,
            vOut: ima,
            currentMa: ima,
            statusText: `${(vin - gnd).toFixed(2)} V → ${ima.toFixed(2)} mA`,
          };
        }
      }
    }

    // 7. Measurement & DAQ blocks (ADC, DAC, MCU, DAQ, SCADA, Digital Readout, Analog Meter)
    for (const c of project.components) {
      if (c.kit !== 'daq_block') continue;
      if (c.variant === 'digital-display' || c.variant === 'analog-meter') {
        const vp = getV(c.id, 'IN+') ?? 0;
        const vn = getV(c.id, 'IN-') ?? 0;
        const ac = getAc(c.id, 'IN+');
        const diff = ac.v > 0 && Math.abs(vp - vn) < 0.05 ? ac.v : vp - vn;
        analog[c.id] = {
          active: getV(c.id, 'IN+') !== undefined || ac.v > 0,
          vIn: diff,
          vOut: diff,
          statusText: `${diff >= 0 ? '+' : ''}${diff.toFixed(2)} V`,
        };
      } else if (c.variant === 'adc') {
        const bits = c.props.bits ?? 12;
        const vref = Math.max(0.5, c.props.vref ?? 5);
        const vin = getV(c.id, 'IN') ?? 0;
        const gnd = getV(c.id, 'GND') ?? 0;
        const maxCode = (1 << bits) - 1;
        const code = Math.max(0, Math.min(maxCode, Math.round(((vin - gnd) / vref) * maxCode)));
        const codeHex = `0x${code.toString(16).toUpperCase().padStart(Math.ceil(bits / 4), '0')}`;
        setV(c.id, 'OUT', vin - gnd);
        analog[c.id] = {
          active: getV(c.id, 'IN') !== undefined,
          vIn: vin - gnd,
          vOut: vin - gnd,
          code,
          codeHex,
          statusText: `${bits}b · ${codeHex} (${code})`,
        };
      } else if (c.variant === 'dac') {
        const bits = c.props.bits ?? 12;
        const vref = Math.max(0.5, c.props.vref ?? 5);
        const maxCode = (1 << bits) - 1;
        const code = Math.max(0, Math.min(maxCode, c.props.dacCode ?? Math.round(maxCode / 2)));
        const vout = (code / maxCode) * vref;
        setV(c.id, 'OUT', vout);
        analog[c.id] = {
          active: true,
          vOut: vout,
          code,
          codeHex: `0x${code.toString(16).toUpperCase()}`,
          statusText: `Code ${code} → ${vout.toFixed(3)} V`,
        };
      } else {
        const vin = getV(c.id, 'IN') ?? 0;
        const gnd = getV(c.id, 'GND') ?? 0;
        const vref = Math.max(0.5, c.props.vref ?? 5);
        const bits = c.props.bits ?? 12;
        const maxCode = (1 << bits) - 1;
        const val = vin - gnd;
        const code = Math.max(0, Math.min(maxCode, Math.round((val / vref) * maxCode)));
        const gain = c.props.gain ?? 1;
        const vout = Math.max(0, Math.min(vref, val * gain));
        setV(c.id, 'OUT', vout);
        const alarm = c.variant === 'scada' && Math.abs(val) > vref * 0.9;
        analog[c.id] = {
          active: getV(c.id, 'IN') !== undefined,
          vIn: val,
          vOut: vout,
          code,
          relayTripped: alarm,
          warning: alarm ? 'HIGH ALARM' : undefined,
          statusText: c.variant === 'scada'
            ? (alarm ? 'ALARM · TELEMETRY' : `TX ${val.toFixed(2)} V · OK`)
            : `IN ${val.toFixed(2)}V → OUT ${vout.toFixed(2)}V`,
        };
      }
    }

    // 8. DC Machine Parts & Complete DC Machines
    for (const c of project.components) {
      if (c.kit === 'dc_part') {
        if (c.variant === 'rotating-rectifier') {
          const ac1 = getAc(c.id, 'AC1');
          const ac2 = getAc(c.id, 'AC2');
          const vac = Math.max(ac1.v, ac2.v, Math.abs((getV(c.id, 'AC1') ?? 0) - (getV(c.id, 'AC2') ?? 0)));
          const vdc = Math.max(0, vac * Math.SQRT2 - 1.4);
          setV(c.id, 'F-', 0);
          if (vac > 1) setV(c.id, 'F+', vdc);
          analog[c.id] = {
            active: vac > 1,
            vIn: vac,
            vOut: vdc,
            statusText: vac > 1 ? `EXC +${vdc.toFixed(1)} Vdc` : 'STANDBY',
          };
        } else if (c.variant === 'terminal-box') {
          const va1 = getV(c.id, 'A1');
          const vf1 = getV(c.id, 'F1');
          analog[c.id] = {
            active: va1 !== undefined || vf1 !== undefined,
            vIn: va1,
            vOut: vf1,
            statusText: va1 !== undefined ? `Va=${va1.toFixed(0)}V · Vf=${(vf1 ?? 0).toFixed(0)}V` : 'A1/A2 · F1/F2',
          };
        } else {
          const isField = c.variant === 'field-winding' || c.variant === 'field-pole';
          const isInter = c.variant === 'auxiliary-pole';
          const isArm = c.variant === 'armature-winding' || c.variant === 'armature-core' || c.variant === 'commutator' || c.variant === 'brushes';
          const lTerm = isField ? 'F1' : isInter ? 'B1' : isArm ? 'A1' : 'M1';
          const rTerm = isField ? 'F2' : isInter ? 'B2' : isArm ? 'A2' : 'M2';
          const v1 = getV(c.id, lTerm);
          const v2 = getV(c.id, rTerm);
          const dv = v1 !== undefined && v2 !== undefined ? v1 - v2 : 0;
          const rOhm = isField ? (c.props.rfOhm ?? 180) : isInter ? (c.props.resistance ?? 0.35) : (c.props.raOhm ?? 1.2);
          const ima = (Math.abs(dv) / Math.max(0.1, rOhm)) * 1000;
          analog[c.id] = {
            active: Math.abs(dv) > 0.2,
            vIn: v1,
            vOut: v2,
            currentMa: ima,
            resistanceOhm: rOhm,
            rpm: Math.abs(dv) > 1 && (c.variant === 'shaft' || c.variant === 'commutator' || c.variant === 'armature-core' || c.variant === 'bearings')
              ? Math.min(c.props.ratedRpm ?? 1500, Math.round((Math.abs(dv) / 220) * (c.props.ratedRpm ?? 1500)))
              : 0,
            statusText: Math.abs(dv) > 0.2 ? `${dv.toFixed(1)} V · ${(ima / 1000).toFixed(2)} A` : `${rOhm} Ω`,
          };
        }
      } else if (c.kit === 'dc_machine') {
        const va1 = getV(c.id, 'A1');
        const va2 = getV(c.id, 'A2');
        const vf1 = getV(c.id, 'F1');
        const vf2 = getV(c.id, 'F2');
        const va = va1 !== undefined && va2 !== undefined ? va1 - va2 : 0;
        const vf = vf1 !== undefined && vf2 !== undefined ? vf1 - vf2 : 0;
        const ratedV = c.props.dcV ?? 220;
        const ratedRpm = c.props.ratedRpm ?? 1500;
        const ra = Math.max(0.1, c.props.raOhm ?? 1.2);
        const rf = Math.max(0.2, c.props.rfOhm ?? 180);

        const isSeries = c.variant === 'series';
        const hasArm = Math.abs(va) > 2;
        const hasField = isSeries ? Math.abs(vf) > 0.5 || hasArm : Math.abs(vf) > 2;

        let rpm = 0;
        let dir: 1 | -1 | 0 = 0;
        let ia = 0;
        let torqueNm = 0;
        let warning: string | undefined;

        if (hasArm && hasField) {
          const fluxRatio = isSeries ? Math.min(1.4, Math.max(0.35, Math.abs(va) / ratedV)) : Math.min(1.3, Math.max(0.25, Math.abs(vf) / ratedV));
          dir = Math.sign(va) * (isSeries ? 1 : Math.sign(vf) || 1) as 1 | -1;
          rpm = Math.min(ratedRpm * 2.2, Math.round((Math.abs(va) / ratedV) * (ratedRpm / fluxRatio)));
          const eb = Math.abs(va) * 0.88;
          ia = (Math.abs(va) - eb) / ra;
          torqueNm = Math.round(((ia * 9.55 * eb) / Math.max(100, rpm)) * 10) / 10;
        } else if (hasArm && !hasField) {
          warning = 'FIELD LOSS · NO EXCITATION';
        }

        const running = rpm > 10;
        analog[c.id] = {
          active: running,
          vIn: va,
          vOut: vf,
          currentMa: ia * 1000,
          rpm,
          dir,
          torqueNm,
          warning,
          statusText: warning
            ? warning
            : running
              ? `${rpm} RPM ${dir > 0 ? 'CW' : 'CCW'} · ${ia.toFixed(1)} A`
              : `STANDBY · Ra=${ra}Ω Rf=${rf}Ω`,
        };
      }
    }
    // 9. Electronic Special ICs (555, Delay Timer, Optocoupler, RGB LED, Crystal, Varistor, Wattmeter) & Switches/Loads
    for (const c of project.components) {
      if (c.kit === 'el_comp') {
        if (c.variant === 'rgb-led') {
          const vk = getV(c.id, 'COM');
          const rCom = rootOf(c.id, 'COM');
          const chLit = (term: 'R' | 'G' | 'B', vf: number) => {
            const vCh = getV(c.id, term);
            const rCh = rootOf(c.id, term);
            if (!rCom || !rCh || rCom === rCh || vk === undefined || vCh === undefined) return false;
            return vCh - vk >= vf;
          };
          const vr = chLit('R', 1.8);
          const vg = chLit('G', 2.0);
          const vb = chLit('B', 2.6);
          const lit = [vr ? 'R' : '', vg ? 'G' : '', vb ? 'B' : ''].filter(Boolean).join('+');
          const currentMa = (vr ? 15 : 0) + (vg ? 15 : 0) + (vb ? 15 : 0);
          analog[c.id] = {
            active: vr || vg || vb,
            ledOn: vr || vg || vb,
            currentMa,
            physicalText: lit || 'OFF',
            vIn: Math.max(getV(c.id, 'R') ?? 0, getV(c.id, 'G') ?? 0, getV(c.id, 'B') ?? 0),
            statusText: lit ? `RGB · ${lit} (${currentMa} mA)` : 'OFF',
          };
        } else if (c.variant === 'varistor') {
          const v1 = getV(c.id, '1');
          const v2 = getV(c.id, '2');
          const vc = c.props.zenerV ?? 275;
          const dv = v1 !== undefined && v2 !== undefined ? Math.abs(v1 - v2) : 0;
          const clamped = dv > vc;
          if (clamped && v1 !== undefined && v2 !== undefined) {
            setV(c.id, '1', v1 > v2 ? v2 + vc : v2 - vc);
          }
          analog[c.id] = {
            active: clamped || dv > 1,
            vIn: dv,
            vOut: Math.min(dv, vc),
            warning: clamped ? `CLAMP @ ${vc}V` : undefined,
            statusText: clamped ? `SURGE CLAMPED (${vc}V)` : `MOV ${vc}V · OK`,
          };
        } else if (c.variant === 'crystal') {
          const f = c.props.freqHz ?? 16000000;
          const v1 = getV(c.id, '1') ?? 0;
          setAc(c.id, '2', Math.max(1.5, Math.abs(v1) * 0.4), f);
          analog[c.id] = {
            active: getV(c.id, '1') !== undefined || getV(c.id, '2') !== undefined,
            freqHz: f,
            statusText: f >= 1e6 ? `${(f / 1e6).toFixed(2)} MHz XTAL` : `${(f / 1000).toFixed(1)} kHz XTAL`,
          };
        } else if (c.variant === 'optocoupler') {
          const va = getV(c.id, 'A');
          const vk = getV(c.id, 'K');
          const rA = rootOf(c.id, 'A');
          const rK = rootOf(c.id, 'K');
          const closedIn = !!rA && !!rK && rA !== rK && va !== undefined && vk !== undefined;
          const ledOn = closedIn && va - vk >= 1.1;
          const vc = getV(c.id, 'C');
          if (ledOn && vc !== undefined && !fixedNodes.has(rootOf(c.id, 'E'))) setV(c.id, 'E', Math.max(0, vc - 0.15));
          analog[c.id] = {
            active: ledOn,
            ledOn,
            currentMa: ledOn ? Math.max(1, ((va! - vk! - 1.1) / 100) * 1000) : 0,
            vIn: closedIn ? va! - vk! : 0,
            vOut: getV(c.id, 'E'),
            statusText: ledOn ? 'COUPLED · ON' : closedIn ? 'ISOLATED · OFF' : 'OPEN INPUT',
          };
        } else if (c.variant === 'ic-555') {
          const vcc = getV(c.id, 'VCC') ?? c.props.dcV ?? 5;
          const gnd = getV(c.id, 'GND') ?? 0;
          const vtrig = getV(c.id, 'TRIG');
          const vthrs = getV(c.id, 'THRS');
          const powered = vcc - gnd >= 3.0;
          const freq = Math.max(0.2, c.props.freqHz ?? 2);
          const duty = Math.min(95, Math.max(5, c.props.dutyPct ?? 50)) / 100;
          let hi = false;
          if (powered) {
            if (vtrig !== undefined && vtrig < vcc / 3) hi = true;
            else if (vthrs !== undefined && vthrs > (vcc * 2) / 3) hi = false;
            else hi = ((clockSec * freq) % 1) < duty;
            const vout = hi ? Math.max(0, vcc - 0.8) : gnd;
            setV(c.id, 'OUT', vout);
            setAc(c.id, 'OUT', vcc * 0.5, freq);
            const rOut = rootOf(c.id, 'OUT');
            if (rOut) nodeWave[rOut] = 'square';
          }
          analog[c.id] = {
            active: powered && hi,
            vIn: vcc,
            vOut: powered ? (hi ? vcc - 0.8 : gnd) : 0,
            freqHz: freq,
            statusText: powered ? `555 ${freq} Hz · ${hi ? 'HIGH' : 'LOW'}` : 'NO VCC',
          };
        } else if (c.variant === 'timer-delay') {
          const vin = getV(c.id, 'IN') ?? 0;
          const gnd = getV(c.id, 'GND') ?? 0;
          const delayS = c.props.delayS ?? 2.0;
          const triggered = vin - gnd >= 2.2;
          const vout = triggered ? vin : 0;
          if (triggered) setV(c.id, 'OUT', vout);
          analog[c.id] = {
            active: triggered,
            vIn: vin,
            vOut: vout,
            statusText: triggered ? `OUT ON (${delayS.toFixed(1)}s)` : `WAIT (${delayS.toFixed(1)}s)`,
          };
        } else if (c.variant === 'wattmeter') {
          const vp = getV(c.id, 'V+') ?? 0;
          const vn = getV(c.id, 'V-') ?? 0;
          const vDiff = Math.abs(vp - vn) || Math.max(getAc(c.id, 'V+').v, getAc(c.id, 'V-').v);
          const vi1 = getV(c.id, 'I+');
          const vi2 = getV(c.id, 'I-');
          const active = vDiff > 0.1 && (vi1 !== undefined || vi2 !== undefined);
          const iA = active ? Math.max(0.05, vDiff / 48) : 0;
          const watts = vDiff * iA;
          analog[c.id] = {
            active,
            vIn: vDiff,
            vOut: watts,
            powerMw: watts * 1000,
            statusText: active ? `${watts.toFixed(2)} W · ${vDiff.toFixed(1)} V` : '0.00 W',
          };
        }
      } else if (c.kit === 'el_switch') {
        if (c.variant === 'el-relay') {
          const va1 = getV(c.id, 'A1');
          const va2 = getV(c.id, 'A2');
          const r1 = rootOf(c.id, 'A1');
          const r2 = rootOf(c.id, 'A2');
          const dcDv = !!r1 && !!r2 && r1 !== r2 && va1 !== undefined && va2 !== undefined ? Math.abs(va1 - va2) : 0;
          const acCoil = closedAcDiff(c.id, 'A1', 'A2');
          const coilV = c.props.coilV ?? 12;
          const dv = Math.max(dcDv, acCoil);
          const energized = dv >= Math.max(3, coilV * 0.65);
          const vc = getV(c.id, 'COM');
          if (vc !== undefined && !fixedNodes.has(rootOf(c.id, energized ? 'NO' : 'NC'))) {
            setV(c.id, energized ? 'NO' : 'NC', vc);
          }
          analog[c.id] = {
            active: energized,
            currentMa: energized ? (dv / 185) * 1000 : 0,
            vIn: dv,
            vOut: vc,
            statusText: energized ? `COIL ON (${coilV}V)` : `IDLE (${coilV}V)`,
          };
        } else if (c.variant === 'bulb') {
          const v1 = getV(c.id, 'X1');
          const v2 = getV(c.id, 'X2');
          const r1 = rootOf(c.id, 'X1');
          const r2 = rootOf(c.id, 'X2');
          const dcDv = !!r1 && !!r2 && r1 !== r2 && v1 !== undefined && v2 !== undefined ? Math.abs(v1 - v2) : 0;
          const acDv = closedAcDiff(c.id, 'X1', 'X2');
          const dv = Math.max(dcDv, acDv);
          const lit = dv >= 2.2;
          const rBulb = Math.max(4, c.props.resistance ?? 48);
          const currentMa = lit ? (dv / rBulb) * 1000 : 0;
          analog[c.id] = {
            active: lit,
            ledOn: lit,
            currentMa,
            vIn: dv,
            powerMw: lit ? ((dv * dv) / rBulb) * 1000 : 0,
            statusText: lit ? `LIT · ${dv.toFixed(1)} V · ${currentMa >= 1000 ? `${(currentMa / 1000).toFixed(2)} A` : `${currentMa.toFixed(0)} mA`}` : 'OFF',
          };
        } else if (c.variant === 'buzzer') {
          const vp = getV(c.id, '+');
          const vm = getV(c.id, '-');
          const r1 = rootOf(c.id, '+');
          const r2 = rootOf(c.id, '-');
          const dcDv = !!r1 && !!r2 && r1 !== r2 && vp !== undefined && vm !== undefined ? vp - vm : 0;
          const acDv = closedAcDiff(c.id, '+', '-');
          const dv = Math.max(dcDv, acDv);
          const sounding = dv >= 2.5;
          const currentMa = sounding ? (dv / 32) * 1000 : 0;
          analog[c.id] = {
            active: sounding,
            currentMa,
            vIn: dv,
            freqHz: c.props.freqHz ?? 2400,
            statusText: sounding ? `BUZZ ${(c.props.freqHz ?? 2400)} Hz` : 'SILENT',
          };
        } else if (c.variant === 'dpdt-switch') {
          const pos = (c.props.dpdtPos ?? 0) === 1 || !!runtime.pressed[c.id];
          const c1 = getV(c.id, 'COM1');
          const c2 = getV(c.id, 'COM2');
          if (c1 !== undefined) setV(c.id, pos ? 'NO1' : 'NC1', c1);
          if (c2 !== undefined) setV(c.id, pos ? 'NO2' : 'NC2', c2);
          analog[c.id] = {
            active: pos,
            statusText: pos ? 'POS B · NO1/NO2' : 'POS A · NC1/NC2',
          };
        } else if (c.variant === 'el-fuse') {
          const blown = !!runtime.fusesBlown[c.id];
          const v1 = getV(c.id, '1');
          const v2 = getV(c.id, '2');
          if (!blown) {
            if (v1 !== undefined && v2 === undefined) setV(c.id, '2', v1);
            else if (v2 !== undefined && v1 === undefined) setV(c.id, '1', v2);
          }
          analog[c.id] = {
            active: !blown && (v1 !== undefined || v2 !== undefined),
            warning: blown ? 'BLOWN' : undefined,
            statusText: blown ? 'BLOWN' : `${c.props.ratedA ?? 1.5} A OK`,
          };
        } else {
          // el-switch, el-pushbutton
          const closed = c.variant === 'el-switch' ? !!(c.props.switchClosed || runtime.pressed[c.id]) : !!runtime.pressed[c.id];
          const v1 = getV(c.id, '1');
          const v2 = getV(c.id, '2');
          if (closed) {
            if (v1 !== undefined && v2 === undefined) setV(c.id, '2', v1);
            else if (v2 !== undefined && v1 === undefined) setV(c.id, '1', v2);
          }
          analog[c.id] = {
            active: closed,
            vIn: v1,
            vOut: closed ? (v1 ?? v2) : 0,
            statusText: closed ? 'CLOSED' : 'OPEN',
          };
        }
      }
    }
  }

  return { nodeV, nodeAcV, nodeFreq, nodeWave, analog };
}

import type { WBProject, WBRuntime, WBSolved } from './model';
import { ALL_EXTRA_KITS } from './electronicsData';

export type DrcSeverity = 'error' | 'warning' | 'info';

export interface DrcIssue {
  id: string;
  severity: DrcSeverity;
  rule: string;
  message: string;
  compId?: string;
}

const labelOf = (p: WBProject, id: string) => {
  const c = p.components.find((x) => x.id === id);
  return c ? c.label.split(/[·\s]/)[0] || c.label : id;
};

/** Design Rule Check — catches the mistakes a panel builder or electrician would look for. */
export function runDrc(project: WBProject, solved: WBSolved, runtime: WBRuntime): DrcIssue[] {
  const issues: DrcIssue[] = [];
  const comps = project.components;
  const wires = project.wires;
  const supply = comps.find((c) => c.kit === 'supply');
  const dcSupply = comps.find(
    (c) =>
      c.kit === 'dc_supply' ||
      c.kit === 'sig_source' ||
      (c.kit === 'digital_io' && c.variant !== 'logic-out' && c.variant !== 'freq-meter'),
  );
  const motors = comps.filter((c) => c.kit === 'motor');
  const dcMachines = comps.filter((c) => c.kit === 'dc_machine');
  const contactors = comps.filter((c) => c.kit === 'contactor');
  const overloads = comps.filter((c) => c.kit === 'overload');
  const mcbs = comps.filter((c) => c.kit === 'mcb');
  const fuses = comps.filter((c) => c.kit === 'fuse' || (c.kit === 'el_switch' && c.variant === 'el-fuse'));
  const hasElectronics = comps.some((c) => ALL_EXTRA_KITS.includes(c.kit));
  const has1PhSupply = supply?.variant === '230V-1P' || supply?.variant === '120V-1P';
  const hasAcStarter = motors.length > 0 || contactors.length > 0 || mcbs.length > 0 || (!hasElectronics && !has1PhSupply && comps.length > 0);
  const hasWire = (id: string) => wires.some((w) => w.from.comp === id || w.to.comp === id);

  if (comps.length === 0) {
    return [{ id: 'empty', severity: 'info', rule: 'DRC-000', message: 'Sheet is empty. Add a supply, protection, contactor, sensor, or electronic block to start.' }];
  }

  if (hasAcStarter && !supply && !dcSupply) {
    issues.push({ id: 'no-supply', severity: 'error', rule: 'DRC-001', message: 'No supply on the sheet. Add a 415 V 3-phase or 230 V 1-phase supply block.' });
  } else if (hasElectronics && !supply && !dcSupply) {
    issues.push({ id: 'no-dc-supply', severity: 'warning', rule: 'DRC-001', message: 'No DC, AC, or logic source on the sheet. Add a source or signal generator.' });
  }

  if (hasAcStarter && !mcbs.length && !fuses.length) {
    issues.push({ id: 'no-protection', severity: 'error', rule: 'DRC-002', message: 'No short-circuit protection. Add an MCB or fuse on the incoming supply.' });
  } else if (hasAcStarter && !mcbs.length && !hasElectronics) {
    issues.push({ id: 'no-mcb', severity: 'warning', rule: 'DRC-002', message: 'No MCB installed. A fuse alone may not protect the motor feeder and control circuit.' });
  }

  for (const dm of dcMachines) {
    if (!hasWire(dm.id)) {
      issues.push({ id: `dcm-unwired-${dm.id}`, severity: 'error', rule: 'DRC-017', message: `${labelOf(project, dm.id)} has no connections. Wire armature A1/A2 and field F1/F2.`, compId: dm.id });
    } else if (dm.variant !== 'series') {
      const fWired = wires.some((w) => (w.from.comp === dm.id && (w.from.term === 'F1' || w.from.term === 'F2')) || (w.to.comp === dm.id && (w.to.term === 'F1' || w.to.term === 'F2')));
      if (!fWired) {
        issues.push({ id: `dcm-field-${dm.id}`, severity: 'warning', rule: 'DRC-018', message: `${labelOf(project, dm.id)} field F1–F2 is unwired. Loss of shunt field causes overspeed hazard.`, compId: dm.id });
      }
    }
  }

  for (const m of motors) {
    const fla = m.props.fla ?? m.props.ratedA ?? 6.8;
    if (!hasWire(m.id)) {
      issues.push({ id: `motor-unwired-${m.id}`, severity: 'error', rule: 'DRC-010', message: `${labelOf(project, m.id)} has no wires. Connect U1/V1/W1 and PE.`, compId: m.id });
    }
    if (!overloads.length) {
      issues.push({ id: `no-overload-${m.id}`, severity: 'error', rule: 'DRC-011', message: `${labelOf(project, m.id)} has no thermal overload protection. Add an overload relay to the feeder.`, compId: m.id });
    } else {
      const hasValidOl = overloads.some((o) => {
        const max = o.props.overloadMax ?? 8;
        return max >= fla * 0.95;
      });
      if (!hasValidOl) {
        issues.push({ id: `overload-range-${m.id}`, severity: 'error', rule: 'DRC-012', message: `Overload range is too low for ${labelOf(project, m.id)} (${fla.toFixed(1)} A FLA). Choose a higher range.`, compId: m.id });
      }
    }
    if (contactors.length && !contactors.some((c) => (c.props.ratedA ?? 12) >= fla * 0.95)) {
      issues.push({ id: `contactor-rating-${m.id}`, severity: 'warning', rule: 'DRC-013', message: `No contactor frame is rated for ${fla.toFixed(1)} A FLA of ${labelOf(project, m.id)}. Check AC-3 rating.`, compId: m.id });
    }
    const peWire = wires.some((w) => (w.from.comp === m.id && w.from.term === 'PE') || (w.to.comp === m.id && w.to.term === 'PE'));
    if (!peWire) {
      issues.push({ id: `pe-${m.id}`, severity: 'warning', rule: 'DRC-014', message: `${labelOf(project, m.id)} protective earth (PE) is not wired. Connect the green/yellow earth conductor.`, compId: m.id });
    }
  }

  for (const o of overloads) {
    const max = o.props.overloadMax ?? 8;
    const set = o.props.overloadSet ?? max;
    const motor = motors[0];
    if (motor) {
      const fla = motor.props.fla ?? motor.props.ratedA ?? 6.8;
      if (set > fla * 1.3) {
        issues.push({ id: `ol-high-${o.id}`, severity: 'warning', rule: 'DRC-015', message: `${labelOf(project, o.id)} dial is set to ${set.toFixed(1)} A, above motor FLA ${fla.toFixed(1)} A. The winding may overheat before the trip.`, compId: o.id });
      }
    }
    if (set > max + 0.01) {
      issues.push({ id: `ol-invalid-${o.id}`, severity: 'error', rule: 'DRC-016', message: `${labelOf(project, o.id)} dial setting is outside its thermal range.`, compId: o.id });
    }
  }

  for (const c of contactors) {
    if (!hasWire(c.id)) {
      issues.push({ id: `contactor-unwired-${c.id}`, severity: 'warning', rule: 'DRC-020', message: `${labelOf(project, c.id)} is not connected to any wire.`, compId: c.id });
      continue;
    }
    const coilV = c.props.coilV ?? 230;
    if (solved.phaseV > 20 && Math.abs(coilV - solved.phaseV) > solved.phaseV * 0.2) {
      issues.push({ id: `coil-voltage-${c.id}`, severity: 'warning', rule: 'DRC-021', message: `${labelOf(project, c.id)} coil is ${coilV} V but the control circuit is ${solved.phaseV.toFixed(0)} V. Check coil rating.`, compId: c.id });
    }
    const hasStart = comps.some((x) => x.kit === 'pushbutton' && x.variant === 'start');
    if (project.template === 'dol' && hasStart && c.props.aux !== 'none') {
      const sealWire = wires.some((w) => w.from.comp === c.id && w.from.term === '14' || w.to.comp === c.id && w.to.term === '14');
      const startWire = wires.some((w) => w.from.comp === c.id && w.from.term === '13' || w.to.comp === c.id && w.to.term === '13');
      if (!sealWire || !startWire) {
        issues.push({ id: `seal-in-${c.id}`, severity: 'warning', rule: 'DRC-022', message: `${labelOf(project, c.id)} auxiliary contact 13–14 is not wired for seal-in. The motor may stop when START is released.`, compId: c.id });
      }
    }
  }

  for (const c of comps) {
    if (c.kit === 'supply') continue;
    if (!hasWire(c.id)) {
      issues.push({ id: `unwired-${c.id}`, severity: 'warning', rule: 'DRC-030', message: `${labelOf(project, c.id)} has no connections. Wire it or delete it.`, compId: c.id });
    }
  }

  const hasStart = comps.some((c) => c.kit === 'pushbutton' && (c.variant === 'start' || c.variant === 'selector' || c.variant === 'float-no'));
  const hasStop = comps.some((c) => c.kit === 'pushbutton' && (c.variant === 'stop' || c.variant === 'estop' || c.variant === 'selector' || c.variant === 'float-nc'));
  if (motors.length && contactors.length && !hasStart) {
    issues.push({ id: 'no-start', severity: 'warning', rule: 'DRC-031', message: 'No START pushbutton found. The operator cannot start the motor.' });
  }
  if (motors.length && contactors.length && !hasStop) {
    issues.push({ id: 'no-stop', severity: 'warning', rule: 'DRC-032', message: 'No STOP pushbutton found. Add an NC stop button for safe control.' });
  }

  if (solved.shortCircuit || runtime.shortFault) {
    issues.push({ id: 'short', severity: 'error', rule: 'DRC-040', message: 'Short circuit detected between line and neutral. Check wire routing and terminal tightness.' });
  }

  const seen = new Map<number, number>();
  for (const w of wires) seen.set(w.number, (seen.get(w.number) ?? 0) + 1);
  for (const [num, count] of seen) {
    if (count > 1) issues.push({ id: `dup-wire-${num}`, severity: 'warning', rule: 'DRC-041', message: `Wire number W${num} is used ${count} times. Give each conductor a unique ferrule number.` });
  }

  for (const w of wires) {
    const a = comps.find((c) => c.id === w.from.comp);
    const b = comps.find((c) => c.id === w.to.comp);
    if (!a || !b) {
      issues.push({ id: `dangling-${w.id}`, severity: 'error', rule: 'DRC-042', message: `Wire W${w.number} connects to a part that no longer exists.` });
      continue;
    }
    if (w.color === 'pe' && !(w.from.term === 'PE' || w.to.term === 'PE')) {
      issues.push({ id: `pe-color-${w.id}`, severity: 'warning', rule: 'DRC-043', message: `Wire W${w.number} is green/yellow PE but does not land on a PE terminal.` });
    }
  }

  return issues;
}

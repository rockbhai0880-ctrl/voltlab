/* Schematic-view geometry. The solver uses logical terminals; this file maps them to
   clean line-art schematic positions (vertical chains, detached coil/aux symbols). */
import { terminalDefs, terminalPos, type Kit, type WBComp, type WBProject, type WireDef } from './model';
import { computeWiringLayout, wiringLocalTerms, wiringTermPos } from './wiringLayout';

export interface SchTerm {
  term: string;
  label: string;
  x: number;
  y: number;
  ox: number;
  oy: number;
  remoteSupply?: boolean;
  hidden?: boolean;
}

export interface SchRemotePart {
  key: string;
  compId: string;
  kind: 'coil' | 'aux' | 'olaux';
  x: number;
  y: number;
  first: string;
  second: string;
  no: boolean;
}

/** local schematic offsets as [x, y, ox, oy] (rotation 0) — matched 1:1 with IecSymbols.tsx */
const OFF: Partial<Record<Kit, Record<string, [number, number, number, number]>>> = {
  supply: {
    L1: [-28, -54, 0, -1],
    L2: [0, -54, 0, -1],
    L3: [28, -54, 0, -1],
    N: [-14, 56, 0, 1],
    PE: [28, 56, 0, 1],
  },
  mcb: {
    '1': [-28, -50, 0, -1], '3': [0, -50, 0, -1], '5': [28, -50, 0, -1],
    '2': [-28, 50, 0, 1], '4': [0, 50, 0, 1], '6': [28, 50, 0, 1],
  },
  contactor: {
    '1': [-28, -50, 0, -1], '3': [0, -50, 0, -1], '5': [28, -50, 0, -1],
    '2': [-28, 50, 0, 1], '4': [0, 50, 0, 1], '6': [28, 50, 0, 1],
    // compound fallback when no detached coil/aux symbol is placed
    A1: [-28, 66, 0, -1], A2: [-28, 130, 0, 1],
    '13': [28, 66, 0, -1], '14': [28, 130, 0, 1],
    '21': [-84, 66, 0, -1], '22': [-84, 130, 0, 1],
    '33': [84, 66, 0, -1], '34': [84, 130, 0, 1],
    '41': [140, 66, 0, -1], '42': [140, 130, 0, 1],
  },
  overload: {
    '1': [-28, -44, 0, -1], '3': [0, -44, 0, -1], '5': [28, -44, 0, -1],
    '2': [-28, 44, 0, 1], '4': [0, 44, 0, 1], '6': [28, 44, 0, 1],
    '95': [-84, -32, 0, -1], '96': [-84, 32, 0, 1],
  },
  pushbutton: {
    '1': [0, -32, 0, -1], '2': [0, 32, 0, 1],
    '3': [0, -32, 0, -1], '4': [0, 32, 0, 1],
    '11': [0, -32, 0, -1], '12': [0, 32, 0, 1],
    '13': [0, -32, 0, -1], '14': [0, 32, 0, 1],
  },
  lamp: { X1: [0, -32, 0, -1], X2: [0, 32, 0, 1] },
  motor: {
    U: [-28, -54, 0, -1], V: [0, -54, 0, -1], W: [28, -54, 0, -1],
    PE: [0, 48, 0, 1],
  },
  fuse: { '1': [0, -40, 0, -1], '2': [0, 40, 0, 1] },
  multimeter: { V: [-22, 76, 0, 1], COM: [22, 76, 0, 1] },
  oscilloscope: {
    CH1: [-48, 62, 0, 1], GND1: [-16, 62, 0, 1], CH2: [16, 62, 0, 1], GND2: [48, 62, 0, 1],
  },
  clampmeter: { JAW: [0, 70, 0, 1] },
  logicanalyzer: {
    D0: [-48, 56, 0, 1], D1: [-24, 56, 0, 1], D2: [0, 56, 0, 1], D3: [24, 56, 0, 1], GND: [48, 56, 0, 1],
  },
};

const AUX_PAIRS: [string, string][] = [['13', '14'], ['21', '22'], ['33', '34'], ['41', '42']];

export function schTerms(project: WBProject, comp: WBComp): SchTerm[] {
  const parts = project.sch?.parts ?? {};
  const termOverrides = project.sch?.terms ?? {};
  const out: SchTerm[] = [];
  // Example circuits place only the used coil/aux symbols; unused aux contacts stay hidden.
  const exampleContactor = comp.kit === 'contactor' && !!parts[`${comp.id}:coil`];
  const rot = (comp.rotation * Math.PI) / 180;
  const c = Math.cos(rot);
  const s = Math.sin(rot);

  for (const d of terminalDefs(comp)) {
    const abs = termOverrides[`${comp.id}:${d.term}`];
    if (abs) {
      out.push({ term: d.term, label: d.label, x: abs.x, y: abs.y, ox: 0, oy: 0, remoteSupply: comp.kit === 'supply' });
      continue;
    }
    if (comp.kit === 'contactor') {
      if (comp.props.role === 'timer' && ['1', '2', '3', '4', '5', '6'].includes(d.term)) {
        out.push({ term: d.term, label: d.label, x: comp.x, y: comp.y, ox: 0, oy: 0, hidden: true });
        continue;
      }
      if (d.term === 'A1' || d.term === 'A2') {
        const p = parts[`${comp.id}:coil`];
        if (p) {
          const top = d.term === 'A1';
          out.push({ term: d.term, label: d.label, x: p.x, y: p.y + (top ? -32 : 32), ox: 0, oy: top ? -1 : 1 });
          continue;
        }
      }
      const pair = AUX_PAIRS.find(([a, b]) => d.term === a || d.term === b);
      if (pair) {
        const p = parts[`${comp.id}:aux:${pair[0]}`];
        if (p) {
          const top = d.term === pair[0];
          out.push({ term: d.term, label: d.label, x: p.x, y: p.y + (top ? -32 : 32), ox: 0, oy: top ? -1 : 1 });
          continue;
        }
        if (exampleContactor) {
          out.push({ term: d.term, label: d.label, x: comp.x, y: comp.y, ox: 0, oy: 0, hidden: true });
          continue;
        }
      }
    }
    if (comp.kit === 'overload' && (d.term === '95' || d.term === '96')) {
      const p = parts[`${comp.id}:aux:95`];
      if (p) {
        const top = d.term === '95';
        out.push({ term: d.term, label: d.label, x: p.x, y: p.y + (top ? -32 : 32), ox: 0, oy: top ? -1 : 1 });
        continue;
      }
    }
    const is1PhSup = comp.kit === 'supply' && (comp.variant === '230V-1P' || comp.variant === '120V-1P');
    const local: [number, number, number, number] | undefined = is1PhSup
      ? (d.term === 'L1' ? [-14, -54, 0, -1] : d.term === 'N' ? [-14, 56, 0, 1] : d.term === 'PE' ? [28, 56, 0, 1] : undefined)
      : OFF[comp.kit]?.[d.term];
    let lx = d.x;
    let ly = d.y;
    let lox = d.ox;
    let loy = d.oy;
    if (local) [lx, ly, lox, loy] = local;
    out.push({
      term: d.term,
      label: d.label,
      x: comp.x + lx * c - ly * s,
      y: comp.y + lx * s + ly * c,
      ox: lox * c - loy * s,
      oy: lox * s + loy * c,
    });
  }
  return out;
}

export function schTermPos(project: WBProject, comp: WBComp, term: string): SchTerm | null {
  return schTerms(project, comp).find((t) => t.term === term) ?? null;
}

/** Terminal position for the active view (schematic uses IEC geometry; wiring uses proportional 2D panel). */
export function termPosFor(project: WBProject, compId: string, term: string, view: string): WireDef | null {
  const comp = project.components.find((c) => c.id === compId);
  if (!comp) return null;
  if (view === 'schematic') {
    const t = schTermPos(project, comp, term);
    return t ? { comp: compId, term, label: t.label, x: t.x, y: t.y, ox: t.ox, oy: t.oy } : null;
  }
  if (view === 'wiring') {
    return wiringTermPos(computeWiringLayout(project), comp, term);
  }
  return terminalPos(comp, term);
}

/** Nearest terminal to a world point in the active view. */
export function nearestTerm(project: WBProject, view: string, wx: number, wy: number, radius: number, exclude?: { comp: string; term: string }): { comp: string; term: string } | null {
  let best: { comp: string; term: string } | null = null;
  let bestD = radius;
  const wLayout = view === 'wiring' ? computeWiringLayout(project) : null;
  for (const comp of project.components) {
    const terms = view === 'schematic'
      ? schTerms(project, comp)
      : wLayout
        ? wiringLocalTerms(comp).map((t) => {
            const p = wLayout.get(comp.id);
            return p ? { term: t.term, x: p.x + t.x, y: p.y + t.y } : null;
          }).filter(Boolean) as { term: string; x: number; y: number }[]
        : terminalDefs(comp).map((t) => {
            const p = terminalPos(comp, t.term);
            return p ? { term: t.term, x: p.x, y: p.y } : null;
          }).filter(Boolean) as { term: string; x: number; y: number }[];
    for (const t of terms) {
      if (exclude && exclude.comp === comp.id && exclude.term === t.term) continue;
      const d = Math.hypot(t.x - wx, t.y - wy);
      if (d < bestD) { bestD = d; best = { comp: comp.id, term: t.term }; }
    }
  }
  return best;
}

/** Detached schematic symbols (contactor coil, auxiliary contacts, overload 95–96). */
export function schRemoteParts(project: WBProject, comp: WBComp): SchRemotePart[] {
  const parts = project.sch?.parts ?? {};
  const out: SchRemotePart[] = [];
  if (comp.kit === 'contactor') {
    const coil = parts[`${comp.id}:coil`];
    if (coil) out.push({ key: `${comp.id}:coil`, compId: comp.id, kind: 'coil', x: coil.x, y: coil.y, first: 'A1', second: 'A2', no: false });
    for (const [a, b] of AUX_PAIRS) {
      const p = parts[`${comp.id}:aux:${a}`];
      if (p) out.push({ key: `${comp.id}:aux:${a}`, compId: comp.id, kind: 'aux', x: p.x, y: p.y, first: a, second: b, no: a === '13' || a === '33' });
    }
  }
  if (comp.kit === 'overload') {
    const p = parts[`${comp.id}:aux:95`];
    if (p) out.push({ key: `${comp.id}:aux:95`, compId: comp.id, kind: 'olaux', x: p.x, y: p.y, first: '95', second: '96', no: false });
  }
  return out;
}

export function hasSchPart(project: WBProject, key: string): boolean {
  return !!project.sch?.parts?.[key];
}

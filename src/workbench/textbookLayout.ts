/* Textbook schematic placement.
   Works on the existing left-to-right order of the sheet, but applies the
   drawing rules from the books:
   - voltage dividers (two-terminal parts between supply and ground) stand
     vertical and stack top to bottom: +V -> R1 -> output node -> R2 -> GND;
   - downstream parts line up so their input pin sits on the node they measure,
     and signal wires run straight left to right;
   - a common ground symbol is added when a return net has 3+ pins;
   - all wires return to the automatic router.
   Projects with gnd + rail flags are already hand-drawn in this style and are
   left alone. Motor-control (starter) circuits are not touched. */
import {
  BOX_SPEC,
  itemFor,
  makeComponent,
  terminalDefs,
  terminalPos,
  type WBComp,
  type WBProject,
  type WBWire,
  type WireDef,
} from './model';

class DSU {
  parent = new Map<string, string>();
  add(k: string) {
    if (!this.parent.has(k)) this.parent.set(k, k);
  }
  find(k: string): string {
    this.add(k);
    let r = k;
    while (this.parent.get(r) !== r) r = this.parent.get(r)!;
    let c = k;
    while (this.parent.get(c) !== r) {
      const n = this.parent.get(c)!;
      this.parent.set(c, r);
      c = n;
    }
    return r;
  }
  union(a: string, b: string) {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
}

const termKey = (comp: string, term: string) => `${comp}:${term}`;

const STARTER_KITS = new Set([
  'supply', 'mcb', 'contactor', 'overload', 'pushbutton', 'lamp', 'motor', 'fuse',
  'multimeter', 'oscilloscope', 'clampmeter', 'logicanalyzer',
]);
const VERTICAL_KITS = new Set(['resistor', 'capacitor', 'inductor', 'diode', 'sensor', 'el_comp', 'el_switch']);

function isElectronicsProject(project: WBProject): boolean {
  if (project.components.length === 0) return false;
  if (project.components.some((c) => STARTER_KITS.has(c.kit))) return false;
  return project.components.some((c) => c.kit !== 'lib_symbol');
}

function isGroundTerm(comp: WBComp, term: string): boolean {
  if (comp.kit === 'gnd') return true;
  if (comp.kit === 'dc_supply' && term === 'GND') return true;
  if (comp.kit === 'supply' && (term === 'N' || term === 'PE')) return true;
  return false;
}

function isSupplyTerm(comp: WBComp, term: string): boolean {
  if (comp.kit === 'dc_supply' && (term === 'VCC' || term === 'VEE')) return true;
  if (comp.kit === 'supply' && (term === 'L1' || term === 'L2' || term === 'L3')) return true;
  if (comp.kit === 'sig_source' && comp.variant === 'vcc-rail' && term === 'OUT') return true;
  return false;
}

function isPowerComp(comp: WBComp): boolean {
  return comp.kit === 'gnd' || comp.kit === 'dc_supply' || comp.kit === 'supply'
    || (comp.kit === 'sig_source' && comp.variant === 'vcc-rail');
}

/** The two horizontal end pins of a simple two-terminal part, or null. */
function verticalPair(comp: WBComp): { a: WireDef; b: WireDef } | null {
  if (!VERTICAL_KITS.has(comp.kit)) return null;
  const defs = terminalDefs(comp);
  if (defs.length !== 2) return null;
  const [a, b] = defs;
  if (Math.abs(a.y - b.y) < 1 && a.x * b.x < 0 && Math.abs(a.ox) > 0.5 && Math.abs(b.ox) > 0.5) return { a, b };
  return null;
}

/** Local terminal offset for a part at a given rotation. */
function termOffset(comp: WBComp, term: string, rotation: number): { x: number; y: number; ox: number; oy: number } | null {
  const d = terminalDefs(comp).find((t) => t.term === term);
  if (!d) return null;
  const rad = (rotation * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  return {
    x: d.x * cs - d.y * sn,
    y: d.x * sn + d.y * cs,
    ox: d.ox * cs - d.oy * sn,
    oy: d.ox * sn + d.oy * cs,
  };
}

interface ChainStep {
  comp: WBComp;
  upTerm: string;
  downTerm: string;
}

/**
 * Re-layout a schematic project using textbook drawing rules.
 */
export function textbookLayoutProject(project: WBProject, step = 20): WBProject {
  if (!isElectronicsProject(project)) return project;
  const hasGnd = project.components.some((c) => c.kit === 'gnd');
  const hasFlag = project.components.some((c) => c.kit === 'sig_source' && c.variant === 'vcc-rail');
  // Hand-drawn textbook sheets (rail flags + ground symbols) stay as they are.
  if (hasGnd && hasFlag) return project;

  const snap = (v: number) => Math.round(v / step) * step;
  const snapUp = (v: number) => Math.ceil(v / step) * step;
  const comps = project.components.map((c) => ({ ...c }));

  // 1. Electrical nets.
  const dsu = new DSU();
  for (const c of comps) for (const d of terminalDefs(c)) dsu.add(termKey(c.id, d.term));
  for (const w of project.wires) dsu.union(termKey(w.from.comp, w.from.term), termKey(w.to.comp, w.to.term));
  const netOf = (comp: string, term: string) => dsu.find(termKey(comp, term));

  const groundRoots = new Set<string>();
  const supplyRoots = new Set<string>();
  for (const c of comps) {
    if (!isPowerComp(c)) continue;
    for (const d of terminalDefs(c)) {
      const root = netOf(c.id, d.term);
      if (isGroundTerm(c, d.term)) groundRoots.add(root);
      if (isSupplyTerm(c, d.term)) supplyRoots.add(root);
    }
  }

  // 2. Find series chains of two-terminal parts between a supply net and ground.
  const chains: ChainStep[][] = [];
  const usedInChain = new Set<string>();
  const candidateParts = comps.filter((c) => verticalPair(c));

  const findChain = (netRoot: string, path: ChainStep[], seenNets: Set<string>): ChainStep[] | null => {
    for (const comp of candidateParts) {
      if (usedInChain.has(comp.id)) continue;
      const pair = verticalPair(comp)!;
      let upTerm: string | null = null;
      let downTerm: string | null = null;
      if (netOf(comp.id, pair.a.term) === netRoot) { upTerm = pair.a.term; downTerm = pair.b.term; }
      else if (netOf(comp.id, pair.b.term) === netRoot) { upTerm = pair.b.term; downTerm = pair.a.term; }
      if (!upTerm || !downTerm) continue;
      const outNet = netOf(comp.id, downTerm);
      if (outNet === netRoot) continue;
      const stepDef: ChainStep = { comp, upTerm, downTerm };
      if (groundRoots.has(outNet)) return [...path, stepDef];
      if (supplyRoots.has(outNet) || seenNets.has(outNet)) continue;
      const nextSeen = new Set(seenNets);
      nextSeen.add(outNet);
      usedInChain.add(comp.id);
      const res = findChain(outNet, [...path, stepDef], nextSeen);
      usedInChain.delete(comp.id);
      if (res) return res;
    }
    return null;
  };

  for (const root of supplyRoots) {
    const chain = findChain(root, [], new Set([root]));
    if (chain && chain.length >= 1) {
      for (const s of chain) usedInChain.add(s.comp.id);
      chains.push(chain);
    }
  }

  // 3. Place chains vertical, supply side on top, ground side at the bottom.
  const netMid = new Map<string, { x: number; y: number }>();
  const chainColumns: number[] = [];
  for (const chain of chains) {
    const colX = snap(chain.reduce((s, c) => s + c.comp.x, 0) / chain.length);
    chainColumns.push(colX);
    const topY = snap(Math.max(140, Math.min(...chain.map((s) => s.comp.y))));
    let center = topY;
    for (let i = 0; i < chain.length; i++) {
      const s = chain[i];
      const pair = verticalPair(s.comp)!;
      const upDef = termDefsOf(s.comp).find((d) => d.term === s.upTerm) ?? pair.a;
      const downDef = termDefsOf(s.comp).find((d) => d.term === s.downTerm) ?? pair.b;
      const halfDown = Math.abs(downDef.x);
      // Left pin goes to the top at +90 deg, to the bottom at 270 deg.
      s.comp.rotation = upDef.ox < 0 ? 90 : 270;
      s.comp.x = colX;
      s.comp.y = snap(center);
      const pinBottom = s.comp.y + halfDown;
      if (i < chain.length - 1) {
        const next = chain[i + 1];
        const nextDef = termDefsOf(next.comp).find((d) => d.term === next.upTerm)!;
        const halfNext = Math.abs(nextDef.x);
        const midY = pinBottom + 32;
        const midRoot = netOf(s.comp.id, s.downTerm);
        if (!netMid.has(midRoot)) netMid.set(midRoot, { x: colX, y: Math.round(midY) });
        center = snap(s.comp.y + halfDown + 64 + halfNext);
      }
    }
  }

  // 4. Keep the left-to-right order of the other parts; line them up with the
  //    node or output pin they connect to so signal wires run straight.
  const placed = new Map<string, WBComp>();
  for (const c of comps) if (usedInChain.has(c.id)) placed.set(c.id, c);

  const rest = comps.filter((c) => !usedInChain.has(c.id));
  // Sources first (they keep their vertical position), then the rest by x.
  rest.sort((a, b) => Number(isPowerComp(b)) - Number(isPowerComp(a)) || a.x - b.x || a.y - b.y);

  const wireEnds = (compId: string) =>
    project.wires
      .map((w) => {
        if (w.from.comp === compId) return { other: w.to, selfTerm: w.from.term, otherTerm: w.to.term, color: w.color };
        if (w.to.comp === compId) return { other: w.from, selfTerm: w.to.term, otherTerm: w.from.term, color: w.color };
        return null;
      })
      .filter(Boolean) as { other: { comp: string; term: string }; selfTerm: string; otherTerm: string; color: string }[];

  for (const comp of rest) {
    comp.x = snap(comp.x);
    if (!isPowerComp(comp)) {
      let targetY: number | null = null;

      // Priority 1: input pin on a divider node (VOUT between R1 and R2).
      for (const e of wireEnds(comp.id)) {
        const mid = netMid.get(netOf(comp.id, e.selfTerm));
        if (!mid) continue;
        const off = termOffset(comp, e.selfTerm, comp.rotation);
        if (!off || off.ox >= -0.5) continue;
        targetY = mid.y - off.y;
        break;
      }

      // Priority 2: straight horizontal wire from an already placed output pin.
      if (targetY === null) {
        for (const e of wireEnds(comp.id)) {
          const other = placed.get(e.other.comp);
          if (!other) continue;
          if (isPowerComp(other) && !(other.kit === 'sig_source')) continue;
          const off = termOffset(comp, e.selfTerm, comp.rotation);
          if (!off || off.ox >= -0.5) continue;
          const otherPos = terminalPos(other, e.otherTerm);
          const otherOff = termOffset(other, e.otherTerm, other.rotation);
          if (!otherPos || !otherOff || Math.abs(otherOff.ox) < Math.abs(otherOff.oy)) continue;
          // Only align when this part sits to the right of the source pin.
          if (comp.x - off.x <= otherPos.x) continue;
          targetY = otherPos.y - off.y;
          break;
        }
      }

      if (targetY !== null) comp.y = snap(targetY);
      else comp.y = snap(comp.y);
    }
    placed.set(comp.id, comp);
  }

  // 5. Add a common ground symbol when the return net has 3+ pins and none exists.
  let addedWire: WBWire | null = null;
  if (!hasGnd && groundRoots.size > 0) {
    // Pick the ground net with the most pins.
    const counts = new Map<string, { n: number; terms: { comp: WBComp; term: string }[] }>();
    for (const c of comps) {
      for (const d of terminalDefs(c)) {
        const r = netOf(c.id, d.term);
        if (!groundRoots.has(r)) continue;
        if (!counts.has(r)) counts.set(r, { n: 0, terms: [] });
        counts.get(r)!.n += 1;
        counts.get(r)!.terms.push({ comp: c, term: d.term });
      }
    }
    let bestRoot: string | null = null;
    let best = 0;
    for (const [r, info] of counts) if (info.n > best) { best = info.n; bestRoot = r; }
    if (bestRoot && best >= 3) {
      let maxBottom = -Infinity;
      for (const c of comps) {
        if (c.kit === 'gnd') continue;
        const s = BOX_SPEC[c.kit] ?? { w: 100, h: 80 };
        maxBottom = Math.max(maxBottom, c.y + s.h / 2);
      }
      const railY = snapUp(maxBottom + 40);
      const gx = chainColumns[0] ?? snap(comps.reduce((s, c) => s + c.x, 0) / comps.length);
      const gy = railY + 28;
      const existingIds = new Set(comps.map((c) => c.id));
      let gid = 'gnd1';
      for (let n = 2; existingIds.has(gid); n++) gid = `gnd${n}`;
      const seed = makeComponent(itemFor('src-gnd'), comps, gx, gy, comps.length + 1);
      const gndComp: WBComp = { ...seed, id: gid, label: 'GND', rotation: 0, props: {}, x: gx, y: gy };
      comps.push(gndComp);
      const info = counts.get(bestRoot)!;
      const anchor = info.terms.find((t) => isGroundTerm(t.comp, t.term) && t.comp.kit !== 'gnd') ?? info.terms[0];
      if (anchor) {
        const nums = project.wires.map((w) => w.number);
        addedWire = {
          id: `wg-${gid}`,
          number: (nums.length ? Math.max(...nums) : 0) + 1,
          from: { comp: anchor.comp.id, term: anchor.term },
          to: { comp: gid, term: 'GND' },
          color: 'blue',
        };
      }
    }
  }

  const wires: WBWire[] = [...project.wires, ...(addedWire ? [addedWire] : [])].map((w) => ({
    ...w,
    bend: 0,
    bendX: 0,
    bendY: 0,
    route: 'auto' as const,
  }));

  return { ...project, components: comps, wires };
}

/** Terminal definitions straight from model (kept as a small helper for readability). */
function termDefsOf(comp: WBComp): WireDef[] {
  return terminalDefs(comp);
}

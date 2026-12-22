/* Textbook schematic wiring.
   Wires are routed one electrical net at a time, not one wire at a time.
   Supply and ground nets become clean rails (top / bottom). Signal nets become
   small orthogonal trees with one shared trunk. Wires only make 90 degree turns,
   pins join with straight stubs, and junction dots sit at 3-way joins. */
import { BOX_SPEC, terminalDefs, terminalPos, type WBComp, type WBProject, type WireDef } from './model';
import { smartWireGeometry, type RouteObstacle } from './routing';
import { polylineMidpoint, roundedPolyPath } from './wiringLayout';

export interface Pt {
  x: number;
  y: number;
}

export interface Geo {
  pts: Pt[];
  d: string;
  mid: Pt;
}

export interface SchematicRouting {
  geos: Map<string, Geo>;
  junctions: Pt[];
}

type Side = [number, number];

interface TermNode {
  key: string;
  comp: string;
  term: string;
  pin: Pt;
  dir: Side;
  def: WireDef;
}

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

export const keyOf = (comp: string, term: string) => `${comp}:${term}`;

export function isGroundTerm(comp: WBComp, term: string): boolean {
  if (comp.kit === 'gnd') return true;
  if (comp.kit === 'dc_supply' && term === 'GND') return true;
  if (comp.kit === 'supply' && (term === 'N' || term === 'PE')) return true;
  return false;
}

export function isSupplyTerm(comp: WBComp, term: string): boolean {
  if (comp.kit === 'dc_supply' && (term === 'VCC' || term === 'VEE')) return true;
  if (comp.kit === 'supply' && (term === 'L1' || term === 'L2' || term === 'L3')) return true;
  if (comp.kit === 'sig_source' && comp.variant === 'vcc-rail' && term === 'OUT') return true;
  return false;
}

function simplify(raw: Pt[]): Pt[] {
  const pts: Pt[] = [];
  for (const p of raw) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.6) pts.push({ x: Math.round(p.x), y: Math.round(p.y) });
  }
  let changed = true;
  while (changed && pts.length > 2) {
    changed = false;
    for (let i = 1; i < pts.length - 1; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const c = pts[i + 1];
      const sameX = Math.abs(a.x - b.x) < 0.6 && Math.abs(b.x - c.x) < 0.6;
      const sameY = Math.abs(a.y - b.y) < 0.6 && Math.abs(b.y - c.y) < 0.6;
      if (sameX || sameY) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

function makeGeo(raw: Pt[]): Geo {
  const pts = simplify(raw);
  return { pts, d: roundedPolyPath(pts, 10), mid: polylineMidpoint(pts) };
}

const pk = (p: Pt) => `${Math.round(p.x)},${Math.round(p.y)}`;
const near = (a: Pt, b: Pt) => Math.abs(a.x - b.x) < 0.8 && Math.abs(a.y - b.y) < 0.8;

function boxList(project: WBProject): RouteObstacle[] {
  return project.components
    .filter((c) => c.kit !== 'gnd')
    .map((c) => {
      const s = BOX_SPEC[c.kit] ?? { w: 100, h: 80 };
      return { id: c.id, x: c.x, y: c.y, w: s.w + 8, h: s.h + 8 };
    });
}

function dirOf(ox: number, oy: number): Side {
  if (Math.abs(ox) >= Math.abs(oy)) return [ox >= 0 ? 1 : -1, 0];
  return [0, oy >= 0 ? 1 : -1];
}

/* Cell grid helpers used to keep trunks and branches away from component bodies. */
function segHitsBox(a: Pt, b: Pt, o: RouteObstacle): boolean {
  const hw = o.w / 2;
  const hh = o.h / 2;
  const x1 = Math.min(a.x, b.x) - 1;
  const x2 = Math.max(a.x, b.x) + 1;
  const y1 = Math.min(a.y, b.y) - 1;
  const y2 = Math.max(a.y, b.y) + 1;
  return x1 < o.x + hw && x2 > o.x - hw && y1 < o.y + hh && y2 > o.y - hh;
}

function segCost(a: Pt, b: Pt, obstacles: RouteObstacle[]): number {
  let cost = Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  for (const o of obstacles) if (segHitsBox(a, b, o)) cost += 900;
  return cost;
}

function routeCost(pts: Pt[], obstacles: RouteObstacle[]): number {
  let c = 0;
  for (let i = 1; i < pts.length; i++) {
    c += segCost(pts[i - 1], pts[i], obstacles);
    if (i > 1) c += 22;
  }
  return c;
}

interface Edge {
  a: Pt;
  b: Pt;
}

class WireTree {
  edges: Edge[] = [];

  vertices(): Pt[] {
    const map = new Map<string, Pt>();
    for (const e of this.edges) {
      map.set(pk(e.a), e.a);
      map.set(pk(e.b), e.b);
    }
    return [...map.values()];
  }

  addEdge(a: Pt, b: Pt) {
    if (near(a, b)) return;
    const key = (e: Edge) => (pk(e.a) < pk(e.b) ? `${pk(e.a)}|${pk(e.b)}` : `${pk(e.b)}|${pk(e.a)}`);
    const k = key({ a, b });
    if (this.edges.some((e) => key(e) === k)) return;
    this.edges.push({ a, b });
  }

  /** If point q lies strictly inside an existing edge, split that edge at q. */
  splitAt(q: Pt) {
    const next: Edge[] = [];
    for (const e of this.edges) {
      const onH = Math.abs(e.a.y - e.b.y) < 0.8 && Math.abs(q.y - e.a.y) < 0.8 && q.x > Math.min(e.a.x, e.b.x) + 0.8 && q.x < Math.max(e.a.x, e.b.x) - 0.8;
      const onV = Math.abs(e.a.x - e.b.x) < 0.8 && Math.abs(q.x - e.a.x) < 0.8 && q.y > Math.min(e.a.y, e.b.y) + 0.8 && q.y < Math.max(e.a.y, e.b.y) - 0.8;
      if (onH || onV) {
        next.push({ a: e.a, b: q }, { a: q, b: e.b });
      } else {
        next.push(e);
      }
    }
    this.edges = next;
  }

  addPath(pts: Pt[]) {
    for (let i = 1; i < pts.length; i++) {
      if (near(pts[i - 1], pts[i])) continue;
      this.splitAt(pts[i - 1]);
      this.splitAt(pts[i]);
      this.addEdge(pts[i - 1], pts[i]);
    }
  }

  path(from: Pt, to: Pt): Pt[] | null {
    const adj = new Map<string, { p: Pt; cost: number }[]>();
    const coords = new Map<string, Pt>();
    const put = (p: Pt) => coords.set(pk(p), p);
    for (const e of this.edges) {
      put(e.a);
      put(e.b);
      const len = Math.abs(e.a.x - e.b.x) + Math.abs(e.a.y - e.b.y);
      if (!adj.has(pk(e.a))) adj.set(pk(e.a), []);
      if (!adj.has(pk(e.b))) adj.set(pk(e.b), []);
      adj.get(pk(e.a))!.push({ p: e.b, cost: len });
      adj.get(pk(e.b))!.push({ p: e.a, cost: len });
    }
    const s = pk(from);
    const t = pk(to);
    if (!adj.has(s) || !adj.has(t)) return null;
    if (s === t) return [from];
    const dist = new Map<string, number>([[s, 0]]);
    const prev = new Map<string, string>();
    const visited = new Set<string>();
    // Small graph: simple Dijkstra with an array frontier.
    const open: { k: string; d: number }[] = [{ k: s, d: 0 }];
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i].d < open[bi].d) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (visited.has(cur.k)) continue;
      visited.add(cur.k);
      if (cur.k === t) break;
      for (const nb of adj.get(cur.k) ?? []) {
        const nk = pk(nb.p);
        const nd = cur.d + nb.cost;
        if (nd + 1e-6 < (dist.get(nk) ?? Infinity)) {
          dist.set(nk, nd);
          prev.set(nk, cur.k);
          open.push({ k: nk, d: nd });
        }
      }
    }
    if (!prev.has(t) && s !== t) return null;
    const out: Pt[] = [];
    let cur = t;
    let guard = 0;
    while (cur && guard++ < 10000) {
      out.push(coords.get(cur) ?? from);
      if (cur === s) break;
      cur = prev.get(cur) ?? '';
    }
    out.reverse();
    return out;
  }

  degreeMap(): Map<string, { p: Pt; deg: number }> {
    const map = new Map<string, { p: Pt; deg: number; nb: Set<string> }>();
    for (const e of this.edges) {
      const ka = pk(e.a);
      const kb = pk(e.b);
      if (!map.has(ka)) map.set(ka, { p: e.a, deg: 0, nb: new Set() });
      if (!map.has(kb)) map.set(kb, { p: e.b, deg: 0, nb: new Set() });
      map.get(ka)!.nb.add(kb);
      map.get(kb)!.nb.add(ka);
    }
    const out = new Map<string, { p: Pt; deg: number }>();
    for (const [k, v] of map) out.set(k, { p: v.p, deg: v.nb.size });
    return out;
  }
}

/** Short stub along the pin direction. Shorten it when another pin faces it closely. */
function stubFor(t: TermNode, all: TermNode[]): { stub: Pt; len: number } {
  let len = 24;
  const [dx, dy] = t.dir;
  for (const o of all) {
    if (o.key === t.key) continue;
    const vx = o.pin.x - t.pin.x;
    const vy = o.pin.y - t.pin.y;
    if (dx !== 0) {
      if (Math.abs(vy) > 0.8) continue;
      const along = vx * dx;
      if (along > 4 && along < 70) len = Math.min(len, along / 2);
    } else {
      if (Math.abs(vx) > 0.8) continue;
      const along = vy * dy;
      if (along > 4 && along < 70) len = Math.min(len, along / 2);
    }
  }
  return { stub: { x: Math.round(t.pin.x + dx * len), y: Math.round(t.pin.y + dy * len) }, len };
}

/** Route one net that has 3+ signal terminals as an orthogonal tree with shared trunk. */
function routeTree(terms: TermNode[], obstacles: RouteObstacle[]): { tree: WireTree; dots: Pt[] } {
  const tree = new WireTree();
  const stubPts = new Map<string, Pt>();
  for (const t of terms) {
    const { stub } = stubFor(t, terms);
    stubPts.set(t.key, stub);
    tree.addEdge(t.pin, stub);
  }
  const ordered = [...terms].sort((a, b) => stubPts.get(a.key)!.x - stubPts.get(b.key)!.x || stubPts.get(a.key)!.y - stubPts.get(b.key)!.y);
  const pending = ordered.slice(1).map((t) => t.key);

  while (pending.length) {
    // Pick the pending stub closest to the tree (measured to the first vertex).
    const verts = tree.vertices();
    let bestIdx = 0;
    let bestGap = Infinity;
    for (let i = 0; i < pending.length; i++) {
      const p = stubPts.get(pending[i])!;
      for (const v of verts) {
        const d = Math.abs(p.x - v.x) + Math.abs(p.y - v.y);
        if (d < bestGap) { bestGap = d; bestIdx = i; }
      }
    }
    const key = pending.splice(bestIdx, 1)[0];
    const p = stubPts.get(key)!;
    let bestPath: Pt[] | null = null;
    let bestCost = Infinity;
    const consider = (pts: Pt[]) => {
      const c = routeCost(pts, obstacles);
      if (c < bestCost) { bestCost = c; bestPath = pts; }
    };

    const candidates: Pt[] = [];
    for (const v of verts) candidates.push(v);
    // Interior points of existing edges (T-joins into a trunk).
    for (const e of tree.edges) {
      if (Math.abs(e.a.y - e.b.y) < 0.8) {
        const x1 = Math.min(e.a.x, e.b.x);
        const x2 = Math.max(e.a.x, e.b.x);
        const qx = Math.min(x2, Math.max(x1, p.x));
        candidates.push({ x: qx, y: e.a.y });
      } else if (Math.abs(e.a.x - e.b.x) < 0.8) {
        const y1 = Math.min(e.a.y, e.b.y);
        const y2 = Math.max(e.a.y, e.b.y);
        const qy = Math.min(y2, Math.max(y1, p.y));
        candidates.push({ x: e.a.x, y: qy });
      }
    }
    for (const q of candidates) {
      if (near(p, q)) continue;
      const bendH = { x: q.x, y: p.y };
      const bendV = { x: p.x, y: q.y };
      consider([p, bendH, q]);
      consider([p, bendV, q]);
    }
    if (!bestPath) {
      // No tree yet: just connect to the first vertex directly.
      const q = verts[0] ?? p;
      bestPath = [p, { x: q.x, y: p.y }, q];
    }
    tree.addPath(bestPath);
  }

  const dots: Pt[] = [];
  for (const v of tree.degreeMap().values()) {
    if (v.deg >= 3) dots.push(v.p);
  }
  return { tree, dots };
}

/** Route one rail net (supply rail on top or ground rail on bottom). */
function routeRail(
  terms: TermNode[],
  railY: number,
  obstacles: RouteObstacle[],
  isVerticalTrunk = false,
  railX = 0,
): { tree: WireTree; dots: Pt[]; ends: Map<string, Pt[]> } {
  const tree = new WireTree();
  const ends = new Map<string, Pt[]>();
  const joins: Pt[] = [];
  for (const t of terms) {
    const pin = { x: Math.round(t.pin.x), y: Math.round(t.pin.y) };
    const [dx] = t.dir;
    let prefix: Pt[];
    let join: Pt;
    if (isVerticalTrunk) {
      if (Math.abs(pin.x - railX) < 0.8) {
        prefix = [pin];
        join = { x: railX, y: pin.y };
      } else if (dx !== 0) {
        const stub = { x: Math.round(pin.x + dx * 24), y: pin.y };
        prefix = [pin, stub, { x: railX, y: pin.y }];
        join = { x: railX, y: pin.y };
      } else {
        join = { x: railX, y: pin.y };
        prefix = [pin, join];
      }
    } else {
      if (Math.abs(pin.y - railY) < 0.8) {
        prefix = [pin];
        join = { x: pin.x, y: railY };
      } else if (dx !== 0) {
        const stub = { x: Math.round(pin.x + dx * 24), y: pin.y };
        prefix = [pin, stub, { x: stub.x, y: railY }];
        join = { x: stub.x, y: railY };
      } else {
        join = { x: pin.x, y: railY };
        prefix = [pin, join];
      }
    }
    tree.addPath(prefix);
    ends.set(t.key, prefix);
    joins.push(join);
  }

  // Connect all joins with the rail itself.
  if (isVerticalTrunk) {
    const ys = [...new Set(joins.map((j) => Math.round(j.y)))].sort((a, b) => a - b);
    for (let i = 1; i < ys.length; i++) tree.addEdge({ x: railX, y: ys[i - 1] }, { x: railX, y: ys[i] });
  } else {
    const xs = [...new Set(joins.map((j) => Math.round(j.x)))].sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) tree.addEdge({ x: xs[i - 1], y: railY }, { x: xs[i], y: railY });
  }

  // Junction dots at every interior T-join (3+ conductors meet).
  const dots: Pt[] = [];
  const axis = isVerticalTrunk ? joins.map((j) => Math.round(j.y)) : joins.map((j) => Math.round(j.x));
  const min = Math.min(...axis);
  const max = Math.max(...axis);
  if (axis.length >= 3) {
    const seen = new Set<number>();
    for (const j of joins) {
      const v = isVerticalTrunk ? Math.round(j.y) : Math.round(j.x);
      if (v <= min || v >= max || seen.has(v)) continue;
      seen.add(v);
      dots.push(isVerticalTrunk ? { x: railX, y: v } : { x: v, y: railY });
    }
  }
  void obstacles;
  return { tree, dots, ends };
}

/**
 * Route every schematic wire for a project.
 * Returns geometry for each wire plus the junction dots of the whole sheet.
 */
export function routeSchematicWires(project: WBProject, step = 20): SchematicRouting {
  const geos = new Map<string, Geo>();
  const junctions: Pt[] = [];
  if (project.components.length === 0 || project.wires.length === 0) return { geos, junctions };

  const compById = new Map<string, WBComp>(project.components.map((c) => [c.id, c]));
  const obstacles = boxList(project);
  const dsu = new DSU();
  const wireTerm = new Map<string, { a: TermNode | null; b: TermNode | null }>();

  const nodeOf = (compId: string, term: string): TermNode | null => {
    const comp = compById.get(compId);
    if (!comp) return null;
    const p = terminalPos(comp, term);
    if (!p) return null;
    const key = keyOf(compId, term);
    dsu.add(key);
    return {
      key,
      comp: compId,
      term,
      pin: { x: Math.round(p.x), y: Math.round(p.y) },
      dir: dirOf(p.ox, p.oy),
      def: p,
    };
  };

  for (const w of project.wires) {
    const a = nodeOf(w.from.comp, w.from.term);
    const b = nodeOf(w.to.comp, w.to.term);
    wireTerm.set(w.id, { a, b });
    if (a && b) dsu.union(a.key, b.key);
  }

  // Which nets are ground / supply nets?
  const groundRoots = new Set<string>();
  const supplyRoots = new Set<string>();
  for (const c of project.components) {
    if (!['gnd', 'dc_supply', 'supply', 'sig_source'].includes(c.kit)) continue;
    for (const d of terminalDefs(c)) {
      const root = dsu.find(keyOf(c.id, d.term));
      if (isGroundTerm(c, d.term)) groundRoots.add(root);
      if (isSupplyTerm(c, d.term)) supplyRoots.add(root);
    }
  }

  // Unique terminal nodes per wire are grouped under the final DSU root.
  const netWires = new Map<string, string[]>();
  const netTerms = new Map<string, Map<string, TermNode>>();
  for (const w of project.wires) {
    const wt = wireTerm.get(w.id);
    if (!wt?.a || !wt?.b) continue;
    const root = dsu.find(wt.a.key);
    if (!netWires.has(root)) netWires.set(root, []);
    netWires.get(root)!.push(w.id);
    if (!netTerms.has(root)) netTerms.set(root, new Map());
    netTerms.get(root)!.set(wt.a.key, wt.a);
    netTerms.get(root)!.set(wt.b.key, wt.b);
  }

  const pushDot = (p: Pt) => {
    if (!junctions.some((q) => Math.hypot(q.x - p.x, q.y - p.y) < 4)) junctions.push(p);
  };

  // Rails span the whole drawing so stubs drop down / rise up in clear space.
  const nonGnd = project.components.filter((c) => c.kit !== 'gnd');
  let maxBottom = -Infinity;
  let minTop = Infinity;
  let maxRight = -Infinity;
  let minLeft = Infinity;
  for (const c of nonGnd) {
    const s = BOX_SPEC[c.kit] ?? { w: 100, h: 80 };
    maxBottom = Math.max(maxBottom, c.y + s.h / 2);
    minTop = Math.min(minTop, c.y - s.h / 2);
    maxRight = Math.max(maxRight, c.x + s.w / 2);
    minLeft = Math.min(minLeft, c.x - s.w / 2);
  }

  for (const [root, wires] of netWires) {
    const termMap = netTerms.get(root)!;
    const terms = [...termMap.values()];
    const isGround = groundRoots.has(root);
    const isSupply = supplyRoots.has(root);

    if (terms.length <= 1) continue;

    if (terms.length === 2) {
      const [a, b] = terms;
      const geo =
        a.comp === b.comp
          ? null
          : smartWireGeometry(a.def, b.def, { obstacles: obstacles.map((o) => ({ ...o, w: o.w - 8, h: o.h - 8 })), excludeIds: [a.comp, b.comp], grid: step });
      for (const wid of wires) {
        if (geo) geos.set(wid, geo);
        else {
          const rawPts = [a.pin, { x: b.pin.x, y: a.pin.y }, b.pin];
          geos.set(wid, makeGeo(rawPts));
        }
      }
      continue;
    }

    const nobs = obstacles.map((o) => ({ ...o, w: o.w - 8, h: o.h - 8 }));
    let routed: { tree: WireTree; dots: Pt[] } | null = null;

    if (isGround || isSupply) {
      const railY = isGround
        ? Math.ceil((maxBottom + 40) / step) * step
        : Math.floor((minTop - 40) / step) * step;
      routed = routeRail(terms, railY, nobs, false, 0);
    } else {
      // Signal net: use a vertical trunk when the pins are stacked taller than wide.
      const xs = terms.map((t) => t.pin.x);
      const ys = terms.map((t) => t.pin.y);
      const spreadX = Math.max(...xs) - Math.min(...xs);
      const spreadY = Math.max(...ys) - Math.min(...ys);
      if (terms.length >= 3 && spreadY > spreadX * 1.6) {
        const sorted = [...xs].sort((a, b) => a - b);
        const railX = Math.round(sorted[Math.floor(sorted.length / 2)] / step) * step;
        routed = routeRail(terms, 0, nobs, true, railX);
      } else {
        routed = routeTree(terms, nobs);
      }
    }
    if (!routed) continue;
    const { tree, dots } = routed;
    for (const d of dots) pushDot(d);

    for (const wid of wires) {
      const wt = wireTerm.get(wid);
      if (!wt?.a || !wt?.b) continue;
      const path = tree.path(wt.a.pin, wt.b.pin);
      if (path && path.length >= 2) {
        geos.set(wid, makeGeo(path));
      } else {
        // Disconnected graph piece: fall back to a simple L.
        geos.set(wid, makeGeo([wt.a.pin, { x: wt.b.pin.x, y: wt.a.pin.y }, wt.b.pin]));
      }
    }
  }

  // Any wire that did not get a net route (e.g. single wire net) gets a simple route.
  for (const w of project.wires) {
    if (geos.has(w.id)) continue;
    const wt = wireTerm.get(w.id);
    if (!wt?.a || !wt?.b) continue;
    const geo = smartWireGeometry(wt.a.def, wt.b.def, { obstacles: obstacles.map((o) => ({ ...o, w: o.w - 8, h: o.h - 8 })), excludeIds: [wt.a.comp, wt.b.comp], grid: step });
    geos.set(w.id, geo ?? makeGeo([wt.a.pin, { x: wt.b.pin.x, y: wt.a.pin.y }, wt.b.pin]));
  }

  void maxRight;
  void minLeft;
  return { geos, junctions };
}

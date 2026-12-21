/* Clean orthogonal schematic routing.
   Routes a wire on a 20 px drafting grid, around component bodies, with a small
   turn penalty and a small overlap penalty. This keeps auto wires straight,
   left-to-right and free of symbols, following common schematic drawing guides. */
import { polylineMidpoint, roundedPolyPath } from './wiringLayout';

export interface RoutePoint {
  x: number;
  y: number;
}

export interface RouteEnd extends RoutePoint {
  ox?: number;
  oy?: number;
}

export interface RouteObstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

interface RouteOptions {
  obstacles: RouteObstacle[];
  excludeIds?: string[];
  usedNodes?: Set<string>;
  grid?: number;
  margin?: number;
}

interface HeapItem {
  f: number;
  state: number;
}

const DIRS: [number, number][] = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];

const nodeKey = (x: number, y: number) => `${Math.round(x)},${Math.round(y)}`;

/** Stable unique number list. */
function uniq(values: number[]): number[] {
  const sorted = [...values].sort((a, b) => a - b);
  const out: number[] = [];
  for (const v of sorted) {
    if (!out.length || Math.abs(out[out.length - 1] - v) > 0.01) out.push(Math.round(v * 100) / 100);
  }
  return out;
}

function nearestIndex(list: number[], value: number): number {
  let best = 0;
  let dist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const d = Math.abs(list[i] - value);
    if (d < dist) {
      dist = d;
      best = i;
    }
  }
  return best;
}

function outwardDir(end: RouteEnd, other: RouteEnd, atStart: boolean): number {
  const ox = end.ox ?? 0;
  const oy = end.oy ?? 0;
  if (Math.abs(ox) > 0.01 || Math.abs(oy) > 0.01) {
    if (Math.abs(ox) >= Math.abs(oy)) return ox >= 0 ? 0 : 2;
    return oy >= 0 ? 1 : 3;
  }
  const dx = (atStart ? other.x - end.x : end.x - other.x);
  const dy = (atStart ? other.y - end.y : end.y - other.y);
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 0 : 2;
  return dy >= 0 ? 1 : 3;
}

function simplify(raw: RoutePoint[]): RoutePoint[] {
  const pts: RoutePoint[] = [];
  for (const p of raw) {
    const last = pts[pts.length - 1];
    if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.6) pts.push(p);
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

/** Orthogonal A* route between two schematic terminals. Returns null when no route is found. */
export function smartWireGeometry(
  a: RouteEnd,
  b: RouteEnd,
  opts: RouteOptions,
): { pts: RoutePoint[]; d: string; mid: RoutePoint } | null {
  const G = opts.grid ?? 20;
  const margin = opts.margin ?? 180;
  const exclude = new Set(opts.excludeIds ?? []);
  const obstacles = opts.obstacles.filter((o) => !exclude.has(o.id));
  const pad = 8;

  const blockedByBox = (x: number, y: number, skipStart = false, skipGoal = false) => {
    if (skipStart && Math.hypot(x - a.x, y - a.y) < 1) return false;
    if (skipGoal && Math.hypot(x - b.x, y - b.y) < 1) return false;
    for (const o of obstacles) {
      const hw = o.w / 2 + pad;
      const hh = o.h / 2 + pad;
      if (Math.abs(x - o.x) < hw && Math.abs(y - o.y) < hh) return true;
    }
    return false;
  };

  const dirA = outwardDir(a, b, true);
  const dirB = outwardDir(b, a, false);
  const dax = DIRS[dirA][0];
  const day = DIRS[dirA][1];
  const dbx = DIRS[dirB][0];
  const dby = DIRS[dirB][1];

  // Short straight link when two facing pins sit on the same grid line (stacked parts).
  const facingStraight =
    Math.abs(a.x - b.x) < 0.6 && Math.abs(a.y - b.y) >= 0.6 && (a.oy ?? 0) * (b.y - a.y) > 0 && (b.oy ?? 0) * (a.y - b.y) > 0
    || Math.abs(a.y - b.y) < 0.6 && Math.abs(a.x - b.x) >= 0.6 && (a.ox ?? 0) * (b.x - a.x) > 0 && (b.ox ?? 0) * (a.x - b.x) > 0;
  if (facingStraight) {
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 4));
    let clear = true;
    for (let i = 1; i < steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps;
      const y = a.y + ((b.y - a.y) * i) / steps;
      if (blockedByBox(x, y)) { clear = false; break; }
    }
    if (clear) {
      const pts = [{ x: a.x, y: a.y }, { x: b.x, y: b.y }];
      return { pts, d: roundedPolyPath(pts, 0), mid: polylineMidpoint(pts) };
    }
  }

  // A stub must not run past the other terminal when the gap between two parts is small.
  const pickStub = (end: RouteEnd, dx: number, dy: number, other: RouteEnd): RoutePoint => {
    const ahead = (other.x - end.x) * dx + (other.y - end.y) * dy;
    const maxD = ahead > 4 ? Math.max(8, Math.min(24, ahead * 0.45)) : 24;
    const dists = [24, 44, 64, 84].map((d) => Math.min(d, maxD));
    for (const dist of dists) {
      const p = { x: end.x + dx * dist, y: end.y + dy * dist };
      if (!blockedByBox(p.x, p.y)) return p;
    }
    return { x: end.x + dx * dists[0], y: end.y + dy * dists[0] };
  };
  const sa = pickStub(a, dax, day, b);
  const sb = pickStub(b, dbx, dby, a);

  const minX = Math.floor((Math.min(a.x, b.x, sa.x, sb.x) - margin) / G) * G;
  const maxX = Math.ceil((Math.max(a.x, b.x, sa.x, sb.x) + margin) / G) * G;
  const minY = Math.floor((Math.min(a.y, b.y, sa.y, sb.y) - margin) / G) * G;
  const maxY = Math.ceil((Math.max(a.y, b.y, sa.y, sb.y) + margin) / G) * G;

  const regularX: number[] = [];
  for (let x = minX; x <= maxX; x += G) regularX.push(x);
  const regularY: number[] = [];
  for (let y = minY; y <= maxY; y += G) regularY.push(y);

  const xs = uniq([...regularX, a.x, b.x, sa.x, sb.x]);
  const ys = uniq([...regularY, a.y, b.y, sa.y, sb.y]);
  const nx = xs.length;
  const ny = ys.length;
  const ixA = nearestIndex(xs, sa.x);
  const iyA = nearestIndex(ys, sa.y);
  const ixB = nearestIndex(xs, sb.x);
  const iyB = nearestIndex(ys, sb.y);

  const blocked = new Uint8Array(nx * ny);
  for (let iy = 0; iy < ny; iy++) {
    for (let ix = 0; ix < nx; ix++) {
      const x = xs[ix];
      const y = ys[iy];
      blocked[iy * nx + ix] = blockedByBox(x, y) ? 1 : 0;
    }
  }
  blocked[iyA * nx + ixA] = 0;
  blocked[iyB * nx + ixB] = 0;

  const search = (forcedGoalDir: number | null): number[] | null => {
    const total = nx * ny * 4;
    const dist = new Float64Array(total);
    dist.fill(Infinity);
    const prev = new Int32Array(total);
    prev.fill(-1);
    const heap: HeapItem[] = [];
    const push = (item: HeapItem) => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) {
        const parent = (i - 1) >> 1;
        if (heap[parent].f <= heap[i].f) break;
        [heap[parent], heap[i]] = [heap[i], heap[parent]];
        i = parent;
      }
    };
    const pop = (): HeapItem | undefined => {
      if (!heap.length) return undefined;
      const top = heap[0];
      const last = heap.pop()!;
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = i * 2 + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heap.length && heap[l].f < heap[smallest].f) smallest = l;
          if (r < heap.length && heap[r].f < heap[smallest].f) smallest = r;
          if (smallest === i) break;
          [heap[i], heap[smallest]] = [heap[smallest], heap[i]];
          i = smallest;
        }
      }
      return top;
    };
    const stateOf = (ix: number, iy: number, dir: number) => ((iy * nx + ix) * 4 + dir);
    const start = stateOf(ixA, iyA, dirA);
    const heuristic = (ix: number, iy: number) => (Math.abs(xs[ix] - xs[ixB]) + Math.abs(ys[iy] - ys[iyB])) / G;
    dist[start] = 0;
    prev[start] = -2;
    push({ f: heuristic(ixA, iyA), state: start });
    let goalState = -1;

    while (heap.length) {
      const item = pop()!;
      const state = item.state;
      const ix = (state >> 2) % nx;
      const iy = Math.floor(state / (nx * 4));
      const dir = state & 3;
      const g = dist[state];
      if (ix === ixB && iy === iyB) {
        if (forcedGoalDir === null || dir === forcedGoalDir) {
          goalState = state;
          break;
        }
      }
      for (let nd = 0; nd < 4; nd++) {
        if (nd === ((dir + 2) & 3)) continue;
        const nix = ix + DIRS[nd][0];
        const niy = iy + DIRS[nd][1];
        if (nix < 0 || nix >= nx || niy < 0 || niy >= ny) continue;
        if (blocked[niy * nx + nix]) continue;
        const len = Math.abs(xs[nix] - xs[ix]) + Math.abs(ys[niy] - ys[iy]);
        if (len < 0.01) continue;
        const nxState = stateOf(nix, niy, nd);
        let cost = len / G;
        if (nd !== dir) cost += 0.55;
        if (opts.usedNodes?.has(nodeKey(xs[nix], ys[niy]))) cost += 0.28;
        const nextG = g + cost;
        if (nextG + 1e-9 < dist[nxState]) {
          dist[nxState] = nextG;
          prev[nxState] = state;
          push({ f: nextG + heuristic(nix, niy), state: nxState });
        }
      }
    }
    if (goalState < 0) return null;
    const cells: number[] = [];
    let cur = goalState;
    let guard = 0;
    while (cur >= 0 && guard++ < 20000) {
      cells.push(cur);
      const p = prev[cur];
      if (p === -2) break;
      cur = p;
    }
    cells.reverse();
    return cells;
  };

  let cells = search((dirB + 2) & 3);
  if (!cells) cells = search(null);
  if (!cells) return null;

  const raw: RoutePoint[] = [{ x: a.x, y: a.y }];
  for (const state of cells) {
    const ix = (state >> 2) % nx;
    const iy = Math.floor(state / (nx * 4));
    raw.push({ x: xs[ix], y: ys[iy] });
  }
  raw.push({ x: b.x, y: b.y });
  const pts = simplify(raw);
  if (pts.length < 2) return null;
  const d = roundedPolyPath(pts, 10);
  const mid = polylineMidpoint(pts);
  return { pts, d, mid };
}

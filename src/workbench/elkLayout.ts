/* Automatic component placement with the Eclipse Layout Kernel (elkjs).
   Builds a layered graph from the project. Each terminal becomes a port with a
   fixed side (NORTH / SOUTH / EAST / WEST) from its pin direction. ELK then
   places parts left-to-right and keeps wires orthogonal and apart.
   Only the node positions are used; VoltLab's own router draws the wires. */
import { BOX_SPEC, terminalDefs, type WBComp, type WBProject } from './model';
import { textbookLayoutProject } from './textbookLayout';

type Side = 'NORTH' | 'SOUTH' | 'EAST' | 'WEST';

interface ElkGraph {
  id: string;
  layoutOptions: Record<string, string>;
  children: {
    id: string;
    width: number;
    height: number;
    layoutOptions?: Record<string, string>;
    ports: {
      id: string;
      width: number;
      height: number;
      x: number;
      y: number;
      layoutOptions: Record<string, string>;
    }[];
  }[];
  edges: { id: string; sources: string[]; targets: string[] }[];
}

const NODE_PAD_X = 34;
const NODE_PAD_Y = 38;

function sideOf(ox: number, oy: number): Side {
  if (Math.abs(ox) >= Math.abs(oy)) return ox >= 0 ? 'EAST' : 'WEST';
  return oy >= 0 ? 'SOUTH' : 'NORTH';
}

/** Contact points of a part, rotated with the part. */
function portSides(c: WBComp): Map<string, Side> {
  const map = new Map<string, Side>();
  const rad = (c.rotation * Math.PI) / 180;
  const cs = Math.cos(rad);
  const sn = Math.sin(rad);
  for (const t of terminalDefs(c)) {
    map.set(t.term, sideOf(t.ox * cs - t.oy * sn, t.ox * sn + t.oy * cs));
  }
  return map;
}

/**
 * Run ELK layered layout on a project and return the project with snapped part
 * positions and all wires back on the automatic router.
 */
export async function elkLayoutProject(project: WBProject, step = 20): Promise<WBProject> {
  if (project.components.length === 0) return project;
  // Electronics schematics use the textbook placement engine (vertical dividers,
  // stepped columns, top / bottom rails, ground symbols, junction dots).
  const textbook = textbookLayoutProject(project, step);
  if (textbook !== project) return textbook;

  const sizes = new Map<string, { w: number; h: number }>();
  const children: ElkGraph['children'] = project.components.map((c) => {
    const box = BOX_SPEC[c.kit] ?? { w: 100, h: 80 };
    const w = box.w + NODE_PAD_X;
    const h = box.h + NODE_PAD_Y;
    sizes.set(c.id, { w, h });
    const sides = portSides(c);
    const ports: ElkGraph['children'][number]['ports'] = [];
    for (const [term, side] of sides) {
      ports.push({
        id: `${c.id}:${term}`,
        width: 4,
        height: 4,
        x: side === 'EAST' ? w - 4 : side === 'WEST' ? 0 : Math.round(w / 2 - 2),
        y: side === 'SOUTH' ? h - 4 : side === 'NORTH' ? 0 : Math.round(h / 2 - 2),
        layoutOptions: { 'elk.port.side': side },
      });
    }
    return {
      id: c.id,
      width: w,
      height: h,
      layoutOptions: { 'elk.portConstraints': 'FIXED_SIDE' },
      ports,
    };
  });

  const portIds = new Set(children.flatMap((n) => n.ports.map((p) => p.id)));
  const edges: ElkGraph['edges'] = [];
  project.wires.forEach((w, i) => {
    const s = `${w.from.comp}:${w.from.term}`;
    const t = `${w.to.comp}:${w.to.term}`;
    if (!portIds.has(s) || !portIds.has(t) || s === t) return;
    edges.push({ id: `w${i}`, sources: [s], targets: [t] });
  });

  const graph: ElkGraph = {
    id: 'root',
    layoutOptions: {
      'elk.algorithm': 'layered',
      'elk.direction': 'RIGHT',
      'elk.edgeRouting': 'ORTHOGONAL',
      'elk.portConstraints': 'FIXED_SIDE',
      'elk.spacing.nodeNode': '64',
      'elk.layered.spacing.nodeNodeBetweenLayers': '90',
      'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
      'elk.layered.crossingMinimization.strategy': 'LAYER_SWEEP',
      'elk.padding': '[top=50,left=50,bottom=50,right=50]',
    },
    children,
    edges,
  };

  const { default: ELK } = await import('elkjs/lib/elk.bundled.js');
  const elk = new ELK();
  const res = (await elk.layout(graph as never)) as { children?: { id: string; x?: number; y?: number }[] };
  const placed = new Map((res.children ?? []).map((n) => [n.id, n]));
  const snap = (v: number) => Math.round(v / step) * step;

  return {
    ...project,
    components: project.components.map((c) => {
      const n = placed.get(c.id);
      const size = sizes.get(c.id);
      if (!n || !size || n.x === undefined || n.y === undefined) return c;
      return {
        ...c,
        x: snap(n.x + size.w / 2),
        y: snap(n.y + size.h / 2),
      };
    }),
    wires: project.wires.map((w) => ({ ...w, bend: 0, bendX: 0, bendY: 0, route: 'auto' as const })),
  };
}
